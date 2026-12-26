import * as THREE from 'three';
import { TimeOfDay } from '../config/constants';
import { ASLANAPA_LANDMARKS, AslanapaLandmarkDef, LandmarkCategory } from '../config/kutahyaGeoData';
import { RoadSpline } from '../physics/RoadSpline';
import { ArchitecturalPBRLibrary } from './ProceduralPBRMaterials';

export interface PlacedLandmarkPOI {
  id: AslanapaLandmarkDef['id'];
  name: string;
  shortLabel: string;
  subtitle: string;
  category: LandmarkCategory;
  t: number;
  x: number;
  z: number;
  exclusionRadius: number;
}

export interface BuiltAslanapaLandmarks {
  group: THREE.Group;
  pois: PlacedLandmarkPOI[];
  update: (elapsed: number) => void;
  setLightingMode: (tod: TimeOfDay) => void;
  dispose: () => void;
}

const SIGN_FONT = '"Inter", "Plus Jakarta Sans", "Segoe UI", Arial, sans-serif';
const SERIF_FONT = 'Georgia, "Times New Roman", serif';

/**
 * Placement & structural dimensions for the giant illuminated PINAR GİYİM roadside billboard.
 * Positioned along the right road shoulder upstream of the boutique, angled toward oncoming traffic.
 */
export const PINAR_GIYIM_BILLBOARD_CONFIG = {
  tOffset: -0.0036, // ~20m upstream of Pınar Giyim along Aslanapa Boulevard
  offsetFromEdge: 5.1, // Center 5.1m past asphalt edge -> inner edge ~2.4m clear of driving lane
  boardWidth: 5.6,
  boardHeight: 2.8,
  elevationBottom: 3.55,
  overallHeight: 7.45,
  inwardAngleRad: THREE.MathUtils.degToRad(18),
} as const;

interface AnimatedFlagEntry {
  posAttr: THREE.BufferAttribute;
  origX: Float32Array;
  width: number;
  phase: number;
}

// ---------------------------------------------------------------------------
// High-DPI UTF-8 Turkish Signage CanvasTexture Generators
// ---------------------------------------------------------------------------

function createFlagTexture(maxAnisotropy: number): THREE.CanvasTexture {
  const c = document.createElement('canvas');
  c.width = 512;
  c.height = 340;
  const ctx = c.getContext('2d')!;

  ctx.fillStyle = '#e30a17';
  ctx.fillRect(0, 0, 512, 340);

  // White crescent
  ctx.fillStyle = '#ffffff';
  ctx.beginPath();
  ctx.arc(190, 170, 82, 0, Math.PI * 2);
  ctx.fill();
  ctx.fillStyle = '#e30a17';
  ctx.beginPath();
  ctx.arc(212, 170, 66, 0, Math.PI * 2);
  ctx.fill();

  // White 5-point star
  ctx.fillStyle = '#ffffff';
  const cx = 292;
  const cy = 170;
  ctx.beginPath();
  for (let i = 0; i < 10; i++) {
    const r = i % 2 === 0 ? 34 : 13.5;
    const angle = (i * Math.PI) / 5 - Math.PI;
    const px = cx + Math.cos(angle) * r;
    const py = cy + Math.sin(angle) * r;
    if (i === 0) ctx.moveTo(px, py);
    else ctx.lineTo(px, py);
  }
  ctx.closePath();
  ctx.fill();

  const tex = new THREE.CanvasTexture(c);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.anisotropy = maxAnisotropy;
  return tex;
}

function createOkumuslarCanopyTexture(maxAnisotropy: number): THREE.CanvasTexture {
  const c = document.createElement('canvas');
  c.width = 1024;
  c.height = 256;
  const ctx = c.getContext('2d')!;

  // Branded Turkish highway station palette: rich red upper band + deep navy lower accent + crisp white divider
  ctx.fillStyle = '#c8102e';
  ctx.fillRect(0, 0, 1024, 172);
  ctx.fillStyle = '#0f3d7a';
  ctx.fillRect(0, 172, 1024, 84);
  ctx.fillStyle = '#ffffff';
  ctx.fillRect(0, 166, 1024, 10);

  // Stylized fuel droplet badge on left
  ctx.fillStyle = '#facc15';
  ctx.beginPath();
  ctx.moveTo(92, 42);
  ctx.bezierCurveTo(132, 92, 132, 138, 92, 144);
  ctx.bezierCurveTo(52, 138, 52, 92, 92, 42);
  ctx.fill();
  ctx.fillStyle = '#c8102e';
  ctx.beginPath();
  ctx.arc(92, 112, 16, 0, Math.PI * 2);
  ctx.fill();

  // Main title & Turkish subtitle
  ctx.fillStyle = '#ffffff';
  ctx.font = `800 76px ${SIGN_FONT}`;
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  ctx.fillText('OKUMUŞLAR PETROL', 545, 88);

  ctx.fillStyle = '#fde047';
  ctx.font = `700 38px ${SIGN_FONT}`;
  ctx.fillText('AKARYAKIT İSTASYONU  •  7/24 AÇIK', 512, 215);

  const tex = new THREE.CanvasTexture(c);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.anisotropy = maxAnisotropy;
  return tex;
}

function createOkumuslarMarketTexture(maxAnisotropy: number): THREE.CanvasTexture {
  const c = document.createElement('canvas');
  c.width = 1024;
  c.height = 256;
  const ctx = c.getContext('2d')!;

  ctx.fillStyle = '#0f294a';
  ctx.fillRect(0, 0, 1024, 256);
  ctx.fillStyle = '#dc2626';
  ctx.fillRect(0, 0, 1024, 22);
  ctx.fillStyle = '#facc15';
  ctx.fillRect(0, 234, 1024, 22);

  ctx.fillStyle = '#ffffff';
  ctx.font = `800 56px ${SIGN_FONT}`;
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  ctx.fillText('OKUMUŞLAR MARKET & OTO YIKAMA', 512, 112);

  ctx.fillStyle = '#93c5fd';
  ctx.font = `600 32px ${SIGN_FONT}`;
  ctx.fillText('ÇAY  •  KAHVE  •  OTO BAKIM  •  MESCİT  •  WC', 512, 184);

  const tex = new THREE.CanvasTexture(c);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.anisotropy = maxAnisotropy;
  return tex;
}

function createOkumuslarTotemTexture(maxAnisotropy: number): THREE.CanvasTexture {
  const c = document.createElement('canvas');
  c.width = 512;
  c.height = 1024;
  const ctx = c.getContext('2d')!;

  // Tall steel-navy & red Turkish fuel station price pylon
  ctx.fillStyle = '#0b1d3a';
  ctx.fillRect(0, 0, 512, 1024);

  // Header brand block
  ctx.fillStyle = '#c8102e';
  ctx.fillRect(16, 16, 480, 210);
  ctx.strokeStyle = '#ffffff';
  ctx.lineWidth = 8;
  ctx.strokeRect(20, 20, 472, 202);

  ctx.fillStyle = '#ffffff';
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  ctx.font = `800 50px ${SIGN_FONT}`;
  ctx.fillText('OKUMUŞLAR', 256, 92);
  ctx.fillStyle = '#fde047';
  ctx.font = `800 56px ${SIGN_FONT}`;
  ctx.fillText('PETROL', 256, 164);

  // LED Fuel Price Rows
  const rows = [
    { label: 'BENZİN', price: '44.85 ₺', color: '#4ade80' },
    { label: 'MOTORİN', price: '43.90 ₺', color: '#fbbf24' },
    { label: 'OTO GAZ / LPG', price: '25.40 ₺', color: '#38bdf8' },
  ];

  rows.forEach((row, idx) => {
    const y0 = 260 + idx * 204;
    // Label bar
    ctx.fillStyle = '#1e3a8a';
    ctx.fillRect(28, y0, 456, 62);
    ctx.fillStyle = '#ffffff';
    ctx.font = `700 34px ${SIGN_FONT}`;
    ctx.textAlign = 'center';
    ctx.fillText(row.label, 256, y0 + 32);

    // Dark LED screen housing
    ctx.fillStyle = '#05080f';
    ctx.fillRect(28, y0 + 66, 456, 114);
    ctx.strokeStyle = '#334155';
    ctx.lineWidth = 4;
    ctx.strokeRect(28, y0 + 66, 456, 114);

    // Glowing LED price digits
    ctx.fillStyle = row.color;
    ctx.font = 'bold 68px "JetBrains Mono", monospace';
    ctx.fillText(row.price, 256, y0 + 126);
  });

  // Bottom amenities banner
  ctx.fillStyle = '#dc2626';
  ctx.fillRect(28, 886, 456, 108);
  ctx.fillStyle = '#ffffff';
  ctx.font = `800 32px ${SIGN_FONT}`;
  ctx.fillText('MARKET • OTO YIKAMA', 256, 924);
  ctx.fillStyle = '#fde047';
  ctx.font = `700 28px ${SIGN_FONT}`;
  ctx.fillText('ASLANAPA / KÜTAHYA', 256, 968);

  const tex = new THREE.CanvasTexture(c);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.anisotropy = maxAnisotropy;
  return tex;
}

/**
 * Reusable high-DPI Canvas2D vector logo renderer for PINAR GİYİM.
 * Draws a luxury deep-navy circular emblem framed by a double metallic-gold ring
 * with diamond accents, housing a golden clothes-hanger hook flowing seamlessly
 * into an elegant serif/ribbon "P" and a top-right golden sparkle accent.
 */
