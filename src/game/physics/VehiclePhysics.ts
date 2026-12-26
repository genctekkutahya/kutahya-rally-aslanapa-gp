import { WeatherMode } from '../config/constants';
import { VehiclePhysicsConfig } from '../config/vehicles';
import { RoadSpline } from './RoadSpline';

export interface VehicleInput {
  throttle: number; // 0..1
  brake: number; // 0..1
  steer: number; // -1 (left) .. +1 (right)
  handbrake: boolean;
  nitro: boolean;
}

export interface VehicleState {
  x: number;
  y: number;
  z: number;
  vx: number;
  vz: number;
  heading: number; // radians; forward = (sin(heading), 0, cos(heading))
  speedMs: number;
  speedKmh: number;
  forwardSpeedMs: number;
  lateralSpeedMs: number;
  steerAngle: number;
  wheelSpinRad: number;
  rearWheelSpinRad: number;
  bodyRoll: number;
  bodyPitch: number;
  rpm: number;
  gear: string; // 'R', 'N', 'D', or '1'..'6'
  justShifted: boolean;
  nitro: number; // 0..100
  isNitroActive: boolean;
  isDrifting: boolean;
  isOffRoad: boolean;
  isBraking: boolean;
  driftIntensity: number; // 0..1
  roadT: number;
  wrongWay: boolean;
  isSlipperyZone: boolean;
}

/**
 * Pure, deterministic arcade-sim vehicle physics module.
 * Decoupled from Three.js meshes/renderer so it runs cleanly in unit tests and at 60+ FPS.
 */
export class VehiclePhysics {
  public config: VehiclePhysicsConfig;
  public state: VehicleState;

  constructor(config: VehiclePhysicsConfig, startX = 0, startY = 0, startZ = 0, startHeading = Math.PI) {
    this.config = config;
    const idleRpm = config.isDieselTractor ? 650 : config.isElectric ? 0 : 950;
    this.state = {
      x: startX,
      y: startY,
      z: startZ,
      vx: 0,
      vz: 0,
      heading: startHeading,
      speedMs: 0,
      speedKmh: 0,
      forwardSpeedMs: 0,
      lateralSpeedMs: 0,
      steerAngle: 0,
      wheelSpinRad: 0,
      rearWheelSpinRad: 0,
      bodyRoll: 0,
      bodyPitch: 0,
      rpm: idleRpm,
      gear: 'N',
      justShifted: false,
      nitro: 100,
      isNitroActive: false,
      isDrifting: false,
      isOffRoad: false,
      isBraking: false,
      driftIntensity: 0,
      roadT: 0,
      wrongWay: false,
      isSlipperyZone: false,
    };
  }

  public setConfig(config: VehiclePhysicsConfig): void {
    this.config = config;
    const idleRpm = config.isDieselTractor ? 650 : config.isElectric ? 0 : 950;
    if (this.state.speedMs < 0.5) {
      this.state.rpm = idleRpm;
      this.state.gear = 'N';
    }
  }

  public resetPose(x: number, y: number, z: number, heading: number, roadT = 0): void {
    const idleRpm = this.config.isDieselTractor ? 650 : this.config.isElectric ? 0 : 950;
    this.state.x = x;
    this.state.y = y;
    this.state.z = z;
    this.state.vx = 0;
    this.state.vz = 0;
    this.state.heading = heading;
    this.state.speedMs = 0;
    this.state.speedKmh = 0;
    this.state.forwardSpeedMs = 0;
    this.state.lateralSpeedMs = 0;
    this.state.steerAngle = 0;
    this.state.bodyRoll = 0;
    this.state.bodyPitch = 0;
    this.state.rpm = idleRpm;
    this.state.gear = 'N';
    this.state.justShifted = false;
    this.state.isNitroActive = false;
    this.state.isDrifting = false;
    this.state.driftIntensity = 0;
    this.state.roadT = roadT;
    this.state.wrongWay = false;
    this.state.isSlipperyZone = false;
  }

