import * as THREE from 'three';
import { WeatherMode } from '../config/constants';

const RAIN_COUNT = 850;
const SNOW_COUNT = 800;
const BOX_SPAN_XZ = 54;
const BOX_SPAN_Y = 26;

function createSnowflakeTexture(): THREE.CanvasTexture {
  const c = document.createElement('canvas');
  c.width = 64;
  c.height = 64;
  const ctx = c.getContext('2d')!;
  const g = ctx.createRadialGradient(32, 32, 2, 32, 32, 30);
  g.addColorStop(0.0, 'rgba(255, 255, 255, 1.0)');
  g.addColorStop(0.45, 'rgba(240, 248, 255, 0.72)');
  g.addColorStop(1.0, 'rgba(240, 248, 255, 0.0)');
  ctx.fillStyle = g;
  ctx.fillRect(0, 0, 64, 64);
  const tex = new THREE.CanvasTexture(c);
  tex.colorSpace = THREE.SRGBColorSpace;
  return tex;
}

function wrapAround(val: number, center: number, span: number): number {
  const half = span * 0.5;
  let d = (val - (center - half)) % span;
  if (d < 0) d += span;
  return center - half + d;
}

/**
 * Zero-GC 3D camera-anchored Weather Precipitation System rendering slanted Anatolian
 * rain streaks ('rain') and swirling 1000m Kütahya highland snowflakes ('snow').
 */
export class WeatherPrecipitationSystem {
  public readonly group = new THREE.Group();

  private weather: WeatherMode = 'clear';
  private readonly rainGeo: THREE.BufferGeometry;
  private readonly rainMat: THREE.LineBasicMaterial;
  private readonly rainLines: THREE.LineSegments;
  private readonly rainAnchors = new Float32Array(RAIN_COUNT * 3);
  private readonly rainPositions = new Float32Array(RAIN_COUNT * 6);

  private readonly snowTex: THREE.CanvasTexture;
  private readonly snowGeo: THREE.BufferGeometry;
  private readonly snowMat: THREE.PointsMaterial;
  private readonly snowPoints: THREE.Points;
  private readonly snowAnchors = new Float32Array(SNOW_COUNT * 3);
  private readonly snowPhases = new Float32Array(SNOW_COUNT);

  constructor() {
    this.group.name = 'KutahyaWeatherPrecipitation';

    let seed = 43991;
    const rand = () => {
      seed = (seed * 1664525 + 1013904223) >>> 0;
      return seed / 4294967296;
    };

    // 1. Rain Streak LineSegments
    for (let i = 0; i < RAIN_COUNT; i++) {
      this.rainAnchors[i * 3] = (rand() - 0.5) * BOX_SPAN_XZ;
      this.rainAnchors[i * 3 + 1] = rand() * BOX_SPAN_Y;
      this.rainAnchors[i * 3 + 2] = (rand() - 0.5) * BOX_SPAN_XZ;
    }

    this.rainGeo = new THREE.BufferGeometry();
    this.rainGeo.setAttribute('position', new THREE.BufferAttribute(this.rainPositions, 3));
    this.rainMat = new THREE.LineBasicMaterial({
      color: 0xcbe3fa,
      transparent: true,
      opacity: 0.44,
      depthWrite: false,
    });
    this.rainLines = new THREE.LineSegments(this.rainGeo, this.rainMat);
    this.rainLines.frustumCulled = false;
    this.rainLines.visible = false;

    // 2. Swirling Kütahya Highland Snowflakes
    for (let i = 0; i < SNOW_COUNT; i++) {
      this.snowAnchors[i * 3] = (rand() - 0.5) * BOX_SPAN_XZ;
      this.snowAnchors[i * 3 + 1] = rand() * BOX_SPAN_Y;
      this.snowAnchors[i * 3 + 2] = (rand() - 0.5) * BOX_SPAN_XZ;
      this.snowPhases[i] = rand() * Math.PI * 2;
    }

    this.snowTex = createSnowflakeTexture();
    this.snowGeo = new THREE.BufferGeometry();
    this.snowGeo.setAttribute('position', new THREE.BufferAttribute(new Float32Array(SNOW_COUNT * 3), 3));
    this.snowMat = new THREE.PointsMaterial({
      color: 0xf8fbff,
      map: this.snowTex,
      size: 0.44,
      sizeAttenuation: true,
      transparent: true,
      opacity: 0.86,
      depthWrite: false,
    });
    this.snowPoints = new THREE.Points(this.snowGeo, this.snowMat);
    this.snowPoints.frustumCulled = false;
    this.snowPoints.visible = false;

    this.group.add(this.rainLines, this.snowPoints);
  }

