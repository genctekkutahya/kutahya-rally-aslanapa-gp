import * as THREE from 'three';
import { AIRivalSpec, getVehicleById, VehicleSpec } from '../config/vehicles';
import { CollidableCar } from '../physics/CollisionSystem';
import { RoadSpline } from '../physics/RoadSpline';
import { CarMeshRig, createCarMesh } from './CarMeshFactory';

/**
 * Autonomous AI rival controller following the Kütahya–Aslanapa circuit with
 * curvature lookahead braking, smooth lane offsets, overtaking maneuvers, and
 * competitive rubber-banded pacing.
 */
export class AIRacerController {
  public spec: AIRivalSpec;
  public vehicleSpec: VehicleSpec;
  public rig: CarMeshRig;

  public x = 0;
  public y = 0;
  public z = 0;
  public vx = 0;
  public vz = 0;
  public heading = Math.PI;
  public speedMs = 0;
  public roadT = 0;
  public lap = 1;
  public totalProgress = 0;
  public finished = false;
  public finishTimeMs = 0;

  private currentLaneOffset: number;
  private targetLaneOffset: number;
  private overtakeTimer = 0;
  private wheelSpin = 0;
  private bodyRoll = 0;
  private isBraking = false;

  constructor(spec: AIRivalSpec, maxAnisotropy: number) {
    this.spec = spec;
    this.vehicleSpec = getVehicleById(spec.vehicleId);
    this.rig = createCarMesh(this.vehicleSpec, maxAnisotropy, {
      primary: spec.primaryColor,
      accent: spec.accentColor,
      plate: spec.plate,
    });
    this.currentLaneOffset = spec.laneOffset;
    this.targetLaneOffset = spec.laneOffset;
  }

  /**
   * Dynamically swaps AI rival identity & 3D vehicle rig when switching between
   * Standard GP Rivals and "Aslanapa Traktör Kupası" All-Tractor Rivals!
   */
  public applyRivalSpec(
    nextSpec: AIRivalSpec,
    scene: THREE.Scene,
    maxAnisotropy: number,
    headlightsOn: boolean
  ): void {
    if (
      this.spec.id === nextSpec.id &&
      this.spec.vehicleId === nextSpec.vehicleId &&
      this.spec.primaryColor === nextSpec.primaryColor
    ) {
      return;
    }
    const wasVisible = this.rig.root.visible;
    scene.remove(this.rig.root);
    this.rig.dispose();

    this.spec = nextSpec;
    this.vehicleSpec = getVehicleById(nextSpec.vehicleId);
    this.rig = createCarMesh(this.vehicleSpec, maxAnisotropy, {
      primary: nextSpec.primaryColor,
      accent: nextSpec.accentColor,
      plate: nextSpec.plate,
    });
    this.rig.setHeadlights(headlightsOn);
    this.rig.root.visible = wasVisible;
    scene.add(this.rig.root);
    this.currentLaneOffset = nextSpec.laneOffset;
    this.targetLaneOffset = nextSpec.laneOffset;
  }

  public resetToGrid(spline: RoadSpline, startT: number, laneOffset: number): void {
    const normT = ((startT % 1) + 1) % 1;
    const pose = spline.getInterpolatedPose(normT);
    this.x = pose.position.x + pose.right.x * laneOffset;
    this.z = pose.position.z + pose.right.z * laneOffset;
    this.y = pose.position.y + 0.12;
    this.heading = pose.heading;
    this.vx = 0;
    this.vz = 0;
    this.speedMs = 0;
    this.roadT = normT;
    this.lap = 1;
    this.totalProgress = normT > 0.9 ? normT - 1 : normT;
    this.finished = false;
    this.finishTimeMs = 0;
    this.currentLaneOffset = laneOffset;
    this.targetLaneOffset = laneOffset;
    this.overtakeTimer = 0;
    this.bodyRoll = 0;
    this.isBraking = false;
    this.syncMesh(0);
  }

