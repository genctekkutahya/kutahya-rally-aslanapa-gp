import * as THREE from 'three';
import { WeatherMode } from '../config/constants';
import { ASLANAPA_TRACK, TrackDefinition } from '../config/kutahyaGeoData';
import { RoadSpline } from '../physics/RoadSpline';

export interface CheckpointGate {
  index: number;
  t: number;
  position: THREE.Vector3;
  mesh: THREE.Group;
  ringMat: THREE.MeshStandardMaterial;
}

export interface BuiltRoadNetwork {
  group: THREE.Group;
  checkpoints: CheckpointGate[];
  startGantryLights: THREE.MeshStandardMaterial[];
  radarTrapT: number;
  setNightMode: (isNight: boolean) => void;
  setWeatherMode: (weather: WeatherMode) => void;
  triggerRadarFlash: () => void;
  updateRadarFlash: (dt: number) => void;
  setCheckpointsVisible: (visible: boolean) => void;
  highlightCheckpoint: (activeIndex: number) => void;
  dispose: () => void;
}

function createSeededRandom(seedInit: number): () => number {
  let seed = seedInit >>> 0;
  return () => {
    seed = (seed * 1664525 + 1013904223) >>> 0;
    return seed / 4294967296;
  };
}

/**
 * Generates high-resolution 1024x1024 multi-map PBR Turkish highway asphalt textures:
 * - Albedo: weathered charcoal basalt aggregate, tire-wear tracks, subtle tar cracks & weathered KGM lines
 * - Bump: coarse mineral stone grain + hairline tarmac fractures
 * - Roughness: smoother polished wheel paths (~0.48) vs rough aggregate center/edges (~0.88) for realistic sun glint
 */
function createAsphaltTextures(maxAnisotropy: number): {
  albedo: THREE.CanvasTexture;
  bump: THREE.CanvasTexture;
  roughness: THREE.CanvasTexture;
} {
  const w = 1024;
  const h = 1024;
  const rand = createSeededRandom(430240);

  const albedoCanvas = document.createElement('canvas');
  albedoCanvas.width = w;
  albedoCanvas.height = h;
  const ctx = albedoCanvas.getContext('2d')!;

  const bumpCanvas = document.createElement('canvas');
  bumpCanvas.width = w;
  bumpCanvas.height = h;
  const bCtx = bumpCanvas.getContext('2d')!;

  const roughCanvas = document.createElement('canvas');
  roughCanvas.width = w;
  roughCanvas.height = h;
  const rCtx = roughCanvas.getContext('2d')!;

  // Base weathered Anatolian charcoal-grey asphalt
  ctx.fillStyle = '#32373f';
  ctx.fillRect(0, 0, w, h);

  bCtx.fillStyle = '#808080';
  bCtx.fillRect(0, 0, w, h);

  // Base high roughness (~0.88 -> rgb 224)
  rCtx.fillStyle = 'rgb(224,224,224)';
  rCtx.fillRect(0, 0, w, h);

  // Subtle dusty shoulder encroachment near outer edges
  const edgeDustL = ctx.createLinearGradient(0, 0, w * 0.08, 0);
  edgeDustL.addColorStop(0, 'rgba(132, 118, 96, 0.32)');
  edgeDustL.addColorStop(1, 'rgba(132, 118, 96, 0)');
  ctx.fillStyle = edgeDustL;
  ctx.fillRect(0, 0, w * 0.08, h);

  const edgeDustR = ctx.createLinearGradient(w, 0, w * 0.92, 0);
  edgeDustR.addColorStop(0, 'rgba(132, 118, 96, 0.32)');
  edgeDustR.addColorStop(1, 'rgba(132, 118, 96, 0)');
  ctx.fillStyle = edgeDustR;
  ctx.fillRect(w * 0.92, 0, w * 0.08, h);

  // Dual-lane longitudinal tire-wear tracks (darker in albedo, noticeably smoother in roughness!)
  const tracks = [w * 0.21, w * 0.36, w * 0.64, w * 0.79];
  for (const tx of tracks) {
    const aGrad = ctx.createLinearGradient(tx - 58, 0, tx + 58, 0);
    aGrad.addColorStop(0, 'rgba(18, 20, 25, 0)');
    aGrad.addColorStop(0.5, 'rgba(18, 20, 25, 0.34)');
    aGrad.addColorStop(1, 'rgba(18, 20, 25, 0)');
    ctx.fillStyle = aGrad;
    ctx.fillRect(tx - 58, 0, 116, h);

    // Lower roughness (~0.50 -> darker values in roughness map) for subtle sunlit asphalt sheen
    const rGrad = rCtx.createLinearGradient(tx - 56, 0, tx + 56, 0);
    rGrad.addColorStop(0, 'rgba(122, 122, 122, 0)');
    rGrad.addColorStop(0.5, 'rgba(122, 122, 122, 0.72)');
    rGrad.addColorStop(1, 'rgba(122, 122, 122, 0)');
    rCtx.fillStyle = rGrad;
    rCtx.fillRect(tx - 56, 0, 112, h);
  }

  // Coarse & fine basalt/limestone mineral aggregate grain via fast ImageData pixel buffer
  const imgA = ctx.getImageData(0, 0, w, h);
  const imgB = bCtx.getImageData(0, 0, w, h);
  const imgR = rCtx.getImageData(0, 0, w, h);
  const dA = imgA.data;
  const dB = imgB.data;
  const dR = imgR.data;

  for (let p = 0; p < dA.length; p += 4) {
    const n = (rand() - 0.5) * 34;
    const warm = rand() < 0.16 ? 5 : 0;
    dA[p] = Math.max(14, Math.min(130, dA[p] + n + warm));
    dA[p + 1] = Math.max(15, Math.min(132, dA[p + 1] + n + warm * 0.5));
    dA[p + 2] = Math.max(17, Math.min(136, dA[p + 2] + n));

    const bv = Math.max(24, Math.min(235, 128 + (rand() - 0.5) * 116));
    dB[p] = bv;
    dB[p + 1] = bv;
    dB[p + 2] = bv;

    const rv = Math.max(92, Math.min(248, dR[p] + (rand() - 0.5) * 34));
    dR[p] = rv;
    dR[p + 1] = rv;
    dR[p + 2] = rv;
  }
  ctx.putImageData(imgA, 0, 0);
  bCtx.putImageData(imgB, 0, 0);
  rCtx.putImageData(imgR, 0, 0);

  // Subtle longitudinal center bitumen paving joint
  ctx.strokeStyle = 'rgba(16, 18, 22, 0.44)';
  ctx.lineWidth = 3;
  ctx.beginPath();
  ctx.moveTo(w * 0.5, 0);
  ctx.lineTo(w * 0.5, h);
  ctx.stroke();

  rCtx.strokeStyle = 'rgba(95, 95, 95, 0.65)';
  rCtx.lineWidth = 5;
  rCtx.beginPath();
  rCtx.moveTo(w * 0.5, 0);
  rCtx.lineTo(w * 0.5, h);
  rCtx.stroke();

  // Organic hairline tarmac cracks & sealed bitumen tar-snakes
  for (let c = 0; c < 14; c++) {
    let cx = w * (0.08 + rand() * 0.84);
    let cy = rand() * h;
    const segs = 7 + Math.floor(rand() * 10);

    ctx.strokeStyle = 'rgba(15, 17, 21, 0.52)';
    ctx.lineWidth = 1.4 + rand() * 1.4;
    bCtx.strokeStyle = 'rgba(32, 32, 32, 0.75)';
    bCtx.lineWidth = 2.2;
    rCtx.strokeStyle = 'rgba(84, 84, 84, 0.65)';
    rCtx.lineWidth = 3.2;

    ctx.beginPath();
    bCtx.beginPath();
    rCtx.beginPath();
    ctx.moveTo(cx, cy);
    bCtx.moveTo(cx, cy);
    rCtx.moveTo(cx, cy);

    for (let s = 0; s < segs; s++) {
      cx += (rand() - 0.5) * 34;
      cy += (rand() - 0.25) * 44;
      ctx.lineTo(cx, cy);
      bCtx.lineTo(cx, cy);
      rCtx.lineTo(cx, cy);
    }
    ctx.stroke();
    bCtx.stroke();
    rCtx.stroke();
  }

  // Slightly weathered Turkish KGM road markings (solid white edge lines + dashed center line)
  const paintLineWithWeathering = (x: number, y: number, lw: number, lh: number) => {
    ctx.fillStyle = '#e5ebf1';
    ctx.fillRect(x, y, lw, lh);
    rCtx.fillStyle = 'rgb(206,206,206)';
    rCtx.fillRect(x, y, lw, lh);

    ctx.fillStyle = 'rgba(46, 51, 59, 0.42)';
    const specks = Math.min(260, Math.floor((lw * lh) / 280));
    for (let k = 0; k < specks; k++) {
      const sx = x + rand() * lw;
      const sy = y + rand() * lh;
      ctx.fillRect(sx, sy, 2 + rand() * 2, 2 + rand() * 3);
    }
  };

  paintLineWithWeathering(w * 0.044, 0, 18, h);
  paintLineWithWeathering(w * 0.956 - 18, 0, 18, h);

  const dashH = 292;
  const gapH = 220;
  for (let y = 32; y < h; y += dashH + gapH) {
    paintLineWithWeathering(w * 0.5 - 9, y, 18, Math.min(dashH, h - y));
  }

  const albedo = new THREE.CanvasTexture(albedoCanvas);
  albedo.colorSpace = THREE.SRGBColorSpace;
  albedo.wrapS = THREE.RepeatWrapping;
  albedo.wrapT = THREE.RepeatWrapping;
  albedo.anisotropy = maxAnisotropy;

  const bump = new THREE.CanvasTexture(bumpCanvas);
  bump.wrapS = THREE.RepeatWrapping;
  bump.wrapT = THREE.RepeatWrapping;
  bump.anisotropy = maxAnisotropy;

  const roughness = new THREE.CanvasTexture(roughCanvas);
  roughness.wrapS = THREE.RepeatWrapping;
  roughness.wrapT = THREE.RepeatWrapping;
  roughness.anisotropy = maxAnisotropy;

  return { albedo, bump, roughness };
}