  /**
   * Computes current gear and motor/engine RPM from forward velocity.
   * Supports single-speed EV ('D'), low-RPM diesel tractor, and 6-speed combustion gearboxes.
   */
  public static computeTransmission(
    forwardSpeedMs: number,
    throttle: number,
    config: VehiclePhysicsConfig
  ): { gear: string; rpm: number } {
    const absKmh = Math.abs(forwardSpeedMs) * 3.6;

    if (forwardSpeedMs < -0.6) {
      const ratio = Math.min(1, absKmh / config.reverseMaxKmh);
      const baseIdle = config.isElectric ? 400 : config.isDieselTractor ? 750 : 1200;
      return { gear: 'R', rpm: Math.round(baseIdle + ratio * (config.maxRpm * 0.62)) };
    }

    if (absKmh < 1.2 && throttle < 0.05) {
      return {
        gear: 'N',
        rpm: config.isElectric ? 0 : config.isDieselTractor ? 650 : 950,
      };
    }

    // Single-speed direct-drive electric motor (TOGG T10X)
    if (config.isElectric) {
      const speedNorm = Math.min(1.05, absKmh / Math.max(40, config.maxSpeedKmh + config.nitroBonusKmh * 0.5));
      const rpm = Math.min(
        config.maxRpm,
        Math.round(600 + speedNorm * (config.maxRpm - 900) + throttle * 450)
      );
      return { gear: 'D', rpm };
    }

    const ratios = config.gearRatios;
    let gearNum = 1;
    for (let g = 1; g <= 6; g++) {
      if (absKmh >= ratios[g] && g < 6) {
        gearNum = g + 1;
      }
    }

    const low = ratios[gearNum - 1] ?? 0;
    const high = ratios[gearNum] ?? config.maxSpeedKmh;
    const span = Math.max(8, high - low);
    const t = Math.max(0, Math.min(1.08, (absKmh - low) / span));

    if (config.isDieselTractor) {
      const idle = gearNum === 1 ? 750 : 1250;
      const rpm = Math.min(config.maxRpm, Math.round(idle + t * (config.maxRpm - idle) + throttle * 160));
      return { gear: String(gearNum), rpm };
    }

    const idle = gearNum === 1 ? 1150 : 2550;
    const rpm = Math.min(config.maxRpm, Math.round(idle + t * (config.maxRpm - idle) + throttle * 260));
    return { gear: String(gearNum), rpm };
  }

