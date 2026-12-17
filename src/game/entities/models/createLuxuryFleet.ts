import * as THREE from 'three';
import { VehicleSpec } from '../../config/vehicles';
import type { CarMeshRig } from '../CarMeshFactory';

export interface LuxuryCarBuildOptions {
  spec: VehicleSpec;
  maxAnisotropy: number;
  primaryHex: string;
  plateTexture: THREE.CanvasTexture;
  contactShadowTexture: THREE.CanvasTexture;
}

// ============================================================================
// 1. HIGH-DPI VECTOR BRAND LOGOS (MERCEDES-BENZ, BMW + ///M, TESLA) & TEXTURES
// ============================================================================

/**
 * Draws the iconic Mercedes-Benz 3-Pointed Star emblem (faceted chrome star + ring).
 */
export function drawMercedesStarLogo(
  ctx: CanvasRenderingContext2D,
  cx: number,
  cy: number,
  radius: number,
  withDarkBacking = true
): void {
  ctx.save();
  ctx.translate(cx, cy);

  if (withDarkBacking) {
    const bg = ctx.createRadialGradient(-radius * 0.2, -radius * 0.2, radius * 0.1, 0, 0, radius);
    bg.addColorStop(0, '#1e293b');
    bg.addColorStop(1, '#090d16');
    ctx.beginPath();
    ctx.arc(0, 0, radius * 0.96, 0, Math.PI * 2);
    ctx.fillStyle = bg;
    ctx.fill();
  }

  // Outer beveled chrome ring
  const ringGrad = ctx.createLinearGradient(-radius, -radius, radius, radius);
  ringGrad.addColorStop(0, '#ffffff');
  ringGrad.addColorStop(0.45, '#cbd5e1');
  ringGrad.addColorStop(0.75, '#64748b');
  ringGrad.addColorStop(1, '#f8fafc');

  ctx.strokeStyle = ringGrad;
  ctx.lineWidth = Math.max(2.5, radius * 0.12);
  ctx.beginPath();
  ctx.arc(0, 0, radius * 0.88, 0, Math.PI * 2);
  ctx.stroke();

  // 3-pointed faceted star (points at -90°, +30°, +150°)
  const tipR = radius * 0.85;
  const waistR = radius * 0.15;
  for (let i = 0; i < 3; i++) {
    const a = -Math.PI / 2 + (i * Math.PI * 2) / 3;
    const aLeft = a - Math.PI / 3;
    const aRight = a + Math.PI / 3;

    const tipX = Math.cos(a) * tipR;
    const tipY = Math.sin(a) * tipR;
    const leftX = Math.cos(aLeft) * waistR;
    const leftY = Math.sin(aLeft) * waistR;
    const rightX = Math.cos(aRight) * waistR;
    const rightY = Math.sin(aRight) * waistR;

    // Bright facet half
    ctx.beginPath();
    ctx.moveTo(0, 0);
    ctx.lineTo(tipX, tipY);
    ctx.lineTo(leftX, leftY);
    ctx.closePath();
    ctx.fillStyle = '#f8fafc';
    ctx.fill();

    // Shaded metallic facet half
    ctx.beginPath();
    ctx.moveTo(0, 0);
    ctx.lineTo(tipX, tipY);
    ctx.lineTo(rightX, rightY);
    ctx.closePath();
    ctx.fillStyle = '#94a3b8';
    ctx.fill();
  }

  ctx.restore();
}

/**
 * Draws the authentic BMW Bavarian Roundel emblem (black ring + BMW letters + blue/white quadrants).
 */
export function drawBmwRoundelLogo(
  ctx: CanvasRenderingContext2D,
  cx: number,
  cy: number,
  radius: number
): void {
  ctx.save();
  ctx.translate(cx, cy);

  // Outer chrome rim
  ctx.beginPath();
  ctx.arc(0, 0, radius * 0.96, 0, Math.PI * 2);
  ctx.fillStyle = '#e2e8f0';
  ctx.fill();

  // Black enamel outer ring
  ctx.beginPath();
  ctx.arc(0, 0, radius * 0.89, 0, Math.PI * 2);
  ctx.fillStyle = '#0a0d12';
  ctx.fill();

  // Inner chrome divider circle
  const innerR = radius * 0.58;
  ctx.beginPath();
  ctx.arc(0, 0, innerR + radius * 0.035, 0, Math.PI * 2);
  ctx.fillStyle = '#cbd5e1';
  ctx.fill();

  // 4 Bavarian quadrants (Top-Left & Bottom-Right = Bavarian Blue #0066b1; Top-Right & Bottom-Left = White)
  const quads: { start: number; end: number; color: string }[] = [
    { start: Math.PI, end: Math.PI * 1.5, color: '#0066b1' }, // Top-left
    { start: Math.PI * 1.5, end: Math.PI * 2, color: '#f8fafc' }, // Top-right
    { start: 0, end: Math.PI * 0.5, color: '#0066b1' }, // Bottom-right
    { start: Math.PI * 0.5, end: Math.PI, color: '#f8fafc' }, // Bottom-left
  ];

  for (const q of quads) {
    ctx.beginPath();
    ctx.moveTo(0, 0);
    ctx.arc(0, 0, innerR, q.start, q.end);
    ctx.closePath();
    ctx.fillStyle = q.color;
    ctx.fill();
  }

  // Crisp silver cross lines separating the 4 quadrants
  ctx.strokeStyle = '#cbd5e1';
  ctx.lineWidth = Math.max(1.5, radius * 0.045);
  ctx.beginPath();
  ctx.moveTo(-innerR, 0);
  ctx.lineTo(innerR, 0);
  ctx.moveTo(0, -innerR);
  ctx.lineTo(0, innerR);
  ctx.stroke();

  // B - M - W lettering arched across top black ring
  const letterR = radius * 0.735;
  ctx.fillStyle = '#f8fafc';
  ctx.font = `800 ${Math.round(radius * 0.24)}px "Plus Jakarta Sans", Arial, sans-serif`;
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';

  const letters: { ch: string; angle: number }[] = [
    { ch: 'B', angle: -Math.PI * 0.72 },
    { ch: 'M', angle: -Math.PI * 0.5 },
    { ch: 'W', angle: -Math.PI * 0.28 },
  ];
  for (const l of letters) {
    ctx.save();
    ctx.translate(Math.cos(l.angle) * letterR, Math.sin(l.angle) * letterR);
    ctx.rotate(l.angle + Math.PI * 0.5);
    ctx.fillText(l.ch, 0, 0);
    ctx.restore();
  }

  ctx.restore();
}

/**
 * Draws the iconic Tesla "T" emblem (arched upper shield bar + tapered center blade).
 */
export function drawTeslaLogo(
  ctx: CanvasRenderingContext2D,
  cx: number,
  cy: number,
  radius: number,
  withBadgeBg = false
): void {
  ctx.save();
  ctx.translate(cx, cy);

  if (withBadgeBg) {
    ctx.beginPath();
    ctx.arc(0, 0, radius * 0.95, 0, Math.PI * 2);
    ctx.fillStyle = '#141922';
    ctx.fill();
    ctx.lineWidth = Math.max(2, radius * 0.07);
    ctx.strokeStyle = '#94a3b8';
    ctx.stroke();
  }

  const grad = ctx.createLinearGradient(-radius * 0.7, -radius * 0.7, radius * 0.7, radius * 0.8);
  grad.addColorStop(0, '#ffffff');
  grad.addColorStop(0.5, '#dce4ee');
  grad.addColorStop(1, '#94a3b8');
  ctx.fillStyle = grad;

  const s = radius * 0.82;

  // Top arched Tesla crown bar
  ctx.beginPath();
  ctx.moveTo(-s * 0.78, -s * 0.56);
  ctx.quadraticCurveTo(0, -s * 0.82, s * 0.78, -s * 0.56);
  ctx.lineTo(s * 0.68, -s * 0.41);
  ctx.quadraticCurveTo(0, -s * 0.64, -s * 0.68, -s * 0.41);
  ctx.closePath();
  ctx.fill();

  // Lower T-wing crossbar + center downward V-notch + long tapered vertical spike
  ctx.beginPath();
  ctx.moveTo(-s * 0.66, -s * 0.28);
  ctx.quadraticCurveTo(-s * 0.28, -s * 0.42, -s * 0.11, -s * 0.38);
  ctx.lineTo(0, -s * 0.23);
  ctx.lineTo(s * 0.11, -s * 0.38);
  ctx.quadraticCurveTo(s * 0.28, -s * 0.42, s * 0.66, -s * 0.28);
  ctx.quadraticCurveTo(s * 0.48, -s * 0.12, s * 0.17, -s * 0.16);
  ctx.lineTo(0, s * 0.86);
  ctx.lineTo(-s * 0.17, -s * 0.16);
  ctx.quadraticCurveTo(-s * 0.48, -s * 0.12, -s * 0.66, -s * 0.28);
  ctx.closePath();
  ctx.fill();

  ctx.restore();
}

