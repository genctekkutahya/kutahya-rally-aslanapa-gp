import test from 'node:test';
import assert from 'node:assert/strict';
import {
  formatLapTimeMs,
  LocalLeaderboardRepository,
  StorageAdapter,
} from './leaderboardService';

class MemoryStorage implements StorageAdapter {
  private map = new Map<string, string>();
  getItem(key: string): string | null {
    return this.map.get(key) ?? null;
  }
  setItem(key: string, value: string): void {
    this.map.set(key, value);
  }
}

test('LocalLeaderboardRepository returns seeded Kütahya records sorted fastest first', async () => {
  const repo = new LocalLeaderboardRepository(new MemoryStorage());
  const raceScores = await repo.getTopScores('race', 5);
  assert.equal(raceScores.length, 5);
  assert.ok(raceScores[0].totalTimeMs <= raceScores[1].totalTimeMs);

  const ttScores = await repo.getTopScores('timetrial', 5);
  assert.ok(ttScores.length >= 3);
  assert.ok(ttScores[0].bestLapMs <= ttScores[1].bestLapMs);
});

test('Submitting a faster Time Trial lap moves driver to rank 1', async () => {
  const repo = new LocalLeaderboardRepository(new MemoryStorage());
  await repo.submitScore({
    playerName: 'Aslanapa Champion',
    vehicleId: 'ege-apex-v8',
    vehicleName: 'Ege Apex V8',
    mode: 'timetrial',
    bestLapMs: 79450,
    totalTimeMs: 79450,
  });

  const updated = await repo.getTopScores('timetrial', 5);
  assert.equal(updated[0].playerName, 'Aslanapa Champion');
  assert.equal(updated[0].bestLapMs, 79450);
});

test('formatLapTimeMs formats millisecond race times accurately', () => {
  assert.equal(formatLapTimeMs(null), '--:--.--');
  assert.equal(formatLapTimeMs(88420), '01:28.42');
  assert.equal(formatLapTimeMs(268910), '04:28.91');
});

test('LocalLeaderboardRepository separates Kütahya Merkez GP and Aslanapa GP track records', async () => {
  const repo = new LocalLeaderboardRepository(new MemoryStorage());
  const kutahyaRace = await repo.getTopScores('race', 5, 'kutahya');
  assert.ok(kutahyaRace.length >= 3, 'Expected seeded Kütahya Merkez GP race scores');
  assert.ok(kutahyaRace.every((e) => e.trackId === 'kutahya'));

  await repo.submitScore({
    playerName: 'Hisar Pilot 43',
    vehicleId: 'bmw-m3-comp',
    vehicleName: 'BMW M3 COMPETITION',
    mode: 'timetrial',
    trackId: 'kutahya',
    bestLapMs: 84200,
    totalTimeMs: 84200,
  });

  const kutahyaTT = await repo.getTopScores('timetrial', 5, 'kutahya');
  assert.equal(kutahyaTT[0].playerName, 'Hisar Pilot 43');
  const aslanapaTT = await repo.getTopScores('timetrial', 5, 'aslanapa');
  assert.notEqual(aslanapaTT[0].playerName, 'Hisar Pilot 43');
});
