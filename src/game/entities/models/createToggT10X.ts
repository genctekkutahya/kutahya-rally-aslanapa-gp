import * as THREE from 'three';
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

/**
 * Generates Togg's iconic wall-to-wall panoramic digital cockpit screen texture
 * (driver instrument cluster + central navigation + passenger display).
 */
function createPanoramicDashboardTexture(maxAnisotropy: number): THREE.CanvasTexture {
  const c = document.createElement('canvas');
  c.width = 512;
  c.height = 96;
  const ctx = c.getContext('2d')!;

  ctx.fillStyle = '#060c18';
  ctx.fillRect(0, 0, 512, 96);

  // Subtle cyan/turquoise ambient light bar across top & bottom
  const glow = ctx.createLinearGradient(0, 0, 512, 0);
  glow.addColorStop(0, '#0ea5e9');
  glow.addColorStop(0.5, '#14b8a6');
  glow.addColorStop(1, '#38bdf8');
  ctx.fillStyle = glow;
  ctx.fillRect(8, 6, 496, 3);
  ctx.fillRect(8, 87, 496, 3);

  // Left driver cluster (circular EV power & speed dial)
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

  // Center infotainment navigation card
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

  // Right passenger media widgets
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

/**
 * Generates a metallic ventilated brake rotor texture with cross-drilled cooling vents.
 */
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

  // Subtle radial brushed wear rings
  ctx.strokeStyle = 'rgba(255,255,255,0.22)';
  ctx.lineWidth = 1.5;
  for (let r = 58; r <= 116; r += 8) {
    ctx.beginPath();
    ctx.arc(128, 128, r, 0, Math.PI * 2);
    ctx.stroke();
  }

  // Ventilated drilled holes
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

/**
 * Helper to create a quad mesh from 4 ordered 3D corner points (CCW facing outward).
 */
function createQuadGeometry(
  p0: [number, number, number],
  p1: [number, number, number],
  p2: [number, number, number],
  p3: [number, number, number]
): THREE.BufferGeometry {
  const geo = new THREE.BufferGeometry();
  const positions = new Float32Array([
    ...p0,
    ...p1,
    ...p2,
    ...p3,
  ]);
  const uvs = new Float32Array([0, 0, 1, 0, 1, 1, 0, 1]);
  geo.setAttribute('position', new THREE.BufferAttribute(positions, 3));
  geo.setAttribute('uv', new THREE.BufferAttribute(uvs, 2));
  geo.setIndex([0, 1, 2, 0, 2, 3]);
  geo.computeVertexNormals();
  return geo;
}

/**
 * Helper to create a gently arched 3D glass/panel surface subdivided across width for smooth reflections.
 */
function createCurvedWindshieldGeometry(
  zBot: number,
  yBot: number,
  halfWBot: number,
  zTop: number,
  yTop: number,
  halfWTop: number,
  bowZ: number,
  segX = 12,
  segY = 4
): THREE.BufferGeometry {
  const positions: number[] = [];
  const uvs: number[] = [];
  const indices: number[] = [];

  for (let iy = 0; iy <= segY; iy++) {
    const v = iy / segY;
    const hw = THREE.MathUtils.lerp(halfWBot, halfWTop, v);
    const yBase = THREE.MathUtils.lerp(yBot, yTop, v);
    const zBase = THREE.MathUtils.lerp(zBot, zTop, v);
    // Slight crown lift at center top
    const yCrown = Math.sin(v * Math.PI) * 0.015;

    for (let ix = 0; ix <= segX; ix++) {
      const u = ix / segX;
      const nx = u * 2 - 1; // -1 .. +1
      const x = nx * hw;
      const arch = (1 - nx * nx) * bowZ;
      const y = yBase + yCrown + (1 - nx * nx) * 0.018;
      const z = zBase + arch;
      positions.push(x, y, z);
      uvs.push(u, v);
    }
  }

  const stride = segX + 1;
  for (let iy = 0; iy < segY; iy++) {
    for (let ix = 0; ix < segX; ix++) {
      const a = iy * stride + ix;
      const b = a + 1;
      const c = a + stride;
      const d = c + 1;
      // Ensure outward normal faces +Z when bowZ > 0 (front windshield), or -Z when bowZ < 0 (rear glass)
      if (bowZ >= 0) {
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
 * Helper to create a swept 3D strut/pillar beam between two 3D points.
 */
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

/**
 * Builds the contoured lower C-SUV body via precision multi-point THREE.Shape + ExtrudeGeometry
 * with real semicircular wheel-arch cutouts, rounded bevels, plan-view nose/tail taper,
 * fender haunches, and twin sculpted hood power creases.
 */
function buildSculptedLowerBodyGeometry(): THREE.BufferGeometry {
  const zF = TOGG_T10X_DIMENSIONS.wheelbase * 0.5; // +1.445
  const zR = -TOGG_T10X_DIMENSIONS.wheelbase * 0.5; // -1.445
  const wheelY = TOGG_T10X_DIMENSIONS.wheelRadius; // 0.365
  const bevelSize = 0.028;
  // Compensate for inward bevel expansion so true wheel arch cutout radius is ~0.434m with zero corner spikes
  const archR = 0.462;
  const archSin = 0.24; // Meets sill cleanly at y ≈ 0.254
  const archAngle = Math.asin(archSin);

  // Side silhouette in 2D: shapeX = Z_car (-2.27 rear .. +2.27 front, +0.028 bevel = exact 4.60m length), shapeY = Y_car
  const s = new THREE.Shape();

  // Start at front chin beneath nose
  s.moveTo(2.12, 0.255);

  // Sculpted aerodynamic front bumper & nose (outer surface reaches z = +2.30 with bevel)
  s.quadraticCurveTo(2.25, 0.30, 2.27, 0.48);
  s.bezierCurveTo(2.275, 0.64, 2.25, 0.78, 2.18, 0.865);

  // Smooth sloping hood rising cleanly to windshield cowl
  s.bezierCurveTo(1.92, 0.945, 1.46, 0.995, 0.98, 1.035);

  // Athletic rising C-SUV shoulder beltline along doors & rear haunch
  s.bezierCurveTo(0.28, 1.055, -0.68, 1.085, -1.66, 1.115);
  s.quadraticCurveTo(-2.03, 1.125, -2.15, 1.075);

  // Rear tailgate shelf (housing full-width lightbar) & cleanly angled rear tailgate (outer surface reaches z = -2.30)
  s.bezierCurveTo(-2.24, 1.02, -2.27, 0.92, -2.265, 0.75);
  s.bezierCurveTo(-2.255, 0.57, -2.225, 0.41, -2.14, 0.305);

  // Integrated rear lower diffuser & bumper underside into rear wheel arch
  s.quadraticCurveTo(-2.04, 0.255, zR - Math.cos(archAngle) * archR, wheelY - Math.sin(archAngle) * archR);

  // Semicircular Rear Wheel-Arch Cutout (sweeps UP over the rear tire)
  s.absarc(zR, wheelY, archR, Math.PI + archAngle, -archAngle, true);

  // Clean lower rocker sill connecting rear arch to front arch
  s.lineTo(zF - Math.cos(archAngle) * archR, wheelY - Math.sin(archAngle) * archR);

  // Semicircular Front Wheel-Arch Cutout (sweeps UP over the front tire)
  s.absarc(zF, wheelY, archR, Math.PI + archAngle, -archAngle, true);

  // Front overhang underside closing cleanly back to front chin
  s.lineTo(2.12, 0.255);

  const coreDepth = 1.70;
  const bevelThickness = 0.08;
  const geo = new THREE.ExtrudeGeometry(s, {
    depth: coreDepth,
    bevelEnabled: true,
    bevelThickness,
    bevelSize,
    bevelSegments: 5,
    curveSegments: 28,
    steps: 6, // Subdivisions across width so twin hood power creases & crown sculpt smoothly!
  });

  // Center extrusion width around 0 and orient shapeX -> +Z (forward), shapeY -> +Y (up)
  geo.translate(0, 0, -coreDepth * 0.5);
  geo.rotateY(-Math.PI / 2);

  // 3D Automotive Surface Sculpting Pass:
  // 1) Plan-view nose & tail wrap-around taper
  // 2) Subtle upper-door tumblehome + muscular wheel-arch haunch swell
  // 3) Twin sculpted hood power creases + gentle central hood crown
  const pos = geo.attributes.position as THREE.BufferAttribute;
  const halfNominalW = (coreDepth + bevelThickness * 2) * 0.5; // ~0.92m

  for (let i = 0; i < pos.count; i++) {
    let x = pos.getX(i);
    let y = pos.getY(i);
    const z = pos.getZ(i);

    const absX = Math.abs(x);
    const signX = x >= 0 ? 1 : -1;
    const xRatio = Math.min(1, absX / halfNominalW);

    // 1. Plan-view front nose & rear tailgate corner taper
    let widthScale = 1.0;
    if (z > 1.52) {
      const f = THREE.MathUtils.clamp((z - 1.52) / 0.84, 0, 1);
      widthScale -= f * f * 0.11;
    } else if (z < -1.58) {
      const r = THREE.MathUtils.clamp((-1.58 - z) / 0.78, 0, 1);
      widthScale -= r * r * 0.095;
    }

    // 2. Subtle side tumblehome near beltline + athletic fender flare haunches
    if (y > 0.78) {
      const h = THREE.MathUtils.clamp((y - 0.78) / 0.38, 0, 1);
      widthScale -= h * h * 0.055;
    }
    const frontHaunch = Math.exp(-Math.pow((z - zF) / 0.44, 2));
    const rearHaunch = Math.exp(-Math.pow((z - zR) / 0.48, 2));
    const haunchY = THREE.MathUtils.clamp(1 - Math.abs(y - 0.76) / 0.34, 0, 1);
    widthScale += (frontHaunch * 0.024 + rearHaunch * 0.03) * haunchY;

    x *= widthScale;

    // 3. Sculpted twin hood power creases + smooth central crown across the hood
    if (z > 0.96 && z < 2.22 && y > 0.84) {
      const hoodBlendZ = Math.sin(THREE.MathUtils.clamp((z - 0.96) / 1.24, 0, 1) * Math.PI);
      const centerCrown = (1 - xRatio * xRatio) * 0.026 * hoodBlendZ;
      const creaseDist = Math.abs(absX - 0.44);
      const powerCrease = Math.exp(-Math.pow(creaseDist / 0.11, 2)) * 0.016 * hoodBlendZ;
      y += centerCrown + powerCrease;
    }

    // Gentle side shoulder character crease line along doors
    if (absX > 0.78 && y > 0.76 && y < 0.98 && z > -1.8 && z < 1.8) {
      const creaseY = 0.86 - z * 0.014;
      const bump = Math.exp(-Math.pow((y - creaseY) / 0.055, 2)) * 0.014;
      x += signX * bump;
    }

    pos.setXYZ(i, x, y, z);
  }

  pos.needsUpdate = true;
  geo.computeVertexNormals();
  return geo;
}

/**
 * Builds a crescent wheel-arch flare framing one semicircular wheel cutout.
 */
function createWheelArchFlareGeometry(innerR: number, outerR: number, depth: number): THREE.BufferGeometry {
  const s = new THREE.Shape();
  // Terminate flush with the lower rocker panel at y ≈ 0.26 (never hanging below sill!)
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
    curveSegments: 22,
  });
  geo.translate(0, 0, -depth * 0.5);
  geo.rotateY(-Math.PI / 2);
  geo.computeVertexNormals();
  return geo;
}

/**
 * Builds a single 19-inch TOGG aerodynamic diamond-cut 10-spoke turbine wheel assembly
 * with LatheGeometry rounded sidewall rubber tire, ventilated brake rotor, and stationary
 * dark red brake caliper (returned separately so calipers never spin with the tire!).
 */
function buildTogg19InchWheel(
  sideSign: -1 | 1, // +1 = left (+X), -1 = right (-X)
  tireMat: THREE.Material,
  machinedSilverMat: THREE.Material,
  glossBlackMat: THREE.Material,
  discMat: THREE.Material,
  caliperMat: THREE.Material,
  geometries: THREE.BufferGeometry[]
): { spinGroup: THREE.Group; caliperMesh: THREE.Group } {
  const R = TOGG_T10X_DIMENSIONS.wheelRadius; // 0.365m
  const W = TOGG_T10X_DIMENSIONS.wheelWidth; // 0.25m
  const rimR = 0.245; // 19-inch alloy rim (~49cm diameter)
  const halfW = W * 0.5;

  const spinGroup = new THREE.Group();

  // 1. Rounded Radial Rubber Tire Profile via LatheGeometry (no flat cylinder edges!)
  const tirePts: THREE.Vector2[] = [
    new THREE.Vector2(rimR - 0.008, -halfW * 0.86),
    new THREE.Vector2(rimR + 0.025, -halfW * 0.96),
    new THREE.Vector2(rimR + 0.068, -halfW * 1.03), // Rounded sidewall bulge
    new THREE.Vector2(R - 0.026, -halfW * 0.98),
    new THREE.Vector2(R - 0.004, -halfW * 0.85), // Rounded tread shoulder
    new THREE.Vector2(R, -halfW * 0.62),
    new THREE.Vector2(R, halfW * 0.62),
    new THREE.Vector2(R - 0.004, halfW * 0.85),
    new THREE.Vector2(R - 0.026, halfW * 0.98),
    new THREE.Vector2(rimR + 0.068, halfW * 1.03),
    new THREE.Vector2(rimR + 0.025, halfW * 0.96),
    new THREE.Vector2(rimR - 0.008, halfW * 0.86),
  ];
  const tireGeo = new THREE.LatheGeometry(tirePts, 28);
  // Lathe revolves around +Y -> rotateZ(Math.PI / 2) so axle aligns with X!
  tireGeo.rotateZ(Math.PI / 2);
  tireGeo.computeVertexNormals();
  geometries.push(tireGeo);

  const tireMesh = new THREE.Mesh(tireGeo, tireMat);
  tireMesh.castShadow = true;
  spinGroup.add(tireMesh);

  // 2. Concave Gloss-Black Inner Alloy Barrel + Machined Outer Rim Lip Ring
  const barrelGeo = new THREE.CylinderGeometry(rimR, rimR, W * 0.82, 24, 1, true);
  barrelGeo.rotateZ(Math.PI / 2);
  const backDiscGeo = new THREE.CylinderGeometry(rimR * 0.92, rimR * 0.92, 0.025, 20);
  backDiscGeo.rotateZ(Math.PI / 2);
  const lipGeo = new THREE.TorusGeometry(rimR - 0.004, 0.014, 10, 28);
  lipGeo.rotateY(Math.PI / 2);
  geometries.push(barrelGeo, backDiscGeo, lipGeo);

  const barrel = new THREE.Mesh(barrelGeo, glossBlackMat);
  const backDisc = new THREE.Mesh(backDiscGeo, glossBlackMat);
  backDisc.position.x = -sideSign * (halfW * 0.56);

  const outerFaceX = sideSign * (halfW * 0.84);
  const outerLip = new THREE.Mesh(lipGeo, machinedSilverMat);
  outerLip.position.x = outerFaceX;
  spinGroup.add(barrel, backDisc, outerLip);

  // 3. Concave 10-Spoke Dual-Tone Machined-Silver & Gloss-Black Togg Turbine Spokes
  // 5 primary swept diamond-cut silver blades + 5 interleaved gloss-black aero blades
  const silverSpokeShape = new THREE.Shape();
  silverSpokeShape.moveTo(-0.015, 0.055);
  silverSpokeShape.lineTo(0.016, 0.055);
  silverSpokeShape.lineTo(0.028, rimR - 0.014);
  silverSpokeShape.lineTo(-0.006, rimR - 0.012);
  silverSpokeShape.closePath();

  const silverSpokeGeo = new THREE.ExtrudeGeometry(silverSpokeShape, {
    depth: 0.018,
    bevelEnabled: true,
    bevelThickness: 0.004,
    bevelSize: 0.003,
    bevelSegments: 2,
  });
  silverSpokeGeo.translate(0, 0, -0.009);
  silverSpokeGeo.rotateY(Math.PI / 2);

  const blackFinShape = new THREE.Shape();
  blackFinShape.moveTo(-0.013, 0.062);
  blackFinShape.lineTo(0.013, 0.062);
  blackFinShape.lineTo(0.021, rimR - 0.016);
  blackFinShape.lineTo(-0.012, rimR - 0.016);
  blackFinShape.closePath();

  const blackFinGeo = new THREE.ExtrudeGeometry(blackFinShape, {
    depth: 0.015,
    bevelEnabled: true,
    bevelThickness: 0.003,
    bevelSize: 0.002,
    bevelSegments: 1,
  });
  blackFinGeo.translate(0, 0, -0.0075);
  blackFinGeo.rotateY(Math.PI / 2);
  geometries.push(silverSpokeGeo, blackFinGeo);

  for (let i = 0; i < 5; i++) {
    const angle = (i / 5) * Math.PI * 2;
    const spPivot = new THREE.Group();
    spPivot.rotation.x = angle;

    const spMesh = new THREE.Mesh(silverSpokeGeo, machinedSilverMat);
    // Concave dish tilt toward hub + turbine sweep
    spMesh.position.x = outerFaceX - sideSign * 0.016;
    spMesh.rotation.z = sideSign * 0.14;
    spPivot.add(spMesh);
    spinGroup.add(spPivot);

    // Interleaved gloss-black aero spoke (offset by 36 deg -> 10 spokes total)
    const finPivot = new THREE.Group();
    finPivot.rotation.x = angle + Math.PI / 5;
    const finMesh = new THREE.Mesh(blackFinGeo, glossBlackMat);
    finMesh.position.x = outerFaceX - sideSign * 0.024;
    finMesh.rotation.z = sideSign * 0.16;
    finPivot.add(finMesh);
    spinGroup.add(finPivot);
  }

  // Sculpted Center Cap + 5 Lug Bolts
  const capGeo = new THREE.CylinderGeometry(0.058, 0.064, 0.028, 16);
  capGeo.rotateZ(Math.PI / 2);
  const capEmblemGeo = new THREE.TorusGeometry(0.022, 0.0045, 6, 14);
  capEmblemGeo.rotateY(Math.PI / 2);
  const lugGeo = new THREE.CylinderGeometry(0.008, 0.008, 0.018, 6);
  lugGeo.rotateZ(Math.PI / 2);
  geometries.push(capGeo, capEmblemGeo, lugGeo);

  const cap = new THREE.Mesh(capGeo, glossBlackMat);
  cap.position.x = outerFaceX - sideSign * 0.026;
  const capEmblem = new THREE.Mesh(capEmblemGeo, machinedSilverMat);
  capEmblem.position.x = outerFaceX - sideSign * 0.01;
  spinGroup.add(cap, capEmblem);

  for (let i = 0; i < 5; i++) {
    const a = (i / 5) * Math.PI * 2 + 0.31;
    const lug = new THREE.Mesh(lugGeo, machinedSilverMat);
    lug.position.set(outerFaceX - sideSign * 0.022, Math.cos(a) * 0.044, Math.sin(a) * 0.044);
    spinGroup.add(lug);
  }

  // 4. Visible Ventilated Metallic Brake Disc (spins with wheel inside the rim)
  const discGeo = new THREE.CylinderGeometry(0.175, 0.175, 0.022, 22);
  discGeo.rotateZ(Math.PI / 2);
  geometries.push(discGeo);
  const brakeDisc = new THREE.Mesh(discGeo, discMat);
  brakeDisc.position.x = sideSign * 0.012;
  spinGroup.add(brakeDisc);

  // 5. Stationary Dark-Red Performance Brake Caliper (mounted to hub/steer pivot so it does NOT spin!)
  const caliperMesh = new THREE.Group();
  const calShape = new THREE.Shape();
  calShape.absarc(0, 0, 0.195, -0.52, 0.52, false);
  calShape.absarc(0, 0, 0.125, 0.52, -0.52, true);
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

/**
 * Constructs a showroom-quality, real-proportion procedural 3D TOGG T10X C-SUV
 * with contoured ExtrudeGeometry bodywork, tapered tumblehome cabin greenhouse,
 * visible interior with glowing panoramic dashboard, tulip-motif front grille,
 * vertical boomerang DRLs, full-width ruby rear LED lightbar, 19-inch diamond-cut
 * turbine alloy wheels with red brake calipers, and metallic automotive clearcoat.
 */
export function createToggT10X(options: ToggT10XOptions): CarMeshRig {
  const { maxAnisotropy, primaryHex, plateTexture, contactShadowTexture } = options;

  const root = new THREE.Group();
  root.name = 'ToggT10X';
  const bodyGroup = new THREE.Group();
  root.add(bodyGroup);

  const geometries: THREE.BufferGeometry[] = [];
  const materials: THREE.Material[] = [];
  const textures: THREE.Texture[] = [];

  const dashTex = createPanoramicDashboardTexture(maxAnisotropy);
  const discTex = createBrakeDiscTexture(maxAnisotropy);
  const beamAlphaCanvas = document.createElement('canvas');
  beamAlphaCanvas.width = 64;
  beamAlphaCanvas.height = 256;
  const bCtx = beamAlphaCanvas.getContext('2d')!;
  bCtx.fillStyle = '#000000';
  bCtx.fillRect(0, 0, 64, 256);
  const bGrad = bCtx.createLinearGradient(0, 0, 0, 256);
  // Cone UV: v=1 (y=0) is apex near headlight, v=0 (y=256) is wide far end
  bGrad.addColorStop(0.0, 'rgb(225, 225, 225)');
  bGrad.addColorStop(0.18, 'rgb(142, 142, 142)');
  bGrad.addColorStop(0.52, 'rgb(44, 44, 44)');
  bGrad.addColorStop(0.82, 'rgb(8, 8, 8)');
  bGrad.addColorStop(1.0, 'rgb(0, 0, 0)');
  bCtx.fillStyle = bGrad;
  bCtx.fillRect(0, 0, 64, 256);
  const beamAlphaTex = new THREE.CanvasTexture(beamAlphaCanvas);
  textures.push(dashTex, discTex, beamAlphaTex);

  // =========================================================================
  // 1. AUTOMOTIVE PBR & CLEARCOAT MATERIAL LIBRARY
  // =========================================================================
  const paintMat = new THREE.MeshPhysicalMaterial({
    color: new THREE.Color(primaryHex),
    metalness: 0.72,
    roughness: 0.18,
    clearcoat: 1.0,
    clearcoatRoughness: 0.05,
    envMapIntensity: 1.4,
  });

  const glossBlackMat = new THREE.MeshPhysicalMaterial({
    color: 0x0d1016,
    metalness: 0.22,
    roughness: 0.12,
    clearcoat: 1.0,
    clearcoatRoughness: 0.04,
    envMapIntensity: 1.5,
  });

  const matteCladdingMat = new THREE.MeshStandardMaterial({
    color: 0x1b1e24,
    roughness: 0.86,
    metalness: 0.06,
  });

  const wheelWellMat = new THREE.MeshStandardMaterial({
    color: 0x0b0d11,
    roughness: 0.96,
    metalness: 0.0,
    side: THREE.DoubleSide,
  });

  const chromeMat = new THREE.MeshStandardMaterial({
    color: 0xf1f5f9,
    metalness: 0.96,
    roughness: 0.12,
    envMapIntensity: 1.55,
  });

  const satinSilverMat = new THREE.MeshStandardMaterial({
    color: 0xcbd5e1,
    metalness: 0.78,
    roughness: 0.28,
    envMapIntensity: 1.3,
  });

  const machinedAlloyMat = new THREE.MeshStandardMaterial({
    color: 0xe8edf4,
    metalness: 0.92,
    roughness: 0.16,
    envMapIntensity: 1.5,
  });

  const tireMat = new THREE.MeshStandardMaterial({
    color: 0x16181d,
    roughness: 0.86,
    metalness: 0.04,
  });

  const brakeDiscMat = new THREE.MeshStandardMaterial({
    color: 0xdbe2ea,
    map: discTex,
    metalness: 0.88,
    roughness: 0.28,
  });

  const caliperMat = new THREE.MeshStandardMaterial({
    color: 0x991b1b,
    metalness: 0.45,
    roughness: 0.34,
  });

  const tintedGlassMat = new THREE.MeshPhysicalMaterial({
    color: 0x0a1322,
    metalness: 0.12,
    roughness: 0.05,
    clearcoat: 1.0,
    clearcoatRoughness: 0.03,
    envMapIntensity: 1.85,
    transparent: true,
    opacity: 0.55,
    depthWrite: false,
    side: THREE.DoubleSide,
  });

  const panRoofGlassMat = new THREE.MeshPhysicalMaterial({
    color: 0x070d17,
    metalness: 0.18,
    roughness: 0.04,
    clearcoat: 1.0,
    clearcoatRoughness: 0.02,
    envMapIntensity: 1.9,
    transparent: true,
    opacity: 0.78,
    depthWrite: false,
  });

  const smokedLensMat = new THREE.MeshPhysicalMaterial({
    color: 0x22080d,
    metalness: 0.16,
    roughness: 0.05,
    clearcoat: 1.0,
    clearcoatRoughness: 0.04,
    transparent: true,
    opacity: 0.34,
    depthWrite: false,
  });

  const interiorDarkMat = new THREE.MeshStandardMaterial({
    color: 0x14171d,
    roughness: 0.88,
    metalness: 0.05,
  });

  const seatLeatherMat = new THREE.MeshStandardMaterial({
    color: 0x22262f,
    roughness: 0.68,
    metalness: 0.06,
  });

  const dashScreenMat = new THREE.MeshStandardMaterial({
    color: 0xffffff,
    map: dashTex,
    emissive: new THREE.Color(0xffffff),
    emissiveMap: dashTex,
    emissiveIntensity: 0.95,
    roughness: 0.15,
  });

  const headlightMat = new THREE.MeshStandardMaterial({
    color: 0xffffff,
    emissive: new THREE.Color(0xf0f9ff),
    emissiveIntensity: 1.6,
    roughness: 0.1,
  });

  const drlMat = new THREE.MeshStandardMaterial({
    color: 0xffffff,
    emissive: new THREE.Color(0xe0f2fe),
    emissiveIntensity: 2.25,
    roughness: 0.08,
  });

  const emblemGlowMat = new THREE.MeshStandardMaterial({
    color: 0xf8fafc,
    metalness: 0.85,
    roughness: 0.15,
    emissive: new THREE.Color(0xdbeafe),
    emissiveIntensity: 0.65,
  });

  const mirrorTurnMat = new THREE.MeshStandardMaterial({
    color: 0xfef3c7,
    emissive: new THREE.Color(0xf59e0b),
    emissiveIntensity: 0.85,
    roughness: 0.18,
  });

  const brakeLightMat = new THREE.MeshStandardMaterial({
    color: 0xdc2626,
    emissive: new THREE.Color(0xff1e2d),
    emissiveIntensity: 1.55,
    roughness: 0.12,
  });

  const thirdBrakeMat = new THREE.MeshStandardMaterial({
    color: 0x7f1d1d,
    emissive: new THREE.Color(0xef4444),
    emissiveIntensity: 0.3,
    roughness: 0.18,
  });

  const plateMat = new THREE.MeshStandardMaterial({
    color: 0xffffff,
    map: plateTexture,
    roughness: 0.36,
    metalness: 0.08,
  });

  const shadowMat = new THREE.MeshBasicMaterial({
    map: contactShadowTexture,
    transparent: true,
    opacity: 0.78,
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
    emblemGlowMat,
    mirrorTurnMat,
    brakeLightMat,
    thirdBrakeMat,
    plateMat,
    shadowMat,
    coneMat,
    flameMat
  );

  // =========================================================================
  // 2. SOFT GROUNDED CONTACT SHADOW
  // =========================================================================
  const shadowGeo = new THREE.PlaneGeometry(2.55, 5.45);
  shadowGeo.rotateX(-Math.PI / 2);
  geometries.push(shadowGeo);
  const contactShadow = new THREE.Mesh(shadowGeo, shadowMat);
  contactShadow.position.y = 0.035;
  root.add(contactShadow);

  // =========================================================================
  // 3. SCULPTED LOWER C-SUV BODYWORK (Contoured ExtrudeGeometry)
  // =========================================================================
  const lowerBodyGeo = buildSculptedLowerBodyGeometry();
  geometries.push(lowerBodyGeo);
  const lowerBody = new THREE.Mesh(lowerBodyGeo, paintMat);
  lowerBody.castShadow = true;
  lowerBody.receiveShadow = true;
  bodyGroup.add(lowerBody);

  // Dark underbody floor pan so the car is completely sealed underneath
  const underbodyGeo = new THREE.BoxGeometry(1.52, 0.08, 4.1);
  geometries.push(underbodyGeo);
  const underbody = new THREE.Mesh(underbodyGeo, matteCladdingMat);
  underbody.position.set(0, 0.24, 0);
  bodyGroup.add(underbody);

  // =========================================================================
  // 4. DARK RECESSED WHEEL-WELL LINERS & MATTE-BLACK SUV CLADDING
  // =========================================================================
  const zF = TOGG_T10X_DIMENSIONS.wheelbase * 0.5; // +1.445
  const zR = -TOGG_T10X_DIMENSIONS.wheelbase * 0.5; // -1.445
  const wheelY = TOGG_T10X_DIMENSIONS.wheelRadius; // 0.365
  const archFlareGeo = createWheelArchFlareGeometry(0.422, 0.488, 0.075);
  const wellArcGeo = new THREE.CylinderGeometry(0.422, 0.422, 0.36, 20, 1, true, 0, Math.PI);
  wellArcGeo.rotateZ(Math.PI / 2);
  wellArcGeo.rotateX(-Math.PI / 2);
  const wellBackGeo = new THREE.CircleGeometry(0.422, 18, 0, Math.PI);
  wellBackGeo.rotateY(Math.PI / 2);
  geometries.push(archFlareGeo, wellArcGeo, wellBackGeo);

  for (const side of [-1, 1] as const) {
    for (const wz of [zF, zR]) {
      // Sculpted matte-black wheel-arch flare
      const flare = new THREE.Mesh(archFlareGeo, matteCladdingMat);
      flare.position.set(side * 0.905, wheelY, wz);
      flare.castShadow = true;
      bodyGroup.add(flare);

      // Recessed dark wheel-well arch liner + inner backing plate
      const liner = new THREE.Mesh(wellArcGeo, wheelWellMat);
      liner.position.set(side * 0.74, wheelY, wz);
      const backWall = new THREE.Mesh(wellBackGeo, wheelWellMat);
      backWall.position.set(side * 0.56, wheelY, wz);
      bodyGroup.add(liner, backWall);
    }

    // Matte-black lower rocker panel connecting wheel arches
    const rockerGeo = new THREE.BoxGeometry(0.085, 0.13, 1.98);
    const silverStripGeo = new THREE.BoxGeometry(0.025, 0.038, 1.72);
    geometries.push(rockerGeo, silverStripGeo);

    const rocker = new THREE.Mesh(rockerGeo, matteCladdingMat);
    rocker.position.set(side * 0.895, 0.275, 0);
    const silverStrip = new THREE.Mesh(silverStripGeo, satinSilverMat);
    silverStrip.position.set(side * 0.938, 0.285, 0);
    bodyGroup.add(rocker, silverStrip);
  }

  // Front lower matte-black intake valence + satin-silver front skid plate
  const frontLowerValenceGeo = new THREE.BoxGeometry(1.48, 0.16, 0.14);
  const frontSkidGeo = new THREE.BoxGeometry(0.98, 0.085, 0.16);
  const frontLowerGrillSlatsGeo = new THREE.BoxGeometry(0.96, 0.022, 0.05);
  geometries.push(frontLowerValenceGeo, frontSkidGeo, frontLowerGrillSlatsGeo);

  const frontValence = new THREE.Mesh(frontLowerValenceGeo, matteCladdingMat);
  frontValence.position.set(0, 0.31, 2.26);
  const frontSkid = new THREE.Mesh(frontSkidGeo, satinSilverMat);
  frontSkid.position.set(0, 0.25, 2.275);
  frontSkid.rotation.x = 0.22;
  bodyGroup.add(frontValence, frontSkid);

  for (const sy of [0.315, 0.365]) {
    const lSlat = new THREE.Mesh(frontLowerGrillSlatsGeo, glossBlackMat);
    lSlat.position.set(0, sy, 2.32);
    bodyGroup.add(lSlat);
  }

  // Rear matte-black sculpted diffuser + vertical aero fins + satin-silver lower skid plate
  const rearDiffuserGeo = new THREE.BoxGeometry(1.58, 0.21, 0.14);
  const rearSkidGeo = new THREE.BoxGeometry(1.08, 0.08, 0.14);
  const diffuserFinGeo = new THREE.BoxGeometry(0.024, 0.12, 0.10);
  const rearReflectorGeo = new THREE.BoxGeometry(0.24, 0.034, 0.032);
  geometries.push(rearDiffuserGeo, rearSkidGeo, diffuserFinGeo, rearReflectorGeo);

  const rearDiffuser = new THREE.Mesh(rearDiffuserGeo, matteCladdingMat);
  rearDiffuser.position.set(0, 0.355, -2.255);
  rearDiffuser.rotation.x = -0.18;
  const rearSkid = new THREE.Mesh(rearSkidGeo, satinSilverMat);
  rearSkid.position.set(0, 0.275, -2.275);
  rearSkid.rotation.x = -0.22;
  bodyGroup.add(rearDiffuser, rearSkid);

  for (const fx of [-0.36, -0.12, 0.12, 0.36]) {
    const fin = new THREE.Mesh(diffuserFinGeo, glossBlackMat);
    fin.position.set(fx, 0.32, -2.31);
    bodyGroup.add(fin);
  }
  for (const side of [-1, 1]) {
    const refl = new THREE.Mesh(rearReflectorGeo, brakeLightMat);
    refl.position.set(side * 0.64, 0.46, -2.305);
    bodyGroup.add(refl);
  }

  // =========================================================================
  // 5. TAPERED UPPER GREENHOUSE (TRUE TUMBLEHOME) & VISIBLE INTERIOR CABIN
  // =========================================================================
  // Cabin coordinates: Waist width = 1.72m (±0.86), Roof width = 1.36m (±0.68)
  const wFrontZ = 0.98;
  const wFrontY = 1.03;
  const wFrontHW = 0.84;

  const rFrontZ = 0.14;
  const rFrontY = 1.615;
  const rFrontHW = 0.67;

  const rMidZ = -0.58;
  const rMidY = 1.655;
  const rMidHW = 0.675;

  const rRearZ = -1.64;
  const rRearY = 1.585;
  const rRearHW = 0.64;

  const wRearZ = -2.14;
  const wRearY = 1.115;
  const wRearHW = 0.80;

  // --- 5A. Visible Hollow Interior Cabin (Seen through tinted 0.55-opacity glass!) ---
  const interiorGroup = new THREE.Group();
  const cabinFloorGeo = new THREE.BoxGeometry(1.48, 0.12, 2.45);
  const centerConsoleGeo = new THREE.BoxGeometry(0.28, 0.36, 1.55);
  const dashBaseGeo = new THREE.BoxGeometry(1.46, 0.28, 0.48);
  const dashHoodGeo = new THREE.BoxGeometry(1.44, 0.05, 0.34);
  const dashScreenGeo = new THREE.PlaneGeometry(1.34, 0.18);
  const parcelShelfGeo = new THREE.BoxGeometry(1.42, 0.08, 0.68);
  const seatBackGeo = new THREE.BoxGeometry(0.46, 0.56, 0.12);
  const seatCushionGeo = new THREE.BoxGeometry(0.48, 0.14, 0.46);
  const headrestGeo = new THREE.BoxGeometry(0.24, 0.18, 0.1);
  const rearBenchBackGeo = new THREE.BoxGeometry(1.36, 0.48, 0.14);
  const steerRimGeo = new THREE.TorusGeometry(0.155, 0.022, 8, 20);
  const steerHubGeo = new THREE.CylinderGeometry(0.05, 0.055, 0.05, 12);
  steerHubGeo.rotateX(Math.PI / 2);
  const steerColGeo = new THREE.CylinderGeometry(0.032, 0.036, 0.32, 8);
  steerColGeo.rotateX(Math.PI / 2);
  const innerMirrorGeo = new THREE.BoxGeometry(0.2, 0.055, 0.04);

  geometries.push(
    cabinFloorGeo,
    centerConsoleGeo,
    dashBaseGeo,
    dashHoodGeo,
    dashScreenGeo,
    parcelShelfGeo,
    seatBackGeo,
    seatCushionGeo,
    headrestGeo,
    rearBenchBackGeo,
    steerRimGeo,
    steerHubGeo,
    steerColGeo,
    innerMirrorGeo
  );

  const cabinFloor = new THREE.Mesh(cabinFloorGeo, interiorDarkMat);
  cabinFloor.position.set(0, 0.72, -0.35);
  const consoleBox = new THREE.Mesh(centerConsoleGeo, interiorDarkMat);
  consoleBox.position.set(0, 0.92, 0.05);
  const dashBase = new THREE.Mesh(dashBaseGeo, interiorDarkMat);
  dashBase.position.set(0, 0.96, 0.66);
  const dashHood = new THREE.Mesh(dashHoodGeo, interiorDarkMat);
  dashHood.position.set(0, 1.12, 0.62);

  // Wall-to-wall softly glowing TOGG digital panoramic dashboard screen
  const dashScreen = new THREE.Mesh(dashScreenGeo, dashScreenMat);
  dashScreen.position.set(0, 1.075, 0.44);
  dashScreen.rotation.y = Math.PI; // Faces interior & visible cleanly from front/side 3/4!
  // Also place a subtle upward/front-glinting twin panel so it glows nicely through the front windshield!
  const dashScreenFrontBounce = new THREE.Mesh(dashScreenGeo, dashScreenMat);
  dashScreenFrontBounce.position.set(0, 1.075, 0.46);
  dashScreenFrontBounce.rotation.x = -0.25;

  const parcelShelf = new THREE.Mesh(parcelShelfGeo, interiorDarkMat);
  parcelShelf.position.set(0, 1.06, -1.62);

  // Two sculpted front seats (Driver LHD at +X = +0.38, Passenger at -X = -0.38)
  for (const sx of [-0.38, 0.38]) {
    const cush = new THREE.Mesh(seatCushionGeo, seatLeatherMat);
    cush.position.set(sx, 0.84, -0.02);
    const back = new THREE.Mesh(seatBackGeo, seatLeatherMat);
    back.position.set(sx, 1.14, -0.24);
    back.rotation.x = -0.18;
    const hr = new THREE.Mesh(headrestGeo, seatLeatherMat);
    hr.position.set(sx, 1.47, -0.30);
    interiorGroup.add(cush, back, hr);
  }

  // Rear seat bench + 3 headrests
  const rearBench = new THREE.Mesh(rearBenchBackGeo, seatLeatherMat);
  rearBench.position.set(0, 1.12, -1.16);
  rearBench.rotation.x = -0.16;
  interiorGroup.add(rearBench);
  for (const rx of [-0.44, 0, 0.44]) {
    const rhr = new THREE.Mesh(headrestGeo, seatLeatherMat);
    rhr.position.set(rx, 1.43, -1.22);
    interiorGroup.add(rhr);
  }

  // LHD Steering Wheel (on +X driver side)
  const steerGroup = new THREE.Group();
  steerGroup.position.set(0.38, 1.08, 0.32);
  steerGroup.rotation.x = -0.34;
  steerGroup.add(new THREE.Mesh(steerRimGeo, interiorDarkMat), new THREE.Mesh(steerHubGeo, satinSilverMat));
  const steerCol = new THREE.Mesh(steerColGeo, interiorDarkMat);
  steerCol.position.set(0.38, 1.04, 0.48);
  steerCol.rotation.x = -0.34;

  const innerMirror = new THREE.Mesh(innerMirrorGeo, interiorDarkMat);
  innerMirror.position.set(0, 1.50, 0.28);

  interiorGroup.add(
    cabinFloor,
    consoleBox,
    dashBase,
    dashHood,
    dashScreen,
    dashScreenFrontBounce,
    parcelShelf,
    steerGroup,
    steerCol,
    innerMirror
  );
  bodyGroup.add(interiorGroup);

  // --- 5B. Tapered Glass Panels (Windshield, Side Glass with Tumblehome, Rear Tailgate Window) ---
  const frontWindshieldGeo = createCurvedWindshieldGeometry(
    wFrontZ,
    wFrontY,
    wFrontHW - 0.04,
    rFrontZ,
    rFrontY,
    rFrontHW - 0.02,
    0.095,
    14,
    5
  );
  const rearWindowGeo = createCurvedWindshieldGeometry(
    wRearZ,
    wRearY,
    wRearHW - 0.06,
    rRearZ,
    rRearY - 0.02,
    rRearHW - 0.03,
    -0.065,
    12,
    4
  );
  geometries.push(frontWindshieldGeo, rearWindowGeo);

  const frontWindshield = new THREE.Mesh(frontWindshieldGeo, tintedGlassMat);
  frontWindshield.renderOrder = 2;
  const rearWindow = new THREE.Mesh(rearWindowGeo, tintedGlassMat);
  rearWindow.renderOrder = 2;
  bodyGroup.add(frontWindshield, rearWindow);

  // Left (+X) & Right (-X) Tapered Side Glass Panels following exact tumblehome slope
  for (const side of [-1, 1] as const) {
    // 3 connected tapered quads along the side greenhouse (front window, rear door window, quarter window)
    const pA_bot: [number, number, number] = [side * (wFrontHW + 0.01), wFrontY, wFrontZ - 0.06];
    const pA_top: [number, number, number] = [side * (rFrontHW + 0.005), rFrontY - 0.01, rFrontZ];

    const pB_bot: [number, number, number] = [side * (wFrontHW + 0.02), 1.06, -0.22];
    const pB_top: [number, number, number] = [side * (rMidHW + 0.005), rMidY - 0.015, -0.28];

    const pC_bot: [number, number, number] = [side * (wFrontHW + 0.015), 1.095, -1.16];
    const pC_top: [number, number, number] = [side * (rMidHW - 0.005), rMidY - 0.035, -1.12];

    const pD_bot: [number, number, number] = [side * (wRearHW + 0.01), 1.21, -1.78]; // Signature upward kick-up!
    const pD_top: [number, number, number] = [side * (rRearHW + 0.005), rRearY - 0.02, rRearZ];

    const q1 = side === 1
      ? createQuadGeometry(pB_bot, pA_bot, pA_top, pB_top)
      : createQuadGeometry(pA_bot, pB_bot, pB_top, pA_top);
    const q2 = side === 1
      ? createQuadGeometry(pC_bot, pB_bot, pB_top, pC_top)
      : createQuadGeometry(pB_bot, pC_bot, pC_top, pB_top);
    const q3 = side === 1
      ? createQuadGeometry(pD_bot, pC_bot, pC_top, pD_top)
      : createQuadGeometry(pC_bot, pD_bot, pD_top, pC_top);
    geometries.push(q1, q2, q3);

    for (const qg of [q1, q2, q3]) {
      const m = new THREE.Mesh(qg, tintedGlassMat);
      m.renderOrder = 2;
      bodyGroup.add(m);
    }

    // Gloss-Black Floating-Roof A / B / C / D Pillars
    const aBot = new THREE.Vector3(side * (wFrontHW - 0.01), wFrontY - 0.01, wFrontZ - 0.01);
    const aTop = new THREE.Vector3(side * (rFrontHW - 0.01), rFrontY + 0.005, rFrontZ + 0.02);
    const aPillar = createBeamBetween(aBot, aTop, 0.075, 0.09, glossBlackMat, geometries);

    const bBot = new THREE.Vector3(side * (wFrontHW + 0.015), 1.05, -0.22);
    const bTop = new THREE.Vector3(side * (rMidHW + 0.002), rMidY - 0.01, -0.28);
    const bPillar = createBeamBetween(bBot, bTop, 0.045, 0.11, glossBlackMat, geometries);

    const cBot = new THREE.Vector3(side * (wFrontHW + 0.01), 1.08, -1.16);
    const cTop = new THREE.Vector3(side * (rMidHW - 0.008), rMidY - 0.03, -1.12);
    const cPillar = createBeamBetween(cBot, cTop, 0.045, 0.11, glossBlackMat, geometries);

    // Sleek flush rear D-pillar joining quarter glass, rear tailgate window & roof rail cleanly
    const dBot = new THREE.Vector3(side * (wRearHW - 0.03), wRearY + 0.01, -2.01);
    const dMid = new THREE.Vector3(side * 0.705, 1.36, -1.82);
    const dTop = new THREE.Vector3(side * (rRearHW - 0.02), rRearY - 0.005, rRearZ + 0.01);
    const dLower = createBeamBetween(dBot, dMid, 0.062, 0.10, paintMat, geometries);
    const dUpper = createBeamBetween(dMid, dTop, 0.056, 0.09, glossBlackMat, geometries);

    // Body-colored upper roof cant rail arch sweeping A-pillar -> D-pillar
    const cantCurve = new THREE.CatmullRomCurve3([
      new THREE.Vector3(side * (wFrontHW - 0.02), wFrontY + 0.02, wFrontZ - 0.02),
      new THREE.Vector3(side * (rFrontHW - 0.01), rFrontY + 0.015, rFrontZ + 0.02),
      new THREE.Vector3(side * (rMidHW - 0.01), rMidY + 0.01, rMidZ),
      new THREE.Vector3(side * (rRearHW - 0.01), rRearY + 0.015, rRearZ - 0.04),
    ]);
    const cantGeo = new THREE.TubeGeometry(cantCurve, 24, 0.046, 8, false);
    geometries.push(cantGeo);
    const cantRail = new THREE.Mesh(cantGeo, paintMat);
    cantRail.castShadow = true;

    // Crisp Thin Chrome Window-Line Molding with signature C-pillar upward kick!
    const chromeBeltCurve = new THREE.CatmullRomCurve3([
      new THREE.Vector3(side * (wFrontHW + 0.025), wFrontY + 0.005, wFrontZ - 0.12),
      new THREE.Vector3(side * (wFrontHW + 0.032), 1.055, 0.15),
      new THREE.Vector3(side * (wFrontHW + 0.032), 1.08, -0.78),
      new THREE.Vector3(side * (wFrontHW + 0.022), 1.115, -1.32),
      new THREE.Vector3(side * (wRearHW + 0.022), 1.225, -1.78), // Upward kick at rear quarter window
      new THREE.Vector3(side * (rRearHW + 0.022), rRearY - 0.025, rRearZ + 0.02),
      new THREE.Vector3(side * (rMidHW + 0.018), rMidY - 0.01, rMidZ),
      new THREE.Vector3(side * (rFrontHW + 0.015), rFrontY - 0.005, rFrontZ + 0.02),
    ]);
    const chromeBeltGeo = new THREE.TubeGeometry(chromeBeltCurve, 34, 0.013, 6, false);
    geometries.push(chromeBeltGeo);
    const chromeBelt = new THREE.Mesh(chromeBeltGeo, chromeMat);

    // Low-Profile Anodized Black Roof Rails
    const railCurve = new THREE.CatmullRomCurve3([
      new THREE.Vector3(side * 0.59, rFrontY + 0.045, rFrontZ - 0.18),
      new THREE.Vector3(side * 0.59, rMidY + 0.042, rMidZ),
      new THREE.Vector3(side * 0.56, rRearY + 0.048, rRearZ + 0.16),
    ]);
    const railGeo = new THREE.TubeGeometry(railCurve, 18, 0.022, 8, false);
    geometries.push(railGeo);
    const roofRail = new THREE.Mesh(railGeo, glossBlackMat);

    bodyGroup.add(aPillar, bPillar, cPillar, dLower, dUpper, cantRail, chromeBelt, roofRail);
  }

  // --- 5C. Sculpted Roof Frame, Panoramic Glass Roof (Cam Tavan), Rear Spoiler & Shark-Fin ---
  const roofFrontHeaderGeo = new THREE.BoxGeometry(1.30, 0.05, 0.22);
  const roofRearHeaderGeo = new THREE.BoxGeometry(1.24, 0.05, 0.34);
  geometries.push(roofFrontHeaderGeo, roofRearHeaderGeo);

  const roofFrontHeader = new THREE.Mesh(roofFrontHeaderGeo, glossBlackMat);
  roofFrontHeader.position.set(0, rFrontY + 0.01, rFrontZ - 0.02);
  roofFrontHeader.rotation.x = 0.08;
  const roofRearHeader = new THREE.Mesh(roofRearHeaderGeo, paintMat);
  roofRearHeader.position.set(0, rRearY + 0.025, rRearZ + 0.16);
  roofRearHeader.rotation.x = -0.06;
  bodyGroup.add(roofFrontHeader, roofRearHeader);

  // Dark tinted curved Panoramic Glass Roof panel (Cam Tavan)
  const panRoofGeo = createCurvedWindshieldGeometry(
    rFrontZ - 0.10,
    rFrontY + 0.025,
    0.58,
    rRearZ + 0.32,
    rRearY + 0.032,
    0.56,
    0.0,
    10,
    6
  );
  // Subtle roof dome crown along Z and X
  const panPos = panRoofGeo.attributes.position as THREE.BufferAttribute;
  for (let i = 0; i < panPos.count; i++) {
    const px = panPos.getX(i);
    const py = panPos.getY(i);
    const pz = panPos.getZ(i);
    const zNorm = THREE.MathUtils.clamp((pz - (rRearZ + 0.32)) / ((rFrontZ - 0.10) - (rRearZ + 0.32)), 0, 1);
    const archY = Math.sin(zNorm * Math.PI) * 0.032 + (1 - (px / 0.58) ** 2) * 0.024;
    panPos.setY(i, py + archY);
  }
  panPos.needsUpdate = true;
  panRoofGeo.computeVertexNormals();
  geometries.push(panRoofGeo);

  const panRoof = new THREE.Mesh(panRoofGeo, panRoofGlassMat);
  panRoof.renderOrder = 2;
  bodyGroup.add(panRoof);

  // Sculpted Rear Roof Spoiler + Integrated Red 3rd Brake Light Strip
  const spoilerShape = new THREE.Shape();
  spoilerShape.moveTo(0, 0);
  spoilerShape.lineTo(-0.32, -0.02);
  spoilerShape.quadraticCurveTo(-0.36, 0.03, -0.28, 0.065);
  spoilerShape.lineTo(0.06, 0.08);
  spoilerShape.closePath();
  const spoilerGeo = new THREE.ExtrudeGeometry(spoilerShape, {
    depth: 1.24,
    bevelEnabled: true,
    bevelThickness: 0.025,
    bevelSize: 0.015,
    bevelSegments: 3,
  });
  spoilerGeo.translate(0, 0, -0.62);
  spoilerGeo.rotateY(-Math.PI / 2);
  const thirdBrakeGeo = new THREE.BoxGeometry(0.42, 0.022, 0.025);
  geometries.push(spoilerGeo, thirdBrakeGeo);

  const roofSpoiler = new THREE.Mesh(spoilerGeo, glossBlackMat);
  roofSpoiler.position.set(0, rRearY - 0.015, rRearZ + 0.02);
  roofSpoiler.castShadow = true;
  const thirdBrake = new THREE.Mesh(thirdBrakeGeo, thirdBrakeMat);
  thirdBrake.position.set(0, rRearY + 0.012, rRearZ - 0.32);
  bodyGroup.add(roofSpoiler, thirdBrake);

  // Shark-Fin Roof Antenna
  const finShape = new THREE.Shape();
  finShape.moveTo(-0.10, 0);
  finShape.lineTo(0.10, 0);
  finShape.quadraticCurveTo(0.02, 0.055, -0.08, 0.085);
  finShape.quadraticCurveTo(-0.11, 0.04, -0.10, 0);
  const finGeo = new THREE.ExtrudeGeometry(finShape, {
    depth: 0.028,
    bevelEnabled: true,
    bevelThickness: 0.008,
    bevelSize: 0.006,
    bevelSegments: 2,
  });
  finGeo.translate(0, 0, -0.014);
  finGeo.rotateY(-Math.PI / 2);
  geometries.push(finGeo);
  const sharkFin = new THREE.Mesh(finGeo, glossBlackMat);
  sharkFin.position.set(0, rRearY + 0.048, -1.32);
  bodyGroup.add(sharkFin);

  // =========================================================================
  // 6. AERODYNAMIC SIDE MIRRORS (WITH LED TURN STRIPS) & FLUSH DOOR HANDLES
  // =========================================================================
  const mirrorCapGeo = new THREE.SphereGeometry(0.11, 14, 10);
  mirrorCapGeo.scale(1.22, 0.68, 0.85);
  const mirrorStalkGeo = new THREE.BoxGeometry(0.14, 0.042, 0.065);
  const mirrorTurnGeo = new THREE.BoxGeometry(0.18, 0.018, 0.022);
  const handleGeo = new THREE.BoxGeometry(0.024, 0.036, 0.19);
  const handleRecessGeo = new THREE.BoxGeometry(0.016, 0.052, 0.21);
  geometries.push(mirrorCapGeo, mirrorStalkGeo, mirrorTurnGeo, handleGeo, handleRecessGeo);

  for (const side of [-1, 1] as const) {
    const mirrorGroup = new THREE.Group();
    mirrorGroup.position.set(side * 0.96, 1.07, 0.56);

    const stalk = new THREE.Mesh(mirrorStalkGeo, glossBlackMat);
    stalk.position.set(-side * 0.09, -0.025, 0.01);
    stalk.rotation.z = side * 0.28;

    const cap = new THREE.Mesh(mirrorCapGeo, paintMat);
    cap.castShadow = true;

    const turnStrip = new THREE.Mesh(mirrorTurnGeo, mirrorTurnMat);
    turnStrip.position.set(side * 0.02, -0.005, 0.088);
    mirrorGroup.add(stalk, cap, turnStrip);
    bodyGroup.add(mirrorGroup);

    // Flush-mounted front & rear door handles
    for (const hz of [0.16, -0.78]) {
      const recess = new THREE.Mesh(handleRecessGeo, glossBlackMat);
      recess.position.set(side * 0.905, 0.905, hz);
      const handle = new THREE.Mesh(handleGeo, chromeMat);
      handle.position.set(side * 0.916, 0.905, hz);
      bodyGroup.add(recess, handle);
    }
  }

  // =========================================================================
  // 7. SIGNATURE TOGG T10X FRONT: TULIP-MOTIF GRILLE, HEADLIGHTS & BOOMERANG DRLs
  // =========================================================================
  // 7A. Recessed Gloss-Black Hexagonal Closed EV Grille + Satin Chrome Surround
  const grilleW = 1.06;
  const grilleH = 0.34;
  const grilleShape = new THREE.Shape();
  grilleShape.moveTo(-grilleW * 0.45, grilleH * 0.5);
  grilleShape.lineTo(grilleW * 0.45, grilleH * 0.5);
  grilleShape.lineTo(grilleW * 0.52, 0.02);
  grilleShape.lineTo(grilleW * 0.41, -grilleH * 0.5);
  grilleShape.lineTo(-grilleW * 0.41, -grilleH * 0.5);
  grilleShape.lineTo(-grilleW * 0.52, 0.02);
  grilleShape.closePath();

  const grilleGeo = new THREE.ExtrudeGeometry(grilleShape, {
    depth: 0.055,
    bevelEnabled: true,
    bevelThickness: 0.012,
    bevelSize: 0.012,
    bevelSegments: 2,
  });
  const grilleFrameShape = new THREE.Shape();
  const fw = grilleW + 0.045;
  const fh = grilleH + 0.04;
  grilleFrameShape.moveTo(-fw * 0.45, fh * 0.5);
  grilleFrameShape.lineTo(fw * 0.45, fh * 0.5);
  grilleFrameShape.lineTo(fw * 0.52, 0.02);
  grilleFrameShape.lineTo(fw * 0.41, -fh * 0.5);
  grilleFrameShape.lineTo(-fw * 0.41, -fh * 0.5);
  grilleFrameShape.lineTo(-fw * 0.52, 0.02);
  grilleFrameShape.closePath();

  const grilleFrameGeo = new THREE.ExtrudeGeometry(grilleFrameShape, {
    depth: 0.032,
    bevelEnabled: true,
    bevelThickness: 0.008,
    bevelSize: 0.006,
    bevelSegments: 2,
  });
  geometries.push(grilleGeo, grilleFrameGeo);

  const grilleY = 0.685;
  const grilleZ = 2.272;

  const grilleBack = new THREE.Mesh(grilleGeo, glossBlackMat);
  grilleBack.position.set(0, grilleY, grilleZ);
  const grilleFrame = new THREE.Mesh(grilleFrameGeo, chromeMat);
  grilleFrame.position.set(0, grilleY, grilleZ + 0.012);
  bodyGroup.add(grilleFrame, grilleBack);

  // 7B. 10 Individual Angled Chrome Vertical Tulip Blades (5 Left, 5 Right)
  const tulipBladeGeo = new THREE.BoxGeometry(0.024, 0.26, 0.042);
  geometries.push(tulipBladeGeo);
  for (const side of [-1, 1] as const) {
    for (let i = 1; i <= 5; i++) {
      const frac = i / 5; // 0.2 .. 1.0
      const bx = side * (0.095 + (i - 1) * 0.092);
      const blade = new THREE.Mesh(tulipBladeGeo, chromeMat);
      // Graceful symmetrical tulip splay + slight curved nose follow
      const hScale = 1.0 - Math.max(0, frac - 0.55) * 0.34;
      const zCurve = -(frac * frac) * 0.024;
      blade.scale.set(1, hScale, 1);
      blade.position.set(bx, grilleY, grilleZ + 0.064 + zCurve);
      blade.rotation.z = -side * (0.04 + frac * 0.14);
      blade.rotation.y = side * (frac * 0.11);
      bodyGroup.add(blade);
    }
  }

  // 7C. Illuminated Silver Twin-Arrow TOGG Center Emblem (Dual Mirrored Chevrons)
  const arrowShape = new THREE.Shape();
  arrowShape.moveTo(0.012, 0);
  arrowShape.lineTo(0.092, 0.074);
  arrowShape.lineTo(0.054, 0.074);
  arrowShape.lineTo(0.012, 0.032);
  arrowShape.lineTo(0.012, 0);
  const halfArrowGeo = new THREE.ExtrudeGeometry(arrowShape, {
    depth: 0.028,
    bevelEnabled: true,
    bevelThickness: 0.004,
    bevelSize: 0.003,
    bevelSegments: 2,
  });
  geometries.push(halfArrowGeo);

  const emblemGroup = new THREE.Group();
  emblemGroup.position.set(0, grilleY + 0.004, grilleZ + 0.074);
  for (const sx of [-1, 1]) {
    for (const sy of [-1, 1]) {
      const piece = new THREE.Mesh(halfArrowGeo, emblemGlowMat);
      piece.scale.set(sx, sy, 1);
      emblemGroup.add(piece);
    }
  }
  bodyGroup.add(emblemGroup);

  // 7D. Razor-Slim Angled LED Headlights + Iconic Vertical Boomerang Bumper DRLs
  const hlHousingGeo = new THREE.BoxGeometry(0.38, 0.095, 0.14);
  const hlProjectorGeo = new THREE.BoxGeometry(0.115, 0.052, 0.05);
  const hlBrowGeo = new THREE.BoxGeometry(0.37, 0.024, 0.05);
  const airCurtainGeo = new THREE.BoxGeometry(0.22, 0.30, 0.085);

  // Sculpted Boomerang DRL Shape (vertical C/boomerang signature on outer front bumper corners!)
  const boomerangShape = new THREE.Shape();
  boomerangShape.moveTo(0.0, 0.125);
  boomerangShape.lineTo(0.04, 0.125);
  boomerangShape.quadraticCurveTo(0.088, 0.01, 0.036, -0.125);
  boomerangShape.lineTo(-0.005, -0.125);
  boomerangShape.quadraticCurveTo(0.044, 0.01, 0.0, 0.125);
  const boomerangGeo = new THREE.ExtrudeGeometry(boomerangShape, {
    depth: 0.034,
    bevelEnabled: true,
    bevelThickness: 0.005,
    bevelSize: 0.004,
    bevelSegments: 2,
    curveSegments: 14,
  });
  geometries.push(hlHousingGeo, hlProjectorGeo, hlBrowGeo, airCurtainGeo, boomerangGeo);

  for (const side of [-1, 1] as const) {
    // Sleek angled LED headlight housing wrapping smoothly into front fender
    const hlGroup = new THREE.Group();
    hlGroup.position.set(side * 0.65, 0.815, 2.238);
    hlGroup.rotation.y = side * 0.25;
    hlGroup.rotation.z = side * 0.05;

    const housing = new THREE.Mesh(hlHousingGeo, glossBlackMat);
    const projInner = new THREE.Mesh(hlProjectorGeo, headlightMat);
    projInner.position.set(-side * 0.075, -0.005, 0.064);
    const projOuter = new THREE.Mesh(hlProjectorGeo, headlightMat);
    projOuter.position.set(side * 0.075, 0.002, 0.064);
    const browDrl = new THREE.Mesh(hlBrowGeo, drlMat);
    browDrl.position.set(0, 0.034, 0.068);
    hlGroup.add(housing, projInner, projOuter, browDrl);
    bodyGroup.add(hlGroup);

    // Recessed vertical gloss-black bumper air curtain + Vertical Boomerang White LED DRL
    const curtainGroup = new THREE.Group();
    curtainGroup.position.set(side * 0.69, 0.505, 2.256);
    curtainGroup.rotation.y = side * 0.25;

    const curtain = new THREE.Mesh(airCurtainGeo, glossBlackMat);
    const boomerang = new THREE.Mesh(boomerangGeo, drlMat);
    // Flip inner/outer boomerang orientation symmetrically across left & right corners
    boomerang.scale.x = side;
    boomerang.position.set(-side * 0.01, 0, 0.042);
    curtainGroup.add(curtain, boomerang);
    bodyGroup.add(curtainGroup);
  }

  // =========================================================================
  // 8. SIGNATURE FULL-WIDTH REAR LED LIGHTBAR, WIPER & TURKISH 43 PLATE
  // =========================================================================
  const rearHousingGeo = new THREE.BoxGeometry(1.68, 0.145, 0.085);
  const rearGlassCoverGeo = new THREE.BoxGeometry(1.70, 0.15, 0.028);
  const rearMainBarGeo = new THREE.BoxGeometry(1.62, 0.048, 0.048);
  const rearWingFlareGeo = new THREE.BoxGeometry(0.24, 0.086, 0.056);
  const rearSideWrapGeo = new THREE.BoxGeometry(0.055, 0.074, 0.26);
  const rearWiperArmGeo = new THREE.BoxGeometry(0.32, 0.022, 0.024);
  const rearBadgeBarGeo = new THREE.BoxGeometry(0.34, 0.024, 0.018);
  geometries.push(
    rearHousingGeo,
    rearGlassCoverGeo,
    rearMainBarGeo,
    rearWingFlareGeo,
    rearSideWrapGeo,
    rearWiperArmGeo,
    rearBadgeBarGeo
  );

  const rearBarY = 0.965;
  const rearBarZ = -2.302;

  const rearHousing = new THREE.Mesh(rearHousingGeo, glossBlackMat);
  rearHousing.position.set(0, rearBarY, rearBarZ + 0.022);
  const rearMainBar = new THREE.Mesh(rearMainBarGeo, brakeLightMat);
  rearMainBar.position.set(0, rearBarY, rearBarZ - 0.014);
  const rearGlassCover = new THREE.Mesh(rearGlassCoverGeo, smokedLensMat);
  rearGlassCover.position.set(0, rearBarY, rearBarZ - 0.036);
  rearGlassCover.renderOrder = 3;
  const rearBadgeBar = new THREE.Mesh(rearBadgeBarGeo, chromeMat);
  rearBadgeBar.position.set(0, rearBarY - 0.105, rearBarZ - 0.014);
  bodyGroup.add(rearHousing, rearMainBar, rearGlassCover, rearBadgeBar);

  // Subtle flared outer fender lightbar wings + wrap-around quarter red accents
  for (const side of [-1, 1] as const) {
    const wing = new THREE.Mesh(rearWingFlareGeo, brakeLightMat);
    wing.position.set(side * 0.70, rearBarY + 0.008, rearBarZ - 0.012);
    wing.rotation.z = side * 0.08;
    const wrap = new THREE.Mesh(rearSideWrapGeo, brakeLightMat);
    wrap.position.set(side * 0.84, rearBarY + 0.012, rearBarZ + 0.14);
    bodyGroup.add(wing, wrap);
  }

  // Rear Wiper tucked cleanly at base of rear tailgate window
  const rearWiper = new THREE.Mesh(rearWiperArmGeo, matteCladdingMat);
  rearWiper.position.set(0.12, 1.135, -2.175);
  rearWiper.rotation.z = 0.09;
  bodyGroup.add(rearWiper);

  // Authentic Front & Rear Turkish TR 43 TOG 23 License Plates (cleanly proud of bumpers!)
  const plateGeo = new THREE.PlaneGeometry(0.54, 0.135);
  const plateBackGeo = new THREE.BoxGeometry(0.56, 0.155, 0.022);
  geometries.push(plateGeo, plateBackGeo);

  const frontPlateBack = new THREE.Mesh(plateBackGeo, glossBlackMat);
  frontPlateBack.position.set(0, 0.425, 2.312);
  const frontPlate = new THREE.Mesh(plateGeo, plateMat);
  frontPlate.position.set(0, 0.425, 2.326);

  const rearPlateBack = new THREE.Mesh(plateBackGeo, glossBlackMat);
  rearPlateBack.position.set(0, 0.635, -2.306);
  const rearPlate = new THREE.Mesh(plateGeo, plateMat);
  rearPlate.position.set(0, 0.635, -2.321);
  rearPlate.rotation.y = Math.PI;
  bodyGroup.add(frontPlateBack, frontPlate, rearPlateBack, rearPlate);

  // =========================================================================
  // 9. HEADLIGHT NIGHT CONES & ELECTRIC AERO BOOST CONES (EXISTING HOOKS)
  // =========================================================================
  const coneGeo = new THREE.ConeGeometry(2.5, 24, 24, 1, true);
  coneGeo.rotateX(-Math.PI / 2);
  coneGeo.translate(0, 0, 12);
  const flameGeo = new THREE.ConeGeometry(0.13, 1.25, 8);
  flameGeo.rotateX(-Math.PI / 2);
  flameGeo.translate(0, 0, -0.62);
  geometries.push(coneGeo, flameGeo);

  const headlightConeLeft = new THREE.Mesh(coneGeo, coneMat);
  headlightConeLeft.position.set(0.66, 0.78, 2.28);
  headlightConeLeft.rotation.x = 0.035;
  headlightConeLeft.visible = false;
  const headlightConeRight = new THREE.Mesh(coneGeo, coneMat);
  headlightConeRight.position.set(-0.66, 0.78, 2.28);
  headlightConeRight.rotation.x = 0.035;
  headlightConeRight.visible = false;
  bodyGroup.add(headlightConeLeft, headlightConeRight);

  const nitroFlames: THREE.Mesh[] = [];
  for (const ex of [-0.48, 0.48]) {
    const flame = new THREE.Mesh(flameGeo, flameMat);
    flame.position.set(ex, 0.34, -2.32);
    flame.visible = false;
    bodyGroup.add(flame);
    nitroFlames.push(flame);
  }

  // =========================================================================
  // 10. 19-INCH AERODYNAMIC DIAMOND-CUT ALLOY WHEELS & BRAKE CALIPERS
  // =========================================================================
  const frontSteerPivots: THREE.Group[] = [];
  const frontWheels: THREE.Object3D[] = [];
  const rearWheels: THREE.Object3D[] = [];
  const halfTrack = TOGG_T10X_DIMENSIONS.trackWidth * 0.5; // ±0.815m

  // Front Steerable Wheels (Calipers mount inside frontSteerPivots so they steer without spinning!)
  for (const side of [-1, 1] as const) {
    const { spinGroup, caliperMesh } = buildTogg19InchWheel(
      side,
      tireMat,
      machinedAlloyMat,
      glossBlackMat,
      brakeDiscMat,
      caliperMat,
      geometries
    );
    const pivot = new THREE.Group();
    pivot.position.set(side * halfTrack, wheelY, zF);
    pivot.add(caliperMesh, spinGroup);
    root.add(pivot);
    frontSteerPivots.push(pivot);
    frontWheels.push(spinGroup);
  }

  // Rear Wheels (Calipers mount inside stationary rearHubGroup so only wheel + disc spin!)
  for (const side of [-1, 1] as const) {
    const { spinGroup, caliperMesh } = buildTogg19InchWheel(
      side,
      tireMat,
      machinedAlloyMat,
      glossBlackMat,
      brakeDiscMat,
      caliperMat,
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
      brakeLightMat.emissiveIntensity = active ? 3.8 : 1.55;
      thirdBrakeMat.emissiveIntensity = active ? 3.6 : 0.3;
    },
    setHeadlights: (on: boolean) => {
      headlightsBaseOn = on;
      headlightMat.emissiveIntensity = highBeamFlashActive ? 4.8 : on ? 3.2 : 1.5;
      drlMat.emissiveIntensity = highBeamFlashActive ? 3.6 : on ? 2.8 : 2.25;
      emblemGlowMat.emissiveIntensity = on ? 1.55 : 0.65;
      dashScreenMat.emissiveIntensity = on ? 1.35 : 0.85;
      headlightConeLeft.visible = on;
      headlightConeRight.visible = on;
    },
    setHighBeamFlash: (active: boolean) => {
      highBeamFlashActive = active;
      headlightMat.emissiveIntensity = active ? 4.8 : headlightsBaseOn ? 3.2 : 1.5;
      drlMat.emissiveIntensity = active ? 3.6 : headlightsBaseOn ? 2.8 : 2.25;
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
