import {
  WORLD_BASE_ELEVATION_M,
  WORLD_ORIGIN_LAT,
  WORLD_ORIGIN_LON,
} from '../config/constants';

const EARTH_RADIUS_M = 6378137;
const DEG2RAD = Math.PI / 180;
const RAD2DEG = 180 / Math.PI;

export interface GeoCoord {
  lat: number;
  lon: number;
}

export interface WorldPoint2D {
  x: number;
  z: number;
}

export interface TileXY {
  x: number;
  y: number;
  z: number;
}

export interface TileWorldBounds {
  minX: number;
  maxX: number;
  minZ: number;
  maxZ: number;
  centerX: number;
  centerZ: number;
  width: number;
  depth: number;
}

/**
 * Web Mercator meters for a latitude/longitude pair.
 */
function latLonToMercatorMeters(lat: number, lon: number): { mx: number; my: number } {
  const mx = EARTH_RADIUS_M * lon * DEG2RAD;
  const clampedLat = Math.max(-85.05112878, Math.min(85.05112878, lat));
  const my = EARTH_RADIUS_M * Math.log(Math.tan(Math.PI / 4 + (clampedLat * DEG2RAD) / 2));
  return { mx, my };
}

function mercatorMetersToLatLon(mx: number, my: number): GeoCoord {
  const lon = (mx / EARTH_RADIUS_M) * RAD2DEG;
  const lat = (2 * Math.atan(Math.exp(my / EARTH_RADIUS_M)) - Math.PI / 2) * RAD2DEG;
  return { lat, lon };
}

const ORIGIN_MERCATOR = latLonToMercatorMeters(WORLD_ORIGIN_LAT, WORLD_ORIGIN_LON);
// Local metric scale factor at Aslanapa latitude (~39.216° N) so 1 Three.js unit = 1 real meter
const COS_ORIGIN_LAT = Math.cos(WORLD_ORIGIN_LAT * DEG2RAD);

function getOriginProjection(originLat: number, originLon: number): {
  mx: number;
  my: number;
  cosLat: number;
} {
  if (originLat === WORLD_ORIGIN_LAT && originLon === WORLD_ORIGIN_LON) {
    return { mx: ORIGIN_MERCATOR.mx, my: ORIGIN_MERCATOR.my, cosLat: COS_ORIGIN_LAT };
  }
  const merc = latLonToMercatorMeters(originLat, originLon);
  return { mx: merc.mx, my: merc.my, cosLat: Math.cos(originLat * DEG2RAD) };
}

/**
 * Converts real WGS84 latitude/longitude into 3D world coordinates (meters),
 * where (0, 0) is the active track's geographic anchor (defaults to Aslanapa),
 * +X points East, and -Z points North (+Z points South).
 */
export function latLonToWorld(
  lat: number,
  lon: number,
  originLat = WORLD_ORIGIN_LAT,
  originLon = WORLD_ORIGIN_LON
): WorldPoint2D {
  const { mx, my } = latLonToMercatorMeters(lat, lon);
  const origin = getOriginProjection(originLat, originLon);
  const x = (mx - origin.mx) * origin.cosLat;
  const z = -(my - origin.my) * origin.cosLat;
  return { x, z };
}

/**
 * Converts 3D world coordinates (x East, z South) back to WGS84 latitude/longitude.
 */
export function worldToLatLon(
  x: number,
  z: number,
  originLat = WORLD_ORIGIN_LAT,
  originLon = WORLD_ORIGIN_LON
): GeoCoord {
  const origin = getOriginProjection(originLat, originLon);
  const mx = origin.mx + x / origin.cosLat;
  const my = origin.my - z / origin.cosLat;
  return mercatorMetersToLatLon(mx, my);
}

/**
 * Converts world Y height into real altitude in meters above sea level.
 */
export function worldYToElevationM(y: number, baseElevationM = WORLD_BASE_ELEVATION_M): number {
  return Math.round(baseElevationM + y);
}

/**
 * Slippy Map tile X/Y indices for a given latitude, longitude, and zoom level.
 */
export function latLonToTileXY(lat: number, lon: number, zoom: number): TileXY {
  const n = Math.pow(2, zoom);
  const x = Math.floor(((lon + 180) / 360) * n);
  const latRad = lat * DEG2RAD;
  const y = Math.floor(
    ((1 - Math.log(Math.tan(latRad) + 1 / Math.cos(latRad)) / Math.PI) / 2) * n
  );
  return { x, y, z: zoom };
}

/**
 * Converts a Slippy Map tile corner (tx, ty) at zoom z to WGS84 lat/lon.
 */
export function tileXYToLatLon(tx: number, ty: number, zoom: number): GeoCoord {
  const n = Math.pow(2, zoom);
  const lon = (tx / n) * 360 - 180;
  const latRad = Math.atan(Math.sinh(Math.PI * (1 - (2 * ty) / n)));
  const lat = latRad * RAD2DEG;
  return { lat, lon };
}

/**
 * Returns the exact 3D world bounding box of a Slippy Map tile (tx, ty, zoom)
 * anchored to the Aslanapa origin.
 */
export function tileXYToWorldBounds(
  tx: number,
  ty: number,
  zoom: number,
  originLat = WORLD_ORIGIN_LAT,
  originLon = WORLD_ORIGIN_LON
): TileWorldBounds {
  const nw = tileXYToLatLon(tx, ty, zoom);
  const se = tileXYToLatLon(tx + 1, ty + 1, zoom);
  const pNW = latLonToWorld(nw.lat, nw.lon, originLat, originLon);
  const pSE = latLonToWorld(se.lat, se.lon, originLat, originLon);

  const minX = Math.min(pNW.x, pSE.x);
  const maxX = Math.max(pNW.x, pSE.x);
  const minZ = Math.min(pNW.z, pSE.z);
  const maxZ = Math.max(pNW.z, pSE.z);

  return {
    minX,
    maxX,
    minZ,
    maxZ,
    centerX: (minX + maxX) * 0.5,
    centerZ: (minZ + maxZ) * 0.5,
    width: maxX - minX,
    depth: maxZ - minZ,
  };
}

/**
 * Formats a decimal coordinate into degrees with N/S or E/W suffix.
 */
export function formatLatLon(lat: number, lon: number): string {
  const latDir = lat >= 0 ? 'N' : 'S';
  const lonDir = lon >= 0 ? 'E' : 'W';
  return `${Math.abs(lat).toFixed(4)}° ${latDir}, ${Math.abs(lon).toFixed(4)}° ${lonDir}`;
}
