import * as THREE from 'three';

function createSeededRandom(seedInit: number): () => number {
  let seed = seedInit >>> 0;
  return () => {
    seed = (seed * 1664525 + 1013904223) >>> 0;
    return seed / 4294967296;
  };
}

export interface ArchitecturalPBRLibrary {
  stuccoCreamMat: THREE.MeshStandardMaterial;
  stuccoOchreMat: THREE.MeshStandardMaterial;
  stuccoWarmMat: THREE.MeshStandardMaterial;
  terracottaRoofMat: THREE.MeshStandardMaterial;
  stonePlinthMat: THREE.MeshStandardMaterial;
  concreteSidewalkMat: THREE.MeshStandardMaterial;
  parkingAsphaltMat: THREE.MeshStandardMaterial;
  corrugatedMetalMat: THREE.MeshStandardMaterial;
  windowGlassMat: THREE.MeshPhysicalMaterial;
  contactShadowMat: THREE.MeshBasicMaterial;
  barkMat: THREE.MeshStandardMaterial;
  pineFoliageMat: THREE.MeshStandardMaterial;
  oakFoliageMat: THREE.MeshStandardMaterial;
  grassTuftMat: THREE.MeshStandardMaterial;
  scrubMat: THREE.MeshStandardMaterial;
  rockMat: THREE.MeshStandardMaterial;
  setWindowEmissiveIntensity: (intensity: number) => void;
  createTintedStuccoMaterial: (tintHex: number) => THREE.MeshStandardMaterial;
  dispose: () => void;
}

function createStuccoTextures(
  baseHex: string,
  maxAnisotropy: number,
  seedInit: number
): { albedo: THREE.CanvasTexture; bump: THREE.CanvasTexture } {
  const w = 512;
  const h = 512;
  const rand = createSeededRandom(seedInit);

  const aCanvas = document.createElement('canvas');
  aCanvas.width = w;
  aCanvas.height = h;
  const ctx = aCanvas.getContext('2d')!;

  const bCanvas = document.createElement('canvas');
  bCanvas.width = w;
  bCanvas.height = h;
  const bCtx = bCanvas.getContext('2d')!;

  ctx.fillStyle = baseHex;
  ctx.fillRect(0, 0, w, h);

  bCtx.fillStyle = '#808080';
  bCtx.fillRect(0, 0, w, h);

  // Subtle Anatolian lime-plaster trowel clouds & tonal mottling
  for (let i = 0; i < 420; i++) {
    const x = rand() * w;
    const y = rand() * h;
    const r = 10 + rand() * 34;
    const dark = rand() < 0.5;
    ctx.fillStyle = dark ? 'rgba(92, 82, 68, 0.045)' : 'rgba(255, 252, 245, 0.05)';
    ctx.beginPath();
    ctx.arc(x, y, r, 0, Math.PI * 2);
    ctx.fill();

    const bv = dark ? 105 : 148;
    bCtx.fillStyle = `rgba(${bv},${bv},${bv},0.16)`;
    bCtx.beginPath();
    bCtx.arc(x, y, r * 0.7, 0, Math.PI * 2);
    bCtx.fill();
  }

  // Fine mineral sand-plaster grain via fast ImageData pixel buffer
  const imgA = ctx.getImageData(0, 0, w, h);
  const imgB = bCtx.getImageData(0, 0, w, h);
  const dA = imgA.data;
  const dB = imgB.data;
  for (let p = 0; p < dA.length; p += 4) {
    const n = (rand() - 0.5) * 16;
    dA[p] = Math.max(0, Math.min(255, dA[p] + n));
    dA[p + 1] = Math.max(0, Math.min(255, dA[p + 1] + n));
    dA[p + 2] = Math.max(0, Math.min(255, dA[p + 2] + n));
    const bv = Math.max(40, Math.min(220, dB[p] + (rand() - 0.5) * 64));
    dB[p] = bv;
    dB[p + 1] = bv;
    dB[p + 2] = bv;
  }
  ctx.putImageData(imgA, 0, 0);
  bCtx.putImageData(imgB, 0, 0);

  // Subtle weathered dust / rain-splash darkening near lower wall plinth (subasman) & upper eave shade
  const bottomWeather = ctx.createLinearGradient(0, h * 0.76, 0, h);
  bottomWeather.addColorStop(0, 'rgba(66, 56, 44, 0)');
  bottomWeather.addColorStop(1, 'rgba(66, 56, 44, 0.24)');
  ctx.fillStyle = bottomWeather;
  ctx.fillRect(0, h * 0.76, w, h * 0.24);

  const eaveShade = ctx.createLinearGradient(0, 0, 0, h * 0.14);
  eaveShade.addColorStop(0, 'rgba(42, 38, 34, 0.16)');
  eaveShade.addColorStop(1, 'rgba(42, 38, 34, 0)');
  ctx.fillStyle = eaveShade;
  ctx.fillRect(0, 0, w, h * 0.14);

  const albedo = new THREE.CanvasTexture(aCanvas);
  albedo.colorSpace = THREE.SRGBColorSpace;
  albedo.wrapS = THREE.RepeatWrapping;
  albedo.wrapT = THREE.RepeatWrapping;
  albedo.anisotropy = maxAnisotropy;

  const bump = new THREE.CanvasTexture(bCanvas);
  bump.wrapS = THREE.RepeatWrapping;
  bump.wrapT = THREE.RepeatWrapping;
  bump.anisotropy = maxAnisotropy;

  return { albedo, bump };
}

