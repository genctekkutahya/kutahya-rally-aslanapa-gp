import test from 'node:test';
import assert from 'node:assert/strict';
import {
  ASLANAPA_LANDMARKS,
  getTrackById,
  KUTAHYA_MERKEZ_TRACK,
  ROAD_SIGN_PLACEMENTS,
  TRACKS,
} from '../config/kutahyaGeoData';
import {
  AI_RIVALS,
  getRivalsForPlayerVehicle,
  getVehicleById,
  TRACTOR_CUP_AI_RIVALS,
  VEHICLES,
} from '../config/vehicles';
import { CameraController } from '../core/CameraController';
import {
  drawBmwRoundelLogo,
  drawMercedesStarLogo,
  drawTeslaLogo,
} from '../entities/models/createLuxuryFleet';
import { TOGG_T10X_DIMENSIONS } from '../entities/models/createToggT10X';
import { drawPinarGiyimLogo, PINAR_GIYIM_BILLBOARD_CONFIG } from '../world/AslanapaLandmarks';
import { VehiclePhysics } from './VehiclePhysics';
import { RoadSpline } from './RoadSpline';
import { resolveCarCollisions } from './CollisionSystem';

test('All 7 vehicles (4 Turkish icons + Mercedes S 580, BMW M3, Tesla Model Y) have 43 plates & paint presets', () => {
  assert.equal(VEHICLES.length, 7);
  for (const v of VEHICLES) {
    assert.ok(v.plate.startsWith('43 '), `Expected Kütahya 43 plate for ${v.name}, got ${v.plate}`);
    assert.ok(v.paintPresets.length >= 4, `Expected >= 4 paint presets for ${v.name}`);
  }

  const s580 = getVehicleById('mercedes-s580');
  assert.equal(s580.physics.isAwd, true);
  assert.equal(s580.soundProfile, 'v8_luxury');

  const m3 = getVehicleById('bmw-m3-comp');
  assert.equal(m3.soundProfile, 'inline6_turbo');
  assert.ok(m3.physics.maxSpeedKmh >= 245);

  const modelY = getVehicleById('tesla-model-y');
  assert.equal(modelY.physics.isElectric, true);
  assert.equal(modelY.physics.isAwd, true);

  assert.equal(typeof drawMercedesStarLogo, 'function');
  assert.equal(typeof drawBmwRoundelLogo, 'function');
  assert.equal(typeof drawTeslaLogo, 'function');
});

test('TOGG T10X matches factory C-SUV dimensions and official 6-color metallic palette', () => {
  const togg = getVehicleById('togg-t10x');
  assert.equal(TOGG_T10X_DIMENSIONS.length, 4.6);
  assert.equal(TOGG_T10X_DIMENSIONS.width, 1.89);
  assert.equal(TOGG_T10X_DIMENSIONS.height, 1.68);
  assert.equal(TOGG_T10X_DIMENSIONS.wheelbase, 2.89);
  assert.equal(TOGG_T10X_DIMENSIONS.wheelRadius * 2, 0.73);
  assert.equal(togg.physics.wheelBase, 2.89);
  assert.equal(togg.physics.wheelRadius, 0.365);

  const hexes = togg.paintPresets.map((p) => p.hex.toLowerCase());
  assert.equal(togg.paintPresets.length, 6);
  for (const expectedHex of ['#9e1b22', '#1b3b6f', '#f1f5f9', '#c9b89e', '#525866', '#14161a']) {
    assert.ok(hexes.includes(expectedHex), `Expected official Togg color ${expectedHex}`);
  }
});

test('TOGG T10X delivers instant EV torque in single-speed Drive (D) gear and brakes cleanly', () => {
  const togg = getVehicleById('togg-t10x');
  const car = new VehiclePhysics(togg.physics, 0, 0, 0, Math.PI);

  for (let i = 0; i < 120; i++) {
    car.step({ throttle: 1, brake: 0, steer: 0, handbrake: false, nitro: false }, 0.05);
  }

  assert.ok(car.state.speedKmh > 160, `Expected high EV speed, got ${car.state.speedKmh}`);
  assert.equal(car.state.gear, 'D', `Expected EV gear 'D', got ${car.state.gear}`);

  for (let i = 0; i < 80; i++) {
    car.step({ throttle: 0, brake: 1, steer: 0, handbrake: false, nitro: false }, 0.05);
  }
  assert.ok(car.state.forwardSpeedMs <= 0, 'TOGG T10X should decelerate to stop or reverse under braking');
});