export function drawPinarGiyimLogo(
  ctx: CanvasRenderingContext2D,
  x: number,
  y: number,
  size: number
): void {
  const r = size * 0.5;
  ctx.save();
  ctx.translate(x, y);

  // Subtle ambient shadow behind badge
  ctx.save();
  ctx.shadowColor = 'rgba(0, 0, 0, 0.45)';
  ctx.shadowBlur = size * 0.08;
  ctx.shadowOffsetY = size * 0.025;
  ctx.beginPath();
  ctx.arc(0, 0, r * 0.96, 0, Math.PI * 2);
  ctx.fillStyle = '#0b1324';
  ctx.fill();
  ctx.restore();

  // Deep-navy radial badge interior
  const bgGrad = ctx.createRadialGradient(-r * 0.22, -r * 0.28, r * 0.08, 0, 0, r * 0.96);
  bgGrad.addColorStop(0, '#1e3050');
  bgGrad.addColorStop(0.65, '#0f172a');
  bgGrad.addColorStop(1, '#080e1c');
  ctx.beginPath();
  ctx.arc(0, 0, r * 0.95, 0, Math.PI * 2);
  ctx.fillStyle = bgGrad;
  ctx.fill();

  // Warm metallic gold linear gradient for rings & monogram
  const goldGrad = ctx.createLinearGradient(-r, -r, r, r);
  goldGrad.addColorStop(0, '#fbe6a2');
  goldGrad.addColorStop(0.32, '#e5b85b');
  goldGrad.addColorStop(0.62, '#c89232');
  goldGrad.addColorStop(1, '#f3d27a');

  // Outer & inner metallic gold double ring
  ctx.strokeStyle = goldGrad;
  ctx.lineWidth = Math.max(2, size * 0.032);
  ctx.beginPath();
  ctx.arc(0, 0, r * 0.93, 0, Math.PI * 2);
  ctx.stroke();

  ctx.lineWidth = Math.max(1.2, size * 0.012);
  ctx.beginPath();
  ctx.arc(0, 0, r * 0.82, 0, Math.PI * 2);
  ctx.stroke();

  // 4 minimalist cardinal diamond accents between the double gold rings
  const dR = r * 0.875;
  const dSz = size * 0.024;
  ctx.fillStyle = '#fbe6a2';
  for (let i = 0; i < 4; i++) {
    const a = (i * Math.PI) / 2;
    const dx = Math.cos(a) * dR;
    const dy = Math.sin(a) * dR;
    ctx.beginPath();
    ctx.moveTo(dx, dy - dSz);
    ctx.lineTo(dx + dSz * 0.85, dy);
    ctx.lineTo(dx, dy + dSz);
    ctx.lineTo(dx - dSz * 0.85, dy);
    ctx.closePath();
    ctx.fill();
  }

  // Stylized Golden Clothes-Hanger Hook at top center
  ctx.strokeStyle = goldGrad;
  ctx.lineCap = 'round';
  ctx.lineJoin = 'round';
  ctx.lineWidth = Math.max(2.2, size * 0.034);
  ctx.beginPath();
  // Graceful open hook curl at top
  ctx.arc(0, -r * 0.54, r * 0.105, Math.PI * 1.15, Math.PI * 0.35, false);
  // Short hanger neck dropping to hanger shoulders
  ctx.quadraticCurveTo(r * 0.02, -r * 0.38, 0, -r * 0.33);
  ctx.stroke();

  // Sweeping boutique hanger shoulder wings flowing seamlessly into the "P"
  ctx.lineWidth = Math.max(2, size * 0.028);
  ctx.beginPath();
  ctx.moveTo(-r * 0.50, -r * 0.13);
  ctx.quadraticCurveTo(-r * 0.24, -r * 0.27, 0, -r * 0.33);
  ctx.quadraticCurveTo(r * 0.22, -r * 0.27, r * 0.44, -r * 0.15);
  ctx.stroke();

  // Subtle decorative pearl dot at hanger apex
  ctx.fillStyle = '#fbe6a2';
  ctx.beginPath();
  ctx.arc(0, -r * 0.33, size * 0.018, 0, Math.PI * 2);
  ctx.fill();

  // Elegant Stylized Ribbon / Serif Letter "P" below the hanger shoulder
  const stemX = -r * 0.17;
  const stemTopY = -r * 0.24;
  const stemBotY = r * 0.52;

  // Main sculpted vertical stem (tapered serif ribbon)
  ctx.fillStyle = goldGrad;
  ctx.beginPath();
  ctx.moveTo(stemX - r * 0.065, stemTopY);
  ctx.lineTo(stemX + r * 0.065, stemTopY);
  ctx.lineTo(stemX + r * 0.055, stemBotY);
  ctx.lineTo(stemX - r * 0.065, stemBotY);
  ctx.closePath();
  ctx.fill();

  // Classic luxury serif base foot at bottom of "P" stem
  ctx.beginPath();
  ctx.moveTo(stemX - r * 0.16, stemBotY + r * 0.025);
  ctx.quadraticCurveTo(stemX - r * 0.06, stemBotY - r * 0.02, stemX - r * 0.06, stemBotY - r * 0.07);
  ctx.lineTo(stemX + r * 0.06, stemBotY - r * 0.07);
  ctx.quadraticCurveTo(stemX + r * 0.06, stemBotY - r * 0.02, stemX + r * 0.17, stemBotY + r * 0.025);
  ctx.lineTo(stemX + r * 0.17, stemBotY + r * 0.06);
  ctx.lineTo(stemX - r * 0.16, stemBotY + r * 0.06);
  ctx.closePath();
  ctx.fill();

  // Sweeping golden ribbon bowl of the "P"
  ctx.strokeStyle = goldGrad;
  ctx.lineWidth = Math.max(3, size * 0.058);
  ctx.beginPath();
  ctx.moveTo(stemX, -r * 0.21);
  ctx.bezierCurveTo(r * 0.36, -r * 0.25, r * 0.44, r * 0.18, stemX + r * 0.02, r * 0.17);
  ctx.stroke();

  // Inner luminous silk highlight trace inside the ribbon bowl
  ctx.strokeStyle = 'rgba(255, 248, 220, 0.72)';
  ctx.lineWidth = Math.max(1.1, size * 0.013);
  ctx.beginPath();
  ctx.moveTo(stemX + r * 0.03, -r * 0.18);
  ctx.bezierCurveTo(r * 0.30, -r * 0.20, r * 0.36, r * 0.11, stemX + r * 0.04, r * 0.13);
  ctx.stroke();

  // Graceful ribbon tail flourish curving off the right underside of the bowl
  ctx.strokeStyle = goldGrad;
  ctx.lineWidth = Math.max(1.5, size * 0.018);
  ctx.beginPath();
  ctx.moveTo(stemX - r * 0.02, r * 0.17);
  ctx.quadraticCurveTo(r * 0.22, r * 0.24, r * 0.36, r * 0.44);
  ctx.stroke();

  // Golden 4-point Sparkle / Star Accent at top-right inside badge
  const drawSparkle = (sx: number, sy: number, rad: number) => {
    ctx.fillStyle = '#fff5cc';
    ctx.beginPath();
    ctx.moveTo(sx, sy - rad);
    ctx.quadraticCurveTo(sx, sy, sx + rad * 0.85, sy);
    ctx.quadraticCurveTo(sx, sy, sx, sy + rad);
    ctx.quadraticCurveTo(sx, sy, sx - rad * 0.85, sy);
    ctx.quadraticCurveTo(sx, sy, sx, sy - rad);
    ctx.closePath();
    ctx.fill();
  };
  drawSparkle(r * 0.46, -r * 0.44, r * 0.145);
  drawSparkle(r * 0.58, -r * 0.27, r * 0.068);

  ctx.restore();
}

/**
 * Helper to draw a luxury double gold frame with corner diamonds on navy boutique signs.
 */
function drawLuxuryGoldFrame(
  ctx: CanvasRenderingContext2D,
  w: number,
  h: number,
  pad: number,
  outerW: number
): void {
  const goldGrad = ctx.createLinearGradient(0, 0, w, h);
  goldGrad.addColorStop(0, '#f3d27a');
  goldGrad.addColorStop(0.5, '#e5b85b');
  goldGrad.addColorStop(1, '#c89232');

  ctx.strokeStyle = goldGrad;
  ctx.lineWidth = outerW;
  ctx.strokeRect(pad, pad, w - pad * 2, h - pad * 2);

  const innerPad = pad + outerW * 1.9;
  ctx.strokeStyle = 'rgba(229, 184, 91, 0.52)';
  ctx.lineWidth = Math.max(2, outerW * 0.35);
  ctx.strokeRect(innerPad, innerPad, w - innerPad * 2, h - innerPad * 2);

  // Subtle corner diamond studs
  const corners = [
    [innerPad, innerPad],
    [w - innerPad, innerPad],
    [innerPad, h - innerPad],
    [w - innerPad, h - innerPad],
  ];
  const ds = outerW * 1.1;
  ctx.fillStyle = '#fbe6a2';
  for (const [cx, cy] of corners) {
    ctx.beginPath();
    ctx.moveTo(cx, cy - ds);
    ctx.lineTo(cx + ds, cy);
    ctx.lineTo(cx, cy + ds);
    ctx.lineTo(cx - ds, cy);
    ctx.closePath();
    ctx.fill();
  }
}

/**
 * Ultra-crisp 2048x1024 CanvasTexture for the giant double-sided illuminated
 * PINAR GİYİM roadside billboard along Aslanapa Boulevard.
 */
function createPinarGiyimBillboardTexture(maxAnisotropy: number): THREE.CanvasTexture {
  const c = document.createElement('canvas');
  c.width = 2048;
  c.height = 1024;
  const ctx = c.getContext('2d')!;

  // Rich midnight-navy to charcoal luxury gradient background
  const bg = ctx.createLinearGradient(0, 0, 2048, 1024);
  bg.addColorStop(0, '#0b1324');
  bg.addColorStop(0.45, '#13223b');
  bg.addColorStop(0.8, '#0f172a');
  bg.addColorStop(1, '#080e1a');
  ctx.fillStyle = bg;
  ctx.fillRect(0, 0, 2048, 1024);

  // Subtle diagonal luxury silk-weave sheen accent
  ctx.save();
  ctx.fillStyle = 'rgba(229, 184, 91, 0.045)';
  ctx.beginPath();
  ctx.moveTo(640, 0);
  ctx.lineTo(960, 0);
  ctx.lineTo(540, 1024);
  ctx.lineTo(220, 1024);
  ctx.closePath();
  ctx.fill();
  ctx.fillStyle = 'rgba(255, 255, 255, 0.025)';
  ctx.beginPath();
  ctx.moveTo(1560, 0);
  ctx.lineTo(1760, 0);
  ctx.lineTo(1380, 1024);
  ctx.lineTo(1180, 1024);
  ctx.closePath();
  ctx.fill();
  ctx.restore();

  // Warm ambient spotlight glow behind left logo & main title
  const halo = ctx.createRadialGradient(385, 512, 40, 385, 512, 360);
  halo.addColorStop(0, 'rgba(229, 184, 91, 0.22)');
  halo.addColorStop(1, 'rgba(229, 184, 91, 0)');
  ctx.fillStyle = halo;
  ctx.fillRect(0, 0, 900, 1024);

  // Crisp double warm-gold perimeter frame
  drawLuxuryGoldFrame(ctx, 2048, 1024, 28, 12);

  // Left: Giant custom PINAR GİYİM golden "P" hanger emblem
  drawPinarGiyimLogo(ctx, 385, 512, 560);

  // Vertical slim gold separator bar between emblem & typography
  const sepGrad = ctx.createLinearGradient(0, 160, 0, 864);
  sepGrad.addColorStop(0, 'rgba(229, 184, 91, 0)');
  sepGrad.addColorStop(0.5, 'rgba(229, 184, 91, 0.85)');
  sepGrad.addColorStop(1, 'rgba(229, 184, 91, 0)');
  ctx.fillStyle = sepGrad;
  ctx.fillRect(722, 160, 5, 704);

  // Right typography column centered at x = 1356
  const tx = 1356;
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';

  // Top gold tagline
  ctx.fillStyle = '#e5b85b';
  ctx.font = `700 44px ${SIGN_FONT}`;
  ctx.fillText('ASLANAPA MERKEZ  •  MODA & GİYİM', tx, 188);

  // Giant Luminous Warm-White & Gold-Trimmed Main Brand Title: PINAR GİYİM
  ctx.save();
  ctx.font = `900 184px ${SIGN_FONT}`;
  ctx.shadowColor = 'rgba(0, 0, 0, 0.55)';
  ctx.shadowBlur = 18;
  ctx.shadowOffsetY = 8;
  ctx.lineWidth = 7;
  ctx.strokeStyle = '#c89232';
  ctx.strokeText('PINAR GİYİM', tx, 382);
  const titleGrad = ctx.createLinearGradient(tx, 290, tx, 470);
  titleGrad.addColorStop(0, '#ffffff');
  titleGrad.addColorStop(0.7, '#fffbeb');
  titleGrad.addColorStop(1, '#f3d27a');
  ctx.fillStyle = titleGrad;
  ctx.fillText('PINAR GİYİM', tx, 382);
  ctx.restore();

  // Horizontal golden flourish divider with center diamond
  ctx.fillStyle = '#e5b85b';
  ctx.fillRect(tx - 480, 516, 445, 4);
  ctx.fillRect(tx + 35, 516, 445, 4);
  ctx.beginPath();
  ctx.moveTo(tx, 502);
  ctx.lineTo(tx + 16, 518);
  ctx.lineTo(tx, 534);
  ctx.lineTo(tx - 16, 518);
  ctx.closePath();
  ctx.fill();

  // Subtitle: GİYİM MAĞAZASI • BAY • BAYAN • ÇOCUK
  ctx.fillStyle = '#f3d27a';
  ctx.font = `700 50px ${SIGN_FONT}`;
  ctx.fillText('GİYİM MAĞAZASI  •  BAY  •  BAYAN  •  ÇOCUK', tx, 616);

  // Clean high-contrast gold-bordered directional badge at bottom
  const badgeW = 920;
  const badgeH = 128;
  const badgeX = tx - badgeW * 0.5;
  const badgeY = 724;
  ctx.fillStyle = '#172844';
  ctx.fillRect(badgeX, badgeY, badgeW, badgeH);
  ctx.strokeStyle = '#e5b85b';
  ctx.lineWidth = 6;
  ctx.strokeRect(badgeX, badgeY, badgeW, badgeH);

  // Gold accent square on left of directional badge
  ctx.fillStyle = '#e5b85b';
  ctx.fillRect(badgeX, badgeY, 130, badgeH);
  ctx.fillStyle = '#0f172a';
  ctx.font = `900 72px ${SIGN_FONT}`;
  ctx.fillText('→', badgeX + 65, badgeY + badgeH * 0.52);

  ctx.fillStyle = '#ffffff';
  ctx.font = `800 50px ${SIGN_FONT}`;
  ctx.fillText('HEMEN SAĞDA  •  ASLANAPA', badgeX + 130 + (badgeW - 130) * 0.5, badgeY + badgeH * 0.52);

  const tex = new THREE.CanvasTexture(c);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.anisotropy = maxAnisotropy;
  return tex;
}

/**
 * High-DPI 2048x512 storefront fascia signboard matching the PINAR GİYİM roadside billboard.
 */
function createPinarGiyimFasciaTexture(maxAnisotropy: number): THREE.CanvasTexture {
  const c = document.createElement('canvas');
  c.width = 2048;
  c.height = 512;
  const ctx = c.getContext('2d')!;

  const grad = ctx.createLinearGradient(0, 0, 2048, 512);
  grad.addColorStop(0, '#0b1324');
  grad.addColorStop(0.5, '#152540');
  grad.addColorStop(1, '#0b1324');
  ctx.fillStyle = grad;
  ctx.fillRect(0, 0, 2048, 512);

  drawLuxuryGoldFrame(ctx, 2048, 512, 18, 9);

  // Custom PINAR GİYİM emblem on left AND subtle mirrored crest feel
  drawPinarGiyimLogo(ctx, 250, 256, 350);

  // Main brand typography
  const cx = 1160;
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';

  ctx.save();
  ctx.font = `900 156px ${SIGN_FONT}`;
  ctx.lineWidth = 6;
  ctx.strokeStyle = '#c89232';
  ctx.strokeText('PINAR GİYİM', cx, 196);
  ctx.fillStyle = '#fffbeb';
  ctx.fillText('PINAR GİYİM', cx, 196);
  ctx.restore();

  ctx.fillStyle = '#e5b85b';
  ctx.font = `700 48px ${SIGN_FONT}`;
  ctx.fillText('GİYİM MAĞAZASI  •  BAY  •  BAYAN  •  ÇOCUK', cx, 350);

  ctx.fillStyle = '#cbd5e1';
  ctx.font = `700 32px ${SIGN_FONT}`;
  ctx.fillText('ASLANAPA MERKEZ', cx, 426);

  const tex = new THREE.CanvasTexture(c);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.anisotropy = maxAnisotropy;
  return tex;
}