/**
 * Generates a feathered Anatolian gravel/earth road shoulder (banket) texture.
 * U = 0 sits tightly at the asphalt edge (compacted crushed stone/gravel)
 * and feathers smoothly to transparent by U = 1 so the road blends organically into satellite terrain.
 */
function createFeatheredShoulderTextures(maxAnisotropy: number): {
  albedo: THREE.CanvasTexture;
  bump: THREE.CanvasTexture;
} {
  const w = 512;
  const h = 512;
  const rand = createSeededRandom(43912);

  const canvas = document.createElement('canvas');
  canvas.width = w;
  canvas.height = h;
  const ctx = canvas.getContext('2d')!;

  const bCanvas = document.createElement('canvas');
  bCanvas.width = w;
  bCanvas.height = h;
  const bCtx = bCanvas.getContext('2d')!;

  const baseGrad = ctx.createLinearGradient(0, 0, w, 0);
  baseGrad.addColorStop(0.0, '#625c53');
  baseGrad.addColorStop(0.24, '#837661');
  baseGrad.addColorStop(0.58, '#8d7d60');
  baseGrad.addColorStop(1.0, '#857759');
  ctx.fillStyle = baseGrad;
  ctx.fillRect(0, 0, w, h);

  bCtx.fillStyle = '#808080';
  bCtx.fillRect(0, 0, w, h);

  // Fast ImageData pixel buffer for crushed gravel & Anatolian soil grain
  const imgA = ctx.getImageData(0, 0, w, h);
  const imgB = bCtx.getImageData(0, 0, w, h);
  const dA = imgA.data;
  const dB = imgB.data;
  for (let p = 0; p < dA.length; p += 4) {
    const n = (rand() - 0.5) * 46;
    dA[p] = Math.max(30, Math.min(220, dA[p] + n));
    dA[p + 1] = Math.max(28, Math.min(210, dA[p + 1] + n * 0.92));
    dA[p + 2] = Math.max(22, Math.min(185, dA[p + 2] + n * 0.8));

    const bv = Math.max(30, Math.min(235, 128 + (rand() - 0.5) * 140));
    dB[p] = bv;
    dB[p + 1] = bv;
    dB[p + 2] = bv;
  }
  ctx.putImageData(imgA, 0, 0);
  bCtx.putImageData(imgB, 0, 0);

  // Softly feather alpha along outer edge (u = 0.45 -> 1.0) using destination-in mask
  ctx.globalCompositeOperation = 'destination-in';
  const alphaGrad = ctx.createLinearGradient(0, 0, w, 0);
  alphaGrad.addColorStop(0.0, 'rgba(255,255,255,1.0)');
  alphaGrad.addColorStop(0.42, 'rgba(255,255,255,0.96)');
  alphaGrad.addColorStop(0.74, 'rgba(255,255,255,0.52)');
  alphaGrad.addColorStop(0.92, 'rgba(255,255,255,0.12)');
  alphaGrad.addColorStop(1.0, 'rgba(255,255,255,0.0)');
  ctx.fillStyle = alphaGrad;
  ctx.fillRect(0, 0, w, h);
  ctx.globalCompositeOperation = 'source-over';

  const albedo = new THREE.CanvasTexture(canvas);
  albedo.colorSpace = THREE.SRGBColorSpace;
  albedo.wrapS = THREE.ClampToEdgeWrapping;
  albedo.wrapT = THREE.RepeatWrapping;
  albedo.anisotropy = maxAnisotropy;

  const bump = new THREE.CanvasTexture(bCanvas);
  bump.wrapS = THREE.ClampToEdgeWrapping;
  bump.wrapT = THREE.RepeatWrapping;
  bump.anisotropy = maxAnisotropy;

  return { albedo, bump };
}