/**
 * Generates ribbed Turkish terracotta roof tile textures (Alaturka / Marsilya Kiremit)
 * with overlapping horizontal courses, vertical flutes, baked-clay color variance, and relief bump map.
 */
function createTerracottaRoofTextures(maxAnisotropy: number): {
  albedo: THREE.CanvasTexture;
  bump: THREE.CanvasTexture;
} {
  const w = 512;
  const h = 512;
  const rand = createSeededRandom(43801);

  const aCanvas = document.createElement('canvas');
  aCanvas.width = w;
  aCanvas.height = h;
  const ctx = aCanvas.getContext('2d')!;

  const bCanvas = document.createElement('canvas');
  bCanvas.width = w;
  bCanvas.height = h;
  const bCtx = bCanvas.getContext('2d')!;

  ctx.fillStyle = '#8b3e24';
  ctx.fillRect(0, 0, w, h);
  bCtx.fillStyle = '#707070';
  bCtx.fillRect(0, 0, w, h);

  const rows = 12;
  const cols = 16;
  const rh = h / rows;
  const cw = w / cols;

  const clayPalette = ['#a34829', '#943f24', '#b15331', '#873820', '#9e472a', '#7e3621'];

  for (let r = 0; r < rows; r++) {
    const y0 = r * rh;
    for (let c = 0; c < cols; c++) {
      const x0 = c * cw;
      const baseColor = clayPalette[Math.floor(rand() * clayPalette.length)];

      // Rounded clay barrel tile gradient across column width
      const tileGrad = ctx.createLinearGradient(x0, 0, x0 + cw, 0);
      tileGrad.addColorStop(0.0, '#4f2112');
      tileGrad.addColorStop(0.22, baseColor);
      tileGrad.addColorStop(0.55, '#bf5f3a');
      tileGrad.addColorStop(0.84, baseColor);
      tileGrad.addColorStop(1.0, '#4a1d10');
      ctx.fillStyle = tileGrad;
      ctx.fillRect(x0, y0, cw, rh);

      // Subtle sun-baked dust / lichen speckle
      if (rand() < 0.25) {
        ctx.fillStyle = 'rgba(205, 178, 138, 0.14)';
        ctx.fillRect(x0 + 3, y0 + 3, cw - 6, rh * 0.45);
      }

      // Bump flute curve
      const bGrad = bCtx.createLinearGradient(x0, 0, x0 + cw, 0);
      bGrad.addColorStop(0.0, '#363636');
      bGrad.addColorStop(0.5, '#e8e8e8');
      bGrad.addColorStop(1.0, '#363636');
      bCtx.fillStyle = bGrad;
      bCtx.fillRect(x0, y0, cw, rh);
    }

    // Deep horizontal shadow lip under each overlapping kiremit row
    const lipGrad = ctx.createLinearGradient(0, y0 + rh - 9, 0, y0 + rh);
    lipGrad.addColorStop(0, 'rgba(28, 12, 6, 0)');
    lipGrad.addColorStop(1, 'rgba(28, 12, 6, 0.56)');
    ctx.fillStyle = lipGrad;
    ctx.fillRect(0, y0 + rh - 9, w, 9);

    bCtx.fillStyle = 'rgba(24, 24, 24, 0.78)';
    bCtx.fillRect(0, y0 + rh - 5, w, 5);
  }

  const albedo = new THREE.CanvasTexture(aCanvas);
  albedo.colorSpace = THREE.SRGBColorSpace;
  albedo.wrapS = THREE.RepeatWrapping;
  albedo.wrapT = THREE.RepeatWrapping;
  albedo.repeat.set(3, 2);
  albedo.anisotropy = maxAnisotropy;

  const bump = new THREE.CanvasTexture(bCanvas);
  bump.wrapS = THREE.RepeatWrapping;
  bump.wrapT = THREE.RepeatWrapping;
  bump.repeat.set(3, 2);
  bump.anisotropy = maxAnisotropy;

  return { albedo, bump };
}

/**
 * Generates cut Anatolian limestone/andesite foundation plinth masonry (subasman).
 */
