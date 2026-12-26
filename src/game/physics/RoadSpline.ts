import * as THREE from 'three';
import { CIRCUIT_CONTROL_POINTS, RoadControlPoint } from '../config/kutahyaGeoData';
import { DEFAULT_ROAD_WIDTH } from '../config/constants';

export interface RoadSample {
  t: number;
  position: THREE.Vector3;
  tangent: THREE.Vector3;
  right: THREE.Vector3;
  up: THREE.Vector3;
  width: number;
  bank: number;
  curvature: number;
  hasGuardrailLeft: boolean;
  hasGuardrailRight: boolean;
  hasCurbs: boolean;
}

export interface RoadProjectionResult {
  t: number;
  sampleIndex: number;
  closestPoint: THREE.Vector3;
  tangent: THREE.Vector3;
  right: THREE.Vector3;
  lateralOffset: number; // signed distance from center (+ = right, - = left)
  distanceFromCenter: number;
  roadWidth: number;
  isOnRoad: boolean;
  isOnShoulder: boolean;
  roadY: number;
  bank: number;
}

/**
 * Pure closed-circuit road spline and terrain heightfield blender.
 * Decoupled from WebGL rendering so it can be unit tested directly in Node.
 */
export class RoadSpline {
  public readonly curve: THREE.CatmullRomCurve3;
  public readonly samples: RoadSample[] = [];
  public readonly totalLength: number;
  public readonly sampleCount: number;
  private readonly controlPoints: RoadControlPoint[];
  private readonly townFlatten: { x: number; z: number; innerRadius: number; outerRadius: number };

  // Spatial hash grid for ultra-fast O(1) terrain blending and nearest-road queries
  private readonly cellSize = 60;
  private readonly spatialGrid = new Map<string, number[]>();

  constructor(
    controlPoints: RoadControlPoint[] = CIRCUIT_CONTROL_POINTS,
    sampleCount = 720,
    townFlatten = { x: 0, z: -55, innerRadius: 125, outerRadius: 260 }
  ) {
    this.controlPoints = controlPoints;
    this.sampleCount = sampleCount;
    this.townFlatten = townFlatten;

    const vecPoints = controlPoints.map((p) => new THREE.Vector3(p.x, p.y, p.z));
    this.curve = new THREE.CatmullRomCurve3(vecPoints, true, 'catmullrom', 0.45);
    this.totalLength = this.curve.getLength();

    const worldUp = new THREE.Vector3(0, 1, 0);
    const cpCount = controlPoints.length;

    for (let i = 0; i < sampleCount; i++) {
      const t = i / sampleCount;
      const position = this.curve.getPointAt(t);
      const tangent = this.curve.getTangentAt(t).normalize();
      const right = new THREE.Vector3().crossVectors(tangent, worldUp).normalize();
      const up = new THREE.Vector3().crossVectors(right, tangent).normalize();

      // Interpolate width, bank, and flags smoothly from control points
      const fIdx = t * cpCount;
      const idxA = Math.floor(fIdx) % cpCount;
      const idxB = (idxA + 1) % cpCount;
      const frac = fIdx - Math.floor(fIdx);
      const cpA = controlPoints[idxA];
      const cpB = controlPoints[idxB];

      const width = THREE.MathUtils.lerp(
        cpA.width ?? DEFAULT_ROAD_WIDTH,
        cpB.width ?? DEFAULT_ROAD_WIDTH,
        frac
      );
      const bank = THREE.MathUtils.lerp(cpA.bank ?? 0, cpB.bank ?? 0, frac);

      const hasGuardrailLeft = Boolean(cpA.hasGuardrailLeft || (frac > 0.5 && cpB.hasGuardrailLeft));
      const hasGuardrailRight = Boolean(cpA.hasGuardrailRight || (frac > 0.5 && cpB.hasGuardrailRight));
      const hasCurbs = Boolean(cpA.hasCurbs || (frac > 0.5 && cpB.hasCurbs));

      this.samples.push({
        t,
        position,
        tangent,
        right,
        up,
        width,
        bank,
        curvature: 0,
        hasGuardrailLeft,
        hasGuardrailRight,
        hasCurbs,
      });

      const gx = Math.floor(position.x / this.cellSize);
      const gz = Math.floor(position.z / this.cellSize);
      const key = `${gx},${gz}`;
      const bucket = this.spatialGrid.get(key);
      if (bucket) {
        bucket.push(i);
      } else {
        this.spatialGrid.set(key, [i]);
      }
    }

    // Compute signed curvature at each sample (for AI braking & corner warnings)
    for (let i = 0; i < sampleCount; i++) {
      const prev = this.samples[(i - 3 + sampleCount) % sampleCount];
      const next = this.samples[(i + 3) % sampleCount];
      const crossY = prev.tangent.x * next.tangent.z - prev.tangent.z * next.tangent.x;
      const dot = THREE.MathUtils.clamp(prev.tangent.dot(next.tangent), -1, 1);
      const angle = Math.acos(dot);
      this.samples[i].curvature = Math.sign(crossY) * angle;
    }
  }

