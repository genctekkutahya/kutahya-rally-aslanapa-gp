import * as THREE from 'three';
import { mergeVertices } from 'three/addons/utils/BufferGeometryUtils.js';
import { VehicleSpec } from '../../config/vehicles';
import type { CarMeshRig } from '../CarMeshFactory';

/**
 * Real factory dimensions for the TOGG T10X C-SUV (in meters).
 * Forward direction is +Z, Up is +Y, Driver Left (LHD) is +X.
 */
export const TOGG_T10X_DIMENSIONS = {
  length: 4.6,
  width: 1.89,
  height: 1.68,
  wheelbase: 2.89,
  wheelRadius: 0.365, // 0.73m diameter 19-inch wheel assembly
  wheelWidth: 0.25,
  trackWidth: 1.63, // Outer tire edges at ±0.94m, flush with 1.89m fenders
  groundClearance: 0.21,
} as const;

export interface ToggT10XOptions {
  spec: VehicleSpec;
  maxAnisotropy: number;
  primaryHex: string;
  plateTexture: THREE.CanvasTexture;
  contactShadowTexture: THREE.CanvasTexture;
}

// ============================================================================
// 1. PLAN-VIEW CURVATURE & AUTOMOTIVE SURFACE MATH (CALIBRATED TO 3D MODEL)
// ============================================================================

const HALF_BODY_NOMINAL = 0.885;
const FRONT_ARCH_END_Z = 1.88;
const REAR_ARCH_END_Z = -1.88;
const FRONT_BOW_MAX = 0.225; // Matches 3D model front nose parabolic arc (~22.5 cm corner wrap)
const REAR_BOW_MAX = 0.165; // Matches 3D model curved rear tailgate wrap (~16.5 cm)

/**
 * Exact plan-view Z coordinate on the curved front nose surface at lateral position x.
 */
function frontNoseZ(x: number, baseCenterZ = 2.3): number {
  const u = Math.min(1, Math.abs(x) / HALF_BODY_NOMINAL);
  const tF = THREE.MathUtils.clamp((baseCenterZ - FRONT_ARCH_END_Z) / (2.3 - FRONT_ARCH_END_Z), 0, 1.15);
  return baseCenterZ - tF * FRONT_BOW_MAX * u * u;
}

/**
 * Outward horizontal yaw angle (radians) tangent to the curved front nose at x.
 */
function frontNoseYaw(x: number): number {
  const dzdx = (-2 * FRONT_BOW_MAX * x) / (HALF_BODY_NOMINAL * HALF_BODY_NOMINAL);
  return Math.atan2(-dzdx, 1);
}

/**
 * Exact plan-view Z coordinate on the curved rear tailgate/bumper surface at lateral position x.
 */
function rearTailZ(x: number, baseCenterZ = -2.3): number {
  const u = Math.min(1, Math.abs(x) / HALF_BODY_NOMINAL);
  const tR = THREE.MathUtils.clamp((REAR_ARCH_END_Z - baseCenterZ) / (2.3 - 1.88), 0, 1.15);
  return baseCenterZ + tR * REAR_BOW_MAX * u * u;
}

/**
 * Outward horizontal yaw angle (radians) for rear-facing elements on the curved tailgate.
 */
function rearTailYaw(x: number): number {
  const dzdx = (2 * REAR_BOW_MAX * x) / (HALF_BODY_NOMINAL * HALF_BODY_NOMINAL);
  return Math.PI + Math.atan2(dzdx, 1);
}

// ============================================================================
// 2. HIGH-DPI VECTOR TEXTURES (TOGG DUAL-ARROW LOGO, DASHBOARD, BRAKE ROTOR)
// ============================================================================

/**
 * Draws the official TOGG dual-arrow diamond emblem (<>) with crisp metallic bevel shading.
 */
export function drawToggDiamondLogo(
  ctx: CanvasRenderingContext2D,
  cx: number,
  cy: number,
  width: number,
  height: number
): void {
  ctx.save();
  ctx.translate(cx, cy);

  const hw = width * 0.5;
  const hh = height * 0.5;
  const gap = width * 0.04;
  const strokeW = width * 0.135;

  const metalGrad = ctx.createLinearGradient(-hw, -hh, hw, hh);
  metalGrad.addColorStop(0.0, '#ffffff');
  metalGrad.addColorStop(0.35, '#e2e8f0');
  metalGrad.addColorStop(0.68, '#94a3b8');
  metalGrad.addColorStop(1.0, '#f8fafc');

  // Left chevron (<) pointing left, right chevron (>) pointing right -> iconic TOGG diamond
  for (const dir of [-1, 1] as const) {
    ctx.beginPath();
    ctx.moveTo(dir * hw, 0);
    ctx.lineTo(dir * gap, -hh);
    ctx.lineTo(dir * (gap + strokeW), -hh);
    ctx.lineTo(dir * (hw - strokeW * 1.15), 0);
    ctx.lineTo(dir * (gap + strokeW), hh);
    ctx.lineTo(dir * gap, hh);
    ctx.closePath();

    ctx.fillStyle = metalGrad;
    ctx.fill();
    ctx.lineWidth = Math.max(1.5, width * 0.015);
    ctx.strokeStyle = 'rgba(255, 255, 255, 0.85)';
    ctx.stroke();
  }

  ctx.restore();
}

function createToggEmblemTexture(maxAnisotropy: number, withDarkCapBg = false): THREE.CanvasTexture {
  const c = document.createElement('canvas');
  c.width = 256;
  c.height = 256;
  const ctx = c.getContext('2d')!;
  ctx.clearRect(0, 0, 256, 256);

  if (withDarkCapBg) {
    const bg = ctx.createRadialGradient(116, 112, 10, 128, 128, 122);
    bg.addColorStop(0, '#1e2430');
    bg.addColorStop(1, '#090c12');
    ctx.beginPath();
    ctx.arc(128, 128, 122, 0, Math.PI * 2);
    ctx.fillStyle = bg;
    ctx.fill();

    ctx.lineWidth = 8;
    ctx.strokeStyle = '#cbd5e1';
    ctx.stroke();

    drawToggDiamondLogo(ctx, 128, 128, 152, 92);
  } else {
    drawToggDiamondLogo(ctx, 128, 128, 224, 134);
  }

  const tex = new THREE.CanvasTexture(c);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.anisotropy = maxAnisotropy;
  return tex;
}

function createPanoramicDashboardTexture(maxAnisotropy: number): THREE.CanvasTexture {
  const c = document.createElement('canvas');
  c.width = 512;
  c.height = 96;
  const ctx = c.getContext('2d')!;

  ctx.fillStyle = '#060c18';
  ctx.fillRect(0, 0, 512, 96);

  const glow = ctx.createLinearGradient(0, 0, 512, 0);
  glow.addColorStop(0, '#0ea5e9');
  glow.addColorStop(0.5, '#14b8a6');
  glow.addColorStop(1, '#38bdf8');
  ctx.fillStyle = glow;
  ctx.fillRect(8, 6, 496, 3);
  ctx.fillRect(8, 87, 496, 3);

  ctx.strokeStyle = '#38bdf8';
  ctx.lineWidth = 4;
  ctx.beginPath();
  ctx.arc(82, 50, 26, Math.PI * 0.75, Math.PI * 2.15);
  ctx.stroke();

  ctx.fillStyle = '#e0f2fe';
  ctx.font = 'bold 20px "JetBrains Mono", monospace';
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  ctx.fillText('108', 82, 50);

  ctx.fillStyle = '#0f2238';
  ctx.fillRect(156, 16, 200, 64);
  ctx.strokeStyle = '#2dd4bf';
  ctx.lineWidth = 2.5;
  ctx.beginPath();
  ctx.moveTo(176, 68);
  ctx.quadraticCurveTo(230, 56, 260, 34);
  ctx.quadraticCurveTo(295, 22, 336, 28);
  ctx.stroke();

  ctx.fillStyle = '#f8fafc';
  ctx.font = 'bold 14px "Plus Jakarta Sans", sans-serif';
  ctx.fillText('ASLANAPA · KÜTAHYA', 256, 66);

  ctx.fillStyle = '#11243a';
  ctx.fillRect(374, 16, 122, 64);
  ctx.fillStyle = '#38bdf8';
  ctx.fillRect(388, 30, 52, 8);
  ctx.fillStyle = '#94a3b8';
  ctx.fillRect(388, 46, 92, 5);
  ctx.fillRect(388, 58, 72, 5);

  const tex = new THREE.CanvasTexture(c);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.anisotropy = maxAnisotropy;
  return tex;
}

function createBrakeDiscTexture(maxAnisotropy: number): THREE.CanvasTexture {
  const c = document.createElement('canvas');
  c.width = 256;
  c.height = 256;
  const ctx = c.getContext('2d')!;

  const grad = ctx.createRadialGradient(128, 128, 32, 128, 128, 124);
  grad.addColorStop(0, '#334155');
  grad.addColorStop(0.38, '#475569');
  grad.addColorStop(0.42, '#cbd5e1');
  grad.addColorStop(0.76, '#94a3b8');
  grad.addColorStop(0.96, '#cbd5e1');
  grad.addColorStop(1, '#475569');
  ctx.fillStyle = grad;
  ctx.fillRect(0, 0, 256, 256);

  ctx.strokeStyle = 'rgba(255,255,255,0.22)';
  ctx.lineWidth = 1.5;
  for (let r = 58; r <= 116; r += 8) {
    ctx.beginPath();
    ctx.arc(128, 128, r, 0, Math.PI * 2);
    ctx.stroke();
  }

  ctx.fillStyle = '#1e293b';
  for (let i = 0; i < 12; i++) {
    const baseA = (i / 12) * Math.PI * 2;
    for (let j = 0; j < 3; j++) {
      const r = 68 + j * 18;
      const a = baseA + j * 0.08;
      ctx.beginPath();
      ctx.arc(128 + Math.cos(a) * r, 128 + Math.sin(a) * r, 3.2, 0, Math.PI * 2);
      ctx.fill();
    }
  }

  const tex = new THREE.CanvasTexture(c);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.anisotropy = maxAnisotropy;
  return tex;
}

// ============================================================================
// 3. PARAMETRIC 3D AUTOMOTIVE SURFACE & RIBBON GEOMETRY HELPERS
// ============================================================================

function createQuadGeometry(
  p0: [number, number, number],
  p1: [number, number, number],
  p2: [number, number, number],
  p3: [number, number, number]
): THREE.BufferGeometry {
  const geo = new THREE.BufferGeometry();
  geo.setAttribute('position', new THREE.Float32BufferAttribute([...p0, ...p1, ...p2, ...p3], 3));
  geo.setAttribute('uv', new THREE.Float32BufferAttribute([0, 0, 1, 0, 1, 1, 0, 1], 2));
  geo.setIndex([0, 1, 2, 0, 2, 3]);
  geo.computeVertexNormals();
  return geo;
}

/**
 * Builds a smooth curved 3D glass or roof sheet spanning from a bottom edge curve to a top edge curve.
 */
function createCurvedWindshieldGeometry(
  zBot: number,
  yBot: number,
  halfWBot: number,
  zTop: number,
  yTop: number,
  halfWTop: number,
  bowZBot: number,
  bowZTop: number,
  crownY = 0.022,
  segX = 18,
  segY = 6
): THREE.BufferGeometry {
  const positions: number[] = [];
  const uvs: number[] = [];
  const indices: number[] = [];

  for (let iy = 0; iy <= segY; iy++) {
    const v = iy / segY;
    const hw = THREE.MathUtils.lerp(halfWBot, halfWTop, v);
    const yBase = THREE.MathUtils.lerp(yBot, yTop, v);
    const zBase = THREE.MathUtils.lerp(zBot, zTop, v);
    const bow = THREE.MathUtils.lerp(bowZBot, bowZTop, v);
    const yLift = Math.sin(v * Math.PI) * 0.018;

    for (let ix = 0; ix <= segX; ix++) {
      const u = ix / segX;
      const nx = u * 2 - 1;
      const x = nx * hw;
      const archZ = (1 - nx * nx) * bow;
      const y = yBase + yLift + (1 - nx * nx) * crownY;
      const z = zBase + archZ;
      positions.push(x, y, z);
      uvs.push(u, v);
    }
  }

  const stride = segX + 1;
  const facingPosZ = bowZBot + bowZTop >= 0;
  for (let iy = 0; iy < segY; iy++) {
    for (let ix = 0; ix < segX; ix++) {
      const a = iy * stride + ix;
      const b = a + 1;
      const c = a + stride;
      const d = c + 1;
      if (facingPosZ) {
        indices.push(a, b, d, a, d, c);
      } else {
        indices.push(a, d, b, a, c, d);
      }
    }
  }

  const geo = new THREE.BufferGeometry();
  geo.setAttribute('position', new THREE.Float32BufferAttribute(positions, 3));
  geo.setAttribute('uv', new THREE.Float32BufferAttribute(uvs, 2));
  geo.setIndex(indices);
  geo.computeVertexNormals();
  return geo;
}

