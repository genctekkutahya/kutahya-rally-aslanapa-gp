import * as THREE from 'three';
import {
  MapSettings,
  SATELLITE_GRID_RADIUS,
  SATELLITE_ZOOM,
  TrackId,
  WORLD_ORIGIN_LAT,
  WORLD_ORIGIN_LON,
} from '../config/constants';
import { latLonToTileXY, TileWorldBounds, tileXYToWorldBounds } from './GeoProjection';

export interface SatelliteTileDescriptor {
  key: string;
  tx: number;
  ty: number;
  zoom: number;
  bounds: TileWorldBounds;
  texture: THREE.Texture;
  imageSource: HTMLCanvasElement | HTMLImageElement;
  isFallback: boolean;
}

/**
 * Deterministic seeded PRNG for procedural Anatolian satellite fallback tiles.
 */
function mulberry32(seed: number): () => number {
  let a = seed >>> 0;
  return () => {
    a |= 0;
    a = (a + 0x6d2b79f5) | 0;
    let t = Math.imul(a ^ (a >>> 15), 1 | a);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

/**
 * Generates a high-detail procedural Anatolian highland satellite canvas texture
 * (patchwork wheat fields, ochre soil, olive/pine clusters, rural dirt tracks)
 * so terrain and minimap are ALWAYS richly textured even offline or if CORS blocks tiles.
 */
export function createProceduralAnatolianTileCanvas(
  tx: number,
  ty: number,
  size = 256,
  isUrbanCenter = false
): HTMLCanvasElement {
  const canvas = document.createElement('canvas');
  canvas.width = size;
  canvas.height = size;
  const ctx = canvas.getContext('2d');
  if (!ctx) return canvas;

  const rand = mulberry32((tx * 73856093) ^ (ty * 19349663) ^ 4343);

  // Base warm Anatolian steppe earth
  ctx.fillStyle = '#9c865e';
  ctx.fillRect(0, 0, size, size);

  // Patchwork agricultural fields (golden wheat, harvested barley, ploughed terracotta, green pasture)
  const palette = [
    '#bda36a', // ripe golden wheat
    '#a98f58', // dry highland grass
    '#8c7952', // ochre steppe
    '#798253', // olive-green meadow
    '#667448', // pine hillside
    '#9e7852', // ploughed Anatolian clay soil
    '#c8b37c', // sunlit harvest strip
    '#6e7b4b', // scrub pasture
  ];

  // Subdivide into irregular agricultural parcels
  const parcels = 18 + Math.floor(rand() * 14);
  for (let i = 0; i < parcels; i++) {
    const px = rand() * size;
    const py = rand() * size;
    const pw = 24 + rand() * 88;
    const ph = 18 + rand() * 72;
    const angle = (rand() - 0.5) * 0.45;

    ctx.save();
    ctx.translate(px, py);
    ctx.rotate(angle);
    ctx.fillStyle = palette[Math.floor(rand() * palette.length)];
    ctx.fillRect(-pw * 0.5, -ph * 0.5, pw, ph);

    // Subtle tractor furrow lines inside field parcels
    ctx.strokeStyle = 'rgba(255, 248, 220, 0.08)';
    ctx.lineWidth = 1;
    const step = 4 + Math.floor(rand() * 4);
    for (let y = -ph * 0.5; y < ph * 0.5; y += step) {
      ctx.beginPath();
      ctx.moveTo(-pw * 0.5, y);
      ctx.lineTo(pw * 0.5, y);
      ctx.stroke();
    }

    // Field parcel border
    ctx.strokeStyle = 'rgba(65, 56, 38, 0.28)';
    ctx.lineWidth = 1;
    ctx.strokeRect(-pw * 0.5, -ph * 0.5, pw, ph);
    ctx.restore();
  }

  // Rural dirt tracks crossing the fields
  ctx.strokeStyle = 'rgba(182, 164, 130, 0.48)';
  ctx.lineWidth = 2;
  for (let r = 0; r < 2; r++) {
    ctx.beginPath();
    ctx.moveTo(0, rand() * size);
    ctx.quadraticCurveTo(size * 0.5, rand() * size, size, rand() * size);
    ctx.stroke();
  }

  // Scattered dark-green Anatolian pine & oak canopy clusters
  const treeClusters = 22 + Math.floor(rand() * 25);
  for (let i = 0; i < treeClusters; i++) {
    const cx = rand() * size;
    const cy = rand() * size;
    const clusterR = 4 + rand() * 11;
    const count = 3 + Math.floor(rand() * 6);
    for (let j = 0; j < count; j++) {
      const a = rand() * Math.PI * 2;
      const d = rand() * clusterR;
      const r = 1.6 + rand() * 2.8;
      ctx.fillStyle = rand() > 0.4 ? 'rgba(46, 68, 38, 0.72)' : 'rgba(60, 82, 46, 0.65)';
      ctx.beginPath();
      ctx.arc(cx + Math.cos(a) * d, cy + Math.sin(a) * d, r, 0, Math.PI * 2);
      ctx.fill();
    }
  }

  // Subtle urban Kütahya boulevard grid & terracotta roof blocks on central city tiles
  if (isUrbanCenter) {
    ctx.fillStyle = 'rgba(138, 134, 126, 0.45)';
    ctx.fillRect(0, 0, size, size);

    ctx.strokeStyle = 'rgba(72, 76, 84, 0.52)';
    ctx.lineWidth = 3;
    for (let g = 24; g < size; g += 36) {
      ctx.beginPath();
      ctx.moveTo(0, g + (rand() - 0.5) * 6);
      ctx.lineTo(size, g + (rand() - 0.5) * 6);
      ctx.stroke();
      ctx.beginPath();
      ctx.moveTo(g + (rand() - 0.5) * 6, 0);
      ctx.lineTo(g + (rand() - 0.5) * 6, size);
      ctx.stroke();
    }

    const roofPalette = ['#a65032', '#b76242', '#90442a', '#c4b8a6', '#9da3aa'];
    for (let b = 0; b < 85; b++) {
      const bx = rand() * (size - 14);
      const by = rand() * (size - 14);
      const bw = 6 + rand() * 11;
      const bh = 5 + rand() * 10;
      ctx.fillStyle = roofPalette[Math.floor(rand() * roofPalette.length)];
      ctx.fillRect(bx, by, bw, bh);
      ctx.strokeStyle = 'rgba(30, 26, 22, 0.32)';
      ctx.lineWidth = 1;
      ctx.strokeRect(bx, by, bw, bh);
    }
  }

  // Subtle organic earth grain
  for (let i = 0; i < 380; i++) {
    const gx = rand() * size;
    const gy = rand() * size;
    ctx.fillStyle = rand() > 0.5 ? 'rgba(255,244,214,0.06)' : 'rgba(30,24,14,0.08)';
    ctx.fillRect(gx, gy, 2, 2);
  }

  return canvas;
}

/**
 * Dual-mode Satellite Tile Manager streaming Esri World Imagery (default)
 * or Google Maps Map Tiles API (optional key), with immediate procedural
 * Anatolian highland textures and graceful zero-error fallback.
 */
export class SatelliteTileManager {
  public readonly centerTile: { x: number; y: number; z: number };
  public readonly tiles: SatelliteTileDescriptor[] = [];
  private maxAnisotropy: number;
  private googleSessionToken: string | null = null;
  private googleSessionKey = '';
  private googleSessionMapType = '';
  private currentLoadGen = 0;
  private onTileUpdated?: () => void;
  private readonly trackId: TrackId;

  constructor(
    maxAnisotropy: number,
    onTileUpdated?: () => void,
    originLat = WORLD_ORIGIN_LAT,
    originLon = WORLD_ORIGIN_LON,
    trackId: TrackId = 'aslanapa'
  ) {
    this.maxAnisotropy = maxAnisotropy;
    this.onTileUpdated = onTileUpdated;
    this.trackId = trackId;
    this.centerTile = latLonToTileXY(originLat, originLon, SATELLITE_ZOOM);

    for (let dy = -SATELLITE_GRID_RADIUS; dy <= SATELLITE_GRID_RADIUS; dy++) {
      for (let dx = -SATELLITE_GRID_RADIUS; dx <= SATELLITE_GRID_RADIUS; dx++) {
        const tx = this.centerTile.x + dx;
        const ty = this.centerTile.y + dy;
        const bounds = tileXYToWorldBounds(tx, ty, SATELLITE_ZOOM, originLat, originLon);
        const isUrbanTile = trackId === 'kutahya' && Math.abs(dx) <= 1 && Math.abs(dy) <= 1;
        const fallbackCanvas = createProceduralAnatolianTileCanvas(tx, ty, 256, isUrbanTile);
        const texture = new THREE.CanvasTexture(fallbackCanvas);
        texture.colorSpace = THREE.SRGBColorSpace;
        texture.anisotropy = this.maxAnisotropy;
        texture.wrapS = THREE.ClampToEdgeWrapping;
        texture.wrapT = THREE.ClampToEdgeWrapping;
        texture.needsUpdate = true;

        this.tiles.push({
          key: `${SATELLITE_ZOOM}/${tx}/${ty}`,
          tx,
          ty,
          zoom: SATELLITE_ZOOM,
          bounds,
          texture,
          imageSource: fallbackCanvas,
          isFallback: true,
        });
      }
    }
  }

  /**
   * Streams satellite imagery tiles for the configured provider into each terrain chunk.
   * Starts immediately with procedural textures visible, then upgrades tiles cleanly as images resolve.
   */
  public async loadProvider(settings: MapSettings): Promise<void> {
    const gen = ++this.currentLoadGen;

    if (settings.provider === 'procedural') {
      this.applyProceduralFallback();
      return;
    }

    const apiKey =
      settings.googleMapsApiKey.trim() ||
      (typeof import.meta !== 'undefined' && import.meta.env?.VITE_GOOGLE_MAPS_API_KEY) ||
      '';

    let useGoogle =
      (settings.provider === 'google_satellite' || settings.provider === 'google_hybrid') &&
      apiKey.length > 8;

    let sessionToken: string | null = null;
    if (useGoogle) {
      sessionToken = await this.ensureGoogleTileSession(
        apiKey,
        settings.provider === 'google_hybrid' ? 'satellite' : 'satellite',
        settings.provider === 'google_hybrid'
      );
      if (!sessionToken) {
        // Gracefully fall back to Esri World Imagery if Google session fails
        useGoogle = false;
      }
    }

    if (gen !== this.currentLoadGen) return;

    const loadPromises = this.tiles.map((tile) =>
      this.loadSingleTile(tile, gen, useGoogle, apiKey, sessionToken)
    );
    await Promise.allSettled(loadPromises);
  }

  private applyProceduralFallback(): void {
    for (const tile of this.tiles) {
      const dx = tile.tx - this.centerTile.x;
      const dy = tile.ty - this.centerTile.y;
      const isUrbanTile = this.trackId === 'kutahya' && Math.abs(dx) <= 1 && Math.abs(dy) <= 1;
      const fallbackCanvas = createProceduralAnatolianTileCanvas(tile.tx, tile.ty, 256, isUrbanTile);
      tile.imageSource = fallbackCanvas;
      tile.texture.image = fallbackCanvas;
      tile.texture.needsUpdate = true;
      tile.isFallback = true;
    }
    this.onTileUpdated?.();
  }

  private async ensureGoogleTileSession(
    apiKey: string,
    mapType: string,
    hybrid: boolean
  ): Promise<string | null> {
    const cacheTag = `${mapType}_${hybrid ? 'hybrid' : 'sat'}`;
    if (this.googleSessionToken && this.googleSessionKey === apiKey && this.googleSessionMapType === cacheTag) {
      return this.googleSessionToken;
    }
    try {
      const body: Record<string, unknown> = {
        mapType: 'satellite',
        language: 'tr-TR',
        region: 'TR',
      };
      if (hybrid) {
        body.layerTypes = ['layerRoadmap'];
        body.overlay = false;
      }
      const res = await fetch(
        `https://tile.googleapis.com/v1/createSession?key=${encodeURIComponent(apiKey)}`,
        {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify(body),
        }
      );
      if (!res.ok) return null;
      const data = (await res.json()) as { session?: string };
      if (!data.session) return null;
      this.googleSessionToken = data.session;
      this.googleSessionKey = apiKey;
      this.googleSessionMapType = cacheTag;
      return data.session;
    } catch {
      return null;
    }
  }

  private buildTileUrl(
    tile: SatelliteTileDescriptor,
    useGoogle: boolean,
    apiKey: string,
    sessionToken: string | null
  ): string {
    if (useGoogle && sessionToken) {
      return `https://tile.googleapis.com/v1/2dtiles/${tile.zoom}/${tile.tx}/${tile.ty}?session=${encodeURIComponent(sessionToken)}&key=${encodeURIComponent(apiKey)}`;
    }
    // Default free Esri World Imagery satellite tile server (note z/y/x order!)
    return `https://server.arcgisonline.com/ArcGIS/rest/services/World_Imagery/MapServer/tile/${tile.zoom}/${tile.ty}/${tile.tx}`;
  }

  private loadSingleTile(
    tile: SatelliteTileDescriptor,
    gen: number,
    useGoogle: boolean,
    apiKey: string,
    sessionToken: string | null
  ): Promise<void> {
    return new Promise((resolve) => {
      const img = new Image();
      img.crossOrigin = 'anonymous';
      img.referrerPolicy = 'no-referrer';

      const timer = window.setTimeout(() => {
        img.onload = null;
        img.onerror = null;
        resolve();
      }, 6500);

      img.onload = () => {
        window.clearTimeout(timer);
        if (gen !== this.currentLoadGen) {
          resolve();
          return;
        }
        // Draw into an offscreen canvas so WebGL & Minimap share a clean CORS-safe bitmap
        try {
          const c = document.createElement('canvas');
          c.width = img.naturalWidth || 256;
          c.height = img.naturalHeight || 256;
          const ctx = c.getContext('2d');
          if (ctx) {
            ctx.drawImage(img, 0, 0, c.width, c.height);
            tile.imageSource = c;
            tile.texture.image = c;
            tile.texture.needsUpdate = true;
            tile.isFallback = false;
            this.onTileUpdated?.();
          }
        } catch {
          // Keep procedural fallback if canvas is tainted
        }
        resolve();
      };

      img.onerror = () => {
        window.clearTimeout(timer);
        resolve();
      };

      img.src = this.buildTileUrl(tile, useGoogle, apiKey, sessionToken);
    });
  }

  public dispose(): void {
    this.currentLoadGen++;
    for (const tile of this.tiles) {
      tile.texture.dispose();
    }
  }
}