  public getSampleAtT(t: number): RoadSample {
    const norm = ((t % 1) + 1) % 1;
    const idx = Math.floor(norm * this.sampleCount) % this.sampleCount;
    return this.samples[idx];
  }

  public getInterpolatedPose(t: number): {
    position: THREE.Vector3;
    tangent: THREE.Vector3;
    right: THREE.Vector3;
    heading: number;
    width: number;
    bank: number;
  } {
    const norm = ((t % 1) + 1) % 1;
    const f = norm * this.sampleCount;
    const i0 = Math.floor(f) % this.sampleCount;
    const i1 = (i0 + 1) % this.sampleCount;
    const alpha = f - Math.floor(f);

    const s0 = this.samples[i0];
    const s1 = this.samples[i1];

    const position = s0.position.clone().lerp(s1.position, alpha);
    const tangent = s0.tangent.clone().lerp(s1.tangent, alpha).normalize();
    const right = s0.right.clone().lerp(s1.right, alpha).normalize();
    const heading = Math.atan2(tangent.x, tangent.z);
    const width = THREE.MathUtils.lerp(s0.width, s1.width, alpha);
    const bank = THREE.MathUtils.lerp(s0.bank, s1.bank, alpha);

    return { position, tangent, right, heading, width, bank };
  }

  /**
   * Projects any 3D world position onto the closest point on the road spline.
   * Uses the spatial hash grid for fast lookup with full fallback if far off-road.
   */
  public projectPoint(x: number, z: number): RoadProjectionResult {
    const gx = Math.floor(x / this.cellSize);
    const gz = Math.floor(z / this.cellSize);

    let bestIdx = -1;
    let bestDistSq = Infinity;

    for (let dx = -2; dx <= 2; dx++) {
      for (let dz = -2; dz <= 2; dz++) {
        const bucket = this.spatialGrid.get(`${gx + dx},${gz + dz}`);
        if (!bucket) continue;
        for (let k = 0; k < bucket.length; k++) {
          const idx = bucket[k];
          const p = this.samples[idx].position;
          const ddx = x - p.x;
          const ddz = z - p.z;
          const dSq = ddx * ddx + ddz * ddz;
          if (dSq < bestDistSq) {
            bestDistSq = dSq;
            bestIdx = idx;
          }
        }
      }
    }

    // Fallback full scan when very far off-road
    if (bestIdx === -1) {
      for (let i = 0; i < this.sampleCount; i += 2) {
        const p = this.samples[i].position;
        const ddx = x - p.x;
        const ddz = z - p.z;
        const dSq = ddx * ddx + ddz * ddz;
        if (dSq < bestDistSq) {
          bestDistSq = dSq;
          bestIdx = i;
        }
      }
    }

    const s = this.samples[bestIdx];
    const relX = x - s.position.x;
    const relZ = z - s.position.z;

    // Refine along tangent
    const along = relX * s.tangent.x + relZ * s.tangent.z;
    const segLen = this.totalLength / this.sampleCount;
    const deltaT = along / this.totalLength;
    const refinedT = (((s.t + deltaT) % 1) + 1) % 1;

    const closestX = s.position.x + s.tangent.x * THREE.MathUtils.clamp(along, -segLen, segLen);
    const closestZ = s.position.z + s.tangent.z * THREE.MathUtils.clamp(along, -segLen, segLen);
    const lateralOffset = (x - closestX) * s.right.x + (z - closestZ) * s.right.z;
    const distanceFromCenter = Math.abs(lateralOffset);

    const halfWidth = s.width * 0.5;
    const bankYOffset = Math.sin(s.bank) * THREE.MathUtils.clamp(lateralOffset, -halfWidth, halfWidth);
    const roadY = s.position.y + bankYOffset;

    return {
      t: refinedT,
      sampleIndex: bestIdx,
      closestPoint: new THREE.Vector3(closestX, roadY, closestZ),
      tangent: s.tangent,
      right: s.right,
      lateralOffset,
      distanceFromCenter,
      roadWidth: s.width,
      isOnRoad: distanceFromCenter <= halfWidth + 0.6,
      isOnShoulder: distanceFromCenter <= halfWidth + 4.5,
      roadY,
      bank: s.bank,
    };
  }

