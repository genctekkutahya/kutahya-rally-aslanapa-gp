import * as THREE from 'three';
import { MinimapActor, TrackId } from '../config/constants';
import { getVehicleById } from '../config/vehicles';
import { CollidableCar } from '../physics/CollisionSystem';
import { RoadSpline } from '../physics/RoadSpline';
import { CarMeshRig, createCarMesh, createFarmTrailerMesh, FarmTrailerRig } from './CarMeshFactory';
import { ParticleSystem } from './ParticleSystem';

interface RuralTractorUnit {
  id: string;
  label: string;
  plate: string;
  color: string;
  initialT: number;
  roadT: number;
  laneOffset: number;
  currentLateralOffset: number;
  yieldTimer: number;
  speedMs: number;
  rig: CarMeshRig;
  trailer: FarmTrailerRig | null;
  x: number;
  y: number;
  z: number;
  vx: number;
  vz: number;
  heading: number;
  trailerX: number;
  trailerZ: number;
  frontSpin: number;
  rearSpin: number;
  trailerSpin: number;
  smokeAccum: number;
}

const RURAL_TRACTOR_PRESETS = [
  {
    id: 'npc-tractor-orenkoy',
    label: 'Örenköy Traktörü',
    plate: '43 ASL 108',
    color: '#dc2626',
    trailerColor: '#1d4ed8',
    hasTrailer: true,
    initialT: 0.17, // Örenköy rural wheat stretch
    laneOffset: 3.55,
    speedMs: 6.7, // ~24 km/h
  },
  {
    id: 'npc-tractor-kureysler',
    label: 'Kureyşler Traktörü',
    plate: '43 ASL 214',
    color: '#2563eb',
    trailerColor: '#15803d',
    hasTrailer: true,
    initialT: 0.29, // Kureyşler rural bend
    laneOffset: 3.55,
    speedMs: 6.1, // ~22 km/h
  },
  {
    id: 'npc-tractor-calkoy',
    label: 'Çalköy Traktörü',
    plate: '43 ASL 343',
    color: '#15803d',
    trailerColor: '#b91c1c',
    hasTrailer: false,
    initialT: 0.66, // Çalköy village hills
    laneOffset: 3.45,
    speedMs: 7.6, // ~27.5 km/h
  },
];

const KUTAHYA_TRACTOR_OVERRIDES: { label: string; plate: string; initialT: number }[] = [
  { label: 'Yoncalı Traktörü', plate: '43 KTH 118', initialT: 0.24 },
  { label: 'Parmakören Traktörü', plate: '43 KTH 246', initialT: 0.44 },
  { label: 'Enne Traktörü', plate: '43 KTH 372', initialT: 0.64 },
];

/**
 * Manages 3 authentic slow-moving Anatolian farm tractors cruising in the right-hand lane
 * along peri-urban & rural stretches with rotating amber warning beacons, diesel exhaust puffs,
 * and optional hay-bale farm trailers (römork).
 */
export class TractorTrafficController {
  public readonly group = new THREE.Group();
  private readonly units: RuralTractorUnit[] = [];
  private readonly exhaustWorldPos = new THREE.Vector3();
  private enabled = true;
  private visible = true;

  constructor(maxAnisotropy: number) {
    this.group.name = 'RuralTractorTraffic';
    const tractorSpec = getVehicleById('anadolu-traktor-43');

    for (const preset of RURAL_TRACTOR_PRESETS) {
      const rig = createCarMesh(tractorSpec, maxAnisotropy, {
        primary: preset.color,
        plate: preset.plate,
      });
      this.group.add(rig.root);

      let trailer: FarmTrailerRig | null = null;
      if (preset.hasTrailer) {
        trailer = createFarmTrailerMesh(preset.trailerColor);
        this.group.add(trailer.root);
      }

      this.units.push({
        id: preset.id,
        label: preset.label,
        plate: preset.plate,
        color: preset.color,
        initialT: preset.initialT,
        roadT: preset.initialT,
        laneOffset: preset.laneOffset,
        currentLateralOffset: preset.laneOffset,
        yieldTimer: 0,
        speedMs: preset.speedMs,
        rig,
        trailer,
        x: 0,
        y: 0,
        z: 0,
        vx: 0,
        vz: 0,
        heading: 0,
        trailerX: 0,
        trailerZ: 0,
        frontSpin: 0,
        rearSpin: 0,
        trailerSpin: 0,
        smokeAccum: Math.random() * 0.25,
      });
    }
  }