  public setWeather(mode: WeatherMode): void {
    this.weather = mode;
    this.rainLines.visible = mode === 'rain';
    this.snowPoints.visible = mode === 'snow';
  }

  public update(dt: number, elapsed: number, camPos: THREE.Vector3): void {
    if (this.weather === 'clear') return;

    if (this.weather === 'rain') {
      const fallSpeed = 27.5;
      const windX = 3.2;
      const windZ = -2.4;
      const streakLen = 1.15;

      for (let i = 0; i < RAIN_COUNT; i++) {
        const idx3 = i * 3;
        this.rainAnchors[idx3] += windX * dt;
        this.rainAnchors[idx3 + 1] -= fallSpeed * dt;
        this.rainAnchors[idx3 + 2] += windZ * dt;

        const wx = wrapAround(this.rainAnchors[idx3], camPos.x, BOX_SPAN_XZ);
        const wy = wrapAround(this.rainAnchors[idx3 + 1], camPos.y + 4, BOX_SPAN_Y);
        const wz = wrapAround(this.rainAnchors[idx3 + 2], camPos.z, BOX_SPAN_XZ);

        this.rainAnchors[idx3] = wx;
        this.rainAnchors[idx3 + 1] = wy;
        this.rainAnchors[idx3 + 2] = wz;

        const idx6 = i * 6;
        this.rainPositions[idx6] = wx;
        this.rainPositions[idx6 + 1] = wy;
        this.rainPositions[idx6 + 2] = wz;
        this.rainPositions[idx6 + 3] = wx - windX * 0.04;
        this.rainPositions[idx6 + 4] = wy - streakLen;
        this.rainPositions[idx6 + 5] = wz - windZ * 0.04;
      }
      (this.rainGeo.attributes.position as THREE.BufferAttribute).needsUpdate = true;
    } else if (this.weather === 'snow') {
      const snowPos = (this.snowGeo.attributes.position as THREE.BufferAttribute).array as Float32Array;
      const fallSpeed = 4.4;

      for (let i = 0; i < SNOW_COUNT; i++) {
        const idx3 = i * 3;
        const phase = this.snowPhases[i];
        const swirlX = Math.sin(elapsed * 1.6 + phase) * 1.85;
        const swirlZ = Math.cos(elapsed * 1.3 + phase * 1.3) * 1.85;

        this.snowAnchors[idx3] += swirlX * dt;
        this.snowAnchors[idx3 + 1] -= fallSpeed * dt;
        this.snowAnchors[idx3 + 2] += swirlZ * dt;

        const wx = wrapAround(this.snowAnchors[idx3], camPos.x, BOX_SPAN_XZ);
        const wy = wrapAround(this.snowAnchors[idx3 + 1], camPos.y + 4, BOX_SPAN_Y);
        const wz = wrapAround(this.snowAnchors[idx3 + 2], camPos.z, BOX_SPAN_XZ);

        this.snowAnchors[idx3] = wx;
        this.snowAnchors[idx3 + 1] = wy;
        this.snowAnchors[idx3 + 2] = wz;

        snowPos[idx3] = wx;
        snowPos[idx3 + 1] = wy;
        snowPos[idx3 + 2] = wz;
      }
      (this.snowGeo.attributes.position as THREE.BufferAttribute).needsUpdate = true;
    }
  }

  public dispose(): void {
    this.rainGeo.dispose();
    this.rainMat.dispose();
    this.snowTex.dispose();
    this.snowGeo.dispose();
    this.snowMat.dispose();
  }
}