/**
 * Generates weathered concrete town sidewalk & kerbstone texture for Aslanapa Center.
 */
function createTownCurbTexture(maxAnisotropy: number): THREE.CanvasTexture {
  const c = document.createElement('canvas');
  c.width = 256;
  c.height = 512;
  const ctx = c.getContext('2d')!;
  const rand = createSeededRandom(43777);

  ctx.fillStyle = '#aeb4bc';
  ctx.fillRect(0, 0, 256, 512);

  // Subtle concrete grain
  for (let i = 0; i < 4200; i++) {
    const v = 148 + Math.floor(rand() * 44);
    ctx.fillStyle = `rgb(${v},${v},${v - 3})`;
    ctx.fillRect(rand() * 256, rand() * 512, 2, 2);
  }

  // Kerbstone strip along road edge (u=0..0.22)
  ctx.fillStyle = '#c5cbd2';
  ctx.fillRect(0, 0, 52, 512);

  // Expansion joints & paver stone lines
  ctx.strokeStyle = 'rgba(55, 62, 72, 0.42)';
  ctx.lineWidth = 2;
  ctx.beginPath();
  ctx.moveTo(52, 0);
  ctx.lineTo(52, 512);
  ctx.stroke();

  for (let y = 0; y < 512; y += 64) {
    ctx.beginPath();
    ctx.moveTo(0, y);
    ctx.lineTo(256, y);
    ctx.stroke();
  }

  // Subtle kerb dirt shadow at base
  const kerbShade = ctx.createLinearGradient(0, 0, 18, 0);
  kerbShade.addColorStop(0, 'rgba(30, 34, 40, 0.35)');
  kerbShade.addColorStop(1, 'rgba(30, 34, 40, 0)');
  ctx.fillStyle = kerbShade;
  ctx.fillRect(0, 0, 18, 512);

  const tex = new THREE.CanvasTexture(c);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.wrapS = THREE.ClampToEdgeWrapping;
  tex.wrapT = THREE.RepeatWrapping;
  tex.anisotropy = maxAnisotropy;
  return tex;
}

function createRumbleCurbTexture(maxAnisotropy: number): THREE.CanvasTexture {
  const c = document.createElement('canvas');
  c.width = 128;
  c.height = 256;
  const ctx = c.getContext('2d')!;
  ctx.fillStyle = '#c82b2b';
  ctx.fillRect(0, 0, 128, 128);
  ctx.fillStyle = '#e5ebf1';
  ctx.fillRect(0, 128, 128, 128);
  ctx.fillStyle = 'rgba(20,24,30,0.16)';
  ctx.fillRect(0, 0, 16, 256);

  const tex = new THREE.CanvasTexture(c);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.wrapS = THREE.RepeatWrapping;
  tex.wrapT = THREE.RepeatWrapping;
  tex.anisotropy = maxAnisotropy;
  return tex;
}

function createStartBannerTexture(
  maxAnisotropy: number,
  title: string,
  subtitle: string
): THREE.CanvasTexture {
  const c = document.createElement('canvas');
  c.width = 1024;
  c.height = 192;
  const ctx = c.getContext('2d')!;

  ctx.fillStyle = '#0f172a';
  ctx.fillRect(0, 0, 1024, 192);

  const sq = 24;
  for (let row = 0; row < 8; row++) {
    for (let col = 0; col < 6; col++) {
      ctx.fillStyle = (row + col) % 2 === 0 ? '#f8fafc' : '#111827';
      ctx.fillRect(col * sq, row * sq, sq, sq);
      ctx.fillRect(1024 - (col + 1) * sq, row * sq, sq, sq);
    }
  }

  ctx.fillStyle = '#dc2626';
  ctx.fillRect(144, 0, 736, 14);
  ctx.fillRect(144, 178, 736, 14);

  ctx.fillStyle = '#ffffff';
  ctx.font = title.length > 29 ? 'bold 42px "Chakra Petch", sans-serif' : 'bold 54px "Chakra Petch", sans-serif';
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  ctx.fillText(title, 512, 80, 700);

  ctx.fillStyle = '#fbbf24';
  ctx.font = '600 24px "Plus Jakarta Sans", sans-serif';
  ctx.fillText(subtitle, 512, 138, 700);

  const tex = new THREE.CanvasTexture(c);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.anisotropy = maxAnisotropy;
  return tex;
}

function createCrosswalkTexture(maxAnisotropy: number): THREE.CanvasTexture {
  const c = document.createElement('canvas');
  c.width = 512;
  c.height = 128;
  const ctx = c.getContext('2d')!;
  const rand = createSeededRandom(43101);
  ctx.clearRect(0, 0, 512, 128);
  ctx.fillStyle = 'rgba(235, 240, 246, 0.88)';
  const stripes = 11;
  const step = 512 / stripes;
  for (let i = 0; i < stripes; i++) {
    ctx.fillRect(i * step + 6, 12, step - 16, 104);
  }
  // Subtle tire scuffing on crosswalk stripes
  ctx.globalCompositeOperation = 'destination-out';
  for (let k = 0; k < 280; k++) {
    ctx.fillStyle = `rgba(0,0,0,${0.12 + rand() * 0.25})`;
    ctx.fillRect(rand() * 512, rand() * 128, 3 + rand() * 5, 2 + rand() * 4);
  }
  ctx.globalCompositeOperation = 'source-over';

  const tex = new THREE.CanvasTexture(c);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.anisotropy = maxAnisotropy;
  return tex;
}

/**
 * Creates a ribbed galvanized steel W-beam guardrail cross-section geometry.
 */
function createWBeamGuardrailGeometry(length: number): THREE.BufferGeometry {
  const shape = new THREE.Shape();
  shape.moveTo(-0.04, -0.17);
  shape.lineTo(0.05, -0.15);
  shape.lineTo(0.05, -0.05);
  shape.lineTo(-0.02, 0.0);
  shape.lineTo(0.05, 0.05);
  shape.lineTo(0.05, 0.15);
  shape.lineTo(-0.04, 0.17);
  shape.lineTo(-0.07, 0.14);
  shape.lineTo(-0.07, -0.14);
  shape.closePath();

  const geo = new THREE.ExtrudeGeometry(shape, {
    depth: length,
    bevelEnabled: false,
    steps: 1,
  });
  geo.translate(0, 0, -length * 0.5);
  geo.computeVertexNormals();
  return geo;
}

/**
 * Builds the continuous 3D banked PBR asphalt road ribbon, feathered gravel shoulders (banket),
 * Aslanapa town curbs/sidewalks, apex rumble curbs, Turkish roadside delineator posts (yol kenar dikmeleri),
 * ribbed galvanized guardrails (otokorkuluk), Start/Finish gantry, and translucent racing checkpoints.
 */