  /**
   * Computes procedural Anatolian highland terrain height at any (x, z),
   * seamlessly flattening to just below the asphalt surface near the road
   * so terrain and road mesh never clip or Z-fight.
   */
  public getTerrainHeightAt(x: number, z: number): number {
    // Base Anatolian plateau rolling hills (gentle natural undulation around 1000m)
    const rawHill =
      Math.sin(x * 0.002 + 0.5) * Math.cos(z * 0.0019 - 0.3) * 18 +
      Math.sin(x * 0.0048 - z * 0.0038) * 7 +
      Math.cos((x + z) * 0.0013) * 10 +
      4;

    // Smoothly flatten the town / city center valley so start-area buildings & plazas sit flush
    const townDist = Math.hypot(x - this.townFlatten.x, z - this.townFlatten.z);
    let townFlattened = rawHill;
    if (townDist < this.townFlatten.outerRadius) {
      const span = Math.max(1, this.townFlatten.outerRadius - this.townFlatten.innerRadius);
      const tu = THREE.MathUtils.clamp((townDist - this.townFlatten.innerRadius) / span, 0, 1);
      const tSmooth = tu * tu * (3 - 2 * tu);
      townFlattened = THREE.MathUtils.lerp(-0.45, rawHill, tSmooth);
    }

    // Extra distant Anatolian mountain ridges around perimeter (> 1150m from center)
    const distFromOrigin = Math.hypot(x, z);
    const ridgeBoost =
      Math.max(0, (distFromOrigin - 1150) * 0.055) *
      (0.7 + 0.4 * Math.sin(Math.atan2(z, x) * 5));
    const naturalHeight = townFlattened + ridgeBoost;

    // Query road proximity: wide flat shelf guarantees high-res terrain never bridges across asphalt
    const proj = this.projectPoint(x, z);
    const roadClearance = proj.roadWidth * 0.5 + 24.0;
    const blendOuter = roadClearance + 95.0;

    if (proj.distanceFromCenter <= roadClearance) {
      // Strictly below road surface (+0.12m) to guarantee zero clipping or Z-fighting
      return proj.roadY - 0.45;
    }

    if (proj.distanceFromCenter < blendOuter) {
      const u = (proj.distanceFromCenter - roadClearance) / (blendOuter - roadClearance);
      const smooth = u * u * (3 - 2 * u);
      return THREE.MathUtils.lerp(proj.roadY - 0.45, naturalHeight, smooth);
    }

    return naturalHeight;
  }

  /**
   * Returns accurate driving ground height (road surface when on road, terrain when off-road).
   */
  public getDriveSurfaceHeightAt(x: number, z: number): { y: number; isOnRoad: boolean; proj: RoadProjectionResult } {
    const proj = this.projectPoint(x, z);
    const roadTopY = proj.roadY + 0.12;
    if (proj.isOnRoad) {
      return { y: roadTopY, isOnRoad: true, proj };
    }
    const terrainY = this.getTerrainHeightAt(x, z);
    if (proj.isOnShoulder) {
      const halfW = proj.roadWidth * 0.5;
      const frac = THREE.MathUtils.clamp((proj.distanceFromCenter - halfW) / 4.5, 0, 1);
      return { y: THREE.MathUtils.lerp(roadTopY, terrainY, frac), isOnRoad: false, proj };
    }
    return { y: terrainY, isOnRoad: false, proj };
  }

  /**
   * Computes forward racing progress delta across the 0/1 wrap boundary.
   */
  public static computeWrappedDelta(prevT: number, nextT: number): number {
    let delta = nextT - prevT;
    if (delta < -0.5) delta += 1;
    if (delta > 0.5) delta -= 1;
    return delta;
  }

  public getControlPoints(): RoadControlPoint[] {
    return this.controlPoints;
  }
}
