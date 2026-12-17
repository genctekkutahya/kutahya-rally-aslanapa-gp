import * as THREE from 'three';
import { VehicleSpec } from '../config/vehicles';
import { createLuxuryFleetCar } from './models/createLuxuryFleet';
import { createToggT10X } from './models/createToggT10X';

export interface CarMeshRig {
  root: THREE.Group;
  bodyGroup: THREE.Group; // Tilts for suspension roll & pitch
  frontSteerPivots: THREE.Group[];
  frontWheels: THREE.Object3D[];
  rearWheels: THREE.Object3D[];
  wheels: THREE.Object3D[];
  brakeLightMat: THREE.MeshStandardMaterial;
  headlightConeLeft: THREE.Mesh;
  headlightConeRight: THREE.Mesh;
  nitroFlames: THREE.Mesh[];
  exhaustStackLocalPos?: THREE.Vector3; // Top of tractor vertical exhaust stack
  setPaintColor: (hex: string) => void;
  setBrakeLight: (active: boolean) => void;
  setHeadlights: (on: boolean) => void;
  setHighBeamFlash?: (active: boolean) => void;
  setNitroFlames: (intensity: number, elapsed: number) => void;
  updateBeacon: (elapsed: number) => void;
  dispose: () => void;
}

export interface FarmTrailerRig {
  root: THREE.Group;
  wheels: THREE.Object3D[];
  dispose: () => void;
}

/**
 * Generates an authentic Turkish license plate CanvasTexture (blue TR band + 43 Kütahya code).
 */
function createTurkishPlateTexture(plateText: string, maxAnisotropy: number): THREE.CanvasTexture {
  const c = document.createElement('canvas');
  c.width = 256;
  c.height = 64;
  const ctx = c.getContext('2d')!;

  ctx.fillStyle = '#f8fafc';
  ctx.fillRect(0, 0, 256, 64);

  ctx.strokeStyle = '#0f172a';
  ctx.lineWidth = 5;
  ctx.strokeRect(2.5, 2.5, 251, 59);

  // Authentic Turkish blue left band with TR lettering
  ctx.fillStyle = '#0047ab';
  ctx.fillRect(5, 5, 34, 54);
  ctx.fillStyle = '#ffffff';
  ctx.font = 'bold 17px "Plus Jakarta Sans", sans-serif';
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  ctx.fillText('TR', 22, 42);

  // Plate registration characters
  ctx.fillStyle = '#0f172a';
  ctx.font = 'bold 32px "JetBrains Mono", monospace';
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  ctx.fillText(plateText, 146, 35);

  const tex = new THREE.CanvasTexture(c);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.anisotropy = maxAnisotropy;
  return tex;
}