function createStonePlinthTextures(maxAnisotropy: number): {
  albedo: THREE.CanvasTexture;
  bump: THREE.CanvasTexture;
} {
  const w = 512;
  const h = 256;
  const rand = createSeededRandom(43802);

  const aCanvas = document.createElement('canvas');
  aCanvas.width = w;
  aCanvas.height = h;
  const ctx = aCanvas.getContext('2d')!;

  const bCanvas = document.createElement('canvas');
  bCanvas.width = w;
  bCanvas.height = h;
  const bCtx = bCanvas.getContext('2d')!;

  // Mortar bed
  ctx.fillStyle = '#5a554d';
  ctx.fillRect(0, 0, w, h);
  bCtx.fillStyle = '#383838';
  bCtx.fillRect(0, 0, w, h);

  const rows = 4;
  const cols = 6;
  const rh = h / rows;
  const cw = w / cols;

  for (let r = 0; r < rows; r++) {
    const offset = (r % 2) * (cw * 0.5);
    for (let c = -1; c <= cols; c++) {
      const x = c * cw + offset;
      const y = r * rh;
      const tone = 114 + Math.floor(rand() * 36);
      const warm = Math.floor(rand() * 14);
      ctx.fillStyle = `rgb(${tone + warm},${tone + warm * 0.6},${tone - 4})`;
      ctx.fillRect(x + 3, y + 3, cw - 6, rh - 6);

      bCtx.fillStyle = `rgb(${155 + Math.floor(rand() * 55)},${155 + Math.floor(rand() * 55)},${155 + Math.floor(rand() * 55)})`;
      bCtx.fillRect(x + 3, y + 3, cw - 6, rh - 6);
    }
  }

  for (let i = 0; i < 5500; i++) {
    const x = rand() * w;
    const y = rand() * h;
    ctx.fillStyle = rand() < 0.5 ? 'rgba(30,28,24,0.12)' : 'rgba(240,234,220,0.1)';
    ctx.fillRect(x, y, 2, 2);
  }

  const albedo = new THREE.CanvasTexture(aCanvas);
  albedo.colorSpace = THREE.SRGBColorSpace;
  albedo.wrapS = THREE.RepeatWrapping;
  albedo.wrapT = THREE.RepeatWrapping;
  albedo.repeat.set(3, 1);
  albedo.anisotropy = maxAnisotropy;

  const bump = new THREE.CanvasTexture(bCanvas);
  bump.wrapS = THREE.RepeatWrapping;
  bump.wrapT = THREE.RepeatWrapping;
  bump.repeat.set(3, 1);
  bump.anisotropy = maxAnisotropy;

  return { albedo, bump };
}

/**
 * Generates multi-pane framed window glass texture + interior curtain/blind hints + night emissive mask.
 */
function createWindowTextures(maxAnisotropy: number): {
  albedo: THREE.CanvasTexture;
  emissive: THREE.CanvasTexture;
} {
  const w = 256;
  const h = 256;

  const aCanvas = document.createElement('canvas');
  aCanvas.width = w;
  aCanvas.height = h;
  const ctx = aCanvas.getContext('2d')!;

  const eCanvas = document.createElement('canvas');
  eCanvas.width = w;
  eCanvas.height = h;
  const eCtx = eCanvas.getContext('2d')!;

  // Crisp white/light-grey PVC Turkish window frame
  ctx.fillStyle = '#dde3ea';
  ctx.fillRect(0, 0, w, h);
  eCtx.fillStyle = '#000000';
  eCtx.fillRect(0, 0, w, h);

  // Dark glass interior gradient with subtle reflection & warm curtain hints
  const pad = 16;
  const innerW = w - pad * 2;
  const innerH = h - pad * 2;

  const glassGrad = ctx.createLinearGradient(pad, pad, pad, pad + innerH);
  glassGrad.addColorStop(0, '#16283f');
  glassGrad.addColorStop(0.55, '#203a59');
  glassGrad.addColorStop(1, '#122236');
  ctx.fillStyle = glassGrad;
  ctx.fillRect(pad, pad, innerW, innerH);

  // Subtle diagonal sky reflection glint across panes
  ctx.fillStyle = 'rgba(186, 224, 255, 0.16)';
  ctx.beginPath();
  ctx.moveTo(pad, pad + innerH * 0.45);
  ctx.lineTo(pad + innerW * 0.55, pad);
  ctx.lineTo(pad + innerW * 0.85, pad);
  ctx.lineTo(pad, pad + innerH * 0.78);
  ctx.closePath();
  ctx.fill();

  // Subtle pleated lace curtain / venetian blind hints on sides
  ctx.fillStyle = 'rgba(232, 224, 206, 0.22)';
  ctx.fillRect(pad, pad, innerW * 0.18, innerH);
  ctx.fillRect(pad + innerW * 0.82, pad, innerW * 0.18, innerH);
  ctx.fillStyle = 'rgba(255, 250, 236, 0.12)';
  for (let y = pad + 8; y < pad + innerH * 0.42; y += 10) {
    ctx.fillRect(pad, y, innerW, 3);
  }

  // Warm interior glow mask (panes glow, PVC mullions remain dark!)
  const eGrad = eCtx.createLinearGradient(pad, pad, pad, pad + innerH);
  eGrad.addColorStop(0, '#ffe8a3');
  eGrad.addColorStop(0.65, '#f9c76c');
  eGrad.addColorStop(1, '#d99a42');
  eCtx.fillStyle = eGrad;
  eCtx.fillRect(pad, pad, innerW, innerH);

  // Center vertical & upper transom PVC mullions
  ctx.fillStyle = '#dde3ea';
  ctx.fillRect(w * 0.5 - 6, pad, 12, innerH);
  ctx.fillRect(pad, pad + innerH * 0.34, innerW, 10);

  eCtx.fillStyle = '#000000';
  eCtx.fillRect(w * 0.5 - 6, pad, 12, innerH);
  eCtx.fillRect(pad, pad + innerH * 0.34, innerW, 10);

  // Inner dark shadow groove around frame
  ctx.strokeStyle = 'rgba(15, 23, 42, 0.5)';
  ctx.lineWidth = 3;
  ctx.strokeRect(pad, pad, innerW, innerH);

  const albedo = new THREE.CanvasTexture(aCanvas);
  albedo.colorSpace = THREE.SRGBColorSpace;
  albedo.anisotropy = maxAnisotropy;

  const emissive = new THREE.CanvasTexture(eCanvas);
  emissive.colorSpace = THREE.SRGBColorSpace;
  emissive.anisotropy = maxAnisotropy;

  return { albedo, emissive };
}