/**
 * Circular 512x512 glowing projecting blade sign texture featuring the golden "P" hanger emblem.
 */
function createPinarRoundBladeTexture(maxAnisotropy: number): THREE.CanvasTexture {
  const c = document.createElement('canvas');
  c.width = 512;
  c.height = 512;
  const ctx = c.getContext('2d')!;

  ctx.fillStyle = '#0b1324';
  ctx.fillRect(0, 0, 512, 512);

  drawPinarGiyimLogo(ctx, 256, 256, 488);

  const tex = new THREE.CanvasTexture(c);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.anisotropy = maxAnisotropy;
  return tex;
}

/**
 * Transparent frosted gold-white window decal texture centered on boutique display glass.
 */
function createPinarWindowDecalTexture(maxAnisotropy: number): THREE.CanvasTexture {
  const c = document.createElement('canvas');
  c.width = 512;
  c.height = 512;
  const ctx = c.getContext('2d')!;

  ctx.clearRect(0, 0, 512, 512);

  ctx.save();
  ctx.globalAlpha = 0.84;
  drawPinarGiyimLogo(ctx, 256, 190, 260);
  ctx.restore();

  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  ctx.fillStyle = 'rgba(255, 250, 235, 0.9)';
  ctx.font = `800 54px ${SERIF_FONT}`;
  ctx.fillText('PINAR GİYİM', 256, 372);

  ctx.fillStyle = 'rgba(229, 184, 91, 0.92)';
  ctx.font = `700 24px ${SIGN_FONT}`;
  ctx.fillText('BAY • BAYAN • ÇOCUK', 256, 424);

  const tex = new THREE.CanvasTexture(c);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.anisotropy = maxAnisotropy;
  return tex;
}

function createStripedAwningTexture(maxAnisotropy: number): THREE.CanvasTexture {
  const c = document.createElement('canvas');
  c.width = 512;
  c.height = 256;
  const ctx = c.getContext('2d')!;

  // Matching luxury deep-navy & warm-champagne striped boutique awning with gold lower hem
  const stripes = 12;
  const sw = 512 / stripes;
  for (let i = 0; i < stripes; i++) {
    ctx.fillStyle = i % 2 === 0 ? '#0f172a' : '#f5ebd6';
    ctx.fillRect(i * sw, 0, sw, 256);
  }
  ctx.fillStyle = '#e5b85b';
  ctx.fillRect(0, 212, 512, 16);
  ctx.fillStyle = '#0b1324';
  ctx.fillRect(0, 228, 512, 28);

  const tex = new THREE.CanvasTexture(c);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.anisotropy = maxAnisotropy;
  return tex;
}

function createEsenlerInsaatTexture(maxAnisotropy: number): THREE.CanvasTexture {
  const c = document.createElement('canvas');
  c.width = 1024;
  c.height = 256;
  const ctx = c.getContext('2d')!;

  // Bold industrial Turkish construction depot branding: slate-navy + construction amber-orange
  ctx.fillStyle = '#0f172a';
  ctx.fillRect(0, 0, 1024, 256);

  ctx.fillStyle = '#f97316';
  ctx.fillRect(0, 0, 1024, 24);
  ctx.fillRect(0, 232, 1024, 24);

  // Diagonal industrial hazard stripes on left & right margins
  ctx.fillStyle = '#facc15';
  for (let i = 0; i < 4; i++) {
    ctx.beginPath();
    ctx.moveTo(18 + i * 22, 34);
    ctx.lineTo(32 + i * 22, 34);
    ctx.lineTo(14 + i * 22, 222);
    ctx.lineTo(0 + i * 22, 222);
    ctx.closePath();
    ctx.fill();
  }

  ctx.fillStyle = '#ffffff';
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  ctx.font = `900 84px ${SIGN_FONT}`;
  ctx.fillText('ESENLER İNŞAAT', 536, 104);

  ctx.fillStyle = '#fbbf24';
  ctx.font = `700 32px ${SIGN_FONT}`;
  ctx.fillText('İnşaat Malzemeleri • Kum • Çimento • Tuğla • Demir', 536, 186);

  const tex = new THREE.CanvasTexture(c);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.anisotropy = maxAnisotropy;
  return tex;
}

function createBrickPalletTexture(maxAnisotropy: number): THREE.CanvasTexture {
  const c = document.createElement('canvas');
  c.width = 256;
  c.height = 256;
  const ctx = c.getContext('2d')!;

  ctx.fillStyle = '#9a3412';
  ctx.fillRect(0, 0, 256, 256);

  const rows = 8;
  const cols = 4;
  const rh = 256 / rows;
  const cw = 256 / cols;
  for (let r = 0; r < rows; r++) {
    for (let col = 0; col < cols; col++) {
      const offset = (r % 2) * (cw * 0.5);
      const x = (col * cw + offset) % 256;
      ctx.fillStyle = r % 2 === 0 ? '#c2410c' : '#b43a0c';
      ctx.fillRect(x + 2, r * rh + 2, cw - 4, rh - 4);
      // Hollow Turkish brick holes
      ctx.fillStyle = '#431407';
      ctx.fillRect(x + 8, r * rh + 9, 10, 12);
      ctx.fillRect(x + 24, r * rh + 9, 10, 12);
    }
  }

  const tex = new THREE.CanvasTexture(c);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.anisotropy = maxAnisotropy;
  return tex;
}

/**
 * Authentic Turkish Ministry of National Education (MEB) red-background white-lettering school signboard.
 */
function createMebSchoolSignTexture(schoolTitle: string, maxAnisotropy: number): THREE.CanvasTexture {
  const c = document.createElement('canvas');
  c.width = 1024;
  c.height = 256;
  const ctx = c.getContext('2d')!;

  // Classic Turkish MEB official crimson red
  ctx.fillStyle = '#c8102e';
  ctx.fillRect(0, 0, 1024, 256);

  // Double crisp white official frame
  ctx.strokeStyle = '#ffffff';
  ctx.lineWidth = 10;
  ctx.strokeRect(14, 14, 996, 228);
  ctx.lineWidth = 3;
  ctx.strokeRect(28, 28, 968, 200);

  // Small stylized white MEB emblem circle with crescent-star on left
  ctx.strokeStyle = '#ffffff';
  ctx.lineWidth = 5;
  ctx.beginPath();
  ctx.arc(96, 128, 44, 0, Math.PI * 2);
  ctx.stroke();

  ctx.fillStyle = '#ffffff';
  ctx.beginPath();
  ctx.arc(90, 128, 22, 0, Math.PI * 2);
  ctx.fill();
  ctx.fillStyle = '#c8102e';
  ctx.beginPath();
  ctx.arc(97, 128, 17, 0, Math.PI * 2);
  ctx.fill();
  ctx.fillStyle = '#ffffff';
  ctx.beginPath();
  ctx.arc(116, 128, 7, 0, Math.PI * 2);
  ctx.fill();

  // Top line: T.C. MİLLÎ EĞİTİM BAKANLIĞI
  ctx.fillStyle = '#ffffff';
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  ctx.font = `700 34px ${SIGN_FONT}`;
  ctx.fillText('T.C. MİLLÎ EĞİTİM BAKANLIĞI', 548, 82);

  // Subtle white divider line
  ctx.fillStyle = 'rgba(255,255,255,0.65)';
  ctx.fillRect(240, 114, 620, 3);

  // Main bold title (auto-scaled cleanly for longer names like ŞEHİT RAMAZAN YEL ORTAOKULU)
  const fontSize = schoolTitle.length > 24 ? 50 : 62;
  ctx.fillStyle = '#ffffff';
  ctx.font = `900 ${fontSize}px ${SIGN_FONT}`;
  ctx.fillText(schoolTitle, 548, 168);

  const tex = new THREE.CanvasTexture(c);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.anisotropy = maxAnisotropy;
  return tex;
}

function createSchoolCourtyardTexture(
  variant: 'highschool' | 'middleschool' | 'primary',
  maxAnisotropy: number
): THREE.CanvasTexture {
  const c = document.createElement('canvas');
  c.width = 512;
  c.height = 512;
  const ctx = c.getContext('2d')!;

  // Paved Anatolian schoolyard concrete
  ctx.fillStyle = '#9ca3af';
  ctx.fillRect(0, 0, 512, 512);

  // Subtle concrete paving grid
  ctx.strokeStyle = 'rgba(71, 85, 105, 0.25)';
  ctx.lineWidth = 2;
  for (let i = 0; i <= 512; i += 64) {
    ctx.beginPath();
    ctx.moveTo(i, 0);
    ctx.lineTo(i, 512);
    ctx.stroke();
    ctx.beginPath();
    ctx.moveTo(0, i);
    ctx.lineTo(512, i);
    ctx.stroke();
  }

  // Crisp white basketball / ceremony markings
  ctx.strokeStyle = 'rgba(248, 250, 252, 0.92)';
  ctx.lineWidth = 6;
  ctx.strokeRect(48, 56, 416, 396);

  // Center ceremony / court line + circle
  ctx.beginPath();
  ctx.moveTo(256, 56);
  ctx.lineTo(256, 452);
  ctx.stroke();

  ctx.beginPath();
  ctx.arc(256, 254, 52, 0, Math.PI * 2);
  ctx.stroke();

  if (variant === 'highschool') {
    // Basketball keys at left & right ends
    ctx.strokeRect(48, 174, 88, 160);
    ctx.strokeRect(376, 174, 88, 160);
  } else if (variant === 'primary') {
    // Playful colorful hopscotch / primary yard zones
    ctx.fillStyle = 'rgba(250, 204, 21, 0.55)';
    ctx.fillRect(88, 320, 44, 44);
    ctx.fillStyle = 'rgba(56, 189, 248, 0.55)';
    ctx.fillRect(136, 320, 44, 44);
    ctx.fillStyle = 'rgba(244, 63, 94, 0.55)';
    ctx.fillRect(112, 272, 44, 44);
  }

  const tex = new THREE.CanvasTexture(c);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.anisotropy = maxAnisotropy;
  return tex;
}

// ---------------------------------------------------------------------------
// Shared Architectural Sub-Builders
// ---------------------------------------------------------------------------

function createAnimatedFlagpole(
  flagTex: THREE.CanvasTexture,
  poleHeight: number,
  flagW: number,
  flagH: number,
  geometries: THREE.BufferGeometry[],
  materials: THREE.Material[],
  animatedFlags: AnimatedFlagEntry[],
  phase: number
): THREE.Group {
  const g = new THREE.Group();
  const baseGeo = new THREE.CylinderGeometry(0.42, 0.55, 0.45, 8);
  const poleGeo = new THREE.CylinderGeometry(0.06, 0.095, poleHeight, 8);
  const clothGeo = new THREE.PlaneGeometry(flagW, flagH, 10, 5);
  clothGeo.translate(flagW * 0.5, 0, 0);
  geometries.push(baseGeo, poleGeo, clothGeo);

  const baseMat = new THREE.MeshStandardMaterial({ color: 0xe2e8f0, roughness: 0.7 });
  const poleMat = new THREE.MeshStandardMaterial({ color: 0xe2e8f0, roughness: 0.25, metalness: 0.85 });
  const flagMat = new THREE.MeshStandardMaterial({
    color: 0xffffff,
    map: flagTex,
    roughness: 0.65,
    side: THREE.DoubleSide,
  });
  materials.push(baseMat, poleMat, flagMat);

  const base = new THREE.Mesh(baseGeo, baseMat);
  base.position.y = 0.22;
  const pole = new THREE.Mesh(poleGeo, poleMat);
  pole.position.y = poleHeight * 0.5;
  pole.castShadow = true;

  const cloth = new THREE.Mesh(clothGeo, flagMat);
  cloth.position.set(0.08, poleHeight - flagH * 0.5 - 0.25, 0);
  cloth.rotation.y = 0.25;

  const posAttr = clothGeo.attributes.position as THREE.BufferAttribute;
  const origX = new Float32Array(posAttr.count);
  for (let i = 0; i < posAttr.count; i++) origX[i] = posAttr.getX(i);
  animatedFlags.push({ posAttr, origX, width: flagW, phase });

  g.add(base, pole, cloth);
  return g;
}