export function buildRoadNetwork(
  spline: RoadSpline,
  maxAnisotropy: number,
  track: TrackDefinition = ASLANAPA_TRACK
): BuiltRoadNetwork {
  const group = new THREE.Group();
  group.name = 'KutahyaRoadNetwork';

  const isInSidewalkRange = (t: number): boolean =>
    track.townSidewalkRanges.some(([start, end]) => t >= start && t <= end);

  const geometries: THREE.BufferGeometry[] = [];
  const materials: THREE.Material[] = [];
  const textures: THREE.Texture[] = [];

  const {
    albedo: asphaltAlbedo,
    bump: asphaltBump,
    roughness: asphaltRoughness,
  } = createAsphaltTextures(maxAnisotropy);
  const { albedo: shoulderAlbedo, bump: shoulderBump } =
    createFeatheredShoulderTextures(maxAnisotropy);
  const townCurbTex = createTownCurbTexture(maxAnisotropy);
  const curbTex = createRumbleCurbTexture(maxAnisotropy);
  const bannerTex = createStartBannerTexture(maxAnisotropy, track.gantryTitle, track.gantrySubtitle);
  const crosswalkTex = createCrosswalkTexture(maxAnisotropy);
  textures.push(
    asphaltAlbedo,
    asphaltBump,
    asphaltRoughness,
    shoulderAlbedo,
    shoulderBump,
    townCurbTex,
    curbTex,
    bannerTex,
    crosswalkTex
  );

  const samples = spline.samples;
  const N = samples.length;

  // --- 1. Main PBR Asphalt Ribbon + Feathered Gravel Shoulders + Town Curbs + Apex Curbs ---
  const roadPos: number[] = [];
  const roadUvs: number[] = [];
  const roadIdx: number[] = [];

  const shoulderPos: number[] = [];
  const shoulderUvs: number[] = [];
  const shoulderIdx: number[] = [];

  const townSidewalkPos: number[] = [];
  const townSidewalkUvs: number[] = [];
  const townSidewalkIdx: number[] = [];
  let townVertOffset = 0;

  const curbPos: number[] = [];
  const curbUvs: number[] = [];
  const curbIdx: number[] = [];
  let curbVertOffset = 0;

  let accumDist = 0;

  for (let i = 0; i <= N; i++) {
    const s = samples[i % N];
    if (i > 0) {
      const prev = samples[(i - 1) % N];
      accumDist += prev.position.distanceTo(s.position);
    }

    const halfW = s.width * 0.5;
    const bankSin = Math.sin(s.bank);
    const bankCos = Math.cos(s.bank);

    const lx = s.position.x - s.right.x * halfW * bankCos;
    const ly = s.position.y - halfW * bankSin + 0.12;
    const lz = s.position.z - s.right.z * halfW * bankCos;

    const rx = s.position.x + s.right.x * halfW * bankCos;
    const ry = s.position.y + halfW * bankSin + 0.12;
    const rz = s.position.z + s.right.z * halfW * bankCos;

    roadPos.push(lx, ly, lz, rx, ry, rz);
    const vCoord = accumDist / 18;
    roadUvs.push(0, vCoord, 1, vCoord);

    // Feathered gravel/earth road shoulder (banket) sloping gently into satellite terrain
    const shoulderW = 5.4;
    const slx = lx - s.right.x * shoulderW;
    const slz = lz - s.right.z * shoulderW;
    const sly = ly - 0.62;

    const srx = rx + s.right.x * shoulderW;
    const srz = rz + s.right.z * shoulderW;
    const sry = ry - 0.62;

    // 4 vertices per ring: [outerLeft (u=1), innerLeft (u=0), innerRight (u=0), outerRight (u=1)]
    shoulderPos.push(
      slx,
      sly,
      slz,
      lx + s.right.x * 0.18,
      ly - 0.025,
      lz + s.right.z * 0.18,
      rx - s.right.x * 0.18,
      ry - 0.025,
      rz - s.right.z * 0.18,
      srx,
      sry,
      srz
    );
    const sv = accumDist / 10;
    shoulderUvs.push(1, sv, 0, sv, 0, sv, 1, sv);

    if (i < N) {
      const base = i * 2;
      roadIdx.push(base, base + 1, base + 2, base + 1, base + 3, base + 2);

      const sb = i * 4;
      // Left shoulder quad
      shoulderIdx.push(sb, sb + 1, sb + 4, sb + 1, sb + 5, sb + 4);
      // Right shoulder quad
      shoulderIdx.push(sb + 2, sb + 3, sb + 6, sb + 3, sb + 7, sb + 6);
    }

    // Raised concrete town sidewalks & kerbs through urban center stretches
    if (i < N && isInSidewalkRange(s.t)) {
      const sNext = samples[(i + 1) % N];
      const swW = 2.0;
      const segLen = s.position.distanceTo(sNext.position);
      const tv0 = accumDist / 6.0;
      const tv1 = (accumDist + segLen) / 6.0;
      const sides: (-1 | 1)[] = [-1, 1];

      for (const side of sides) {
        const hw0 = s.width * 0.5 + 0.04;
        const hw1 = sNext.width * 0.5 + 0.04;
        const ix0 = s.position.x + s.right.x * (hw0 * side);
        const iy0 = s.position.y + side * hw0 * Math.sin(s.bank) + 0.24;
        const iz0 = s.position.z + s.right.z * (hw0 * side);

        const ox0 = ix0 + s.right.x * (swW * side);
        const oz0 = iz0 + s.right.z * (swW * side);

        const ix1 = sNext.position.x + sNext.right.x * (hw1 * side);
        const iy1 = sNext.position.y + side * hw1 * Math.sin(sNext.bank) + 0.24;
        const iz1 = sNext.position.z + sNext.right.z * (hw1 * side);

        const ox1 = ix1 + sNext.right.x * (swW * side);
        const oz1 = iz1 + sNext.right.z * (swW * side);

        // Top surface of town sidewalk
        if (side === 1) {
          townSidewalkPos.push(
            ix0,
            iy0,
            iz0,
            ox0,
            iy0 - 0.03,
            oz0,
            ix1,
            iy1,
            iz1,
            ox1,
            iy1 - 0.03,
            oz1
          );
          townSidewalkUvs.push(0, tv0, 1, tv0, 0, tv1, 1, tv1);
        } else {
          townSidewalkPos.push(
            ox0,
            iy0 - 0.03,
            oz0,
            ix0,
            iy0,
            iz0,
            ox1,
            iy1 - 0.03,
            oz1,
            ix1,
            iy1,
            iz1
          );
          townSidewalkUvs.push(1, tv0, 0, tv0, 1, tv1, 0, tv1);
        }
        townSidewalkIdx.push(
          townVertOffset,
          townVertOffset + 1,
          townVertOffset + 2,
          townVertOffset + 1,
          townVertOffset + 3,
          townVertOffset + 2
        );
        townVertOffset += 4;

        // Vertical kerb lip facing asphalt
        if (side === 1) {
          townSidewalkPos.push(
            ix0,
            iy0 - 0.14,
            iz0,
            ix0,
            iy0,
            iz0,
            ix1,
            iy1 - 0.14,
            iz1,
            ix1,
            iy1,
            iz1
          );
        } else {
          townSidewalkPos.push(
            ix0,
            iy0,
            iz0,
            ix0,
            iy0 - 0.14,
            iz0,
            ix1,
            iy1,
            iz1,
            ix1,
            iy1 - 0.14,
            iz1
          );
        }
        townSidewalkUvs.push(0.02, tv0, 0.18, tv0, 0.02, tv1, 0.18, tv1);
        townSidewalkIdx.push(
          townVertOffset,
          townVertOffset + 1,
          townVertOffset + 2,
          townVertOffset + 1,
          townVertOffset + 3,
          townVertOffset + 2
        );
        townVertOffset += 4;
      }
    }

    // Add red/white apex rumble curbs along curves
    if (i < N && s.hasCurbs) {
      const sNext = samples[(i + 1) % N];
      const curbW = 0.95;
      const sides: (-1 | 1)[] = [-1, 1];
      for (const side of sides) {
        const hw0 = s.width * 0.5;
        const hw1 = sNext.width * 0.5;
        const bx0 = s.position.x + s.right.x * (hw0 * side);
        const by0 = s.position.y + side * hw0 * Math.sin(s.bank) + 0.145;
        const bz0 = s.position.z + s.right.z * (hw0 * side);

        const ox0 = bx0 + s.right.x * (curbW * side);
        const oz0 = bz0 + s.right.z * (curbW * side);

        const bx1 = sNext.position.x + sNext.right.x * (hw1 * side);
        const by1 = sNext.position.y + side * hw1 * Math.sin(sNext.bank) + 0.145;
        const bz1 = sNext.position.z + sNext.right.z * (hw1 * side);

        const ox1 = bx1 + sNext.right.x * (curbW * side);
        const oz1 = bz1 + sNext.right.z * (curbW * side);

        const segLen = s.position.distanceTo(sNext.position);
        const v0 = accumDist / 4.2;
        const v1 = (accumDist + segLen) / 4.2;

        if (side === 1) {
          curbPos.push(bx0, by0, bz0, ox0, by0 - 0.02, oz0, bx1, by1, bz1, ox1, by1 - 0.02, oz1);
        } else {
          curbPos.push(ox0, by0 - 0.02, oz0, bx0, by0, bz0, ox1, by1 - 0.02, oz1, bx1, by1, bz1);
        }
        curbUvs.push(0, v0, 1, v0, 0, v1, 1, v1);
        curbIdx.push(
          curbVertOffset,
          curbVertOffset + 1,
          curbVertOffset + 2,
          curbVertOffset + 1,
          curbVertOffset + 3,
          curbVertOffset + 2
        );
        curbVertOffset += 4;
      }
    }
  }

  const roadGeo = new THREE.BufferGeometry();
  roadGeo.setAttribute('position', new THREE.Float32BufferAttribute(roadPos, 3));
  roadGeo.setAttribute('uv', new THREE.Float32BufferAttribute(roadUvs, 2));
  roadGeo.setIndex(roadIdx);
  roadGeo.computeVertexNormals();
  geometries.push(roadGeo);

  const roadMat = new THREE.MeshStandardMaterial({
    color: 0xffffff,
    map: asphaltAlbedo,
    bumpMap: asphaltBump,
    bumpScale: 0.045,
    roughnessMap: asphaltRoughness,
    roughness: 1.0,
    metalness: 0.06,
  });
  materials.push(roadMat);

  const roadMesh = new THREE.Mesh(roadGeo, roadMat);
  roadMesh.receiveShadow = true;
  roadMesh.castShadow = false;
  group.add(roadMesh);

  // Feathered Gravel Shoulders (Banket)
  const shoulderGeo = new THREE.BufferGeometry();
  shoulderGeo.setAttribute('position', new THREE.Float32BufferAttribute(shoulderPos, 3));
  shoulderGeo.setAttribute('uv', new THREE.Float32BufferAttribute(shoulderUvs, 2));
  shoulderGeo.setIndex(shoulderIdx);
  shoulderGeo.computeVertexNormals();
  geometries.push(shoulderGeo);

  const shoulderMat = new THREE.MeshStandardMaterial({
    color: 0xffffff,
    map: shoulderAlbedo,
    bumpMap: shoulderBump,
    bumpScale: 0.06,
    roughness: 0.94,
    metalness: 0.0,
    transparent: true,
    depthWrite: false,
    polygonOffset: true,
    polygonOffsetFactor: -1,
    polygonOffsetUnits: -1,
  });
  materials.push(shoulderMat);

  const shoulderMesh = new THREE.Mesh(shoulderGeo, shoulderMat);
  shoulderMesh.receiveShadow = true;
  group.add(shoulderMesh);

  // Town Concrete Sidewalks & Kerbs
  let townSidewalkMat: THREE.MeshStandardMaterial | null = null;
  if (townSidewalkPos.length > 0) {
    const swGeo = new THREE.BufferGeometry();
    swGeo.setAttribute('position', new THREE.Float32BufferAttribute(townSidewalkPos, 3));
    swGeo.setAttribute('uv', new THREE.Float32BufferAttribute(townSidewalkUvs, 2));
    swGeo.setIndex(townSidewalkIdx);
    swGeo.computeVertexNormals();
    geometries.push(swGeo);

    const swMat = new THREE.MeshStandardMaterial({
      color: 0xffffff,
      map: townCurbTex,
      roughness: 0.88,
      metalness: 0.02,
    });
    townSidewalkMat = swMat;
    materials.push(swMat);

    const swMesh = new THREE.Mesh(swGeo, swMat);
    swMesh.receiveShadow = true;
    swMesh.castShadow = true;
    group.add(swMesh);
  }

  // Rumble Curbs
  if (curbPos.length > 0) {
    const curbGeo = new THREE.BufferGeometry();
    curbGeo.setAttribute('position', new THREE.Float32BufferAttribute(curbPos, 3));
    curbGeo.setAttribute('uv', new THREE.Float32BufferAttribute(curbUvs, 2));
    curbGeo.setIndex(curbIdx);
    curbGeo.computeVertexNormals();
    geometries.push(curbGeo);

    const curbMat = new THREE.MeshStandardMaterial({
      color: 0xffffff,
      map: curbTex,
      roughness: 0.74,
      metalness: 0.04,
    });
    materials.push(curbMat);

    const curbMesh = new THREE.Mesh(curbGeo, curbMat);
    curbMesh.receiveShadow = true;
    group.add(curbMesh);
  }

  // --- 2. Ribbed Galvanized Guardrails (Otokorkuluk) via InstancedMesh ---
  const railPostGeo = new THREE.BoxGeometry(0.11, 0.96, 0.14);
  const railBeamGeo = createWBeamGuardrailGeometry(7.9);
  geometries.push(railPostGeo, railBeamGeo);

  const railMat = new THREE.MeshStandardMaterial({
    color: 0xc2ccd6,
    roughness: 0.34,
    metalness: 0.8,
  });
  const railPostMat = new THREE.MeshStandardMaterial({
    color: 0x8d99a6,
    roughness: 0.52,
    metalness: 0.68,
  });
  materials.push(railMat, railPostMat);

  const railTransforms: THREE.Matrix4[] = [];
  const postTransforms: THREE.Matrix4[] = [];
  const dummy = new THREE.Object3D();

  for (let i = 0; i < N; i++) {
    const s = samples[i];
    const sNext = samples[(i + 1) % N];
    const sides: { active: boolean; sign: number }[] = [
      { active: s.hasGuardrailLeft, sign: -1 },
      { active: s.hasGuardrailRight, sign: 1 },
    ];

    for (const side of sides) {
      if (!side.active) continue;
      const offset = s.width * 0.5 + 1.38;
      const p0x = s.position.x + s.right.x * (offset * side.sign);
      const p0y = s.position.y + side.sign * (s.width * 0.5) * Math.sin(s.bank);
      const p0z = s.position.z + s.right.z * (offset * side.sign);

      const p1x = sNext.position.x + sNext.right.x * (offset * side.sign);
      const p1y = sNext.position.y + side.sign * (sNext.width * 0.5) * Math.sin(sNext.bank);
      const p1z = sNext.position.z + sNext.right.z * (offset * side.sign);

      const midX = (p0x + p1x) * 0.5;
      const midY = (p0y + p1y) * 0.5 + 0.68;
      const midZ = (p0z + p1z) * 0.5;
      const yaw = Math.atan2(p1x - p0x, p1z - p0z);
      const segDist = Math.hypot(p1x - p0x, p1z - p0z);

      dummy.position.set(midX, midY, midZ);
      dummy.rotation.set(0, yaw, 0);
      dummy.scale.set(side.sign === 1 ? -1 : 1, 1, segDist / 7.9);
      dummy.updateMatrix();
      railTransforms.push(dummy.matrix.clone());

      dummy.position.set(p0x, p0y + 0.44, p0z);
      dummy.rotation.set(0, yaw, 0);
      dummy.scale.set(1, 1, 1);
      dummy.updateMatrix();
      postTransforms.push(dummy.matrix.clone());
    }
  }

  if (railTransforms.length > 0) {
    const beamInst = new THREE.InstancedMesh(railBeamGeo, railMat, railTransforms.length);
    beamInst.castShadow = true;
    beamInst.receiveShadow = true;
    for (let i = 0; i < railTransforms.length; i++) beamInst.setMatrixAt(i, railTransforms[i]);
    beamInst.instanceMatrix.needsUpdate = true;
    beamInst.computeBoundingSphere();
    group.add(beamInst);

    const postInst = new THREE.InstancedMesh(railPostGeo, railPostMat, postTransforms.length);
    postInst.castShadow = true;
    for (let i = 0; i < postTransforms.length; i++) postInst.setMatrixAt(i, postTransforms[i]);
    postInst.instanceMatrix.needsUpdate = true;
    postInst.computeBoundingSphere();
    group.add(postInst);
  }

  // --- 2b. Turkish Roadside Delineator Posts (Yol Kenar Dikmeleri) via InstancedMesh ---
  const delinBodyGeo = new THREE.BoxGeometry(0.12, 1.02, 0.06);
  const delinBandGeo = new THREE.BoxGeometry(0.126, 0.22, 0.066);
  const delinRefGeo = new THREE.BoxGeometry(0.085, 0.14, 0.072);
  geometries.push(delinBodyGeo, delinBandGeo, delinRefGeo);

  const delinWhiteMat = new THREE.MeshStandardMaterial({
    color: 0xe6ecf2,
    roughness: 0.45,
    metalness: 0.04,
  });
  const delinBlackMat = new THREE.MeshStandardMaterial({
    color: 0x181c22,
    roughness: 0.6,
  });
  const delinRedRefMat = new THREE.MeshStandardMaterial({
    color: 0xef4444,
    emissive: new THREE.Color(0xef4444),
    emissiveIntensity: 0.22,
    roughness: 0.2,
    metalness: 0.1,
  });
  const delinWhiteRefMat = new THREE.MeshStandardMaterial({
    color: 0xf8fafc,
    emissive: new THREE.Color(0xe2e8f0),
    emissiveIntensity: 0.2,
    roughness: 0.2,
    metalness: 0.1,
  });
  materials.push(delinWhiteMat, delinBlackMat, delinRedRefMat, delinWhiteRefMat);

  const delinBodyMats: THREE.Matrix4[] = [];
  const delinBandMats: THREE.Matrix4[] = [];
  const delinRedMats: THREE.Matrix4[] = [];
  const delinWhiteMats: THREE.Matrix4[] = [];

  for (let i = 0; i < N; i += 4) {
    const s = samples[i];
    // Skip built-up urban center sidewalks
    if (isInSidewalkRange(s.t)) continue;

    const sides: { sign: -1 | 1; hasRail: boolean }[] = [
      { sign: -1, hasRail: s.hasGuardrailLeft },
      { sign: 1, hasRail: s.hasGuardrailRight },
    ];

    for (const side of sides) {
      if (side.hasRail) continue;
      const offset = s.width * 0.5 + 1.45;
      const px = s.position.x + s.right.x * (offset * side.sign);
      const py = s.position.y + side.sign * (s.width * 0.5) * Math.sin(s.bank);
      const pz = s.position.z + s.right.z * (offset * side.sign);

      const heading = Math.atan2(s.tangent.x, s.tangent.z);
      dummy.position.set(px, py + 0.44, pz);
      dummy.rotation.set(0, heading, 0);
      dummy.scale.set(1, 1, 1);
      dummy.updateMatrix();
      delinBodyMats.push(dummy.matrix.clone());

      dummy.position.set(px, py + 0.72, pz);
      dummy.updateMatrix();
      delinBandMats.push(dummy.matrix.clone());

      dummy.position.set(px, py + 0.72, pz);
      dummy.updateMatrix();
      if (side.sign === 1) {
        delinRedMats.push(dummy.matrix.clone());
      } else {
        delinWhiteMats.push(dummy.matrix.clone());
      }
    }
  }

  if (delinBodyMats.length > 0) {
    const bodyInst = new THREE.InstancedMesh(delinBodyGeo, delinWhiteMat, delinBodyMats.length);
    const bandInst = new THREE.InstancedMesh(delinBandGeo, delinBlackMat, delinBandMats.length);
    for (let i = 0; i < delinBodyMats.length; i++) {
      bodyInst.setMatrixAt(i, delinBodyMats[i]);
      bandInst.setMatrixAt(i, delinBandMats[i]);
    }
    bodyInst.instanceMatrix.needsUpdate = true;
    bandInst.instanceMatrix.needsUpdate = true;
    bodyInst.computeBoundingSphere();
    bandInst.computeBoundingSphere();
    group.add(bodyInst, bandInst);
  }

  if (delinRedMats.length > 0) {
    const redInst = new THREE.InstancedMesh(delinRefGeo, delinRedRefMat, delinRedMats.length);
    for (let i = 0; i < delinRedMats.length; i++) redInst.setMatrixAt(i, delinRedMats[i]);
    redInst.instanceMatrix.needsUpdate = true;
    redInst.computeBoundingSphere();
    group.add(redInst);
  }

  if (delinWhiteMats.length > 0) {
    const whiteInst = new THREE.InstancedMesh(delinRefGeo, delinWhiteRefMat, delinWhiteMats.length);
    for (let i = 0; i < delinWhiteMats.length; i++) whiteInst.setMatrixAt(i, delinWhiteMats[i]);
    whiteInst.instanceMatrix.needsUpdate = true;
    whiteInst.computeBoundingSphere();
    group.add(whiteInst);
  }

  // --- 3. Crosswalks & School Zone Zebra Markings ---
  const schoolCrosswalkTs = track.landmarks.filter((lm) => lm.hasSchoolCrosswalk).map((lm) => lm.t);
  const crosswalkTs = [0.008, 0.992, ...schoolCrosswalkTs];
  const cwGeo = new THREE.PlaneGeometry(15.2, 3.8);
  cwGeo.rotateX(-Math.PI / 2);
  geometries.push(cwGeo);
  const cwMat = new THREE.MeshStandardMaterial({
    color: 0xffffff,
    map: crosswalkTex,
    transparent: true,
    roughness: 0.8,
    depthWrite: false,
    polygonOffset: true,
    polygonOffsetFactor: -2,
    polygonOffsetUnits: -2,
  });
  materials.push(cwMat);

  for (const t of crosswalkTs) {
    const pose = spline.getInterpolatedPose(t);
    const cw = new THREE.Mesh(cwGeo, cwMat);
    cw.position.set(pose.position.x, pose.position.y + 0.16, pose.position.z);
    cw.rotation.y = pose.heading;
    cw.scale.x = Math.max(0.75, (pose.width - 1.4) / 15.2);
    group.add(cw);
  }

  // --- 4. Start / Finish Gantry just ahead of starting grid (t = 0.008) ---
  const startPose = spline.getInterpolatedPose(0.008);
  const gantryGroup = new THREE.Group();
  gantryGroup.position.set(startPose.position.x, startPose.position.y, startPose.position.z);
  gantryGroup.rotation.y = startPose.heading;

  const span = startPose.width + 2.8;
  const pillarGeo = new THREE.CylinderGeometry(0.32, 0.38, 8.2, 12);
  const trussGeo = new THREE.BoxGeometry(span + 1.2, 1.85, 0.75);
  const bannerGeo = new THREE.PlaneGeometry(span, 1.75);
  const lightBoxGeo = new THREE.BoxGeometry(3.8, 0.72, 0.36);
  const lampGeo = new THREE.CircleGeometry(0.22, 16);
  geometries.push(pillarGeo, trussGeo, bannerGeo, lightBoxGeo, lampGeo);

  const steelMat = new THREE.MeshStandardMaterial({ color: 0x334155, roughness: 0.38, metalness: 0.78 });
  const bannerMat = new THREE.MeshStandardMaterial({
    color: 0xffffff,
    map: bannerTex,
    roughness: 0.45,
    metalness: 0.1,
    emissive: new THREE.Color(0x111827),
    emissiveIntensity: 0.25,
  });
  const housingMat = new THREE.MeshStandardMaterial({ color: 0x0f172a, roughness: 0.5, metalness: 0.4 });
  materials.push(steelMat, bannerMat, housingMat);

  const leftPillar = new THREE.Mesh(pillarGeo, steelMat);
  leftPillar.position.set(-span * 0.5, 4.1, 0);
  leftPillar.castShadow = true;
  const rightPillar = new THREE.Mesh(pillarGeo, steelMat);
  rightPillar.position.set(span * 0.5, 4.1, 0);
  rightPillar.castShadow = true;

  const truss = new THREE.Mesh(trussGeo, steelMat);
  truss.position.set(0, 7.6, 0);
  truss.castShadow = true;

  const frontBanner = new THREE.Mesh(bannerGeo, bannerMat);
  frontBanner.position.set(0, 7.6, -0.39);
  frontBanner.rotation.y = Math.PI;
  const backBanner = new THREE.Mesh(bannerGeo, bannerMat);
  backBanner.position.set(0, 7.6, 0.39);

  const lightBox = new THREE.Mesh(lightBoxGeo, housingMat);
  lightBox.position.set(0, 6.25, -0.2);

  const startGantryLights: THREE.MeshStandardMaterial[] = [];
  for (let i = 0; i < 4; i++) {
    const lMat = new THREE.MeshStandardMaterial({
      color: 0x220a0a,
      emissive: new THREE.Color(0xef4444),
      emissiveIntensity: 0.15,
      roughness: 0.2,
    });
    materials.push(lMat);
    startGantryLights.push(lMat);

    const lamp = new THREE.Mesh(lampGeo, lMat);
    lamp.position.set(-1.2 + i * 0.8, 6.25, -0.4);
    lamp.rotation.y = Math.PI;
    gantryGroup.add(lamp);
  }

  gantryGroup.add(leftPillar, rightPillar, truss, frontBanner, backBanner, lightBox);
  group.add(gantryGroup);

  // --- 5. Subtle Translucent Racing Checkpoint Arches (8 evenly spaced) ---
  const checkpointCount = 8;
  const checkpoints: CheckpointGate[] = [];
  const cpPylonGeo = new THREE.CylinderGeometry(0.14, 0.18, 4.8, 8);
  const cpRibbonGeo = new THREE.PlaneGeometry(14.0, 0.85);
  geometries.push(cpPylonGeo, cpRibbonGeo);

  const cpPylonMat = new THREE.MeshStandardMaterial({ color: 0xe2e8f0, roughness: 0.4, metalness: 0.5 });
  materials.push(cpPylonMat);

  for (let i = 1; i <= checkpointCount; i++) {
    const t = i / (checkpointCount + 1);
    const pose = spline.getInterpolatedPose(t);
    const cpGroup = new THREE.Group();
    cpGroup.position.set(pose.position.x, pose.position.y, pose.position.z);
    cpGroup.rotation.y = pose.heading;

    const ringMat = new THREE.MeshStandardMaterial({
      color: 0x38bdf8,
      emissive: new THREE.Color(0x0284c7),
      emissiveIntensity: 0.55,
      transparent: true,
      opacity: 0.24,
      side: THREE.DoubleSide,
      depthWrite: false,
    });
    materials.push(ringMat);

    const half = pose.width * 0.5 + 0.6;
    const pL = new THREE.Mesh(cpPylonGeo, cpPylonMat);
    pL.position.set(-half, 2.4, 0);
    const pR = new THREE.Mesh(cpPylonGeo, cpPylonMat);
    pR.position.set(half, 2.4, 0);

    const ribbon = new THREE.Mesh(cpRibbonGeo, ringMat);
    ribbon.position.set(0, 4.35, 0);
    ribbon.scale.x = (pose.width + 1.2) / 14.0;

    cpGroup.add(pL, pR, ribbon);
    group.add(cpGroup);

    checkpoints.push({
      index: i - 1,
      t,
      position: pose.position.clone(),
      mesh: cpGroup,
      ringMat,
    });
  }

  // --- 6. Highway KGM Electronic Speed Radar Camera Pole & Xenon Strobe Unit ---
  const radarTrapT = track.radarTrapT;
  const radarPose = spline.getInterpolatedPose(radarTrapT);
  const radarGroup = new THREE.Group();
  const rOff = radarPose.width * 0.5 + 2.4;
  const rx = radarPose.position.x + radarPose.right.x * rOff;
  const rz = radarPose.position.z + radarPose.right.z * rOff;
  const ry = spline.getTerrainHeightAt(rx, rz);
  radarGroup.position.set(rx, ry, rz);
  radarGroup.rotation.y = radarPose.heading;

  const rMastGeo = new THREE.CylinderGeometry(0.14, 0.18, 6.2, 10);
  const rArmGeo = new THREE.BoxGeometry(3.4, 0.16, 0.18);
  const rBoxGeo = new THREE.BoxGeometry(0.54, 0.42, 0.68);
  const rLensGeo = new THREE.CylinderGeometry(0.12, 0.12, 0.14, 12);
  rLensGeo.rotateX(Math.PI / 2);
  const rStrobeGeo = new THREE.SphereGeometry(0.22, 12, 10);
  geometries.push(rMastGeo, rArmGeo, rBoxGeo, rLensGeo, rStrobeGeo);

  const radarBodyMat = new THREE.MeshStandardMaterial({ color: 0xf1f5f9, roughness: 0.35, metalness: 0.25 });
  const radarStrobeMat = new THREE.MeshStandardMaterial({
    color: 0xffffff,
    emissive: new THREE.Color(0xfffbeb),
    emissiveIntensity: 0.25,
    roughness: 0.1,
  });
  materials.push(radarBodyMat, radarStrobeMat);

  const rMast = new THREE.Mesh(rMastGeo, steelMat);
  rMast.position.set(0, 3.1, 0);
  rMast.castShadow = true;
  const rArm = new THREE.Mesh(rArmGeo, steelMat);
  rArm.position.set(-1.6, 5.9, 0);
  const rCamBox = new THREE.Mesh(rBoxGeo, radarBodyMat);
  rCamBox.position.set(-2.5, 5.55, 0);
  const rLens = new THREE.Mesh(rLensGeo, housingMat);
  rLens.position.set(-2.5, 5.52, -0.36);
  const rStrobe = new THREE.Mesh(rStrobeGeo, radarStrobeMat);
  rStrobe.position.set(-1.75, 5.55, -0.28);

  const radarPointLight = new THREE.PointLight(0xffffff, 0, 42, 1.5);
  radarPointLight.position.set(-2.2, 5.3, -1.0);
  radarGroup.add(rMast, rArm, rCamBox, rLens, rStrobe, radarPointLight);
  group.add(radarGroup);

  let radarFlashTimer = 0;

  return {
    group,
    checkpoints,
    startGantryLights,
    radarTrapT,
    setNightMode: (isNight: boolean) => {
      bannerMat.emissiveIntensity = isNight ? 0.95 : 0.22;
      delinRedRefMat.emissiveIntensity = isNight ? 2.1 : 0.22;
      delinWhiteRefMat.emissiveIntensity = isNight ? 1.85 : 0.2;
    },
    setWeatherMode: (weather: WeatherMode) => {
      if (weather === 'rain') {
        // Glossy wet rain-slicked highway tarmac reflecting lights & sky!
        roadMat.roughness = 0.34;
        roadMat.metalness = 0.2;
        roadMat.color.setHex(0xb8c3d0);
        shoulderMat.color.setHex(0xb4aca0);
        if (townSidewalkMat) {
          townSidewalkMat.roughness = 0.45;
          townSidewalkMat.color.setHex(0xc8d0da);
        }
      } else if (weather === 'snow') {
        // Frosted Kütahya highland road + snow-blanketed shoulders & sidewalks!
        roadMat.roughness = 0.62;
        roadMat.metalness = 0.08;
        roadMat.color.setHex(0xd6e1ee);
        shoulderMat.color.setHex(0xf1f6fc);
        if (townSidewalkMat) {
          townSidewalkMat.roughness = 0.82;
          townSidewalkMat.color.setHex(0xeef4fb);
        }
      } else {
        roadMat.roughness = 1.0;
        roadMat.metalness = 0.06;
        roadMat.color.setHex(0xffffff);
        shoulderMat.color.setHex(0xffffff);
        if (townSidewalkMat) {
          townSidewalkMat.roughness = 0.88;
          townSidewalkMat.color.setHex(0xffffff);
        }
      }
    },
    triggerRadarFlash: () => {
      radarFlashTimer = 0.32;
      radarStrobeMat.emissiveIntensity = 8.0;
      radarPointLight.intensity = 120;
    },
    updateRadarFlash: (dt: number) => {
      if (radarFlashTimer > 0) {
        radarFlashTimer = Math.max(0, radarFlashTimer - dt);
        const f = radarFlashTimer / 0.32;
        radarStrobeMat.emissiveIntensity = 0.25 + f * f * 8.0;
        radarPointLight.intensity = f * f * 120;
      }
    },
    setCheckpointsVisible: (visible: boolean) => {
      for (const cp of checkpoints) {
        cp.mesh.visible = visible;
      }
    },
    highlightCheckpoint: (activeIndex: number) => {
      for (let i = 0; i < checkpoints.length; i++) {
        const active = i === activeIndex;
        checkpoints[i].ringMat.color.setHex(active ? 0xf59e0b : 0x38bdf8);
        checkpoints[i].ringMat.emissive.setHex(active ? 0xd97706 : 0x0284c7);
        checkpoints[i].ringMat.opacity = active ? 0.44 : 0.16;
      }
    },
    dispose: () => {
      for (const g of geometries) g.dispose();
      for (const m of materials) m.dispose();
      for (const t of textures) t.dispose();
    },
  };
}
