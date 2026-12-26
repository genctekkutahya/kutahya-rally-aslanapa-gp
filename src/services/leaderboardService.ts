import { GameMode, STORAGE_KEYS, TrackId } from '../game/config/constants';

export interface LeaderboardEntry {
  id: string;
  playerName: string;
  vehicleId: string;
  vehicleName: string;
  mode: Extract<GameMode, 'race' | 'timetrial'>;
  trackId?: TrackId;
  bestLapMs: number;
  totalTimeMs: number;
  createdAt: string;
}

export interface SubmitScoreInput {
  playerName: string;
  vehicleId: string;
  vehicleName: string;
  mode: Extract<GameMode, 'race' | 'timetrial'>;
  trackId?: TrackId;
  bestLapMs: number;
  totalTimeMs: number;
}

/**
 * Clean Repository Interface designed for zero-friction migration
 * from localStorage (default) to Supabase PostgreSQL (`race_scores` table).
 */
export interface LeaderboardRepository {
  getTopScores(
    mode: Extract<GameMode, 'race' | 'timetrial'>,
    limit?: number,
    trackId?: TrackId
  ): Promise<LeaderboardEntry[]>;
  submitScore(entry: SubmitScoreInput): Promise<LeaderboardEntry>;
}

const SEED_ENTRIES: LeaderboardEntry[] = [
  {
    id: 'seed-1',
    playerName: 'Mert Yılmaz (43 KTH)',
    vehicleId: 'togg-t10x',
    vehicleName: 'TOGG T10X',
    mode: 'race',
    bestLapMs: 88420,
    totalTimeMs: 268910,
    createdAt: '2026-10-12T14:20:00Z',
  },
  {
    id: 'seed-2',
    playerName: 'Emre Kaya (43 GDZ)',
    vehicleId: 'tofas-dogan-slx',
    vehicleName: 'TOFAŞ DOĞAN SLX',
    mode: 'race',
    bestLapMs: 91750,
    totalTimeMs: 279440,
    createdAt: '2026-10-18T11:05:00Z',
  },
  {
    id: 'seed-3',
    playerName: 'Selin Arslan (43 ASL)',
    vehicleId: 'togg-t10x',
    vehicleName: 'TOGG T10X',
    mode: 'race',
    bestLapMs: 93890,
    totalTimeMs: 286120,
    createdAt: '2026-11-02T16:40:00Z',
  },
  {
    id: 'seed-4',
    playerName: 'Burak Demir (43 TVN)',
    vehicleId: 'tofas-sahin',
    vehicleName: 'TOFAŞ ŞAHİN',
    mode: 'race',
    bestLapMs: 96340,
    totalTimeMs: 294800,
    createdAt: '2026-11-09T09:15:00Z',
  },
  {
    id: 'seed-5',
    playerName: 'Kaan Öztürk (43 ASL)',
    vehicleId: 'anadolu-traktor-43',
    vehicleName: 'ANADOLU TRAKTÖR 43',
    mode: 'race',
    bestLapMs: 162400,
    totalTimeMs: 492100,
    createdAt: '2026-11-15T18:30:00Z',
  },
  {
    id: 'seed-tt-1',
    playerName: 'Mert Yılmaz (43 KTH)',
    vehicleId: 'togg-t10x',
    vehicleName: 'TOGG T10X',
    mode: 'timetrial',
    bestLapMs: 85190,
    totalTimeMs: 85190,
    createdAt: '2026-10-20T15:00:00Z',
  },
  {
    id: 'seed-tt-2',
    playerName: 'Zeynep Çelik (43 ASL)',
    vehicleId: 'tofas-dogan-slx',
    vehicleName: 'TOFAŞ DOĞAN SLX',
    mode: 'timetrial',
    bestLapMs: 88940,
    totalTimeMs: 88940,
    createdAt: '2026-11-04T12:10:00Z',
  },
  {
    id: 'seed-tt-3',
    playerName: 'Hakan Şahin (43 KTH)',
    vehicleId: 'tofas-sahin',
    vehicleName: 'TOFAŞ ŞAHİN',
    mode: 'timetrial',
    bestLapMs: 92460,
    totalTimeMs: 92460,
    createdAt: '2026-11-11T17:45:00Z',
  },
  // Kütahya Merkez GP Seeded Records
  {
    id: 'seed-kth-1',
    playerName: 'Kerem Aydın (43 KTH)',
    vehicleId: 'bmw-m3-comp',
    vehicleName: 'BMW M3 COMPETITION',
    mode: 'race',
    trackId: 'kutahya',
    bestLapMs: 93210,
    totalTimeMs: 283950,
    createdAt: '2026-11-20T14:00:00Z',
  },
  {
    id: 'seed-kth-2',
    playerName: 'Elif Demir (43 DPU)',
    vehicleId: 'togg-t10x',
    vehicleName: 'TOGG T10X',
    mode: 'race',
    trackId: 'kutahya',
    bestLapMs: 96440,
    totalTimeMs: 293120,
    createdAt: '2026-11-22T16:15:00Z',
  },
  {
    id: 'seed-kth-3',
    playerName: 'Yusuf Çini (43 KTH)',
    vehicleId: 'mercedes-s580',
    vehicleName: 'MERCEDES-BENZ S 580',
    mode: 'race',
    trackId: 'kutahya',
    bestLapMs: 98820,
    totalTimeMs: 300410,
    createdAt: '2026-11-25T18:10:00Z',
  },
  {
    id: 'seed-kth-tt-1',
    playerName: 'Kerem Aydın (43 KTH)',
    vehicleId: 'bmw-m3-comp',
    vehicleName: 'BMW M3 COMPETITION',
    mode: 'timetrial',
    trackId: 'kutahya',
    bestLapMs: 90180,
    totalTimeMs: 90180,
    createdAt: '2026-11-21T15:30:00Z',
  },
  {
    id: 'seed-kth-tt-2',
    playerName: 'Deniz Koç (43 KTH)',
    vehicleId: 'tesla-model-y',
    vehicleName: 'TESLA MODEL Y',
    mode: 'timetrial',
    trackId: 'kutahya',
    bestLapMs: 93560,
    totalTimeMs: 93560,
    createdAt: '2026-11-26T11:45:00Z',
  },
];