function createSidewalkConcreteTextures(maxAnisotropy: number): {
  albedo: THREE.CanvasTexture;
  bump: THREE.CanvasTexture;
} {
  const w = 512;
  const h = 512;
  const rand = createSeededRandom(43803);

  const aCanvas = document.createElement('canvas');
  aCanvas.width = w;
  aCanvas.height = h;
  const ctx = aCanvas.getContext('2d')!;

  const bCanvas = document.createElement('canvas');
  bCanvas.width = w;
  bCanvas.height = h;
  const bCtx = bCanvas.getContext('2d')!;

  ctx.fillStyle = '#b4b8bd';
  ctx.fillRect(0, 0, w, h);
  bCtx.fillStyle = '#888888';
  bCtx.fillRect(0, 0, w, h);

  // Concrete paver joints
  ctx.strokeStyle = 'rgba(58, 64, 72, 0.38)';
  ctx.lineWidth = 3;
  bCtx.strokeStyle = '#383838';
  bCtx.lineWidth = 4;
  for (let i = 0; i <= 512; i += 64) {
    ctx.beginPath();
    ctx.moveTo(i, 0);
    ctx.lineTo(i, 512);
    ctx.stroke();
    ctx.beginPath();
    ctx.moveTo(0, i);
    ctx.lineTo(512, i);
    ctx.stroke();

    bCtx.beginPath();
    bCtx.moveTo(i, 0);
    bCtx.lineTo(i, 512);
    bCtx.stroke();
    bCtx.beginPath();
    bCtx.moveTo(0, i);
    bCtx.lineTo(512, i);
    bCtx.stroke();
  }

  const imgA = ctx.getImageData(0, 0, w, h);
  const imgB = bCtx.getImageData(0, 0, w, h);
  const dA = imgA.data;
  const dB = imgB.data;
  for (let p = 0; p < dA.length; p += 4) {
    const n = (rand() - 0.5) * 24;
    dA[p] = Math.max(40, Math.min(235, dA[p] + n));
    dA[p + 1] = Math.max(40, Math.min(235, dA[p + 1] + n));
    dA[p + 2] = Math.max(36, Math.min(230, dA[p + 2] + n));
    const bv = Math.max(32, Math.min(235, dB[p] + (rand() - 0.5) * 72));
    dB[p] = bv;
    dB[p + 1] = bv;
    dB[p + 2] = bv;
  }
  ctx.putImageData(imgA, 0, 0);
  bCtx.putImageData(imgB, 0, 0);

  const albedo = new THREE.CanvasTexture(aCanvas);
  albedo.colorSpace = THREE.SRGBColorSpace;
  albedo.wrapS = THREE.RepeatWrapping;
  albedo.wrapT = THREE.RepeatWrapping;
  albedo.repeat.set(3, 3);
  albedo.anisotropy = maxAnisotropy;

  const bump = new THREE.CanvasTexture(bCanvas);
  bump.wrapS = THREE.RepeatWrapping;
  bump.wrapT = THREE.RepeatWrapping;
  bump.repeat.set(3, 3);
  bump.anisotropy = maxAnisotropy;

  return { albedo, bump };
}

function createParkingAsphaltTextures(maxAnisotropy: number): {
  albedo: THREE.CanvasTexture;
  bump: THREE.CanvasTexture;
} {
  const w = 512;
  const h = 512;
  const rand = createSeededRandom(43804);

  const aCanvas = document.createElement('canvas');
  aCanvas.width = w;
  aCanvas.height = h;
  const ctx = aCanvas.getContext('2d')!;

  const bCanvas = document.createElement('canvas');
  bCanvas.width = w;
  bCanvas.height = h;
  const bCtx = bCanvas.getContext('2d')!;

  ctx.fillStyle = '#363b42';
  ctx.fillRect(0, 0, w, h);
  bCtx.fillStyle = '#808080';
  bCtx.fillRect(0, 0, w, h);

  // Subtle tire & oil weathering patches on forecourt/parking apron
  for (let i = 0; i < 24; i++) {
    const x = rand() * w;
    const y = rand() * h;
    const r = 18 + rand() * 52;
    ctx.fillStyle = rand() < 0.6 ? 'rgba(18, 20, 24, 0.14)' : 'rgba(120, 112, 98, 0.08)';
    ctx.beginPath();
    ctx.arc(x, y, r, 0, Math.PI * 2);
    ctx.fill();
  }

  const imgA = ctx.getImageData(0, 0, w, h);
  const imgB = bCtx.getImageData(0, 0, w, h);
  const dA = imgA.data;
  const dB = imgB.data;
  for (let p = 0; p < dA.length; p += 4) {
    const n = (rand() - 0.5) * 32;
    dA[p] = Math.max(18, Math.min(120, dA[p] + n));
    dA[p + 1] = Math.max(20, Math.min(124, dA[p + 1] + n));
    dA[p + 2] = Math.max(22, Math.min(128, dA[p + 2] + n));
    const bv = Math.max(30, Math.min(230, 128 + (rand() - 0.5) * 104));
    dB[p] = bv;
    dB[p + 1] = bv;
    dB[p + 2] = bv;
  }
  ctx.putImageData(imgA, 0, 0);
  bCtx.putImageData(imgB, 0, 0);

  const albedo = new THREE.CanvasTexture(aCanvas);
  albedo.colorSpace = THREE.SRGBColorSpace;
  albedo.wrapS = THREE.RepeatWrapping;
  albedo.wrapT = THREE.RepeatWrapping;
  albedo.repeat.set(3, 2);
  albedo.anisotropy = maxAnisotropy;

  const bump = new THREE.CanvasTexture(bCanvas);
  bump.wrapS = THREE.RepeatWrapping;
  bump.wrapT = THREE.RepeatWrapping;
  bump.repeat.set(3, 2);
  bump.anisotropy = maxAnisotropy;

  return { albedo, bump };
}

