import * as THREE from 'three';
import { ASLANAPA_TRACK, RoadSignPlacement, TrackDefinition } from '../config/kutahyaGeoData';
import { RoadSpline } from '../physics/RoadSpline';

export interface BuiltSignSystem {
  group: THREE.Group;
  setNightMode: (isNight: boolean) => void;
  dispose: () => void;
}

const KGM_BLUE = '#0055a4';
const KGM_RED = '#d61f26';

/**
 * Generates high-DPI authentic Turkish Karayolları Genel Müdürlüğü (KGM) CanvasTextures.
 */
function createSignCanvasTexture(
  placement: RoadSignPlacement,
  maxAnisotropy: number,
  gantryHighwayCode: string,
  kmMarkerRouteCode: string
): { texture: THREE.CanvasTexture; width: number; height: number } {
  const c = document.createElement('canvas');
  let worldW = 2.4;
  let worldH = 1.6;

  switch (placement.type) {
    case 'town_enter':
    case 'town_exit': {
      c.width = 512;
      c.height = 320;
      worldW = 3.2;
      worldH = 2.0;
      const ctx = c.getContext('2d')!;

      // Authentic Turkish town entrance board: crisp white with dark blue/black border
      ctx.fillStyle = '#f8fafc';
      ctx.fillRect(0, 0, c.width, c.height);

      ctx.strokeStyle = '#0f172a';
      ctx.lineWidth = 14;
      ctx.strokeRect(12, 12, c.width - 24, c.height - 24);

      ctx.strokeStyle = KGM_BLUE;
      ctx.lineWidth = 5;
      ctx.strokeRect(24, 24, c.width - 48, c.height - 48);

      ctx.fillStyle = '#0f172a';
      ctx.textAlign = 'center';
      ctx.textBaseline = 'middle';

      if (placement.type === 'town_enter') {
        ctx.font = 'bold 68px "Plus Jakarta Sans", sans-serif';
        ctx.fillText(placement.title ?? 'ASLANAPA', 256, 118);

        ctx.fillStyle = '#1e293b';
        ctx.font = '600 34px "Plus Jakarta Sans", sans-serif';
        const lines = placement.lines ?? ['Nüfus: 2.388', 'Rakım: 1000 m'];
        ctx.fillText(lines[0] ?? '', 256, 200);
        ctx.fillText(lines[1] ?? '', 256, 250);
      } else {
        ctx.font = 'bold 76px "Plus Jakarta Sans", sans-serif';
        ctx.fillText(placement.title ?? 'ASLANAPA', 256, 165);

        // Authentic red diagonal exit slash
        ctx.strokeStyle = KGM_RED;
        ctx.lineWidth = 28;
        ctx.beginPath();
        ctx.moveTo(46, c.height - 42);
        ctx.lineTo(c.width - 46, 42);
        ctx.stroke();
      }
      break;
    }

    case 'gantry_intercity': {
      c.width = 1024;
      c.height = 256;
      worldW = 12.6;
      worldH = 2.8;
      const ctx = c.getContext('2d')!;

      ctx.fillStyle = KGM_BLUE;
      ctx.fillRect(0, 0, c.width, c.height);

      ctx.strokeStyle = '#ffffff';
      ctx.lineWidth = 12;
      ctx.strokeRect(14, 14, c.width - 28, c.height - 28);

      const lines = placement.lines ?? ['↑ KÜTAHYA  39', '← ÇAVDARHİSAR  27', '→ ALTINTAŞ  32'];
      const colW = (c.width - 48) / lines.length;
      ctx.fillStyle = '#ffffff';
      ctx.textAlign = 'center';
      ctx.textBaseline = 'middle';

      lines.forEach((line, i) => {
        const cx = 24 + colW * (i + 0.5);
        if (i > 0) {
          ctx.strokeStyle = 'rgba(255,255,255,0.45)';
          ctx.lineWidth = 4;
          ctx.beginPath();
          ctx.moveTo(24 + colW * i, 36);
          ctx.lineTo(24 + colW * i, c.height - 36);
          ctx.stroke();
        }
        ctx.font = 'bold 40px "Plus Jakarta Sans", sans-serif';
        ctx.fillText(line, cx, 108);

        // Highway badge under middle or first panel
        if (i === 0) {
          ctx.fillStyle = '#003e7e';
          ctx.fillRect(cx - 56, 160, 112, 46);
          ctx.strokeStyle = '#ffffff';
          ctx.lineWidth = 4;
          ctx.strokeRect(cx - 56, 160, 112, 46);
          ctx.fillStyle = '#ffffff';
          ctx.font = 'bold 28px "JetBrains Mono", monospace';
          ctx.fillText(gantryHighwayCode, cx, 184);
        }
      });
      break;
    }

    case 'directional_blue': {
      c.width = 512;
      c.height = 320;
      worldW = 3.6;
      worldH = 2.25;
      const ctx = c.getContext('2d')!;

      ctx.fillStyle = KGM_BLUE;
      ctx.fillRect(0, 0, c.width, c.height);
      ctx.strokeStyle = '#ffffff';
      ctx.lineWidth = 10;
      ctx.strokeRect(12, 12, c.width - 24, c.height - 24);

      const lines = placement.lines ?? ['↑ KÜTAHYA  39', '← ÇAVDARHİSAR  27'];
      ctx.fillStyle = '#ffffff';
      ctx.textAlign = 'left';
      ctx.textBaseline = 'middle';
      ctx.font = 'bold 34px "Plus Jakarta Sans", sans-serif';

      const stepY = (c.height - 72) / Math.max(1, lines.length);
      lines.forEach((line, idx) => {
        ctx.fillText(line, 34, 48 + stepY * (idx + 0.5));
      });
      break;
    }

    case 'village_turnoff': {
      c.width = 512;
      c.height = 220;
      worldW = 3.0;
      worldH = 1.3;
      const ctx = c.getContext('2d')!;

      ctx.fillStyle = '#f8fafc';
      ctx.fillRect(0, 0, c.width, c.height);
      ctx.strokeStyle = '#0f172a';
      ctx.lineWidth = 10;
      ctx.strokeRect(10, 10, c.width - 20, c.height - 20);

      const lines = placement.lines ?? ['ÖRENKÖY  4 →', 'KUREYŞLER  6 →'];
      ctx.fillStyle = '#0f172a';
      ctx.textAlign = 'left';
      ctx.textBaseline = 'middle';
      ctx.font = 'bold 40px "Plus Jakarta Sans", sans-serif';
      lines.forEach((line, idx) => {
        ctx.fillText(line, 34, 68 + idx * 82);
      });
      break;
    }

    case 'highway_shield': {
      c.width = 256;
      c.height = 192;
      worldW = 1.5;
      worldH = 1.12;
      const ctx = c.getContext('2d')!;

      ctx.fillStyle = KGM_BLUE;
      ctx.fillRect(0, 0, c.width, c.height);
      ctx.strokeStyle = '#ffffff';
      ctx.lineWidth = 10;
      ctx.strokeRect(12, 12, c.width - 24, c.height - 24);

      ctx.fillStyle = '#ffffff';
      ctx.font = 'bold 68px "JetBrains Mono", monospace';
      ctx.textAlign = 'center';
      ctx.textBaseline = 'middle';
      ctx.fillText(placement.value ?? 'D-240', 128, 98);
      break;
    }

    case 'speed_limit': {
      c.width = 256;
      c.height = 256;
      worldW = 1.45;
      worldH = 1.45;
      const ctx = c.getContext('2d')!;

      ctx.clearRect(0, 0, 256, 256);
      ctx.beginPath();
      ctx.arc(128, 128, 118, 0, Math.PI * 2);
      ctx.fillStyle = '#ffffff';
      ctx.fill();
      ctx.lineWidth = 24;
      ctx.strokeStyle = KGM_RED;
      ctx.stroke();

      ctx.fillStyle = '#0f172a';
      ctx.font = 'bold 96px "Plus Jakarta Sans", sans-serif';
      ctx.textAlign = 'center';
      ctx.textBaseline = 'middle';
      ctx.fillText(placement.value ?? '90', 128, 134);
      break;
    }

    case 'warning_curve_left':
    case 'warning_curve_right':
    case 'warning_winding':
    case 'warning_slippery': {
      c.width = 256;
      c.height = 256;
      worldW = 1.6;
      worldH = 1.6;
      const ctx = c.getContext('2d')!;

      ctx.clearRect(0, 0, 256, 256);
      ctx.beginPath();
      ctx.moveTo(128, 18);
      ctx.lineTo(240, 224);
      ctx.lineTo(16, 224);
      ctx.closePath();
      ctx.fillStyle = '#ffffff';
      ctx.fill();
      ctx.lineWidth = 20;
      ctx.lineJoin = 'round';
      ctx.strokeStyle = KGM_RED;
      ctx.stroke();

      ctx.strokeStyle = '#0f172a';
      ctx.fillStyle = '#0f172a';
      ctx.lineWidth = 14;
      ctx.lineCap = 'round';

      if (placement.type === 'warning_curve_right') {
        ctx.beginPath();
        ctx.moveTo(110, 200);
        ctx.lineTo(110, 140);
        ctx.quadraticCurveTo(110, 108, 152, 108);
        ctx.stroke();
        ctx.beginPath();
        ctx.moveTo(168, 108);
        ctx.lineTo(140, 88);
        ctx.lineTo(140, 128);
        ctx.closePath();
        ctx.fill();
      } else if (placement.type === 'warning_curve_left') {
        ctx.beginPath();
        ctx.moveTo(146, 200);
        ctx.lineTo(146, 140);
        ctx.quadraticCurveTo(146, 108, 104, 108);
        ctx.stroke();
        ctx.beginPath();
        ctx.moveTo(88, 108);
        ctx.lineTo(116, 88);
        ctx.lineTo(116, 128);
        ctx.closePath();
        ctx.fill();
      } else if (placement.type === 'warning_winding') {
        ctx.beginPath();
        ctx.moveTo(115, 200);
        ctx.bezierCurveTo(115, 165, 152, 160, 146, 134);
        ctx.bezierCurveTo(140, 110, 106, 112, 116, 86);
        ctx.stroke();
      } else {
        ctx.font = 'bold 26px "Plus Jakarta Sans", sans-serif';
        ctx.textAlign = 'center';
        ctx.fillText('KAYGAN', 128, 162);
        ctx.fillText('YOL', 128, 196);
      }
      break;
    }

    case 'school_crossing': {
      c.width = 320;
      c.height = 400;
      worldW = 1.55;
      worldH = 1.95;
      const ctx = c.getContext('2d')!;

      // Authentic Turkish KGM fluorescent-yellow high-visibility school zone backing plate
      ctx.fillStyle = '#facc15';
      ctx.fillRect(0, 0, c.width, c.height);

      ctx.strokeStyle = '#0f172a';
      ctx.lineWidth = 10;
      ctx.strokeRect(8, 8, c.width - 16, c.height - 16);

      // Red-bordered white warning triangle
      ctx.beginPath();
      ctx.moveTo(160, 34);
      ctx.lineTo(286, 266);
      ctx.lineTo(34, 266);
      ctx.closePath();
      ctx.fillStyle = '#ffffff';
      ctx.fill();
      ctx.lineWidth = 22;
      ctx.lineJoin = 'round';
      ctx.strokeStyle = KGM_RED;
      ctx.stroke();

      // Silhouettes of two walking schoolchildren holding bags
      ctx.fillStyle = '#0f172a';
      ctx.strokeStyle = '#0f172a';
      ctx.lineCap = 'round';

      // Taller child (left)
      ctx.beginPath();
      ctx.arc(136, 146, 13, 0, Math.PI * 2);
      ctx.fill();
      ctx.fillRect(126, 161, 20, 42);
      // Backpack
      ctx.fillRect(114, 166, 11, 26);
      // Legs
      ctx.lineWidth = 10;
      ctx.beginPath();
      ctx.moveTo(132, 202);
      ctx.lineTo(122, 240);
      ctx.moveTo(142, 202);
      ctx.lineTo(154, 240);
      ctx.stroke();

      // Smaller child (right)
      ctx.beginPath();
      ctx.arc(184, 162, 11, 0, Math.PI * 2);
      ctx.fill();
      ctx.fillRect(175, 175, 18, 34);
      ctx.lineWidth = 9;
      ctx.beginPath();
      ctx.moveTo(180, 208);
      ctx.lineTo(172, 240);
      ctx.moveTo(189, 208);
      ctx.lineTo(199, 240);
      ctx.stroke();

      // Holding hands bar
      ctx.lineWidth = 7;
      ctx.beginPath();
      ctx.moveTo(146, 174);
      ctx.lineTo(176, 186);
      ctx.stroke();

      // Bold Turkish "OKUL GEÇİDİ" caption beneath triangle
      ctx.fillStyle = '#0f172a';
      ctx.font = 'bold 40px "Plus Jakarta Sans", sans-serif';
      ctx.textAlign = 'center';
      ctx.textBaseline = 'middle';
      ctx.fillText('OKUL GEÇİDİ', 160, 336);
      break;
    }

    case 'radar_control': {
      c.width = 320;
      c.height = 240;
      worldW = 2.0;
      worldH = 1.5;
      const ctx = c.getContext('2d')!;
      ctx.fillStyle = '#facc15';
      ctx.fillRect(0, 0, 320, 240);
      ctx.strokeStyle = '#0f172a';
      ctx.lineWidth = 12;
      ctx.strokeRect(10, 10, 300, 220);

      ctx.fillStyle = '#0f172a';
      ctx.font = 'bold 54px "Plus Jakarta Sans", sans-serif';
      ctx.textAlign = 'center';
      ctx.textBaseline = 'middle';
      ctx.fillText('RADAR', 160, 88);
      ctx.fillText('KONTROL', 160, 158);
      break;
    }

    case 'km_marker': {
      c.width = 160;
      c.height = 220;
      worldW = 0.72;
      worldH = 0.98;
      const ctx = c.getContext('2d')!;
      ctx.fillStyle = '#f8fafc';
      ctx.fillRect(0, 0, 160, 220);
      ctx.fillStyle = KGM_RED;
      ctx.fillRect(0, 0, 160, 62);
      ctx.strokeStyle = '#0f172a';
      ctx.lineWidth = 6;
      ctx.strokeRect(4, 4, 152, 212);

      ctx.fillStyle = '#ffffff';
      ctx.font = 'bold 28px "JetBrains Mono", monospace';
      ctx.textAlign = 'center';
      ctx.textBaseline = 'middle';
      ctx.fillText(kmMarkerRouteCode, 80, 32);

      ctx.fillStyle = '#0f172a';
      ctx.font = 'bold 46px "JetBrains Mono", monospace';
      ctx.fillText(placement.value ?? 'KM 1', 80, 144);
      break;
    }
  }

  const texture = new THREE.CanvasTexture(c);
  texture.colorSpace = THREE.SRGBColorSpace;
  texture.anisotropy = maxAnisotropy;
  texture.needsUpdate = true;

  return { texture, width: worldW, height: worldH };
}

