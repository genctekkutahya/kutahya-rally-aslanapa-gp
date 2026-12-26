import test from 'node:test';
import assert from 'node:assert/strict';
import {
  formatLatLon,
  latLonToTileXY,
  latLonToWorld,
  tileXYToWorldBounds,
  worldToLatLon,
  worldYToElevationM,
} from './GeoProjection';
import { WORLD_BASE_ELEVATION_M, WORLD_ORIGIN_LAT, WORLD_ORIGIN_LON } from '../config/constants';

test('Aslanapa District Center anchors precisely at world origin (0, 0)', () => {
  const origin = latLonToWorld(WORLD_ORIGIN_LAT, WORLD_ORIGIN_LON);
  assert.ok(Math.abs(origin.x) < 1e-6);
  assert.ok(Math.abs(origin.z) < 1e-6);

  const back = worldToLatLon(0, 0);
  assert.ok(Math.abs(back.lat - WORLD_ORIGIN_LAT) < 1e-6);
  assert.ok(Math.abs(back.lon - WORLD_ORIGIN_LON) < 1e-6);
});

test('latLonToWorld and worldToLatLon round-trip accurately across 2 km Kütahya corridor', () => {
  const worldPt = { x: 850, z: -620 }; // East & North of Aslanapa
  const geo = worldToLatLon(worldPt.x, worldPt.z);
  assert.ok(geo.lat > WORLD_ORIGIN_LAT, 'Negative Z must map North (higher latitude)');
  assert.ok(geo.lon > WORLD_ORIGIN_LON, 'Positive X must map East (higher longitude)');

  const roundTrip = latLonToWorld(geo.lat, geo.lon);
  assert.ok(Math.abs(roundTrip.x - worldPt.x) < 0.05);
  assert.ok(Math.abs(roundTrip.z - worldPt.z) < 0.05);
});

test('Slippy Map tile bounds at zoom 15 contain Aslanapa origin cleanly', () => {
  const tile = latLonToTileXY(WORLD_ORIGIN_LAT, WORLD_ORIGIN_LON, 15);
  const bounds = tileXYToWorldBounds(tile.x, tile.y, 15);
  assert.ok(bounds.minX <= 0 && bounds.maxX >= 0, 'Center tile X bounds should contain 0');
  assert.ok(bounds.minZ <= 0 && bounds.maxZ >= 0, 'Center tile Z bounds should contain 0');
  assert.ok(bounds.width > 850 && bounds.width < 1050, 'Zoom 15 tile width near 39°N should be ~948m');
});

test('Elevation and coordinate formatting match Aslanapa 1000m highland altitude', () => {
  assert.equal(worldYToElevationM(0), WORLD_BASE_ELEVATION_M);
  assert.equal(worldYToElevationM(38.4), 1038);
  assert.equal(formatLatLon(39.216, 29.87), '39.2160° N, 29.8700° E');
});

test('Kütahya Merkez GP origin (Zafer Meydanı 39.4200° N, 29.9850° E, 970m) projects and tiles accurately', () => {
  const kLat = 39.4200;
  const kLon = 29.9850;
  const origin = latLonToWorld(kLat, kLon, kLat, kLon);
  assert.ok(Math.abs(origin.x) < 1e-6);
  assert.ok(Math.abs(origin.z) < 1e-6);

  const back = worldToLatLon(0, 0, kLat, kLon);
  assert.ok(Math.abs(back.lat - kLat) < 1e-6);
  assert.ok(Math.abs(back.lon - kLon) < 1e-6);

  const tile = latLonToTileXY(kLat, kLon, 15);
  const bounds = tileXYToWorldBounds(tile.x, tile.y, 15, kLat, kLon);
  assert.ok(bounds.minX <= 0 && bounds.maxX >= 0, 'Kütahya center tile X bounds should contain 0');
  assert.ok(bounds.minZ <= 0 && bounds.maxZ >= 0, 'Kütahya center tile Z bounds should contain 0');
  assert.equal(worldYToElevationM(46, 970), 1016);
});