function createAtaturkBustPedestal(
  geometries: THREE.BufferGeometry[],
  materials: THREE.Material[]
): THREE.Group {
  const g = new THREE.Group();
  const marbleMat = new THREE.MeshStandardMaterial({ color: 0xf1f5f9, roughness: 0.45, metalness: 0.05 });
  const bronzeMat = new THREE.MeshStandardMaterial({ color: 0xb45309, roughness: 0.32, metalness: 0.78 });
  const plaqueMat = new THREE.MeshStandardMaterial({ color: 0x1e293b, roughness: 0.4, metalness: 0.4 });
  materials.push(marbleMat, bronzeMat, plaqueMat);

  const step1Geo = new THREE.BoxGeometry(2.8, 0.25, 2.2);
  const step2Geo = new THREE.BoxGeometry(2.1, 0.25, 1.6);
  const pillarGeo = new THREE.BoxGeometry(0.92, 1.75, 0.78);
  const plaqueGeo = new THREE.BoxGeometry(0.68, 0.42, 0.06);
  const shouldersGeo = new THREE.BoxGeometry(0.62, 0.34, 0.34);
  const headGeo = new THREE.SphereGeometry(0.22, 10, 8);
  geometries.push(step1Geo, step2Geo, pillarGeo, plaqueGeo, shouldersGeo, headGeo);

  const s1 = new THREE.Mesh(step1Geo, marbleMat);
  s1.position.y = 0.125;
  const s2 = new THREE.Mesh(step2Geo, marbleMat);
  s2.position.y = 0.375;
  const pillar = new THREE.Mesh(pillarGeo, marbleMat);
  pillar.position.y = 1.375;
  pillar.castShadow = true;

  const plaque = new THREE.Mesh(plaqueGeo, plaqueMat);
  plaque.position.set(0, 1.45, 0.4);

  const shoulders = new THREE.Mesh(shouldersGeo, bronzeMat);
  shoulders.position.y = 2.42;
  const head = new THREE.Mesh(headGeo, bronzeMat);
  head.position.y = 2.74;

  g.add(s1, s2, pillar, plaque, shoulders, head);
  return g;
}

// ---------------------------------------------------------------------------
// 1. OKUMUŞLAR PETROL (Fuel Station + Market + Tall LED Price Totem)
// ---------------------------------------------------------------------------

function buildOkumuslarPetrol(
  maxAnisotropy: number,
  pbr: ArchitecturalPBRLibrary,
  geometries: THREE.BufferGeometry[],
  materials: THREE.Material[],
  textures: THREE.Texture[],
  illuminatedSignMats: THREE.MeshStandardMaterial[],
  windowMats: THREE.MeshStandardMaterial[],
  nightLights: THREE.PointLight[]
): THREE.Group {
  const g = new THREE.Group();
  g.name = 'OkumuslarPetrol';

  const canopyTex = createOkumuslarCanopyTexture(maxAnisotropy);
  const marketTex = createOkumuslarMarketTexture(maxAnisotropy);
  const totemTex = createOkumuslarTotemTexture(maxAnisotropy);
  textures.push(canopyTex, marketTex, totemTex);

  const redMat = new THREE.MeshStandardMaterial({ color: 0xc8102e, roughness: 0.42 });
  const blueMat = new THREE.MeshStandardMaterial({ color: 0x0f3d7a, roughness: 0.42 });
  const whiteMat = new THREE.MeshStandardMaterial({ color: 0xf4f5f7, roughness: 0.52 });
  const darkMetalMat = new THREE.MeshStandardMaterial({ color: 0x1e293b, roughness: 0.45, metalness: 0.68 });
  const yellowMat = new THREE.MeshStandardMaterial({ color: 0xfacc15, roughness: 0.45 });

  const canopySignMat = new THREE.MeshStandardMaterial({
    color: 0xffffff,
    map: canopyTex,
    roughness: 0.35,
    emissive: new THREE.Color(0xffffff),
    emissiveMap: canopyTex,
    emissiveIntensity: 0.3,
  });
  const marketSignMat = new THREE.MeshStandardMaterial({
    color: 0xffffff,
    map: marketTex,
    roughness: 0.35,
    emissive: new THREE.Color(0xffffff),
    emissiveMap: marketTex,
    emissiveIntensity: 0.28,
  });
  const totemSignMat = new THREE.MeshStandardMaterial({
    color: 0xffffff,
    map: totemTex,
    roughness: 0.3,
    emissive: new THREE.Color(0xffffff),
    emissiveMap: totemTex,
    emissiveIntensity: 0.45,
  });
  const canopyCeilingMat = new THREE.MeshStandardMaterial({
    color: 0xf8fafc,
    emissive: new THREE.Color(0xfffbeb),
    emissiveIntensity: 0.25,
    roughness: 0.3,
  });
  const marketGlassMat = new THREE.MeshPhysicalMaterial({
    color: 0x19324e,
    roughness: 0.1,
    metalness: 0.16,
    clearcoat: 1.0,
    reflectivity: 0.9,
    emissive: new THREE.Color(0xfef08a),
    emissiveIntensity: 0.22,
  });

  materials.push(
    redMat,
    blueMat,
    whiteMat,
    darkMetalMat,
    yellowMat,
    canopySignMat,
    marketSignMat,
    totemSignMat,
    canopyCeilingMat,
    marketGlassMat
  );
  illuminatedSignMats.push(canopySignMat, marketSignMat, totemSignMat, canopyCeilingMat);
  windowMats.push(marketGlassMat);

  // Grounded contact shadow + dark textured asphalt forecourt apron + kerbstone border (+Z faces D-240)
  const shadowGeo = new THREE.PlaneGeometry(35, 27);
  shadowGeo.rotateX(-Math.PI / 2);
  const padGeo = new THREE.BoxGeometry(30, 0.32, 22);
  const kerbGeo = new THREE.BoxGeometry(30.6, 0.24, 22.6);
  const canopyRoofGeo = new THREE.BoxGeometry(22.5, 1.75, 11.2);
  const colGeo = new THREE.BoxGeometry(0.78, 5.4, 0.78);
  const colBandGeo = new THREE.BoxGeometry(0.84, 1.35, 0.84);
  const islandGeo = new THREE.BoxGeometry(1.5, 0.28, 3.6);
  const pumpBodyGeo = new THREE.BoxGeometry(0.92, 1.85, 0.56);
  const pumpTopGeo = new THREE.BoxGeometry(0.96, 0.38, 0.6);
  const hoseGeo = new THREE.TorusGeometry(0.32, 0.045, 6, 12, Math.PI * 1.2);
  const bollardGeo = new THREE.CylinderGeometry(0.09, 0.09, 0.95, 8);
  const shopGeo = new THREE.BoxGeometry(17.5, 4.6, 7.2);
  const shopSignGeo = new THREE.BoxGeometry(17.7, 1.25, 0.35);
  const shopGlassGeo = new THREE.BoxGeometry(12.8, 2.55, 0.16);
  const totemPoleGeo = new THREE.BoxGeometry(2.75, 10.2, 0.72);

  geometries.push(
    shadowGeo,
    padGeo,
    kerbGeo,
    canopyRoofGeo,
    colGeo,
    colBandGeo,
    islandGeo,
    pumpBodyGeo,
    pumpTopGeo,
    hoseGeo,
    bollardGeo,
    shopGeo,
    shopSignGeo,
    shopGlassGeo,
    totemPoleGeo
  );

  const shadow = new THREE.Mesh(shadowGeo, pbr.contactShadowMat);
  shadow.position.y = 0.08;
  const kerb = new THREE.Mesh(kerbGeo, pbr.concreteSidewalkMat);
  kerb.position.y = 0.12;
  kerb.receiveShadow = true;
  const pad = new THREE.Mesh(padGeo, pbr.parkingAsphaltMat);
  pad.position.y = 0.18;
  pad.receiveShadow = true;
  g.add(shadow, kerb, pad);

  // Wide Branded Canopy
  const canopy = new THREE.Mesh(canopyRoofGeo, [
    canopySignMat,
    canopySignMat,
    whiteMat,
    canopyCeilingMat,
    canopySignMat,
    canopySignMat,
  ]);
  canopy.position.set(0, 6.25, 2.2);
  canopy.castShadow = true;
  g.add(canopy);

  // 4 Branded Red/Blue/White Support Columns
  for (const [cx, cz] of [
    [-7.8, -1.2],
    [7.8, -1.2],
    [-7.8, 5.4],
    [7.8, 5.4],
  ]) {
    const col = new THREE.Mesh(colGeo, whiteMat);
    col.position.set(cx, 2.85, cz);
    col.castShadow = true;
    const redBand = new THREE.Mesh(colBandGeo, redMat);
    redBand.position.set(cx, 1.1, cz);
    const blueBand = new THREE.Mesh(colBandGeo, blueMat);
    blueBand.position.set(cx, 4.2, cz);
    g.add(col, redBand, blueBand);
  }

  // 4 Fuel Pump Islands with Dispensers, Hoses & Yellow Bollards
  for (const px of [-6.0, -2.0, 2.0, 6.0]) {
    const island = new THREE.Mesh(islandGeo, whiteMat);
    island.position.set(px, 0.42, 2.2);
    const pump = new THREE.Mesh(pumpBodyGeo, whiteMat);
    pump.position.set(px, 1.45, 2.2);
    pump.castShadow = true;
    const pumpTop = new THREE.Mesh(pumpTopGeo, redMat);
    pumpTop.position.set(px, 2.48, 2.2);

    const hoseL = new THREE.Mesh(hoseGeo, darkMetalMat);
    hoseL.position.set(px - 0.48, 1.5, 2.2);
    hoseL.rotation.z = Math.PI * 0.4;
    const hoseR = new THREE.Mesh(hoseGeo, darkMetalMat);
    hoseR.position.set(px + 0.48, 1.5, 2.2);
    hoseR.rotation.z = -Math.PI * 0.4;

    const b1 = new THREE.Mesh(bollardGeo, yellowMat);
    b1.position.set(px, 0.85, 0.55);
    const b2 = new THREE.Mesh(bollardGeo, yellowMat);
    b2.position.set(px, 0.85, 3.85);

    g.add(island, pump, pumpTop, hoseL, hoseR, b1, b2);
  }

  // Glass-Fronted Station Market (OKUMUŞLAR MARKET & OTO YIKAMA) with textured Anatolian stucco
  const shop = new THREE.Mesh(shopGeo, pbr.stuccoWarmMat);
  shop.position.set(0, 2.65, -7.2);
  shop.castShadow = true;
  shop.receiveShadow = true;
  const shopSign = new THREE.Mesh(shopSignGeo, [
    blueMat,
    blueMat,
    blueMat,
    blueMat,
    marketSignMat,
    blueMat,
  ]);
  shopSign.position.set(0, 4.75, -3.55);
  const shopGlass = new THREE.Mesh(shopGlassGeo, marketGlassMat);
  shopGlass.position.set(0, 2.15, -3.56);
  g.add(shop, shopSign, shopGlass);

  // Tall Highway LED Price Totem right beside the D-240 asphalt!
  // Rotated slightly toward approaching traffic (+X/-X sides readable along the highway!)
  const totem = new THREE.Mesh(totemPoleGeo, [
    darkMetalMat,
    darkMetalMat,
    redMat,
    darkMetalMat,
    totemSignMat,
    totemSignMat,
  ]);
  totem.position.set(13.2, 5.2, 9.8);
  totem.rotation.y = Math.PI * 0.38; // Faces approaching highway drivers clearly!
  totem.castShadow = true;
  g.add(totem);

  // Warm canopy PointLight (boosted at Sunset & Night)
  const canopyLight = new THREE.PointLight(0xfff4d6, 0.0, 28, 1.6);
  canopyLight.position.set(0, 5.1, 2.5);
  g.add(canopyLight);
  nightLights.push(canopyLight);

  return g;
}

// ---------------------------------------------------------------------------
// 2A. GIANT ILLUMINATED ROADSIDE BILLBOARD FOR PINAR GİYİM (YOL KENARI DEV TABELA)
// ---------------------------------------------------------------------------