export interface StorageAdapter {
  getItem(key: string): string | null;
  setItem(key: string, value: string): void;
}

/**
 * Default zero-config localStorage repository pre-seeded with Kütahya driver times.
 */
export class LocalLeaderboardRepository implements LeaderboardRepository {
  private readonly storage: StorageAdapter | null;
  private memoryFallback: LeaderboardEntry[] = [...SEED_ENTRIES];

  constructor(storage?: StorageAdapter) {
    if (storage) {
      this.storage = storage;
    } else if (typeof window !== 'undefined' && window.localStorage) {
      this.storage = window.localStorage;
    } else {
      this.storage = null;
    }
  }

  private loadAll(): LeaderboardEntry[] {
    if (!this.storage) return [...this.memoryFallback];
    try {
      const raw = this.storage.getItem(STORAGE_KEYS.LEADERBOARD);
      if (!raw) {
        this.storage.setItem(STORAGE_KEYS.LEADERBOARD, JSON.stringify(SEED_ENTRIES));
        return [...SEED_ENTRIES];
      }
      const parsed = JSON.parse(raw) as LeaderboardEntry[];
      if (!Array.isArray(parsed) || parsed.length === 0) {
        return [...SEED_ENTRIES];
      }
      const hasKutahya = parsed.some((e) => e.trackId === 'kutahya');
      if (!hasKutahya) {
        const merged = [...parsed, ...SEED_ENTRIES.filter((e) => e.trackId === 'kutahya')];
        this.storage.setItem(STORAGE_KEYS.LEADERBOARD, JSON.stringify(merged));
        return merged;
      }
      return parsed;
    } catch {
      return [...SEED_ENTRIES];
    }
  }

  private saveAll(entries: LeaderboardEntry[]): void {
    this.memoryFallback = entries;
    if (!this.storage) return;
    try {
      this.storage.setItem(STORAGE_KEYS.LEADERBOARD, JSON.stringify(entries));
    } catch {
      // Ignore quota errors
    }
  }

  public async getTopScores(
    mode: Extract<GameMode, 'race' | 'timetrial'>,
    limit = 10,
    trackId: TrackId = 'aslanapa'
  ): Promise<LeaderboardEntry[]> {
    const all = this.loadAll().filter(
      (e) => e.mode === mode && (e.trackId ?? 'aslanapa') === trackId
    );
    all.sort((a, b) =>
      mode === 'race' ? a.totalTimeMs - b.totalTimeMs : a.bestLapMs - b.bestLapMs
    );
    return all.slice(0, limit);
  }

  public async submitScore(input: SubmitScoreInput): Promise<LeaderboardEntry> {
    const cleanedName = input.playerName.trim().slice(0, 28) || 'Aslanapa Driver';
    const entry: LeaderboardEntry = {
      id: `local-${Date.now()}-${Math.floor(Math.random() * 10000)}`,
      playerName: cleanedName,
      vehicleId: input.vehicleId,
      vehicleName: input.vehicleName,
      mode: input.mode,
      trackId: input.trackId ?? 'aslanapa',
      bestLapMs: Math.round(input.bestLapMs),
      totalTimeMs: Math.round(input.totalTimeMs),
      createdAt: new Date().toISOString(),
    };
    const all = this.loadAll();
    all.push(entry);
    this.saveAll(all);
    return entry;
  }
}