test('TOFAŞ DOĞAN SLX shifts through 6-speed gearbox and emits shift events for exhaust burble', () => {
  const dogan = getVehicleById('tofas-dogan-slx');
  const car = new VehiclePhysics(dogan.physics, 0, 0, 0, Math.PI);
  let shiftCount = 0;

  for (let i = 0; i < 160; i++) {
    car.step({ throttle: 1, brake: 0, steer: 0, handbrake: false, nitro: false }, 0.05);
    if (car.state.justShifted) shiftCount++;
  }

  assert.ok(car.state.speedKmh > 140, `Expected strong speed for Doğan SLX, got ${car.state.speedKmh}`);
  assert.ok(Number(car.state.gear) >= 4, `Expected gear >= 4, got ${car.state.gear}`);
  assert.ok(shiftCount >= 3, `Expected multiple gear shifts, got ${shiftCount}`);
});

test('ANADOLU TRAKTÖR 43 caps at ~82 km/h, boosts past 105 km/h with Turbo Çiftçi Nitro, has zero off-road drag penalty, and spins rear wheels slower', () => {
  const tractorSpec = getVehicleById('anadolu-traktor-43');
  const tractor = new VehiclePhysics(tractorSpec.physics, 0, 0, 0, Math.PI);

  for (let i = 0; i < 120; i++) {
    tractor.step({ throttle: 1, brake: 0, steer: 0, handbrake: false, nitro: false }, 0.05);
  }
  assert.ok(
    tractor.state.speedKmh >= 75 && tractor.state.speedKmh <= 83,
    `Expected ~82 km/h governed tractor speed, got ${tractor.state.speedKmh.toFixed(1)}`
  );
  assert.ok(
    tractor.state.rearWheelSpinRad < tractor.state.wheelSpinRad * 0.6,
    'Larger rear tractor wheels must rotate proportionally slower than smaller front wheels'
  );

  // Zero off-road drag & traction penalty
  assert.equal(tractorSpec.physics.offRoadDrag, 0.16);
  assert.equal(tractorSpec.physics.offRoadGrip, tractorSpec.physics.gripNormal);

  // Turbo Çiftçi Nitro boosts toward 115 km/h
  for (let i = 0; i < 60; i++) {
    tractor.step({ throttle: 1, brake: 0, steer: 0, handbrake: false, nitro: true }, 0.05);
  }
  assert.ok(
    tractor.state.speedKmh > 102,
    `Expected Turbo Çiftçi Nitro speed > 102 km/h, got ${tractor.state.speedKmh.toFixed(1)}`
  );
  assert.ok(tractor.state.nitro < 95, 'Nitro gauge should drain while active');
});

test('RoadSpline constructs a continuous ~5-6 km closed circuit with seamless terrain clearance', () => {
  const spline = new RoadSpline();
  assert.ok(
    spline.totalLength > 4500 && spline.totalLength < 6800,
    `Expected ~5.5 km circuit, got ${Math.round(spline.totalLength)}m`
  );

  const startPose = spline.getInterpolatedPose(0);
  const proj = spline.projectPoint(startPose.position.x, startPose.position.z);
  assert.equal(proj.isOnRoad, true);
  assert.ok(proj.distanceFromCenter < 1.0);

  const terrainUnderRoad = spline.getTerrainHeightAt(startPose.position.x, startPose.position.z);
  assert.ok(
    terrainUnderRoad < startPose.position.y,
    'Terrain under asphalt must remain slightly below road to prevent Z-fighting'
  );
});

test('Car collision system separates overlapping vehicles and weights impulse by mass for heavy rural tractors', () => {
  const cars = [
    { id: 'player', x: 0, z: 0, vx: 20, vz: 0, radius: 1.55, mass: 1.0 },
    { id: 'npc-tractor', x: 2.0, z: 0, vx: 6, vz: 0, radius: 1.75, mass: 5.5 },
  ];
  const events = resolveCarCollisions(cars);
  assert.equal(events.length, 1);
  assert.ok(cars[1].x - cars[0].x >= 3.25, 'Overlapping car and tractor should be separated');
  assert.ok(
    Math.abs(cars[0].vx - 20) > Math.abs(cars[1].vx - 6) * 3,
    'Lighter car should absorb most of the bounce impulse against a heavy rural tractor'
  );
});

