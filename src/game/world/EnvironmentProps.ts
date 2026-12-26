import * as THREE from 'three';
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js';
import { TimeOfDay, WeatherMode } from '../config/constants';
import { ASLANAPA_TRACK, TrackDefinition } from '../config/kutahyaGeoData';
import { RoadSpline } from '../physics/RoadSpline';
import { buildAslanapaLandmarks, PlacedLandmarkPOI } from './AslanapaLandmarks';
import { buildKutahyaMerkezLandmarks } from './KutahyaMerkezLandmarks';
import { ArchitecturalPBRLibrary, createArchitecturalPBRLibrary } from './ProceduralPBRMaterials';

export interface BuiltEnvironment {
  group: THREE.Group;
  landmarkPois: PlacedLandmarkPOI[];
  update: (elapsed: number) => void;
  setLightingMode: (tod: TimeOfDay) => void;
  setWeatherMode: (weather: WeatherMode) => void;
  dispose: () => void;
}

function createTurkishFlagTexture(maxAnisotropy: number): THREE.CanvasTexture {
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
  const outerR = 34;
  const innerR = 13.5;
  ctx.beginPath();
  for (let i = 0; i < 10; i++) {
    const r = i % 2 === 0 ? outerR : innerR;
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
 * Builds a realistic multi-tier Anatolian Black Pine (Karaçam) foliage card cluster geometry.
 * Replaces flat primitive cones with organic, wind-sculpted intersecting needle-bough tiers.
 */
export function createAnatolianPineCrownGeometry(): THREE.BufferGeometry {
  const parts: THREE.BufferGeometry[] = [];
  // 5 tightly overlapping organic tiers (broad lower Anatolian Karaçam boughs -> tapering irregular crown)
  const tiers = [
    { y: 3.15, radius: 1.85, tilt: 0.22, count: 4, cardW: 4.7, cardH: 2.95 },
    { y: 4.35, radius: 1.55, tilt: 0.2, count: 4, cardW: 4.15, cardH: 2.75 },
    { y: 5.55, radius: 1.15, tilt: 0.17, count: 4, cardW: 3.55, cardH: 2.55 },
    { y: 6.7, radius: 0.78, tilt: 0.14, count: 3, cardW: 2.9, cardH: 2.3 },
    { y: 7.7, radius: 0.35, tilt: 0.1, count: 3, cardW: 2.25, cardH: 2.0 },
  ];

  for (let ti = 0; ti < tiers.length; ti++) {
    const tier = tiers[ti];
    // Horizontal layered bough platter
    const flat = new THREE.PlaneGeometry(tier.cardW * 1.12, tier.cardW * 1.12);
    flat.rotateX(-Math.PI / 2 + (ti % 2 === 0 ? 0.08 : -0.07));
    flat.rotateY(ti * 0.92);
    flat.translate(0, tier.y, 0);
    parts.push(flat);

    // Angled crossed needle cards around each tier for dense organic volume
    for (let k = 0; k < tier.count; k++) {
      const a = (k / tier.count) * Math.PI * 2 + ti * 0.65;
      const card = new THREE.PlaneGeometry(tier.cardW, tier.cardH);
      card.rotateX(tier.tilt);
      card.rotateY(a);
      card.translate(
        Math.cos(a) * tier.radius * 0.16,
        tier.y + 0.12,
        Math.sin(a) * tier.radius * 0.16
      );
      parts.push(card);
    }
  }

  // 2 full-height crossed vertical foliage core cards bridging all tiers seamlessly at distance
  for (let v = 0; v < 2; v++) {
    const coreCard = new THREE.PlaneGeometry(4.4, 6.2);
    coreCard.rotateY((v * Math.PI) / 2 + 0.35);
    coreCard.translate(0, 5.5, 0);
    parts.push(coreCard);
  }

  const merged = mergeGeometries(parts, false);
  for (const p of parts) p.dispose();
  if (!merged) {
    throw new Error('Failed to merge Anatolian pine crown geometry');
  }
  merged.computeBoundingSphere();
  return merged;
}

/**
 * Builds a slightly curved, tapered gnarled Anatolian pine trunk with upper branch stubs.
 */
export function createAnatolianPineTrunkGeometry(): THREE.BufferGeometry {
  const parts: THREE.BufferGeometry[] = [];
  const lower = new THREE.CylinderGeometry(0.22, 0.36, 4.1, 7);
  lower.translate(0, 2.05, 0);
  parts.push(lower);

  const upper = new THREE.CylinderGeometry(0.09, 0.22, 4.2, 7);
  upper.rotateZ(0.045);
  upper.translate(0.08, 5.9, 0);
  parts.push(upper);

  // Subtle weathered dead lower branch stubs
  for (let i = 0; i < 3; i++) {
    const a = i * 2.1 + 0.4;
    const limb = new THREE.CylinderGeometry(0.04, 0.09, 1.45, 5);
    limb.rotateZ(1.12);
    limb.rotateY(a);
    limb.translate(Math.cos(a) * 0.48, 3.2 + i * 0.75, Math.sin(a) * 0.48);
    parts.push(limb);
  }

  const merged = mergeGeometries(parts, false);
  for (const p of parts) p.dispose();
  if (!merged) {
    throw new Error('Failed to merge Anatolian pine trunk geometry');
  }
  return merged;
}

/**
 * Builds a gnarled branching Anatolian Oak (Meşe) trunk geometry with forked main boughs.
 */
function createAnatolianOakTrunkGeometry(): THREE.BufferGeometry {
  const parts: THREE.BufferGeometry[] = [];
  const main = new THREE.CylinderGeometry(0.28, 0.46, 3.2, 7);
  main.translate(0, 1.6, 0);
  parts.push(main);

  const branches = [
    { rotZ: 0.48, rotY: 0.3, len: 2.3, y: 3.4, r: 0.55 },
    { rotZ: 0.54, rotY: 2.4, len: 2.1, y: 3.5, r: 0.5 },
    { rotZ: 0.44, rotY: 4.5, len: 2.2, y: 3.3, r: 0.52 },
  ];
  for (const br of branches) {
    const b = new THREE.CylinderGeometry(0.09, 0.19, br.len, 6);
    b.rotateZ(br.rotZ);
    b.rotateY(br.rotY);
    b.translate(Math.cos(br.rotY) * br.r, br.y, Math.sin(br.rotY) * br.r);
    parts.push(b);
  }

  const merged = mergeGeometries(parts, false);
  for (const p of parts) p.dispose();
  if (!merged) {
    throw new Error('Failed to merge Anatolian oak trunk geometry');
  }
  return merged;
}

/**
 * Builds an irregular multi-card organic Anatolian Oak (Meşe) leaf-cluster canopy.
 */
function createAnatolianOakCrownGeometry(): THREE.BufferGeometry {
  const parts: THREE.BufferGeometry[] = [];
  const lobes = [
    { x: 0.0, y: 5.35, z: 0.0, size: 3.9 },
    { x: 1.45, y: 4.55, z: 0.85, size: 3.1 },
    { x: -1.4, y: 4.65, z: 0.75, size: 3.0 },
    { x: 0.25, y: 4.5, z: -1.45, size: 3.2 },
    { x: -0.95, y: 5.45, z: -0.65, size: 2.8 },
    { x: 0.95, y: 5.35, z: -0.5, size: 2.75 },
  ];

  for (let i = 0; i < lobes.length; i++) {
    const lobe = lobes[i];
    // 3 intersecting foliage cards per lobe for rich 3D volume from all camera angles
    for (let k = 0; k < 3; k++) {
      const card = new THREE.PlaneGeometry(lobe.size, lobe.size * 0.92);
      card.rotateY((k * Math.PI) / 3 + i * 0.45);
      card.rotateX((k - 1) * 0.28);
      card.translate(lobe.x, lobe.y, lobe.z);
      parts.push(card);
    }
  }

  const merged = mergeGeometries(parts, false);
  for (const p of parts) p.dispose();
  if (!merged) {
    throw new Error('Failed to merge Anatolian oak crown geometry');
  }
  merged.computeBoundingSphere();
  return merged;
}

/**
 * Builds a crossed 3-card dry golden Anatolian grass tuft geometry.
 */
function createGrassTuftGeometry(): THREE.BufferGeometry {
  const parts: THREE.BufferGeometry[] = [];
  for (let i = 0; i < 3; i++) {
    const p = new THREE.PlaneGeometry(1.18, 0.82);
    p.translate(0, 0.38, 0);
    p.rotateY((i * Math.PI) / 3);
    parts.push(p);
  }
  const merged = mergeGeometries(parts, false);
  for (const p of parts) p.dispose();
  if (!merged) {
    throw new Error('Failed to merge grass tuft geometry');
  }
  return merged;
}

/**
 * Builds a low Mediterranean/Anatolian roadside scrub bush (Çalı) geometry.
 */
function createScrubBushGeometry(): THREE.BufferGeometry {
  const parts: THREE.BufferGeometry[] = [];
  for (let i = 0; i < 4; i++) {
    const p = new THREE.PlaneGeometry(1.85, 1.32);
    p.rotateX((i % 2 === 0 ? 1 : -1) * 0.26);
    p.rotateY((i * Math.PI) / 4);
    p.translate(0, 0.62, 0);
    parts.push(p);
  }
  const top = new THREE.PlaneGeometry(1.8, 1.8);
  top.rotateX(-Math.PI / 2 + 0.1);
  top.translate(0, 0.88, 0);
  parts.push(top);

  const merged = mergeGeometries(parts, false);
  for (const p of parts) p.dispose();
  if (!merged) {
    throw new Error('Failed to merge scrub bush geometry');
  }
  return merged;
}

/**
 * Builds an organically deformed Anatolian limestone boulder outcrop geometry.
 */
function createLimestoneRockGeometry(): THREE.BufferGeometry {
  const geo = new THREE.DodecahedronGeometry(1.25, 1);
  const pos = geo.attributes.position as THREE.BufferAttribute;
  for (let i = 0; i < pos.count; i++) {
    const vx = pos.getX(i);
    const vy = pos.getY(i);
    const vz = pos.getZ(i);
    const n =
      0.84 +
      0.22 * Math.sin(vx * 2.4 + vz * 1.9) +
      0.14 * Math.cos(vy * 3.1 - vx * 1.7);
    pos.setXYZ(i, vx * n * 1.25, Math.max(-0.45, vy * n * 0.68), vz * n);
  }
  geo.translate(0, 0.32, 0);
  geo.computeVertexNormals();
  return geo;
}

/**
 * Builds an authentic multi-part Anatolian municipal / residential building with
 * textured plaster walls, cut stone foundation plinth (subasman), ribbed terracotta kiremit roof,
 * eave fascia gutters, reflective multi-pane windows with mullions, and grounded contact shadow.
 */
function createAnatolianBuilding(
  w: number,
  h: number,
  d: number,
  wallMat: THREE.Material,
  pbr: ArchitecturalPBRLibrary,
  trimMat: THREE.Material,
  geometries: THREE.BufferGeometry[]
): THREE.Group {
  const b = new THREE.Group();

  // Grounded ambient-occlusion contact shadow around building foundation
  const shadowGeo = new THREE.PlaneGeometry(w + 4.4, d + 4.4);
  shadowGeo.rotateX(-Math.PI / 2);
  geometries.push(shadowGeo);
  const shadowPlane = new THREE.Mesh(shadowGeo, pbr.contactShadowMat);
  shadowPlane.position.y = 0.16;
  b.add(shadowPlane);

  // Cut-stone foundation plinth (subasman)
  const plinthGeo = new THREE.BoxGeometry(w + 0.42, 1.15, d + 0.42);
  geometries.push(plinthGeo);
  const plinth = new THREE.Mesh(plinthGeo, pbr.stonePlinthMat);
  plinth.position.y = 0.58;
  plinth.receiveShadow = true;
  plinth.castShadow = true;
  b.add(plinth);

  // Main textured stucco masonry hull
  const bodyGeo = new THREE.BoxGeometry(w, h, d);
  geometries.push(bodyGeo);
  const body = new THREE.Mesh(bodyGeo, wallMat);
  body.position.y = 1.15 + h * 0.5;
  body.castShadow = true;
  body.receiveShadow = true;
  b.add(body);

  // Ribbed terracotta pitched hip roof (Alaturka/Marsilya kiremit)
  const roofH = Math.min(3.5, Math.max(1.9, w * 0.24));
  const roofGeo = new THREE.ConeGeometry(Math.max(w, d) * 0.79, roofH, 4);
  roofGeo.rotateY(Math.PI / 4);
  roofGeo.scale(w / Math.max(w, d), 1, d / Math.max(w, d));
  geometries.push(roofGeo);
  const roof = new THREE.Mesh(roofGeo, pbr.terracottaRoofMat);
  roof.position.y = 1.15 + h + roofH * 0.5;
  roof.castShadow = true;
  roof.receiveShadow = true;
  b.add(roof);

  // Eave fascia cornice & rainwater gutter trim
  const corniceGeo = new THREE.BoxGeometry(w + 0.72, 0.26, d + 0.72);
  geometries.push(corniceGeo);
  const cornice = new THREE.Mesh(corniceGeo, trimMat);
  cornice.position.y = 1.15 + h + 0.08;
  b.add(cornice);

  // Reflective multi-pane windows with PVC mullions on front & back facades
  const floors = Math.max(1, Math.floor(h / 3.1));
  const cols = Math.max(2, Math.floor(w / 3.2));
  const winGeo = new THREE.BoxGeometry(1.25, 1.48, 0.14);
  const sillGeo = new THREE.BoxGeometry(1.4, 0.1, 0.26);
  geometries.push(winGeo, sillGeo);

  for (let f = 0; f < floors; f++) {
    const wy = 2.65 + f * 3.0;
    if (wy > h + 0.2) break;
    for (let c = 0; c < cols; c++) {
      const wx = -w * 0.5 + ((c + 0.5) / cols) * w;
      const winF = new THREE.Mesh(winGeo, pbr.windowGlassMat);
      winF.position.set(wx, wy, d * 0.5 + 0.04);
      const sillF = new THREE.Mesh(sillGeo, pbr.stonePlinthMat);
      sillF.position.set(wx, wy - 0.78, d * 0.5 + 0.08);

      const winB = new THREE.Mesh(winGeo, pbr.windowGlassMat);
      winB.position.set(wx, wy, -d * 0.5 - 0.04);
      const sillB = new THREE.Mesh(sillGeo, pbr.stonePlinthMat);
      sillB.position.set(wx, wy - 0.78, -d * 0.5 - 0.08);

      b.add(winF, sillF, winB, sillB);
    }
  }

  return b;
}

/**
 * Builds a traditional Kütahya Germiyan timber-framed cantilevered Ottoman mansion (Germiyan Konağı)
 * with cut-stone ground floor, overhanging upper bay (cumba), dark wood framing beams & kiremit roof.
 */
function createGermiyanMansion(
  w: number,
  d: number,
  pbr: ArchitecturalPBRLibrary,
  timberMat: THREE.Material,
  geometries: THREE.BufferGeometry[]
): THREE.Group {
  const m = new THREE.Group();

  const groundGeo = new THREE.BoxGeometry(w, 3.4, d);
  const upperGeo = new THREE.BoxGeometry(w + 1.4, 3.8, d + 1.4);
  const roofH = 2.6;
  const roofGeo = new THREE.ConeGeometry(Math.max(w + 1.8, d + 1.8) * 0.78, roofH, 4);
  roofGeo.rotateY(Math.PI / 4);
  roofGeo.scale((w + 1.8) / Math.max(w + 1.8, d + 1.8), 1, (d + 1.8) / Math.max(w + 1.8, d + 1.8));
  const beamHGeo = new THREE.BoxGeometry(w + 1.55, 0.2, d + 1.55);
  const beamVGeo = new THREE.BoxGeometry(0.18, 3.8, 0.18);
  const winGeo = new THREE.BoxGeometry(1.15, 1.55, 0.14);

  geometries.push(groundGeo, upperGeo, roofGeo, beamHGeo, beamVGeo, winGeo);

  const ground = new THREE.Mesh(groundGeo, pbr.stonePlinthMat);
  ground.position.y = 1.7;
  ground.castShadow = true;
  ground.receiveShadow = true;

  const upper = new THREE.Mesh(upperGeo, pbr.stuccoCreamMat);
  upper.position.y = 5.3;
  upper.castShadow = true;
  upper.receiveShadow = true;

  const belt = new THREE.Mesh(beamHGeo, timberMat);
  belt.position.y = 3.48;
  const eave = new THREE.Mesh(beamHGeo, timberMat);
  eave.position.y = 7.15;

  const roof = new THREE.Mesh(roofGeo, pbr.terracottaRoofMat);
  roof.position.y = 7.2 + roofH * 0.5;
  roof.castShadow = true;

  m.add(ground, upper, belt, eave, roof);

  // Corner & bay dark timber framing posts + traditional Ottoman upper-floor windows
  for (const sx of [-1, 1]) {
    for (const sz of [-1, 1]) {
      const post = new THREE.Mesh(beamVGeo, timberMat);
      post.position.set(sx * ((w + 1.4) * 0.5), 5.3, sz * ((d + 1.4) * 0.5));
      m.add(post);
    }
  }
  const cols = Math.max(3, Math.floor(w / 2.6));
  for (let c = 0; c < cols; c++) {
    const wx = -w * 0.45 + (c / Math.max(1, cols - 1)) * (w * 0.9);
    const wf = new THREE.Mesh(winGeo, pbr.windowGlassMat);
    wf.position.set(wx, 5.4, (d + 1.4) * 0.5 + 0.04);
    const wb = new THREE.Mesh(winGeo, pbr.windowGlassMat);
    wb.position.set(wx, 5.4, -(d + 1.4) * 0.5 - 0.04);
    m.add(wf, wb);
  }

  return m;
}

/**
 * Builds the iconic stylized Anatolian Town Mosque (or Kütahya Ulu Camii with twin minarets).
 */
function createAslanapaMosque(
  pbr: ArchitecturalPBRLibrary,
  domeMat: THREE.Material,
  goldMat: THREE.Material,
  geometries: THREE.BufferGeometry[],
  twinMinarets = false
): THREE.Group {
  const m = new THREE.Group();

  const shadowGeo = new THREE.PlaneGeometry(22, 22);
  shadowGeo.rotateX(-Math.PI / 2);
  const baseGeo = new THREE.BoxGeometry(16, 1.25, 16);
  const hallGeo = new THREE.BoxGeometry(14.5, 8.2, 14.5);
  const drumGeo = new THREE.CylinderGeometry(5.8, 6.1, 2.0, 16);
  const domeGeo = new THREE.SphereGeometry(5.9, 18, 12, 0, Math.PI * 2, 0, Math.PI * 0.52);
  const finialGeo = new THREE.CylinderGeometry(0.08, 0.12, 1.9, 8);
  const minaretBaseGeo = new THREE.BoxGeometry(2.6, 5.2, 2.6);
  const minaretShaftGeo = new THREE.CylinderGeometry(0.78, 0.96, 18.5, 14);
  const serefeGeo = new THREE.CylinderGeometry(1.38, 1.1, 0.95, 14);
  const spireGeo = new THREE.ConeGeometry(0.84, 5.2, 14);
  const winGeo = new THREE.BoxGeometry(1.6, 2.6, 0.2);

  geometries.push(
    shadowGeo,
    baseGeo,
    hallGeo,
    drumGeo,
    domeGeo,
    finialGeo,
    minaretBaseGeo,
    minaretShaftGeo,
    serefeGeo,
    spireGeo,
    winGeo
  );

  const shadow = new THREE.Mesh(shadowGeo, pbr.contactShadowMat);
  shadow.position.y = 0.15;

  const base = new THREE.Mesh(baseGeo, pbr.stonePlinthMat);
  base.position.y = 0.625;
  base.receiveShadow = true;
  const hall = new THREE.Mesh(hallGeo, pbr.stuccoCreamMat);
  hall.position.y = 5.35;
  hall.castShadow = true;
  hall.receiveShadow = true;

  const drum = new THREE.Mesh(drumGeo, pbr.stonePlinthMat);
  drum.position.y = 10.25;
  const dome = new THREE.Mesh(domeGeo, domeMat);
  dome.position.y = 11.15;
  dome.castShadow = true;

  const finial = new THREE.Mesh(finialGeo, goldMat);
  finial.position.y = 17.65;

  const mBase = new THREE.Mesh(minaretBaseGeo, pbr.stonePlinthMat);
  mBase.position.set(8.2, 2.6, 6.2);
  mBase.castShadow = true;

  const mShaft = new THREE.Mesh(minaretShaftGeo, pbr.stuccoCreamMat);
  mShaft.position.set(8.2, 14.2, 6.2);
  mShaft.castShadow = true;

  const serefe = new THREE.Mesh(serefeGeo, pbr.stonePlinthMat);
  serefe.position.set(8.2, 19.6, 6.2);

  const spire = new THREE.Mesh(spireGeo, domeMat);
  spire.position.set(8.2, 26.0, 6.2);
  spire.castShadow = true;

  const mFinial = new THREE.Mesh(finialGeo, goldMat);
  mFinial.position.set(8.2, 29.2, 6.2);

  for (let i = -1; i <= 1; i++) {
    const w1 = new THREE.Mesh(winGeo, pbr.windowGlassMat);
    w1.position.set(i * 4.2, 5.4, 7.3);
    const w2 = new THREE.Mesh(winGeo, pbr.windowGlassMat);
    w2.position.set(i * 4.2, 5.4, -7.3);
    m.add(w1, w2);
  }

  m.add(shadow, base, hall, drum, dome, finial, mBase, mShaft, serefe, spire, mFinial);

  if (twinMinarets) {
    const mBase2 = new THREE.Mesh(minaretBaseGeo, pbr.stonePlinthMat);
    mBase2.position.set(-8.2, 2.6, 6.2);
    mBase2.castShadow = true;
    const mShaft2 = new THREE.Mesh(minaretShaftGeo, pbr.stuccoCreamMat);
    mShaft2.position.set(-8.2, 14.2, 6.2);
    mShaft2.castShadow = true;
    const serefe2 = new THREE.Mesh(serefeGeo, pbr.stonePlinthMat);
    serefe2.position.set(-8.2, 19.6, 6.2);
    const spire2 = new THREE.Mesh(spireGeo, domeMat);
    spire2.position.set(-8.2, 26.0, 6.2);
    spire2.castShadow = true;
    const mFinial2 = new THREE.Mesh(finialGeo, goldMat);
    mFinial2.position.set(-8.2, 29.2, 6.2);
    m.add(mBase2, mShaft2, serefe2, spire2, mFinial2);
  }

  return m;
}

/**
 * Builds all 3D Anatolian landmarks, town/city PBR architecture, mosque, waving Turkish flag,
 * bespoke track landmarks, streetlights, naturalistic multi-tier Karaçam pine & Meşe oak forests,
 * dry golden Anatolian grass tufts, scrub bushes, and limestone outcrops.
 */
export function buildEnvironmentProps(
  spline: RoadSpline,
  maxAnisotropy: number,
  track: TrackDefinition = ASLANAPA_TRACK
): BuiltEnvironment {
  const isKutahya = track.id === 'kutahya';
  const group = new THREE.Group();
  group.name = 'KutahyaEnvironmentProps';

  const geometries: THREE.BufferGeometry[] = [];
  const materials: THREE.Material[] = [];
  const textures: THREE.Texture[] = [];

  // Shared reusable procedural PBR architectural & foliage texture library
  const pbr = createArchitecturalPBRLibrary(maxAnisotropy);

  const flagTex = createTurkishFlagTexture(maxAnisotropy);
  textures.push(flagTex);

  const trimMat = new THREE.MeshStandardMaterial({ color: 0x3b4452, roughness: 0.62, metalness: 0.22 });
  const timberMat = new THREE.MeshStandardMaterial({ color: 0x3b2618, roughness: 0.84, metalness: 0.04 });
  const domeMat = new THREE.MeshStandardMaterial({ color: 0x627081, roughness: 0.36, metalness: 0.64 });
  const goldMat = new THREE.MeshStandardMaterial({ color: 0xe5b24c, roughness: 0.26, metalness: 0.88 });
  const streetLampBulbMat = new THREE.MeshStandardMaterial({
    color: 0xfef3c7,
    emissive: new THREE.Color(0xfbbf24),
    emissiveIntensity: 0.15,
    roughness: 0.2,
  });

  materials.push(trimMat, timberMat, domeMat, goldMat, streetLampBulbMat);

  // --- 1. District / City Center Buildings, Germiyan Konakları & Iconic Mosque ---
  const townBuildings: { x: number; z: number; w: number; h: number; d: number; rotY: number; ochre?: boolean }[] = isKutahya
    ? [
        // Zafer Meydanı & Atatürk Bulvarı urban buildings (leaving x=+10..+42, z=-45..-8 open for Çinili Vazo plaza!)
        { x: -28, z: -22, w: 18, h: 12.8, d: 12, rotY: 0.04 }, // Kütahya Valilik / Belediye
        { x: -30, z: 26, w: 15, h: 11.2, d: 11, rotY: 0.08, ochre: true },
        { x: -32, z: -76, w: 16, h: 13.5, d: 11, rotY: -0.02 },
        { x: -54, z: -38, w: 14, h: 10.8, d: 10, rotY: 0.16, ochre: true },
        { x: 30, z: 36, w: 15, h: 11.4, d: 11, rotY: -0.08, ochre: true },
        { x: 52, z: -24, w: 15, h: 12.2, d: 12, rotY: -0.06 },
        { x: 34, z: -88, w: 16, h: 13.2, d: 11, rotY: -0.1, ochre: true },
        { x: 54, z: -124, w: 14, h: 11.5, d: 11, rotY: -0.22 },
      ]
    : [
        { x: -24, z: -22, w: 14, h: 9.2, d: 11, rotY: 0.05 }, // Belediye binası
        { x: -26, z: -56, w: 12, h: 7.4, d: 10, rotY: -0.02, ochre: true },
        { x: -28, z: 22, w: 11, h: 6.8, d: 9.5, rotY: 0.12, ochre: true },
        { x: 26, z: -18, w: 12, h: 7.2, d: 10, rotY: -0.06, ochre: true },
        { x: 28, z: 28, w: 12.5, h: 7.5, d: 10, rotY: -0.1 },
        { x: -46, z: -38, w: 11, h: 6.2, d: 9.5, rotY: 0.2, ochre: true },
        { x: 48, z: -32, w: 12, h: 6.4, d: 10, rotY: -0.15 },
        { x: 46, z: -98, w: 11, h: 6.5, d: 9.5, rotY: -0.08, ochre: true },
      ];

  const extraExclusions: { x: number; z: number; r: number }[] = [];

  for (const tb of townBuildings) {
    const b = createAnatolianBuilding(
      tb.w,
      tb.h,
      tb.d,
      tb.ochre ? pbr.stuccoOchreMat : pbr.stuccoCreamMat,
      pbr,
      trimMat,
      geometries
    );
    const y = spline.getTerrainHeightAt(tb.x, tb.z);
    b.position.set(tb.x, y - 0.15, tb.z);
    b.rotation.y = tb.rotY;
    group.add(b);
    extraExclusions.push({ x: tb.x, z: tb.z, r: Math.max(tb.w, tb.d) * 0.8 + 4 });
  }

  // Historic Cantilevered Germiyan Timber-Framed Mansions (Germiyan Konakları) along Kütahya Old Town!
  if (isKutahya) {
    const mansionTs = [0.872, 0.892, 0.914, 0.936, 0.956];
    for (let mi = 0; mi < mansionTs.length; mi++) {
      const mt = mansionTs[mi];
      const pose = spline.getInterpolatedPose(mt);
      for (const side of [-1, 1]) {
        if (mi === 1 && side === -1) continue; // Reserved for Kütahya Ulu Camii
        const off = pose.width * 0.5 + 15.5;
        const mx = pose.position.x + pose.right.x * off * side;
        const mz = pose.position.z + pose.right.z * off * side;
        const proj = spline.projectPoint(mx, mz);
        if (proj.distanceFromCenter < proj.roadWidth * 0.5 + 10) continue;
        const my = spline.getTerrainHeightAt(mx, mz);
        const mansion = createGermiyanMansion(10.5 + (mi % 2) * 1.8, 8.5, pbr, timberMat, geometries);
        mansion.position.set(mx, my - 0.12, mz);
        mansion.rotation.y = Math.atan2(-pose.right.x * side, -pose.right.z * side);
        group.add(mansion);
        extraExclusions.push({ x: mx, z: mz, r: 14 });
      }
    }
  }

  // Iconic Mosque: Aslanapa Town Mosque OR twin-minaret Kütahya Ulu Camii along Germiyan Sokağı
  const mosque = createAslanapaMosque(pbr, domeMat, goldMat, geometries, isKutahya);
  let mosqueX = -38;
  let mosqueZ = -168;
  if (isKutahya) {
    const mPose = spline.getInterpolatedPose(0.892);
    const mOff = mPose.width * 0.5 + 24.0;
    mosqueX = mPose.position.x - mPose.right.x * mOff;
    mosqueZ = mPose.position.z - mPose.right.z * mOff;
    mosque.rotation.y = Math.atan2(mPose.right.x, mPose.right.z);
  } else {
    mosque.rotation.y = 0.28;
  }
  mosque.position.set(mosqueX, spline.getTerrainHeightAt(mosqueX, mosqueZ) - 0.1, mosqueZ);
  group.add(mosque);

  // --- 2. Tall Turkish Flag Pole at Town / Zafer Meydanı Square ---
  const flagX = isKutahya ? -16.5 : 15.5;
  const flagZ = isKutahya ? -14 : -16;
  const flagBaseY = spline.getTerrainHeightAt(flagX, flagZ);
  const flagGroup = new THREE.Group();
  flagGroup.position.set(flagX, flagBaseY, flagZ);

  const flagPedestalGeo = new THREE.CylinderGeometry(1.1, 1.35, 0.9, 8);
  const flagPoleGeo = new THREE.CylinderGeometry(0.11, 0.18, 17.5, 10);
  const flagClothGeo = new THREE.PlaneGeometry(5.4, 3.6, 12, 6);
  flagClothGeo.translate(2.7, 0, 0);
  geometries.push(flagPedestalGeo, flagPoleGeo, flagClothGeo);

  const poleMat = new THREE.MeshStandardMaterial({ color: 0xe2e8f0, roughness: 0.3, metalness: 0.85 });
  const flagMat = new THREE.MeshStandardMaterial({
    color: 0xffffff,
    map: flagTex,
    roughness: 0.65,
    side: THREE.DoubleSide,
  });
  materials.push(poleMat, flagMat);

  const ped = new THREE.Mesh(flagPedestalGeo, pbr.stonePlinthMat);
  ped.position.y = 0.45;
  const fPole = new THREE.Mesh(flagPoleGeo, poleMat);
  fPole.position.y = 9.0;
  fPole.castShadow = true;

  const flagCloth = new THREE.Mesh(flagClothGeo, flagMat);
  flagCloth.position.set(0.12, 15.6, 0);
  flagCloth.rotation.y = 0.35;
  flagGroup.add(ped, fPole, flagCloth);
  group.add(flagGroup);

  // --- 3. 6 Bespoke Track Landmarks (Aslanapa OR Kütahya Merkez) ---
  const landmarks = isKutahya
    ? buildKutahyaMerkezLandmarks(spline, maxAnisotropy, pbr)
    : buildAslanapaLandmarks(spline, maxAnisotropy, pbr);
  group.add(landmarks.group);

  // --- 4. Streetlights along Center, Urban Boulevards & Divided Highway ---
  const lampPostGeo = new THREE.CylinderGeometry(0.08, 0.12, 7.6, 6);
  const lampArmGeo = new THREE.BoxGeometry(1.8, 0.12, 0.12);
  const lampHeadGeo = new THREE.BoxGeometry(0.65, 0.18, 0.35);
  geometries.push(lampPostGeo, lampArmGeo, lampHeadGeo);

  const lampPoleMat = new THREE.MeshStandardMaterial({ color: 0x334155, roughness: 0.42, metalness: 0.72 });
  materials.push(lampPoleMat);

  const lampRanges: { tStart: number; tEnd: number; step: number }[] = isKutahya
    ? [
        { tStart: 0.87, tEnd: 1.0, step: 0.014 },
        { tStart: 0.0, tEnd: 0.18, step: 0.014 },
        { tStart: 0.36, tEnd: 0.55, step: 0.02 },
      ]
    : [
        { tStart: 0.96, tEnd: 1.0, step: 0.012 },
        { tStart: 0.0, tEnd: 0.11, step: 0.014 },
        { tStart: 0.38, tEnd: 0.52, step: 0.022 },
      ];

  const lampPostMatrices: THREE.Matrix4[] = [];
  const lampArmMatrices: THREE.Matrix4[] = [];
  const lampBulbMatrices: THREE.Matrix4[] = [];
  const dummy = new THREE.Object3D();

  for (const r of lampRanges) {
    for (let t = r.tStart; t < r.tEnd; t += r.step) {
      const pose = spline.getInterpolatedPose(t);
      for (const side of [-1, 1]) {
        const off = pose.width * 0.5 + 2.15;
        const lx = pose.position.x + pose.right.x * off * side;
        const lz = pose.position.z + pose.right.z * off * side;
        const ly = spline.getTerrainHeightAt(lx, lz);

        dummy.position.set(lx, ly + 3.8, lz);
        dummy.rotation.set(0, pose.heading, 0);
        dummy.scale.set(1, 1, 1);
        dummy.updateMatrix();
        lampPostMatrices.push(dummy.matrix.clone());

        const armX = lx - pose.right.x * 0.85 * side;
        const armZ = lz - pose.right.z * 0.85 * side;
        dummy.position.set(armX, ly + 7.55, armZ);
        dummy.rotation.set(0, pose.heading, 0);
        dummy.updateMatrix();
        lampArmMatrices.push(dummy.matrix.clone());

        const bulbX = lx - pose.right.x * 1.55 * side;
        const bulbZ = lz - pose.right.z * 1.55 * side;
        dummy.position.set(bulbX, ly + 7.42, bulbZ);
        dummy.updateMatrix();
        lampBulbMatrices.push(dummy.matrix.clone());
      }
    }
  }

  if (lampPostMatrices.length > 0) {
    const postInst = new THREE.InstancedMesh(lampPostGeo, lampPoleMat, lampPostMatrices.length);
    const armInst = new THREE.InstancedMesh(lampArmGeo, lampPoleMat, lampArmMatrices.length);
    const bulbInst = new THREE.InstancedMesh(lampHeadGeo, streetLampBulbMat, lampBulbMatrices.length);

    for (let i = 0; i < lampPostMatrices.length; i++) {
      postInst.setMatrixAt(i, lampPostMatrices[i]);
      armInst.setMatrixAt(i, lampArmMatrices[i]);
      bulbInst.setMatrixAt(i, lampBulbMatrices[i]);
    }
    postInst.computeBoundingSphere();
    armInst.computeBoundingSphere();
    bulbInst.computeBoundingSphere();
    group.add(postInst, armInst, bulbInst);
  }

  // --- 5. Naturalistic Anatolian Karaçam Pine & Meşe Oak Forests + Roadside Grass, Scrub & Limestone Rocks ---
  const pineTrunkGeo = createAnatolianPineTrunkGeometry();
  const pineCrownGeo = createAnatolianPineCrownGeometry();
  const oakTrunkGeo = createAnatolianOakTrunkGeometry();
  const oakCrownGeo = createAnatolianOakCrownGeometry();
  const grassGeo = createGrassTuftGeometry();
  const scrubGeo = createScrubBushGeometry();
  const rockGeo = createLimestoneRockGeometry();

  const hayBaleGeo = new THREE.CylinderGeometry(0.95, 0.95, 1.6, 10);
  hayBaleGeo.rotateZ(Math.PI / 2);
  hayBaleGeo.translate(0, 0.95, 0);

  geometries.push(
    pineTrunkGeo,
    pineCrownGeo,
    oakTrunkGeo,
    oakCrownGeo,
    grassGeo,
    scrubGeo,
    rockGeo,
    hayBaleGeo
  );

  const hayMat = new THREE.MeshStandardMaterial({ color: 0xbda058, roughness: 0.96 });
  materials.push(hayMat);

  let seed = 432026;
  const rand = () => {
    seed = (seed * 1664525 + 1013904223) >>> 0;
    return seed / 4294967296;
  };

  const pineMatrices: THREE.Matrix4[] = [];
  const pineColors: THREE.Color[] = [];
  const oakMatrices: THREE.Matrix4[] = [];
  const oakColors: THREE.Color[] = [];
  const grassMatrices: THREE.Matrix4[] = [];
  const grassColors: THREE.Color[] = [];
  const scrubMatrices: THREE.Matrix4[] = [];
  const scrubColors: THREE.Color[] = [];
  const rockMatrices: THREE.Matrix4[] = [];
  const hayMatrices: THREE.Matrix4[] = [];

  const isClearOfLandmarks = (wx: number, wz: number, extraMargin = 0): boolean => {
    if (Math.hypot(wx - mosqueX, wz - mosqueZ) < 24 + extraMargin) return false;
    for (const ex of extraExclusions) {
      if (Math.hypot(wx - ex.x, wz - ex.z) < ex.r + extraMargin) return false;
    }
    for (const poi of landmarks.pois) {
      if (Math.hypot(wx - poi.x, wz - poi.z) < poi.exclusionRadius + extraMargin) {
        return false;
      }
    }
    return true;
  };

  const samples = spline.samples;
  for (let i = 0; i < samples.length; i += 2) {
    const s = samples[i];
    const inTown = isKutahya ? s.t < 0.14 || s.t > 0.87 : s.t < 0.088 || s.t > 0.955;
    const inForest = s.t >= 0.54 && s.t <= 0.86;
    const inWheatFields = !isKutahya && s.t >= 0.14 && s.t <= 0.36;

    // 5A. Trees & Hay Bales
    const countPerSide = inTown ? 1 : inForest ? 3 : 2;
    for (const side of [-1, 1]) {
      for (let k = 0; k < countPerSide; k++) {
        const minDist = inTown ? 40 : s.width * 0.5 + 13;
        const maxDist = inForest ? 96 : 86;
        const dist = minDist + rand() * (maxDist - minDist);
        const jitter = (rand() - 0.5) * 14;
        const wx = s.position.x + s.right.x * dist * side + s.tangent.x * jitter;
        const wz = s.position.z + s.right.z * dist * side + s.tangent.z * jitter;

        const checkProj = spline.projectPoint(wx, wz);
        if (checkProj.distanceFromCenter < checkProj.roadWidth * 0.5 + 9.0) continue;
        if (!isClearOfLandmarks(wx, wz, 2)) continue;

        const wy = spline.getTerrainHeightAt(wx, wz);
        const scale = 0.85 + rand() * 0.48;
        const tiltX = (rand() - 0.5) * 0.08;
        const tiltZ = (rand() - 0.5) * 0.08;

        dummy.position.set(wx, wy - 0.18, wz);
        dummy.rotation.set(tiltX, rand() * Math.PI * 2, tiltZ);
        dummy.scale.set(scale, scale * (0.9 + rand() * 0.28), scale);
        dummy.updateMatrix();

        if (inWheatFields && rand() < 0.2) {
          dummy.rotation.set(0, rand() * Math.PI * 2, 0);
          dummy.scale.set(1, 1, 1);
          dummy.updateMatrix();
          hayMatrices.push(dummy.matrix.clone());
        } else if (inForest || rand() < 0.62) {
          pineMatrices.push(dummy.matrix.clone());
          // Natural muted Anatolian highland Karaçam tonal variation (multiplies foliage texture)
          const tint = new THREE.Color().setHSL(0.28 + (rand() - 0.5) * 0.04, 0.14, 0.84 + rand() * 0.2);
          pineColors.push(tint);
        } else {
          oakMatrices.push(dummy.matrix.clone());
          // Muted Mediterranean/Anatolian sun-baked olive-oak tint
          const tint = new THREE.Color().setHSL(0.18 + (rand() - 0.5) * 0.05, 0.16, 0.86 + rand() * 0.2);
          oakColors.push(tint);
        }
      }
    }

    // 5B. Dry Golden Anatolian Grass Tufts, Scrub Bushes & Limestone Outcrops along road verges!
    if (!inTown) {
      for (const side of [-1, 1]) {
        // Dry golden roadside grass tufts hugging outer banket
        for (let gIdx = 0; gIdx < 3; gIdx++) {
          const gDist = s.width * 0.5 + 3.4 + rand() * 14.5;
          const gj = (rand() - 0.5) * 12;
          const gx = s.position.x + s.right.x * gDist * side + s.tangent.x * gj;
          const gz = s.position.z + s.right.z * gDist * side + s.tangent.z * gj;

          const checkProj = spline.projectPoint(gx, gz);
          if (checkProj.distanceFromCenter < checkProj.roadWidth * 0.5 + 2.7) continue;
          if (!isClearOfLandmarks(gx, gz, -2)) continue;

          const gy = spline.getTerrainHeightAt(gx, gz);
          const gs = 0.78 + rand() * 0.72;
          dummy.position.set(gx, gy - 0.08, gz);
          dummy.rotation.set(0, rand() * Math.PI * 2, 0);
          dummy.scale.set(gs, gs * (0.82 + rand() * 0.42), gs);
          dummy.updateMatrix();
          grassMatrices.push(dummy.matrix.clone());
          grassColors.push(
            new THREE.Color().setHSL(0.12 + (rand() - 0.5) * 0.04, 0.18, 0.86 + rand() * 0.18)
          );
        }

        // Low dusty Anatolian scrub bushes (Çalı)
        if (rand() < 0.62) {
          const sDist = s.width * 0.5 + 6.5 + rand() * 24;
          const sj = (rand() - 0.5) * 12;
          const sx = s.position.x + s.right.x * sDist * side + s.tangent.x * sj;
          const sz = s.position.z + s.right.z * sDist * side + s.tangent.z * sj;
          const checkProj = spline.projectPoint(sx, sz);
          if (
            checkProj.distanceFromCenter >= checkProj.roadWidth * 0.5 + 5.2 &&
            isClearOfLandmarks(sx, sz, 0)
          ) {
            const sy = spline.getTerrainHeightAt(sx, sz);
            const ss = 0.72 + rand() * 0.68;
            dummy.position.set(sx, sy - 0.12, sz);
            dummy.rotation.set(0, rand() * Math.PI * 2, 0);
            dummy.scale.set(ss * 1.15, ss * 0.82, ss * 1.15);
            dummy.updateMatrix();
            scrubMatrices.push(dummy.matrix.clone());
            scrubColors.push(
              new THREE.Color().setHSL(0.18 + (rand() - 0.5) * 0.05, 0.15, 0.82 + rand() * 0.18)
            );
          }
        }

        // Anatolian limestone rocky outcrops (denser along Kureyşler & Çalköy mountain hairpins)
        if (rand() < (inForest ? 0.5 : 0.24)) {
          const rDist = s.width * 0.5 + 6.2 + rand() * 28;
          const rj = (rand() - 0.5) * 12;
          const rx = s.position.x + s.right.x * rDist * side + s.tangent.x * rj;
          const rz = s.position.z + s.right.z * rDist * side + s.tangent.z * rj;
          const checkProj = spline.projectPoint(rx, rz);
          if (
            checkProj.distanceFromCenter >= checkProj.roadWidth * 0.5 + 5.0 &&
            isClearOfLandmarks(rx, rz, 0)
          ) {
            const ry = spline.getTerrainHeightAt(rx, rz);
            const rs = 0.65 + rand() * 1.35;
            dummy.position.set(rx, ry - 0.24, rz);
            dummy.rotation.set((rand() - 0.5) * 0.3, rand() * Math.PI * 2, (rand() - 0.5) * 0.3);
            dummy.scale.set(rs * (0.9 + rand() * 0.5), rs * (0.55 + rand() * 0.45), rs);
            dummy.updateMatrix();
            rockMatrices.push(dummy.matrix.clone());
          }
        }
      }
    }
  }

  if (pineMatrices.length > 0) {
    const pTrunks = new THREE.InstancedMesh(pineTrunkGeo, pbr.barkMat, pineMatrices.length);
    const pCrowns = new THREE.InstancedMesh(pineCrownGeo, pbr.pineFoliageMat, pineMatrices.length);
    pTrunks.castShadow = true;
    pCrowns.castShadow = true;
    pCrowns.receiveShadow = true;
    for (let i = 0; i < pineMatrices.length; i++) {
      pTrunks.setMatrixAt(i, pineMatrices[i]);
      pCrowns.setMatrixAt(i, pineMatrices[i]);
      pCrowns.setColorAt(i, pineColors[i]);
    }
    pTrunks.instanceMatrix.needsUpdate = true;
    pCrowns.instanceMatrix.needsUpdate = true;
    if (pCrowns.instanceColor) pCrowns.instanceColor.needsUpdate = true;
    pTrunks.computeBoundingSphere();
    pCrowns.computeBoundingSphere();
    group.add(pTrunks, pCrowns);
  }

  if (oakMatrices.length > 0) {
    const oTrunks = new THREE.InstancedMesh(oakTrunkGeo, pbr.barkMat, oakMatrices.length);
    const oCrowns = new THREE.InstancedMesh(oakCrownGeo, pbr.oakFoliageMat, oakMatrices.length);
    oTrunks.castShadow = true;
    oCrowns.castShadow = true;
    oCrowns.receiveShadow = true;
    for (let i = 0; i < oakMatrices.length; i++) {
      oTrunks.setMatrixAt(i, oakMatrices[i]);
      oCrowns.setMatrixAt(i, oakMatrices[i]);
      oCrowns.setColorAt(i, oakColors[i]);
    }
    oTrunks.instanceMatrix.needsUpdate = true;
    oCrowns.instanceMatrix.needsUpdate = true;
    if (oCrowns.instanceColor) oCrowns.instanceColor.needsUpdate = true;
    oTrunks.computeBoundingSphere();
    oCrowns.computeBoundingSphere();
    group.add(oTrunks, oCrowns);
  }

  if (grassMatrices.length > 0) {
    const grassInst = new THREE.InstancedMesh(grassGeo, pbr.grassTuftMat, grassMatrices.length);
    grassInst.receiveShadow = true;
    for (let i = 0; i < grassMatrices.length; i++) {
      grassInst.setMatrixAt(i, grassMatrices[i]);
      grassInst.setColorAt(i, grassColors[i]);
    }
    grassInst.instanceMatrix.needsUpdate = true;
    if (grassInst.instanceColor) grassInst.instanceColor.needsUpdate = true;
    grassInst.computeBoundingSphere();
    group.add(grassInst);
  }

  if (scrubMatrices.length > 0) {
    const scrubInst = new THREE.InstancedMesh(scrubGeo, pbr.scrubMat, scrubMatrices.length);
    scrubInst.receiveShadow = true;
    for (let i = 0; i < scrubMatrices.length; i++) {
      scrubInst.setMatrixAt(i, scrubMatrices[i]);
      scrubInst.setColorAt(i, scrubColors[i]);
    }
    scrubInst.instanceMatrix.needsUpdate = true;
    if (scrubInst.instanceColor) scrubInst.instanceColor.needsUpdate = true;
    scrubInst.computeBoundingSphere();
    group.add(scrubInst);
  }

  if (rockMatrices.length > 0) {
    const rockInst = new THREE.InstancedMesh(rockGeo, pbr.rockMat, rockMatrices.length);
    rockInst.castShadow = true;
    rockInst.receiveShadow = true;
    for (let i = 0; i < rockMatrices.length; i++) {
      rockInst.setMatrixAt(i, rockMatrices[i]);
    }
    rockInst.instanceMatrix.needsUpdate = true;
    rockInst.computeBoundingSphere();
    group.add(rockInst);
  }

  if (hayMatrices.length > 0) {
    const hayInst = new THREE.InstancedMesh(hayBaleGeo, hayMat, hayMatrices.length);
    hayInst.castShadow = true;
    hayInst.receiveShadow = true;
    for (let i = 0; i < hayMatrices.length; i++) hayInst.setMatrixAt(i, hayMatrices[i]);
    hayInst.instanceMatrix.needsUpdate = true;
    hayInst.computeBoundingSphere();
    group.add(hayInst);
  }

  // Animate Turkish flag cloth gently in highland breeze
  const flagPosAttr = flagClothGeo.attributes.position as THREE.BufferAttribute;
  const origFlagX = new Float32Array(flagPosAttr.count);
  for (let i = 0; i < flagPosAttr.count; i++) {
    origFlagX[i] = flagPosAttr.getX(i);
  }

  return {
    group,
    landmarkPois: landmarks.pois,
    update: (elapsed: number) => {
      for (let i = 0; i < flagPosAttr.count; i++) {
        const x = origFlagX[i];
        const wave = Math.sin(x * 1.4 - elapsed * 4.5) * 0.14 * (x / 5.4);
        flagPosAttr.setZ(i, wave);
      }
      flagPosAttr.needsUpdate = true;
      landmarks.update(elapsed);
    },
    setLightingMode: (tod: TimeOfDay) => {
      pbr.setWindowEmissiveIntensity(tod === 'night' ? 0.92 : tod === 'sunset' ? 0.38 : 0.08);
      streetLampBulbMat.emissiveIntensity = tod === 'night' ? 2.6 : tod === 'sunset' ? 0.9 : 0.15;
      landmarks.setLightingMode(tod);
    },
    setWeatherMode: (weather: WeatherMode) => {
      if (weather === 'snow') {
        // Frost-dusted Kütahya highland Karaçam pines, oaks, grass tufts, boulders & terracotta kiremit roofs!
        pbr.pineFoliageMat.color.setHex(0xd8e8f0);
        pbr.oakFoliageMat.color.setHex(0xdce6ee);
        pbr.grassTuftMat.color.setHex(0xebf2f9);
        pbr.scrubMat.color.setHex(0xe2ebf3);
        pbr.rockMat.color.setHex(0xe2e8f0);
        pbr.terracottaRoofMat.color.setHex(0xe2d6d4);
        hayMat.color.setHex(0xe5dec9);
      } else if (weather === 'rain') {
        pbr.pineFoliageMat.color.setHex(0xd8e2dc);
        pbr.oakFoliageMat.color.setHex(0xd8e0d8);
        pbr.grassTuftMat.color.setHex(0xd8d2c4);
        pbr.scrubMat.color.setHex(0xd4dcd4);
        pbr.rockMat.color.setHex(0xc8cfd6);
        pbr.terracottaRoofMat.color.setHex(0xd8c8c2);
        hayMat.color.setHex(0xa88f4e);
      } else {
        pbr.pineFoliageMat.color.setHex(0xffffff);
        pbr.oakFoliageMat.color.setHex(0xffffff);
        pbr.grassTuftMat.color.setHex(0xffffff);
        pbr.scrubMat.color.setHex(0xffffff);
        pbr.rockMat.color.setHex(0xffffff);
        pbr.terracottaRoofMat.color.setHex(0xffffff);
        hayMat.color.setHex(0xbda058);
      }
    },
    dispose: () => {
      landmarks.dispose();
      pbr.dispose();
      for (const g of geometries) g.dispose();
      for (const m of materials) m.dispose();
      for (const t of textures) t.dispose();
    },
  };
}
