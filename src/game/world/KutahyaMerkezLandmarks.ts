import * as THREE from 'three';
import { TimeOfDay } from '../config/constants';
import { KUTAHYA_LANDMARKS } from '../config/kutahyaMerkezData';
import { RoadSpline } from '../physics/RoadSpline';
import { BuiltAslanapaLandmarks, PlacedLandmarkPOI } from './AslanapaLandmarks';
import { ArchitecturalPBRLibrary } from './ProceduralPBRMaterials';

const SIGN_FONT = '"Inter", "Plus Jakarta Sans", "Segoe UI", Arial, sans-serif';

interface AnimatedFlagEntry {
  posAttr: THREE.BufferAttribute;
  origX: Float32Array;
  width: number;
  phase: number;
}

// ---------------------------------------------------------------------------
// High-DPI Canvas2D Kütahya Çini Ceramic & Signage Texture Generators
// ---------------------------------------------------------------------------

function createFlagTexture(maxAnisotropy: number): THREE.CanvasTexture {
  const c = document.createElement('canvas');
  c.width = 512;
  c.height = 340;
  const ctx = c.getContext('2d')!;

  ctx.fillStyle = '#e30a17';
  ctx.fillRect(0, 0, 512, 340);

  ctx.fillStyle = '#ffffff';
  ctx.beginPath();
  ctx.arc(190, 170, 82, 0, Math.PI * 2);
  ctx.fill();
  ctx.fillStyle = '#e30a17';
  ctx.beginPath();
  ctx.arc(212, 170, 66, 0, Math.PI * 2);
  ctx.fill();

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

/**
 * Generates an authentic glazed Kütahya Çini ceramic surface texture with cobalt blue,
 * turquoise Ottoman rumi medallions, crimson Kütahya tulips, carnations, and gold rim bands.
 */
function createKutahyaCiniVaseTexture(maxAnisotropy: number): THREE.CanvasTexture {
  const w = 1024;
  const h = 1024;
  const c = document.createElement('canvas');
  c.width = w;
  c.height = h;
  const ctx = c.getContext('2d')!;

  // Warm glazed porcelain ivory base
  const baseGrad = ctx.createLinearGradient(0, 0, 0, h);
  baseGrad.addColorStop(0, '#f8fafc');
  baseGrad.addColorStop(0.5, '#fefdf8');
  baseGrad.addColorStop(1, '#f1f5f9');
  ctx.fillStyle = baseGrad;
  ctx.fillRect(0, 0, w, h);

  // Rich cobalt & turquoise neck and foot bands (V=0 is bottom, V=1 is top in LatheGeometry)
  const drawOrnamentalBand = (y0: number, bh: number, bg: string, accent: string) => {
    ctx.fillStyle = bg;
    ctx.fillRect(0, y0, w, bh);
    ctx.fillStyle = '#eab308';
    ctx.fillRect(0, y0, w, 6);
    ctx.fillRect(0, y0 + bh - 6, w, 6);

    // Repeating Ottoman geometric diamond & palmette frieze
    const count = 16;
    const step = w / count;
    for (let i = 0; i < count; i++) {
      const cx = (i + 0.5) * step;
      const cy = y0 + bh * 0.5;
      ctx.fillStyle = accent;
      ctx.beginPath();
      ctx.moveTo(cx, cy - bh * 0.34);
      ctx.lineTo(cx + step * 0.32, cy);
      ctx.lineTo(cx, cy + bh * 0.34);
      ctx.lineTo(cx - step * 0.32, cy);
      ctx.closePath();
      ctx.fill();

      ctx.fillStyle = '#fefdf8';
      ctx.beginPath();
      ctx.arc(cx, cy, bh * 0.13, 0, Math.PI * 2);
      ctx.fill();
    }
  };

  drawOrnamentalBand(0, 128, '#0c4a6e', '#22d3ee');
  drawOrnamentalBand(134, 62, '#1e3a8a', '#38bdf8');
  drawOrnamentalBand(830, 64, '#1e3a8a', '#38bdf8');
  drawOrnamentalBand(900, 124, '#0c4a6e', '#22d3ee');

  // Subtle turquoise lattice grid across the main vase belly
  ctx.strokeStyle = 'rgba(14, 116, 144, 0.22)';
  ctx.lineWidth = 3;
  for (let i = -8; i < 20; i++) {
    ctx.beginPath();
    ctx.moveTo(i * 96, 200);
    ctx.lineTo(i * 96 + 420, 824);
    ctx.stroke();
    ctx.beginPath();
    ctx.moveTo(i * 96 + 420, 200);
    ctx.lineTo(i * 96, 824);
    ctx.stroke();
  }

  // 8 Grand Kütahya Turquoise-Cobalt Medallions with Crimson Ottoman Tulips around the belly
  const medallions = 8;
  const step = w / medallions;
  for (let i = 0; i < medallions; i++) {
    const cx = (i + 0.5) * step;
    const cy = 512;

    // Outer cobalt pointed cartouche
    ctx.fillStyle = '#1d4ed8';
    ctx.beginPath();
    ctx.moveTo(cx, cy - 235);
    ctx.bezierCurveTo(cx + 68, cy - 125, cx + 68, cy + 125, cx, cy + 235);
    ctx.bezierCurveTo(cx - 68, cy + 125, cx - 68, cy - 125, cx, cy - 235);
    ctx.closePath();
    ctx.fill();

    // Inner turquoise border
    ctx.strokeStyle = '#06b6d4';
    ctx.lineWidth = 8;
    ctx.stroke();

    // White porcelain inner cartouche
    ctx.fillStyle = '#fefdf8';
    ctx.beginPath();
    ctx.moveTo(cx, cy - 192);
    ctx.bezierCurveTo(cx + 48, cy - 98, cx + 48, cy + 98, cx, cy + 192);
    ctx.bezierCurveTo(cx - 48, cy + 98, cx - 48, cy - 98, cx, cy - 192);
    ctx.closePath();
    ctx.fill();

    // Green curving Ottoman saz stem & leaves
    ctx.strokeStyle = '#0d9488';
    ctx.lineWidth = 7;
    ctx.beginPath();
    ctx.moveTo(cx, cy + 150);
    ctx.quadraticCurveTo(cx - 14, cy + 40, cx, cy - 30);
    ctx.stroke();

    // Stylized Crimson Kütahya Tulip Blossom (Lale)
    ctx.fillStyle = '#dc2626';
    ctx.beginPath();
    ctx.moveTo(cx, cy - 148);
    ctx.bezierCurveTo(cx + 34, cy - 98, cx + 32, cy - 28, cx, cy - 10);
    ctx.bezierCurveTo(cx - 32, cy - 28, cx - 34, cy - 98, cx, cy - 148);
    ctx.closePath();
    ctx.fill();

    // Flanking turquoise tulip petals
    ctx.fillStyle = '#0891b2';
    ctx.beginPath();
    ctx.moveTo(cx - 24, cy - 122);
    ctx.quadraticCurveTo(cx - 42, cy - 52, cx - 6, cy - 12);
    ctx.lineTo(cx - 10, cy - 68);
    ctx.closePath();
    ctx.fill();

    ctx.beginPath();
    ctx.moveTo(cx + 24, cy - 122);
    ctx.quadraticCurveTo(cx + 42, cy - 52, cx + 6, cy - 12);
    ctx.lineTo(cx + 10, cy - 68);
    ctx.closePath();
    ctx.fill();

    // Lower turquoise rosette flower
    ctx.fillStyle = '#06b6d4';
    for (let p = 0; p < 6; p++) {
      const a = (p / 6) * Math.PI * 2;
      ctx.beginPath();
      ctx.arc(cx + Math.cos(a) * 18, cy + 72 + Math.sin(a) * 18, 12, 0, Math.PI * 2);
      ctx.fill();
    }
    ctx.fillStyle = '#dc2626';
    ctx.beginPath();
    ctx.arc(cx, cy + 72, 11, 0, Math.PI * 2);
    ctx.fill();
  }

  const tex = new THREE.CanvasTexture(c);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.wrapS = THREE.RepeatWrapping;
  tex.wrapT = THREE.ClampToEdgeWrapping;
  tex.anisotropy = maxAnisotropy;
  return tex;
}

/**
 * Circular hand-painted Kütahya ceramic plate (Çini Tabak) texture for Çiniciler Çarşısı displays.
 */
function createCiniPlateTexture(maxAnisotropy: number, accentHex: string): THREE.CanvasTexture {
  const c = document.createElement('canvas');
  c.width = 512;
  c.height = 512;
  const ctx = c.getContext('2d')!;

  ctx.fillStyle = '#f8fafc';
  ctx.fillRect(0, 0, 512, 512);

  // Outer cobalt rim
  ctx.beginPath();
  ctx.arc(256, 256, 244, 0, Math.PI * 2);
  ctx.fillStyle = '#1e3a8a';
  ctx.fill();

  ctx.beginPath();
  ctx.arc(256, 256, 206, 0, Math.PI * 2);
  ctx.fillStyle = '#fefdf8';
  ctx.fill();

  // Radial turquoise petals
  const petals = 12;
  for (let i = 0; i < petals; i++) {
    const a = (i / petals) * Math.PI * 2;
    ctx.save();
    ctx.translate(256, 256);
    ctx.rotate(a);
    ctx.fillStyle = i % 2 === 0 ? '#06b6d4' : accentHex;
    ctx.beginPath();
    ctx.moveTo(0, -45);
    ctx.bezierCurveTo(28, -110, 26, -172, 0, -195);
    ctx.bezierCurveTo(-26, -172, -28, -110, 0, -45);
    ctx.closePath();
    ctx.fill();
    ctx.restore();
  }

  // Center rosette
  ctx.beginPath();
  ctx.arc(256, 256, 54, 0, Math.PI * 2);
  ctx.fillStyle = '#1d4ed8';
  ctx.fill();
  ctx.beginPath();
  ctx.arc(256, 256, 28, 0, Math.PI * 2);
  ctx.fillStyle = '#dc2626';
  ctx.fill();

  const tex = new THREE.CanvasTexture(c);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.anisotropy = maxAnisotropy;
  return tex;
}

function createSignBannerTexture(
  title: string,
  subtitle: string,
  bgHex: string,
  borderHex: string,
  titleHex: string,
  subHex: string,
  maxAnisotropy: number
): THREE.CanvasTexture {
  const c = document.createElement('canvas');
  c.width = 1024;
  c.height = 256;
  const ctx = c.getContext('2d')!;

  ctx.fillStyle = bgHex;
  ctx.fillRect(0, 0, 1024, 256);

  ctx.strokeStyle = borderHex;
  ctx.lineWidth = 10;
  ctx.strokeRect(14, 14, 996, 228);
  ctx.lineWidth = 3;
  ctx.strokeRect(28, 28, 968, 200);

  ctx.fillStyle = titleHex;
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  const titleSize = title.length > 28 ? 50 : title.length > 22 ? 60 : 72;
  ctx.font = `900 ${titleSize}px ${SIGN_FONT}`;
  ctx.fillText(title, 512, 104);

  ctx.fillStyle = subHex;
  ctx.font = `700 32px ${SIGN_FONT}`;
  ctx.fillText(subtitle, 512, 184);

  const tex = new THREE.CanvasTexture(c);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.anisotropy = maxAnisotropy;
  return tex;
}

function createCinikentTotemTexture(maxAnisotropy: number): THREE.CanvasTexture {
  const c = document.createElement('canvas');
  c.width = 512;
  c.height = 1024;
  const ctx = c.getContext('2d')!;

  ctx.fillStyle = '#082f49';
  ctx.fillRect(0, 0, 512, 1024);

  ctx.fillStyle = '#0284c7';
  ctx.fillRect(16, 16, 480, 210);
  ctx.strokeStyle = '#e0f2fe';
  ctx.lineWidth = 8;
  ctx.strokeRect(20, 20, 472, 202);

  ctx.fillStyle = '#ffffff';
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  ctx.font = `900 54px ${SIGN_FONT}`;
  ctx.fillText('ÇİNİKENT', 256, 90);
  ctx.fillStyle = '#fde047';
  ctx.font = `800 48px ${SIGN_FONT}`;
  ctx.fillText('AKARYAKIT', 256, 164);

  const rows = [
    { label: 'BENZİN', price: '44.60 ₺', color: '#4ade80' },
    { label: 'MOTORİN', price: '43.75 ₺', color: '#fbbf24' },
    { label: 'OTO GAZ / LPG', price: '25.10 ₺', color: '#38bdf8' },
  ];

  rows.forEach((row, idx) => {
    const y0 = 260 + idx * 204;
    ctx.fillStyle = '#0c4a6e';
    ctx.fillRect(28, y0, 456, 62);
    ctx.fillStyle = '#ffffff';
    ctx.font = `700 34px ${SIGN_FONT}`;
    ctx.fillText(row.label, 256, y0 + 32);

    ctx.fillStyle = '#05080f';
    ctx.fillRect(28, y0 + 66, 456, 114);
    ctx.strokeStyle = '#38bdf8';
    ctx.lineWidth = 3;
    ctx.strokeRect(28, y0 + 66, 456, 114);

    ctx.fillStyle = row.color;
    ctx.font = 'bold 68px "JetBrains Mono", monospace';
    ctx.fillText(row.price, 256, y0 + 126);
  });

  ctx.fillStyle = '#0ea5e9';
  ctx.fillRect(28, 886, 456, 108);
  ctx.fillStyle = '#082f49';
  ctx.font = `900 32px ${SIGN_FONT}`;
  ctx.fillText('ÇİNİ MARKET • 7/24', 256, 924);
  ctx.fillStyle = '#ffffff';
  ctx.font = `700 28px ${SIGN_FONT}`;
  ctx.fillText('D-650 KÜTAHYA', 256, 968);

  const tex = new THREE.CanvasTexture(c);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.anisotropy = maxAnisotropy;
  return tex;
}

// ---------------------------------------------------------------------------
// Shared Animated Flagpole Builder
// ---------------------------------------------------------------------------

function addAnimatedTurkishFlag(
  parent: THREE.Group,
  x: number,
  y: number,
  z: number,
  poleHeight: number,
  flagW: number,
  flagH: number,
  flagTex: THREE.CanvasTexture,
  geometries: THREE.BufferGeometry[],
  materials: THREE.Material[],
  animatedFlags: AnimatedFlagEntry[],
  phase: number
): void {
  const poleGeo = new THREE.CylinderGeometry(0.08, 0.13, poleHeight, 8);
  const clothGeo = new THREE.PlaneGeometry(flagW, flagH, 10, 5);
  clothGeo.translate(flagW * 0.5, 0, 0);
  geometries.push(poleGeo, clothGeo);

  const poleMat = new THREE.MeshStandardMaterial({ color: 0xe2e8f0, roughness: 0.28, metalness: 0.85 });
  const clothMat = new THREE.MeshStandardMaterial({
    color: 0xffffff,
    map: flagTex,
    roughness: 0.62,
    side: THREE.DoubleSide,
  });
  materials.push(poleMat, clothMat);

  const pole = new THREE.Mesh(poleGeo, poleMat);
  pole.position.set(x, y + poleHeight * 0.5, z);
  pole.castShadow = true;

  const cloth = new THREE.Mesh(clothGeo, clothMat);
  cloth.position.set(x + 0.08, y + poleHeight - flagH * 0.55, z);
  cloth.rotation.y = 0.25;

  const posAttr = clothGeo.attributes.position as THREE.BufferAttribute;
  const origX = new Float32Array(posAttr.count);
  for (let i = 0; i < posAttr.count; i++) origX[i] = posAttr.getX(i);
  animatedFlags.push({ posAttr, origX, width: flagW, phase });

  parent.add(pole, cloth);
}

// ---------------------------------------------------------------------------
// 1. Kütahya Çinili Vazo (Zafer Meydanı Monument & Fountain)
// ---------------------------------------------------------------------------

function buildCiniliVazoMonument(
  maxAnisotropy: number,
  pbr: ArchitecturalPBRLibrary,
  geometries: THREE.BufferGeometry[],
  materials: THREE.Material[],
  textures: THREE.Texture[],
  illuminatedSignMats: THREE.MeshStandardMaterial[],
  nightLights: THREE.PointLight[]
): THREE.Group {
  const g = new THREE.Group();
  g.name = 'KutahyaCiniliVazo';

  const vaseTex = createKutahyaCiniVaseTexture(maxAnisotropy);
  const plaqueTex = createSignBannerTexture(
    'KÜTAHYA ÇİNİLİ VAZO',
    'ZAFER MEYDANI  •  ÇİNİNİN BAŞKENTİ  •  43',
    '#0c4a6e',
    '#38bdf8',
    '#ffffff',
    '#fde047',
    maxAnisotropy
  );
  textures.push(vaseTex, plaqueTex);

  const marbleMat = new THREE.MeshStandardMaterial({
    color: 0xedeae2,
    roughness: 0.34,
    metalness: 0.05,
  });
  const waterMat = new THREE.MeshPhysicalMaterial({
    color: 0x06b6d4,
    emissive: new THREE.Color(0x0891b2),
    emissiveIntensity: 0.28,
    roughness: 0.12,
    metalness: 0.05,
    clearcoat: 1.0,
    clearcoatRoughness: 0.06,
    transparent: true,
    opacity: 0.88,
  });
  const jetMat = new THREE.MeshBasicMaterial({
    color: 0xe0f2fe,
    transparent: true,
    opacity: 0.55,
  });
  const vaseMat = new THREE.MeshPhysicalMaterial({
    color: 0xffffff,
    map: vaseTex,
    roughness: 0.14,
    metalness: 0.04,
    clearcoat: 1.0,
    clearcoatRoughness: 0.07,
  });
  const goldTrimMat = new THREE.MeshStandardMaterial({
    color: 0xf59e0b,
    roughness: 0.24,
    metalness: 0.86,
  });
  const plaqueMat = new THREE.MeshStandardMaterial({
    color: 0xffffff,
    map: plaqueTex,
    emissive: new THREE.Color(0xffffff),
    emissiveMap: plaqueTex,
    emissiveIntensity: 0.28,
    roughness: 0.35,
  });
  materials.push(marbleMat, waterMat, jetMat, vaseMat, goldTrimMat, plaqueMat);
  illuminatedSignMats.push(plaqueMat);

  // Travertine circular plaza apron
  const plazaGeo = new THREE.CylinderGeometry(10.2, 10.6, 0.26, 16);
  geometries.push(plazaGeo);
  const plaza = new THREE.Mesh(plazaGeo, pbr.concreteSidewalkMat);
  plaza.position.y = 0.13;
  plaza.receiveShadow = true;
  g.add(plaza);

  // Lower octagonal marble fountain pool wall & turquoise water
  const outerRimGeo = new THREE.CylinderGeometry(6.8, 7.1, 0.95, 8);
  const waterGeo = new THREE.CylinderGeometry(6.25, 6.25, 0.78, 8);
  const midTierGeo = new THREE.CylinderGeometry(3.2, 3.6, 1.55, 8);
  const pedestalGeo = new THREE.CylinderGeometry(2.05, 2.35, 1.15, 16);
  geometries.push(outerRimGeo, waterGeo, midTierGeo, pedestalGeo);

  const outerRim = new THREE.Mesh(outerRimGeo, marbleMat);
  outerRim.position.y = 0.72;
  outerRim.castShadow = true;
  outerRim.receiveShadow = true;

  const water = new THREE.Mesh(waterGeo, waterMat);
  water.position.y = 0.88;

  const midTier = new THREE.Mesh(midTierGeo, marbleMat);
  midTier.position.y = 1.65;
  midTier.castShadow = true;

  const pedestal = new THREE.Mesh(pedestalGeo, pbr.stonePlinthMat);
  pedestal.position.y = 2.75;
  pedestal.castShadow = true;

  g.add(outerRim, water, midTier, pedestal);

  // 8 Fountain water jet plumes arcing around the vase
  const jetGeo = new THREE.CylinderGeometry(0.05, 0.16, 2.1, 6);
  geometries.push(jetGeo);
  for (let i = 0; i < 8; i++) {
    const a = (i / 8) * Math.PI * 2;
    const jet = new THREE.Mesh(jetGeo, jetMat);
    jet.position.set(Math.cos(a) * 4.5, 1.85, Math.sin(a) * 4.5);
    jet.rotation.z = Math.cos(a) * 0.28;
    jet.rotation.x = -Math.sin(a) * 0.28;
    g.add(jet);
  }

  // Sculpted 7.8m tall monumental Kütahya Çinili Vazo via LatheGeometry (y = 3.2 .. 11.0)
  const profile: THREE.Vector2[] = [
    new THREE.Vector2(0.0, 0.0),
    new THREE.Vector2(1.48, 0.0),
    new THREE.Vector2(1.56, 0.35),
    new THREE.Vector2(1.18, 0.78),
    new THREE.Vector2(1.32, 1.35),
    new THREE.Vector2(2.12, 2.45),
    new THREE.Vector2(2.58, 3.55),
    new THREE.Vector2(2.52, 4.45),
    new THREE.Vector2(1.98, 5.25),
    new THREE.Vector2(1.16, 5.95),
    new THREE.Vector2(0.92, 6.45),
    new THREE.Vector2(1.06, 6.95),
    new THREE.Vector2(1.46, 7.45),
    new THREE.Vector2(1.58, 7.75),
    new THREE.Vector2(1.36, 7.82),
    new THREE.Vector2(0.95, 7.35),
    new THREE.Vector2(0.0, 7.25),
  ];
  const vaseGeo = new THREE.LatheGeometry(profile, 36);
  geometries.push(vaseGeo);
  const vase = new THREE.Mesh(vaseGeo, vaseMat);
  vase.position.y = 3.25;
  vase.castShadow = true;
  vase.receiveShadow = true;
  g.add(vase);

  // Sculpted golden neck collar & upper lip ring
  const collarGeo = new THREE.TorusGeometry(0.96, 0.09, 10, 28);
  collarGeo.rotateX(Math.PI / 2);
  const rimGeo = new THREE.TorusGeometry(1.54, 0.08, 10, 28);
  rimGeo.rotateX(Math.PI / 2);
  geometries.push(collarGeo, rimGeo);
  const collar = new THREE.Mesh(collarGeo, goldTrimMat);
  collar.position.y = 3.25 + 6.45;
  const rim = new THREE.Mesh(rimGeo, goldTrimMat);
  rim.position.y = 3.25 + 7.74;
  g.add(collar, rim);

  // Illuminated Zafer Meydanı monument plaque facing the road (+Z)
  const plaqueBaseGeo = new THREE.BoxGeometry(5.8, 1.55, 0.24);
  geometries.push(plaqueBaseGeo);
  const plaque = new THREE.Mesh(plaqueBaseGeo, [
    marbleMat,
    marbleMat,
    marbleMat,
    marbleMat,
    plaqueMat,
    marbleMat,
  ]);
  plaque.position.set(0, 1.25, 7.25);
  plaque.castShadow = true;
  g.add(plaque);

  // Night architectural turquoise uplight illuminating the porcelain vase
  const uplight = new THREE.PointLight(0x38bdf8, 0, 34, 1.4);
  uplight.position.set(0, 5.2, 4.2);
  g.add(uplight);
  nightLights.push(uplight);

  return g;
}

// ---------------------------------------------------------------------------
// 2. Tarihi Kütahya Lisesi (1890 Historic Stone School Building)
// ---------------------------------------------------------------------------

function buildTarihiKutahyaLisesi(
  flagTex: THREE.CanvasTexture,
  maxAnisotropy: number,
  pbr: ArchitecturalPBRLibrary,
  geometries: THREE.BufferGeometry[],
  materials: THREE.Material[],
  textures: THREE.Texture[],
  illuminatedSignMats: THREE.MeshStandardMaterial[],
  animatedFlags: AnimatedFlagEntry[],
  phase: number
): THREE.Group {
  const g = new THREE.Group();
  g.name = 'TarihiKutahyaLisesi';

  const mebTex = createSignBannerTexture(
    'TARİHİ KÜTAHYA LİSESİ (1890)',
    'T.C. MİLLÎ EĞİTİM BAKANLIĞI  •  TAŞ MEKTEP',
    '#c8102e',
    '#ffffff',
    '#ffffff',
    '#fde047',
    maxAnisotropy
  );
  textures.push(mebTex);

  const stoneFacadeMat = pbr.createTintedStuccoMaterial(0xe5cfa8);
  const trimStoneMat = new THREE.MeshStandardMaterial({ color: 0xd6c7b2, roughness: 0.78 });
  const signMat = new THREE.MeshStandardMaterial({
    color: 0xffffff,
    map: mebTex,
    emissive: new THREE.Color(0xffffff),
    emissiveMap: mebTex,
    emissiveIntensity: 0.24,
    roughness: 0.35,
  });
  const ironMat = new THREE.MeshStandardMaterial({ color: 0x1e293b, roughness: 0.45, metalness: 0.72 });
  materials.push(stoneFacadeMat, trimStoneMat, signMat, ironMat);
  illuminatedSignMats.push(signMat);

  // Courtyard paving apron
  const yardGeo = new THREE.BoxGeometry(28, 0.24, 21);
  const plinthGeo = new THREE.BoxGeometry(22.8, 1.5, 12.2);
  const bodyGeo = new THREE.BoxGeometry(22.0, 9.2, 11.4);
  const porticoGeo = new THREE.BoxGeometry(8.2, 9.8, 2.2);
  const roofGeo = new THREE.ConeGeometry(16.6, 3.6, 4);
  roofGeo.rotateY(Math.PI / 4);
  roofGeo.scale(1.0, 1.0, 0.56);
  const pedimentGeo = new THREE.ConeGeometry(5.6, 2.2, 3);
  pedimentGeo.rotateY(Math.PI / 2);
  pedimentGeo.scale(0.18, 1.0, 1.0);
  const signGeo = new THREE.BoxGeometry(10.6, 1.85, 0.24);
  const winGeo = new THREE.BoxGeometry(1.45, 2.25, 0.16);
  const fenceGeo = new THREE.BoxGeometry(11.0, 1.15, 0.35);

  geometries.push(
    yardGeo,
    plinthGeo,
    bodyGeo,
    porticoGeo,
    roofGeo,
    pedimentGeo,
    signGeo,
    winGeo,
    fenceGeo
  );

  const yard = new THREE.Mesh(yardGeo, pbr.concreteSidewalkMat);
  yard.position.set(0, 0.12, 1.5);
  yard.receiveShadow = true;

  const plinth = new THREE.Mesh(plinthGeo, pbr.stonePlinthMat);
  plinth.position.set(0, 0.9, -2.2);
  plinth.castShadow = true;

  const body = new THREE.Mesh(bodyGeo, stoneFacadeMat);
  body.position.set(0, 6.2, -2.2);
  body.castShadow = true;
  body.receiveShadow = true;

  const portico = new THREE.Mesh(porticoGeo, trimStoneMat);
  portico.position.set(0, 6.4, 3.9);
  portico.castShadow = true;

  const roof = new THREE.Mesh(roofGeo, pbr.terracottaRoofMat);
  roof.position.set(0, 12.5, -2.2);
  roof.castShadow = true;

  const pediment = new THREE.Mesh(pedimentGeo, trimStoneMat);
  pediment.position.set(0, 12.2, 4.9);

  const sign = new THREE.Mesh(signGeo, [ironMat, ironMat, ironMat, ironMat, signMat, ironMat]);
  sign.position.set(0, 10.6, 5.15);

  g.add(yard, plinth, body, portico, roof, pediment, sign);

  // Neoclassical tall arched rows of windows (2 floors x 7 columns)
  for (let f = 0; f < 2; f++) {
    const wy = 3.6 + f * 3.8;
    for (let c = -3; c <= 3; c++) {
      if (f === 0 && c === 0) continue; // Main entrance door
      const win = new THREE.Mesh(winGeo, pbr.windowGlassMat);
      win.position.set(c * 2.9, wy, Math.abs(c) <= 1 ? 5.05 : 3.55);
      g.add(win);
    }
  }

  // Front courtyard perimeter wall flanking gate
  const fenceL = new THREE.Mesh(fenceGeo, pbr.stonePlinthMat);
  fenceL.position.set(-8.4, 0.72, 10.2);
  const fenceR = new THREE.Mesh(fenceGeo, pbr.stonePlinthMat);
  fenceR.position.set(8.4, 0.72, 10.2);
  g.add(fenceL, fenceR);

  // Schoolyard Turkish flag
  addAnimatedTurkishFlag(g, 6.4, 0.24, 7.6, 10.8, 3.1, 2.0, flagTex, geometries, materials, animatedFlags, phase);

  return g;
}

// ---------------------------------------------------------------------------
// 3. Kütahya Çiniciler Çarşısı (Multi-Domed Ceramic Bazaar & Giant Plates)
// ---------------------------------------------------------------------------

function buildCinicilerCarsisi(
  maxAnisotropy: number,
  pbr: ArchitecturalPBRLibrary,
  geometries: THREE.BufferGeometry[],
  materials: THREE.Material[],
  textures: THREE.Texture[],
  illuminatedSignMats: THREE.MeshStandardMaterial[],
  nightLights: THREE.PointLight[]
): THREE.Group {
  const g = new THREE.Group();
  g.name = 'KutahyaCinicilerCarsisi';

  const fasciaTex = createSignBannerTexture(
    'KÜTAHYA ÇİNİCİLER ÇARŞISI',
    'EL İŞÇİLİĞİ ÇİNİ  •  PORSELEN  •  SERAMİK ATÖLYELERİ',
    '#0e7490',
    '#fde047',
    '#ffffff',
    '#e0f2fe',
    maxAnisotropy
  );
  const plateTex1 = createCiniPlateTexture(maxAnisotropy, '#dc2626');
  const plateTex2 = createCiniPlateTexture(maxAnisotropy, '#0284c7');
  textures.push(fasciaTex, plateTex1, plateTex2);

  const turquoiseMat = new THREE.MeshStandardMaterial({
    color: 0x06b6d4,
    roughness: 0.22,
    metalness: 0.18,
  });
  const domeMat = new THREE.MeshStandardMaterial({
    color: 0x64748b,
    roughness: 0.36,
    metalness: 0.62,
  });
  const fasciaMat = new THREE.MeshStandardMaterial({
    color: 0xffffff,
    map: fasciaTex,
    emissive: new THREE.Color(0xffffff),
    emissiveMap: fasciaTex,
    emissiveIntensity: 0.28,
    roughness: 0.32,
  });
  const plateMat1 = new THREE.MeshPhysicalMaterial({
    color: 0xffffff,
    map: plateTex1,
    roughness: 0.15,
    clearcoat: 1.0,
  });
  const plateMat2 = new THREE.MeshPhysicalMaterial({
    color: 0xffffff,
    map: plateTex2,
    roughness: 0.15,
    clearcoat: 1.0,
  });
  materials.push(turquoiseMat, domeMat, fasciaMat, plateMat1, plateMat2);
  illuminatedSignMats.push(fasciaMat);

  // Bazaar courtyard slab
  const slabGeo = new THREE.BoxGeometry(28, 0.24, 20);
  const hallGeo = new THREE.BoxGeometry(24, 6.2, 11.5);
  const bandGeo = new THREE.BoxGeometry(24.4, 0.72, 11.9);
  const domeGeo = new THREE.SphereGeometry(2.55, 16, 10, 0, Math.PI * 2, 0, Math.PI * 0.52);
  const finialGeo = new THREE.ConeGeometry(0.22, 1.15, 8);
  const colGeo = new THREE.CylinderGeometry(0.28, 0.32, 4.6, 10);
  const canopyGeo = new THREE.BoxGeometry(24.2, 0.45, 3.2);
  const fasciaGeo = new THREE.BoxGeometry(16.5, 2.0, 0.26);
  const plateGeo = new THREE.CylinderGeometry(1.45, 1.25, 0.22, 24);
  plateGeo.rotateX(Math.PI / 2 - 0.18);
  const standGeo = new THREE.BoxGeometry(1.3, 1.35, 1.0);

  geometries.push(
    slabGeo,
    hallGeo,
    bandGeo,
    domeGeo,
    finialGeo,
    colGeo,
    canopyGeo,
    fasciaGeo,
    plateGeo,
    standGeo
  );

  const slab = new THREE.Mesh(slabGeo, pbr.concreteSidewalkMat);
  slab.position.set(0, 0.12, 1.2);
  slab.receiveShadow = true;

  const hall = new THREE.Mesh(hallGeo, pbr.stuccoCreamMat);
  hall.position.set(0, 3.3, -2.5);
  hall.castShadow = true;
  hall.receiveShadow = true;

  const band = new THREE.Mesh(bandGeo, turquoiseMat);
  band.position.set(0, 6.4, -2.5);

  const canopy = new THREE.Mesh(canopyGeo, pbr.stonePlinthMat);
  canopy.position.set(0, 4.75, 4.6);
  canopy.castShadow = true;

  const fascia = new THREE.Mesh(fasciaGeo, [
    turquoiseMat,
    turquoiseMat,
    turquoiseMat,
    turquoiseMat,
    fasciaMat,
    turquoiseMat,
  ]);
  fascia.position.set(0, 6.05, 6.25);

  g.add(slab, hall, band, canopy, fascia);

  // 5 Ottoman bazaar domes & turquoise finials across the roof
  for (let i = -2; i <= 2; i++) {
    const dome = new THREE.Mesh(domeGeo, domeMat);
    dome.position.set(i * 4.7, 6.65, -2.5);
    dome.castShadow = true;
    const fin = new THREE.Mesh(finialGeo, turquoiseMat);
    fin.position.set(i * 4.7, 9.55, -2.5);
    g.add(dome, fin);
  }

  // Front colonnade pillars
  for (let i = -3; i <= 3; i++) {
    const col = new THREE.Mesh(colGeo, pbr.stonePlinthMat);
    col.position.set(i * 3.6, 2.45, 5.85);
    col.castShadow = true;
    g.add(col);
  }

  // 3 Giant decorative hand-painted Kütahya Çini plates on pedestals in forecourt
  const plateOffsets = [-7.8, 0, 7.8];
  plateOffsets.forEach((px, idx) => {
    const stand = new THREE.Mesh(standGeo, pbr.stonePlinthMat);
    stand.position.set(px, 0.85, 8.6);
    stand.castShadow = true;
    const plate = new THREE.Mesh(plateGeo, idx === 1 ? plateMat1 : plateMat2);
    plate.position.set(px, 2.4, 8.65);
    plate.castShadow = true;
    g.add(stand, plate);
  });

  const light = new THREE.PointLight(0x38bdf8, 0, 32, 1.5);
  light.position.set(0, 5.5, 7.5);
  g.add(light);
  nightLights.push(light);

  return g;
}

// ---------------------------------------------------------------------------
// 4. Dumlupınar Üniversitesi (DPÜ) Evliya Çelebi Yerleşkesi Taç Kapı
// ---------------------------------------------------------------------------

function buildDpuKampusGate(
  flagTex: THREE.CanvasTexture,
  maxAnisotropy: number,
  pbr: ArchitecturalPBRLibrary,
  geometries: THREE.BufferGeometry[],
  materials: THREE.Material[],
  textures: THREE.Texture[],
  illuminatedSignMats: THREE.MeshStandardMaterial[],
  animatedFlags: AnimatedFlagEntry[],
  nightLights: THREE.PointLight[],
  phase: number
): THREE.Group {
  const g = new THREE.Group();
  g.name = 'DumlupinarUniversitesi';

  const gateTex = createSignBannerTexture(
    'KÜTAHYA DUMLUPINAR ÜNİVERSİTESİ',
    'EVLİYA ÇELEBİ YERLEŞKESİ  •  1992  •  DPÜ',
    '#0f294a',
    '#38bdf8',
    '#ffffff',
    '#fde047',
    maxAnisotropy
  );
  textures.push(gateTex);

  const seljukStoneMat = pbr.createTintedStuccoMaterial(0xebe3d3);
  const turquoiseTileMat = new THREE.MeshStandardMaterial({
    color: 0x0891b2,
    roughness: 0.2,
    metalness: 0.16,
  });
  const signMat = new THREE.MeshStandardMaterial({
    color: 0xffffff,
    map: gateTex,
    emissive: new THREE.Color(0xffffff),
    emissiveMap: gateTex,
    emissiveIntensity: 0.3,
    roughness: 0.3,
  });
  const glassFacadeMat = new THREE.MeshPhysicalMaterial({
    color: 0x1e3a5f,
    roughness: 0.14,
    metalness: 0.35,
    clearcoat: 0.9,
  });
  materials.push(seljukStoneMat, turquoiseTileMat, signMat, glassFacadeMat);
  illuminatedSignMats.push(signMat);

  const plazaGeo = new THREE.BoxGeometry(28, 0.24, 22);
  const pylonGeo = new THREE.BoxGeometry(4.2, 10.4, 3.6);
  const capGeo = new THREE.ConeGeometry(3.1, 2.4, 4);
  capGeo.rotateY(Math.PI / 4);
  const lintelGeo = new THREE.BoxGeometry(16.4, 2.8, 3.2);
  const medallionGeo = new THREE.CylinderGeometry(1.15, 1.15, 0.24, 16);
  medallionGeo.rotateX(Math.PI / 2);
  const signGeo = new THREE.BoxGeometry(15.2, 2.1, 0.25);
  const facultyGeo = new THREE.BoxGeometry(22, 11.2, 10);
  const facultyGlassGeo = new THREE.BoxGeometry(19.5, 8.6, 0.25);

  geometries.push(
    plazaGeo,
    pylonGeo,
    capGeo,
    lintelGeo,
    medallionGeo,
    signGeo,
    facultyGeo,
    facultyGlassGeo
  );

  const plaza = new THREE.Mesh(plazaGeo, pbr.concreteSidewalkMat);
  plaza.position.set(0, 0.12, 1.0);
  plaza.receiveShadow = true;

  // Twin monumental Seljuk gate pylons
  const pylonL = new THREE.Mesh(pylonGeo, seljukStoneMat);
  pylonL.position.set(-7.6, 5.2, 5.2);
  pylonL.castShadow = true;
  const pylonR = new THREE.Mesh(pylonGeo, seljukStoneMat);
  pylonR.position.set(7.6, 5.2, 5.2);
  pylonR.castShadow = true;

  const capL = new THREE.Mesh(capGeo, turquoiseTileMat);
  capL.position.set(-7.6, 11.6, 5.2);
  const capR = new THREE.Mesh(capGeo, turquoiseTileMat);
  capR.position.set(7.6, 11.6, 5.2);

  // Turquoise Kütahya medallions on gate pylons
  const medL = new THREE.Mesh(medallionGeo, turquoiseTileMat);
  medL.position.set(-7.6, 6.2, 7.05);
  const medR = new THREE.Mesh(medallionGeo, turquoiseTileMat);
  medR.position.set(7.6, 6.2, 7.05);

  // Spanning university crown beam & illuminated signboard
  const lintel = new THREE.Mesh(lintelGeo, seljukStoneMat);
  lintel.position.set(0, 8.6, 5.2);
  lintel.castShadow = true;

  const sign = new THREE.Mesh(signGeo, [
    seljukStoneMat,
    seljukStoneMat,
    seljukStoneMat,
    seljukStoneMat,
    signMat,
    seljukStoneMat,
  ]);
  sign.position.set(0, 8.6, 6.9);

  // Modern campus faculty building rising behind the gateway
  const faculty = new THREE.Mesh(facultyGeo, pbr.stuccoCreamMat);
  faculty.position.set(0, 5.8, -5.2);
  faculty.castShadow = true;
  const fGlass = new THREE.Mesh(facultyGlassGeo, glassFacadeMat);
  fGlass.position.set(0, 6.0, -0.15);

  g.add(plaza, pylonL, pylonR, capL, capR, medL, medR, lintel, sign, faculty, fGlass);

  addAnimatedTurkishFlag(g, 11.2, 0.24, 6.5, 11.5, 3.2, 2.1, flagTex, geometries, materials, animatedFlags, phase);

  const light = new THREE.PointLight(0xfef08a, 0, 36, 1.4);
  light.position.set(0, 6.8, 8.2);
  g.add(light);
  nightLights.push(light);

  return g;
}

// ---------------------------------------------------------------------------
// 5. Çinikent Akaryakıt (D-650 Fuel Station)
// ---------------------------------------------------------------------------

function buildCinikentPetrol(
  maxAnisotropy: number,
  pbr: ArchitecturalPBRLibrary,
  geometries: THREE.BufferGeometry[],
  materials: THREE.Material[],
  textures: THREE.Texture[],
  illuminatedSignMats: THREE.MeshStandardMaterial[],
  nightLights: THREE.PointLight[]
): THREE.Group {
  const g = new THREE.Group();
  g.name = 'CinikentAkaryakit';

  const canopyTex = createSignBannerTexture(
    'ÇİNİKENT AKARYAKIT',
    'D-650 KÜTAHYA  •  7/24 AÇIK  •  OTO YIKAMA',
    '#0284c7',
    '#ffffff',
    '#ffffff',
    '#fde047',
    maxAnisotropy
  );
  const marketTex = createSignBannerTexture(
    'ÇİNİ MARKET & MOLA',
    'ÇAY  •  KAHVE  •  KÜTAHYA ÇİNİ HEDİYELİK  •  WC',
    '#0f294a',
    '#38bdf8',
    '#ffffff',
    '#7dd3fc',
    maxAnisotropy
  );
  const totemTex = createCinikentTotemTexture(maxAnisotropy);
  textures.push(canopyTex, marketTex, totemTex);

  const canopySignMat = new THREE.MeshStandardMaterial({
    color: 0xffffff,
    map: canopyTex,
    emissive: new THREE.Color(0xffffff),
    emissiveMap: canopyTex,
    emissiveIntensity: 0.34,
    roughness: 0.3,
  });
  const marketSignMat = new THREE.MeshStandardMaterial({
    color: 0xffffff,
    map: marketTex,
    emissive: new THREE.Color(0xffffff),
    emissiveMap: marketTex,
    emissiveIntensity: 0.28,
    roughness: 0.32,
  });
  const totemMat = new THREE.MeshStandardMaterial({
    color: 0xffffff,
    map: totemTex,
    emissive: new THREE.Color(0xffffff),
    emissiveMap: totemTex,
    emissiveIntensity: 0.38,
    roughness: 0.28,
  });
  const steelMat = new THREE.MeshStandardMaterial({ color: 0xe2e8f0, roughness: 0.34, metalness: 0.65 });
  const pumpMat = new THREE.MeshStandardMaterial({ color: 0x0284c7, roughness: 0.35, metalness: 0.3 });
  const darkMat = new THREE.MeshStandardMaterial({ color: 0x0f172a, roughness: 0.55 });
  materials.push(canopySignMat, marketSignMat, totemMat, steelMat, pumpMat, darkMat);
  illuminatedSignMats.push(canopySignMat, marketSignMat, totemMat);

  const apronGeo = new THREE.BoxGeometry(28, 0.2, 20);
  const canopyGeo = new THREE.BoxGeometry(17.5, 1.35, 9.2);
  const pillarGeo = new THREE.BoxGeometry(0.65, 5.4, 0.65);
  const islandGeo = new THREE.BoxGeometry(4.4, 0.25, 1.4);
  const pumpGeo = new THREE.BoxGeometry(0.95, 1.95, 0.62);
  const shopGeo = new THREE.BoxGeometry(14.5, 4.6, 6.8);
  const shopSignGeo = new THREE.BoxGeometry(11.5, 1.4, 0.22);
  const totemGeo = new THREE.BoxGeometry(2.1, 7.6, 0.55);

  geometries.push(apronGeo, canopyGeo, pillarGeo, islandGeo, pumpGeo, shopGeo, shopSignGeo, totemGeo);

  const apron = new THREE.Mesh(apronGeo, pbr.parkingAsphaltMat);
  apron.position.set(0, 0.1, 1.0);
  apron.receiveShadow = true;

  const canopy = new THREE.Mesh(canopyGeo, [
    steelMat,
    steelMat,
    steelMat,
    steelMat,
    canopySignMat,
    canopySignMat,
  ]);
  canopy.position.set(-1.5, 5.65, 3.2);
  canopy.castShadow = true;

  const pillarCoords = [
    [-7.2, 1.2],
    [-7.2, 5.2],
    [4.2, 1.2],
    [4.2, 5.2],
  ];
  for (const [px, pz] of pillarCoords) {
    const pil = new THREE.Mesh(pillarGeo, steelMat);
    pil.position.set(px, 2.75, pz);
    pil.castShadow = true;
    g.add(pil);
  }

  for (const ix of [-4.5, 1.5]) {
    const island = new THREE.Mesh(islandGeo, pbr.concreteSidewalkMat);
    island.position.set(ix, 0.22, 3.2);
    const p1 = new THREE.Mesh(pumpGeo, pumpMat);
    p1.position.set(ix - 1.1, 1.18, 3.2);
    const p2 = new THREE.Mesh(pumpGeo, pumpMat);
    p2.position.set(ix + 1.1, 1.18, 3.2);
    g.add(island, p1, p2);
  }

  const shop = new THREE.Mesh(shopGeo, pbr.stuccoCreamMat);
  shop.position.set(-1.5, 2.4, -5.2);
  shop.castShadow = true;
  const shopSign = new THREE.Mesh(shopSignGeo, [darkMat, darkMat, darkMat, darkMat, marketSignMat, darkMat]);
  shopSign.position.set(-1.5, 4.35, -1.72);

  const totem = new THREE.Mesh(totemGeo, [darkMat, darkMat, darkMat, darkMat, totemMat, totemMat]);
  totem.position.set(11.2, 3.9, 7.4);
  totem.castShadow = true;

  const light = new THREE.PointLight(0xe0f2fe, 0, 38, 1.4);
  light.position.set(-1.5, 4.8, 3.2);
  nightLights.push(light);

  g.add(apron, canopy, shop, shopSign, totem, light);
  return g;
}

// ---------------------------------------------------------------------------
// 6. Kütahya Kalesi (Hisar) — 5 Stone Bastion Towers, Ramparts & Döner Gazino
// ---------------------------------------------------------------------------

function buildKutahyaKalesi(
  flagTex: THREE.CanvasTexture,
  maxAnisotropy: number,
  pbr: ArchitecturalPBRLibrary,
  geometries: THREE.BufferGeometry[],
  materials: THREE.Material[],
  textures: THREE.Texture[],
  illuminatedSignMats: THREE.MeshStandardMaterial[],
  animatedFlags: AnimatedFlagEntry[],
  nightLights: THREE.PointLight[],
  phase: number
): THREE.Group {
  const g = new THREE.Group();
  g.name = 'KutahyaKalesiHisar';

  const signTex = createSignBannerTexture(
    'KÜTAHYA KALESİ (HİSAR)',
    '72 BURÇLU TARİHİ KALE  •  DÖNER GAZİNO  •  1016 m',
    '#292524',
    '#f59e0b',
    '#fef3c7',
    '#fbbf24',
    maxAnisotropy
  );
  textures.push(signTex);

  const castleStoneMat = pbr.stonePlinthMat;
  const rockyMoundMat = pbr.rockMat;
  const copperRoofMat = new THREE.MeshStandardMaterial({
    color: 0x0f766e,
    roughness: 0.34,
    metalness: 0.56,
  });
  const gazinoGlassMat = new THREE.MeshPhysicalMaterial({
    color: 0xfef3c7,
    emissive: new THREE.Color(0xf59e0b),
    emissiveIntensity: 0.25,
    roughness: 0.14,
    metalness: 0.12,
    clearcoat: 0.9,
  });
  const signMat = new THREE.MeshStandardMaterial({
    color: 0xffffff,
    map: signTex,
    emissive: new THREE.Color(0xffffff),
    emissiveMap: signTex,
    emissiveIntensity: 0.26,
    roughness: 0.4,
  });
  materials.push(copperRoofMat, gazinoGlassMat, signMat);
  illuminatedSignMats.push(signMat, gazinoGlassMat as unknown as THREE.MeshStandardMaterial);

  // Raised limestone citadel rocky plinth (sits firmly even on sloping Hisar hillside)
  const moundGeo = new THREE.CylinderGeometry(19.5, 24.5, 6.0, 12);
  const towerGeo = new THREE.CylinderGeometry(3.1, 3.5, 11.8, 12);
  const merlonGeo = new THREE.BoxGeometry(0.95, 1.15, 0.72);
  const wallGeo = new THREE.BoxGeometry(11.5, 7.6, 2.2);
  const gazinoBaseGeo = new THREE.CylinderGeometry(5.8, 6.2, 3.4, 16);
  const gazinoGlassGeo = new THREE.CylinderGeometry(5.6, 5.6, 2.7, 16);
  const gazinoRoofGeo = new THREE.ConeGeometry(6.8, 3.2, 16);
  const signGeo = new THREE.BoxGeometry(9.6, 1.75, 0.26);

  geometries.push(
    moundGeo,
    towerGeo,
    merlonGeo,
    wallGeo,
    gazinoBaseGeo,
    gazinoGlassGeo,
    gazinoRoofGeo,
    signGeo
  );

  const mound = new THREE.Mesh(moundGeo, rockyMoundMat);
  mound.position.set(0, 1.2, -3.0);
  mound.receiveShadow = true;
  g.add(mound);

  // 5 Cylindrical Bastion Towers (Burçlar) arranged in a fortified pentagon crown
  const towerRadius = 14.2;
  const towerPositions: [number, number][] = [];
  for (let i = 0; i < 5; i++) {
    const a = (i / 5) * Math.PI * 2 + Math.PI * 0.1;
    const tx = Math.cos(a) * towerRadius;
    const tz = -3.0 + Math.sin(a) * towerRadius * 0.85;
    towerPositions.push([tx, tz]);

    const tower = new THREE.Mesh(towerGeo, castleStoneMat);
    tower.position.set(tx, 9.5, tz);
    tower.castShadow = true;
    tower.receiveShadow = true;
    g.add(tower);

    // 8 Crenellated Battlements (Mazgallar) on top of each bastion tower
    for (let m = 0; m < 8; m++) {
      const ma = (m / 8) * Math.PI * 2;
      const merlon = new THREE.Mesh(merlonGeo, castleStoneMat);
      merlon.position.set(tx + Math.cos(ma) * 2.95, 15.85, tz + Math.sin(ma) * 2.95);
      merlon.rotation.y = -ma;
      g.add(merlon);
    }
  }

  // Stone fortress curtain walls linking consecutive bastion towers
  for (let i = 0; i < 5; i++) {
    const [x0, z0] = towerPositions[i];
    const [x1, z1] = towerPositions[(i + 1) % 5];
    const wall = new THREE.Mesh(wallGeo, castleStoneMat);
    wall.position.set((x0 + x1) * 0.5, 7.6, (z0 + z1) * 0.5);
    wall.rotation.y = Math.atan2(x1 - x0, z1 - z0) + Math.PI / 2;
    const dist = Math.hypot(x1 - x0, z1 - z0);
    wall.scale.x = dist / 11.5;
    wall.castShadow = true;
    wall.receiveShadow = true;
    g.add(wall);
  }

  // Iconic hilltop circular Döner Gazino panoramic pavilion inside the fortress
  const gBase = new THREE.Mesh(gazinoBaseGeo, castleStoneMat);
  gBase.position.set(0, 5.8, -3.0);
  gBase.castShadow = true;
  const gGlass = new THREE.Mesh(gazinoGlassGeo, gazinoGlassMat);
  gGlass.position.set(0, 8.75, -3.0);
  const gRoof = new THREE.Mesh(gazinoRoofGeo, copperRoofMat);
  gRoof.position.set(0, 11.7, -3.0);
  gRoof.castShadow = true;
  g.add(gBase, gGlass, gRoof);

  // Roadside historic plaque facing the Hisar hairpin road (+Z)
  const sign = new THREE.Mesh(signGeo, [
    castleStoneMat,
    castleStoneMat,
    castleStoneMat,
    castleStoneMat,
    signMat,
    castleStoneMat,
  ]);
  sign.position.set(0, 5.5, 12.2);
  g.add(sign);

  // Giant hilltop Turkish Flag flying proudly over Kütahya Kalesi!
  addAnimatedTurkishFlag(g, 0, 12.8, -3.0, 12.5, 5.2, 3.4, flagTex, geometries, materials, animatedFlags, phase);

  // Warm golden heritage floodlights illuminating the stone ramparts at dusk/night
  const floodL = new THREE.PointLight(0xfbbf24, 0, 55, 1.3);
  floodL.position.set(-10, 13, 8);
  const floodR = new THREE.PointLight(0xfbbf24, 0, 55, 1.3);
  floodR.position.set(10, 13, 8);
  g.add(floodL, floodR);
  nightLights.push(floodL, floodR);

  return g;
}

// ---------------------------------------------------------------------------
// Main Entrypoint: Place & Wire All 6 Kütahya Merkez Landmarks
// ---------------------------------------------------------------------------

export function buildKutahyaMerkezLandmarks(
  spline: RoadSpline,
  maxAnisotropy: number,
  pbr: ArchitecturalPBRLibrary
): BuiltAslanapaLandmarks {
  const group = new THREE.Group();
  group.name = 'KutahyaMerkezLandmarks';

  const geometries: THREE.BufferGeometry[] = [];
  const materials: THREE.Material[] = [];
  const textures: THREE.Texture[] = [];
  const illuminatedSignMats: THREE.MeshStandardMaterial[] = [];
  const nightLights: THREE.PointLight[] = [];
  const animatedFlags: AnimatedFlagEntry[] = [];
  const pois: PlacedLandmarkPOI[] = [];

  const flagTex = createFlagTexture(maxAnisotropy);
  textures.push(flagTex);

  for (let i = 0; i < KUTAHYA_LANDMARKS.length; i++) {
    const def = KUTAHYA_LANDMARKS[i];
    const pose = spline.getInterpolatedPose(def.t);
    const sideSign = def.side === 'right' ? 1 : -1;
    const dist = pose.width * 0.5 + def.offsetFromEdge;

    const wx = pose.position.x + pose.right.x * dist * sideSign;
    const wz = pose.position.z + pose.right.z * dist * sideSign;
    const terrainY = spline.getTerrainHeightAt(wx, wz);
    const wy =
      def.id === 'kutahya-kalesi'
        ? Math.max(pose.position.y + 1.5, terrainY)
        : Math.min(pose.position.y, terrainY + 0.15);

    const rotY = Math.atan2(-pose.right.x * sideSign, -pose.right.z * sideSign);

    let complex: THREE.Group | null = null;
    switch (def.id) {
      case 'cinili-vazo':
        complex = buildCiniliVazoMonument(
          maxAnisotropy,
          pbr,
          geometries,
          materials,
          textures,
          illuminatedSignMats,
          nightLights
        );
        break;
      case 'kutahya-lisesi':
        complex = buildTarihiKutahyaLisesi(
          flagTex,
          maxAnisotropy,
          pbr,
          geometries,
          materials,
          textures,
          illuminatedSignMats,
          animatedFlags,
          i * 1.1
        );
        break;
      case 'ciniciler-carsisi':
        complex = buildCinicilerCarsisi(
          maxAnisotropy,
          pbr,
          geometries,
          materials,
          textures,
          illuminatedSignMats,
          nightLights
        );
        break;
      case 'dpu-kampus':
        complex = buildDpuKampusGate(
          flagTex,
          maxAnisotropy,
          pbr,
          geometries,
          materials,
          textures,
          illuminatedSignMats,
          animatedFlags,
          nightLights,
          i * 1.1
        );
        break;
      case 'otogar-petrol':
        complex = buildCinikentPetrol(
          maxAnisotropy,
          pbr,
          geometries,
          materials,
          textures,
          illuminatedSignMats,
          nightLights
        );
        break;
      case 'kutahya-kalesi':
        complex = buildKutahyaKalesi(
          flagTex,
          maxAnisotropy,
          pbr,
          geometries,
          materials,
          textures,
          illuminatedSignMats,
          animatedFlags,
          nightLights,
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
          const wave = Math.sin(x * 1.5 - elapsed * 4.2 + f.phase) * 0.13 * (x / f.width);
          f.posAttr.setZ(i, wave);
        }
        f.posAttr.needsUpdate = true;
      }
    },
    setLightingMode: (tod: TimeOfDay) => {
      const signEmissive = tod === 'night' ? 0.96 : tod === 'sunset' ? 0.6 : 0.25;
      const pointIntensity = tod === 'night' ? 38.0 : tod === 'sunset' ? 16.0 : 0.0;
      for (const m of illuminatedSignMats) m.emissiveIntensity = signEmissive;
      for (const l of nightLights) l.intensity = pointIntensity;
    },
    dispose: () => {
      for (const g of geometries) g.dispose();
      for (const m of materials) m.dispose();
      for (const t of textures) t.dispose();
    },
  };
}