function buildPinarGiyimRoadsideBillboard(
  maxAnisotropy: number,
  geometries: THREE.BufferGeometry[],
  materials: THREE.Material[],
  textures: THREE.Texture[],
  illuminatedSignMats: THREE.MeshStandardMaterial[],
  nightLights: THREE.PointLight[]
): THREE.Group {
  const g = new THREE.Group();
  g.name = 'PinarGiyimRoadsideBillboard';

  const billboardTex = createPinarGiyimBillboardTexture(maxAnisotropy);
  textures.push(billboardTex);

  const concreteMat = new THREE.MeshStandardMaterial({ color: 0x94a3b8, roughness: 0.9 });
  const steelMat = new THREE.MeshStandardMaterial({
    color: 0x1e242e,
    roughness: 0.42,
    metalness: 0.72,
  });
  const goldTrimMat = new THREE.MeshStandardMaterial({
    color: 0xe5b85b,
    roughness: 0.28,
    metalness: 0.85,
  });
  const signFaceMat = new THREE.MeshStandardMaterial({
    color: 0xffffff,
    map: billboardTex,
    roughness: 0.68,
    metalness: 0.0,
    emissive: new THREE.Color(0xffffff),
    emissiveMap: billboardTex,
    emissiveIntensity: 0.34,
  });
  const floodLampGlowMat = new THREE.MeshStandardMaterial({
    color: 0xfffbeb,
    emissive: new THREE.Color(0xfff1c1),
    emissiveIntensity: 0.85,
    roughness: 0.2,
  });

  materials.push(concreteMat, steelMat, goldTrimMat, signFaceMat, floodLampGlowMat);
  illuminatedSignMats.push(signFaceMat, floodLampGlowMat);

  const boardW = PINAR_GIYIM_BILLBOARD_CONFIG.boardWidth; // 5.6m
  const boardH = PINAR_GIYIM_BILLBOARD_CONFIG.boardHeight; // 2.8m
  const bottomY = PINAR_GIYIM_BILLBOARD_CONFIG.elevationBottom; // 3.55m
  const centerY = bottomY + boardH * 0.5; // 4.95m
  const topY = bottomY + boardH; // 6.35m

  // Concrete plinth anchored deeply enough to never float on gentle roadside slopes
  const plinthGeo = new THREE.BoxGeometry(4.5, 0.95, 1.35);
  const basePlateGeo = new THREE.BoxGeometry(0.68, 0.1, 0.68);
  const pillarGeo = new THREE.CylinderGeometry(0.2, 0.23, bottomY + 0.15, 14);
  const pillarCollarGeo = new THREE.CylinderGeometry(0.27, 0.27, 0.22, 14);
  const crossBeamGeo = new THREE.BoxGeometry(3.6, 0.18, 0.24);
  const cabinetGeo = new THREE.BoxGeometry(boardW + 0.22, boardH + 0.22, 0.34);
  const goldBarHGeo = new THREE.BoxGeometry(boardW + 0.28, 0.08, 0.39);
  const goldBarVGeo = new THREE.BoxGeometry(0.08, boardH + 0.28, 0.39);
  const faceGeo = new THREE.PlaneGeometry(boardW, boardH);
  const armVertGeo = new THREE.BoxGeometry(0.06, 0.42, 0.06);
  const armOutGeo = new THREE.BoxGeometry(0.06, 0.06, 0.86);
  const hoodGeo = new THREE.BoxGeometry(0.46, 0.11, 0.26);
  const ledStripGeo = new THREE.BoxGeometry(0.38, 0.035, 0.18);

  geometries.push(
    plinthGeo,
    basePlateGeo,
    pillarGeo,
    pillarCollarGeo,
    crossBeamGeo,
    cabinetGeo,
    goldBarHGeo,
    goldBarVGeo,
    faceGeo,
    armVertGeo,
    armOutGeo,
    hoodGeo,
    ledStripGeo
  );

  const plinth = new THREE.Mesh(plinthGeo, concreteMat);
  plinth.position.set(0, 0.08, 0);
  plinth.receiveShadow = true;
  plinth.castShadow = true;
  g.add(plinth);

  // Two sturdy dark-anthracite steel pillars with baseplates & structural collars
  for (const px of [-1.62, 1.62]) {
    const bp = new THREE.Mesh(basePlateGeo, steelMat);
    bp.position.set(px, 0.58, 0);
    const pillar = new THREE.Mesh(pillarGeo, steelMat);
    pillar.position.set(px, 0.52 + (bottomY + 0.15) * 0.5, 0);
    pillar.castShadow = true;
    const collar = new THREE.Mesh(pillarCollarGeo, goldTrimMat);
    collar.position.set(px, bottomY - 0.12, 0);
    g.add(bp, pillar, collar);
  }

  const crossBeam = new THREE.Mesh(crossBeamGeo, steelMat);
  crossBeam.position.set(0, bottomY - 0.12, 0);
  g.add(crossBeam);

  // Main double-sided sign cabinet + metallic gold perimeter trim
  const cabinet = new THREE.Mesh(cabinetGeo, steelMat);
  cabinet.position.set(0, centerY, 0);
  cabinet.castShadow = true;
  g.add(cabinet);

  const topGold = new THREE.Mesh(goldBarHGeo, goldTrimMat);
  topGold.position.set(0, topY + 0.1, 0);
  const botGold = new THREE.Mesh(goldBarHGeo, goldTrimMat);
  botGold.position.set(0, bottomY - 0.1, 0);
  const leftGold = new THREE.Mesh(goldBarVGeo, goldTrimMat);
  leftGold.position.set(-(boardW * 0.5 + 0.1), centerY, 0);
  const rightGold = new THREE.Mesh(goldBarVGeo, goldTrimMat);
  rightGold.position.set(boardW * 0.5 + 0.1, centerY, 0);
  g.add(topGold, botGold, leftGold, rightGold);

  // High-DPI Front (+Z) & Back (-Z) Sign Faces offset cleanly outside cabinet (zero Z-fighting)
  const frontFace = new THREE.Mesh(faceGeo, signFaceMat);
  frontFace.position.set(0, centerY, 0.185);
  const backFace = new THREE.Mesh(faceGeo, signFaceMat);
  backFace.position.set(0, centerY, -0.185);
  backFace.rotation.y = Math.PI;
  g.add(frontFace, backFace);

  // 3 Overhanging Miniature Dark-Metal LED Floodlight Arms on Front & 3 on Back (overall height ~7.45m)
  for (const side of [-1, 1] as const) {
    for (const fx of [-1.85, 0, 1.85]) {
      const armV = new THREE.Mesh(armVertGeo, steelMat);
      armV.position.set(fx, topY + 0.3, side * 0.1);
      const armOut = new THREE.Mesh(armOutGeo, steelMat);
      armOut.position.set(fx, topY + 0.48, side * 0.5);
      armOut.rotation.x = side * -0.14;

      const hood = new THREE.Mesh(hoodGeo, steelMat);
      hood.position.set(fx, topY + 0.41, side * 0.9);
      hood.rotation.x = side * 0.52;

      const led = new THREE.Mesh(ledStripGeo, floodLampGlowMat);
      led.position.set(fx, topY + 0.35, side * 0.87);
      led.rotation.x = side * 0.52;

      g.add(armV, armOut, hood, led);
    }
  }

  // Dedicated warm billboard accent PointLight (glows dramatically in Sunset & Night Drive)
  const billboardLight = new THREE.PointLight(0xfff1c1, 0.0, 16, 2.0);
  billboardLight.position.set(0, topY + 0.55, 2.3);
  g.add(billboardLight);
  nightLights.push(billboardLight);

  return g;
}

// ---------------------------------------------------------------------------
// 2B. PINAR GİYİM (Upgraded Flagship Aslanapa Boutique & 2-Story Town Building)
// ---------------------------------------------------------------------------

