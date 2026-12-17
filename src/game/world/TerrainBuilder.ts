import * as THREE from 'three';
import { WeatherMode } from '../config/constants';
import { RoadSpline } from '../physics/RoadSpline';
import { SatelliteTileManager } from './SatelliteTileManager';

export interface BuiltTerrain {
  group: THREE.Group;
  setWeatherMode: (weather: WeatherMode) => void;
  dispose: () => void;
}

/**
 * Deterministic PRNG for seamless Anatolian soil/grass micro-detail textures.
 */
function createSeededRandom(seedInit: number): () => number {
  let seed = seedInit >>> 0;
  return () => {
    seed = (seed * 1664525 + 1013904223) >>> 0;
    return seed / 4294967296;
  };
}

/**
 * Generates seamless 512x512 high-frequency Anatolian soil, pebble, and grass micro-detail
 * textures (repeated 44x44 across each 948m satellite tile -> ~4cm ground crispness right next to the car!)
 * so low-altitude driving cameras never see blurry zoom-15 satellite pixels.
 */
function createTerrainMicroDetailTextures(maxAnisotropy: number): {
  detailGrain: THREE.CanvasTexture;
  detailBump: THREE.CanvasTexture;
} {
  const size = 512;
  const rand = createSeededRandom(431000);

  const gCanvas = document.createElement('canvas');
  gCanvas.width = size;
  gCanvas.height = size;
  const gCtx = gCanvas.getContext('2d')!;

  const bCanvas = document.createElement('canvas');
  bCanvas.width = size;
  bCanvas.height = size;
  const bCtx = bCanvas.getContext('2d')!;

  // Neutral mid-grey (0.5 -> 1.0x multiplier in shader)
  gCtx.fillStyle = '#808080';
  gCtx.fillRect(0, 0, size, size);
  bCtx.fillStyle = '#808080';
  bCtx.fillRect(0, 0, size, size);

  // Soft organic soil clods & turf patches (wrapped seamlessly across borders)
  for (let i = 0; i < 620; i++) {
    const x = rand() * size;
    const y = rand() * size;
    const r = 4 + rand() * 18;
    const bright = rand() > 0.5;
    const fill = bright ? 'rgba(218, 214, 204, 0.14)' : 'rgba(52, 48, 42, 0.14)';
    const bFill = bright ? 'rgba(195, 195, 195, 0.22)' : 'rgba(65, 65, 65, 0.22)';

    for (const ox of [-size, 0, size]) {
      for (const oy of [-size, 0, size]) {
        if (x + ox + r < 0 || x + ox - r > size || y + oy + r < 0 || y + oy - r > size) continue;
        gCtx.fillStyle = fill;
        gCtx.beginPath();
        gCtx.arc(x + ox, y + oy, r, 0, Math.PI * 2);
        gCtx.fill();

        bCtx.fillStyle = bFill;
        bCtx.beginPath();
        bCtx.arc(x + ox, y + oy, r * 0.75, 0, Math.PI * 2);
        bCtx.fill();
      }
    }
  }

  // Fine mineral pebble & dry grass blade grain via fast ImageData pass
  const imgG = gCtx.getImageData(0, 0, size, size);
  const imgB = bCtx.getImageData(0, 0, size, size);
  const dG = imgG.data;
  const dB = imgB.data;
  for (let p = 0; p < dG.length; p += 4) {
    const n = (rand() - 0.5) * 52;
    const gv = Math.max(42, Math.min(214, dG[p] + n));
    dG[p] = gv;
    dG[p + 1] = gv;
    dG[p + 2] = gv;

    const bv = Math.max(24, Math.min(235, dB[p] + (rand() - 0.5) * 96));
    dB[p] = bv;
    dB[p + 1] = bv;
    dB[p + 2] = bv;
  }
  gCtx.putImageData(imgG, 0, 0);
  bCtx.putImageData(imgB, 0, 0);

  const detailGrain = new THREE.CanvasTexture(gCanvas);
  detailGrain.wrapS = THREE.RepeatWrapping;
  detailGrain.wrapT = THREE.RepeatWrapping;
  detailGrain.anisotropy = maxAnisotropy;

  const detailBump = new THREE.CanvasTexture(bCanvas);
  detailBump.wrapS = THREE.RepeatWrapping;
  detailBump.wrapT = THREE.RepeatWrapping;
  detailBump.repeat.set(44, 44);
  detailBump.anisotropy = maxAnisotropy;

  return { detailGrain, detailBump };
}

/**
 * Builds the continuous 3D Anatolian highland terrain draped with real satellite tiles
 * from SatelliteTileManager, crisp close-range micro-detail soil/grass shaders, dynamic
 * Kütahya Winter Snow / Rain wetness modulation, and an outer highland mountain skirt.
 */