function createLogoTexture(
  brand: 'mercedes' | 'bmw' | 'tesla',
  maxAnisotropy: number,
  withBacking = true
): THREE.CanvasTexture {
  const c = document.createElement('canvas');
  c.width = 256;
  c.height = 256;
  const ctx = c.getContext('2d')!;
  ctx.clearRect(0, 0, 256, 256);

  if (brand === 'mercedes') {
    drawMercedesStarLogo(ctx, 128, 128, 118, withBacking);
  } else if (brand === 'bmw') {
    drawBmwRoundelLogo(ctx, 128, 128, 118);
  } else {
    drawTeslaLogo(ctx, 128, 128, 116, withBacking);
  }

  const tex = new THREE.CanvasTexture(c);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.anisotropy = maxAnisotropy;
  return tex;
}

function createBmwMStripesTexture(maxAnisotropy: number): THREE.CanvasTexture {
  const c = document.createElement('canvas');
  c.width = 192;
  c.height = 96;
  const ctx = c.getContext('2d')!;
  ctx.clearRect(0, 0, 192, 96);

  const stripeColors = ['#008ac9', '#1b1464', '#e41e26'];
  stripeColors.forEach((col, i) => {
    ctx.fillStyle = col;
    ctx.beginPath();
    const x0 = 26 + i * 26;
    ctx.moveTo(x0, 16);
    ctx.lineTo(x0 + 22, 16);
    ctx.lineTo(x0 + 6, 80);
    ctx.lineTo(x0 - 16, 80);
    ctx.closePath();
    ctx.fill();
  });

  ctx.fillStyle = '#f8fafc';
  ctx.font = 'italic 900 62px "Plus Jakarta Sans", Arial, sans-serif';
  ctx.fillText('M', 102, 74);

  const tex = new THREE.CanvasTexture(c);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.anisotropy = maxAnisotropy;
  return tex;
}

function createCarbonFiberTexture(maxAnisotropy: number): THREE.CanvasTexture {
  const c = document.createElement('canvas');
  c.width = 128;
  c.height = 128;
  const ctx = c.getContext('2d')!;
  ctx.fillStyle = '#12151c';
  ctx.fillRect(0, 0, 128, 128);

  const cell = 8;
  for (let y = 0; y < 128; y += cell) {
    for (let x = 0; x < 128; x += cell) {
      const diag = ((x + y) / cell) % 2 === 0;
      ctx.fillStyle = diag ? '#242a35' : '#151922';
      ctx.fillRect(x, y, cell - 1, cell - 1);
    }
  }
  const tex = new THREE.CanvasTexture(c);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.wrapS = THREE.RepeatWrapping;
  tex.wrapT = THREE.RepeatWrapping;
  tex.repeat.set(14, 18);
  tex.anisotropy = maxAnisotropy;
  return tex;
}

function createBrakeDiscTexture(maxAnisotropy: number): THREE.CanvasTexture {
  const c = document.createElement('canvas');
  c.width = 256;
  c.height = 256;
  const ctx = c.getContext('2d')!;
  const grad = ctx.createRadialGradient(128, 128, 30, 128, 128, 124);
  grad.addColorStop(0, '#1e293b');
  grad.addColorStop(0.4, '#64748b');
  grad.addColorStop(0.5, '#cbd5e1');
  grad.addColorStop(0.95, '#94a3b8');
  grad.addColorStop(1, '#475569');
  ctx.fillStyle = grad;
  ctx.fillRect(0, 0, 256, 256);

  ctx.fillStyle = '#0f172a';
  for (let i = 0; i < 14; i++) {
    const baseA = (i / 14) * Math.PI * 2;
    for (let j = 0; j < 3; j++) {
      const r = 68 + j * 17;
      const a = baseA + j * 0.07;
      ctx.beginPath();
      ctx.arc(128 + Math.cos(a) * r, 128 + Math.sin(a) * r, 3, 0, Math.PI * 2);
      ctx.fill();
    }
  }
  const tex = new THREE.CanvasTexture(c);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.anisotropy = maxAnisotropy;
  return tex;
}

function createSoftHeadlightBeamTexture(): THREE.CanvasTexture {
  const c = document.createElement('canvas');
  c.width = 64;
  c.height = 256;
  const ctx = c.getContext('2d')!;
  ctx.fillStyle = '#000000';
  ctx.fillRect(0, 0, 64, 256);
  const grad = ctx.createLinearGradient(0, 0, 0, 256);
  grad.addColorStop(0.0, 'rgb(190, 190, 190)');
  grad.addColorStop(0.22, 'rgb(95, 95, 95)');
  grad.addColorStop(0.55, 'rgb(28, 28, 28)');
  grad.addColorStop(0.85, 'rgb(4, 4, 4)');
  grad.addColorStop(1.0, 'rgb(0, 0, 0)');
  ctx.fillStyle = grad;
  ctx.fillRect(0, 0, 64, 256);
  return new THREE.CanvasTexture(c);
}