/**
 * Builds a closed solid 3D curved strip/panel given bottom & top spine curves and an extrusion offset
 * (used for curved front grille backing, curved rear lightbar, curved silver skid plates, and curved rear spoiler!).
 */
function createCurvedSolidStrip(
  bottomPts: THREE.Vector3[],
  topPts: THREE.Vector3[],
  backOffset: THREE.Vector3
): THREE.BufferGeometry {
  const n = bottomPts.length;
  const positions: number[] = [];
  const indices: number[] = [];

  // Ring layout per station i: 0=frontBot, 1=frontTop, 2=backTop, 3=backBot
  for (let i = 0; i < n; i++) {
    const fb = bottomPts[i];
    const ft = topPts[i];
    const bt = ft.clone().add(backOffset);
    const bb = fb.clone().add(backOffset);
    positions.push(fb.x, fb.y, fb.z, ft.x, ft.y, ft.z, bt.x, bt.y, bt.z, bb.x, bb.y, bb.z);
  }

  const addQuad = (a: number, b: number, c: number, d: number) => {
    indices.push(a, b, c, a, c, d);
  };

  for (let i = 0; i < n - 1; i++) {
    const o0 = i * 4;
    const o1 = (i + 1) * 4;
    // Front face
    addQuad(o0 + 0, o1 + 0, o1 + 1, o0 + 1);
    // Top face
    addQuad(o0 + 1, o1 + 1, o1 + 2, o0 + 2);
    // Back face
    addQuad(o0 + 2, o1 + 2, o1 + 3, o0 + 3);
    // Bottom face
    addQuad(o0 + 3, o1 + 3, o1 + 0, o0 + 0);
  }
  // End caps
  addQuad(0, 1, 2, 3);
  const last = (n - 1) * 4;
  addQuad(last + 0, last + 3, last + 2, last + 1);

  const geo = new THREE.BufferGeometry();
  geo.setAttribute('position', new THREE.Float32BufferAttribute(positions, 3));
  geo.setIndex(indices);
  geo.computeVertexNormals();
  return geo;
}

/**
 * Builds a smooth variable-width 3D lofted structural panel along two ordered edge curves
 * with solid depth (used for organic A-pillar -> roof cantrail -> wide sculpted C/D-pillar haunches).
 */
function createLoftedPillarRibbon(
  outerEdge: THREE.Vector3[],
  innerEdge: THREE.Vector3[],
  thicknessInward: THREE.Vector3[]
): THREE.BufferGeometry {
  const n = outerEdge.length;
  const positions: number[] = [];
  const indices: number[] = [];

  for (let i = 0; i < n; i++) {
    const o = outerEdge[i];
    const inn = innerEdge[i];
    const d = thicknessInward[i];
    const ob = o.clone().add(d);
    const ib = inn.clone().add(d);
    positions.push(o.x, o.y, o.z, inn.x, inn.y, inn.z, ib.x, ib.y, ib.z, ob.x, ob.y, ob.z);
  }

  const addQuad = (a: number, b: number, c: number, d: number) => {
    indices.push(a, b, c, a, c, d);
  };

  for (let i = 0; i < n - 1; i++) {
    const p0 = i * 4;
    const p1 = (i + 1) * 4;
    addQuad(p0 + 0, p1 + 0, p1 + 1, p0 + 1);
    addQuad(p0 + 1, p1 + 1, p1 + 2, p0 + 2);
    addQuad(p0 + 2, p1 + 2, p1 + 3, p0 + 3);
    addQuad(p0 + 3, p1 + 3, p1 + 0, p0 + 0);
  }
  addQuad(0, 1, 2, 3);
  const last = (n - 1) * 4;
  addQuad(last + 0, last + 3, last + 2, last + 1);

  const geo = new THREE.BufferGeometry();
  geo.setAttribute('position', new THREE.Float32BufferAttribute(positions, 3));
  geo.setIndex(indices);
  geo.computeVertexNormals();
  return geo;
}

function createBeamBetween(
  a: THREE.Vector3,
  b: THREE.Vector3,
  widthX: number,
  depthZ: number,
  mat: THREE.Material,
  geometries: THREE.BufferGeometry[]
): THREE.Mesh {
  const dir = new THREE.Vector3().subVectors(b, a);
  const len = dir.length();
  const geo = new THREE.BoxGeometry(widthX, len, depthZ);
  geometries.push(geo);
  const mesh = new THREE.Mesh(geo, mat);
  mesh.position.copy(a).add(b).multiplyScalar(0.5);
  mesh.quaternion.setFromUnitVectors(new THREE.Vector3(0, 1, 0), dir.normalize());
  return mesh;
}

// ============================================================================
// 4. SCULPTED MONOCOQUE C-SUV LOWER BODY (HIGH-RES 3D CURVED SHELL)
// ============================================================================

/**
 * Recursively bisects any triangle whose longest edge exceeds maxEdgeLen so large
 * flat ExtrudeGeometry side caps gain uniform isotropic vertices before 3D sculpting
 * (completely eliminating diagonal door-panel shading creases!).
 */
function subdivideLongEdges(nonIndexedGeo: THREE.BufferGeometry, maxEdgeLen = 0.16): THREE.BufferGeometry {
  const posAttr = nonIndexedGeo.attributes.position as THREE.BufferAttribute;
  const maxLenSq = maxEdgeLen * maxEdgeLen;
  const out: number[] = [];

  const stack: number[][] = [];
  for (let i = 0; i < posAttr.count; i += 3) {
    stack.push([
      posAttr.getX(i), posAttr.getY(i), posAttr.getZ(i),
      posAttr.getX(i + 1), posAttr.getY(i + 1), posAttr.getZ(i + 1),
      posAttr.getX(i + 2), posAttr.getY(i + 2), posAttr.getZ(i + 2),
    ]);
  }

  while (stack.length > 0) {
    const tri = stack.pop()!;
    const ax = tri[0], ay = tri[1], az = tri[2];
    const bx = tri[3], by = tri[4], bz = tri[5];
    const cx = tri[6], cy = tri[7], cz = tri[8];

    const dAB = (bx - ax) ** 2 + (by - ay) ** 2 + (bz - az) ** 2;
    const dBC = (cx - bx) ** 2 + (cy - by) ** 2 + (cz - bz) ** 2;
    const dCA = (ax - cx) ** 2 + (ay - cy) ** 2 + (az - cz) ** 2;

    const maxD = Math.max(dAB, dBC, dCA);
    if (maxD <= maxLenSq) {
      out.push(ax, ay, az, bx, by, bz, cx, cy, cz);
      continue;
    }

    if (dAB >= dBC && dAB >= dCA) {
      const mx = (ax + bx) * 0.5, my = (ay + by) * 0.5, mz = (az + bz) * 0.5;
      stack.push([ax, ay, az, mx, my, mz, cx, cy, cz], [mx, my, mz, bx, by, bz, cx, cy, cz]);
    } else if (dBC >= dCA) {
      const mx = (bx + cx) * 0.5, my = (by + cy) * 0.5, mz = (bz + cz) * 0.5;
      stack.push([ax, ay, az, bx, by, bz, mx, my, mz], [ax, ay, az, mx, my, mz, cx, cy, cz]);
    } else {
      const mx = (cx + ax) * 0.5, my = (cy + ay) * 0.5, mz = (cz + az) * 0.5;
      stack.push([ax, ay, az, bx, by, bz, mx, my, mz], [mx, my, mz, bx, by, bz, cx, cy, cz]);
    }
  }

  const subGeo = new THREE.BufferGeometry();
  subGeo.setAttribute('position', new THREE.Float32BufferAttribute(out, 3));
  return subGeo;
}

/**
 * Constructs the sculpted TOGG T10X lower & mid monocoque body with:
 * - Uniform subdivided isotropic mesh (ZERO diagonal Earcut door-panel shading creases!)
 * - True parabolic plan-view front nose wrap (~22.5cm) & curved rear tailgate (~16.5cm)
 * - Perfectly circular front & rear wheel arch cutouts (zero distortion)
 * - Sculpted mid-door convex belly, Pininfarina Tornado shoulder crease, and lower door scallop
 * - Muscular wheel-arch fender haunches & crowned clamshell hood with twin power lines
 */