function buildPinarGiyim(
  maxAnisotropy: number,
  pbr: ArchitecturalPBRLibrary,
  geometries: THREE.BufferGeometry[],
  materials: THREE.Material[],
  textures: THREE.Texture[],
  illuminatedSignMats: THREE.MeshStandardMaterial[],
  _windowMats: THREE.MeshStandardMaterial[],
  nightLights: THREE.PointLight[]
): THREE.Group {
  const g = new THREE.Group();
  g.name = 'PinarGiyim';

  const fasciaTex = createPinarGiyimFasciaTexture(maxAnisotropy);
  const roundBladeTex = createPinarRoundBladeTexture(maxAnisotropy);
  const windowDecalTex = createPinarWindowDecalTexture(maxAnisotropy);
  const awningTex = createStripedAwningTexture(maxAnisotropy);
  textures.push(fasciaTex, roundBladeTex, windowDecalTex, awningTex);

  const darkFrameMat = new THREE.MeshStandardMaterial({ color: 0x0f172a, roughness: 0.42, metalness: 0.62 });
  const goldAccentMat = new THREE.MeshStandardMaterial({ color: 0xe5b85b, roughness: 0.28, metalness: 0.84 });
  const woodPodiumMat = new THREE.MeshStandardMaterial({ color: 0x8b5a2b, roughness: 0.72 });
  const interiorBackMat = new THREE.MeshStandardMaterial({
    color: 0xfff8e7,
    emissive: new THREE.Color(0xfde68a),
    emissiveIntensity: 0.52,
    roughness: 0.68,
  });
  const storefrontGlassMat = new THREE.MeshPhysicalMaterial({
    color: 0xdbeafe,
    roughness: 0.06,
    metalness: 0.12,
    clearcoat: 1.0,
    reflectivity: 0.92,
    transparent: true,
    opacity: 0.34,
  });
  const windowDecalMat = new THREE.MeshStandardMaterial({
    color: 0xffffff,
    map: windowDecalTex,
    transparent: true,
    opacity: 0.84,
    roughness: 0.25,
    emissive: new THREE.Color(0xfffbeb),
    emissiveMap: windowDecalTex,
    emissiveIntensity: 0.24,
    depthWrite: false,
  });
  const fasciaMat = new THREE.MeshStandardMaterial({
    color: 0xffffff,
    map: fasciaTex,
    roughness: 0.32,
    emissive: new THREE.Color(0xffffff),
    emissiveMap: fasciaTex,
    emissiveIntensity: 0.36,
  });
  const roundBladeMat = new THREE.MeshStandardMaterial({
    color: 0xffffff,
    map: roundBladeTex,
    roughness: 0.3,
    emissive: new THREE.Color(0xffffff),
    emissiveMap: roundBladeTex,
    emissiveIntensity: 0.4,
  });
  const awningMat = new THREE.MeshStandardMaterial({
    color: 0xffffff,
    map: awningTex,
    roughness: 0.72,
  });

  const rackColors = [0x1e3a5f, 0x9f1239, 0xb45309, 0x115e59];
  const rackMats = rackColors.map((c) => new THREE.MeshStandardMaterial({ color: c, roughness: 0.62 }));
  const mannequinDressMats = [
    new THREE.MeshStandardMaterial({ color: 0x1e293b, roughness: 0.55 }),
    new THREE.MeshStandardMaterial({ color: 0x881337, roughness: 0.55 }),
    new THREE.MeshStandardMaterial({ color: 0xd6b78c, roughness: 0.58 }),
  ];

  materials.push(
    darkFrameMat,
    goldAccentMat,
    woodPodiumMat,
    interiorBackMat,
    storefrontGlassMat,
    windowDecalMat,
    fasciaMat,
    roundBladeMat,
    awningMat,
    ...rackMats,
    ...mannequinDressMats
  );
  illuminatedSignMats.push(fasciaMat, roundBladeMat, interiorBackMat, windowDecalMat);

  // Grounded contact shadow + dark asphalt parking apron + tiled concrete sidewalk (+Z faces Aslanapa Boulevard)
  const shadowGeo = new THREE.PlaneGeometry(22.5, 19.5);
  shadowGeo.rotateX(-Math.PI / 2);
  const parkingApronGeo = new THREE.BoxGeometry(19.5, 0.16, 16.8);
  const sidewalkGeo = new THREE.BoxGeometry(16.8, 0.3, 13.8);
  const upperBodyGeo = new THREE.BoxGeometry(14.2, 4.7, 9.6);
  const groundBackGeo = new THREE.BoxGeometry(14.2, 3.85, 7.6);
  const eaveTrimGeo = new THREE.BoxGeometry(14.9, 0.24, 10.3);
  const roofGeo = new THREE.ConeGeometry(14.8 * 0.72, 2.55, 4);
  roofGeo.rotateY(Math.PI / 4);
  roofGeo.scale(1, 1, 10.2 / 14.8);

  // Enlarged Full-Width Backlit Storefront Fascia (14.4m wide x 1.95m tall)
  const fasciaGeo = new THREE.BoxGeometry(14.4, 1.95, 0.48);
  const fasciaTrimGeo = new THREE.BoxGeometry(14.52, 0.08, 0.54);
  const awningGeo = new THREE.BoxGeometry(13.8, 0.16, 1.75);
  const glassGeo = new THREE.PlaneGeometry(12.4, 3.05);
  const decalGeo = new THREE.PlaneGeometry(1.75, 1.75);
  const mullionGeo = new THREE.BoxGeometry(0.16, 3.45, 0.22);
  const rackGeo = new THREE.BoxGeometry(1.75, 1.38, 0.5);
  const railBarGeo = new THREE.CylinderGeometry(0.03, 0.03, 2.0, 8);
  railBarGeo.rotateZ(Math.PI / 2);
  const podiumGeo = new THREE.CylinderGeometry(0.55, 0.62, 0.24, 14);
  const torsoGeo = new THREE.CylinderGeometry(0.18, 0.26, 1.25, 10);
  const headGeo = new THREE.SphereGeometry(0.14, 10, 8);

  // Double-Sided Glowing Round Projecting Blade Sign (radius 0.88m)
  const roundBladeRimGeo = new THREE.CylinderGeometry(0.92, 0.92, 0.2, 28);
  roundBladeRimGeo.rotateZ(Math.PI / 2);
  const roundBladeFaceGeo = new THREE.CircleGeometry(0.86, 28);
  const bracketGeo = new THREE.BoxGeometry(0.12, 0.12, 1.35);

  const upperWinGeo = new THREE.BoxGeometry(1.5, 1.75, 0.16);
  const balconyFloorGeo = new THREE.BoxGeometry(3.2, 0.2, 1.15);
  const balconyRailGeo = new THREE.BoxGeometry(3.2, 0.85, 0.08);

  geometries.push(
    shadowGeo,
    parkingApronGeo,
    sidewalkGeo,
    upperBodyGeo,
    groundBackGeo,
    eaveTrimGeo,
    roofGeo,
    fasciaGeo,
    fasciaTrimGeo,
    awningGeo,
    glassGeo,
    decalGeo,
    mullionGeo,
    rackGeo,
    railBarGeo,
    podiumGeo,
    torsoGeo,
    headGeo,
    roundBladeRimGeo,
    roundBladeFaceGeo,
    bracketGeo,
    upperWinGeo,
    balconyFloorGeo,
    balconyRailGeo
  );

  const shadow = new THREE.Mesh(shadowGeo, pbr.contactShadowMat);
  shadow.position.set(0, 0.07, 1.2);
  const parkingApron = new THREE.Mesh(parkingApronGeo, pbr.parkingAsphaltMat);
  parkingApron.position.set(0, 0.08, 1.9);
  parkingApron.receiveShadow = true;
  const sidewalk = new THREE.Mesh(sidewalkGeo, pbr.concreteSidewalkMat);
  sidewalk.position.set(0, 0.16, 1.2);
  sidewalk.receiveShadow = true;

  // Ground-floor recessed warm boutique interior + 2nd floor textured Anatolian stucco residential story
  const groundBack = new THREE.Mesh(groundBackGeo, pbr.stuccoWarmMat);
  groundBack.position.set(0, 2.18, -1.0);
  groundBack.castShadow = true;
  groundBack.receiveShadow = true;

  const interiorWall = new THREE.Mesh(new THREE.PlaneGeometry(12.8, 3.25), interiorBackMat);
  geometries.push(interiorWall.geometry);
  interiorWall.position.set(0, 2.0, 2.84);

  // Stylish boutique clothing rails & dressed display mannequins on podiums behind the glass
  rackMats.forEach((rm, idx) => {
    const rx = -4.2 + idx * 2.8;
    const rack = new THREE.Mesh(rackGeo, rm);
    rack.position.set(rx, 1.15, 3.35);
    const bar = new THREE.Mesh(railBarGeo, goldAccentMat);
    bar.position.set(rx, 1.92, 3.35);
    g.add(rack, bar);
  });

  const mannequinSlots = [-4.0, 0.0, 4.0];
  mannequinSlots.forEach((mx, idx) => {
    const pod = new THREE.Mesh(podiumGeo, woodPodiumMat);
    pod.position.set(mx, 0.4, 4.18);
    const torso = new THREE.Mesh(torsoGeo, mannequinDressMats[idx % mannequinDressMats.length]);
    torso.position.set(mx, 1.15, 4.18);
    const head = new THREE.Mesh(headGeo, pbr.stuccoWarmMat);
    head.position.set(mx, 1.94, 4.18);
    g.add(pod, torso, head);
  });

  // Panoramic storefront glass + dark mullions + frosted gold-white PINAR GİYİM window decals
  const glass = new THREE.Mesh(glassGeo, storefrontGlassMat);
  glass.position.set(0, 1.96, 4.78);
  for (const fx of [-6.2, -2.1, 2.1, 6.2]) {
    const mul = new THREE.Mesh(mullionGeo, darkFrameMat);
    mul.position.set(fx, 1.96, 4.78);
    g.add(mul);
  }
  for (const dx of [-4.15, 4.15]) {
    const decal = new THREE.Mesh(decalGeo, windowDecalMat);
    decal.position.set(dx, 2.05, 4.83);
    decal.renderOrder = 2;
    g.add(decal);
  }

  // Second story + eave cornice + ribbed terracotta kiremit roof
  const upperBody = new THREE.Mesh(upperBodyGeo, pbr.stuccoWarmMat);
  upperBody.position.set(0, 6.75, 0);
  upperBody.castShadow = true;
  upperBody.receiveShadow = true;
  const eaveTrim = new THREE.Mesh(eaveTrimGeo, darkFrameMat);
  eaveTrim.position.set(0, 9.15, 0);
  const roof = new THREE.Mesh(roofGeo, pbr.terracottaRoofMat);
  roof.position.set(0, 10.42, 0);
  roof.castShadow = true;
  roof.receiveShadow = true;

  // Upper residential reflective multi-pane windows & 2 balconies positioned cleanly above fascia
  for (const bx of [-3.8, 3.8]) {
    const bf = new THREE.Mesh(balconyFloorGeo, pbr.concreteSidewalkMat);
    bf.position.set(bx, 5.95, 5.3);
    const br = new THREE.Mesh(balconyRailGeo, goldAccentMat);
    br.position.set(bx, 6.4, 5.84);
    g.add(bf, br);
  }
  for (const wx of [-4.4, -1.5, 1.5, 4.4]) {
    const uw = new THREE.Mesh(upperWinGeo, pbr.windowGlassMat);
    uw.position.set(wx, 7.35, 4.84);
    g.add(uw);
  }

  // Enlarged Full-Width Backlit Storefront Fascia (PINAR GİYİM + Custom Gold "P" Hanger Emblem)
  const fascia = new THREE.Mesh(fasciaGeo, [
    darkFrameMat,
    darkFrameMat,
    darkFrameMat,
    darkFrameMat,
    fasciaMat,
    darkFrameMat,
  ]);
  fascia.position.set(0, 4.55, 5.04);
  const fasciaTopGold = new THREE.Mesh(fasciaTrimGeo, goldAccentMat);
  fasciaTopGold.position.set(0, 5.54, 5.05);
  const fasciaBotGold = new THREE.Mesh(fasciaTrimGeo, goldAccentMat);
  fasciaBotGold.position.set(0, 3.56, 5.05);

  // Matching Deep-Navy & Champagne-Gold Striped Boutique Awning
  const awning = new THREE.Mesh(awningGeo, awningMat);
  awning.position.set(0, 3.35, 5.65);
  awning.rotation.x = 0.28;
  awning.castShadow = true;

  // Double-Sided Glowing Round Projecting Blade Sign mounted perpendicular above sidewalk!
  const bladeGroup = new THREE.Group();
  bladeGroup.position.set(6.85, 4.65, 6.32);

  const bladeRim = new THREE.Mesh(roundBladeRimGeo, darkFrameMat);
  bladeRim.castShadow = true;
  const bladeFaceRight = new THREE.Mesh(roundBladeFaceGeo, roundBladeMat);
  bladeFaceRight.position.x = 0.112;
  bladeFaceRight.rotation.y = Math.PI / 2;
  const bladeFaceLeft = new THREE.Mesh(roundBladeFaceGeo, roundBladeMat);
  bladeFaceLeft.position.x = -0.112;
  bladeFaceLeft.rotation.y = -Math.PI / 2;
  const brTop = new THREE.Mesh(bracketGeo, darkFrameMat);
  brTop.position.set(0, 0.44, -0.82);
  const brBot = new THREE.Mesh(bracketGeo, darkFrameMat);
  brBot.position.set(0, -0.44, -0.82);
  bladeGroup.add(bladeRim, bladeFaceRight, bladeFaceLeft, brTop, brBot);

  // Warm boutique storefront glow light
  const shopLight = new THREE.PointLight(0xffedd5, 0.0, 20, 1.65);
  shopLight.position.set(0, 3.3, 6.4);
  g.add(shopLight);
  nightLights.push(shopLight);

  g.add(
    shadow,
    parkingApron,
    sidewalk,
    groundBack,
    interiorWall,
    glass,
    upperBody,
    eaveTrim,
    roof,
    fascia,
    fasciaTopGold,
    fasciaBotGold,
    awning,
    bladeGroup
  );
  return g;
}

// ---------------------------------------------------------------------------
// 3. ESENLER İNŞAAT (Construction Materials Warehouse & Outdoor Stock Yard)
// ---------------------------------------------------------------------------

function buildEsenlerInsaat(
  maxAnisotropy: number,
  pbr: ArchitecturalPBRLibrary,
  geometries: THREE.BufferGeometry[],
  materials: THREE.Material[],
  textures: THREE.Texture[],
  illuminatedSignMats: THREE.MeshStandardMaterial[],
  _windowMats: THREE.MeshStandardMaterial[]
): THREE.Group {
  const g = new THREE.Group();
  g.name = 'EsenlerInsaat';

  const signTex = createEsenlerInsaatTexture(maxAnisotropy);
  const brickTex = createBrickPalletTexture(maxAnisotropy);
  textures.push(signTex, brickTex);

  const gravelMat = new THREE.MeshStandardMaterial({ color: 0x8f8a7d, roughness: 0.96 });
  const sidingAccentMat = new THREE.MeshStandardMaterial({ color: 0x1e3a8a, roughness: 0.55 });
  const fencePostMat = new THREE.MeshStandardMaterial({ color: 0x475569, roughness: 0.5, metalness: 0.7 });
  const wireMeshMat = new THREE.MeshStandardMaterial({
    color: 0x94a3b8,
    roughness: 0.5,
    metalness: 0.6,
    transparent: true,
    opacity: 0.35,
    side: THREE.DoubleSide,
  });
  const brickMat = new THREE.MeshStandardMaterial({ color: 0xffffff, map: brickTex, roughness: 0.92 });
  const woodMat = new THREE.MeshStandardMaterial({ color: 0xb4844c, roughness: 0.88 });
  const cementMat = new THREE.MeshStandardMaterial({ color: 0xcbd5e1, roughness: 0.94 });
  const sandMat = new THREE.MeshStandardMaterial({ color: 0xd6b779, roughness: 0.98 });
  const gravelPileMat = new THREE.MeshStandardMaterial({ color: 0x6b7280, roughness: 0.98 });
  const pvcOrangeMat = new THREE.MeshStandardMaterial({ color: 0xea580c, roughness: 0.38 });
  const signMat = new THREE.MeshStandardMaterial({
    color: 0xffffff,
    map: signTex,
    roughness: 0.35,
    emissive: new THREE.Color(0xffffff),
    emissiveMap: signTex,
    emissiveIntensity: 0.28,
  });

  materials.push(
    gravelMat,
    sidingAccentMat,
    fencePostMat,
    wireMeshMat,
    brickMat,
    woodMat,
    cementMat,
    sandMat,
    gravelPileMat,
    pvcOrangeMat,
    signMat
  );
  illuminatedSignMats.push(signMat);

  // Open-air gravel materials yard pad + grounded shadow (+Z faces the road)
  const shadowGeo = new THREE.PlaneGeometry(36, 28);
  shadowGeo.rotateX(-Math.PI / 2);
  const yardGeo = new THREE.BoxGeometry(32, 0.3, 24);
  const warehouseGeo = new THREE.BoxGeometry(20, 6.4, 10.5);
  const roofGeo = new THREE.BoxGeometry(21.4, 0.42, 11.8);
  const roofSignGeo = new THREE.BoxGeometry(18.5, 2.4, 0.32);
  const gateSignGeo = new THREE.BoxGeometry(10.8, 1.7, 0.26);
  const gatePillarGeo = new THREE.BoxGeometry(0.42, 5.2, 0.42);
  const rollDoorGeo = new THREE.BoxGeometry(4.4, 4.2, 0.2);
  const officeWinGeo = new THREE.BoxGeometry(4.8, 2.2, 0.16);
  const palletWoodGeo = new THREE.BoxGeometry(1.7, 0.18, 1.5);
  const brickStackGeo = new THREE.BoxGeometry(1.55, 1.45, 1.35);
  const cementSackGeo = new THREE.BoxGeometry(1.5, 0.34, 1.3);
  const moundGeo = new THREE.ConeGeometry(3.2, 2.2, 12);
  const pipeGeo = new THREE.CylinderGeometry(0.14, 0.14, 5.2, 8);
  pipeGeo.rotateZ(Math.PI / 2);
  const timberGeo = new THREE.BoxGeometry(5.0, 0.36, 0.36);

  geometries.push(
    shadowGeo,
    yardGeo,
    warehouseGeo,
    roofGeo,
    roofSignGeo,
    gateSignGeo,
    gatePillarGeo,
    rollDoorGeo,
    officeWinGeo,
    palletWoodGeo,
    brickStackGeo,
    cementSackGeo,
    moundGeo,
    pipeGeo,
    timberGeo
  );

  const shadow = new THREE.Mesh(shadowGeo, pbr.contactShadowMat);
  shadow.position.y = 0.08;
  const yard = new THREE.Mesh(yardGeo, gravelMat);
  yard.position.y = 0.15;
  yard.receiveShadow = true;
  g.add(shadow, yard);

  // Warehouse / Showroom Building with textured plaster & ribbed corrugated metal roof/doors
  const wh = new THREE.Mesh(warehouseGeo, pbr.stuccoCreamMat);
  wh.position.set(-3.5, 3.4, -5.8);
  wh.castShadow = true;
  wh.receiveShadow = true;
  const whRoof = new THREE.Mesh(roofGeo, pbr.corrugatedMetalMat);
  whRoof.position.set(-3.5, 6.75, -5.8);
  whRoof.rotation.x = 0.06;
  whRoof.castShadow = true;

  // Warehouse corrugated roll-up loading doors & reflective showroom window
  const door1 = new THREE.Mesh(rollDoorGeo, pbr.corrugatedMetalMat);
  door1.position.set(-9.0, 2.3, -0.5);
  const door2 = new THREE.Mesh(rollDoorGeo, pbr.corrugatedMetalMat);
  door2.position.set(-3.6, 2.3, -0.5);
  const showroomWin = new THREE.Mesh(officeWinGeo, pbr.windowGlassMat);
  showroomWin.position.set(2.8, 2.4, -0.5);

  // Huge bold rooftop industrial signboard (ESENLER İNŞAAT)
  const roofSign = new THREE.Mesh(roofSignGeo, [
    sidingAccentMat,
    sidingAccentMat,
    sidingAccentMat,
    sidingAccentMat,
    signMat,
    signMat,
  ]);
  roofSign.position.set(-3.5, 8.15, -0.6);
  roofSign.castShadow = true;
  g.add(wh, whRoof, door1, door2, showroomWin, roofSign);

  // Roadside Entrance Gate Arch with ESENLER İNŞAAT Banner
  const gpL = new THREE.Mesh(gatePillarGeo, fencePostMat);
  gpL.position.set(-5.6, 2.6, 11.4);
  const gpR = new THREE.Mesh(gatePillarGeo, fencePostMat);
  gpR.position.set(5.6, 2.6, 11.4);
  const gateSign = new THREE.Mesh(gateSignGeo, [
    sidingAccentMat,
    sidingAccentMat,
    sidingAccentMat,
    sidingAccentMat,
    signMat,
    signMat,
  ]);
  gateSign.position.set(0, 4.95, 11.4);
  g.add(gpL, gpR, gateSign);

  // Wire-mesh yard perimeter fencing (left, right, and front flanking segments)
  const sideFenceGeo = new THREE.PlaneGeometry(23.2, 2.2);
  const frontFenceGeo = new THREE.PlaneGeometry(10.0, 2.2);
  geometries.push(sideFenceGeo, frontFenceGeo);

  const fLeft = new THREE.Mesh(sideFenceGeo, wireMeshMat);
  fLeft.position.set(-15.8, 1.3, 0);
  fLeft.rotation.y = Math.PI / 2;
  const fRight = new THREE.Mesh(sideFenceGeo, wireMeshMat);
  fRight.position.set(15.8, 1.3, 0);
  fRight.rotation.y = Math.PI / 2;
  const fFrontL = new THREE.Mesh(frontFenceGeo, wireMeshMat);
  fFrontL.position.set(-10.8, 1.3, 11.4);
  const fFrontR = new THREE.Mesh(frontFenceGeo, wireMeshMat);
  fFrontR.position.set(10.8, 1.3, 11.4);
  g.add(fLeft, fRight, fFrontL, fFrontR);

  // 4 Terracotta Red Brick Pallets (Tuğla)
  for (let i = 0; i < 4; i++) {
    const bx = -12.8 + (i % 2) * 2.2;
    const bz = 3.2 + Math.floor(i / 2) * 2.4;
    const pal = new THREE.Mesh(palletWoodGeo, woodMat);
    pal.position.set(bx, 0.39, bz);
    const bricks = new THREE.Mesh(brickStackGeo, brickMat);
    bricks.position.set(bx, 1.2, bz);
    bricks.castShadow = true;
    g.add(pal, bricks);
  }

  // 3 Grey Cement Sack Pallets (Çimento)
  for (let i = 0; i < 3; i++) {
    const cx = -6.8 + i * 2.1;
    const cz = 5.4;
    const pal = new THREE.Mesh(palletWoodGeo, woodMat);
    pal.position.set(cx, 0.39, cz);
    g.add(pal);
    for (let layer = 0; layer < 3; layer++) {
      const sack = new THREE.Mesh(cementSackGeo, cementMat);
      sack.position.set(cx, 0.66 + layer * 0.35, cz);
      g.add(sack);
    }
  }

  // Sand & Gravel Mounds (Kum & Çakıl)
  const sandMound = new THREE.Mesh(moundGeo, sandMat);
  sandMound.position.set(11.0, 1.35, -3.5);
  sandMound.castShadow = true;
  const gravelMound = new THREE.Mesh(moundGeo, gravelPileMat);
  gravelMound.position.set(11.0, 1.35, 3.0);
  gravelMound.scale.set(0.92, 0.85, 0.92);
  g.add(sandMound, gravelMound);

  // Stacked Orange PVC Pipes & Timber Beams
  for (let row = 0; row < 3; row++) {
    for (let col = 0; col < 3 - row; col++) {
      const pipe = new THREE.Mesh(pipeGeo, pvcOrangeMat);
      pipe.position.set(10.2, 0.55 + row * 0.28, 7.6 + col * 0.32 + row * 0.16);
      g.add(pipe);
    }
  }
  for (let layer = 0; layer < 3; layer++) {
    for (let col = 0; col < 3; col++) {
      const beam = new THREE.Mesh(timberGeo, woodMat);
      beam.position.set(3.2, 0.52 + layer * 0.38, 6.2 + col * 0.44);
      g.add(beam);
    }
  }

  return g;
}