function createCorrugatedMetalTextures(maxAnisotropy: number): {
  albedo: THREE.CanvasTexture;
  bump: THREE.CanvasTexture;
} {
  const w = 256;
  const h = 256;
  const aCanvas = document.createElement('canvas');
  aCanvas.width = w;
  aCanvas.height = h;
  const ctx = aCanvas.getContext('2d')!;

  const bCanvas = document.createElement('canvas');
  bCanvas.width = w;
  bCanvas.height = h;
  const bCtx = bCanvas.getContext('2d')!;

  const ribs = 16;
  const rw = w / ribs;
  for (let i = 0; i < ribs; i++) {
    const x = i * rw;
    const g = ctx.createLinearGradient(x, 0, x + rw, 0);
    g.addColorStop(0, '#3a4656');
    g.addColorStop(0.5, '#64748b');
    g.addColorStop(1, '#364150');
    ctx.fillStyle = g;
    ctx.fillRect(x, 0, rw, h);

    const bg = bCtx.createLinearGradient(x, 0, x + rw, 0);
    bg.addColorStop(0, '#303030');
    bg.addColorStop(0.5, '#efefef');
    bg.addColorStop(1, '#303030');
    bCtx.fillStyle = bg;
    bCtx.fillRect(x, 0, rw, h);
  }

  const albedo = new THREE.CanvasTexture(aCanvas);
  albedo.colorSpace = THREE.SRGBColorSpace;
  albedo.wrapS = THREE.RepeatWrapping;
  albedo.wrapT = THREE.RepeatWrapping;
  albedo.repeat.set(4, 2);
  albedo.anisotropy = maxAnisotropy;

  const bump = new THREE.CanvasTexture(bCanvas);
  bump.wrapS = THREE.RepeatWrapping;
  bump.wrapT = THREE.RepeatWrapping;
  bump.repeat.set(4, 2);
  bump.anisotropy = maxAnisotropy;

  return { albedo, bump };
}

function createContactShadowTexture(): THREE.CanvasTexture {
  const c = document.createElement('canvas');
  c.width = 256;
  c.height = 256;
  const ctx = c.getContext('2d')!;
  ctx.clearRect(0, 0, 256, 256);

  const grad = ctx.createRadialGradient(128, 128, 36, 128, 128, 124);
  grad.addColorStop(0, 'rgba(12, 14, 18, 0.56)');
  grad.addColorStop(0.68, 'rgba(12, 14, 18, 0.38)');
  grad.addColorStop(1, 'rgba(12, 14, 18, 0)');
  ctx.fillStyle = grad;
  ctx.fillRect(0, 0, 256, 256);

  const tex = new THREE.CanvasTexture(c);
  tex.colorSpace = THREE.SRGBColorSpace;
  return tex;
}

function createBarkTextures(maxAnisotropy: number): {
  albedo: THREE.CanvasTexture;
  bump: THREE.CanvasTexture;
} {
  const w = 256;
  const h = 256;
  const rand = createSeededRandom(43805);

  const aCanvas = document.createElement('canvas');
  aCanvas.width = w;
  aCanvas.height = h;
  const ctx = aCanvas.getContext('2d')!;

  const bCanvas = document.createElement('canvas');
  bCanvas.width = w;
  bCanvas.height = h;
  const bCtx = bCanvas.getContext('2d')!;

  ctx.fillStyle = '#4e3c2d';
  ctx.fillRect(0, 0, w, h);
  bCtx.fillStyle = '#7c7c7c';
  bCtx.fillRect(0, 0, w, h);

  // Vertical gnarled Anatolian pine & oak bark furrows
  for (let i = 0; i < 240; i++) {
    const x = rand() * w;
    const y = rand() * h;
    const fh = 26 + rand() * 90;
    const fw = 2 + rand() * 5;
    const dark = rand() < 0.55;
    ctx.fillStyle = dark ? 'rgba(34, 24, 17, 0.55)' : 'rgba(112, 92, 72, 0.35)';
    ctx.fillRect(x, y, fw, fh);

    bCtx.fillStyle = dark ? '#343434' : '#cccccc';
    bCtx.fillRect(x, y, fw, fh);
  }

  const albedo = new THREE.CanvasTexture(aCanvas);
  albedo.colorSpace = THREE.SRGBColorSpace;
  albedo.wrapS = THREE.RepeatWrapping;
  albedo.wrapT = THREE.RepeatWrapping;
  albedo.anisotropy = maxAnisotropy;

  const bump = new THREE.CanvasTexture(bCanvas);
  bump.wrapS = THREE.RepeatWrapping;
  bump.wrapT = THREE.RepeatWrapping;
  bump.anisotropy = maxAnisotropy;

  return { albedo, bump };
}