function buildSculptedLowerBodyGeometry(): THREE.BufferGeometry {
  const zF = TOGG_T10X_DIMENSIONS.wheelbase * 0.5; // +1.445
  const zR = -TOGG_T10X_DIMENSIONS.wheelbase * 0.5; // -1.445
  const wheelY = TOGG_T10X_DIMENSIONS.wheelRadius; // 0.365
  const bevelSize = 0.03;
  const archR = 0.456;
  const archSin = 0.24;
  const archAngle = Math.asin(archSin);

  // Exact side profile silhouette calibrated to user's reference photo & 3D mesh
  const s = new THREE.Shape();
  // Front lower chin
  s.moveTo(2.12, 0.255);
  // Sculpted aerodynamic front bumper & sloped nose tip (reaches z = +2.30 with bevel)
  s.quadraticCurveTo(2.255, 0.305, 2.272, 0.485);
  s.bezierCurveTo(2.275, 0.65, 2.248, 0.805, 2.175, 0.885);
  // Smooth rising clamshell hood up to windshield cowl (z = +1.05, y = 1.06)
  s.bezierCurveTo(1.92, 0.96, 1.48, 1.015, 1.04, 1.052);
  // Athletic rising C-SUV beltline along doors & rear haunch
  s.bezierCurveTo(0.32, 1.065, -0.68, 1.095, -1.68, 1.13);
  s.quadraticCurveTo(-2.02, 1.135, -2.14, 1.09);
  // Rear tailgate shelf (housing logo & full-width lightbar) & rounded rear bumper
  s.bezierCurveTo(-2.24, 1.03, -2.272, 0.925, -2.268, 0.74);
  s.bezierCurveTo(-2.258, 0.56, -2.225, 0.405, -2.135, 0.30);
  // Rear bumper underside into rear wheel arch
  s.quadraticCurveTo(
    -2.03,
    0.255,
    zR - Math.cos(archAngle) * archR,
    wheelY - Math.sin(archAngle) * archR
  );
  // Semicircular Rear Wheel Arch Cutout
  s.absarc(zR, wheelY, archR, Math.PI + archAngle, -archAngle, true);
  // Lower door rocker sill
  s.lineTo(zF - Math.cos(archAngle) * archR, wheelY - Math.sin(archAngle) * archR);
  // Semicircular Front Wheel Arch Cutout
  s.absarc(zF, wheelY, archR, Math.PI + archAngle, -archAngle, true);
  // Close back to front chin
  s.lineTo(2.12, 0.255);

  const coreDepth = 1.66;
  const bevelThickness = 0.095;
  const rawExtrude = new THREE.ExtrudeGeometry(s, {
    depth: coreDepth,
    bevelEnabled: true,
    bevelThickness,
    bevelSize,
    bevelSegments: 5,
    curveSegments: 32,
    steps: 18,
  });

  // Center across X and orient shapeX -> +Z, shapeY -> +Y
  rawExtrude.translate(0, 0, -coreDepth * 0.5);
  rawExtrude.rotateY(-Math.PI / 2);

  // Subdivide large flat side-cap triangles into smooth ~15cm uniform automotive mesh & weld vertices!
  const subdivided = subdivideLongEdges(rawExtrude, 0.15);
  rawExtrude.dispose();
  const geo = mergeVertices(subdivided, 1e-4);
  subdivided.dispose();

  const pos = geo.attributes.position as THREE.BufferAttribute;
  const halfNominalW = (coreDepth + bevelThickness * 2) * 0.5; // ~0.925m

  for (let i = 0; i < pos.count; i++) {
    let x = pos.getX(i);
    let y = pos.getY(i);
    let z = pos.getZ(i);

    const absX = Math.abs(x);
    const signX = x >= 0 ? 1 : -1;
    const xRatio = Math.min(1, absX / halfNominalW);

    // 1. TRUE PLAN-VIEW PARABOLIC NOSE & TAIL WRAP-AROUND (eliminates boxy flat front/rear walls!)
    // Applied strictly outside the wheel arches (|z| > 1.88) so wheel cutouts stay 100% circular!
    if (z > FRONT_ARCH_END_Z) {
      const tF = THREE.MathUtils.clamp((z - FRONT_ARCH_END_Z) / (2.3 - FRONT_ARCH_END_Z), 0, 1.12);
      const uPlan = Math.min(1, absX / HALF_BODY_NOMINAL);
      z -= tF * FRONT_BOW_MAX * uPlan * uPlan;
    } else if (z < REAR_ARCH_END_Z) {
      const tR = THREE.MathUtils.clamp((REAR_ARCH_END_Z - z) / (2.3 - 1.88), 0, 1.12);
      const uPlan = Math.min(1, absX / HALF_BODY_NOMINAL);
      z += tR * REAR_BOW_MAX * uPlan * uPlan;
    }

    // 2. Plan-view nose & rear corner width taper
    let widthScale = 1.0;
    if (z > 1.66) {
      const f = THREE.MathUtils.clamp((z - 1.66) / 0.68, 0, 1);
      widthScale -= f * f * 0.085;
    } else if (z < -1.72) {
      const r = THREE.MathUtils.clamp((-1.72 - z) / 0.62, 0, 1);
      widthScale -= r * r * 0.075;
    }

    // 3. Rounded automotive side cross-section: lower sill tuck + mid-door swell + upper tumblehome
    if (y < 0.44) {
      const low = THREE.MathUtils.clamp((0.44 - y) / 0.2, 0, 1);
      widthScale -= Math.pow(low, 1.55) * 0.048;
    } else if (y < 0.86) {
      // Smooth stamped-steel mid-door fullness
      const midU = (y - 0.44) / 0.42;
      widthScale += Math.sin(midU * Math.PI) * 0.024;
    }
    if (y > 0.86) {
      const hi = THREE.MathUtils.clamp((y - 0.86) / 0.28, 0, 1);
      widthScale -= Math.pow(hi, 1.45) * 0.078;
    }

    // 4. Muscular Pininfarina wheel-arch haunch swell over front & rear axles
    const frontHaunch = Math.exp(-Math.pow((z - zF) / 0.46, 2));
    const rearHaunch = Math.exp(-Math.pow((z - zR) / 0.50, 2));
    const haunchY = THREE.MathUtils.clamp(1 - Math.abs(y - 0.74) / 0.36, 0, 1);
    widthScale += (frontHaunch * 0.028 + rearHaunch * 0.036) * haunchY;

    x *= widthScale;

    // 5. Crisp Pininfarina Tornado shoulder crease + lower door light-catching scallop
    if (absX > 0.74 && z > -1.92 && z < 1.92) {
      const tornadoY = 0.91 - z * 0.022;
      const ridge = Math.exp(-Math.pow((y - tornadoY) / 0.048, 2)) * 0.018;
      x += signX * ridge;

      if (z > -0.98 && z < 0.96 && y > 0.36 && y < 0.58) {
        const doorBlend = Math.sin(THREE.MathUtils.clamp((z + 0.98) / 1.94, 0, 1) * Math.PI);
        const scallop = Math.exp(-Math.pow((y - 0.45) / 0.065, 2)) * 0.018 * doorBlend;
        x -= signX * scallop;
      }
    }

    // 6. Sculpted Clamshell Hood Crown & Twin Power Creases (smoothly matching photo)
    if (z > 1.0 && y > 0.82) {
      const hoodZ = THREE.MathUtils.clamp((z - 1.0) / 1.24, 0, 1);
      const hoodEnv = Math.sin(hoodZ * Math.PI);
      const centerCrown = (1 - xRatio * xRatio) * 0.038 * (0.35 + 0.65 * hoodEnv);
      const powerCrease = Math.exp(-Math.pow((absX - 0.44) / 0.11, 2)) * 0.017 * hoodEnv;
      y += centerCrown + powerCrease;
    }

    // 7. Subtle Rear Tailgate License-Plate Recess Contour
    if (z < -2.14 && absX < 0.36 && y > 0.56 && y < 0.82) {
      const rx = Math.cos((absX / 0.36) * Math.PI * 0.5);
      const ry = Math.sin(((y - 0.56) / 0.26) * Math.PI);
      z += 0.024 * rx * ry;
    }

    pos.setXYZ(i, x, y, z);
  }

  pos.needsUpdate = true;
  geo.computeVertexNormals();
  return geo;
}

/**
 * Crescent SUV matte-black wheel-arch cladding flare framing one semicircular cutout.
 */
function createWheelArchFlareGeometry(innerR: number, outerR: number, depth: number): THREE.BufferGeometry {
  const s = new THREE.Shape();
  const startA = -0.14;
  const endA = Math.PI + 0.14;
  s.absarc(0, 0, outerR, startA, endA, false);
  s.absarc(0, 0, innerR, endA, startA, true);
  s.closePath();

  const geo = new THREE.ExtrudeGeometry(s, {
    depth,
    bevelEnabled: true,
    bevelThickness: 0.014,
    bevelSize: 0.012,
    bevelSegments: 3,
    curveSegments: 24,
  });
  geo.translate(0, 0, -depth * 0.5);
  geo.rotateY(-Math.PI / 2);
  geo.computeVertexNormals();
  return geo;
}

// ============================================================================
// 5. 19-INCH MULTI-SPOKE BI-TONE DIAMOND-CUT TOGG ALLOY WHEEL (PHOTO-MATCHED)
// ============================================================================

/**
 * Builds the intricate multi-spoke bi-tone diamond-cut alloy wheel seen in the user's photo:
 * - Rounded LatheGeometry tire sidewall & tread
 * - Gloss-black concave inner barrel + machined silver outer rim lip
 * - 10 split V-spokes (20 crisp diamond-cut silver spoke ribs in 5 twin-V clusters)
 * - Gloss-black Togg dual-arrow emblem center cap + 5 chrome lug bolts
 * - Ventilated cross-drilled brake rotor & stationary performance caliper
 */
function buildTogg19InchWheel(
  sideSign: -1 | 1,
  tireMat: THREE.Material,
  machinedSilverMat: THREE.Material,
  glossBlackMat: THREE.Material,
  discMat: THREE.Material,
  caliperMat: THREE.Material,
  capLogoMat: THREE.Material,
  geometries: THREE.BufferGeometry[]
): { spinGroup: THREE.Group; caliperMesh: THREE.Group } {
  const R = TOGG_T10X_DIMENSIONS.wheelRadius; // 0.365m
  const W = TOGG_T10X_DIMENSIONS.wheelWidth; // 0.25m
  const rimR = 0.252; // Crisp 19-inch low-profile SUV rim
  const halfW = W * 0.5;

  const spinGroup = new THREE.Group();

  // 1. Rounded Radial Rubber Tire Profile via LatheGeometry
  const tirePts: THREE.Vector2[] = [
    new THREE.Vector2(rimR - 0.008, -halfW * 0.86),
    new THREE.Vector2(rimR + 0.025, -halfW * 0.96),
    new THREE.Vector2(rimR + 0.064, -halfW * 1.03),
    new THREE.Vector2(R - 0.024, -halfW * 0.98),
    new THREE.Vector2(R - 0.004, -halfW * 0.85),
    new THREE.Vector2(R, -halfW * 0.62),
    new THREE.Vector2(R, halfW * 0.62),
    new THREE.Vector2(R - 0.004, halfW * 0.85),
    new THREE.Vector2(R - 0.024, halfW * 0.98),
    new THREE.Vector2(rimR + 0.064, halfW * 1.03),
    new THREE.Vector2(rimR + 0.025, halfW * 0.96),
    new THREE.Vector2(rimR - 0.008, halfW * 0.86),
  ];
  const tireGeo = new THREE.LatheGeometry(tirePts, 30);
  tireGeo.rotateZ(Math.PI / 2);
  tireGeo.computeVertexNormals();
  geometries.push(tireGeo);

  const tireMesh = new THREE.Mesh(tireGeo, tireMat);
  tireMesh.castShadow = true;
  spinGroup.add(tireMesh);

  // 2. Concave Gloss-Black Inner Barrel & Machined Outer Rim Lip
  const barrelGeo = new THREE.CylinderGeometry(rimR, rimR, W * 0.84, 28, 1, true);
  barrelGeo.rotateZ(Math.PI / 2);
  const backDiscGeo = new THREE.CylinderGeometry(rimR * 0.94, rimR * 0.94, 0.024, 24);
  backDiscGeo.rotateZ(Math.PI / 2);
  const lipGeo = new THREE.TorusGeometry(rimR - 0.005, 0.013, 10, 32);
  lipGeo.rotateY(Math.PI / 2);
  geometries.push(barrelGeo, backDiscGeo, lipGeo);

  const barrel = new THREE.Mesh(barrelGeo, glossBlackMat);
  const backDisc = new THREE.Mesh(backDiscGeo, glossBlackMat);
  backDisc.position.x = -sideSign * (halfW * 0.56);

  const outerFaceX = sideSign * (halfW * 0.85);
  const outerLip = new THREE.Mesh(lipGeo, machinedSilverMat);
  outerLip.position.x = outerFaceX;
  spinGroup.add(barrel, backDisc, outerLip);

  // 3. Multi-Spoke Bi-Tone Diamond-Cut Spokes (10 V-Pairs = 20 slim machined ribs over deep gloss-black pockets!)
  const vArmShape = new THREE.Shape();
  vArmShape.moveTo(-0.0055, 0.056);
  vArmShape.lineTo(0.006, 0.056);
  vArmShape.lineTo(0.0095, rimR - 0.01);
  vArmShape.lineTo(-0.004, rimR - 0.01);
  vArmShape.closePath();

  const vArmGeo = new THREE.ExtrudeGeometry(vArmShape, {
    depth: 0.014,
    bevelEnabled: true,
    bevelThickness: 0.0025,
    bevelSize: 0.0018,
    bevelSegments: 1,
  });
  vArmGeo.translate(0, 0, -0.007);
  vArmGeo.rotateY(Math.PI / 2);

  const darkPetalShape = new THREE.Shape();
  darkPetalShape.moveTo(-0.022, 0.06);
  darkPetalShape.lineTo(0.022, 0.06);
  darkPetalShape.lineTo(0.044, rimR - 0.012);
  darkPetalShape.lineTo(-0.044, rimR - 0.012);
  darkPetalShape.closePath();

  const darkPetalGeo = new THREE.ExtrudeGeometry(darkPetalShape, {
    depth: 0.012,
    bevelEnabled: false,
  });
  darkPetalGeo.translate(0, 0, -0.006);
  darkPetalGeo.rotateY(Math.PI / 2);
  geometries.push(vArmGeo, darkPetalGeo);

  // 10 crisp diamond-cut twin-rib clusters around the rim (20 machined bright faces!)
  for (let i = 0; i < 10; i++) {
    const baseAngle = (i / 10) * Math.PI * 2;
    const isPrimary = i % 2 === 0;
    const splay = isPrimary ? 0.145 : 0.105;

    // Gloss-black recessed aero backing wedge
    const darkPivot = new THREE.Group();
    darkPivot.rotation.x = baseAngle;
    const darkMesh = new THREE.Mesh(darkPetalGeo, glossBlackMat);
    darkMesh.position.x = outerFaceX - sideSign * 0.024;
    darkMesh.rotation.z = sideSign * 0.13;
    darkPivot.add(darkMesh);
    spinGroup.add(darkPivot);

    // Pair of swept V-fork silver machined ribs
    for (const sDir of [-1, 1] as const) {
      const armPivot = new THREE.Group();
      armPivot.rotation.x = baseAngle + sDir * 0.085;
      const arm = new THREE.Mesh(vArmGeo, machinedSilverMat);
      arm.position.x = outerFaceX - sideSign * (isPrimary ? 0.014 : 0.017);
      arm.rotation.z = sideSign * 0.13;
      arm.rotation.x = sDir * splay;
      armPivot.add(arm);
      spinGroup.add(armPivot);
    }
  }

  // 4. Sculpted Center Cap with Crisp TOGG Logo + 5 Chrome Lug Bolts
  const capGeo = new THREE.CylinderGeometry(0.06, 0.066, 0.026, 20);
  capGeo.rotateZ(Math.PI / 2);
  const capFaceGeo = new THREE.CircleGeometry(0.056, 20);
  capFaceGeo.rotateY(sideSign > 0 ? Math.PI / 2 : -Math.PI / 2);
  const lugGeo = new THREE.CylinderGeometry(0.0075, 0.0075, 0.016, 6);
  lugGeo.rotateZ(Math.PI / 2);
  geometries.push(capGeo, capFaceGeo, lugGeo);

  const cap = new THREE.Mesh(capGeo, glossBlackMat);
  cap.position.x = outerFaceX - sideSign * 0.024;
  const capFace = new THREE.Mesh(capFaceGeo, capLogoMat);
  capFace.position.x = outerFaceX - sideSign * 0.009;
  spinGroup.add(cap, capFace);

  for (let i = 0; i < 5; i++) {
    const a = (i / 5) * Math.PI * 2 + 0.31;
    const lug = new THREE.Mesh(lugGeo, machinedSilverMat);
    lug.position.set(outerFaceX - sideSign * 0.02, Math.cos(a) * 0.044, Math.sin(a) * 0.044);
    spinGroup.add(lug);
  }

  // 5. Ventilated Metallic Brake Rotor (spins with wheel)
  const discGeo = new THREE.CylinderGeometry(0.175, 0.175, 0.022, 22);
  discGeo.rotateZ(Math.PI / 2);
  geometries.push(discGeo);
  const brakeDisc = new THREE.Mesh(discGeo, discMat);
  brakeDisc.position.x = sideSign * 0.012;
  spinGroup.add(brakeDisc);

  // 6. Stationary Performance Brake Caliper (mounted on hub/steer pivot so it never spins!)
  const caliperMesh = new THREE.Group();
  const calShape = new THREE.Shape();
  calShape.absarc(0, 0, 0.195, -0.5, 0.5, false);
  calShape.absarc(0, 0, 0.125, 0.5, -0.5, true);
  calShape.closePath();
  const calGeo = new THREE.ExtrudeGeometry(calShape, {
    depth: 0.068,
    bevelEnabled: true,
    bevelThickness: 0.008,
    bevelSize: 0.006,
    bevelSegments: 2,
    curveSegments: 10,
  });
  calGeo.translate(0, 0, -0.034);
  calGeo.rotateY(-Math.PI / 2);
  geometries.push(calGeo);

  const calBody = new THREE.Mesh(calGeo, caliperMat);
  calBody.position.set(sideSign * 0.018, 0.015, -0.01);
  caliperMesh.add(calBody);

  return { spinGroup, caliperMesh };
}