  public update(
    dt: number,
    spline: RoadSpline,
    playerTotalProgress: number,
    playerX: number,
    playerZ: number,
    obstacles: CollidableCar[],
    totalLaps: number,
    raceElapsedMs: number,
    canDrive: boolean,
    elapsedSec = 0
  ): void {
    if (!canDrive) {
      this.syncMesh(0, elapsedSec);
      return;
    }

    const baseMaxMs = (this.vehicleSpec.physics.maxSpeedKmh / 3.6) * this.spec.skillFactor * 0.88;

    // Look ahead along the spline to anticipate tight highland hairpins
    const lookAheadNear = spline.getSampleAtT(this.roadT + 0.015);
    const lookAheadFar = spline.getSampleAtT(this.roadT + 0.032);
    const maxCurve = Math.max(Math.abs(lookAheadNear.curvature), Math.abs(lookAheadFar.curvature));

    // Corner speed limit based on curvature
    const cornerFactor = THREE.MathUtils.clamp(1.0 - maxCurve * 1.15, 0.42, 1.0);

    // Subtle competitive rubber-banding so races remain exciting without feeling unfair
    const progressGap = playerTotalProgress - this.totalProgress;
    const paceAdjust = THREE.MathUtils.clamp(1.0 + progressGap * 0.42, 0.86, 1.12);

    let targetSpeedMs = baseMaxMs * cornerFactor * paceAdjust;

    // Smart lane-aware overtaking & forward collision avoidance:
    // Only change lanes when player or slow tractor is AHEAD in our lane (never swerves into side-by-side cars!)
    const myPose = spline.getInterpolatedPose(this.roadT);
    let blockingLane: number | null = null;
    let closestBlockerFwdDist = Infinity;

    const scanBlocker = (bx: number, bz: number, lookDist: number) => {
      const dx = bx - myPose.position.x;
      const dz = bz - myPose.position.z;
      const fwdDist = dx * myPose.tangent.x + dz * myPose.tangent.z;
      if (fwdDist > 2.2 && fwdDist < lookDist) {
        const latOff = dx * myPose.right.x + dz * myPose.right.z;
        if (Math.abs(latOff - this.currentLaneOffset) < 2.85) {
          if (fwdDist < closestBlockerFwdDist) {
            closestBlockerFwdDist = fwdDist;
            blockingLane = latOff;
          }
        }
      }
    };

    scanBlocker(playerX, playerZ, 28);
    for (const obs of obstacles) {
      scanBlocker(obs.x, obs.z, 32);
    }

    this.overtakeTimer = Math.max(0, this.overtakeTimer - dt);
    if (blockingLane !== null && this.overtakeTimer <= 0) {
      this.targetLaneOffset = blockingLane >= 0 ? -3.3 : 3.3;
      this.overtakeTimer = 2.4;
    } else if (blockingLane === null && this.overtakeTimer <= 0) {
      this.targetLaneOffset = this.spec.laneOffset;
    }

    // Brake smoothly if still right behind a slower/stationary car before lane change clears it
    if (closestBlockerFwdDist < 12) {
      targetSpeedMs = Math.min(targetSpeedMs, Math.max(0, (closestBlockerFwdDist - 5.2) * 2.4));
    }

    const laneRate = blockingLane !== null ? 3.8 : 2.2;
    this.currentLaneOffset += (this.targetLaneOffset - this.currentLaneOffset) * Math.min(1, laneRate * dt);

    if (this.speedMs < targetSpeedMs) {
      this.speedMs = Math.min(targetSpeedMs, this.speedMs + 22.0 * dt);
      this.isBraking = false;
    } else {
      this.speedMs = Math.max(targetSpeedMs, this.speedMs - 34.0 * dt);
      this.isBraking = this.speedMs - targetSpeedMs > 4.5;
    }

    // Advance along spline arc length
    const deltaT = (this.speedMs * dt) / spline.totalLength;
    this.roadT = (this.roadT + deltaT) % 1;
    this.totalProgress += deltaT;

    // Derive lap strictly from monotonic totalProgress so Row-2 grid cars (startT = 0.9972 -> progress -0.0028)
    // do NOT prematurely jump to Lap 2 when crossing t = 0.0 right off the starting line!
    this.lap = Math.max(1, Math.floor(this.totalProgress) + 1);
    if (this.totalProgress >= totalLaps && !this.finished) {
      this.finished = true;
      this.finishTimeMs = raceElapsedMs;
    }

    const pose = spline.getInterpolatedPose(this.roadT);
    const halfW = pose.width * 0.5 - 2.1;
    const clampedLane = THREE.MathUtils.clamp(this.currentLaneOffset, -halfW, halfW);

    const targetX = pose.position.x + pose.right.x * clampedLane;
    const targetZ = pose.position.z + pose.right.z * clampedLane;

    this.x += (targetX - this.x) * Math.min(1, 8.5 * dt);
    this.z += (targetZ - this.z) * Math.min(1, 8.5 * dt);
    this.y = pose.position.y + 0.12 + Math.sin(pose.bank) * clampedLane;

    // True physical velocity vector (never derived from post-collision position snap!)
    this.vx = Math.sin(this.heading) * this.speedMs;
    this.vz = Math.cos(this.heading) * this.speedMs;

    // Smooth yaw alignment
    const desiredHeading = pose.heading;
    let diff = desiredHeading - this.heading;
    while (diff > Math.PI) diff -= Math.PI * 2;
    while (diff < -Math.PI) diff += Math.PI * 2;
    this.heading += diff * Math.min(1, 9.0 * dt);

    const steerVisual = THREE.MathUtils.clamp(diff * 2.2, -0.45, 0.45);
    this.wheelSpin += (this.speedMs / this.vehicleSpec.physics.wheelRadius) * dt;
    this.bodyRoll += (-steerVisual * 0.12 - this.bodyRoll) * Math.min(1, 8 * dt);

    this.syncMesh(steerVisual, elapsedSec);
  }