  /**
   * Steps vehicle physics forward by dt (clamped safely to <= 0.05s) with dynamic
   * Kütahya weather traction & functional "DİKKAT KAYGAN YOL" mountain-pass grip physics!
   */
  public step(
    input: VehicleInput,
    dtRaw: number,
    spline?: RoadSpline,
    weather: WeatherMode = 'clear',
    slipperyZoneRange: [number, number] = [0.58, 0.84]
  ): void {
    const dt = Math.min(Math.max(dtRaw, 0.001), 0.05);
    const s = this.state;
    const cfg = this.config;

    // Highland / fortress shaded mountain pass (marked by KGM "DİKKAT KAYGAN YOL" sign)
    const inMountainSlipperyPass = s.roadT >= slipperyZoneRange[0] && s.roadT <= slipperyZoneRange[1];
    s.isSlipperyZone = weather !== 'clear' || inMountainSlipperyPass;

    // Compute realistic tire-to-surface grip multiplier from weather + AWD/4x4 drivetrain + mountain pass shade
    let weatherGrip = 1.0;
    if (weather === 'rain') {
      const awdBonus = cfg.isDieselTractor ? 0.16 : cfg.isAwd ? 0.1 : 0.0;
      const passPenalty = inMountainSlipperyPass ? 0.1 : 0.0;
      weatherGrip = Math.max(0.54, 0.75 + awdBonus - passPenalty);
    } else if (weather === 'snow') {
      const awdBonus = cfg.isDieselTractor ? 0.3 : cfg.isAwd ? 0.14 : 0.0;
      const passPenalty = inMountainSlipperyPass ? 0.1 : 0.0;
      weatherGrip = Math.max(0.42, 0.55 + awdBonus - passPenalty);
    } else if (inMountainSlipperyPass) {
      // Subtle cool mountain-forest dew even in clear highland air around "KAYGAN YOL" sign
      weatherGrip = 0.94;
    }

    // Decompose velocity into car local forward & right axes
    const fwdX = Math.sin(s.heading);
    const fwdZ = Math.cos(s.heading);
    const rightX = Math.cos(s.heading);
    const rightZ = -Math.sin(s.heading);

    let vFwd = s.vx * fwdX + s.vz * fwdZ;
    let vLat = s.vx * rightX + s.vz * rightZ;

    // Nitro logic
    const wantsNitro = input.nitro && input.throttle > 0.1 && s.nitro > 1.5 && vFwd > -1;
    s.isNitroActive = wantsNitro;
    if (wantsNitro) {
      s.nitro = Math.max(0, s.nitro - cfg.nitroDrainPerSec * dt);
    } else {
      const driftBonus = s.isDrifting ? 1.75 : 1.0;
      s.nitro = Math.min(100, s.nitro + cfg.nitroRechargePerSec * driftBonus * dt);
    }

    const maxSpeedMs = (cfg.maxSpeedKmh + (wantsNitro ? cfg.nitroBonusKmh : 0)) / 3.6;
    const revMaxMs = cfg.reverseMaxKmh / 3.6;

    // Longitudinal acceleration, braking, reverse
    let longAccel = 0;
    s.isBraking = false;

    const brakeWeatherScale = 0.68 + 0.32 * weatherGrip;
    const launchTractionScale = s.isOffRoad ? 1.0 : 0.76 + 0.24 * weatherGrip;

    if (input.throttle > 0) {
      if (vFwd < -0.5) {
        longAccel = cfg.brakeForce * brakeWeatherScale * input.throttle;
        s.isBraking = true;
      } else {
        const speedRatio = Math.max(0, Math.min(1, vFwd / maxSpeedMs));
        let powerFactor: number;
        if (cfg.isElectric) {
          // Instant EV torque off the line with smooth high-speed taper
          powerFactor = 1.24 - 0.72 * speedRatio * speedRatio;
        } else if (cfg.isDieselTractor) {
          // Massive low-end agricultural diesel pull up to governed top speed
          powerFactor = 1.32 - 0.82 * speedRatio * speedRatio;
        } else {
          powerFactor = 1.0 - 0.58 * speedRatio * speedRatio;
        }
        const nitroBoost = wantsNitro ? (cfg.isDieselTractor ? 1.65 : 1.48) : 1.0;
        longAccel = cfg.accelForce * input.throttle * powerFactor * nitroBoost * launchTractionScale;
      }
    }

    if (input.brake > 0) {
      if (vFwd > 0.6) {
        longAccel -= cfg.brakeForce * brakeWeatherScale * input.brake;
        s.isBraking = true;
      } else {
        // Engage reverse
        longAccel -= cfg.accelForce * 0.58 * input.brake;
      }
    }

    if (input.handbrake && Math.abs(vFwd) > 1.0) {
      longAccel -= Math.sign(vFwd) * cfg.brakeForce * 0.32;
      s.isBraking = true;
    }

    // Aerodynamic + rolling + off-road drag
    const surfaceDrag = s.isOffRoad ? cfg.offRoadDrag : 0.16;
    const aeroDrag = 0.0042 * vFwd * Math.abs(vFwd);
    const rollingDrag = vFwd * surfaceDrag;

    vFwd += (longAccel - aeroDrag - rollingDrag) * dt;
    vFwd = Math.max(-revMaxMs, Math.min(maxSpeedMs, vFwd));

    // Stop tiny creep
    if (Math.abs(vFwd) < 0.08 && input.throttle === 0 && input.brake === 0) {
      vFwd = 0;
    }

    // Speed-sensitive steering (note: steer = -1 turns left -> +heading, +1 turns right -> -heading)
    const speedNorm = Math.min(1, Math.abs(vFwd) / 55);
    const steerSensitivity = 1.0 - speedNorm * 0.56;
    const targetSteerAngle = -input.steer * 0.52 * steerSensitivity;
    s.steerAngle += (targetSteerAngle - s.steerAngle) * Math.min(1, 14 * dt);

    const isHandbrakeDrift = input.handbrake && Math.abs(vFwd) > 9.5;
    const turnDir = vFwd >= -0.2 ? 1 : -1;
    const lowSpeedRamp = Math.min(1, Math.abs(vFwd) / 5.5);
    const driftTurnBoost = isHandbrakeDrift ? 1.38 : 1.0;
    const yawRate = -input.steer * cfg.steerRate * steerSensitivity * lowSpeedRamp * driftTurnBoost * turnDir;

    s.heading += yawRate * dt;

    // Lateral tire grip (lowered by handbrake drift AND wet/snowy Kütahya weather!)
    const rawGrip = s.isOffRoad ? cfg.offRoadGrip : isHandbrakeDrift ? cfg.gripDrift : cfg.gripNormal;
    const baseGrip = rawGrip * (s.isOffRoad && cfg.isDieselTractor ? 1.0 : weatherGrip);
    const gripDecay = Math.exp(-baseGrip * dt);
    vLat *= gripDecay;

    // Induce playful lateral slide when steering hard with handbrake OR cornering fast on rain/snow!
    const weatherSlipSlide = weather !== 'clear' && Math.abs(input.steer) > 0.25 && Math.abs(vFwd) > 14;
    if (isHandbrakeDrift && Math.abs(input.steer) > 0.1) {
      const driftSlideMult = cfg.gripDrift < 2.2 ? 0.52 : 0.42;
      vLat += input.steer * Math.abs(vFwd) * driftSlideMult * dt;
    } else if (weatherSlipSlide) {
      const slickness = 1 - weatherGrip;
      vLat += input.steer * Math.abs(vFwd) * slickness * 0.44 * dt;
    }

    // Reconstruct world velocity using updated heading
    const newFwdX = Math.sin(s.heading);
    const newFwdZ = Math.cos(s.heading);
    const newRightX = Math.cos(s.heading);
    const newRightZ = -Math.sin(s.heading);

    s.vx = newFwdX * vFwd + newRightX * vLat;
    s.vz = newFwdZ * vFwd + newRightZ * vLat;

    s.x += s.vx * dt;
    s.z += s.vz * dt;

    // Soft world containment & spline surface grounding
    if (spline) {
      const ground = spline.getDriveSurfaceHeightAt(s.x, s.z);
      s.y += (ground.y - s.y) * Math.min(1, 22 * dt);
      s.isOffRoad = !ground.isOnRoad;
      s.roadT = ground.proj.t;

      // Soft guardrail barrier where road has guardrails or far off-road boundary (> 140m)
      const sample = spline.samples[ground.proj.sampleIndex];
      const halfW = ground.proj.roadWidth * 0.5;
      const railDist = halfW + 1.1;

      if (
        (sample.hasGuardrailLeft && ground.proj.lateralOffset < -railDist) ||
        (sample.hasGuardrailRight && ground.proj.lateralOffset > railDist)
      ) {
        const clampedOff = Math.max(-railDist, Math.min(railDist, ground.proj.lateralOffset));
        const pushX = ground.proj.closestPoint.x + ground.proj.right.x * clampedOff;
        const pushZ = ground.proj.closestPoint.z + ground.proj.right.z * clampedOff;
        s.x = pushX;
        s.z = pushZ;
        // Slide along guardrail with mild speed scrub
        const alongVel = s.vx * ground.proj.tangent.x + s.vz * ground.proj.tangent.z;
        s.vx = ground.proj.tangent.x * alongVel * 0.88;
        s.vz = ground.proj.tangent.z * alongVel * 0.88;
      } else if (ground.proj.distanceFromCenter > 135) {
        // Gentle highland perimeter return so driver never drives off satellite tile world
        const sign = Math.sign(ground.proj.lateralOffset) || 1;
        s.x = ground.proj.closestPoint.x + ground.proj.right.x * sign * 134;
        s.z = ground.proj.closestPoint.z + ground.proj.right.z * sign * 134;
        s.vx *= 0.7;
        s.vz *= 0.7;
      }

      // Wrong-way check against spline forward tangent
      const dirDot = newFwdX * ground.proj.tangent.x + newFwdZ * ground.proj.tangent.z;
      s.wrongWay = dirDot < -0.35 && vFwd > 4.5;
    }

    // Telemetry & visual suspension kinematics
    s.forwardSpeedMs = vFwd;
    s.lateralSpeedMs = vLat;
    s.speedMs = Math.hypot(s.vx, s.vz);
    s.speedKmh = s.speedMs * 3.6;

    s.wheelSpinRad += (vFwd / cfg.wheelRadius) * dt;
    s.rearWheelSpinRad += (vFwd / (cfg.rearWheelRadius ?? cfg.wheelRadius)) * dt;

    const slipRatio = s.speedMs > 6 ? Math.abs(vLat) / Math.max(8, s.speedMs) : 0;
    s.driftIntensity = Math.max(0, Math.min(1, (slipRatio - 0.14) * 3.2 + (isHandbrakeDrift ? 0.35 : 0)));
    s.isDrifting = s.driftIntensity > 0.25 && s.speedKmh > 38;

    const targetRoll = -input.steer * Math.min(1, s.speedKmh / 140) * cfg.bodyRollFactor * (isHandbrakeDrift ? 1.35 : 1);
    const targetPitch =
      (s.isBraking ? 1 : input.throttle > 0.2 ? -0.75 : 0) * cfg.pitchFactor * (wantsNitro ? 1.45 : 1);

    s.bodyRoll += (targetRoll - s.bodyRoll) * Math.min(1, 10 * dt);
    s.bodyPitch += (targetPitch - s.bodyPitch) * Math.min(1, 9 * dt);

    const prevGear = s.gear;
    const trans = VehiclePhysics.computeTransmission(vFwd, input.throttle, cfg);
    s.justShifted =
      !cfg.isElectric &&
      prevGear !== trans.gear &&
      prevGear !== 'N' &&
      trans.gear !== 'N' &&
      trans.gear !== 'R' &&
      vFwd > 5;
    s.gear = trans.gear;
    s.rpm += (trans.rpm - s.rpm) * Math.min(1, 14 * dt);
  }
}