function createCurvedGlassGeometry(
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
    const yCrown = Math.sin(v * Math.PI) * 0.014;

    for (let ix = 0; ix <= segX; ix++) {
      const u = ix / segX;
      const nx = u * 2 - 1;
      const x = nx * hw;
      const arch = (1 - nx * nx) * bowZ;
      const y = yBase + yCrown + (1 - nx * nx) * 0.016;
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
// 2. SCULPTED LOWER BODY & BRANDED PERFORMANCE WHEEL BUILDERS
// ============================================================================

interface ProfileConfig {
  halfLength: number; // ~2.30 - 2.38
  coreWidth: number; // ~1.72
  wheelbase: number;
  wheelRadius: number;
  noseHeight: number;
  cowlZ: number;
  cowlY: number;
  rearDeckZ: number;
  rearDeckY: number;
  tailTipY: number;
  isFastbackSuv?: boolean;
  hasPowerDome?: boolean;
}

function buildSculptedBodyHull(cfg: ProfileConfig): THREE.BufferGeometry {
  const zF = cfg.wheelbase * 0.5;
  const zR = -cfg.wheelbase * 0.5;
  const wheelY = cfg.wheelRadius;
  const bevelSize = 0.028;
  const archR = cfg.wheelRadius + 0.088;
  const archSin = 0.24;
  const archAngle = Math.asin(archSin);
  const L = cfg.halfLength;

  const s = new THREE.Shape();
  s.moveTo(L - 0.16, 0.21);
  // Sculpted front chin & nose
  s.quadraticCurveTo(L - 0.01, 0.27, L, 0.45);
  s.bezierCurveTo(L + 0.01, 0.6, L - 0.03, cfg.noseHeight - 0.07, L - 0.11, cfg.noseHeight);
  // Hood rising to windshield cowl
  s.bezierCurveTo(L - 0.42, cfg.noseHeight + 0.09, cfg.cowlZ + 0.48, cfg.cowlY - 0.03, cfg.cowlZ, cfg.cowlY);

  if (cfg.isFastbackSuv) {
    // High athletic crossover beltline rising into Model Y ducktail hatch
    s.bezierCurveTo(0.24, cfg.cowlY + 0.04, -0.82, cfg.rearDeckY - 0.02, cfg.rearDeckZ, cfg.rearDeckY);
    s.quadraticCurveTo(-L + 0.08, cfg.rearDeckY + 0.015, -L + 0.02, cfg.tailTipY);
  } else {
    // Sleek executive / sports 3-box sedan shoulder beltline + trunk deck
    s.bezierCurveTo(0.2, cfg.cowlY + 0.015, -0.75, cfg.rearDeckY + 0.01, cfg.rearDeckZ, cfg.rearDeckY);
    s.bezierCurveTo(cfg.rearDeckZ - 0.32, cfg.rearDeckY - 0.01, -L + 0.1, cfg.tailTipY + 0.03, -L + 0.01, cfg.tailTipY);
  }

  // Rear fascia & diffuser down to rear wheel arch
  s.bezierCurveTo(-L, cfg.tailTipY - 0.18, -L + 0.03, 0.36, -L + 0.14, 0.24);
  s.quadraticCurveTo(-L + 0.25, 0.21, zR - Math.cos(archAngle) * archR, wheelY - Math.sin(archAngle) * archR);

  // Rear wheel arch cutout
  s.absarc(zR, wheelY, archR, Math.PI + archAngle, -archAngle, true);
  // Lower sill
  s.lineTo(zF - Math.cos(archAngle) * archR, wheelY - Math.sin(archAngle) * archR);
  // Front wheel arch cutout
  s.absarc(zF, wheelY, archR, Math.PI + archAngle, -archAngle, true);
  s.lineTo(L - 0.16, 0.21);

  const bevelThickness = 0.08;
  const geo = new THREE.ExtrudeGeometry(s, {
    depth: cfg.coreWidth,
    bevelEnabled: true,
    bevelThickness,
    bevelSize,
    bevelSegments: 5,
    curveSegments: 26,
    steps: 6,
  });

  geo.translate(0, 0, -cfg.coreWidth * 0.5);
  geo.rotateY(-Math.PI / 2);

  // 3D Automotive Surface Sculpting (nose/tail taper, fender haunches, hood creases/power dome)
  const pos = geo.attributes.position as THREE.BufferAttribute;
  const halfNominalW = (cfg.coreWidth + bevelThickness * 2) * 0.5;

  for (let i = 0; i < pos.count; i++) {
    let x = pos.getX(i);
    let y = pos.getY(i);
    const z = pos.getZ(i);
    const absX = Math.abs(x);
    const xRatio = Math.min(1, absX / halfNominalW);

    let widthScale = 1.0;
    if (z > L - 0.76) {
      const f = THREE.MathUtils.clamp((z - (L - 0.76)) / 0.8, 0, 1);
      widthScale -= f * f * (cfg.isFastbackSuv ? 0.13 : 0.1);
    } else if (z < -(L - 0.72)) {
      const r = THREE.MathUtils.clamp((-(L - 0.72) - z) / 0.76, 0, 1);
      widthScale -= r * r * 0.09;
    }

    if (y > 0.72) {
      const h = THREE.MathUtils.clamp((y - 0.72) / 0.42, 0, 1);
      widthScale -= h * h * 0.052;
    }

    // Flared fender haunches (stronger on BMW M3 widebody!)
    const haunchAmp = cfg.hasPowerDome ? 0.042 : 0.025;
    const fHaunch = Math.exp(-Math.pow((z - zF) / 0.44, 2));
    const rHaunch = Math.exp(-Math.pow((z - zR) / 0.48, 2));
    const haunchY = THREE.MathUtils.clamp(1 - Math.abs(y - 0.72) / 0.32, 0, 1);
    widthScale += (fHaunch * haunchAmp * 0.85 + rHaunch * haunchAmp) * haunchY;

    x *= widthScale;

    // Hood sculpting
    if (z > cfg.cowlZ && z < L - 0.1 && y > 0.76) {
      const blendZ = Math.sin(THREE.MathUtils.clamp((z - cfg.cowlZ) / (L - 0.1 - cfg.cowlZ), 0, 1) * Math.PI);
      const crown = (1 - xRatio * xRatio) * 0.024 * blendZ;
      const creasePos = cfg.hasPowerDome ? 0.28 : 0.45;
      const crease = Math.exp(-Math.pow((absX - creasePos) / 0.09, 2)) * (cfg.hasPowerDome ? 0.024 : 0.015) * blendZ;
      y += crown + crease;
    }

    pos.setXYZ(i, x, y, z);
  }

  pos.needsUpdate = true;
  geo.computeVertexNormals();
  return geo;
}

function buildBrandedAlloyWheel(
  sideSign: -1 | 1,
  wheelRadius: number,
  style: 'mercedes_multispoke' | 'bmw_yspoke' | 'tesla_uberturbine',
  tireMat: THREE.Material,
  spokeMat: THREE.Material,
  darkBarrelMat: THREE.Material,
  discMat: THREE.Material,
  caliperMat: THREE.Material,
  centerCapLogoMat: THREE.Material,
  geometries: THREE.BufferGeometry[]
): { spinGroup: THREE.Group; caliperMesh: THREE.Group } {
  const R = wheelRadius;
  const W = 0.255;
  const rimR = R * 0.68;
  const halfW = W * 0.5;
  const spinGroup = new THREE.Group();

  // LatheGeometry rounded radial rubber tire
  const tirePts: THREE.Vector2[] = [
    new THREE.Vector2(rimR - 0.008, -halfW * 0.86),
    new THREE.Vector2(rimR + 0.024, -halfW * 0.98),
    new THREE.Vector2(rimR + 0.062, -halfW * 1.03),
    new THREE.Vector2(R - 0.022, -halfW * 0.96),
    new THREE.Vector2(R, -halfW * 0.64),
    new THREE.Vector2(R, halfW * 0.64),
    new THREE.Vector2(R - 0.022, halfW * 0.96),
    new THREE.Vector2(rimR + 0.062, halfW * 1.03),
    new THREE.Vector2(rimR + 0.024, halfW * 0.98),
    new THREE.Vector2(rimR - 0.008, halfW * 0.86),
  ];
  const tireGeo = new THREE.LatheGeometry(tirePts, 26);
  tireGeo.rotateZ(Math.PI / 2);
  tireGeo.computeVertexNormals();

  const barrelGeo = new THREE.CylinderGeometry(rimR, rimR, W * 0.82, 22, 1, true);
  barrelGeo.rotateZ(Math.PI / 2);
  const lipGeo = new THREE.TorusGeometry(rimR - 0.004, 0.013, 8, 26);
  lipGeo.rotateY(Math.PI / 2);
  geometries.push(tireGeo, barrelGeo, lipGeo);

  const tireMesh = new THREE.Mesh(tireGeo, tireMat);
  tireMesh.castShadow = true;
  const outerFaceX = sideSign * (halfW * 0.84);
  const lip = new THREE.Mesh(lipGeo, spokeMat);
  lip.position.x = outerFaceX;
  spinGroup.add(tireMesh, new THREE.Mesh(barrelGeo, darkBarrelMat), lip);

  // Tailored spokes per brand
  const spokeCount = style === 'mercedes_multispoke' ? 10 : style === 'tesla_uberturbine' ? 10 : 5;
  const spokeGeo = new THREE.BoxGeometry(0.018, rimR - 0.052, style === 'mercedes_multispoke' ? 0.018 : 0.024);
  geometries.push(spokeGeo);

  for (let i = 0; i < spokeCount; i++) {
    const baseAngle = (i / spokeCount) * Math.PI * 2;
    if (style === 'bmw_yspoke') {
      // Twin forked Y-arms per spoke (10 dynamic M blades)
      for (const fork of [-0.14, 0.14]) {
        const p = new THREE.Group();
        p.rotation.x = baseAngle + fork;
        const sp = new THREE.Mesh(spokeGeo, spokeMat);
        sp.position.set(outerFaceX - sideSign * 0.016, (rimR + 0.04) * 0.5, fork * 0.12);
        sp.rotation.x = -fork * 0.45;
        p.add(sp);
        spinGroup.add(p);
      }
    } else {
      const p = new THREE.Group();
      p.rotation.x = baseAngle;
      const sp = new THREE.Mesh(spokeGeo, spokeMat);
      const turbineTilt = style === 'tesla_uberturbine' ? 0.24 : 0.04;
      sp.position.set(outerFaceX - sideSign * 0.015, (rimR + 0.045) * 0.5, 0);
      sp.rotation.x = turbineTilt;
      p.add(sp);
      spinGroup.add(p);
    }
  }

  // Center Hub + Branded Emblem Center Cap!
  const hubGeo = new THREE.CylinderGeometry(0.055, 0.06, 0.026, 16);
  hubGeo.rotateZ(Math.PI / 2);
  const logoCapGeo = new THREE.CircleGeometry(0.042, 18);
  logoCapGeo.rotateY(sideSign > 0 ? Math.PI / 2 : -Math.PI / 2);
  const discGeo = new THREE.CylinderGeometry(0.17, 0.17, 0.02, 20);
  discGeo.rotateZ(Math.PI / 2);
  geometries.push(hubGeo, logoCapGeo, discGeo);

  const hub = new THREE.Mesh(hubGeo, darkBarrelMat);
  hub.position.x = outerFaceX - sideSign * 0.02;
  const logoCap = new THREE.Mesh(logoCapGeo, centerCapLogoMat);
  logoCap.position.x = outerFaceX - sideSign * 0.005;
  const disc = new THREE.Mesh(discGeo, discMat);
  disc.position.x = sideSign * 0.012;
  spinGroup.add(hub, logoCap, disc);

  // Stationary Performance Brake Caliper
  const caliperMesh = new THREE.Group();
  const calGeo = new THREE.BoxGeometry(0.065, 0.14, 0.09);
  geometries.push(calGeo);
  const cal = new THREE.Mesh(calGeo, caliperMat);
  cal.position.set(sideSign * 0.02, 0.02, -0.11);
  caliperMesh.add(cal);

  return { spinGroup, caliperMesh };
}

// ============================================================================
// 3. MASTER LUXURY & PERFORMANCE FLEET BUILDER (MERCEDES S 580, BMW M3, TESLA Y)
// ============================================================================

export function createLuxuryFleetCar(options: LuxuryCarBuildOptions): CarMeshRig {
  const { spec, maxAnisotropy, primaryHex, plateTexture, contactShadowTexture } = options;
  const arch = spec.archetype as 'mercedes_s_class' | 'bmw_m_sedan' | 'tesla_model_y';

  const root = new THREE.Group();
  root.name = spec.id;
  const bodyGroup = new THREE.Group();
  root.add(bodyGroup);

  const geometries: THREE.BufferGeometry[] = [];
  const materials: THREE.Material[] = [];
  const textures: THREE.Texture[] = [];

  const brandKey = arch === 'mercedes_s_class' ? 'mercedes' : arch === 'bmw_m_sedan' ? 'bmw' : 'tesla';
  const logoTex = createLogoTexture(brandKey, maxAnisotropy, brandKey !== 'tesla');
  const capLogoTex = createLogoTexture(brandKey, maxAnisotropy, true);
  const discTex = createBrakeDiscTexture(maxAnisotropy);
  const beamAlphaTex = createSoftHeadlightBeamTexture();
  textures.push(logoTex, capLogoTex, discTex, beamAlphaTex);

  const paintMat = new THREE.MeshPhysicalMaterial({
    color: new THREE.Color(primaryHex),
    metalness: 0.72,
    roughness: 0.17,
    clearcoat: 1.0,
    clearcoatRoughness: 0.05,
    envMapIntensity: 1.4,
  });
  const glossBlackMat = new THREE.MeshPhysicalMaterial({
    color: 0x0c0f15,
    metalness: 0.24,
    roughness: 0.12,
    clearcoat: 1.0,
    clearcoatRoughness: 0.04,
    envMapIntensity: 1.45,
  });
  const matteBlackMat = new THREE.MeshStandardMaterial({
    color: 0x181b22,
    roughness: 0.86,
    metalness: 0.08,
  });
  const chromeMat = new THREE.MeshStandardMaterial({
    color: 0xf4f7fb,
    metalness: 0.96,
    roughness: 0.11,
    envMapIntensity: 1.6,
  });
  const gunmetalRimMat = new THREE.MeshStandardMaterial({
    color: arch === 'mercedes_s_class' ? 0xe5ebf3 : arch === 'tesla_model_y' ? 0x2c3340 : 0x1e232c,
    metalness: 0.88,
    roughness: arch === 'mercedes_s_class' ? 0.16 : 0.24,
    envMapIntensity: 1.4,
  });
  const tireMat = new THREE.MeshStandardMaterial({ color: 0x15181d, roughness: 0.88, metalness: 0.04 });
  const discMat = new THREE.MeshStandardMaterial({ color: 0xdbe2ea, map: discTex, metalness: 0.88, roughness: 0.28 });
  const caliperMat = new THREE.MeshStandardMaterial({
    color: arch === 'bmw_m_sedan' ? 0xd97706 : arch === 'tesla_model_y' ? 0xdc2626 : 0x475569,
    metalness: 0.5,
    roughness: 0.3,
  });
  const glassMat = new THREE.MeshPhysicalMaterial({
    color: 0x091220,
    metalness: 0.14,
    roughness: 0.05,
    clearcoat: 1.0,
    envMapIntensity: 1.8,
    transparent: true,
    opacity: 0.58,
    depthWrite: false,
    side: THREE.DoubleSide,
  });
  const roofGlassMat = new THREE.MeshPhysicalMaterial({
    color: 0x060b14,
    metalness: 0.2,
    roughness: 0.04,
    clearcoat: 1.0,
    envMapIntensity: 1.85,
  });
  const interiorMat = new THREE.MeshStandardMaterial({
    color: arch === 'mercedes_s_class' ? 0x2b221e : arch === 'tesla_model_y' ? 0x1e222a : 0x161920,
    roughness: 0.72,
  });
  const screenGlowMat = new THREE.MeshStandardMaterial({
    color: 0x0ea5e9,
    emissive: new THREE.Color(arch === 'mercedes_s_class' ? 0x818cf8 : 0x38bdf8),
    emissiveIntensity: 0.95,
    roughness: 0.15,
  });
  const headlightMat = new THREE.MeshStandardMaterial({
    color: 0xffffff,
    emissive: new THREE.Color(0xf0f9ff),
    emissiveIntensity: 1.65,
    roughness: 0.1,
  });
  const drlMat = new THREE.MeshStandardMaterial({
    color: 0xffffff,
    emissive: new THREE.Color(0xe0f2fe),
    emissiveIntensity: 2.3,
    roughness: 0.08,
  });
  const brakeLightMat = new THREE.MeshStandardMaterial({
    color: 0xdc2626,
    emissive: new THREE.Color(0xff1e2d),
    emissiveIntensity: 1.5,
    roughness: 0.12,
  });
  const amberMat = new THREE.MeshStandardMaterial({
    color: 0xfef3c7,
    emissive: new THREE.Color(0xf59e0b),
    emissiveIntensity: 0.85,
    roughness: 0.18,
  });
  const logoBadgeMat = new THREE.MeshStandardMaterial({
    color: 0xffffff,
    map: logoTex,
    transparent: true,
    alphaTest: 0.15,
    roughness: 0.2,
    metalness: 0.45,
    emissive: new THREE.Color(0xffffff),
    emissiveMap: logoTex,
    emissiveIntensity: 0.14,
  });
  const capLogoMat = new THREE.MeshStandardMaterial({
    color: 0xffffff,
    map: capLogoTex,
    roughness: 0.25,
    metalness: 0.4,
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
    matteBlackMat,
    chromeMat,
    gunmetalRimMat,
    tireMat,
    discMat,
    caliperMat,
    glassMat,
    roofGlassMat,
    interiorMat,
    screenGlowMat,
    headlightMat,
    drlMat,
    brakeLightMat,
    amberMat,
    logoBadgeMat,
    capLogoMat,
    plateMat,
    shadowMat,
    coneMat,
    flameMat
  );

  // Profile dimensions per vehicle
  const halfLen = arch === 'mercedes_s_class' ? 2.42 : arch === 'bmw_m_sedan' ? 2.34 : 2.33;
  const profileCfg: ProfileConfig =
    arch === 'mercedes_s_class'
      ? {
          halfLength: halfLen,
          coreWidth: 1.74,
          wheelbase: spec.physics.wheelBase,
          wheelRadius: spec.physics.wheelRadius,
          noseHeight: 0.83,
          cowlZ: 0.92,
          cowlY: 0.99,
          rearDeckZ: -1.62,
          rearDeckY: 1.03,
          tailTipY: 0.95,
        }
      : arch === 'bmw_m_sedan'
        ? {
            halfLength: halfLen,
            coreWidth: 1.73,
            wheelbase: spec.physics.wheelBase,
            wheelRadius: spec.physics.wheelRadius,
            noseHeight: 0.79,
            cowlZ: 0.88,
            cowlY: 0.96,
            rearDeckZ: -1.56,
            rearDeckY: 1.01,
            tailTipY: 0.94,
            hasPowerDome: true,
          }
        : {
            halfLength: halfLen,
            coreWidth: 1.74,
            wheelbase: spec.physics.wheelBase,
            wheelRadius: spec.physics.wheelRadius,
            noseHeight: 0.82,
            cowlZ: 0.98,
            cowlY: 1.03,
            rearDeckZ: -1.85,
            rearDeckY: 1.14,
            tailTipY: 1.08,
            isFastbackSuv: true,
          };

  // Contact shadow & underbody chassis floor
  const shadowGeo = new THREE.PlaneGeometry(2.58, halfLen * 2.3);
  shadowGeo.rotateX(-Math.PI / 2);
  const floorGeo = new THREE.BoxGeometry(1.66, 0.14, halfLen * 1.78);
  const lowerHullGeo = buildSculptedBodyHull(profileCfg);
  geometries.push(shadowGeo, floorGeo, lowerHullGeo);

  const shadowMesh = new THREE.Mesh(shadowGeo, shadowMat);
  shadowMesh.position.y = 0.035;
  root.add(shadowMesh);

  const floorMesh = new THREE.Mesh(floorGeo, matteBlackMat);
  floorMesh.position.set(0, 0.28, 0);
  const hullMesh = new THREE.Mesh(lowerHullGeo, paintMat);
  hullMesh.castShadow = true;
  hullMesh.receiveShadow = true;
  bodyGroup.add(floorMesh, hullMesh);

  // Dark wheel-well liners so wheel cutouts look solid from every showroom angle
  const wellGeo = new THREE.CylinderGeometry(
    spec.physics.wheelRadius + 0.055,
    spec.physics.wheelRadius + 0.055,
    0.28,
    18,
    1,
    false,
    0,
    Math.PI
  );
  wellGeo.rotateZ(Math.PI / 2);
  geometries.push(wellGeo);
  for (const wz of [spec.physics.wheelBase * 0.5, -spec.physics.wheelBase * 0.5]) {
    for (const side of [-1, 1]) {
      const well = new THREE.Mesh(wellGeo, matteBlackMat);
      well.position.set(side * 0.68, spec.physics.wheelRadius, wz);
      bodyGroup.add(well);
    }
  }

  // ==========================================================================
  // CABIN GREENHOUSE, ROOF, PILLARS & INTERIOR
  // ==========================================================================
  const roofTopY = arch === 'tesla_model_y' ? 1.61 : arch === 'mercedes_s_class' ? 1.49 : 1.44;
  const roofFrontZ = arch === 'tesla_model_y' ? 0.36 : 0.3;
  const roofRearZ = arch === 'tesla_model_y' ? -1.28 : arch === 'mercedes_s_class' ? -1.16 : -1.08;
  const rearGlassBotZ = arch === 'tesla_model_y' ? -2.08 : profileCfg.rearDeckZ - 0.04;
  const rearGlassBotY = profileCfg.rearDeckY - 0.01;
  const cowlHW = 0.77;
  const roofHW = 0.67;

  // Curved front windshield & rear fastback/backlight glass
  const frontWindGeo = createCurvedGlassGeometry(
    profileCfg.cowlZ + 0.02,
    profileCfg.cowlY - 0.01,
    cowlHW,
    roofFrontZ,
    roofTopY,
    roofHW,
    0.09
  );
  const rearWindGeo = createCurvedGlassGeometry(
    rearGlassBotZ,
    rearGlassBotY,
    cowlHW - 0.03,
    roofRearZ,
    roofTopY,
    roofHW - 0.02,
    -0.07
  );
  geometries.push(frontWindGeo, rearWindGeo);
  bodyGroup.add(new THREE.Mesh(frontWindGeo, glassMat), new THREE.Mesh(rearWindGeo, glassMat));

  // Side glass quads + A/B/C pillars
  for (const s of [-1, 1] as const) {
    const pCowl: [number, number, number] = [s * (cowlHW + 0.02), profileCfg.cowlY, profileCfg.cowlZ - 0.06];
    const pRoofF: [number, number, number] = [s * (roofHW + 0.01), roofTopY - 0.02, roofFrontZ];
    const pRoofR: [number, number, number] = [s * (roofHW + 0.01), roofTopY - 0.02, roofRearZ];
    const pRearB: [number, number, number] = [s * (cowlHW + 0.01), rearGlassBotY + 0.01, rearGlassBotZ + 0.22];

    const sideWinGeo =
      s === 1
        ? createQuadGeometry(pRearB, pCowl, pRoofF, pRoofR)
        : createQuadGeometry(pCowl, pRearB, pRoofR, pRoofF);
    geometries.push(sideWinGeo);
    bodyGroup.add(new THREE.Mesh(sideWinGeo, glassMat));

    // A-pillar, B-pillar, C-pillar, and roof cantrail
    const pillarMat = arch === 'mercedes_s_class' ? paintMat : paintMat;
    bodyGroup.add(
      createBeamBetween(new THREE.Vector3(...pCowl), new THREE.Vector3(...pRoofF), 0.055, 0.065, pillarMat, geometries),
      createBeamBetween(new THREE.Vector3(...pRoofF), new THREE.Vector3(...pRoofR), 0.06, 0.06, pillarMat, geometries),
      createBeamBetween(new THREE.Vector3(...pRoofR), new THREE.Vector3(...pRearB), 0.085, 0.11, pillarMat, geometries),
      createBeamBetween(
        new THREE.Vector3(s * (cowlHW + 0.015), profileCfg.cowlY + 0.02, -0.22),
        new THREE.Vector3(s * (roofHW + 0.012), roofTopY - 0.03, -0.26),
        0.04,
        0.09,
        glossBlackMat,
        geometries
      )
    );

    // Side window sill trim (Chrome on Mercedes S-Class, Satin Black on BMW M3 & Tesla Model Y!)
    const sillTrimMat = arch === 'mercedes_s_class' ? chromeMat : glossBlackMat;
    bodyGroup.add(
      createBeamBetween(
        new THREE.Vector3(s * (cowlHW + 0.03), profileCfg.cowlY - 0.005, profileCfg.cowlZ - 0.06),
        new THREE.Vector3(s * (cowlHW + 0.02), rearGlassBotY + 0.005, rearGlassBotZ + 0.22),
        0.025,
        0.028,
        sillTrimMat,
        geometries
      )
    );

    // Aerodynamic wing mirrors with LED turn-signal strip & flush door handles
    const mirrorArmGeo = new THREE.BoxGeometry(0.14, 0.04, 0.06);
    const mirrorCapGeo = new THREE.BoxGeometry(0.18, 0.1, 0.13);
    const mirrorLedGeo = new THREE.BoxGeometry(0.16, 0.018, 0.02);
    const handleGeo = new THREE.BoxGeometry(0.025, 0.036, 0.17);
    geometries.push(mirrorArmGeo, mirrorCapGeo, mirrorLedGeo, handleGeo);

    const mArm = new THREE.Mesh(mirrorArmGeo, glossBlackMat);
    mArm.position.set(s * 0.85, profileCfg.cowlY + 0.03, 0.56);
    const mCap = new THREE.Mesh(mirrorCapGeo, arch === 'bmw_m_sedan' ? glossBlackMat : paintMat);
    mCap.position.set(s * 0.94, profileCfg.cowlY + 0.06, 0.54);
    const mLed = new THREE.Mesh(mirrorLedGeo, amberMat);
    mLed.position.set(s * 0.95, profileCfg.cowlY + 0.06, 0.605);
    bodyGroup.add(mArm, mCap, mLed);

    const handleMat = arch === 'mercedes_s_class' ? chromeMat : arch === 'tesla_model_y' ? glossBlackMat : paintMat;
    for (const hz of [0.12, -0.68]) {
      const hMesh = new THREE.Mesh(handleGeo, handleMat);
      hMesh.position.set(s * 0.925, 0.84, hz);
      bodyGroup.add(hMesh);
    }
  }

  // Roof Panel: Carbon-Fiber Weave on BMW M3, Panoramic Glass on Tesla Model Y & Mercedes S-Class!
  let activeRoofMat: THREE.Material = roofGlassMat;
  if (arch === 'bmw_m_sedan') {
    const carbonTex = createCarbonFiberTexture(maxAnisotropy);
    textures.push(carbonTex);
    const carbonMat = new THREE.MeshPhysicalMaterial({
      color: 0xffffff,
      map: carbonTex,
      roughness: 0.22,
      metalness: 0.35,
      clearcoat: 1.0,
      clearcoatRoughness: 0.06,
    });
    materials.push(carbonMat);
    activeRoofMat = carbonMat;
  }
  const roofLen = roofFrontZ - roofRearZ;
  const roofPanelGeo = createCurvedGlassGeometry(
    roofRearZ,
    roofTopY - 0.005,
    roofHW,
    roofFrontZ,
    roofTopY - 0.005,
    roofHW,
    0.0,
    8,
    4
  );
  // Flip normal upward for roof panel
  const roofBoxGeo = new THREE.BoxGeometry(roofHW * 1.98, 0.035, roofLen + 0.04);
  geometries.push(roofPanelGeo, roofBoxGeo);
  const roofPanel = new THREE.Mesh(roofBoxGeo, activeRoofMat);
  roofPanel.position.set(0, roofTopY - 0.012, (roofFrontZ + roofRearZ) * 0.5);
  roofPanel.castShadow = true;
  bodyGroup.add(roofPanel);

  // Visible Cabin Seats & Glowing Digital Infotainment Screen
  const seatGeo = new THREE.BoxGeometry(0.46, 0.52, 0.46);
  const dashGeo = new THREE.BoxGeometry(1.36, 0.28, 0.38);
  const screenGeo =
    arch === 'tesla_model_y'
      ? new THREE.BoxGeometry(0.38, 0.23, 0.03) // Signature 15-inch central Tesla horizontal tablet!
      : new THREE.BoxGeometry(0.86, 0.16, 0.03); // Curved BMW iDrive / Mercedes MBUX widescreen
  geometries.push(seatGeo, dashGeo, screenGeo);

  for (const sx of [-0.36, 0.36]) {
    const fSeat = new THREE.Mesh(seatGeo, interiorMat);
    fSeat.position.set(sx, 0.78, 0.05);
    const rSeat = new THREE.Mesh(seatGeo, interiorMat);
    rSeat.position.set(sx, 0.8, -0.74);
    bodyGroup.add(fSeat, rSeat);
  }
  const dash = new THREE.Mesh(dashGeo, matteBlackMat);
  dash.position.set(0, 0.86, 0.64);
  const screen = new THREE.Mesh(screenGeo, screenGlowMat);
  screen.position.set(arch === 'tesla_model_y' ? 0 : 0.12, 0.99, 0.54);
  bodyGroup.add(dash, screen);

  // ==========================================================================
  // BRAND-SPECIFIC FRONT GRILLES, HEADLIGHTS, REAR LIGHTS, DIFFUSERS & LOGOS!
  // ==========================================================================
  const nitroFlames: THREE.Mesh[] = [];
  const flameGeo = new THREE.ConeGeometry(0.12, 1.25, 8);
  flameGeo.rotateX(-Math.PI / 2);
  flameGeo.translate(0, 0, -0.62);
  const plateGeo = new THREE.PlaneGeometry(0.54, 0.135);
  geometries.push(flameGeo, plateGeo);

  const addPlate = (x: number, y: number, z: number, rotY: number) => {
    const m = new THREE.Mesh(plateGeo, plateMat);
    m.position.set(x, y, z);
    m.rotation.y = rotY;
    bodyGroup.add(m);
  };

  if (arch === 'mercedes_s_class') {
    const fZ = halfLen + 0.025;
    const rZ = -halfLen - 0.025;

    // 1. Iconic Chrome W223 Shield Radiator Grille + 3 Twin Horizontal Louvres
    const grilleFrameGeo = new THREE.BoxGeometry(1.04, 0.36, 0.05);
    const grilleInnerGeo = new THREE.BoxGeometry(0.96, 0.3, 0.055);
    const louvreGeo = new THREE.BoxGeometry(0.92, 0.024, 0.065);
    const centerBarGeo = new THREE.BoxGeometry(0.026, 0.3, 0.068);
    const lowerChromeGeo = new THREE.BoxGeometry(1.56, 0.035, 0.05);
    geometries.push(grilleFrameGeo, grilleInnerGeo, louvreGeo, centerBarGeo, lowerChromeGeo);

    const gFrame = new THREE.Mesh(grilleFrameGeo, chromeMat);
    gFrame.position.set(0, 0.56, fZ - 0.01);
    const gInner = new THREE.Mesh(grilleInnerGeo, glossBlackMat);
    gInner.position.set(0, 0.56, fZ - 0.005);
    const cBar = new THREE.Mesh(centerBarGeo, chromeMat);
    cBar.position.set(0, 0.56, fZ);
    const lowChrome = new THREE.Mesh(lowerChromeGeo, chromeMat);
    lowChrome.position.set(0, 0.28, fZ - 0.02);
    bodyGroup.add(gFrame, gInner, cBar, lowChrome);

    for (const ly of [-0.085, 0, 0.085]) {
      const bar = new THREE.Mesh(louvreGeo, chromeMat);
      bar.position.set(0, 0.56 + ly, fZ);
      bodyGroup.add(bar);
    }

    // 2. UPRIGHT 3D STANDING CHROME MERCEDES-BENZ 3-POINTED STAR HOOD ORNAMENT (KAPUT YILDIZI)!
    const starPedestalGeo = new THREE.CylinderGeometry(0.026, 0.034, 0.025, 12);
    const starRingGeo = new THREE.TorusGeometry(0.052, 0.006, 8, 24);
    const starRayGeo = new THREE.ConeGeometry(0.009, 0.05, 6);
    geometries.push(starPedestalGeo, starRingGeo, starRayGeo);

    const hoodOrnament = new THREE.Group();
    hoodOrnament.position.set(0, 0.855, fZ - 0.14);
    const ped = new THREE.Mesh(starPedestalGeo, chromeMat);
    const sRing = new THREE.Mesh(starRingGeo, chromeMat);
    sRing.position.y = 0.064;
    hoodOrnament.add(ped, sRing);
    for (let i = 0; i < 3; i++) {
      const a = (i * Math.PI * 2) / 3;
      const ray = new THREE.Mesh(starRayGeo, chromeMat);
      ray.position.set(Math.sin(a) * 0.022, 0.064 + Math.cos(a) * 0.022, 0);
      ray.rotation.z = -a;
      hoodOrnament.add(ray);
    }
    bodyGroup.add(hoodOrnament);

    // Front Flat Laurel Badge & Rear Trunk Mercedes 3-Pointed Star Emblem
    const frontBadgeGeo = new THREE.CircleGeometry(0.032, 18);
    frontBadgeGeo.rotateX(-Math.PI / 2 + 0.2);
    const rearBadgeGeo = new THREE.CircleGeometry(0.062, 22);
    geometries.push(frontBadgeGeo, rearBadgeGeo);

    const fBadge = new THREE.Mesh(frontBadgeGeo, logoBadgeMat);
    fBadge.position.set(0, 0.835, fZ - 0.08);
    const rBadge = new THREE.Mesh(rearBadgeGeo, logoBadgeMat);
    rBadge.position.set(0, 0.84, rZ - 0.012);
    rBadge.rotation.y = Math.PI;
    bodyGroup.add(fBadge, rBadge);

    // Digital Light LED Headlights + Eyebrow DRLs + Chrome Side Rocker Moldings
    const hlGeo = new THREE.BoxGeometry(0.32, 0.12, 0.08);
    const drlBarGeo = new THREE.BoxGeometry(0.33, 0.026, 0.085);
    const rockerChromeGeo = new THREE.BoxGeometry(0.025, 0.03, 1.92);
    const rearTailGeo = new THREE.BoxGeometry(0.48, 0.13, 0.06);
    const rearChromeStripGeo = new THREE.BoxGeometry(1.48, 0.028, 0.055);
    const exhaustTrimGeo = new THREE.BoxGeometry(0.28, 0.08, 0.12);
    geometries.push(hlGeo, drlBarGeo, rockerChromeGeo, rearTailGeo, rearChromeStripGeo, exhaustTrimGeo);

    for (const s of [-1, 1]) {
      const hl = new THREE.Mesh(hlGeo, headlightMat);
      hl.position.set(s * 0.68, 0.62, fZ - 0.04);
      hl.rotation.y = -s * 0.22;
      const drl = new THREE.Mesh(drlBarGeo, drlMat);
      drl.position.set(s * 0.68, 0.685, fZ - 0.038);
      drl.rotation.y = -s * 0.22;
      const rocker = new THREE.Mesh(rockerChromeGeo, chromeMat);
      rocker.position.set(s * 0.915, 0.31, 0);

      const tail = new THREE.Mesh(rearTailGeo, brakeLightMat);
      tail.position.set(s * 0.59, 0.76, rZ - 0.005);
      tail.rotation.z = -s * 0.06;

      const exTrim = new THREE.Mesh(exhaustTrimGeo, chromeMat);
      exTrim.position.set(s * 0.58, 0.27, rZ - 0.01);
      const flame = new THREE.Mesh(flameGeo, flameMat);
      flame.position.set(s * 0.58, 0.27, rZ - 0.1);
      flame.visible = false;
      nitroFlames.push(flame);

      bodyGroup.add(hl, drl, rocker, tail, exTrim, flame);
    }

    const trunkChrome = new THREE.Mesh(rearChromeStripGeo, chromeMat);
    trunkChrome.position.set(0, 0.825, rZ - 0.006);
    bodyGroup.add(trunkChrome);

    addPlate(0, 0.34, fZ + 0.015, 0);
    addPlate(0, 0.62, rZ - 0.015, Math.PI);
  } else if (arch === 'bmw_m_sedan') {
    const fZ = halfLen + 0.025;
    const rZ = -halfLen - 0.025;

    const mBadgeTex = createBmwMStripesTexture(maxAnisotropy);
    textures.push(mBadgeTex);
    const mBadgeMat = new THREE.MeshStandardMaterial({
      color: 0xffffff,
      map: mBadgeTex,
      transparent: true,
      alphaTest: 0.15,
      roughness: 0.25,
    });
    materials.push(mBadgeMat);

    // 1. Iconic Frameless Vertical BMW M Twin-Kidney Grille + Horizontal Double M Slats!
    const kidneyGeo = new THREE.BoxGeometry(0.32, 0.44, 0.06);
    const kidneyRimGeo = new THREE.BoxGeometry(0.35, 0.47, 0.045);
    const slatGeo = new THREE.BoxGeometry(0.29, 0.02, 0.072);
    const intakeGeo = new THREE.BoxGeometry(0.42, 0.18, 0.06);
    geometries.push(kidneyGeo, kidneyRimGeo, slatGeo, intakeGeo);

    for (const s of [-1, 1]) {
      const kRim = new THREE.Mesh(kidneyRimGeo, glossBlackMat);
      kRim.position.set(s * 0.2, 0.5, fZ - 0.008);
      const kidney = new THREE.Mesh(kidneyGeo, matteBlackMat);
      kidney.position.set(s * 0.2, 0.5, fZ);
      bodyGroup.add(kRim, kidney);

      for (let row = -3; row <= 3; row++) {
        const sl = new THREE.Mesh(slatGeo, glossBlackMat);
        sl.position.set(s * 0.2, 0.5 + row * 0.055, fZ + 0.004);
        bodyGroup.add(sl);
      }

      const intake = new THREE.Mesh(intakeGeo, glossBlackMat);
      intake.position.set(s * 0.66, 0.33, fZ - 0.035);
      intake.rotation.y = -s * 0.2;
      bodyGroup.add(intake);
    }

    // 2. Crisp Blue/White BMW Roundel Logos on Front Hood Nose & Rear Trunk + ///M Badges!
    const roundelGeo = new THREE.CircleGeometry(0.056, 24);
    const mBadgeGeo = new THREE.PlaneGeometry(0.11, 0.055);
    geometries.push(roundelGeo, mBadgeGeo);

    const frontRoundel = new THREE.Mesh(roundelGeo, logoBadgeMat);
    frontRoundel.position.set(0, 0.785, fZ - 0.055);
    frontRoundel.rotation.x = -Math.PI * 0.34;

    const rearRoundel = new THREE.Mesh(roundelGeo, logoBadgeMat);
    rearRoundel.position.set(0, 0.85, rZ - 0.012);
    rearRoundel.rotation.y = Math.PI;

    const frontMBadge = new THREE.Mesh(mBadgeGeo, mBadgeMat);
    frontMBadge.position.set(-0.22, 0.61, fZ + 0.042);
    const rearMBadge = new THREE.Mesh(mBadgeGeo, mBadgeMat);
    rearMBadge.position.set(-0.48, 0.83, rZ - 0.015);
    rearMBadge.rotation.y = Math.PI;

    bodyGroup.add(frontRoundel, rearRoundel, frontMBadge, rearMBadge);

    // 3. Aggressive Twin-L Laser Angel-Eye Headlights, M Side Skirts, Carbon Lip Spoiler & Quad M Exhausts!
    const hlBackGeo = new THREE.BoxGeometry(0.36, 0.11, 0.08);
    const angelHGeo = new THREE.BoxGeometry(0.14, 0.022, 0.09);
    const angelVGeo = new THREE.BoxGeometry(0.022, 0.075, 0.09);
    const skirtGeo = new THREE.BoxGeometry(0.05, 0.045, 1.88);
    const hoodVentGeo = new THREE.BoxGeometry(0.09, 0.015, 0.34);
    const spoilerGeo = new THREE.BoxGeometry(1.48, 0.045, 0.14);
    const diffuserGeo = new THREE.BoxGeometry(1.52, 0.18, 0.08);
    const tailMainGeo = new THREE.BoxGeometry(0.5, 0.085, 0.065);
    const tailHookGeo = new THREE.BoxGeometry(0.12, 0.13, 0.065);
    const quadPipeGeo = new THREE.CylinderGeometry(0.048, 0.052, 0.22, 12);
    quadPipeGeo.rotateX(Math.PI / 2);

    geometries.push(
      hlBackGeo,
      angelHGeo,
      angelVGeo,
      skirtGeo,
      hoodVentGeo,
      spoilerGeo,
      diffuserGeo,
      tailMainGeo,
      tailHookGeo,
      quadPipeGeo
    );

    for (const s of [-1, 1]) {
      const hlBox = new THREE.Mesh(hlBackGeo, glossBlackMat);
      hlBox.position.set(s * 0.64, 0.61, fZ - 0.035);
      hlBox.rotation.y = -s * 0.2;
      bodyGroup.add(hlBox);

      // Twin iconic BMW L-shaped DRL hooks per headlight!
      for (const hookOff of [0.56, 0.72]) {
        const ah = new THREE.Mesh(angelHGeo, drlMat);
        ah.position.set(s * hookOff, 0.575, fZ - 0.03 - (hookOff - 0.56) * 0.14);
        const av = new THREE.Mesh(angelVGeo, drlMat);
        av.position.set(s * (hookOff + 0.055), 0.61, fZ - 0.032 - (hookOff - 0.56) * 0.14);
        bodyGroup.add(ah, av);
      }

      const skirt = new THREE.Mesh(skirtGeo, glossBlackMat);
      skirt.position.set(s * 0.92, 0.23, 0);
      const vent = new THREE.Mesh(hoodVentGeo, glossBlackMat);
      vent.position.set(s * 0.25, 0.91, 1.48);

      // Sculpted L-shaped 3D ruby taillights
      const tMain = new THREE.Mesh(tailMainGeo, brakeLightMat);
      tMain.position.set(s * 0.57, 0.74, rZ - 0.008);
      const tHook = new THREE.Mesh(tailHookGeo, brakeLightMat);
      tHook.position.set(s * 0.78, 0.77, rZ - 0.008);

      bodyGroup.add(skirt, vent, tMain, tHook);
    }

    // Carbon Gurney trunk spoiler & gloss-black rear M diffuser
    const spoiler = new THREE.Mesh(spoilerGeo, activeRoofMat);
    spoiler.position.set(0, 0.975, rZ + 0.07);
    spoiler.rotation.x = -0.18;
    const diffuser = new THREE.Mesh(diffuserGeo, glossBlackMat);
    diffuser.position.set(0, 0.28, rZ - 0.005);
    bodyGroup.add(spoiler, diffuser);

    // Signature Quad M Exhaust Pipes (4 chrome pipes + 4 nitro flames!)
    for (const px of [-0.52, -0.39, 0.39, 0.52]) {
      const pipe = new THREE.Mesh(quadPipeGeo, chromeMat);
      pipe.position.set(px, 0.24, rZ - 0.06);
      const flame = new THREE.Mesh(flameGeo, flameMat);
      flame.position.set(px, 0.24, rZ - 0.15);
      flame.visible = false;
      nitroFlames.push(flame);
      bodyGroup.add(pipe, flame);
    }

    addPlate(0, 0.44, fZ + 0.04, 0);
    addPlate(0, 0.64, rZ - 0.015, Math.PI);
  } else {
    // 3. TESLA MODEL Y PERFORMANCE (Aero Grille-less Nose, Tesla "T" Logos, Carbon Spoiler, Überturbines)
    const fZ = halfLen + 0.022;
    const rZ = -halfLen - 0.022;

    // Clean lower aero cooling slot + side fog-lamp air curtains
    const aeroSlotGeo = new THREE.BoxGeometry(1.18, 0.09, 0.06);
    const fogSlotGeo = new THREE.BoxGeometry(0.26, 0.045, 0.06);
    const hlGeo = new THREE.BoxGeometry(0.34, 0.12, 0.11);
    const drlBrowGeo = new THREE.BoxGeometry(0.35, 0.025, 0.115);
    const sillCladGeo = new THREE.BoxGeometry(0.035, 0.065, 1.9);
    const spoilerGeo = new THREE.BoxGeometry(1.38, 0.038, 0.12);
    const diffuserGeo = new THREE.BoxGeometry(1.56, 0.22, 0.08);
    const tailCGeo = new THREE.BoxGeometry(0.46, 0.13, 0.065);
    const logoPlaneGeo = new THREE.PlaneGeometry(0.115, 0.115);

    geometries.push(
      aeroSlotGeo,
      fogSlotGeo,
      hlGeo,
      drlBrowGeo,
      sillCladGeo,
      spoilerGeo,
      diffuserGeo,
      tailCGeo,
      logoPlaneGeo
    );

    const aeroSlot = new THREE.Mesh(aeroSlotGeo, matteBlackMat);
    aeroSlot.position.set(0, 0.27, fZ - 0.03);
    const diffuser = new THREE.Mesh(diffuserGeo, matteBlackMat);
    diffuser.position.set(0, 0.3, rZ - 0.005);
    const perfSpoiler = new THREE.Mesh(spoilerGeo, glossBlackMat);
    perfSpoiler.position.set(0, 1.115, rZ + 0.05);
    perfSpoiler.rotation.x = -0.16;
    bodyGroup.add(aeroSlot, diffuser, perfSpoiler);

    // Crisp Chrome Tesla "T" Emblem on Front Frunk Nose & Rear Hatch!
    const frontTeslaLogo = new THREE.Mesh(logoPlaneGeo, logoBadgeMat);
    frontTeslaLogo.position.set(0, 0.815, fZ - 0.075);
    frontTeslaLogo.rotation.x = -Math.PI * 0.36;

    const rearTeslaLogo = new THREE.Mesh(logoPlaneGeo, logoBadgeMat);
    rearTeslaLogo.position.set(0, 0.94, rZ - 0.015);
    rearTeslaLogo.rotation.y = Math.PI;
    bodyGroup.add(frontTeslaLogo, rearTeslaLogo);

    for (const s of [-1, 1]) {
      const hl = new THREE.Mesh(hlGeo, headlightMat);
      hl.position.set(s * 0.68, 0.69, fZ - 0.07);
      hl.rotation.y = -s * 0.28;
      const drl = new THREE.Mesh(drlBrowGeo, drlMat);
      drl.position.set(s * 0.68, 0.755, fZ - 0.068);
      drl.rotation.y = -s * 0.28;

      const fog = new THREE.Mesh(fogSlotGeo, drlMat);
      fog.position.set(s * 0.68, 0.39, fZ - 0.04);
      fog.rotation.y = -s * 0.22;

      const clad = new THREE.Mesh(sillCladGeo, matteBlackMat);
      clad.position.set(s * 0.92, 0.25, 0);

      const tail = new THREE.Mesh(tailCGeo, brakeLightMat);
      tail.position.set(s * 0.59, 0.9, rZ - 0.008);

      // Electric plasma nitro thrusters tucked under rear aero diffuser
      const flame = new THREE.Mesh(flameGeo, flameMat);
      flame.position.set(s * 0.48, 0.26, rZ - 0.08);
      flame.visible = false;
      nitroFlames.push(flame);

      bodyGroup.add(hl, drl, fog, clad, tail, flame);
    }

    addPlate(0, 0.4, fZ + 0.012, 0);
    addPlate(0, 0.72, rZ - 0.016, Math.PI);
  }

  // Soft Headlight Cones (for Chase Cam night ambience)
  const coneGeo = new THREE.ConeGeometry(2.4, 24, 20, 1, true);
  coneGeo.rotateX(-Math.PI / 2);
  coneGeo.translate(0, 0, 12);
  geometries.push(coneGeo);

  const headlightConeLeft = new THREE.Mesh(coneGeo, coneMat);
  const headlightConeRight = new THREE.Mesh(coneGeo, coneMat);
  headlightConeLeft.position.set(-0.66, 0.64, halfLen + 0.05);
  headlightConeRight.position.set(0.66, 0.64, halfLen + 0.05);
  headlightConeLeft.rotation.x = 0.035;
  headlightConeRight.rotation.x = 0.035;
  headlightConeLeft.visible = false;
  headlightConeRight.visible = false;
  bodyGroup.add(headlightConeLeft, headlightConeRight);

  // ==========================================================================
  // 4. BRANDED ALLOY WHEELS, STEER PIVOTS & STATIONARY CALIPERS
  // ==========================================================================
  const frontSteerPivots: THREE.Group[] = [];
  const frontWheels: THREE.Object3D[] = [];
  const rearWheels: THREE.Object3D[] = [];

  const wheelStyle =
    arch === 'mercedes_s_class'
      ? 'mercedes_multispoke'
      : arch === 'bmw_m_sedan'
        ? 'bmw_yspoke'
        : 'tesla_uberturbine';

  const halfTrack = spec.physics.trackWidth * 0.5;
  const zFront = spec.physics.wheelBase * 0.5;
  const zRear = -spec.physics.wheelBase * 0.5;
  const wR = spec.physics.wheelRadius;

  for (const sideSign of [1, -1] as const) {
    const fBuilt = buildBrandedAlloyWheel(
      sideSign,
      wR,
      wheelStyle,
      tireMat,
      gunmetalRimMat,
      glossBlackMat,
      discMat,
      caliperMat,
      capLogoMat,
      geometries
    );
    const pivot = new THREE.Group();
    pivot.position.set(sideSign * halfTrack, wR, zFront);
    pivot.add(fBuilt.spinGroup, fBuilt.caliperMesh);
    root.add(pivot);
    frontSteerPivots.push(pivot);
    frontWheels.push(fBuilt.spinGroup);

    const rBuilt = buildBrandedAlloyWheel(
      sideSign,
      wR,
      wheelStyle,
      tireMat,
      gunmetalRimMat,
      glossBlackMat,
      discMat,
      caliperMat,
      capLogoMat,
      geometries
    );
    const rHub = new THREE.Group();
    rHub.position.set(sideSign * halfTrack, wR, zRear);
    rHub.add(rBuilt.spinGroup, rBuilt.caliperMesh);
    root.add(rHub);
    rearWheels.push(rBuilt.spinGroup);
  }

  let headlightsBaseOn = false;
  let highBeamFlashActive = false;
  const syncHeadlightIntensity = () => {
    if (highBeamFlashActive) {
      headlightMat.emissiveIntensity = 4.6;
      drlMat.emissiveIntensity = 3.6;
    } else {
      headlightMat.emissiveIntensity = headlightsBaseOn ? 2.6 : 1.1;
      drlMat.emissiveIntensity = headlightsBaseOn ? 2.4 : 2.1;
    }
  };

  return {
    root,
    bodyGroup,
    frontSteerPivots,
    frontWheels,
    rearWheels,
    wheels: [...frontWheels, ...rearWheels],
    brakeLightMat,
    headlightConeLeft,
    headlightConeRight,
    nitroFlames,
    setPaintColor: (hex: string) => {
      paintMat.color.set(hex);
    },
    setBrakeLight: (active: boolean) => {
      brakeLightMat.emissiveIntensity = active ? 3.2 : 1.15;
    },
    setHeadlights: (on: boolean) => {
      headlightsBaseOn = on;
      headlightConeLeft.visible = on;
      headlightConeRight.visible = on;
      syncHeadlightIntensity();
    },
    setHighBeamFlash: (active: boolean) => {
      highBeamFlashActive = active;
      syncHeadlightIntensity();
    },
    setNitroFlames: (intensity: number, elapsed: number) => {
      const active = intensity > 0.05;
      flameMat.opacity = active ? 0.75 + Math.sin(elapsed * 55) * 0.2 : 0;
      for (const f of nitroFlames) {
        f.visible = active;
        if (active) {
          const s = 0.82 + Math.sin(elapsed * 48) * 0.28;
          f.scale.set(1, 1, s * intensity);
        }
      }
    },
    updateBeacon: () => {},
    dispose: () => {
      for (const g of geometries) g.dispose();
      for (const m of materials) m.dispose();
      for (const t of textures) t.dispose();
    },
  };
}
