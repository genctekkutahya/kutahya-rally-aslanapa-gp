import { useEffect, useRef } from 'react';
import { MinimapActor } from '../game/config/constants';
import { RoadSpline } from '../game/physics/RoadSpline';
import { PlacedLandmarkPOI } from '../game/world/AslanapaLandmarks';
import { formatLatLon } from '../game/world/GeoProjection';
import { SatelliteTileManager } from '../game/world/SatelliteTileManager';

interface SatelliteMinimapProps {
  spline: RoadSpline | null;
  satelliteManager: SatelliteTileManager | null;
  tileVersion: number;
  actors: MinimapActor[];
  landmarks?: PlacedLandmarkPOI[];
  gpsLat: number;
  gpsLon: number;
  elevationM: number;
  minimapTitle?: string;
}

const WORLD_SPAN = 2200; // Covers [-1100m..+1100m] around active city/town origin cleanly

export function SatelliteMinimap({
  spline,
  satelliteManager,
  tileVersion,
  actors,
  landmarks = [],
  gpsLat,
  gpsLon,
  elevationM,
  minimapTitle = 'ASLANAPA · KÜTAHYA',
}: SatelliteMinimapProps) {
  const bgCanvasRef = useRef<HTMLCanvasElement | null>(null);
  const fgCanvasRef = useRef<HTMLCanvasElement | null>(null);

  const mapSize = 188;

  const worldToMap = (x: number, z: number) => ({
    mx: ((x + WORLD_SPAN * 0.5) / WORLD_SPAN) * mapSize,
    my: ((z + WORLD_SPAN * 0.5) / WORLD_SPAN) * mapSize,
  });

  // Render static satellite tile backdrop + circuit route whenever tiles update
  useEffect(() => {
    const canvas = bgCanvasRef.current;
    if (!canvas || !spline || !satelliteManager) return;
    const ctx = canvas.getContext('2d');
    if (!ctx) return;

    ctx.clearRect(0, 0, mapSize, mapSize);
    ctx.fillStyle = '#141a24';
    ctx.fillRect(0, 0, mapSize, mapSize);

    // Draw real satellite tiles mapped into minimap coordinate space
    for (const tile of satelliteManager.tiles) {
      const topLeft = worldToMap(tile.bounds.minX, tile.bounds.minZ);
      const bottomRight = worldToMap(tile.bounds.maxX, tile.bounds.maxZ);
      const w = bottomRight.mx - topLeft.mx;
      const h = bottomRight.my - topLeft.my;
      if (bottomRight.mx < 0 || topLeft.mx > mapSize || bottomRight.my < 0 || topLeft.my > mapSize) {
        continue;
      }
      try {
        ctx.drawImage(tile.imageSource, topLeft.mx, topLeft.my, w + 0.5, h + 0.5);
      } catch {
        // Ignore drawing error on unready tile
      }
    }

    // Subtle dark scrim so the road spline & moving cars remain ultra-crisp
    ctx.fillStyle = 'rgba(8, 12, 20, 0.32)';
    ctx.fillRect(0, 0, mapSize, mapSize);

    // Draw full 5.5 km racing circuit outline
    ctx.beginPath();
    const samples = spline.samples;
    for (let i = 0; i < samples.length; i += 3) {
      const p = samples[i].position;
      const { mx, my } = worldToMap(p.x, p.z);
      if (i === 0) ctx.moveTo(mx, my);
      else ctx.lineTo(mx, my);
    }
    ctx.closePath();

    ctx.strokeStyle = 'rgba(15, 23, 42, 0.9)';
    ctx.lineWidth = 6;
    ctx.stroke();

    ctx.strokeStyle = 'rgba(241, 245, 249, 0.9)';
    ctx.lineWidth = 2.5;
    ctx.stroke();

    // Start/Finish marker at Aslanapa Center (t = 0)
    const startP = spline.getInterpolatedPose(0).position;
    const sp = worldToMap(startP.x, startP.z);
    ctx.fillStyle = '#ef4444';
    ctx.fillRect(sp.mx - 4, sp.my - 2.5, 8, 5);
    ctx.strokeStyle = '#ffffff';
    ctx.lineWidth = 1;
    ctx.strokeRect(sp.mx - 4, sp.my - 2.5, 8, 5);

    // Landmark POI dots & compact non-overlapping labels (Aslanapa & Kütahya Merkez)
    const labelOffsets: Record<string, { dx: number; dy: number; align: CanvasTextAlign }> = {
      'pinar-giyim': { dx: 7, dy: 4, align: 'left' },
      'aslanapa-ilkokulu': { dx: -7, dy: 3, align: 'right' },
      'sehit-ramazan-yel-ortaokulu': { dx: 7, dy: 3, align: 'left' },
      'aslanapa-anadolu-lisesi': { dx: -7, dy: 2, align: 'right' },
      'esenler-insaat': { dx: 4, dy: -6, align: 'center' },
      'okumuslar-petrol': { dx: -7, dy: 3, align: 'right' },
      'cinili-vazo': { dx: 7, dy: 4, align: 'left' },
      'kutahya-lisesi': { dx: -7, dy: -3, align: 'right' },
      'ciniciler-carsisi': { dx: 0, dy: 11, align: 'center' },
      'dpu-kampus': { dx: 0, dy: 12, align: 'center' },
      'otogar-petrol': { dx: 0, dy: 11, align: 'center' },
      'kutahya-kalesi': { dx: 7, dy: 3, align: 'left' },
    };

    ctx.font = 'bold 8px "Plus Jakarta Sans", sans-serif';
    for (const poi of landmarks) {
      const { mx, my } = worldToMap(poi.x, poi.z);
      const fill =
        poi.category === 'fuel'
          ? '#ef4444'
          : poi.category === 'school'
            ? '#38bdf8'
            : poi.category === 'monument'
              ? '#2dd4bf'
              : '#f59e0b';

      ctx.beginPath();
      ctx.arc(mx, my, 3.1, 0, Math.PI * 2);
      ctx.fillStyle = fill;
      ctx.fill();
      ctx.strokeStyle = '#0f172a';
      ctx.lineWidth = 1.2;
      ctx.stroke();

      const cfg = labelOffsets[poi.id] ?? { dx: 5, dy: 3, align: 'left' as CanvasTextAlign };
      ctx.textAlign = cfg.align;
      ctx.strokeStyle = 'rgba(8, 12, 20, 0.95)';
      ctx.lineWidth = 2.6;
      ctx.strokeText(poi.shortLabel, mx + cfg.dx, my + cfg.dy);
      ctx.fillStyle = '#f8fafc';
      ctx.fillText(poi.shortLabel, mx + cfg.dx, my + cfg.dy);
    }

    // Compass N indicator
    ctx.fillStyle = 'rgba(255,255,255,0.85)';
    ctx.font = 'bold 10px "JetBrains Mono", monospace';
    ctx.textAlign = 'center';
    ctx.fillText('N', mapSize - 14, 15);
  }, [spline, satelliteManager, tileVersion, landmarks]);

  // Draw moving player & AI rival markers at telemetry rate
  useEffect(() => {
    const canvas = fgCanvasRef.current;
    if (!canvas) return;
    const ctx = canvas.getContext('2d');
    if (!ctx) return;

    ctx.clearRect(0, 0, mapSize, mapSize);

    for (const actor of actors) {
      const { mx, my } = worldToMap(actor.x, actor.z);
      if (actor.isPlayer) {
        // Directional chevron arrow for player
        ctx.save();
        ctx.translate(mx, my);
        // heading 0 = +Z (down on map), heading PI = -Z (up/North on map)
        ctx.rotate(-actor.heading + Math.PI);
        ctx.fillStyle = '#f59e0b';
        ctx.strokeStyle = '#0f172a';
        ctx.lineWidth = 1.6;
        ctx.beginPath();
        ctx.moveTo(0, -6.5);
        ctx.lineTo(5, 5.5);
        ctx.lineTo(0, 3);
        ctx.lineTo(-5, 5.5);
        ctx.closePath();
        ctx.fill();
        ctx.stroke();
        ctx.restore();
      } else if (actor.kind === 'tractor') {
        // Distinct amber-yellow square for slow rural farm tractors ahead
        ctx.fillStyle = '#facc15';
        ctx.strokeStyle = '#0f172a';
        ctx.lineWidth = 1.4;
        ctx.fillRect(mx - 3.2, my - 3.2, 6.4, 6.4);
        ctx.strokeRect(mx - 3.2, my - 3.2, 6.4, 6.4);
      } else {
        ctx.fillStyle = actor.color;
        ctx.strokeStyle = '#0f172a';
        ctx.lineWidth = 1.4;
        ctx.beginPath();
        ctx.arc(mx, my, 3.8, 0, Math.PI * 2);
        ctx.fill();
        ctx.stroke();
      }
    }
  }, [actors]);

  return (
    <div className="pointer-events-none select-none flex flex-col gap-1.5">
      <div
        className="relative overflow-hidden rounded-lg border border-white/15 bg-[#0b0f17]/90 shadow-lg"
        style={{ width: mapSize, height: mapSize }}
      >
        <canvas
          ref={bgCanvasRef}
          width={mapSize}
          height={mapSize}
          className="absolute inset-0 block w-full h-full"
        />
        <canvas
          ref={fgCanvasRef}
          width={mapSize}
          height={mapSize}
          className="absolute inset-0 block w-full h-full"
        />
        <div
          data-testid="minimap-title"
          className="absolute top-1.5 left-2 text-[10px] font-display font-semibold tracking-wider text-slate-200/90 telemetry-stroke"
        >
          {minimapTitle}
        </div>
      </div>

      {/* Live WGS84 GPS Coordinates & Elevation */}
      <div
        data-testid="gps-readout"
        className="px-2.5 py-1 rounded bg-[#0b0e14]/88 border border-white/10 text-[11px] font-mono-telemetry text-slate-200 tracking-tight whitespace-nowrap"
      >
        {formatLatLon(gpsLat, gpsLon)} <span className="text-slate-500">·</span>{' '}
        <span className="text-amber-400 font-semibold">{elevationM}m</span>
      </div>
    </div>
  );
}