// ---------------------------------------------------------------------------
// 4–6. AUTHENTIC TURKISH MEB SCHOOL COMPLEX BUILDER
// ---------------------------------------------------------------------------

interface SchoolBuildConfig {
  name: string;
  signTitle: string;
  variant: 'highschool' | 'middleschool' | 'primary';
  floors: number;
  width: number;
  depth: number;
  wallHex: number;
  accentHex: number;
  hasBasketballHoops?: boolean;
  hasPerimeterPines?: boolean;
}

function buildMebSchoolComplex(
  cfg: SchoolBuildConfig,
  flagTex: THREE.CanvasTexture,
  maxAnisotropy: number,
  pbr: ArchitecturalPBRLibrary,
  geometries: THREE.BufferGeometry[],
  materials: THREE.Material[],
  textures: THREE.Texture[],
  illuminatedSignMats: THREE.MeshStandardMaterial[],
  _windowMats: THREE.MeshStandardMaterial[],
  animatedFlags: AnimatedFlagEntry[],
  flagPhase: number
): THREE.Group {
  const g = new THREE.Group();
  g.name = cfg.name;

  const mebSignTex = createMebSchoolSignTexture(cfg.signTitle, maxAnisotropy);
  const yardTex = createSchoolCourtyardTexture(cfg.variant, maxAnisotropy);
  textures.push(mebSignTex, yardTex);

  const wallMat = pbr.createTintedStuccoMaterial(cfg.wallHex);
  const accentMat = new THREE.MeshStandardMaterial({ color: cfg.accentHex, roughness: 0.72 });
  const yardMat = new THREE.MeshStandardMaterial({ color: 0xffffff, map: yardTex, roughness: 0.92 });
  const ironMat = new THREE.MeshStandardMaterial({ color: 0x1e293b, roughness: 0.42, metalness: 0.78 });
  const mebRedMat = new THREE.MeshStandardMaterial({ color: 0xc8102e, roughness: 0.45 });
  const mebSignMat = new THREE.MeshStandardMaterial({
    color: 0xffffff,
    map: mebSignTex,
    roughness: 0.36,
    emissive: new THREE.Color(0xffffff),
    emissiveMap: mebSignTex,
    emissiveIntensity: 0.24,
  });

  materials.push(accentMat, yardMat, ironMat, mebRedMat, mebSignMat);
  illuminatedSignMats.push(mebSignMat);

  const yardW = cfg.width + 11;
  const yardD = cfg.depth + 16;
  const buildingH = cfg.floors * 3.25 + 0.8;

  // Grounded shadow + Paved Concrete Courtyard with kerbstone edges (+Z faces the road)
  const shadowGeo = new THREE.PlaneGeometry(yardW + 5, yardD + 5);
  shadowGeo.rotateX(-Math.PI / 2);
  const yardGeo = new THREE.BoxGeometry(yardW, 0.3, yardD);
  const yardOverlayGeo = new THREE.PlaneGeometry(yardW - 2.4, 12.0);
  yardOverlayGeo.rotateX(-Math.PI / 2);
  geometries.push(shadowGeo, yardGeo, yardOverlayGeo);

  const shadow = new THREE.Mesh(shadowGeo, pbr.contactShadowMat);
  shadow.position.y = 0.08;
  const yardPad = new THREE.Mesh(yardGeo, pbr.concreteSidewalkMat);
  yardPad.position.y = 0.15;
  yardPad.receiveShadow = true;
  const yardMarkings = new THREE.Mesh(yardOverlayGeo, yardMat);
  yardMarkings.position.set(0, 0.32, 4.2);
  yardMarkings.receiveShadow = true;
  g.add(shadow, yardPad, yardMarkings);

  // Main School Building seated toward the rear of the courtyard (-Z)
  const bZ = -yardD * 0.5 + cfg.depth * 0.5 + 1.8;
  const plinthGeo = new THREE.BoxGeometry(cfg.width + 0.5, 1.15, cfg.depth + 0.5);
  const bodyGeo = new THREE.BoxGeometry(cfg.width, buildingH, cfg.depth);
  const corniceGeo = new THREE.BoxGeometry(cfg.width + 0.85, 0.26, cfg.depth + 0.85);
  const roofH = Math.min(3.6, Math.max(2.2, cfg.width * 0.14));
  const roofGeo = new THREE.ConeGeometry(Math.max(cfg.width, cfg.depth) * 0.75, roofH, 4);
  roofGeo.rotateY(Math.PI / 4);
  roofGeo.scale(cfg.width / Math.max(cfg.width, cfg.depth), 1, cfg.depth / Math.max(cfg.width, cfg.depth));
  const porticoGeo = new THREE.BoxGeometry(5.6, 0.45, 2.4);
  const stepsGeo = new THREE.BoxGeometry(5.2, 0.9, 1.8);
  const entryDoorGeo = new THREE.BoxGeometry(2.6, 2.5, 0.2);
  const winGeo = new THREE.BoxGeometry(1.48, 1.62, 0.14);
  const fasciaSignGeo = new THREE.BoxGeometry(Math.min(14.5, cfg.width * 0.74), 1.9, 0.25);

  geometries.push(
    plinthGeo,
    bodyGeo,
    corniceGeo,
    roofGeo,
    porticoGeo,
    stepsGeo,
    entryDoorGeo,
    winGeo,
    fasciaSignGeo
  );

  const plinth = new THREE.Mesh(plinthGeo, pbr.stonePlinthMat);
  plinth.position.set(0, 0.58, bZ);
  plinth.receiveShadow = true;
  const body = new THREE.Mesh(bodyGeo, wallMat);
  body.position.set(0, 1.15 + buildingH * 0.5, bZ);
  body.castShadow = true;
  body.receiveShadow = true;

  const cornice = new THREE.Mesh(corniceGeo, ironMat);
  cornice.position.set(0, 1.15 + buildingH + 0.08, bZ);

  const roof = new THREE.Mesh(roofGeo, pbr.terracottaRoofMat);
  roof.position.set(0, 1.15 + buildingH + roofH * 0.5, bZ);
  roof.castShadow = true;
  roof.receiveShadow = true;

  // Entrance staircase, official accent portico & double door
  const steps = new THREE.Mesh(stepsGeo, pbr.stonePlinthMat);
  steps.position.set(0, 0.65, bZ + cfg.depth * 0.5 + 0.9);
  const portico = new THREE.Mesh(porticoGeo, accentMat);
  portico.position.set(0, 4.15, bZ + cfg.depth * 0.5 + 1.1);
  const entryDoor = new THREE.Mesh(entryDoorGeo, ironMat);
  entryDoor.position.set(0, 2.35, bZ + cfg.depth * 0.5 + 0.08);
  g.add(plinth, body, cornice, roof, steps, portico, entryDoor);

  // Reflective Multi-Pane Classroom Window Grid with PVC Mullions
  const cols = Math.max(4, Math.floor(cfg.width / 2.9));
  for (let f = 0; f < cfg.floors; f++) {
    const wy = 2.85 + f * 3.15;
    for (let c = 0; c < cols; c++) {
      const wx = -cfg.width * 0.5 + ((c + 0.5) / cols) * cfg.width;
      if (f === 0 && Math.abs(wx) < 2.2) continue;
      const wf = new THREE.Mesh(winGeo, pbr.windowGlassMat);
      wf.position.set(wx, wy, bZ + cfg.depth * 0.5 + 0.05);
      const wb = new THREE.Mesh(winGeo, pbr.windowGlassMat);
      wb.position.set(wx, wy, bZ - cfg.depth * 0.5 - 0.05);
      g.add(wf, wb);
    }
  }

  // Upper Building Roofline MEB Signboard
  const roofSign = new THREE.Mesh(fasciaSignGeo, [
    mebRedMat,
    mebRedMat,
    mebRedMat,
    mebRedMat,
    mebSignMat,
    mebRedMat,
  ]);
  roofSign.position.set(0, 1.15 + buildingH + 0.45, bZ + cfg.depth * 0.5 + 0.25);
  g.add(roofSign);

  // Front Perimeter Garden Wall + Wrought-Iron Fence + Official MEB Entrance Gate Arch!
  const frontZ = yardD * 0.5 - 0.35;
  const halfGate = 3.4;
  const sideWallLen = (yardW - halfGate * 2) * 0.5;

  const lowWallGeo = new THREE.BoxGeometry(sideWallLen, 1.0, 0.42);
  const fenceBarGeo = new THREE.BoxGeometry(sideWallLen, 0.95, 0.1);
  const gatePillarGeo = new THREE.BoxGeometry(0.65, 4.6, 0.65);
  const gateSignGeo = new THREE.BoxGeometry(9.6, 1.75, 0.28);
  geometries.push(lowWallGeo, fenceBarGeo, gatePillarGeo, gateSignGeo);

  for (const sSign of [-1, 1]) {
    const cx = sSign * (halfGate + sideWallLen * 0.5);
    const lw = new THREE.Mesh(lowWallGeo, pbr.stuccoCreamMat);
    lw.position.set(cx, 0.65, frontZ);
    const fb = new THREE.Mesh(fenceBarGeo, ironMat);
    fb.position.set(cx, 1.55, frontZ);
    g.add(lw, fb);

    const pillar = new THREE.Mesh(gatePillarGeo, pbr.stuccoCreamMat);
    pillar.position.set(sSign * halfGate, 2.35, frontZ);
    pillar.castShadow = true;
    g.add(pillar);
  }

  // Bold Crimson MEB Entrance Gate Sign (readable right at street level!)
  const gateArchSign = new THREE.Mesh(gateSignGeo, [
    mebRedMat,
    mebRedMat,
    mebRedMat,
    mebRedMat,
    mebSignMat,
    mebSignMat,
  ]);
  gateArchSign.position.set(0, 4.75, frontZ);
  gateArchSign.castShadow = true;
  g.add(gateArchSign);

  // Atatürk Bust Pedestal & Animated Waving Turkish Flag in Courtyard
  const bust = createAtaturkBustPedestal(geometries, materials);
  bust.position.set(-4.2, 0.3, 4.6);
  g.add(bust);

  const flag = createAnimatedFlagpole(flagTex, 11.5, 3.6, 2.4, geometries, materials, animatedFlags, flagPhase);
  flag.position.set(yardW * 0.5 - 5.5, 0.3, 5.4);
  g.add(flag);

  // Optional Basketball Hoops (Aslanapa Anadolu Lisesi)
  if (cfg.hasBasketballHoops) {
    const hoopPoleGeo = new THREE.CylinderGeometry(0.08, 0.09, 3.6, 8);
    const backboardGeo = new THREE.BoxGeometry(0.12, 1.15, 1.75);
    const rimGeo = new THREE.TorusGeometry(0.28, 0.035, 6, 12);
    rimGeo.rotateX(Math.PI / 2);
    geometries.push(hoopPoleGeo, backboardGeo, rimGeo);

    const boardMat = new THREE.MeshStandardMaterial({ color: 0xf8fafc, roughness: 0.4 });
    const rimMat = new THREE.MeshStandardMaterial({ color: 0xea580c, roughness: 0.4 });
    materials.push(boardMat, rimMat);

    for (const side of [-1, 1]) {
      const hx = side * (yardW * 0.5 - 3.6);
      const hp = new THREE.Mesh(hoopPoleGeo, ironMat);
      hp.position.set(hx, 2.1, 4.2);
      const bb = new THREE.Mesh(backboardGeo, boardMat);
      bb.position.set(hx - side * 0.35, 3.55, 4.2);
      const rim = new THREE.Mesh(rimGeo, rimMat);
      rim.position.set(hx - side * 0.72, 3.22, 4.2);
      g.add(hp, bb, rim);
    }
  }

  // Naturalistic Organic Perimeter Pine Trees (Şehit Ramazan Yel Ortaokulu)
  if (cfg.hasPerimeterPines) {
    const trunkGeo = new THREE.CylinderGeometry(0.14, 0.24, 3.4, 7);
    const boughCardGeo = new THREE.PlaneGeometry(2.85, 2.15);
    const boughTopGeo = new THREE.PlaneGeometry(2.35, 2.35);
    boughTopGeo.rotateX(-Math.PI / 2);
    geometries.push(trunkGeo, boughCardGeo, boughTopGeo);

    for (const [tx, tz] of [
      [-yardW * 0.5 + 2.0, frontZ - 1.8],
      [yardW * 0.5 - 2.0, frontZ - 1.8],
      [-yardW * 0.5 + 2.0, 1.5],
      [yardW * 0.5 - 2.0, 1.5],
    ]) {
      const tr = new THREE.Mesh(trunkGeo, pbr.barkMat);
      tr.position.set(tx, 1.8, tz);
      tr.castShadow = true;
      g.add(tr);

      for (let tier = 0; tier < 3; tier++) {
        const y = 3.0 + tier * 1.25;
        const sc = 1.0 - tier * 0.18;
        const cap = new THREE.Mesh(boughTopGeo, pbr.pineFoliageMat);
        cap.position.set(tx, y, tz);
        cap.scale.setScalar(sc);
        cap.rotation.y = tier * 0.9;
        g.add(cap);

        for (let k = 0; k < 2; k++) {
          const card = new THREE.Mesh(boughCardGeo, pbr.pineFoliageMat);
          card.position.set(tx, y + 0.1, tz);
          card.rotation.y = k * (Math.PI / 2) + tier * 0.5;
          card.scale.setScalar(sc);
          card.castShadow = true;
          g.add(card);
        }
      }
    }
  }

  return g;
}