/**
 * Generates an organic alpha-tested Anatolian Black Pine (Karaçam) needle-bough cluster texture.
 * Uses muted, sun-baked Inner Aegean pine & olive tones (zero neon green).
 */
function createAnatolianPineFoliageTexture(maxAnisotropy: number): THREE.CanvasTexture {
  const w = 512;
  const h = 512;
  const rand = createSeededRandom(43810);

  const c = document.createElement('canvas');
  c.width = w;
  c.height = h;
  const ctx = c.getContext('2d')!;
  ctx.clearRect(0, 0, w, h);

  // Inner dark woody branches radiating outward
  ctx.strokeStyle = '#3b2d21';
  ctx.lineCap = 'round';
  for (let b = 0; b < 9; b++) {
    const a = (b / 9) * Math.PI * 2 + (rand() - 0.5) * 0.35;
    const len = 110 + rand() * 80;
    ctx.lineWidth = 6 + rand() * 4;
    ctx.beginPath();
    ctx.moveTo(256, 266);
    ctx.lineTo(256 + Math.cos(a) * len, 266 + Math.sin(a) * len * 0.85);
    ctx.stroke();
  }

  // Dense layered pine-needle rosettes & feathery tufts
  const pinePalette = ['#233622', '#2c422a', '#354d30', '#3f5736', '#4a5f3b', '#273a25'];
  for (let cluster = 0; cluster < 46; cluster++) {
    const angle = rand() * Math.PI * 2;
    const dist = Math.pow(rand(), 0.62) * 172;
    const cx = 256 + Math.cos(angle) * dist;
    const cy = 256 + Math.sin(angle) * dist * 0.88;
    const tuftR = 32 + rand() * 44;

    // Dark core + radiating fine pine needles
    for (let n = 0; n < 34; n++) {
      const na = rand() * Math.PI * 2;
      const nr = tuftR * (0.45 + rand() * 0.65);
      ctx.strokeStyle = pinePalette[Math.floor(rand() * pinePalette.length)];
      ctx.lineWidth = 2.6 + rand() * 2.8;
      ctx.beginPath();
      ctx.moveTo(cx, cy);
      ctx.lineTo(cx + Math.cos(na) * nr, cy + Math.sin(na) * nr);
      ctx.stroke();
    }
  }

  // Subtle sunlit upper-needle dust/olive tips
  for (let k = 0; k < 220; k++) {
    const angle = rand() * Math.PI * 2;
    const dist = Math.pow(rand(), 0.7) * 165;
    const x = 256 + Math.cos(angle) * dist;
    const y = 240 + Math.sin(angle) * dist * 0.82;
    ctx.fillStyle = rand() < 0.6 ? '#546941' : '#657548';
    ctx.beginPath();
    ctx.ellipse(x, y, 6 + rand() * 7, 3 + rand() * 3, rand() * Math.PI, 0, Math.PI * 2);
    ctx.fill();
  }

  const tex = new THREE.CanvasTexture(c);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.anisotropy = maxAnisotropy;
  return tex;
}

/**
 * Generates an organic alpha-tested Anatolian Oak (Meşe) leafy foliage cluster texture.
 */
function createAnatolianOakFoliageTexture(maxAnisotropy: number): THREE.CanvasTexture {
  const w = 512;
  const h = 512;
  const rand = createSeededRandom(43811);

  const c = document.createElement('canvas');
  c.width = w;
  c.height = h;
  const ctx = c.getContext('2d')!;
  ctx.clearRect(0, 0, w, h);

  // Twigs
  ctx.strokeStyle = '#4a392a';
  ctx.lineWidth = 5;
  for (let b = 0; b < 7; b++) {
    const a = (b / 7) * Math.PI * 2 + rand() * 0.4;
    ctx.beginPath();
    ctx.moveTo(256, 266);
    ctx.lineTo(256 + Math.cos(a) * 140, 266 + Math.sin(a) * 130);
    ctx.stroke();
  }

  // Sun-baked Anatolian oak leaf clusters (muted olive-green, sage, subtle dry ochre accents)
  const oakPalette = ['#3c4b28', '#4a5a30', '#586637', '#67733e', '#45542d', '#767944'];
  for (let i = 0; i < 420; i++) {
    const a = rand() * Math.PI * 2;
    const dist = Math.pow(rand(), 0.58) * 195;
    const x = 256 + Math.cos(a) * dist;
    const y = 256 + Math.sin(a) * dist * 0.92;
    const rx = 12 + rand() * 14;
    const ry = 7 + rand() * 9;
    ctx.fillStyle = oakPalette[Math.floor(rand() * oakPalette.length)];
    ctx.beginPath();
    ctx.ellipse(x, y, rx, ry, rand() * Math.PI, 0, Math.PI * 2);
    ctx.fill();
  }

  const tex = new THREE.CanvasTexture(c);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.anisotropy = maxAnisotropy;
  return tex;
}