function createChevronTexture(maxAnisotropy: number, pointRight: boolean): THREE.CanvasTexture {
  const c = document.createElement('canvas');
  c.width = 256;
  c.height = 256;
  const ctx = c.getContext('2d')!;

  ctx.fillStyle = '#f8fafc';
  ctx.fillRect(0, 0, 256, 256);

  ctx.fillStyle = KGM_RED;
  ctx.beginPath();
  if (pointRight) {
    ctx.moveTo(48, 22);
    ctx.lineTo(132, 22);
    ctx.lineTo(222, 128);
    ctx.lineTo(132, 234);
    ctx.lineTo(48, 234);
    ctx.lineTo(138, 128);
  } else {
    ctx.moveTo(208, 22);
    ctx.lineTo(124, 22);
    ctx.lineTo(34, 128);
    ctx.lineTo(124, 234);
    ctx.lineTo(208, 234);
    ctx.lineTo(118, 128);
  }
  ctx.closePath();
  ctx.fill();

  ctx.strokeStyle = '#1e293b';
  ctx.lineWidth = 8;
  ctx.strokeRect(4, 4, 248, 248);

  const tex = new THREE.CanvasTexture(c);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.anisotropy = maxAnisotropy;
  return tex;
}

/**
 * Populates the entire circuit with authentic Turkish KGM road signs, overhead
 * highway directional gantries, kilometer posts, and reflective corner chevrons.
 */