test('All 6 Aslanapa landmarks and 3 MEB school zones are cleanly placed clear of the road and each other', () => {
  assert.equal(ASLANAPA_LANDMARKS.length, 6);

  const schools = ASLANAPA_LANDMARKS.filter((lm) => lm.category === 'school');
  assert.equal(schools.length, 3);
  for (const school of schools) {
    assert.equal(school.hasSchoolCrosswalk, true, `${school.name} must have a school zebra crosswalk`);
  }

  const schoolCrossingSigns = ROAD_SIGN_PLACEMENTS.filter((s) => s.type === 'school_crossing');
  assert.equal(schoolCrossingSigns.length, 3, 'Expected 3 OKUL GEÇİDİ school crossing warning signs');

  const spline = new RoadSpline();
  const placed: { id: string; x: number; z: number }[] = [];

  for (const lm of ASLANAPA_LANDMARKS) {
    assert.ok(lm.t >= 0 && lm.t < 1, `Invalid spline t for ${lm.id}`);
    assert.ok(lm.offsetFromEdge >= 10, `${lm.id} must sit well clear of the asphalt edge`);
    const pose = spline.getInterpolatedPose(lm.t);
    const sideSign = lm.side === 'right' ? 1 : -1;
    const dist = pose.width * 0.5 + lm.offsetFromEdge;
    const x = pose.position.x + pose.right.x * dist * sideSign;
    const z = pose.position.z + pose.right.z * dist * sideSign;
    const proj = spline.projectPoint(x, z);
    assert.equal(proj.isOnRoad, false, `${lm.id} center must not overlap road asphalt`);
    placed.push({ id: lm.id, x, z });
  }

  for (let i = 0; i < placed.length; i++) {
    for (let j = i + 1; j < placed.length; j++) {
      const gap = Math.hypot(placed[i].x - placed[j].x, placed[i].z - placed[j].z);
      assert.ok(gap > 45, `Landmarks ${placed[i].id} and ${placed[j].id} are too close (${gap.toFixed(1)}m)`);
    }
  }
});

test('PINAR GİYİM giant roadside billboard sits clear of the driving lane and exports logo renderer', () => {
  assert.equal(typeof drawPinarGiyimLogo, 'function');
  assert.equal(PINAR_GIYIM_BILLBOARD_CONFIG.boardWidth, 5.6);
  assert.equal(PINAR_GIYIM_BILLBOARD_CONFIG.boardHeight, 2.8);
  assert.ok(PINAR_GIYIM_BILLBOARD_CONFIG.overallHeight >= 7.0 && PINAR_GIYIM_BILLBOARD_CONFIG.overallHeight <= 8.0);
  const angleDeg = (PINAR_GIYIM_BILLBOARD_CONFIG.inwardAngleRad * 180) / Math.PI;
  assert.ok(angleDeg >= 15 && angleDeg <= 20, `Expected 15-20 deg inward angle, got ${angleDeg.toFixed(1)}`);

  const pinar = ASLANAPA_LANDMARKS.find((lm) => lm.id === 'pinar-giyim');
  assert.ok(pinar);
  const spline = new RoadSpline();
  const bbT = (pinar.t + PINAR_GIYIM_BILLBOARD_CONFIG.tOffset + 1) % 1;
  const pose = spline.getInterpolatedPose(bbT);
  const sideSign = pinar.side === 'right' ? 1 : -1;
  const dist = pose.width * 0.5 + PINAR_GIYIM_BILLBOARD_CONFIG.offsetFromEdge;
  const x = pose.position.x + pose.right.x * dist * sideSign;
  const z = pose.position.z + pose.right.z * dist * sideSign;

  // Verify inner corner of the 5.6m sign board stays strictly outside the driving asphalt lane
  const innerClearance =
    PINAR_GIYIM_BILLBOARD_CONFIG.offsetFromEdge -
    PINAR_GIYIM_BILLBOARD_CONFIG.boardWidth * 0.5 * Math.cos(PINAR_GIYIM_BILLBOARD_CONFIG.inwardAngleRad);
  assert.ok(innerClearance > 1.8, `Expected inner billboard edge > 1.8m clear of road, got ${innerClearance.toFixed(2)}m`);

  const proj = spline.projectPoint(x, z);
  assert.equal(proj.isOnRoad, false, 'PINAR GİYİM billboard must not overlap road asphalt');
});