  public isEnabled(): boolean {
    return this.enabled;
  }

  public setEnabled(enabled: boolean): void {
    this.enabled = enabled;
    this.syncVisibility();
  }

  public setVisible(visible: boolean): void {
    this.visible = visible;
    this.syncVisibility();
  }

  private syncVisibility(): void {
    this.group.visible = this.enabled && this.visible;
  }

  public setHeadlights(on: boolean): void {
    for (const u of this.units) {
      u.rig.setHeadlights(on);
    }
  }

  public setTrack(trackId: TrackId, spline: RoadSpline): void {
    this.units.forEach((u, idx) => {
      const base = RURAL_TRACTOR_PRESETS[idx];
      if (trackId === 'kutahya') {
        const ov = KUTAHYA_TRACTOR_OVERRIDES[idx] ?? KUTAHYA_TRACTOR_OVERRIDES[0];
        u.label = ov.label;
        u.plate = ov.plate;
        u.initialT = ov.initialT;
      } else {
        u.label = base.label;
        u.plate = base.plate;
        u.initialT = base.initialT;
      }
    });
    this.reset(spline);
  }

  public reset(spline: RoadSpline): void {
    for (const u of this.units) {
      u.roadT = u.initialT;
      u.currentLateralOffset = u.laneOffset;
      u.yieldTimer = 0;
      this.syncUnitToSpline(u, spline, 0, 0);
    }
  }

  /**
   * Called when the player honks ('H') or flashes high-beams ('F'):
   * Any rural tractor within 62m ahead smoothly pulls onto the right gravel shoulder (banket) to yield!
   */
  public notifyPlayerSignal(playerX: number, playerZ: number, spline: RoadSpline): string | null {
    if (!this.enabled || !this.visible) return null;
    const pProj = spline.projectPoint(playerX, playerZ);
    let yieldedLabel: string | null = null;

    for (const u of this.units) {
      const dx = u.x - playerX;
      const dz = u.z - playerZ;
      const fwdDist = dx * pProj.tangent.x + dz * pProj.tangent.z;
      const latDist = Math.abs(dx * pProj.right.x + dz * pProj.right.z);
      if (fwdDist > 1.5 && fwdDist < 65 && latDist < 8.5) {
        const wasYielding = u.yieldTimer > 4.5;
        u.yieldTimer = 7.5;
        if (!wasYielding && !yieldedLabel) {
          yieldedLabel = u.label;
        }
      }
    }
    return yieldedLabel;
  }

  private syncUnitToSpline(u: RuralTractorUnit, spline: RoadSpline, dt: number, elapsed: number): void {
    const pose = spline.getInterpolatedPose(u.roadT);
    const normalMax = pose.width * 0.5 - 1.9;
    const yieldShoulderTarget = pose.width * 0.5 + 0.65;
    const desiredOffset = u.yieldTimer > 0 ? yieldShoulderTarget : Math.min(u.laneOffset, normalMax);

    if (dt > 0) {
      u.currentLateralOffset += (desiredOffset - u.currentLateralOffset) * Math.min(1, 2.8 * dt);
    } else {
      u.currentLateralOffset = desiredOffset;
    }

    const lane = u.currentLateralOffset;

    const nextX = pose.position.x + pose.right.x * lane;
    const nextZ = pose.position.z + pose.right.z * lane;
    const ground = spline.getDriveSurfaceHeightAt(nextX, nextZ);
    const nextY = u.yieldTimer > 0 ? ground.y : pose.position.y + 0.12 + Math.sin(pose.bank) * lane;

    if (dt > 0.0005) {
      u.vx = (nextX - u.x) / dt;
      u.vz = (nextZ - u.z) / dt;
    } else {
      u.vx = Math.sin(pose.heading) * u.speedMs;
      u.vz = Math.cos(pose.heading) * u.speedMs;
    }

    u.x = nextX;
    u.y = nextY;
    u.z = nextZ;
    u.heading = pose.heading;

    u.rig.root.position.set(u.x, u.y, u.z);
    u.rig.root.rotation.y = u.heading;
    u.rig.setBrakeLight(u.yieldTimer > 5.5);
    u.rig.updateBeacon(u.yieldTimer > 0 ? elapsed * 1.8 : elapsed);

    for (const w of u.rig.frontWheels) {
      w.rotation.x = u.frontSpin;
    }
    for (const w of u.rig.rearWheels) {
      w.rotation.x = u.rearSpin;
    }

    // Articulated farm trailer follows 4.9m behind along the road spline
    if (u.trailer) {
      const trailerDeltaT = 4.9 / spline.totalLength;
      const trailerT = ((u.roadT - trailerDeltaT) % 1 + 1) % 1;
      const tPose = spline.getInterpolatedPose(trailerT);
      const tLane = u.currentLateralOffset;

      u.trailerX = tPose.position.x + tPose.right.x * tLane;
      u.trailerZ = tPose.position.z + tPose.right.z * tLane;
      const tGround = spline.getDriveSurfaceHeightAt(u.trailerX, u.trailerZ);
      const trailerY = u.yieldTimer > 0 ? tGround.y : tPose.position.y + 0.12 + Math.sin(tPose.bank) * tLane;

      // Orient trailer toward tractor rear hitch for realistic articulation in turns
      const hitchHeading = Math.atan2(u.x - u.trailerX, u.z - u.trailerZ);
      u.trailer.root.position.set(u.trailerX, trailerY, u.trailerZ);
      u.trailer.root.rotation.y = hitchHeading;
      for (const tw of u.trailer.wheels) {
        tw.rotation.x = u.trailerSpin;
      }
    }
  }