export function buildTurkishRoadSigns(
  spline: RoadSpline,
  maxAnisotropy: number,
  track: TrackDefinition = ASLANAPA_TRACK
): BuiltSignSystem {
  const group = new THREE.Group();
  group.name = 'TurkishKGMSigns';

  const geometries: THREE.BufferGeometry[] = [];
  const materials: THREE.Material[] = [];
  const textures: THREE.Texture[] = [];
  const reflectiveMats: THREE.MeshStandardMaterial[] = [];

  const poleMat = new THREE.MeshStandardMaterial({
    color: 0x94a3b8,
    roughness: 0.36,
    metalness: 0.78,
  });
  const backMat = new THREE.MeshStandardMaterial({
    color: 0x64748b,
    roughness: 0.65,
    metalness: 0.4,
  });
  materials.push(poleMat, backMat);

  const singlePoleGeo = new THREE.CylinderGeometry(0.065, 0.08, 3.6, 8);
  const gantryPillarGeo = new THREE.CylinderGeometry(0.24, 0.28, 7.8, 10);
  const gantryBeamGeo = new THREE.BoxGeometry(18.5, 0.42, 0.42);
  geometries.push(singlePoleGeo, gantryPillarGeo, gantryBeamGeo);

  for (const placement of track.signs) {
    const pose = spline.getInterpolatedPose(placement.t);
    const { texture, width, height } = createSignCanvasTexture(
      placement,
      maxAnisotropy,
      track.gantryHighwayCode,
      track.kmMarkerRouteCode
    );
    textures.push(texture);

    const isAlphaShape =
      placement.type === 'speed_limit' ||
      placement.type === 'warning_curve_left' ||
      placement.type === 'warning_curve_right' ||
      placement.type === 'warning_winding' ||
      placement.type === 'warning_slippery';

    const faceMat = new THREE.MeshStandardMaterial({
      color: 0xffffff,
      map: texture,
      transparent: isAlphaShape,
      alphaTest: isAlphaShape ? 0.3 : 0,
      roughness: 0.38,
      metalness: 0.08,
      emissive: new THREE.Color(0xffffff),
      emissiveMap: texture,
      emissiveIntensity: 0.08,
    });
    materials.push(faceMat);
    reflectiveMats.push(faceMat);

    const signObj = new THREE.Group();

    if (placement.side === 'overhead') {
      signObj.position.set(pose.position.x, pose.position.y, pose.position.z);
      signObj.rotation.y = pose.heading;

      const span = pose.width + 3.2;
      const pL = new THREE.Mesh(gantryPillarGeo, poleMat);
      pL.position.set(-span * 0.5, 3.9, 0);
      pL.castShadow = true;

      const pR = new THREE.Mesh(gantryPillarGeo, poleMat);
      pR.position.set(span * 0.5, 3.9, 0);
      pR.castShadow = true;

      const beam = new THREE.Mesh(gantryBeamGeo, poleMat);
      beam.scale.x = (span + 0.8) / 18.5;
      beam.position.set(0, 7.2, 0);

      const boardGeo = new THREE.BoxGeometry(width, height, 0.14);
      geometries.push(boardGeo);
      const board = new THREE.Mesh(boardGeo, [
        backMat,
        backMat,
        backMat,
        backMat,
        backMat,
        faceMat, // -Z face points toward approaching driver!
      ]);
      board.position.set(0, 6.9, 0);
      board.castShadow = true;

      signObj.add(pL, pR, beam, board);
    } else {
      const sideSign = placement.side === 'right' ? 1 : -1;
      const dist = pose.width * 0.5 + (placement.offsetFromEdge ?? 3.0);
      const wx = pose.position.x + pose.right.x * dist * sideSign;
      const wz = pose.position.z + pose.right.z * dist * sideSign;
      const wy = spline.getTerrainHeightAt(wx, wz);

      signObj.position.set(wx, wy, wz);
      signObj.rotation.y = pose.heading;

      const isWideBoard = width >= 2.2;
      const boardY = placement.type === 'km_marker' ? 1.15 : isWideBoard ? 3.2 : 2.9;

      if (isWideBoard) {
        const p1 = new THREE.Mesh(singlePoleGeo, poleMat);
        p1.position.set(-width * 0.34, 1.8, 0.1);
        const p2 = new THREE.Mesh(singlePoleGeo, poleMat);
        p2.position.set(width * 0.34, 1.8, 0.1);
        signObj.add(p1, p2);
      } else {
        const pole = new THREE.Mesh(singlePoleGeo, poleMat);
        pole.scale.y = placement.type === 'km_marker' ? 0.38 : 0.85;
        pole.position.set(0, placement.type === 'km_marker' ? 0.65 : 1.55, 0.1);
        signObj.add(pole);
      }

      if (isAlphaShape) {
        const planeGeo = new THREE.PlaneGeometry(width, height);
        geometries.push(planeGeo);
        const front = new THREE.Mesh(planeGeo, faceMat);
        front.position.set(0, boardY, -0.08);
        front.rotation.y = Math.PI;
        const back = new THREE.Mesh(planeGeo, backMat);
        back.position.set(0, boardY, 0.08);
        signObj.add(front, back);
      } else {
        const boardGeo = new THREE.BoxGeometry(width, height, 0.09);
        geometries.push(boardGeo);
        const board = new THREE.Mesh(boardGeo, [
          backMat,
          backMat,
          backMat,
          backMat,
          backMat,
          faceMat, // -Z faces approaching driver
        ]);
        board.position.set(0, boardY, 0);
        board.castShadow = true;
        signObj.add(board);
      }
    }

    group.add(signObj);
  }

  // --- Reflective Corner Chevron Boards ---
  const chevRightTex = createChevronTexture(maxAnisotropy, true);
  const chevLeftTex = createChevronTexture(maxAnisotropy, false);
  textures.push(chevRightTex, chevLeftTex);

  const chevRightMat = new THREE.MeshStandardMaterial({
    color: 0xffffff,
    map: chevRightTex,
    roughness: 0.32,
    emissive: new THREE.Color(0xffffff),
    emissiveMap: chevRightTex,
    emissiveIntensity: 0.12,
  });
  const chevLeftMat = new THREE.MeshStandardMaterial({
    color: 0xffffff,
    map: chevLeftTex,
    roughness: 0.32,
    emissive: new THREE.Color(0xffffff),
    emissiveMap: chevLeftTex,
    emissiveIntensity: 0.12,
  });
  materials.push(chevRightMat, chevLeftMat);
  reflectiveMats.push(chevRightMat, chevLeftMat);

  const chevBoardGeo = new THREE.BoxGeometry(1.15, 1.15, 0.08);
  const chevPoleGeo = new THREE.CylinderGeometry(0.05, 0.05, 1.7, 6);
  geometries.push(chevBoardGeo, chevPoleGeo);

  for (const range of track.chevrons) {
    const sideSign = range.outsideSide === 'right' ? 1 : -1;
    // If outside is left, curve bends right -> chevron points right!
    const faceMat = range.outsideSide === 'left' ? chevRightMat : chevLeftMat;

    for (let i = 0; i < range.count; i++) {
      const frac = i / Math.max(1, range.count - 1);
      const t = THREE.MathUtils.lerp(range.tStart, range.tEnd, frac);
      const pose = spline.getInterpolatedPose(t);

      const offset = pose.width * 0.5 + 2.3;
      const wx = pose.position.x + pose.right.x * offset * sideSign;
      const wz = pose.position.z + pose.right.z * offset * sideSign;
      const wy = spline.getTerrainHeightAt(wx, wz);

      const cGroup = new THREE.Group();
      cGroup.position.set(wx, wy, wz);
      cGroup.rotation.y = pose.heading - sideSign * 0.25;

      const pole = new THREE.Mesh(chevPoleGeo, poleMat);
      pole.position.y = 0.85;
      const board = new THREE.Mesh(chevBoardGeo, [backMat, backMat, backMat, backMat, backMat, faceMat]);
      board.position.y = 1.65;

      cGroup.add(pole, board);
      group.add(cGroup);
    }
  }

  return {
    group,
    setNightMode: (isNight: boolean) => {
      const intensity = isNight ? 0.55 : 0.08;
      for (const m of reflectiveMats) {
        m.emissiveIntensity = intensity;
      }
    },
    dispose: () => {
      for (const g of geometries) g.dispose();
      for (const m of materials) m.dispose();
      for (const t of textures) t.dispose();
    },
  };
}