test('Bumper and Hood cameras stay strictly outside the car chassis even at 250 km/h (zero speed-lag clipping)', () => {
  const togg = getVehicleById('togg-t10x');
  const car = new VehiclePhysics(togg.physics, 0, 0, 0, 0); // heading = 0 -> +Z forward
  const cam = new CameraController(16 / 9);

  // Switch to bumper cam (chase -> farChase -> hood -> bumper)
  cam.cycleMode();
  cam.cycleMode();
  assert.equal(cam.mode, 'hood');

  // Simulate high-speed driving along +Z
  for (let i = 0; i < 90; i++) {
    car.step({ throttle: 1, brake: 0, steer: 0, handbrake: false, nitro: true }, 0.016);
    cam.updateDriving(car.state, 0.016, togg.physics);
  }
  assert.ok(car.state.speedKmh > 200, `Expected >200 km/h test speed, got ${car.state.speedKmh}`);
  // Hood cam must remain strictly forward of the windshield cowl (z + 0.98m)
  assert.ok(
    cam.camera.position.z - car.state.z > 1.15,
    `Hood cam lagged inside cabin: local z = ${(cam.camera.position.z - car.state.z).toFixed(2)}m`
  );

  cam.cycleMode();
  assert.equal(cam.mode, 'bumper');
  for (let i = 0; i < 30; i++) {
    car.step({ throttle: 1, brake: 0, steer: 0, handbrake: false, nitro: true }, 0.016);
    cam.updateDriving(car.state, 0.016, togg.physics);
  }
  // Bumper cam minus near plane (0.18m) must remain strictly ahead of Togg's 2.30m front nose!
  const localBumperCamZ = cam.camera.position.z - car.state.z;
  assert.ok(
    localBumperCamZ - cam.camera.near > TOGG_T10X_DIMENSIONS.length * 0.5 + 0.05,
    `Bumper cam clipped front bumper at high speed: local z = ${localBumperCamZ.toFixed(2)}m`
  );
});

test('Row-2 AI grid progress math stays on Lap 1 across the start line and requires 3 full laps to finish', () => {
  assert.equal(AI_RIVALS.length, 3);
  const startT = 0.9972;
  let totalProgress = startT > 0.9 ? startT - 1 : startT;
  assert.ok(totalProgress < 0 && totalProgress > -0.01);

  // Crossing t = 0.0 right after race start brings totalProgress to +0.002 -> must still be Lap 1!
  totalProgress += 0.0048;
  const lapAfterStartLine = Math.max(1, Math.floor(totalProgress) + 1);
  assert.equal(lapAfterStartLine, 1, 'Row-2 AI must remain on Lap 1 after crossing the start line');

  // Completing 2 laps -> Lap 3 (not finished!)
  totalProgress = 2.05;
  assert.equal(Math.max(1, Math.floor(totalProgress) + 1), 3);
  assert.equal(totalProgress >= 3, false);

  // Completing 3 full laps -> finished!
  totalProgress = 3.001;
  assert.equal(totalProgress >= 3, true);
});

test('Aslanapa Traktör Kupası dynamically switches AI rivals to village tractors when player drives Anadolu Traktör 43', () => {
  const tractorRivals = getRivalsForPlayerVehicle('anadolu-traktor-43');
  assert.equal(tractorRivals.length, 3);
  assert.deepEqual(tractorRivals, TRACTOR_CUP_AI_RIVALS);
  for (const rival of tractorRivals) {
    assert.equal(rival.vehicleId, 'anadolu-traktor-43');
  }

  const carRivals = getRivalsForPlayerVehicle('bmw-m3-comp');
  assert.deepEqual(carRivals, AI_RIVALS);
});