  private syncMesh(steerAngle: number, elapsedSec = 0): void {
    this.rig.root.position.set(this.x, this.y, this.z);
    this.rig.root.rotation.y = this.heading;
    this.rig.bodyGroup.rotation.z = this.bodyRoll;
    this.rig.setBrakeLight(this.isBraking);
    this.rig.updateBeacon(elapsedSec);

    for (const pivot of this.rig.frontSteerPivots) {
      pivot.rotation.y = steerAngle;
    }
    for (const wheel of this.rig.frontWheels) {
      wheel.rotation.x = this.wheelSpin;
    }
    const rearRatio =
      this.vehicleSpec.physics.wheelRadius /
      (this.vehicleSpec.physics.rearWheelRadius ?? this.vehicleSpec.physics.wheelRadius);
    for (const wheel of this.rig.rearWheels) {
      wheel.rotation.x = this.wheelSpin * rearRatio;
    }
  }

  /**
   * Synchronizes AI spline progress, lane offset, and forward speed after physical collision resolution
   * so AI cars absorb impact momentum naturally instead of rubber-banding back like a battering ram.
   */
  public applyCollisionResolution(
    nextX: number,
    nextZ: number,
    nextVx: number,
    nextVz: number,
    spline: RoadSpline
  ): void {
    const movedSq = (nextX - this.x) * (nextX - this.x) + (nextZ - this.z) * (nextZ - this.z);
    this.x = nextX;
    this.z = nextZ;
    this.vx = nextVx;
    this.vz = nextVz;

    if (movedSq > 0.0001) {
      const proj = spline.projectPoint(nextX, nextZ);
      const deltaT = RoadSpline.computeWrappedDelta(this.roadT, proj.t);
      if (Math.abs(deltaT) < 0.05) {
        this.roadT = proj.t;
        this.totalProgress += deltaT;
      }
      const halfW = proj.roadWidth * 0.5 - 1.8;
      this.currentLaneOffset = THREE.MathUtils.clamp(proj.lateralOffset, -halfW, halfW);
      const fwdSpeed = nextVx * proj.tangent.x + nextVz * proj.tangent.z;
      this.speedMs = Math.max(0, Math.min(this.speedMs, fwdSpeed));
      this.rig.root.position.set(this.x, this.y, this.z);
    }
  }

  public setHeadlights(on: boolean): void {
    this.rig.setHeadlights(on);
  }

  public setVisible(visible: boolean): void {
    this.rig.root.visible = visible;
  }

  public dispose(): void {
    this.rig.dispose();
  }
}