function createContactShadowTexture(): THREE.CanvasTexture {
  const c = document.createElement('canvas');
  c.width = 128;
  c.height = 128;
  const ctx = c.getContext('2d')!;
  const grad = ctx.createRadialGradient(64, 64, 14, 64, 64, 62);
  grad.addColorStop(0, 'rgba(0, 0, 0, 0.75)');
  grad.addColorStop(0.65, 'rgba(0, 0, 0, 0.34)');
  grad.addColorStop(1, 'rgba(0, 0, 0, 0)');
  ctx.fillStyle = grad;
  ctx.fillRect(0, 0, 128, 128);
  const tex = new THREE.CanvasTexture(c);
  tex.colorSpace = THREE.SRGBColorSpace;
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

function createSlowVehicleTriangleTexture(maxAnisotropy: number): THREE.CanvasTexture {
  const c = document.createElement('canvas');
  c.width = 128;
  c.height = 128;
  const ctx = c.getContext('2d')!;
  ctx.clearRect(0, 0, 128, 128);
  ctx.beginPath();
  ctx.moveTo(64, 10);
  ctx.lineTo(118, 114);
  ctx.lineTo(10, 114);
  ctx.closePath();
  ctx.fillStyle = '#f97316';
  ctx.fill();
  ctx.lineWidth = 14;
  ctx.strokeStyle = '#dc2626';
  ctx.stroke();

  const tex = new THREE.CanvasTexture(c);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.anisotropy = maxAnisotropy;
  return tex;
}

interface SharedMats {
  paint: THREE.MeshPhysicalMaterial;
  darkTrim: THREE.MeshStandardMaterial;
  bumperMatte: THREE.MeshStandardMaterial;
  glass: THREE.MeshPhysicalMaterial;
  chrome: THREE.MeshStandardMaterial;
  rim: THREE.MeshStandardMaterial;
  tire: THREE.MeshStandardMaterial;
  headlight: THREE.MeshStandardMaterial;
  drl: THREE.MeshStandardMaterial;
  amber: THREE.MeshStandardMaterial;
  brakeLight: THREE.MeshStandardMaterial;
  plate: THREE.MeshStandardMaterial;
  flame: THREE.MeshBasicMaterial;
  cone: THREE.MeshBasicMaterial;
  shadow: THREE.MeshBasicMaterial;
}

function createStandardWheel(
  radius: number,
  width: number,
  style: 'slx' | 'steel' | 'tractor_front' | 'tractor_rear',
  mats: SharedMats,
  geometries: THREE.BufferGeometry[],
  materials: THREE.Material[]
): THREE.Group {
  const assembly = new THREE.Group();

  const tireGeo = new THREE.CylinderGeometry(radius, radius, width, style === 'tractor_rear' ? 20 : 18);
  tireGeo.rotateZ(Math.PI / 2);
  geometries.push(tireGeo);
  const tire = new THREE.Mesh(tireGeo, mats.tire);
  tire.castShadow = true;
  assembly.add(tire);

  // Chunky agricultural tread lugs for tractor rear wheels!
  if (style === 'tractor_rear') {
    const lugCount = 16;
    const lugGeo = new THREE.BoxGeometry(width * 0.94, 0.1, 0.14);
    geometries.push(lugGeo);
    for (let i = 0; i < lugCount; i++) {
      const a = (i / lugCount) * Math.PI * 2;
      const lug = new THREE.Mesh(lugGeo, mats.tire);
      lug.position.set(0, Math.cos(a) * (radius + 0.025), Math.sin(a) * (radius + 0.025));
      lug.rotation.x = -a;
      assembly.add(lug);
    }

    const tractorRimMat = new THREE.MeshStandardMaterial({
      color: 0xeab308,
      roughness: 0.38,
      metalness: 0.55,
    });
    materials.push(tractorRimMat);

    const rimGeo = new THREE.CylinderGeometry(radius * 0.56, radius * 0.56, width + 0.03, 16);
    rimGeo.rotateZ(Math.PI / 2);
    const hubGeo = new THREE.CylinderGeometry(radius * 0.22, radius * 0.26, width + 0.09, 12);
    hubGeo.rotateZ(Math.PI / 2);
    geometries.push(rimGeo, hubGeo);

    assembly.add(new THREE.Mesh(rimGeo, tractorRimMat));
    assembly.add(new THREE.Mesh(hubGeo, mats.darkTrim));
    return assembly;
  }

  if (style === 'tractor_front') {
    const rimGeo = new THREE.CylinderGeometry(radius * 0.54, radius * 0.54, width + 0.025, 14);
    rimGeo.rotateZ(Math.PI / 2);
    const hubGeo = new THREE.CylinderGeometry(radius * 0.22, radius * 0.22, width + 0.06, 10);
    hubGeo.rotateZ(Math.PI / 2);
    geometries.push(rimGeo, hubGeo);
    assembly.add(new THREE.Mesh(rimGeo, mats.rim), new THREE.Mesh(hubGeo, mats.darkTrim));
    return assembly;
  }

  if (style === 'steel') {
    // Classic Tofaş Şahin steel wheel + bright silver center hubcap
    const steelGeo = new THREE.CylinderGeometry(radius * 0.65, radius * 0.65, width + 0.015, 14);
    steelGeo.rotateZ(Math.PI / 2);
    const capGeo = new THREE.CylinderGeometry(radius * 0.34, radius * 0.38, width + 0.045, 12);
    capGeo.rotateZ(Math.PI / 2);
    geometries.push(steelGeo, capGeo);
    assembly.add(new THREE.Mesh(steelGeo, mats.darkTrim), new THREE.Mesh(capGeo, mats.chrome));
    return assembly;
  }

  if (style === 'slx') {
    // Signature 5-spoke classic Tofaş Doğan SLX alloy wheel
    const barrelGeo = new THREE.CylinderGeometry(radius * 0.68, radius * 0.68, width + 0.015, 16);
    barrelGeo.rotateZ(Math.PI / 2);
    const spokeGeo = new THREE.BoxGeometry(width + 0.035, radius * 0.62, 0.065);
    const centerGeo = new THREE.CylinderGeometry(radius * 0.18, radius * 0.18, width + 0.05, 10);
    centerGeo.rotateZ(Math.PI / 2);
    geometries.push(barrelGeo, spokeGeo, centerGeo);

    assembly.add(new THREE.Mesh(barrelGeo, mats.darkTrim));
    for (let i = 0; i < 5; i++) {
      const a = (i / 5) * Math.PI * 2;
      const sp = new THREE.Mesh(spokeGeo, mats.chrome);
      sp.position.set(0, Math.cos(a) * radius * 0.32, Math.sin(a) * radius * 0.32);
      sp.rotation.x = -a;
      assembly.add(sp);
    }
    assembly.add(new THREE.Mesh(centerGeo, mats.rim));
    return assembly;
  }

  // Default SLX wheel fallback already handled above
  return assembly;
}

/**
 * Procedurally constructs one of the 4 iconic Turkish vehicles (Togg T10X, Tofaş Doğan SLX,
 * Tofaş Şahin, or Anadolu Traktör 43) with tailored geometry, Kütahya 43 license plates,
 * live paint swapping, steering front wheels, headlights, brake lights, nitro flames, and tractor beacon.
 * Forward direction is +Z.
 */
export function createCarMesh(
  spec: VehicleSpec,
  maxAnisotropy: number,
  colorOverride?: { primary?: string; accent?: string; plate?: string }
): CarMeshRig {
  const primaryHex = colorOverride?.primary ?? spec.primaryColor;
  const plateStr = colorOverride?.plate ?? spec.plate;

  // Dedicated showroom-grade sculpted C-SUV builder for TOGG T10X
  if (spec.archetype === 'togg_t10x') {
    const plateTex = createTurkishPlateTexture(plateStr, maxAnisotropy);
    const shadowTex = createContactShadowTexture();
    const rig = createToggT10X({
      spec,
      maxAnisotropy,
      primaryHex,
      plateTexture: plateTex,
      contactShadowTexture: shadowTex,
    });
    const innerDispose = rig.dispose;
    rig.dispose = () => {
      innerDispose();
      plateTex.dispose();
      shadowTex.dispose();
    };
    return rig;
  }

  // Dedicated showroom-grade sculpted builders for Mercedes-Benz S-Class, BMW M3, and Tesla Model Y
  if (
    spec.archetype === 'mercedes_s_class' ||
    spec.archetype === 'bmw_m_sedan' ||
    spec.archetype === 'tesla_model_y'
  ) {
    const plateTex = createTurkishPlateTexture(plateStr, maxAnisotropy);
    const shadowTex = createContactShadowTexture();
    const rig = createLuxuryFleetCar({
      spec,
      maxAnisotropy,
      primaryHex,
      plateTexture: plateTex,
      contactShadowTexture: shadowTex,
    });
    const innerDispose = rig.dispose;
    rig.dispose = () => {
      innerDispose();
      plateTex.dispose();
      shadowTex.dispose();
    };
    return rig;
  }

  const root = new THREE.Group();
  const bodyGroup = new THREE.Group();
  root.add(bodyGroup);

  const geometries: THREE.BufferGeometry[] = [];
  const materials: THREE.Material[] = [];
  const textures: THREE.Texture[] = [];

  const paintMat = new THREE.MeshPhysicalMaterial({
    color: new THREE.Color(primaryHex),
    roughness: spec.archetype === 'anadolu_tractor' ? 0.34 : 0.22,
    metalness: spec.archetype === 'tofas_sahin' ? 0.18 : 0.38,
    clearcoat: 0.82,
    clearcoatRoughness: 0.12,
  });
  const darkTrimMat = new THREE.MeshStandardMaterial({
    color: 0x161920,
    roughness: 0.78,
    metalness: 0.16,
  });
  const bumperMatteMat = new THREE.MeshStandardMaterial({
    color: 0x1f232b,
    roughness: 0.9,
    metalness: 0.06,
  });
  const glassMat = new THREE.MeshPhysicalMaterial({
    color: 0x0b1220,
    roughness: 0.08,
    metalness: 0.25,
    clearcoat: 1.0,
    clearcoatRoughness: 0.06,
  });
  const chromeMat = new THREE.MeshStandardMaterial({
    color: 0xe2e8f0,
    roughness: 0.16,
    metalness: 0.94,
  });
  const rimMat = new THREE.MeshStandardMaterial({
    color: new THREE.Color(spec.rimColor),
    roughness: 0.26,
    metalness: 0.85,
  });
  const tireMat = new THREE.MeshStandardMaterial({
    color: 0x14161a,
    roughness: 0.92,
    metalness: 0.04,
  });
  const headlightMat = new THREE.MeshStandardMaterial({
    color: 0xfefce8,
    emissive: new THREE.Color(0xfef9c3),
    emissiveIntensity: 1.35,
    roughness: 0.14,
  });
  const drlMat = new THREE.MeshStandardMaterial({
    color: 0xffffff,
    emissive: new THREE.Color(0xe0f2fe),
    emissiveIntensity: 1.85,
    roughness: 0.12,
  });
  const amberMat = new THREE.MeshStandardMaterial({
    color: 0xf59e0b,
    emissive: new THREE.Color(0xd97706),
    emissiveIntensity: 0.55,
    roughness: 0.25,
  });
  const brakeLightMat = new THREE.MeshStandardMaterial({
    color: 0x991b1b,
    emissive: new THREE.Color(0xef4444),
    emissiveIntensity: 0.55,
    roughness: 0.2,
  });
  const flameMat = new THREE.MeshBasicMaterial({
    color: spec.archetype === 'anadolu_tractor' ? 0xf97316 : 0x38bdf8,
    transparent: true,
    opacity: 0.0,
    depthWrite: false,
  });
  const beamAlphaTex = createSoftHeadlightBeamTexture();
  const coneMat = new THREE.MeshBasicMaterial({
    color: 0xfff3d4,
    alphaMap: beamAlphaTex,
    transparent: true,
    opacity: 0.06,
    blending: THREE.AdditiveBlending,
    depthWrite: false,
    fog: false,
    side: THREE.FrontSide,
  });

  const plateTex = createTurkishPlateTexture(plateStr, maxAnisotropy);
  const plateMat = new THREE.MeshStandardMaterial({
    color: 0xffffff,
    map: plateTex,
    roughness: 0.38,
    metalness: 0.1,
  });
  const shadowTex = createContactShadowTexture();
  const shadowMat = new THREE.MeshBasicMaterial({
    map: shadowTex,
    transparent: true,
    opacity: 0.78,
    depthWrite: false,
  });

  textures.push(plateTex, shadowTex, beamAlphaTex);
  materials.push(
    paintMat,
    darkTrimMat,
    bumperMatteMat,
    glassMat,
    chromeMat,
    rimMat,
    tireMat,
    headlightMat,
    drlMat,
    amberMat,
    brakeLightMat,
    flameMat,
    coneMat,
    plateMat,
    shadowMat
  );

  const mats: SharedMats = {
    paint: paintMat,
    darkTrim: darkTrimMat,
    bumperMatte: bumperMatteMat,
    glass: glassMat,
    chrome: chromeMat,
    rim: rimMat,
    tire: tireMat,
    headlight: headlightMat,
    drl: drlMat,
    amber: amberMat,
    brakeLight: brakeLightMat,
    plate: plateMat,
    flame: flameMat,
    cone: coneMat,
    shadow: shadowMat,
  };

  const p = spec.physics;
  const frontSteerPivots: THREE.Group[] = [];
  const frontWheels: THREE.Object3D[] = [];
  const rearWheels: THREE.Object3D[] = [];
  const nitroFlames: THREE.Mesh[] = [];

  // Shared headlight cones
  const coneGeo = new THREE.ConeGeometry(2.5, 24, 24, 1, true);
  coneGeo.rotateX(-Math.PI / 2);
  coneGeo.translate(0, 0, 12);
  const plateGeo = new THREE.PlaneGeometry(0.58, 0.145);
  const flameGeo = new THREE.ConeGeometry(0.14, 1.35, 8);
  flameGeo.rotateX(-Math.PI / 2);
  flameGeo.translate(0, 0, -0.68);
  geometries.push(coneGeo, plateGeo, flameGeo);

  const headlightConeLeft = new THREE.Mesh(coneGeo, coneMat);
  const headlightConeRight = new THREE.Mesh(coneGeo, coneMat);
  headlightConeLeft.rotation.x = 0.035;
  headlightConeRight.rotation.x = 0.035;
  headlightConeLeft.visible = false;
  headlightConeRight.visible = false;
  bodyGroup.add(headlightConeLeft, headlightConeRight);

  let beaconRotor: THREE.Object3D | null = null;
  let beaconGlowMat: THREE.MeshStandardMaterial | null = null;
  let exhaustStackLocalPos: THREE.Vector3 | undefined;

  const addPlate = (x: number, y: number, z: number, rotY = 0) => {
    const m = new THREE.Mesh(plateGeo, plateMat);
    m.position.set(x, y, z);
    m.rotation.y = rotY;
    bodyGroup.add(m);
  };

  const addWheelSet = (
    frontStyle: 'slx' | 'steel' | 'tractor_front',
    rearStyle: 'slx' | 'steel' | 'tractor_rear',
    frontR: number,
    rearR: number,
    frontW: number,
    rearW: number,
    frontTrack: number,
    rearTrack: number,
    frontZ: number,
    rearZ: number
  ) => {
    const fSpecs = [
      { x: -frontTrack * 0.5, z: frontZ },
      { x: frontTrack * 0.5, z: frontZ },
    ];
    for (const fw of fSpecs) {
      const wheel = createStandardWheel(frontR, frontW, frontStyle, mats, geometries, materials);
      const pivot = new THREE.Group();
      pivot.position.set(fw.x, frontR, fw.z);
      pivot.add(wheel);
      root.add(pivot);
      frontSteerPivots.push(pivot);
      frontWheels.push(wheel);
    }

    const rSpecs = [
      { x: -rearTrack * 0.5, z: rearZ },
      { x: rearTrack * 0.5, z: rearZ },
    ];
    for (const rw of rSpecs) {
      const wheel = createStandardWheel(rearR, rearW, rearStyle, mats, geometries, materials);
      wheel.position.set(rw.x, rearR, rw.z);
      root.add(wheel);
      rearWheels.push(wheel);
    }
  };

  // =========================================================================
  // 2 & 3. TOFAŞ DOĞAN SLX & TOFAŞ ŞAHİN (Iconic Boxy 1990s Turkish Sedans)
  // =========================================================================
  if (spec.archetype === 'tofas_dogan_slx' || spec.archetype === 'tofas_sahin') {
    const isSLX = spec.archetype === 'tofas_dogan_slx';
    const bodyW = 1.78;
    const bodyL = 4.38;
    const rideY = p.rideHeight;

    const shadowGeo = new THREE.PlaneGeometry(bodyW * 1.4, bodyL * 1.24);
    shadowGeo.rotateX(-Math.PI / 2);
    geometries.push(shadowGeo);
    const sh = new THREE.Mesh(shadowGeo, shadowMat);
    sh.position.y = 0.04;
    root.add(sh);

    // Classic boxy three-box lower beltline hull
    const hullGeo = new THREE.BoxGeometry(bodyW, 0.56, bodyL * 0.96);
    const hoodCreaseGeo = new THREE.BoxGeometry(0.08, 0.025, 1.32);
    const sideRubGeo = new THREE.BoxGeometry(0.04, 0.07, bodyL * 0.88);
    geometries.push(hullGeo, hoodCreaseGeo, sideRubGeo);

    const hull = new THREE.Mesh(hullGeo, paintMat);
    hull.position.set(0, rideY + 0.42, 0);
    hull.castShadow = true;
    hull.receiveShadow = true;
    bodyGroup.add(hull);

    // Subtle twin longitudinal hood power lines on Doğan SLX
    if (isSLX) {
      for (const hx of [-0.42, 0.42]) {
        const crease = new THREE.Mesh(hoodCreaseGeo, paintMat);
        crease.position.set(hx, rideY + 0.71, 1.32);
        bodyGroup.add(crease);
      }
    }

    // Classic black protective side trim strips
    for (const side of [-1, 1]) {
      const rub = new THREE.Mesh(sideRubGeo, darkTrimMat);
      rub.position.set(side * (bodyW * 0.5 + 0.01), rideY + 0.32, 0);
      bodyGroup.add(rub);
    }

    // Bumpers: Doğan SLX has body-colored bumpers + black trim strip; Şahin has rugged matte-black bumpers!
    const bumperGeo = new THREE.BoxGeometry(bodyW + 0.08, 0.22, 0.22);
    const bumperTrimGeo = new THREE.BoxGeometry(bodyW + 0.1, 0.06, 0.24);
    geometries.push(bumperGeo, bumperTrimGeo);

    const bumperMat = isSLX ? paintMat : bumperMatteMat;
    const frontBumper = new THREE.Mesh(bumperGeo, bumperMat);
    frontBumper.position.set(0, rideY + 0.18, bodyL * 0.5 + 0.02);
    const rearBumper = new THREE.Mesh(bumperGeo, bumperMat);
    rearBumper.position.set(0, rideY + 0.18, -bodyL * 0.5 - 0.02);
    bodyGroup.add(frontBumper, rearBumper);

    if (isSLX) {
      const fTrim = new THREE.Mesh(bumperTrimGeo, darkTrimMat);
      fTrim.position.set(0, rideY + 0.2, bodyL * 0.5 + 0.03);
      const rTrim = new THREE.Mesh(bumperTrimGeo, darkTrimMat);
      rTrim.position.set(0, rideY + 0.2, -bodyL * 0.5 - 0.03);
      bodyGroup.add(fTrim, rTrim);
    }

    // Authentic upright boxy three-box greenhouse cabin (clearly defined hood + cabin + trunk deck!)
    const cabGeo = new THREE.BoxGeometry(1.52, 0.58, 2.04);
    const glassSideGeo = new THREE.BoxGeometry(1.56, 0.45, 1.84);
    const pillarGeo = new THREE.BoxGeometry(1.57, 0.47, 0.12);
    const windFGeo = new THREE.BoxGeometry(1.44, 0.54, 0.28);
    const windRGeo = new THREE.BoxGeometry(1.44, 0.52, 0.28);
    geometries.push(cabGeo, glassSideGeo, pillarGeo, windFGeo, windRGeo);

    const cabY = rideY + 0.97;
    const cabZ = -0.14;
    const cab = new THREE.Mesh(cabGeo, paintMat);
    cab.position.set(0, cabY, cabZ);
    cab.castShadow = true;

    const glassSide = new THREE.Mesh(glassSideGeo, glassMat);
    glassSide.position.set(0, cabY - 0.01, cabZ);

    const bPillar = new THREE.Mesh(pillarGeo, darkTrimMat);
    bPillar.position.set(0, cabY - 0.01, cabZ - 0.05);

    const windF = new THREE.Mesh(windFGeo, glassMat);
    windF.position.set(0, cabY - 0.02, cabZ + 1.05);
    windF.rotation.x = -0.38;

    const windR = new THREE.Mesh(windRGeo, glassMat);
    windR.position.set(0, cabY - 0.02, cabZ - 1.05);
    windR.rotation.x = 0.36;
    bodyGroup.add(cab, glassSide, bPillar, windF, windR);

    // Classic side mirrors
    const mirrorGeo = new THREE.BoxGeometry(0.18, 0.12, 0.13);
    geometries.push(mirrorGeo);
    for (const side of [-1, 1]) {
      const m = new THREE.Mesh(mirrorGeo, isSLX ? paintMat : darkTrimMat);
      m.position.set(side * 0.87, rideY + 0.82, 0.58);
      bodyGroup.add(m);
    }

    // Doğan SLX subtle trunk lip spoiler vs Şahin whip roof antenna
    if (isSLX) {
      const lipGeo = new THREE.BoxGeometry(bodyW * 0.94, 0.085, 0.24);
      geometries.push(lipGeo);
      const lip = new THREE.Mesh(lipGeo, paintMat);
      lip.position.set(0, rideY + 0.74, -bodyL * 0.45);
      lip.rotation.x = -0.12;
      bodyGroup.add(lip);
    } else {
      const antGeo = new THREE.CylinderGeometry(0.01, 0.014, 0.85, 6);
      geometries.push(antGeo);
      const ant = new THREE.Mesh(antGeo, darkTrimMat);
      ant.position.set(-0.62, cabY + 0.65, cabZ + 0.72);
      ant.rotation.x = -0.35;
      bodyGroup.add(ant);
    }

    // Classic horizontal-slat black grille (with chrome outline on SLX) + rectangular headlights + amber corner signals
    const noseZ = bodyL * 0.48 + 0.02;
    const grilleBgGeo = new THREE.BoxGeometry(0.92, 0.26, 0.06);
    const slatGeo = new THREE.BoxGeometry(0.88, 0.025, 0.08);
    const hlGeo = new THREE.BoxGeometry(0.32, 0.22, 0.07);
    const turnGeo = new THREE.BoxGeometry(0.11, 0.22, 0.075);
    geometries.push(grilleBgGeo, slatGeo, hlGeo, turnGeo);

    const grilleBg = new THREE.Mesh(grilleBgGeo, darkTrimMat);
    grilleBg.position.set(0, rideY + 0.48, noseZ);
    bodyGroup.add(grilleBg);

    if (isSLX) {
      const chromeFrameGeo = new THREE.BoxGeometry(0.98, 0.3, 0.04);
      geometries.push(chromeFrameGeo);
      const cf = new THREE.Mesh(chromeFrameGeo, chromeMat);
      cf.position.set(0, rideY + 0.48, noseZ - 0.015);
      bodyGroup.add(cf);
    }
    for (const sy of [-0.07, 0, 0.07]) {
      const slat = new THREE.Mesh(slatGeo, isSLX ? chromeMat : bumperMatteMat);
      slat.position.set(0, rideY + 0.48 + sy, noseZ + 0.01);
      bodyGroup.add(slat);
    }

    for (const side of [-1, 1]) {
      const hl = new THREE.Mesh(hlGeo, headlightMat);
      hl.position.set(side * 0.64, rideY + 0.48, noseZ + 0.01);
      const turn = new THREE.Mesh(turnGeo, amberMat);
      turn.position.set(side * 0.85, rideY + 0.48, noseZ + 0.01);
      bodyGroup.add(hl, turn);
    }

    // Classic rectangular rear tail lights (red + amber upper strip) & chrome exhausts
    const rearZ = -bodyL * 0.48 - 0.02;
    const tailRedGeo = new THREE.BoxGeometry(0.46, 0.16, 0.07);
    const tailAmberGeo = new THREE.BoxGeometry(0.2, 0.08, 0.075);
    const exhaustGeo = new THREE.CylinderGeometry(0.052, 0.058, 0.3, 10);
    exhaustGeo.rotateX(Math.PI / 2);
    geometries.push(tailRedGeo, tailAmberGeo, exhaustGeo);

    for (const side of [-1, 1]) {
      const tl = new THREE.Mesh(tailRedGeo, brakeLightMat);
      tl.position.set(side * 0.62, rideY + 0.46, rearZ);
      const ta = new THREE.Mesh(tailAmberGeo, amberMat);
      ta.position.set(side * 0.74, rideY + 0.56, rearZ - 0.005);
      bodyGroup.add(tl, ta);
    }

    // Dual-tip chrome exhaust on Doğan SLX, single classic exhaust on Şahin
    const exhaustXs = isSLX ? [-0.54, -0.4] : [-0.48];
    for (const ex of exhaustXs) {
      const pipe = new THREE.Mesh(exhaustGeo, chromeMat);
      pipe.position.set(ex, rideY + 0.08, rearZ - 0.12);
      bodyGroup.add(pipe);

      const flame = new THREE.Mesh(flameGeo, flameMat);
      flame.position.set(ex, rideY + 0.08, rearZ - 0.24);
      flame.visible = false;
      bodyGroup.add(flame);
      nitroFlames.push(flame);
    }

    headlightConeLeft.position.set(-0.64, rideY + 0.46, noseZ + 0.06);
    headlightConeRight.position.set(0.64, rideY + 0.46, noseZ + 0.06);
    addPlate(0, rideY + 0.18, noseZ + 0.15, 0);
    addPlate(0, rideY + 0.44, rearZ - 0.05, Math.PI);

    addWheelSet(
      isSLX ? 'slx' : 'steel',
      isSLX ? 'slx' : 'steel',
      p.wheelRadius,
      p.wheelRadius,
      0.26,
      0.26,
      p.trackWidth,
      p.trackWidth,
      p.wheelBase * 0.5,
      -p.wheelBase * 0.5
    );
  }

  // =========================================================================
  // 4. ANADOLU TRAKTÖR 43 (Classic Massey/Tümosan Inspired Anatolian Tractor)
  // =========================================================================
  else {
    const frontR = p.wheelRadius;
    const rearR = p.rearWheelRadius ?? 0.86;

    const shadowGeo = new THREE.PlaneGeometry(2.8, 4.7);
    shadowGeo.rotateX(-Math.PI / 2);
    geometries.push(shadowGeo);
    const sh = new THREE.Mesh(shadowGeo, shadowMat);
    sh.position.y = 0.04;
    root.add(sh);

    // Heavy cast-iron grey lower engine block / chassis frame
    const ironMat = new THREE.MeshStandardMaterial({
      color: 0x374151,
      roughness: 0.72,
      metalness: 0.52,
    });
    const beaconDomeMat = new THREE.MeshStandardMaterial({
      color: 0xf59e0b,
      emissive: new THREE.Color(0xf59e0b),
      emissiveIntensity: 1.8,
      roughness: 0.18,
      transparent: true,
      opacity: 0.88,
    });
    const smvTex = createSlowVehicleTriangleTexture(maxAnisotropy);
    const smvMat = new THREE.MeshStandardMaterial({
      color: 0xffffff,
      map: smvTex,
      transparent: true,
      alphaTest: 0.25,
      roughness: 0.35,
    });
    textures.push(smvTex);
    materials.push(ironMat, beaconDomeMat, smvMat);
    beaconGlowMat = beaconDomeMat;

    const chassisGeo = new THREE.BoxGeometry(0.95, 0.62, 3.35);
    const frontWeightGeo = new THREE.BoxGeometry(1.18, 0.44, 0.46);
    const hoodGeo = new THREE.BoxGeometry(0.86, 0.72, 2.05);
    const sideVentGeo = new THREE.BoxGeometry(0.9, 0.34, 0.92);
    const radGrilleGeo = new THREE.BoxGeometry(0.76, 0.64, 0.08);
    geometries.push(chassisGeo, frontWeightGeo, hoodGeo, sideVentGeo, radGrilleGeo);

    const chassis = new THREE.Mesh(chassisGeo, ironMat);
    chassis.position.set(0, 0.82, 0.15);
    chassis.castShadow = true;

    const frontWeight = new THREE.Mesh(frontWeightGeo, ironMat);
    frontWeight.position.set(0, 0.74, 2.02);
    frontWeight.castShadow = true;

    const hood = new THREE.Mesh(hoodGeo, paintMat);
    hood.position.set(0, 1.38, 0.82);
    hood.castShadow = true;

    const sideVent = new THREE.Mesh(sideVentGeo, darkTrimMat);
    sideVent.position.set(0, 1.35, 0.96);

    const radGrille = new THREE.Mesh(radGrilleGeo, darkTrimMat);
    radGrille.position.set(0, 1.36, 1.84);
    bodyGroup.add(chassis, frontWeight, hood, sideVent, radGrille);

    // Tall vertical chrome/black diesel exhaust stack on right side of hood!
    const stackLowerGeo = new THREE.CylinderGeometry(0.065, 0.075, 1.15, 10);
    const stackMufflerGeo = new THREE.CylinderGeometry(0.11, 0.11, 0.58, 10);
    const stackTipGeo = new THREE.CylinderGeometry(0.06, 0.065, 0.55, 10);
    geometries.push(stackLowerGeo, stackMufflerGeo, stackTipGeo);

    const stackLower = new THREE.Mesh(stackLowerGeo, darkTrimMat);
    stackLower.position.set(0.54, 1.65, 0.86);
    const stackMuffler = new THREE.Mesh(stackMufflerGeo, darkTrimMat);
    stackMuffler.position.set(0.54, 1.92, 0.86);
    const stackTip = new THREE.Mesh(stackTipGeo, chromeMat);
    stackTip.position.set(0.54, 2.48, 0.86);
    stackTip.rotation.z = -0.14;
    bodyGroup.add(stackLower, stackMuffler, stackTip);
    exhaustStackLocalPos = new THREE.Vector3(0.58, 2.78, 0.86);

    // Round twin nose headlights on side stalks
    const stalkGeo = new THREE.BoxGeometry(0.28, 0.06, 0.06);
    const lampCanGeo = new THREE.CylinderGeometry(0.13, 0.11, 0.16, 12);
    lampCanGeo.rotateX(Math.PI / 2);
    const lampLensGeo = new THREE.CircleGeometry(0.11, 12);
    geometries.push(stalkGeo, lampCanGeo, lampLensGeo);

    for (const side of [-1, 1]) {
      const stalk = new THREE.Mesh(stalkGeo, darkTrimMat);
      stalk.position.set(side * 0.56, 1.34, 1.64);
      const can = new THREE.Mesh(lampCanGeo, darkTrimMat);
      can.position.set(side * 0.68, 1.34, 1.68);
      const lens = new THREE.Mesh(lampLensGeo, headlightMat);
      lens.position.set(side * 0.68, 1.34, 1.77);
      bodyGroup.add(stalk, can, lens);
    }

    // Wide curved rear mudguards (çamurluk) over the massive rear wheels
    const fenderTopGeo = new THREE.BoxGeometry(0.62, 0.1, 1.48);
    const fenderBackGeo = new THREE.BoxGeometry(0.62, 0.72, 0.1);
    const tailLampGeo = new THREE.BoxGeometry(0.2, 0.12, 0.08);
    geometries.push(fenderTopGeo, fenderBackGeo, tailLampGeo);

    for (const side of [-1, 1]) {
      const fTop = new THREE.Mesh(fenderTopGeo, paintMat);
      fTop.position.set(side * 0.96, 1.84, -0.92);
      fTop.castShadow = true;
      const fBack = new THREE.Mesh(fenderBackGeo, paintMat);
      fBack.position.set(side * 0.96, 1.5, -1.62);
      const tl = new THREE.Mesh(tailLampGeo, brakeLightMat);
      tl.position.set(side * 0.96, 1.56, -1.68);
      bodyGroup.add(fTop, fBack, tl);
    }

    // Elevated ROPS Safety Cab (pillars, canopy roof, glass front screen, visible steering wheel & driver seat)
    const cabFloorGeo = new THREE.BoxGeometry(1.36, 0.16, 1.35);
    const cabPostGeo = new THREE.BoxGeometry(0.09, 1.45, 0.09);
    const cabRoofGeo = new THREE.BoxGeometry(1.56, 0.16, 1.58);
    const cabGlassGeo = new THREE.BoxGeometry(1.24, 1.15, 0.06);
    const seatGeo = new THREE.BoxGeometry(0.56, 0.52, 0.5);
    const steerColGeo = new THREE.CylinderGeometry(0.045, 0.055, 0.68, 8);
    const steerWheelGeo = new THREE.TorusGeometry(0.22, 0.032, 8, 16);
    geometries.push(cabFloorGeo, cabPostGeo, cabRoofGeo, cabGlassGeo, seatGeo, steerColGeo, steerWheelGeo);

    const cabFloor = new THREE.Mesh(cabFloorGeo, ironMat);
    cabFloor.position.set(0, 1.24, -0.82);

    const postCoords = [
      [-0.64, -0.22],
      [0.64, -0.22],
      [-0.64, -1.42],
      [0.64, -1.42],
    ];
    for (const [px, pz] of postCoords) {
      const post = new THREE.Mesh(cabPostGeo, darkTrimMat);
      post.position.set(px, 2.02, pz);
      post.castShadow = true;
      bodyGroup.add(post);
    }

    const cabRoof = new THREE.Mesh(cabRoofGeo, paintMat);
    cabRoof.position.set(0, 2.78, -0.82);
    cabRoof.castShadow = true;

    const frontGlass = new THREE.Mesh(cabGlassGeo, glassMat);
    frontGlass.position.set(0, 2.05, -0.22);

    const seat = new THREE.Mesh(seatGeo, darkTrimMat);
    seat.position.set(0, 1.58, -1.06);

    const steerCol = new THREE.Mesh(steerColGeo, darkTrimMat);
    steerCol.position.set(0, 1.62, -0.35);
    steerCol.rotation.x = -0.45;

    const steerWheel = new THREE.Mesh(steerWheelGeo, darkTrimMat);
    steerWheel.position.set(0, 1.9, -0.5);
    steerWheel.rotation.x = Math.PI / 2 - 0.45;

    bodyGroup.add(cabFloor, cabRoof, frontGlass, seat, steerCol, steerWheel);

    // Rotating Flashing Amber Roof Beacon!
    const beaconBaseGeo = new THREE.CylinderGeometry(0.11, 0.13, 0.09, 10);
    const beaconDomeGeo = new THREE.CylinderGeometry(0.09, 0.1, 0.2, 12);
    const beaconMirrorGeo = new THREE.BoxGeometry(0.12, 0.14, 0.04);
    geometries.push(beaconBaseGeo, beaconDomeGeo, beaconMirrorGeo);

    const beaconGroup = new THREE.Group();
    beaconGroup.position.set(0.45, 2.9, -0.82);
    const bBase = new THREE.Mesh(beaconBaseGeo, darkTrimMat);
    const bDome = new THREE.Mesh(beaconDomeGeo, beaconDomeMat);
    bDome.position.y = 0.14;
    const bRotor = new THREE.Mesh(beaconMirrorGeo, drlMat);
    bRotor.position.y = 0.14;
    beaconGroup.add(bBase, bDome, bRotor);
    bodyGroup.add(beaconGroup);
    beaconRotor = bRotor;

    // Rear Red-Orange Slow-Vehicle Warning Triangle (SMV)
    const smvGeo = new THREE.PlaneGeometry(0.46, 0.46);
    geometries.push(smvGeo);
    const smv = new THREE.Mesh(smvGeo, smvMat);
    smv.position.set(0, 1.65, -1.52);
    smv.rotation.y = Math.PI;
    bodyGroup.add(smv);

    // Turbo Çiftçi Nitro exhaust flame on top of vertical stack!
    const stackFlame = new THREE.Mesh(flameGeo, flameMat);
    stackFlame.position.set(0.56, 2.75, 0.86);
    stackFlame.rotation.x = Math.PI / 2;
    stackFlame.visible = false;
    bodyGroup.add(stackFlame);
    nitroFlames.push(stackFlame);

    headlightConeLeft.position.set(-0.68, 1.3, 1.82);
    headlightConeRight.position.set(0.68, 1.3, 1.82);
    addPlate(0, 0.82, 2.27, 0);
    addPlate(0, 1.18, -1.56, Math.PI);

    // Asymmetric Tractor Wheels: smaller steerable front, MASSIVE deep-tread rear!
    addWheelSet(
      'tractor_front',
      'tractor_rear',
      frontR,
      rearR,
      0.3,
      0.56,
      1.68,
      2.02,
      1.42,
      -0.98
    );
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
    exhaustStackLocalPos,
    setPaintColor: (hex: string) => {
      paintMat.color.set(hex);
    },
    setBrakeLight: (active: boolean) => {
      brakeLightMat.emissiveIntensity = active ? 2.8 : 0.55;
    },
    setHeadlights: (on: boolean) => {
      headlightsBaseOn = on;
      headlightMat.emissiveIntensity = highBeamFlashActive ? 4.4 : on ? 2.5 : 0.9;
      headlightConeLeft.visible = on;
      headlightConeRight.visible = on;
    },
    setHighBeamFlash: (active: boolean) => {
      highBeamFlashActive = active;
      headlightMat.emissiveIntensity = active ? 4.4 : headlightsBaseOn ? 2.5 : 0.9;
    },
    setNitroFlames: (intensity: number, elapsed: number) => {
      const active = intensity > 0.05;
      flameMat.opacity = active ? 0.72 + Math.sin(elapsed * 55) * 0.2 : 0;
      for (const f of nitroFlames) {
        f.visible = active;
        if (active) {
          const s = 0.8 + Math.sin(elapsed * 48) * 0.28;
          f.scale.set(1, 1, s * intensity);
        }
      }
    },
    updateBeacon: (elapsed: number) => {
      if (beaconRotor && beaconGlowMat) {
        beaconRotor.rotation.y = elapsed * 10.5;
        beaconGlowMat.emissiveIntensity = 1.2 + Math.abs(Math.sin(elapsed * 8.5)) * 2.4;
      }
    },
    dispose: () => {
      for (const g of geometries) g.dispose();
      for (const m of materials) m.dispose();
      for (const t of textures) t.dispose();
    },
  };
}

/**
 * Builds a hitched rural Anatolian farm trailer (römork) loaded with golden hay bales
 * and wheat sacks for the NPC tractors cruising Örenköy, Kureyşler, and Çalköy.
 */
export function createFarmTrailerMesh(trailerColor = '#2563eb'): FarmTrailerRig {
  const root = new THREE.Group();
  const geometries: THREE.BufferGeometry[] = [];
  const materials: THREE.Material[] = [];

  const frameMat = new THREE.MeshStandardMaterial({ color: 0x334155, roughness: 0.75, metalness: 0.45 });
  const sideMat = new THREE.MeshStandardMaterial({ color: new THREE.Color(trailerColor), roughness: 0.65, metalness: 0.25 });
  const woodMat = new THREE.MeshStandardMaterial({ color: 0x92653b, roughness: 0.9 });
  const hayMat = new THREE.MeshStandardMaterial({ color: 0xd4b059, roughness: 0.96 });
  const tireMat = new THREE.MeshStandardMaterial({ color: 0x181a1f, roughness: 0.92 });
  const rimMat = new THREE.MeshStandardMaterial({ color: 0xe2e8f0, roughness: 0.35, metalness: 0.7 });
  const reflectorMat = new THREE.MeshStandardMaterial({
    color: 0xdc2626,
    emissive: new THREE.Color(0xef4444),
    emissiveIntensity: 0.9,
  });
  materials.push(frameMat, sideMat, woodMat, hayMat, tireMat, rimMat, reflectorMat);

  // Hitch drawbar extending forward (+Z) toward tractor rear
  const drawbarGeo = new THREE.BoxGeometry(0.14, 0.12, 1.5);
  const bedGeo = new THREE.BoxGeometry(2.1, 0.18, 3.6);
  const sideWallGeo = new THREE.BoxGeometry(0.1, 0.85, 3.6);
  const endWallGeo = new THREE.BoxGeometry(2.1, 0.85, 0.1);
  const railGeo = new THREE.BoxGeometry(0.08, 0.45, 3.6);
  const hayBaleGeo = new THREE.BoxGeometry(0.92, 0.68, 1.12);
  const wheelGeo = new THREE.CylinderGeometry(0.46, 0.46, 0.32, 14);
  wheelGeo.rotateZ(Math.PI / 2);
  const rimGeo = new THREE.CylinderGeometry(0.24, 0.24, 0.35, 10);
  rimGeo.rotateZ(Math.PI / 2);
  const reflGeo = new THREE.BoxGeometry(0.26, 0.14, 0.06);

  geometries.push(drawbarGeo, bedGeo, sideWallGeo, endWallGeo, railGeo, hayBaleGeo, wheelGeo, rimGeo, reflGeo);

  const drawbar = new THREE.Mesh(drawbarGeo, frameMat);
  drawbar.position.set(0, 0.72, 2.35);

  const bed = new THREE.Mesh(bedGeo, frameMat);
  bed.position.set(0, 0.76, 0);
  bed.castShadow = true;

  const leftWall = new THREE.Mesh(sideWallGeo, sideMat);
  leftWall.position.set(-1.0, 1.24, 0);
  leftWall.castShadow = true;
  const rightWall = new THREE.Mesh(sideWallGeo, sideMat);
  rightWall.position.set(1.0, 1.24, 0);
  rightWall.castShadow = true;
  const frontWall = new THREE.Mesh(endWallGeo, sideMat);
  frontWall.position.set(0, 1.24, 1.75);
  const backWall = new THREE.Mesh(endWallGeo, sideMat);
  backWall.position.set(0, 1.24, -1.75);

  // Wooden extension rails on top of steel box
  const leftRail = new THREE.Mesh(railGeo, woodMat);
  leftRail.position.set(-1.0, 1.88, 0);
  const rightRail = new THREE.Mesh(railGeo, woodMat);
  rightRail.position.set(1.0, 1.88, 0);

  // Stacked golden Anatolian hay bales inside trailer
  const baleCoords: [number, number, number][] = [
    [-0.46, 1.22, 0.95],
    [0.46, 1.22, 0.95],
    [-0.46, 1.22, -0.2],
    [0.46, 1.22, -0.2],
    [-0.46, 1.22, -1.2],
    [0.46, 1.22, -1.2],
    [0, 1.88, 0.35],
    [0, 1.88, -0.82],
  ];
  for (const [bx, by, bz] of baleCoords) {
    const bale = new THREE.Mesh(hayBaleGeo, hayMat);
    bale.position.set(bx, by, bz);
    bale.castShadow = true;
    root.add(bale);
  }

  for (const sx of [-0.76, 0.76]) {
    const ref = new THREE.Mesh(reflGeo, reflectorMat);
    ref.position.set(sx, 0.88, -1.82);
    root.add(ref);
  }

  const wheels: THREE.Object3D[] = [];
  for (const wx of [-1.08, 1.08]) {
    const wg = new THREE.Group();
    wg.position.set(wx, 0.46, -0.2);
    wg.add(new THREE.Mesh(wheelGeo, tireMat), new THREE.Mesh(rimGeo, rimMat));
    root.add(wg);
    wheels.push(wg);
  }

  root.add(drawbar, bed, leftWall, rightWall, frontWall, backWall, leftRail, rightRail);

  return {
    root,
    wheels,
    dispose: () => {
      for (const g of geometries) g.dispose();
      for (const m of materials) m.dispose();
    },
  };
}