  public update(
    dt: number,
    elapsed: number,
    spline: RoadSpline,
    particles: ParticleSystem,
    playerX: number,
    playerZ: number
  ): void {
    if (!this.enabled || !this.visible) return;

    for (const u of this.units) {
      if (u.yieldTimer > 0) {
        u.yieldTimer = Math.max(0, u.yieldTimer - dt);
      }
      const activeSpeed = u.yieldTimer > 0 ? u.speedMs * 0.68 : u.speedMs;
      u.roadT = (u.roadT + (activeSpeed * dt) / spline.totalLength) % 1;
      u.frontSpin += (activeSpeed / 0.44) * dt;
      u.rearSpin += (activeSpeed / 0.86) * dt;
      u.trailerSpin += (activeSpeed / 0.36) * dt;

      this.syncUnitToSpline(u, spline, dt, elapsed);

      // Emit occasional dark diesel exhaust puffs when within visible range of player
      if (u.rig.exhaustStackLocalPos) {
        const distSq = (u.x - playerX) * (u.x - playerX) + (u.z - playerZ) * (u.z - playerZ);
        if (distSq < 150 * 150) {
          u.smokeAccum += dt;
          if (u.smokeAccum >= 0.24) {
            u.smokeAccum = 0;
            this.exhaustWorldPos.copy(u.rig.exhaustStackLocalPos);
            u.rig.root.localToWorld(this.exhaustWorldPos);
            particles.emit(
              'diesel',
              this.exhaustWorldPos.x,
              this.exhaustWorldPos.y,
              this.exhaustWorldPos.z,
              u.vx * 0.25,
              2.2,
              u.vz * 0.25
            );
          }
        }
      }
    }
  }

  public getCollidables(): CollidableCar[] {
    if (!this.enabled || !this.visible) return [];
    const list: CollidableCar[] = [];
    for (const u of this.units) {
      list.push({
        id: u.id,
        x: u.x,
        z: u.z,
        vx: u.vx,
        vz: u.vz,
        radius: 1.75,
        mass: 5.5, // Heavy cast-iron Anatolian farm tractor
      });
      if (u.trailer) {
        list.push({
          id: `${u.id}-trailer`,
          x: u.trailerX,
          z: u.trailerZ,
          vx: u.vx,
          vz: u.vz,
          radius: 1.55,
          mass: 4.5,
        });
      }
    }
    return list;
  }

  public getMinimapActors(): MinimapActor[] {
    if (!this.enabled || !this.visible) return [];
    return this.units.map((u) => ({
      id: u.id,
      name: u.label,
      plate: u.plate,
      x: u.x,
      z: u.z,
      heading: u.heading,
      isPlayer: false,
      color: '#facc15',
      kind: 'tractor',
    }));
  }

  public dispose(): void {
    for (const u of this.units) {
      u.rig.dispose();
      u.trailer?.dispose();
    }
  }
}