/**
 * Drop-in Supabase Leaderboard Repository skeleton.
 *
 * SQL Schema for Supabase (`race_scores`):
 * ```sql
 * create table public.race_scores (
 *   id uuid default gen_random_uuid() primary key,
 *   player_name text not null,
 *   vehicle_id text not null,
 *   vehicle_name text not null,
 *   mode text not null check (mode in ('race', 'timetrial')),
 *   best_lap_ms integer not null,
 *   total_time_ms integer not null,
 *   created_at timestamptz default now() not null
 * );
 * alter table public.race_scores enable row level security;
 * create policy "Allow public read" on public.race_scores for select using (true);
 * create policy "Allow public insert" on public.race_scores for insert with check (true);
 * ```
 *
 * To activate:
 * 1. Set `VITE_SUPABASE_URL` and `VITE_SUPABASE_ANON_KEY` in `.env` / Vercel Env Vars.
 * 2. Run `npm install @supabase/supabase-js` or use the built-in PostgREST fetch client below.
 */
export class SupabaseLeaderboardRepository implements LeaderboardRepository {
  private readonly url: string;
  private readonly anonKey: string;
  private readonly fallback: LocalLeaderboardRepository;

  constructor(url: string, anonKey: string) {
    this.url = url.replace(/\/$/, '');
    this.anonKey = anonKey;
    this.fallback = new LocalLeaderboardRepository();
  }

  public async getTopScores(
    mode: Extract<GameMode, 'race' | 'timetrial'>,
    limit = 10,
    trackId: TrackId = 'aslanapa'
  ): Promise<LeaderboardEntry[]> {
    try {
      const orderCol = mode === 'race' ? 'total_time_ms' : 'best_lap_ms';
      const res = await fetch(
        `${this.url}/rest/v1/race_scores?mode=eq.${mode}&order=${orderCol}.asc&limit=${limit}`,
        {
          headers: {
            apikey: this.anonKey,
            Authorization: `Bearer ${this.anonKey}`,
          },
        }
      );
      if (!res.ok) throw new Error('Supabase fetch failed');
      const rows = (await res.json()) as Array<{
        id: string;
        player_name: string;
        vehicle_id: string;
        vehicle_name: string;
        mode: 'race' | 'timetrial';
        track_id?: TrackId;
        best_lap_ms: number;
        total_time_ms: number;
        created_at: string;
      }>;
      return rows
        .map((r) => ({
          id: r.id,
          playerName: r.player_name,
          vehicleId: r.vehicle_id,
          vehicleName: r.vehicle_name,
          mode: r.mode,
          trackId: r.track_id ?? 'aslanapa',
          bestLapMs: r.best_lap_ms,
          totalTimeMs: r.total_time_ms,
          createdAt: r.created_at,
        }))
        .filter((e) => e.trackId === trackId);
    } catch {
      return this.fallback.getTopScores(mode, limit, trackId);
    }
  }

  public async submitScore(input: SubmitScoreInput): Promise<LeaderboardEntry> {
    try {
      const res = await fetch(`${this.url}/rest/v1/race_scores`, {
        method: 'POST',
        headers: {
          apikey: this.anonKey,
          Authorization: `Bearer ${this.anonKey}`,
          'Content-Type': 'application/json',
          Prefer: 'return=representation',
        },
        body: JSON.stringify({
          player_name: input.playerName.trim().slice(0, 28) || 'Aslanapa Driver',
          vehicle_id: input.vehicleId,
          vehicle_name: input.vehicleName,
          mode: input.mode,
          best_lap_ms: Math.round(input.bestLapMs),
          total_time_ms: Math.round(input.totalTimeMs),
        }),
      });
      if (!res.ok) throw new Error('Supabase insert failed');
      const [row] = (await res.json()) as Array<{
        id: string;
        player_name: string;
        vehicle_id: string;
        vehicle_name: string;
        mode: 'race' | 'timetrial';
        best_lap_ms: number;
        total_time_ms: number;
        created_at: string;
      }>;
      return {
        id: row.id,
        playerName: row.player_name,
        vehicleId: row.vehicle_id,
        vehicleName: row.vehicle_name,
        mode: row.mode,
        bestLapMs: row.best_lap_ms,
        totalTimeMs: row.total_time_ms,
        createdAt: row.created_at,
      };
    } catch {
      return this.fallback.submitScore(input);
    }
  }
}

export function formatLapTimeMs(ms: number | null): string {
  if (ms === null || !Number.isFinite(ms) || ms < 0) return '--:--.--';
  const totalSec = Math.floor(ms / 1000);
  const mins = Math.floor(totalSec / 60);
  const secs = totalSec % 60;
  const hundredths = Math.floor((ms % 1000) / 10);
  return `${String(mins).padStart(2, '0')}:${String(secs).padStart(2, '0')}.${String(hundredths).padStart(2, '0')}`;
}

function createLeaderboardService(): LeaderboardRepository {
  const env = typeof import.meta !== 'undefined' ? import.meta.env : undefined;
  const supaUrl = env?.VITE_SUPABASE_URL;
  const supaKey = env?.VITE_SUPABASE_ANON_KEY;
  if (supaUrl && supaKey) {
    return new SupabaseLeaderboardRepository(supaUrl, supaKey);
  }
  return new LocalLeaderboardRepository();
}

export const leaderboardService: LeaderboardRepository = createLeaderboardService();