export function buildSatelliteTerrain(
  spline: RoadSpline,
  tileManager: SatelliteTileManager,
  maxAnisotropy = 4
): BuiltTerrain {
  const group = new THREE.Group();
  group.name = 'AnatolianSatelliteTerrain';

  const geometries: THREE.BufferGeometry[] = [];
  const materials: THREE.Material[] = [];
  const textures: THREE.Texture[] = [];

  const { detailGrain, detailBump } = createTerrainMicroDetailTextures(maxAnisotropy);
  textures.push(detailGrain, detailBump);

  // Shared reactive shader uniforms across all 25 terrain tiles (updated in O(1) when weather changes!)
  const sharedWeatherUniforms = {
    uDetailGrain: { value: detailGrain },
    uDetailRepeat: { value: 44.0 },
    uSnowCover: { value: 0.0 },
    uWetDarken: { value: 1.0 },
  };

  const tileMats: THREE.MeshStandardMaterial[] = [];

  for (const tile of tileManager.tiles) {
    const { minX, minZ, width, depth, centerX, centerZ } = tile.bounds;
    const isCircuitTile = Math.abs(centerX) < 1200 && Math.abs(centerZ) < 1200;
    const segsPerTile = isCircuitTile ? 68 : 24;
    const geo = new THREE.PlaneGeometry(width, depth, segsPerTile, segsPerTile);
    geo.rotateX(-Math.PI / 2);

    const posAttr = geo.attributes.position as THREE.BufferAttribute;
    for (let i = 0; i < posAttr.count; i++) {
      const localX = posAttr.getX(i);
      const localZ = posAttr.getZ(i);
      const worldX = centerX + localX;
      const worldZ = centerZ + localZ;
      const y = spline.getTerrainHeightAt(worldX, worldZ);
      posAttr.setY(i, y);
    }

    const uvAttr = geo.attributes.uv as THREE.BufferAttribute;
    for (let i = 0; i < posAttr.count; i++) {
      const worldX = centerX + posAttr.getX(i);
      const worldZ = centerZ + posAttr.getZ(i);
      const u = (worldX - minX) / width;
      const v = 1 - (worldZ - minZ) / depth;
      uvAttr.setXY(i, u, v);
    }

    geo.computeVertexNormals();
    geometries.push(geo);

    const mat = new THREE.MeshStandardMaterial({
      color: 0xffffff,
      map: tile.texture,
      bumpMap: detailBump,
      bumpScale: 0.16,
      roughness: 0.93,
      metalness: 0.0,
    });

    mat.onBeforeCompile = (shader) => {
      shader.uniforms.uDetailGrain = sharedWeatherUniforms.uDetailGrain;
      shader.uniforms.uDetailRepeat = sharedWeatherUniforms.uDetailRepeat;
      shader.uniforms.uSnowCover = sharedWeatherUniforms.uSnowCover;
      shader.uniforms.uWetDarken = sharedWeatherUniforms.uWetDarken;

      shader.fragmentShader =
        `
        uniform sampler2D uDetailGrain;
        uniform float uDetailRepeat;
        uniform float uSnowCover;
        uniform float uWetDarken;
        ` +
        shader.fragmentShader.replace(
          '#include <map_fragment>',
          `
          #include <map_fragment>
          #ifdef USE_MAP
            float microGrain = texture2D( uDetailGrain, vMapUv * uDetailRepeat ).r;
            // Crisp close-range soil/turf micro-detail modulation without altering macro satellite colors
            diffuseColor.rgb *= mix( 0.82, 1.18, microGrain ) * uWetDarken;
            if ( uSnowCover > 0.01 ) {
              float luma = dot( diffuseColor.rgb, vec3( 0.299, 0.587, 0.114 ) );
              float snowMask = clamp( uSnowCover * ( 0.72 + microGrain * 0.45 + luma * 0.25 ), 0.0, 0.93 );
              vec3 snowTint = vec3( 0.89, 0.93, 0.98 ) * ( 0.88 + microGrain * 0.22 );
              diffuseColor.rgb = mix( diffuseColor.rgb, snowTint, snowMask );
            }
          #endif
          `
        );
    };
    mat.customProgramCacheKey = () => 'anatolian-terrain-microdetail-v1';

    materials.push(mat);
    tileMats.push(mat);

    const mesh = new THREE.Mesh(geo, mat);
    mesh.position.set(centerX, 0, centerZ);
    mesh.receiveShadow = true;
    mesh.castShadow = false;
    group.add(mesh);
  }

  // Outer Anatolian mountain ring extending beyond the satellite tile grid into horizon fog
  const ringGeo = new THREE.RingGeometry(2100, 4400, 64, 6);
  ringGeo.rotateX(-Math.PI / 2);
  const rPos = ringGeo.attributes.position as THREE.BufferAttribute;
  for (let i = 0; i < rPos.count; i++) {
    const x = rPos.getX(i);
    const z = rPos.getZ(i);
    const dist = Math.hypot(x, z);
    const angle = Math.atan2(z, x);
    const hill =
      Math.max(0, (dist - 2100) * 0.065) *
        (0.65 + 0.35 * Math.sin(angle * 7 + 0.8) + 0.25 * Math.cos(angle * 13)) +
      35;
    rPos.setY(i, hill);
  }
  ringGeo.computeVertexNormals();
  geometries.push(ringGeo);

  const ringMat = new THREE.MeshStandardMaterial({
    color: 0x8d8165,
    roughness: 0.98,
    metalness: 0.0,
  });
  materials.push(ringMat);

  const outerRing = new THREE.Mesh(ringGeo, ringMat);
  outerRing.receiveShadow = false;
  group.add(outerRing);

  return {
    group,
    setWeatherMode: (weather: WeatherMode) => {
      if (weather === 'snow') {
        sharedWeatherUniforms.uSnowCover.value = 0.82;
        sharedWeatherUniforms.uWetDarken.value = 1.0;
        ringMat.color.setHex(0xdbe5f0);
        for (const m of tileMats) m.roughness = 0.86;
      } else if (weather === 'rain') {
        sharedWeatherUniforms.uSnowCover.value = 0.0;
        sharedWeatherUniforms.uWetDarken.value = 0.82;
        ringMat.color.setHex(0x6e6858);
        for (const m of tileMats) m.roughness = 0.68;
      } else {
        sharedWeatherUniforms.uSnowCover.value = 0.0;
        sharedWeatherUniforms.uWetDarken.value = 1.0;
        ringMat.color.setHex(0x8d8165);
        for (const m of tileMats) m.roughness = 0.93;
      }
    },
    dispose: () => {
      for (const g of geometries) g.dispose();
      for (const m of materials) m.dispose();
      for (const t of textures) t.dispose();
    },
  };
}