/**
 * Generates an alpha-tested dry golden Anatolian grass tuft & roadside wildflower blade card.
 */
function createDryGrassTuftTexture(maxAnisotropy: number): THREE.CanvasTexture {
  const w = 256;
  const h = 256;
  const rand = createSeededRandom(43812);

  const c = document.createElement('canvas');
  c.width = w;
  c.height = h;
  const ctx = c.getContext('2d')!;
  ctx.clearRect(0, 0, w, h);

  const grassColors = ['#9c864e', '#b39b5d', '#847444', '#726a3d', '#c2ab69', '#67643b'];
  for (let i = 0; i < 64; i++) {
    const baseX = 28 + rand() * 200;
    const lean = (rand() - 0.5) * 95;
    const tipY = 26 + rand() * 115;
    ctx.strokeStyle = grassColors[Math.floor(rand() * grassColors.length)];
    ctx.lineWidth = 3.2 + rand() * 3.8;
    ctx.lineCap = 'round';
    ctx.beginPath();
    ctx.moveTo(baseX, 254);
    ctx.quadraticCurveTo(baseX + lean * 0.35, 160, baseX + lean, tipY);
    ctx.stroke();

    // Occasional tiny Anatolian roadside poppy or chamomile wildflower tip
    if (i % 13 === 0) {
      ctx.fillStyle = rand() < 0.55 ? '#e8e2c5' : '#c94332';
      ctx.beginPath();
      ctx.arc(baseX + lean, tipY, 4.5 + rand() * 2.5, 0, Math.PI * 2);
      ctx.fill();
    }
  }

  const tex = new THREE.CanvasTexture(c);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.anisotropy = maxAnisotropy;
  return tex;
}

/**
 * Builds the shared procedural PBR architectural & Anatolian nature material library.
 * All buildings, schools, businesses, and trees reuse these cached textures for 60 FPS performance.
 */