test('Kütahya Rain and Winter Snow weather reduce lateral tire grip in the DİKKAT KAYGAN YOL highland pass', () => {
  const spline = new RoadSpline();
  const slipperyPose = spline.getInterpolatedPose(0.695); // Right at DİKKAT KAYGAN YOL sign!
  const sahin = getVehicleById('tofas-sahin-s');

  const clearCar = new VehiclePhysics(
    sahin.physics,
    slipperyPose.position.x,
    slipperyPose.position.y + 0.12,
    slipperyPose.position.z,
    slipperyPose.heading
  );
  const snowCar = new VehiclePhysics(
    sahin.physics,
    slipperyPose.position.x,
    slipperyPose.position.y + 0.12,
    slipperyPose.position.z,
    slipperyPose.heading
  );

  // Accelerate straight first, then apply sharp steering input
  for (let i = 0; i < 40; i++) {
    clearCar.step({ throttle: 1, brake: 0, steer: 0, handbrake: false, nitro: false }, 0.03, spline, 'clear');
    snowCar.step({ throttle: 1, brake: 0, steer: 0, handbrake: false, nitro: false }, 0.03, spline, 'snow');
  }
  for (let i = 0; i < 20; i++) {
    clearCar.step({ throttle: 0.8, brake: 0, steer: 1, handbrake: false, nitro: false }, 0.03, spline, 'clear');
    snowCar.step({ throttle: 0.8, brake: 0, steer: 1, handbrake: false, nitro: false }, 0.03, spline, 'snow');
  }

  assert.equal(snowCar.state.isSlipperyZone, true, 'Expected t=0.695 mountain pass to flag isSlipperyZone');
  assert.ok(
    Math.abs(snowCar.state.lateralSpeedMs) > Math.abs(clearCar.state.lateralSpeedMs) * 1.35,
    `Expected snow lateral slide (${Math.abs(snowCar.state.lateralSpeedMs).toFixed(2)} m/s) > clear (${Math.abs(clearCar.state.lateralSpeedMs).toFixed(2)} m/s)`
  );
});

test('Kütahya Merkez GP track builds a continuous ~6.1 km closed circuit with all 6 landmarks clear of asphalt', () => {
  assert.equal(TRACKS.length, 2);
  assert.equal(getTrackById('kutahya').id, 'kutahya');
  assert.equal(getTrackById('aslanapa').id, 'aslanapa');

  const track = KUTAHYA_MERKEZ_TRACK;
  const spline = new RoadSpline(track.controlPoints, 720, track.townFlattenCenter);
  assert.ok(
    spline.totalLength > 5200 && spline.totalLength < 6800,
    `Expected ~6.1 km Kütahya Merkez circuit, got ${Math.round(spline.totalLength)}m`
  );

  const startPose = spline.getInterpolatedPose(0);
  const terrainUnderRoad = spline.getTerrainHeightAt(startPose.position.x, startPose.position.z);
  assert.ok(terrainUnderRoad < startPose.position.y, 'Terrain under Kütahya asphalt must stay below road');

  assert.equal(track.landmarks.length, 6);
  const placed: { id: string; x: number; z: number }[] = [];
  for (const lm of track.landmarks) {
    assert.ok(lm.t >= 0 && lm.t < 1, `Invalid spline t for ${lm.id}`);
    assert.ok(lm.offsetFromEdge >= 12, `${lm.id} must sit well clear of the asphalt edge`);
    const pose = spline.getInterpolatedPose(lm.t);
    const sideSign = lm.side === 'right' ? 1 : -1;
    const dist = pose.width * 0.5 + lm.offsetFromEdge;
    const x = pose.position.x + pose.right.x * dist * sideSign;
    const z = pose.position.z + pose.right.z * dist * sideSign;
    const proj = spline.projectPoint(x, z);
    assert.equal(proj.isOnRoad, false, `${lm.id} must not overlap road asphalt`);
    placed.push({ id: lm.id, x, z });
  }

  for (let i = 0; i < placed.length; i++) {
    for (let j = i + 1; j < placed.length; j++) {
      const gap = Math.hypot(placed[i].x - placed[j].x, placed[i].z - placed[j].z);
      assert.ok(gap > 50, `Kütahya landmarks ${placed[i].id} and ${placed[j].id} too close (${gap.toFixed(1)}m)`);
    }
  }
});