// ---------------------------------------------------------------------------
// Public Master Builder
// ---------------------------------------------------------------------------

/**
 * Builds and places all 6 authentic Aslanapa businesses & MEB schools along the road spline
 * with exact road-facing alignment, ground leveling, animated school flags, and Sunset/Night glow.
 */
export function buildAslanapaLandmarks(
  spline: RoadSpline,
  maxAnisotropy: number,
  pbr: ArchitecturalPBRLibrary
): BuiltAslanapaLandmarks {
  const group = new THREE.Group();
  group.name = 'AslanapaLocalLandmarks';

  const geometries: THREE.BufferGeometry[] = [];
  const materials: THREE.Material[] = [];
  const textures: THREE.Texture[] = [];
  const illuminatedSignMats: THREE.MeshStandardMaterial[] = [];
  const windowMats: THREE.MeshStandardMaterial[] = [];
  const nightLights: THREE.PointLight[] = [];
  const animatedFlags: AnimatedFlagEntry[] = [];
  const pois: PlacedLandmarkPOI[] = [];

  const flagTex = createFlagTexture(maxAnisotropy);
  textures.push(flagTex);

  for (let i = 0; i < ASLANAPA_LANDMARKS.length; i++) {
    const def = ASLANAPA_LANDMARKS[i];
    const pose = spline.getInterpolatedPose(def.t);
    const sideSign = def.side === 'right' ? 1 : -1;
    const dist = pose.width * 0.5 + def.offsetFromEdge;

    const wx = pose.position.x + pose.right.x * dist * sideSign;
    const wz = pose.position.z + pose.right.z * dist * sideSign;
    // Align landmark pad cleanly with road/terrain elevation so front gate sits flush
    const terrainY = spline.getTerrainHeightAt(wx, wz);
    const wy = Math.min(pose.position.y, terrainY + 0.15);

    // Exact road-facing yaw so local +Z points directly toward the asphalt!
    const rotY = Math.atan2(-pose.right.x * sideSign, -pose.right.z * sideSign);

    let complex: THREE.Group | null = null;
    switch (def.id) {
      case 'okumuslar-petrol':
        complex = buildOkumuslarPetrol(
          maxAnisotropy,
          pbr,
          geometries,
          materials,
          textures,
          illuminatedSignMats,
          windowMats,
          nightLights
        );
        break;
      case 'pinar-giyim': {
        complex = buildPinarGiyim(
          maxAnisotropy,
          pbr,
          geometries,
          materials,
          textures,
          illuminatedSignMats,
          windowMats,
          nightLights
        );

        // Place the giant double-sided illuminated PINAR GİYİM roadside billboard
        // right beside the right shoulder ~20m upstream of the storefront, angled 18° toward oncoming traffic!
        const bbT = (def.t + PINAR_GIYIM_BILLBOARD_CONFIG.tOffset + 1) % 1;
        const bbPose = spline.getInterpolatedPose(bbT);
        const bbDist = bbPose.width * 0.5 + PINAR_GIYIM_BILLBOARD_CONFIG.offsetFromEdge;
        const bbX = bbPose.position.x + bbPose.right.x * bbDist * sideSign;
        const bbZ = bbPose.position.z + bbPose.right.z * bbDist * sideSign;
        const bbTerrainY = spline.getTerrainHeightAt(bbX, bbZ);
        const bbY = Math.min(bbPose.position.y, bbTerrainY + 0.12);

        // Face oncoming traffic (-tangent) angled 18° inward toward road centerline (-right * sideSign)
        const ang = PINAR_GIYIM_BILLBOARD_CONFIG.inwardAngleRad;
        const faceX = -bbPose.tangent.x * Math.cos(ang) - bbPose.right.x * sideSign * Math.sin(ang);
        const faceZ = -bbPose.tangent.z * Math.cos(ang) - bbPose.right.z * sideSign * Math.sin(ang);
        const bbRotY = Math.atan2(faceX, faceZ);

        const billboard = buildPinarGiyimRoadsideBillboard(
          maxAnisotropy,
          geometries,
          materials,
          textures,
          illuminatedSignMats,
          nightLights
        );
        billboard.position.set(bbX, bbY - 0.05, bbZ);
        billboard.rotation.y = bbRotY;
        group.add(billboard);
        break;
      }
      case 'esenler-insaat':
        complex = buildEsenlerInsaat(
          maxAnisotropy,
          pbr,
          geometries,
          materials,
          textures,
          illuminatedSignMats,
          windowMats
        );
        break;
      case 'aslanapa-anadolu-lisesi':
        complex = buildMebSchoolComplex(
          {
            name: 'AslanapaAnadoluLisesi',
            signTitle: 'ASLANAPA ANADOLU LİSESİ',
            variant: 'highschool',
            floors: 3,
            width: 24,
            depth: 11.5,
            wallHex: 0xf4ede1,
            accentHex: 0x991b1b,
            hasBasketballHoops: true,
          },
          flagTex,
          maxAnisotropy,
          pbr,
          geometries,
          materials,
          textures,
          illuminatedSignMats,
          windowMats,
          animatedFlags,
          i * 1.1
        );
        break;
      case 'sehit-ramazan-yel-ortaokulu':
        complex = buildMebSchoolComplex(
          {
            name: 'SehitRamazanYelOrtaokulu',
            signTitle: 'ŞEHİT RAMAZAN YEL ORTAOKULU',
            variant: 'middleschool',
            floors: 3,
            width: 21,
            depth: 10.5,
            wallHex: 0xefe6d5,
            accentHex: 0x1e40af,
            hasPerimeterPines: true,
          },
          flagTex,
          maxAnisotropy,
          pbr,
          geometries,
          materials,
          textures,
          illuminatedSignMats,
          windowMats,
          animatedFlags,
          i * 1.1
        );
        break;
      case 'aslanapa-ilkokulu':
        complex = buildMebSchoolComplex(
          {
            name: 'AslanapaIlkokulu',
            signTitle: 'ASLANAPA İLKOKULU',
            variant: 'primary',
            floors: 2,
            width: 19,
            depth: 10.0,
            wallHex: 0xfdf6e3,
            accentHex: 0xea580c,
          },
          flagTex,
          maxAnisotropy,
          pbr,
          geometries,
          materials,
          textures,
          illuminatedSignMats,
          windowMats,
          animatedFlags,
          i * 1.1
        );
        break;
      default:
        continue;
    }

    if (!complex) continue;

    complex.position.set(wx, wy - 0.08, wz);
    complex.rotation.y = rotY;
    group.add(complex);

    pois.push({
      id: def.id,
      name: def.name,
      shortLabel: def.shortLabel,
      subtitle: def.subtitle,
      category: def.category,
      t: def.t,
      x: wx,
      z: wz,
      exclusionRadius: def.exclusionRadius,
    });
  }

  return {
    group,
    pois,
    update: (elapsed: number) => {
      for (const f of animatedFlags) {
        for (let i = 0; i < f.posAttr.count; i++) {
          const x = f.origX[i];
          const wave = Math.sin(x * 1.6 - elapsed * 4.4 + f.phase) * 0.11 * (x / f.width);
          f.posAttr.setZ(i, wave);
        }
        f.posAttr.needsUpdate = true;
      }
    },
    setLightingMode: (tod: TimeOfDay) => {
      const signEmissive = tod === 'night' ? 0.95 : tod === 'sunset' ? 0.58 : 0.24;
      const winEmissive = tod === 'night' ? 0.88 : tod === 'sunset' ? 0.42 : 0.1;
      const pointIntensity = tod === 'night' ? 28.0 : tod === 'sunset' ? 12.0 : 0.0;

      for (const m of illuminatedSignMats) m.emissiveIntensity = signEmissive;
      for (const m of windowMats) m.emissiveIntensity = winEmissive;
      for (const l of nightLights) l.intensity = pointIntensity;
    },
    dispose: () => {
      for (const g of geometries) g.dispose();
      for (const m of materials) m.dispose();
      for (const t of textures) t.dispose();
    },
  };
}