// ============================================================================
// 6. MAIN SHOWROOM TOGG T10X BUILDER (MATCHED 1:1 TO REFERENCE PHOTO & 3D MESH)
// ============================================================================

export function createToggT10X(options: ToggT10XOptions): CarMeshRig {
  const { maxAnisotropy, primaryHex, plateTexture, contactShadowTexture } = options;

  const root = new THREE.Group();
  root.name = 'ToggT10X';
  const bodyGroup = new THREE.Group();
  root.add(bodyGroup);

  const geometries: THREE.BufferGeometry[] = [];
  const materials: THREE.Material[] = [];
  const textures: THREE.Texture[] = [];

  const emblemTex = createToggEmblemTexture(maxAnisotropy, false);
  const capLogoTex = createToggEmblemTexture(maxAnisotropy, true);
  const dashTex = createPanoramicDashboardTexture(maxAnisotropy);
  const discTex = createBrakeDiscTexture(maxAnisotropy);

  const beamAlphaCanvas = document.createElement('canvas');
  beamAlphaCanvas.width = 64;
  beamAlphaCanvas.height = 256;
  const bCtx = beamAlphaCanvas.getContext('2d')!;
  bCtx.fillStyle = '#000000';
  bCtx.fillRect(0, 0, 64, 256);
  const bGrad = bCtx.createLinearGradient(0, 0, 0, 256);
  bGrad.addColorStop(0.0, 'rgb(225, 225, 225)');
  bGrad.addColorStop(0.18, 'rgb(142, 142, 142)');
  bGrad.addColorStop(0.52, 'rgb(44, 44, 44)');
  bGrad.addColorStop(0.82, 'rgb(8, 8, 8)');
  bGrad.addColorStop(1.0, 'rgb(0, 0, 0)');
  bCtx.fillStyle = bGrad;
  bCtx.fillRect(0, 0, 64, 256);
  const beamAlphaTex = new THREE.CanvasTexture(beamAlphaCanvas);

  textures.push(emblemTex, capLogoTex, dashTex, discTex, beamAlphaTex);

  // =========================================================================
  // A. STUDIO AUTOMOTIVE PBR & CLEARCOAT MATERIAL LIBRARY
  // =========================================================================
  const paintMat = new THREE.MeshPhysicalMaterial({
    color: new THREE.Color(primaryHex),
    metalness: 0.42,
    roughness: 0.24,
    clearcoat: 1.0,
    clearcoatRoughness: 0.06,
    envMapIntensity: 1.05,
  });

  const glossBlackMat = new THREE.MeshPhysicalMaterial({
    color: 0x07090d,
    metalness: 0.18,
    roughness: 0.11,
    clearcoat: 1.0,
    clearcoatRoughness: 0.04,
    envMapIntensity: 1.35,
  });

  const matteCladdingMat = new THREE.MeshStandardMaterial({
    color: 0x171a20,
    roughness: 0.85,
    metalness: 0.08,
  });

  const wheelWellMat = new THREE.MeshStandardMaterial({
    color: 0x090b0f,
    roughness: 0.96,
    metalness: 0.0,
    side: THREE.DoubleSide,
  });

  const chromeMat = new THREE.MeshStandardMaterial({
    color: 0xf4f7fb,
    metalness: 0.96,
    roughness: 0.11,
    envMapIntensity: 1.6,
  });

  const satinSilverMat = new THREE.MeshStandardMaterial({
    color: 0xd4dde8,
    metalness: 0.82,
    roughness: 0.24,
    envMapIntensity: 1.38,
  });

  const machinedAlloyMat = new THREE.MeshStandardMaterial({
    color: 0xecf1f7,
    metalness: 0.93,
    roughness: 0.15,
    envMapIntensity: 1.55,
  });

  const tireMat = new THREE.MeshStandardMaterial({
    color: 0x14161b,
    roughness: 0.88,
    metalness: 0.04,
  });

  const brakeDiscMat = new THREE.MeshStandardMaterial({
    color: 0xdbe2ea,
    map: discTex,
    metalness: 0.88,
    roughness: 0.28,
  });

  const caliperMat = new THREE.MeshStandardMaterial({
    color: 0x334155,
    metalness: 0.55,
    roughness: 0.34,
  });

  // Rich sleek deeply-tinted executive privacy glass matching studio render
  const tintedGlassMat = new THREE.MeshPhysicalMaterial({
    color: 0x060b14,
    metalness: 0.14,
    roughness: 0.04,
    clearcoat: 1.0,
    clearcoatRoughness: 0.02,
    envMapIntensity: 1.9,
    transparent: true,
    opacity: 0.86,
    depthWrite: false,
    side: THREE.DoubleSide,
  });

  const panRoofGlassMat = new THREE.MeshPhysicalMaterial({
    color: 0x05080f,
    metalness: 0.18,
    roughness: 0.03,
    clearcoat: 1.0,
    clearcoatRoughness: 0.02,
    envMapIntensity: 1.95,
  });

  const smokedLensMat = new THREE.MeshPhysicalMaterial({
    color: 0x1d060a,
    metalness: 0.16,
    roughness: 0.04,
    clearcoat: 1.0,
    clearcoatRoughness: 0.03,
    transparent: true,
    opacity: 0.38,
    depthWrite: false,
  });

  const interiorDarkMat = new THREE.MeshStandardMaterial({
    color: 0x101319,
    roughness: 0.88,
    metalness: 0.05,
  });

  const seatLeatherMat = new THREE.MeshStandardMaterial({
    color: 0x1c2028,
    roughness: 0.68,
    metalness: 0.06,
  });

  const dashScreenMat = new THREE.MeshStandardMaterial({
    color: 0xffffff,
    map: dashTex,
    emissive: new THREE.Color(0xffffff),
    emissiveMap: dashTex,
    emissiveIntensity: 0.85,
    roughness: 0.15,
  });

  const headlightMat = new THREE.MeshStandardMaterial({
    color: 0xf8fafc,
    emissive: new THREE.Color(0xe0f2fe),
    emissiveIntensity: 0.92,
    roughness: 0.08,
  });

  const drlMat = new THREE.MeshStandardMaterial({
    color: 0xffffff,
    emissive: new THREE.Color(0xe0f2fe),
    emissiveIntensity: 1.08,
    roughness: 0.06,
  });

  const emblemMat = new THREE.MeshStandardMaterial({
    color: 0xffffff,
    map: emblemTex,
    transparent: true,
    alphaTest: 0.12,
    metalness: 0.65,
    roughness: 0.16,
    emissive: new THREE.Color(0xf8fafc),
    emissiveMap: emblemTex,
    emissiveIntensity: 0.48,
    polygonOffset: true,
    polygonOffsetFactor: -2,
    polygonOffsetUnits: -2,
  });

  const capLogoMat = new THREE.MeshStandardMaterial({
    color: 0xffffff,
    map: capLogoTex,
    metalness: 0.45,
    roughness: 0.24,
  });

  const mirrorTurnMat = new THREE.MeshStandardMaterial({
    color: 0xfef3c7,
    emissive: new THREE.Color(0xf59e0b),
    emissiveIntensity: 0.85,
    roughness: 0.18,
  });

  const brakeLightMat = new THREE.MeshStandardMaterial({
    color: 0xdc2626,
    emissive: new THREE.Color(0xff1a2b),
    emissiveIntensity: 1.65,
    roughness: 0.1,
  });

  const thirdBrakeMat = new THREE.MeshStandardMaterial({
    color: 0x7f1d1d,
    emissive: new THREE.Color(0xef4444),
    emissiveIntensity: 0.35,
    roughness: 0.18,
  });

  const plateMat = new THREE.MeshStandardMaterial({
    color: 0xffffff,
    map: plateTexture,
    roughness: 0.34,
    metalness: 0.08,
  });

  const shadowMat = new THREE.MeshBasicMaterial({
    map: contactShadowTexture,
    transparent: true,
    opacity: 0.8,
    depthWrite: false,
  });

  const coneMat = new THREE.MeshBasicMaterial({
    color: 0xe6f4ff,
    alphaMap: beamAlphaTex,
    transparent: true,
    opacity: 0.06,
    blending: THREE.AdditiveBlending,
    depthWrite: false,
    fog: false,
    side: THREE.FrontSide,
  });

  const flameMat = new THREE.MeshBasicMaterial({
    color: 0x38bdf8,
    transparent: true,
    opacity: 0.0,
    depthWrite: false,
  });

  materials.push(
    paintMat,
    glossBlackMat,
    matteCladdingMat,
    wheelWellMat,
    chromeMat,
    satinSilverMat,
    machinedAlloyMat,
    tireMat,
    brakeDiscMat,
    caliperMat,
    tintedGlassMat,
    panRoofGlassMat,
    smokedLensMat,
    interiorDarkMat,
    seatLeatherMat,
    dashScreenMat,
    headlightMat,
    drlMat,
    emblemMat,
    capLogoMat,
    mirrorTurnMat,
    brakeLightMat,
    thirdBrakeMat,
    plateMat,
    shadowMat,
    coneMat,
    flameMat
  );

  // =========================================================================
  // B. CONTACT SHADOW & SCULPTED MONOCOQUE LOWER BODY
  // =========================================================================
  const shadowGeo = new THREE.PlaneGeometry(2.55, 5.42);
  shadowGeo.rotateX(-Math.PI / 2);
  geometries.push(shadowGeo);
  const contactShadow = new THREE.Mesh(shadowGeo, shadowMat);
  contactShadow.position.y = 0.035;
  root.add(contactShadow);

  const lowerBodyGeo = buildSculptedLowerBodyGeometry();
  geometries.push(lowerBodyGeo);
  const lowerBody = new THREE.Mesh(lowerBodyGeo, paintMat);
  lowerBody.castShadow = true;
  lowerBody.receiveShadow = true;
  bodyGroup.add(lowerBody);

  // Dark underbody floor pan
  const underbodyGeo = new THREE.BoxGeometry(1.52, 0.08, 4.02);
  geometries.push(underbodyGeo);
  const underbody = new THREE.Mesh(underbodyGeo, matteCladdingMat);
  underbody.position.set(0, 0.245, 0);
  bodyGroup.add(underbody);

  // =========================================================================
  // C. FLUSH WHEEL-WELL LINERS, SUV ARCH CLADDING & SILVER ROCKER STRIP
  // =========================================================================
  const zF = TOGG_T10X_DIMENSIONS.wheelbase * 0.5; // +1.445
  const zR = -TOGG_T10X_DIMENSIONS.wheelbase * 0.5; // -1.445
  const wheelY = TOGG_T10X_DIMENSIONS.wheelRadius; // 0.365

  const archFlareGeo = createWheelArchFlareGeometry(0.422, 0.484, 0.072);
  // Single rotateZ(PI/2) aligns cylinder along X-axle with semicircle curving UP over the tire!
  const wellArcGeo = new THREE.CylinderGeometry(0.422, 0.422, 0.30, 22, 1, true, 0, Math.PI);
  wellArcGeo.rotateZ(Math.PI / 2);
  const wellBackGeo = new THREE.CircleGeometry(0.422, 20, 0, Math.PI);
  wellBackGeo.rotateY(Math.PI / 2);
  geometries.push(archFlareGeo, wellArcGeo, wellBackGeo);

  for (const side of [-1, 1] as const) {
    for (const wz of [zF, zR]) {
      const flare = new THREE.Mesh(archFlareGeo, matteCladdingMat);
      flare.position.set(side * 0.902, wheelY, wz);
      flare.castShadow = true;
      bodyGroup.add(flare);

      const liner = new THREE.Mesh(wellArcGeo, wheelWellMat);
      liner.position.set(side * 0.72, wheelY, wz);
      const backWall = new THREE.Mesh(wellBackGeo, wheelWellMat);
      backWall.position.set(side * 0.57, wheelY, wz);
      bodyGroup.add(liner, backWall);
    }

    // Matte-black lower SUV rocker cladding + sleek satin-silver lower door trim bar (matches photo!)
    const rockerGeo = new THREE.BoxGeometry(0.08, 0.125, 1.98);
    const silverRockerGeo = new THREE.BoxGeometry(0.022, 0.032, 1.88);
    geometries.push(rockerGeo, silverRockerGeo);

    const rocker = new THREE.Mesh(rockerGeo, matteCladdingMat);
    rocker.position.set(side * 0.89, 0.28, 0);
    const silverRocker = new THREE.Mesh(silverRockerGeo, satinSilverMat);
    silverRocker.position.set(side * 0.928, 0.335, 0);
    bodyGroup.add(rocker, silverRocker);
  }

  // =========================================================================
  // D. SCULPTED GREENHOUSE, DARK PRIVACY GLASS, 360° CHROME DLO & SILVER RAILS
  // =========================================================================
  const wFrontZ = 1.04;
  const wFrontY = 1.045;
  const wFrontHW = 0.835;

  const rFrontZ = 0.16;
  const rFrontY = 1.615;
  const rFrontHW = 0.655;

  const rMidZ = -0.58;
  const rMidY = 1.655;
  const rMidHW = 0.66;

  const rRearZ = -1.62;
  const rRearY = 1.595;
  const rRearHW = 0.625;

  const wRearZ = -2.08;
  const wRearY = 1.135;
  const wRearHW = 0.79;

  // --- D1. Dark Interior Cabin Silhouette + Panoramic Togg Cockpit Screen ---
  const interiorGroup = new THREE.Group();
  const cabinFloorGeo = new THREE.BoxGeometry(1.42, 0.12, 2.38);
  const consoleGeo = new THREE.BoxGeometry(0.26, 0.34, 1.48);
  const dashBaseGeo = new THREE.BoxGeometry(1.42, 0.28, 0.46);
  const dashScreenGeo = new THREE.PlaneGeometry(1.3, 0.16);
  const seatBackGeo = new THREE.BoxGeometry(0.44, 0.52, 0.12);
  const headrestGeo = new THREE.BoxGeometry(0.22, 0.16, 0.1);
  const rearBenchGeo = new THREE.BoxGeometry(1.32, 0.46, 0.14);
  const steerRimGeo = new THREE.TorusGeometry(0.15, 0.02, 8, 18);
  geometries.push(
    cabinFloorGeo,
    consoleGeo,
    dashBaseGeo,
    dashScreenGeo,
    seatBackGeo,
    headrestGeo,
    rearBenchGeo,
    steerRimGeo
  );

  const cabinFloor = new THREE.Mesh(cabinFloorGeo, interiorDarkMat);
  cabinFloor.position.set(0, 0.72, -0.35);
  const consoleBox = new THREE.Mesh(consoleGeo, interiorDarkMat);
  consoleBox.position.set(0, 0.92, 0.05);
  const dashBase = new THREE.Mesh(dashBaseGeo, interiorDarkMat);
  dashBase.position.set(0, 0.97, 0.66);
  const dashScreen = new THREE.Mesh(dashScreenGeo, dashScreenMat);
  dashScreen.position.set(0, 1.09, 0.46);
  dashScreen.rotation.x = -0.22;
  const rearBench = new THREE.Mesh(rearBenchGeo, seatLeatherMat);
  rearBench.position.set(0, 1.12, -1.14);
  rearBench.rotation.x = -0.16;
  const steerRim = new THREE.Mesh(steerRimGeo, interiorDarkMat);
  steerRim.position.set(0.37, 1.09, 0.34);
  steerRim.rotation.x = -0.34;
  interiorGroup.add(cabinFloor, consoleBox, dashBase, dashScreen, rearBench, steerRim);

  for (const sx of [-0.37, 0.37]) {
    const back = new THREE.Mesh(seatBackGeo, seatLeatherMat);
    back.position.set(sx, 1.13, -0.24);
    back.rotation.x = -0.18;
    const hr = new THREE.Mesh(headrestGeo, seatLeatherMat);
    hr.position.set(sx, 1.44, -0.3);
    interiorGroup.add(back, hr);
  }
  bodyGroup.add(interiorGroup);

  // --- D2. Curved Flush Dark Privacy Glass (Front Windshield, Side Glass, Rear Tailgate Glass) ---
  const frontWindGeo = createCurvedWindshieldGeometry(
    wFrontZ - 0.04,
    wFrontY,
    wFrontHW - 0.04,
    rFrontZ - 0.03,
    rFrontY,
    rFrontHW - 0.03,
    0.135,
    0.075,
    0.025,
    20,
    6
  );
  const rearWindGeo = createCurvedWindshieldGeometry(
    wRearZ + 0.02,
    wRearY,
    wRearHW - 0.08,
    rRearZ + 0.02,
    rRearY - 0.015,
    rRearHW - 0.05,
    -0.085,
    -0.055,
    0.022,
    18,
    5
  );
  geometries.push(frontWindGeo, rearWindGeo);

  const frontWindshield = new THREE.Mesh(frontWindGeo, tintedGlassMat);
  frontWindshield.renderOrder = 2;
  const rearWindow = new THREE.Mesh(rearWindGeo, tintedGlassMat);
  rearWindow.renderOrder = 2;
  bodyGroup.add(frontWindshield, rearWindow);

  // --- D3. Sculpted Painted A-Pillar -> Roof Cantrail -> Wide C/D-Pillar Haunches & 360° Chrome DLO ---
  for (const side of [-1, 1] as const) {
    // 3 connected curved tumblehome side window quads
    const pA_bot: [number, number, number] = [side * (wFrontHW - 0.005), wFrontY + 0.01, wFrontZ - 0.08];
    const pA_top: [number, number, number] = [side * (rFrontHW - 0.005), rFrontY - 0.015, rFrontZ - 0.01];
    const pB_bot: [number, number, number] = [side * (wFrontHW + 0.01), 1.07, -0.2];
    const pB_top: [number, number, number] = [side * (rMidHW - 0.005), rMidY - 0.02, -0.26];
    const pC_bot: [number, number, number] = [side * (wFrontHW + 0.005), 1.11, -1.16];
    const pC_top: [number, number, number] = [side * (rMidHW - 0.012), rMidY - 0.04, -1.12];
    const pD_bot: [number, number, number] = [side * (wRearHW - 0.01), 1.245, -1.72]; // Signature C/D kick-up
    const pD_top: [number, number, number] = [side * (rRearHW + 0.002), rRearY - 0.045, rRearZ + 0.08];

    const q1 =
      side === 1
        ? createQuadGeometry(pB_bot, pA_bot, pA_top, pB_top)
        : createQuadGeometry(pA_bot, pB_bot, pB_top, pA_top);
    const q2 =
      side === 1
        ? createQuadGeometry(pC_bot, pB_bot, pB_top, pC_top)
        : createQuadGeometry(pB_bot, pC_bot, pC_top, pB_top);
    const q3 =
      side === 1
        ? createQuadGeometry(pD_bot, pC_bot, pC_top, pD_top)
        : createQuadGeometry(pC_bot, pD_bot, pD_top, pC_top);
    geometries.push(q1, q2, q3);

    for (const qg of [q1, q2, q3]) {
      const m = new THREE.Mesh(qg, tintedGlassMat);
      m.renderOrder = 2;
      bodyGroup.add(m);
    }

    // Flush gloss-black B & C window divider pillars
    const bPillar = createBeamBetween(
      new THREE.Vector3(side * (wFrontHW + 0.012), 1.06, -0.2),
      new THREE.Vector3(side * (rMidHW - 0.002), rMidY - 0.015, -0.26),
      0.036,
      0.105,
      glossBlackMat,
      geometries
    );
    const cPillar = createBeamBetween(
      new THREE.Vector3(side * (wFrontHW + 0.008), 1.095, -1.16),
      new THREE.Vector3(side * (rMidHW - 0.01), rMidY - 0.035, -1.12),
      0.036,
      0.105,
      glossBlackMat,
      geometries
    );
    bodyGroup.add(bPillar, cPillar);

    // Organic Lofted Painted A-Pillar -> Roof Cantrail -> Wide Sculpted C/D-Pillar Haunch!
    const outerCantCurve = new THREE.CatmullRomCurve3([
      new THREE.Vector3(side * (wFrontHW + 0.005), wFrontY - 0.015, wFrontZ + 0.02),
      new THREE.Vector3(side * 0.76, 1.34, 0.62),
      new THREE.Vector3(side * (rFrontHW + 0.01), rFrontY + 0.005, rFrontZ + 0.02),
      new THREE.Vector3(side * (rMidHW + 0.015), rMidY + 0.008, rMidZ),
      new THREE.Vector3(side * (rRearHW + 0.012), rRearY + 0.008, rRearZ + 0.04),
      new THREE.Vector3(side * 0.71, 1.38, -1.80),
      new THREE.Vector3(side * (wRearHW + 0.012), wRearY - 0.03, -1.88),
    ]);
    const innerCantCurve = new THREE.CatmullRomCurve3([
      new THREE.Vector3(side * (wFrontHW - 0.055), wFrontY - 0.01, wFrontZ - 0.04),
      new THREE.Vector3(side * 0.695, 1.355, 0.56),
      new THREE.Vector3(side * (rFrontHW - 0.07), rFrontY + 0.022, rFrontZ - 0.02),
      new THREE.Vector3(side * (rMidHW - 0.08), rMidY + 0.025, rMidZ),
      new THREE.Vector3(side * (rRearHW - 0.085), rRearY + 0.022, rRearZ - 0.08),
      new THREE.Vector3(side * 0.66, 1.35, -2.01),
      new THREE.Vector3(side * (wRearHW - 0.06), wRearY - 0.03, -2.14),
    ]);

    const segs = 28;
    const outerPts = outerCantCurve.getPoints(segs);
    const innerPts = innerCantCurve.getPoints(segs);
    const thickPts = outerPts.map((_, idx) => {
      const t = idx / segs;
      const thick = t > 0.68 ? 0.075 : 0.048;
      return new THREE.Vector3(-side * thick, -0.035, 0);
    });

    const pillarShellGeo =
      side === 1
        ? createLoftedPillarRibbon(outerPts, innerPts, thickPts)
        : createLoftedPillarRibbon(innerPts, outerPts, thickPts);
    geometries.push(pillarShellGeo);
    const pillarShell = new THREE.Mesh(pillarShellGeo, paintMat);
    pillarShell.castShadow = true;
    pillarShell.receiveShadow = true;
    bodyGroup.add(pillarShell);

    // Full 360° Sleek Thin Chrome Window DLO Surround (signature Togg upward C-pillar kick!)
    const chromeLoopCurve = new THREE.CatmullRomCurve3(
      [
        new THREE.Vector3(side * (wFrontHW + 0.012), wFrontY + 0.008, wFrontZ - 0.1),
        new THREE.Vector3(side * (wFrontHW + 0.018), 1.062, 0.16),
        new THREE.Vector3(side * (wFrontHW + 0.018), 1.09, -0.78),
        new THREE.Vector3(side * (wFrontHW + 0.012), 1.125, -1.26),
        new THREE.Vector3(side * (wRearHW - 0.006), 1.248, -1.70), // Crisp upward kick flush with quarter glass
        new THREE.Vector3(side * (rRearHW + 0.008), rRearY - 0.045, rRearZ + 0.09),
        new THREE.Vector3(side * (rMidHW + 0.01), rMidY - 0.018, rMidZ),
        new THREE.Vector3(side * (rFrontHW + 0.008), rFrontY - 0.012, rFrontZ - 0.01),
        new THREE.Vector3(side * 0.752, 1.33, 0.56),
      ],
      true
    );
    const chromeLoopGeo = new THREE.TubeGeometry(chromeLoopCurve, 56, 0.0095, 8, true);
    geometries.push(chromeLoopGeo);
    bodyGroup.add(new THREE.Mesh(chromeLoopGeo, chromeMat));

    // Bright Satin-Silver Raised Aerodynamic Roof Rails (matches BOTH cars in user's photo!)
    const silverRailCurve = new THREE.CatmullRomCurve3([
      new THREE.Vector3(side * 0.575, rFrontY + 0.038, rFrontZ - 0.12),
      new THREE.Vector3(side * 0.58, rMidY + 0.046, rMidZ),
      new THREE.Vector3(side * 0.545, rRearY + 0.048, rRearZ + 0.16),
    ]);
    const silverRailGeo = new THREE.TubeGeometry(silverRailCurve, 22, 0.023, 10, false);
    const railFootGeo = new THREE.BoxGeometry(0.036, 0.034, 0.12);
    geometries.push(silverRailGeo, railFootGeo);

    const roofRail = new THREE.Mesh(silverRailGeo, satinSilverMat);
    roofRail.castShadow = true;
    const fFoot = new THREE.Mesh(railFootGeo, glossBlackMat);
    fFoot.position.set(side * 0.575, rFrontY + 0.022, rFrontZ - 0.16);
    const rFoot = new THREE.Mesh(railFootGeo, glossBlackMat);
    rFoot.position.set(side * 0.545, rRearY + 0.028, rRearZ + 0.2);
    bodyGroup.add(roofRail, fFoot, rFoot);
  }

  // --- D4. Gloss-Black Panoramic Glass Roof (Cam Tavan), Body-Colored Rear Roof Spoiler & Shark-Fin ---
  const panRoofGeo = createCurvedWindshieldGeometry(
    rFrontZ - 0.03,
    rFrontY + 0.018,
    0.585,
    rRearZ + 0.06,
    rRearY + 0.024,
    0.555,
    0.065,
    -0.045,
    0.034,
    14,
    8
  );
  // Subtle longitudinal dome crown along panoramic glass roof
  const panPos = panRoofGeo.attributes.position as THREE.BufferAttribute;
  for (let i = 0; i < panPos.count; i++) {
    const pz = panPos.getZ(i);
    const py = panPos.getY(i);
    const zNorm = THREE.MathUtils.clamp((pz - (rRearZ + 0.06)) / ((rFrontZ - 0.03) - (rRearZ + 0.06)), 0, 1);
    panPos.setY(i, py + Math.sin(zNorm * Math.PI) * 0.03);
  }
  panPos.needsUpdate = true;
  panRoofGeo.computeVertexNormals();
  geometries.push(panRoofGeo);
  bodyGroup.add(new THREE.Mesh(panRoofGeo, panRoofGlassMat));

  // Body-Colored Curved Integrated Upper Rear Roof Spoiler (flush-tapered, zero pointed tips!)
  const spSegs = 16;
  const spBot: THREE.Vector3[] = [];
  const spTop: THREE.Vector3[] = [];
  for (let i = 0; i <= spSegs; i++) {
    const u = (i / spSegs) * 2 - 1;
    const xLead = u * 0.605;
    const xTip = u * 0.565;
    const zLead = rRearZ + 0.12 - (1 - u * u) * 0.04;
    const zTip = rRearZ - 0.22 - (1 - u * u) * 0.045;
    const yCrown = (1 - u * u) * 0.024;
    spBot.push(new THREE.Vector3(xLead, rRearY + 0.022 + yCrown, zLead));
    spTop.push(new THREE.Vector3(xTip, rRearY - 0.022 + yCrown, zTip));
  }
  const spoilerGeo = createCurvedSolidStrip(spBot, spTop, new THREE.Vector3(0, -0.055, 0.05));
  const thirdBrakeGeo = new THREE.BoxGeometry(0.36, 0.018, 0.022);
  geometries.push(spoilerGeo, thirdBrakeGeo);

  const roofSpoiler = new THREE.Mesh(spoilerGeo, paintMat);
  roofSpoiler.castShadow = true;
  const thirdBrake = new THREE.Mesh(thirdBrakeGeo, thirdBrakeMat);
  thirdBrake.position.set(0, rRearY - 0.036, rRearZ - 0.26);
  bodyGroup.add(roofSpoiler, thirdBrake);

  // Gloss-Black Side Spoiler Winglets tucked flush beneath the body-colored roof spoiler
  const wingletGeo = new THREE.BoxGeometry(0.026, 0.28, 0.11);
  geometries.push(wingletGeo);
  for (const side of [-1, 1] as const) {
    const wl = new THREE.Mesh(wingletGeo, glossBlackMat);
    wl.position.set(side * 0.60, 1.37, -1.84);
    wl.rotation.x = 0.54;
    wl.rotation.z = -side * 0.16;
    bodyGroup.add(wl);
  }

  // Shark-Fin Roof Antenna
  const finShape = new THREE.Shape();
  finShape.moveTo(-0.09, 0);
  finShape.lineTo(0.09, 0);
  finShape.quadraticCurveTo(0.02, 0.05, -0.075, 0.078);
  finShape.quadraticCurveTo(-0.1, 0.035, -0.09, 0);
  const finGeo = new THREE.ExtrudeGeometry(finShape, {
    depth: 0.026,
    bevelEnabled: true,
    bevelThickness: 0.007,
    bevelSize: 0.005,
    bevelSegments: 2,
  });
  finGeo.translate(0, 0, -0.013);
  finGeo.rotateY(-Math.PI / 2);
  geometries.push(finGeo);
  const sharkFin = new THREE.Mesh(finGeo, glossBlackMat);
  sharkFin.position.set(0, rRearY + 0.044, -1.34);
  bodyGroup.add(sharkFin);

  // =========================================================================
  // E. AERODYNAMIC DOOR MIRRORS & FLUSH DOOR HANDLES
  // =========================================================================
  const mirrorCapGeo = new THREE.SphereGeometry(0.105, 16, 12);
  mirrorCapGeo.scale(1.24, 0.66, 0.84);
  const mirrorStalkGeo = new THREE.BoxGeometry(0.13, 0.04, 0.06);
  const mirrorTurnGeo = new THREE.BoxGeometry(0.17, 0.016, 0.02);
  const handleGeo = new THREE.BoxGeometry(0.024, 0.034, 0.185);
  const handleRecessGeo = new THREE.BoxGeometry(0.014, 0.048, 0.205);
  geometries.push(mirrorCapGeo, mirrorStalkGeo, mirrorTurnGeo, handleGeo, handleRecessGeo);

  for (const side of [-1, 1] as const) {
    const mirrorGroup = new THREE.Group();
    mirrorGroup.position.set(side * 0.945, 1.075, 0.62);

    const stalk = new THREE.Mesh(mirrorStalkGeo, glossBlackMat);
    stalk.position.set(-side * 0.085, -0.026, 0.01);
    stalk.rotation.z = side * 0.28;

    const cap = new THREE.Mesh(mirrorCapGeo, paintMat);
    cap.castShadow = true;

    const turnStrip = new THREE.Mesh(mirrorTurnGeo, mirrorTurnMat);
    turnStrip.position.set(side * 0.02, -0.004, 0.084);
    mirrorGroup.add(stalk, cap, turnStrip);
    bodyGroup.add(mirrorGroup);

    for (const hz of [0.18, -0.76]) {
      const recess = new THREE.Mesh(handleRecessGeo, glossBlackMat);
      recess.position.set(side * 0.892, 0.92, hz);
      const handle = new THREE.Mesh(handleGeo, paintMat);
      handle.position.set(side * 0.904, 0.92, hz);
      bodyGroup.add(recess, handle);
    }
  }

  // =========================================================================
  // F. PHOTO-ACCURATE FRONT FASCIA:
  //    - Hood-Mounted TOGG Diamond Emblem (ABOVE Grille!)
  //    - Curved 15-Bar Vertical Chrome Tulip Grille + Under-Headlight Chrome Wing
  //    - Swept 3-Projector Matrix LED Headlights + Continuous Upper Brow DRL
  //    - Triangular Corner Bumper Intakes + Boomerang Trim + Curved Silver Skid Plate
  // =========================================================================

  // F1. Curved Inverted-Trapezoid Tulip Grille Backing
  const gSegs = 20;
  const gBotPts: THREE.Vector3[] = [];
  const gTopPts: THREE.Vector3[] = [];
  const grilleBottomY = (x: number): number => {
    const ax = Math.abs(x);
    if (ax <= 0.31) return 0.515;
    const t = THREE.MathUtils.clamp((ax - 0.31) / (0.51 - 0.31), 0, 1);
    return THREE.MathUtils.lerp(0.515, 0.745, t * t * (3 - 2 * t));
  };

  for (let i = 0; i <= gSegs; i++) {
    const x = THREE.MathUtils.lerp(-0.505, 0.505, i / gSegs);
    const yBot = grilleBottomY(x);
    const yTop = 0.82 - Math.abs(x) * 0.032;
    const zSurf = frontNoseZ(x, 2.306);
    gBotPts.push(new THREE.Vector3(x, yBot, zSurf));
    gTopPts.push(new THREE.Vector3(x, yTop, zSurf - 0.014));
  }
  const grilleBackGeo = createCurvedSolidStrip(gBotPts, gTopPts, new THREE.Vector3(0, 0, -0.065));
  geometries.push(grilleBackGeo);
  bodyGroup.add(new THREE.Mesh(grilleBackGeo, glossBlackMat));

  // F2. 15 Continuous Uninterrupted Slim Vertical Chrome Tulip Slats with crisp dark gaps (exact photo match!)
  const slatUnitGeo = new THREE.BoxGeometry(0.0125, 1.0, 0.032);
  geometries.push(slatUnitGeo);
  const slatCount = 15;
  for (let i = 0; i < slatCount; i++) {
    const u = (i / (slatCount - 1)) * 2 - 1; // -1 .. +1
    const x = u * 0.455;
    const yBot = grilleBottomY(x) + 0.018;
    const yTop = 0.81 - Math.abs(x) * 0.03;
    const h = Math.max(0.06, yTop - yBot);
    const yMid = (yBot + yTop) * 0.5;
    const zPos = frontNoseZ(x, 2.313);

    const slat = new THREE.Mesh(slatUnitGeo, chromeMat);
    slat.scale.set(1, h, 1);
    slat.position.set(x, yMid, zPos);
    slat.rotation.y = frontNoseYaw(x);
    slat.rotation.z = -u * 0.045;
    bodyGroup.add(slat);
  }

  // F3. Continuous Bright Chrome Grille Cradle & Under-Headlight Sweeping Wing Molding
  const cradlePts: THREE.Vector3[] = [];
  const wingXs = [
    -0.84, -0.74, -0.62, -0.51, -0.44, -0.35, -0.24, -0.12, 0, 0.12, 0.24, 0.35, 0.44, 0.51, 0.62, 0.74, 0.84,
  ];
  for (const wx of wingXs) {
    const ax = Math.abs(wx);
    let wy: number;
    if (ax <= 0.51) {
      wy = grilleBottomY(wx) - 0.008;
    } else {
      // Sweeps outward right underneath both headlights!
      const wt = (ax - 0.51) / (0.84 - 0.51);
      wy = THREE.MathUtils.lerp(0.738, 0.79, wt);
    }
    cradlePts.push(new THREE.Vector3(wx, wy, frontNoseZ(wx, 2.316)));
  }
  const cradleCurve = new THREE.CatmullRomCurve3(cradlePts);
  const cradleGeo = new THREE.TubeGeometry(cradleCurve, 56, 0.0155, 8, false);
  geometries.push(cradleGeo);
  bodyGroup.add(new THREE.Mesh(cradleGeo, chromeMat));

  // Upper chrome trim bar along top edge of tulip grille under the hood lip
  const upperLipPts: THREE.Vector3[] = [];
  for (let i = 0; i <= 14; i++) {
    const x = THREE.MathUtils.lerp(-0.52, 0.52, i / 14);
    upperLipPts.push(new THREE.Vector3(x, 0.826 - Math.abs(x) * 0.025, frontNoseZ(x, 2.298)));
  }
  const upperLipGeo = new THREE.TubeGeometry(new THREE.CatmullRomCurve3(upperLipPts), 28, 0.0105, 6, false);
  geometries.push(upperLipGeo);
  bodyGroup.add(new THREE.Mesh(upperLipGeo, chromeMat));

  // F4. TOGG Dual-Arrow Diamond Emblem MOUNTED PROUD ON THE FRONT HOOD NOSE (sampled from exact hood surface!)
  const bodyPosAttr = lowerBodyGeo.attributes.position as THREE.BufferAttribute;
  let hoodFrontY = 0.92;
  let hoodBackY = 0.96;
  for (let i = 0; i < bodyPosAttr.count; i++) {
    const vx = bodyPosAttr.getX(i);
    const vy = bodyPosAttr.getY(i);
    const vz = bodyPosAttr.getZ(i);
    if (Math.abs(vx) < 0.09 && vy > 0.84) {
      if (Math.abs(vz - 2.18) < 0.05 && vy > hoodFrontY) hoodFrontY = vy;
      if (Math.abs(vz - 2.02) < 0.05 && vy > hoodBackY) hoodBackY = vy;
    }
  }
  const hoodEmblemZ = 2.10;
  const hoodEmblemY = (hoodFrontY + hoodBackY) * 0.5 + 0.014;
  const hoodPitch = Math.atan2(hoodBackY - hoodFrontY, 2.18 - 2.02);

  const frontEmblemGeo = new THREE.PlaneGeometry(0.18, 0.18);
  geometries.push(frontEmblemGeo);
  const frontEmblem = new THREE.Mesh(frontEmblemGeo, emblemMat);
  frontEmblem.position.set(0, hoodEmblemY, hoodEmblemZ);
  frontEmblem.rotation.x = -Math.PI * 0.5 + hoodPitch;
  bodyGroup.add(frontEmblem);

  // F5. Swept Dark-Housing Triple-Projector Matrix LED Headlights + Continuous Upper LED Brow DRL
  const projLensGeo = new THREE.BoxGeometry(0.068, 0.044, 0.036);
  const projBezelGeo = new THREE.BoxGeometry(0.078, 0.054, 0.022);
  geometries.push(projLensGeo, projBezelGeo);

  for (const side of [-1, 1] as const) {
    // Curved dark headlight housing spanning x = side * [0.50 .. 0.855]
    const hlBot: THREE.Vector3[] = [];
    const hlTop: THREE.Vector3[] = [];
    const browPts: THREE.Vector3[] = [];
    for (let i = 0; i <= 8; i++) {
      const t = i / 8;
      const x = side * THREE.MathUtils.lerp(0.5, 0.855, t);
      const yB = THREE.MathUtils.lerp(0.752, 0.802, t);
      const yT = THREE.MathUtils.lerp(0.832, 0.878, t);
      const zS = frontNoseZ(x, 2.304);
      hlBot.push(new THREE.Vector3(x, yB, zS));
      hlTop.push(new THREE.Vector3(x, yT, zS - 0.018));
      browPts.push(new THREE.Vector3(x, yT - 0.008, zS - 0.004));
    }
    const hlBackGeo =
      side === 1
        ? createCurvedSolidStrip(hlBot, hlTop, new THREE.Vector3(0, 0, -0.09))
        : createCurvedSolidStrip([...hlBot].reverse(), [...hlTop].reverse(), new THREE.Vector3(0, 0, -0.09));
    const browGeo = new THREE.TubeGeometry(new THREE.CatmullRomCurve3(browPts), 16, 0.011, 6, false);
    geometries.push(hlBackGeo, browGeo);

    bodyGroup.add(new THREE.Mesh(hlBackGeo, glossBlackMat));
    bodyGroup.add(new THREE.Mesh(browGeo, drlMat));

    // 3 distinct bright rectangular crystalline LED projector cubes inside each smoked headlight!
    for (const pt of [0.22, 0.48, 0.74]) {
      const px = side * THREE.MathUtils.lerp(0.51, 0.84, pt);
      const py = THREE.MathUtils.lerp(0.785, 0.832, pt);
      const pz = frontNoseZ(px, 2.306);
      const yaw = frontNoseYaw(px);

      const bezel = new THREE.Mesh(projBezelGeo, chromeMat);
      bezel.position.set(px, py, pz - 0.004);
      bezel.rotation.y = yaw;
      const lens = new THREE.Mesh(projLensGeo, headlightMat);
      lens.position.set(px, py, pz + 0.005);
      lens.rotation.y = yaw;
      bodyGroup.add(bezel, lens);
    }
  }

  // F6. Triangular Outer Front Bumper Intakes + Angled Chrome/LED Boomerang Trim + Fog Lens
  const fogLensGeo = new THREE.CylinderGeometry(0.032, 0.032, 0.025, 14);
  fogLensGeo.rotateX(Math.PI / 2);
  const fogRingGeo = new THREE.TorusGeometry(0.036, 0.007, 8, 16);
  geometries.push(fogLensGeo, fogRingGeo);

  for (const side of [-1, 1] as const) {
    // Dark triangular pocket following the curved bumper cheek
    const pInner = new THREE.Vector3(side * 0.56, 0.565, frontNoseZ(side * 0.56, 2.308));
    const pOuterTop = new THREE.Vector3(side * 0.835, 0.595, frontNoseZ(side * 0.835, 2.306));
    const pOuterBot = new THREE.Vector3(side * 0.785, 0.345, frontNoseZ(side * 0.785, 2.302));

    const triGeo = new THREE.BufferGeometry();
    const verts =
      side === 1
        ? [pInner.x, pInner.y, pInner.z, pOuterBot.x, pOuterBot.y, pOuterBot.z, pOuterTop.x, pOuterTop.y, pOuterTop.z]
        : [pInner.x, pInner.y, pInner.z, pOuterTop.x, pOuterTop.y, pOuterTop.z, pOuterBot.x, pOuterBot.y, pOuterBot.z];
    triGeo.setAttribute('position', new THREE.Float32BufferAttribute(verts, 3));
    triGeo.computeVertexNormals();
    geometries.push(triGeo);
    bodyGroup.add(new THREE.Mesh(triGeo, glossBlackMat));

    // Signature angled < / > boomerang chrome/satin trim framing the top & diagonal edge!
    const boomCurve = new THREE.CatmullRomCurve3([
      new THREE.Vector3(side * 0.835, 0.60, frontNoseZ(side * 0.835, 2.316)),
      new THREE.Vector3(side * 0.69, 0.585, frontNoseZ(side * 0.69, 2.318)),
      new THREE.Vector3(side * 0.565, 0.562, frontNoseZ(side * 0.565, 2.318)),
      new THREE.Vector3(side * 0.675, 0.455, frontNoseZ(side * 0.675, 2.316)),
      new THREE.Vector3(side * 0.775, 0.35, frontNoseZ(side * 0.775, 2.312)),
    ]);
    const boomGeo = new THREE.TubeGeometry(boomCurve, 24, 0.0125, 8, false);
    geometries.push(boomGeo);
    bodyGroup.add(new THREE.Mesh(boomGeo, satinSilverMat));

    // Round fog/cornering projector tucked inside the dark corner triangle (exact photo match!)
    const fx = side * 0.735;
    const fy = 0.505;
    const fz = frontNoseZ(fx, 2.31);
    const fYaw = frontNoseYaw(fx);
    const fogLens = new THREE.Mesh(fogLensGeo, headlightMat);
    fogLens.position.set(fx, fy, fz);
    fogLens.rotation.y = fYaw;
    const fogRing = new THREE.Mesh(fogRingGeo, chromeMat);
    fogRing.position.set(fx, fy, fz + 0.008);
    fogRing.rotation.y = fYaw;
    bodyGroup.add(fogLens, fogRing);
  }

  // F7. Curved Lower Front Intake Valence & Satin-Silver Front Skid Plate
  const fSkidBot: THREE.Vector3[] = [];
  const fSkidTop: THREE.Vector3[] = [];
  const fValBot: THREE.Vector3[] = [];
  const fValTop: THREE.Vector3[] = [];
  for (let i = 0; i <= 14; i++) {
    const x = THREE.MathUtils.lerp(-0.56, 0.56, i / 14);
    const zChin = frontNoseZ(x, 2.288);
    fSkidBot.push(new THREE.Vector3(x, 0.245, zChin - 0.025));
    fSkidTop.push(new THREE.Vector3(x, 0.305, zChin + 0.008));

    const xv = THREE.MathUtils.lerp(-0.74, 0.74, i / 14);
    const zVal = frontNoseZ(xv, 2.295);
    fValBot.push(new THREE.Vector3(xv, 0.265, zVal - 0.02));
    fValTop.push(new THREE.Vector3(xv, 0.385, zVal));
  }
  const frontValenceGeo = createCurvedSolidStrip(fValBot, fValTop, new THREE.Vector3(0, 0, -0.09));
  const frontSkidGeo = createCurvedSolidStrip(fSkidBot, fSkidTop, new THREE.Vector3(0, 0, -0.08));
  geometries.push(frontValenceGeo, frontSkidGeo);
  bodyGroup.add(new THREE.Mesh(frontValenceGeo, matteCladdingMat), new THREE.Mesh(frontSkidGeo, satinSilverMat));

  // =========================================================================
  // G. PHOTO-ACCURATE REAR FASCIA (MATCHED TO TOP-LEFT REAR CAR IN PHOTO):
  //    - Tailgate TOGG Diamond Emblem ABOVE Full-Width Curved Ruby LED Lightbar
  //    - Continuous Curved Full-Width LED Bar + Sculpted Outer Wrap-Around Clusters
  //    - Wide Prominent Curved Satin-Silver Rear Skid Plate / Diffuser + Reflectors
  // =========================================================================

  // G1. Rear Tailgate TOGG Dual-Arrow Diamond Emblem (centered ABOVE the red LED lightbar!)
  const rearEmblemGeo = new THREE.PlaneGeometry(0.145, 0.145);
  geometries.push(rearEmblemGeo);
  const rearEmblem = new THREE.Mesh(rearEmblemGeo, emblemMat);
  rearEmblem.position.set(0, 1.045, rearTailZ(0, -2.288));
  rearEmblem.rotation.y = Math.PI;
  rearEmblem.rotation.x = 0.16;
  bodyGroup.add(rearEmblem);

  // G2. Curved Full-Width 3D Ruby LED Taillight Bar + Outer Sculpted Clusters
  const rSegs = 24;
  const rHouseBot: THREE.Vector3[] = [];
  const rHouseTop: THREE.Vector3[] = [];
  const rLedBot: THREE.Vector3[] = [];
  const rLedTop: THREE.Vector3[] = [];
  const rLensBot: THREE.Vector3[] = [];
  const rLensTop: THREE.Vector3[] = [];

  for (let i = 0; i <= rSegs; i++) {
    const x = THREE.MathUtils.lerp(-0.82, 0.82, i / rSegs);
    const ax = Math.abs(x);
    // Slim center bridge widening smoothly into bold outer tail-lamp clusters (exact photo match!)
    const wingExpand = THREE.MathUtils.smoothstep(ax, 0.44, 0.72);
    const halfHHouse = THREE.MathUtils.lerp(0.042, 0.068, wingExpand);
    const halfHLed = THREE.MathUtils.lerp(0.017, 0.036, wingExpand);
    const yC = 0.945 + wingExpand * 0.014;
    const zSurf = rearTailZ(x, -2.306);

    rHouseBot.push(new THREE.Vector3(x, yC - halfHHouse, zSurf + 0.012));
    rHouseTop.push(new THREE.Vector3(x, yC + halfHHouse, zSurf + 0.012));

    rLedBot.push(new THREE.Vector3(x, yC - halfHLed, zSurf - 0.008));
    rLedTop.push(new THREE.Vector3(x, yC + halfHLed, zSurf - 0.008));

    rLensBot.push(new THREE.Vector3(x, yC - halfHHouse - 0.003, zSurf - 0.018));
    rLensTop.push(new THREE.Vector3(x, yC + halfHHouse + 0.003, zSurf - 0.018));
  }

  // Reverse vertex order for rear-facing (-Z) outward normals
  const rearHousingGeo = createCurvedSolidStrip(
    [...rHouseBot].reverse(),
    [...rHouseTop].reverse(),
    new THREE.Vector3(0, 0, 0.07)
  );
  const rearLedBarGeo = createCurvedSolidStrip(
    [...rLedBot].reverse(),
    [...rLedTop].reverse(),
    new THREE.Vector3(0, 0, 0.035)
  );
  const rearLensGeo = createCurvedSolidStrip(
    [...rLensBot].reverse(),
    [...rLensTop].reverse(),
    new THREE.Vector3(0, 0, 0.015)
  );
  geometries.push(rearHousingGeo, rearLedBarGeo, rearLensGeo);

  const rearHousing = new THREE.Mesh(rearHousingGeo, glossBlackMat);
  const rearLedBar = new THREE.Mesh(rearLedBarGeo, brakeLightMat);
  const rearLens = new THREE.Mesh(rearLensGeo, smokedLensMat);
  rearLens.renderOrder = 3;
  bodyGroup.add(rearHousing, rearLedBar, rearLens);

  // Wrap-around quarter-fender red tail-lamp blades sweeping forward along the side shoulder
  const wrapTailGeo = new THREE.BoxGeometry(0.048, 0.068, 0.24);
  const wrapHousingGeo = new THREE.BoxGeometry(0.04, 0.098, 0.27);
  geometries.push(wrapTailGeo, wrapHousingGeo);
  for (const side of [-1, 1] as const) {
    const wh = new THREE.Mesh(wrapHousingGeo, glossBlackMat);
    wh.position.set(side * 0.85, 0.96, -2.06);
    wh.rotation.y = side * 0.14;
    const wt = new THREE.Mesh(wrapTailGeo, brakeLightMat);
    wt.position.set(side * 0.858, 0.96, -2.06);
    wt.rotation.y = side * 0.14;
    bodyGroup.add(wh, wt);
  }

  // G3. Sculpted Dark Rear Lower Bumper Cladding + Prominent Wide Satin-Silver Rear Skid Plate (exact photo match!)
  const rValBot: THREE.Vector3[] = [];
  const rValTop: THREE.Vector3[] = [];
  const rSkidBot: THREE.Vector3[] = [];
  const rSkidTop: THREE.Vector3[] = [];
  const rInsertBot: THREE.Vector3[] = [];
  const rInsertTop: THREE.Vector3[] = [];

  for (let i = 0; i <= 18; i++) {
    const xv = THREE.MathUtils.lerp(-0.82, 0.82, i / 18);
    const zV = rearTailZ(xv, -2.275);
    rValBot.push(new THREE.Vector3(xv, 0.275, zV + 0.055));
    rValTop.push(new THREE.Vector3(xv, 0.465, zV - 0.008));

    const xs = THREE.MathUtils.lerp(-0.62, 0.62, i / 18);
    const ax = Math.abs(xs);
    const zS = rearTailZ(xs, -2.288);
    const topTaper = THREE.MathUtils.smoothstep(ax, 0.44, 0.62);
    rSkidBot.push(new THREE.Vector3(xs, 0.275, zS + 0.032));
    rSkidTop.push(new THREE.Vector3(xs, 0.415 - topTaper * 0.045, zS - 0.012));

    const xi = THREE.MathUtils.lerp(-0.42, 0.42, i / 18);
    const zI = rearTailZ(xi, -2.295);
    rInsertBot.push(new THREE.Vector3(xi, 0.295, zI + 0.015));
    rInsertTop.push(new THREE.Vector3(xi, 0.345, zI - 0.005));
  }

  const rearValenceGeo = createCurvedSolidStrip(
    [...rValBot].reverse(),
    [...rValTop].reverse(),
    new THREE.Vector3(0, 0, 0.12)
  );
  const rearSkidGeo = createCurvedSolidStrip(
    [...rSkidBot].reverse(),
    [...rSkidTop].reverse(),
    new THREE.Vector3(0, 0, 0.08)
  );
  const rearDarkSlotGeo = createCurvedSolidStrip(
    [...rInsertBot].reverse(),
    [...rInsertTop].reverse(),
    new THREE.Vector3(0, 0, 0.05)
  );
  geometries.push(rearValenceGeo, rearSkidGeo, rearDarkSlotGeo);
  bodyGroup.add(
    new THREE.Mesh(rearValenceGeo, matteCladdingMat),
    new THREE.Mesh(rearSkidGeo, satinSilverMat),
    new THREE.Mesh(rearDarkSlotGeo, glossBlackMat)
  );

  // Slim Rear Corner Reflectors & Rear Wiper (flush inside curved bumper corners)
  const rearReflGeo = new THREE.BoxGeometry(0.18, 0.026, 0.022);
  const rearWiperGeo = new THREE.BoxGeometry(0.3, 0.02, 0.022);
  geometries.push(rearReflGeo, rearWiperGeo);
  for (const side of [-1, 1] as const) {
    const rx = side * 0.62;
    const refl = new THREE.Mesh(rearReflGeo, brakeLightMat);
    refl.position.set(rx, 0.455, rearTailZ(rx, -2.286));
    refl.rotation.y = rearTailYaw(rx);
    bodyGroup.add(refl);
  }
  const rearWiper = new THREE.Mesh(rearWiperGeo, matteCladdingMat);
  rearWiper.position.set(0.11, 1.155, -2.14);
  rearWiper.rotation.z = 0.08;
  bodyGroup.add(rearWiper);

  // =========================================================================
  // H. AUTHENTIC TURKISH 43 KÜTAHYA FRONT & REAR LICENSE PLATES
  // =========================================================================
  const plateGeo = new THREE.PlaneGeometry(0.54, 0.132);
  const plateBackGeo = new THREE.BoxGeometry(0.56, 0.15, 0.022);
  geometries.push(plateGeo, plateBackGeo);

  const frontPlateBack = new THREE.Mesh(plateBackGeo, glossBlackMat);
  frontPlateBack.position.set(0, 0.415, frontNoseZ(0, 2.304));
  const frontPlate = new THREE.Mesh(plateGeo, plateMat);
  frontPlate.position.set(0, 0.415, frontNoseZ(0, 2.317));

  const rearPlateBack = new THREE.Mesh(plateBackGeo, glossBlackMat);
  rearPlateBack.position.set(0, 0.695, rearTailZ(0, -2.286));
  const rearPlate = new THREE.Mesh(plateGeo, plateMat);
  rearPlate.position.set(0, 0.695, rearTailZ(0, -2.299));
  rearPlate.rotation.y = Math.PI;
  bodyGroup.add(frontPlateBack, frontPlate, rearPlateBack, rearPlate);

  // =========================================================================
  // I. HEADLIGHT NIGHT CONES & ELECTRIC BOOST CONES
  // =========================================================================
  const coneGeo = new THREE.ConeGeometry(2.5, 24, 24, 1, true);
  coneGeo.rotateX(-Math.PI / 2);
  coneGeo.translate(0, 0, 12);
  const flameGeo = new THREE.ConeGeometry(0.13, 1.25, 8);
  flameGeo.rotateX(-Math.PI / 2);
  flameGeo.translate(0, 0, -0.62);
  geometries.push(coneGeo, flameGeo);

  const headlightConeLeft = new THREE.Mesh(coneGeo, coneMat);
  headlightConeLeft.position.set(0.66, 0.8, 2.24);
  headlightConeLeft.rotation.x = 0.035;
  headlightConeLeft.visible = false;
  const headlightConeRight = new THREE.Mesh(coneGeo, coneMat);
  headlightConeRight.position.set(-0.66, 0.8, 2.24);
  headlightConeRight.rotation.x = 0.035;
  headlightConeRight.visible = false;
  bodyGroup.add(headlightConeLeft, headlightConeRight);

  const nitroFlames: THREE.Mesh[] = [];
  for (const ex of [-0.46, 0.46]) {
    const flame = new THREE.Mesh(flameGeo, flameMat);
    flame.position.set(ex, 0.34, -2.31);
    flame.visible = false;
    bodyGroup.add(flame);
    nitroFlames.push(flame);
  }

  // =========================================================================
  // J. 19-INCH MULTI-SPOKE BI-TONE DIAMOND-CUT ALLOY WHEELS & STEER PIVOTS
  // =========================================================================
  const frontSteerPivots: THREE.Group[] = [];
  const frontWheels: THREE.Object3D[] = [];
  const rearWheels: THREE.Object3D[] = [];
  const halfTrack = TOGG_T10X_DIMENSIONS.trackWidth * 0.5; // ±0.815m

  for (const side of [-1, 1] as const) {
    const { spinGroup, caliperMesh } = buildTogg19InchWheel(
      side,
      tireMat,
      machinedAlloyMat,
      glossBlackMat,
      brakeDiscMat,
      caliperMat,
      capLogoMat,
      geometries
    );
    const pivot = new THREE.Group();
    pivot.position.set(side * halfTrack, wheelY, zF);
    pivot.add(caliperMesh, spinGroup);
    root.add(pivot);
    frontSteerPivots.push(pivot);
    frontWheels.push(spinGroup);
  }

  for (const side of [-1, 1] as const) {
    const { spinGroup, caliperMesh } = buildTogg19InchWheel(
      side,
      tireMat,
      machinedAlloyMat,
      glossBlackMat,
      brakeDiscMat,
      caliperMat,
      capLogoMat,
      geometries
    );
    const rearHub = new THREE.Group();
    rearHub.position.set(side * halfTrack, wheelY, zR);
    rearHub.add(caliperMesh, spinGroup);
    root.add(rearHub);
    rearWheels.push(spinGroup);
  }

  const allWheels = [...frontWheels, ...rearWheels];
  let headlightsBaseOn = false;
  let highBeamFlashActive = false;

  return {
    root,
    bodyGroup,
    frontSteerPivots,
    frontWheels,
    rearWheels,
    wheels: allWheels,
    brakeLightMat,
    headlightConeLeft,
    headlightConeRight,
    nitroFlames,
    setPaintColor: (hex: string) => {
      paintMat.color.set(hex);
    },
    setBrakeLight: (active: boolean) => {
      brakeLightMat.emissiveIntensity = active ? 3.8 : 1.65;
      thirdBrakeMat.emissiveIntensity = active ? 3.6 : 0.35;
    },
    setHeadlights: (on: boolean) => {
      headlightsBaseOn = on;
      headlightMat.emissiveIntensity = highBeamFlashActive ? 4.8 : on ? 3.0 : 0.92;
      drlMat.emissiveIntensity = highBeamFlashActive ? 3.6 : on ? 2.5 : 1.08;
      emblemMat.emissiveIntensity = on ? 1.15 : 0.48;
      dashScreenMat.emissiveIntensity = on ? 1.25 : 0.85;
      headlightConeLeft.visible = on;
      headlightConeRight.visible = on;
    },
    setHighBeamFlash: (active: boolean) => {
      highBeamFlashActive = active;
      headlightMat.emissiveIntensity = active ? 4.8 : headlightsBaseOn ? 3.0 : 0.92;
      drlMat.emissiveIntensity = active ? 3.6 : headlightsBaseOn ? 2.5 : 1.08;
    },
    setNitroFlames: (intensity: number, elapsed: number) => {
      const active = intensity > 0.05;
      flameMat.opacity = active ? 0.68 + Math.sin(elapsed * 55) * 0.2 : 0;
      for (const f of nitroFlames) {
        f.visible = active;
        if (active) {
          const s = 0.8 + Math.sin(elapsed * 48) * 0.28;
          f.scale.set(1, 1, s * intensity);
        }
      }
    },
    updateBeacon: () => {
      // No roof beacon on Togg T10X
    },
    dispose: () => {
      for (const g of geometries) g.dispose();
      for (const m of materials) m.dispose();
      for (const t of textures) t.dispose();
    },
  };
}