export function createArchitecturalPBRLibrary(maxAnisotropy: number): ArchitecturalPBRLibrary {
  const textures: THREE.Texture[] = [];
  const materials: THREE.Material[] = [];

  const stuccoCream = createStuccoTextures('#ece5d8', maxAnisotropy, 43901);
  const stuccoOchre = createStuccoTextures('#dfd1b8', maxAnisotropy, 43902);
  const stuccoWarm = createStuccoTextures('#f2ebd9', maxAnisotropy, 43903);
  const roofTex = createTerracottaRoofTextures(maxAnisotropy);
  const plinthTex = createStonePlinthTextures(maxAnisotropy);
  const winTex = createWindowTextures(maxAnisotropy);
  const sidewalkTex = createSidewalkConcreteTextures(maxAnisotropy);
  const parkingTex = createParkingAsphaltTextures(maxAnisotropy);
  const corrTex = createCorrugatedMetalTextures(maxAnisotropy);
  const shadowTex = createContactShadowTexture();
  const barkTex = createBarkTextures(maxAnisotropy);
  const pineLeafTex = createAnatolianPineFoliageTexture(maxAnisotropy);
  const oakLeafTex = createAnatolianOakFoliageTexture(maxAnisotropy);
  const grassTex = createDryGrassTuftTexture(maxAnisotropy);

  textures.push(
    stuccoCream.albedo,
    stuccoCream.bump,
    stuccoOchre.albedo,
    stuccoOchre.bump,
    stuccoWarm.albedo,
    stuccoWarm.bump,
    roofTex.albedo,
    roofTex.bump,
    plinthTex.albedo,
    plinthTex.bump,
    winTex.albedo,
    winTex.emissive,
    sidewalkTex.albedo,
    sidewalkTex.bump,
    parkingTex.albedo,
    parkingTex.bump,
    corrTex.albedo,
    corrTex.bump,
    shadowTex,
    barkTex.albedo,
    barkTex.bump,
    pineLeafTex,
    oakLeafTex,
    grassTex
  );

  const stuccoCreamMat = new THREE.MeshStandardMaterial({
    color: 0xffffff,
    map: stuccoCream.albedo,
    bumpMap: stuccoCream.bump,
    bumpScale: 0.032,
    roughness: 0.9,
    metalness: 0.01,
  });

  const stuccoOchreMat = new THREE.MeshStandardMaterial({
    color: 0xffffff,
    map: stuccoOchre.albedo,
    bumpMap: stuccoOchre.bump,
    bumpScale: 0.035,
    roughness: 0.91,
    metalness: 0.01,
  });

  const stuccoWarmMat = new THREE.MeshStandardMaterial({
    color: 0xffffff,
    map: stuccoWarm.albedo,
    bumpMap: stuccoWarm.bump,
    bumpScale: 0.03,
    roughness: 0.89,
    metalness: 0.01,
  });

  const terracottaRoofMat = new THREE.MeshStandardMaterial({
    color: 0xffffff,
    map: roofTex.albedo,
    bumpMap: roofTex.bump,
    bumpScale: 0.08,
    roughness: 0.82,
    metalness: 0.03,
  });

  const stonePlinthMat = new THREE.MeshStandardMaterial({
    color: 0xffffff,
    map: plinthTex.albedo,
    bumpMap: plinthTex.bump,
    bumpScale: 0.06,
    roughness: 0.94,
    metalness: 0.01,
  });

  const concreteSidewalkMat = new THREE.MeshStandardMaterial({
    color: 0xffffff,
    map: sidewalkTex.albedo,
    bumpMap: sidewalkTex.bump,
    bumpScale: 0.03,
    roughness: 0.9,
    metalness: 0.01,
  });

  const parkingAsphaltMat = new THREE.MeshStandardMaterial({
    color: 0xffffff,
    map: parkingTex.albedo,
    bumpMap: parkingTex.bump,
    bumpScale: 0.04,
    roughness: 0.82,
    metalness: 0.04,
  });

  const corrugatedMetalMat = new THREE.MeshStandardMaterial({
    color: 0xffffff,
    map: corrTex.albedo,
    bumpMap: corrTex.bump,
    bumpScale: 0.07,
    roughness: 0.44,
    metalness: 0.62,
  });

  const windowGlassMat = new THREE.MeshPhysicalMaterial({
    color: 0xffffff,
    map: winTex.albedo,
    emissive: new THREE.Color(0xffdfa0),
    emissiveMap: winTex.emissive,
    emissiveIntensity: 0.08,
    roughness: 0.12,
    metalness: 0.14,
    clearcoat: 1.0,
    clearcoatRoughness: 0.08,
    reflectivity: 0.92,
  });

  const contactShadowMat = new THREE.MeshBasicMaterial({
    map: shadowTex,
    transparent: true,
    opacity: 0.72,
    depthWrite: false,
    polygonOffset: true,
    polygonOffsetFactor: -1,
    polygonOffsetUnits: -1,
  });

  const barkMat = new THREE.MeshStandardMaterial({
    color: 0xffffff,
    map: barkTex.albedo,
    bumpMap: barkTex.bump,
    bumpScale: 0.07,
    roughness: 0.95,
    metalness: 0.0,
  });

  const pineFoliageMat = new THREE.MeshStandardMaterial({
    color: 0xffffff,
    map: pineLeafTex,
    alphaTest: 0.42,
    side: THREE.DoubleSide,
    roughness: 0.88,
    metalness: 0.0,
  });

  const oakFoliageMat = new THREE.MeshStandardMaterial({
    color: 0xffffff,
    map: oakLeafTex,
    alphaTest: 0.42,
    side: THREE.DoubleSide,
    roughness: 0.86,
    metalness: 0.0,
  });

  const grassTuftMat = new THREE.MeshStandardMaterial({
    color: 0xffffff,
    map: grassTex,
    alphaTest: 0.36,
    side: THREE.DoubleSide,
    roughness: 0.94,
    metalness: 0.0,
  });

  const scrubMat = new THREE.MeshStandardMaterial({
    color: 0xd0c9a8,
    map: oakLeafTex,
    alphaTest: 0.42,
    side: THREE.DoubleSide,
    roughness: 0.92,
    metalness: 0.0,
  });

  const rockMat = new THREE.MeshStandardMaterial({
    color: 0x9c9486,
    map: plinthTex.albedo,
    bumpMap: plinthTex.bump,
    bumpScale: 0.09,
    roughness: 0.94,
    metalness: 0.02,
  });

  materials.push(
    stuccoCreamMat,
    stuccoOchreMat,
    stuccoWarmMat,
    terracottaRoofMat,
    stonePlinthMat,
    concreteSidewalkMat,
    parkingAsphaltMat,
    corrugatedMetalMat,
    windowGlassMat,
    contactShadowMat,
    barkMat,
    pineFoliageMat,
    oakFoliageMat,
    grassTuftMat,
    scrubMat,
    rockMat
  );

  return {
    stuccoCreamMat,
    stuccoOchreMat,
    stuccoWarmMat,
    terracottaRoofMat,
    stonePlinthMat,
    concreteSidewalkMat,
    parkingAsphaltMat,
    corrugatedMetalMat,
    windowGlassMat,
    contactShadowMat,
    barkMat,
    pineFoliageMat,
    oakFoliageMat,
    grassTuftMat,
    scrubMat,
    rockMat,
    setWindowEmissiveIntensity: (intensity: number) => {
      windowGlassMat.emissiveIntensity = intensity;
    },
    createTintedStuccoMaterial: (tintHex: number) => {
      const m = new THREE.MeshStandardMaterial({
        color: tintHex,
        map: stuccoCream.albedo,
        bumpMap: stuccoCream.bump,
        bumpScale: 0.032,
        roughness: 0.9,
        metalness: 0.01,
      });
      materials.push(m);
      return m;
    },
    dispose: () => {
      for (const m of materials) m.dispose();
      for (const t of textures) t.dispose();
    },
  };
}
