import { useEffect, useId, useRef, useState } from 'react';
import { Car, Check, Flag, Globe, Home, Play, RotateCcw, Trophy } from 'lucide-react';
import { GameMode, RaceFinishResult, STORAGE_KEYS, TrackId } from '../game/config/constants';
import { getTrackById } from '../game/config/kutahyaGeoData';
import { formatLapTimeMs, leaderboardService } from '../services/leaderboardService';

interface PauseModalProps {
  mode?: GameMode;
  trackId?: TrackId;
  canFinishTimeTrial?: boolean;
  onResume: () => void;
  onFinishTimeTrial?: () => void;
  onRestart: () => void;
  onOpenGarage: () => void;
  onOpenSettings: () => void;
  onMainMenu: () => void;
}

export function PauseModal({
  mode,
  trackId = 'aslanapa',
  canFinishTimeTrial,
  onResume,
  onFinishTimeTrial,
  onRestart,
  onOpenGarage,
  onOpenSettings,
  onMainMenu,
}: PauseModalProps) {
  const dialogRef = useRef<HTMLDialogElement | null>(null);
  const openedAtRef = useRef<number>(0);
  const titleId = useId();

  useEffect(() => {
    const dialog = dialogRef.current;
    if (dialog && !dialog.open) {
      openedAtRef.current = performance.now();
      dialog.showModal();
    }
  }, []);

  return (
    <dialog
      ref={dialogRef}
      aria-labelledby={titleId}
      onCancel={(e) => {
        if (performance.now() - openedAtRef.current < 120) {
          e.preventDefault();
        }
      }}
      onClose={onResume}
      className="m-auto w-[calc(100%-2rem)] max-w-sm rounded-xl bg-[#0e131c] border border-white/15 text-slate-100 shadow-2xl p-6 backdrop:bg-black/72 open:flex flex-col gap-4"
    >
      <div className="text-center pb-2 border-b border-white/10">
        <h1 id={titleId} className="font-display font-bold text-2xl tracking-wider text-white">
          PAUSED
        </h1>
        <p className="text-xs text-slate-400 mt-0.5">{getTrackById(trackId).pauseSubtitle}</p>
      </div>

      <div className="flex flex-col gap-2.5">
        <button
          type="button"
          autoFocus
          onClick={onResume}
          className="w-full py-3 px-4 rounded-lg bg-amber-500 hover:bg-amber-400 text-slate-950 font-display font-bold text-sm tracking-wider flex items-center justify-center gap-2 transition-colors cursor-pointer"
        >
          <Play className="w-4 h-4" />
          RESUME
        </button>

        {mode === 'timetrial' && canFinishTimeTrial && onFinishTimeTrial && (
          <button
            type="button"
            onClick={onFinishTimeTrial}
            className="w-full py-2.5 px-4 rounded-lg bg-emerald-500 hover:bg-emerald-400 text-slate-950 font-display font-bold text-sm tracking-wider flex items-center justify-center gap-2 transition-colors cursor-pointer"
          >
            <Flag className="w-4 h-4" />
            FINISH & SAVE BEST LAP
          </button>
        )}

        <button
          type="button"
          onClick={onRestart}
          className="w-full py-2.5 px-4 rounded-lg bg-slate-800 hover:bg-slate-700 text-white font-display font-semibold text-sm flex items-center justify-center gap-2 transition-colors cursor-pointer"
        >
          <RotateCcw className="w-4 h-4 text-sky-400" />
          RESTART SESSION
        </button>

        <div className="grid grid-cols-2 gap-2.5">
          <button
            type="button"
            onClick={onOpenGarage}
            className="py-2.5 px-3 rounded-lg bg-slate-800/80 hover:bg-slate-700 text-slate-100 text-xs font-semibold flex items-center justify-center gap-1.5 transition-colors cursor-pointer"
          >
            <Car className="w-4 h-4 text-amber-400" />
            GARAGE
          </button>
          <button
            type="button"
            onClick={onOpenSettings}
            className="py-2.5 px-3 rounded-lg bg-slate-800/80 hover:bg-slate-700 text-slate-100 text-xs font-semibold flex items-center justify-center gap-1.5 transition-colors cursor-pointer"
          >
            <Globe className="w-4 h-4 text-sky-400" />
            MAP SETTINGS
          </button>
        </div>

        <button
          type="button"
          onClick={onMainMenu}
          className="w-full py-2.5 px-4 rounded-lg bg-slate-900 hover:bg-slate-800 border border-white/10 text-slate-300 text-xs font-semibold flex items-center justify-center gap-2 transition-colors cursor-pointer mt-1"
        >
          <Home className="w-4 h-4" />
          RETURN TO TITLE
        </button>
      </div>
    </dialog>
  );
}

interface FinishModalProps {
  result: RaceFinishResult;
  alreadySubmitted?: boolean;
  onMarkSubmitted?: () => void;
  onPlayAgain: () => void;
  onMainMenu: () => void;
  onOpenLeaderboard: () => void;
}

export function FinishModal({
  result,
  alreadySubmitted = false,
  onMarkSubmitted,
  onPlayAgain,
  onMainMenu,
  onOpenLeaderboard,
}: FinishModalProps) {
  const initialName =
    typeof window !== 'undefined'
      ? window.localStorage.getItem(STORAGE_KEYS.PLAYER_NAME) || ''
      : '';
  const [driverName, setDriverName] = useState(initialName);
  const [submitted, setSubmitted] = useState(alreadySubmitted);
  const [errorMsg, setErrorMsg] = useState('');
  const dialogRef = useRef<HTMLDialogElement | null>(null);
  const titleId = useId();
  const isTimeTrial = result.mode === 'timetrial';
  const track = getTrackById(result.trackId ?? 'aslanapa');

  useEffect(() => {
    const dialog = dialogRef.current;
    if (dialog && !dialog.open) {
      dialog.showModal();
    }
  }, []);

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    const trimmed = driverName.trim();
    if (!trimmed) {
      setErrorMsg('Please enter a driver name to record your time.');
      return;
    }
    setErrorMsg('');
    try {
      window.localStorage.setItem(STORAGE_KEYS.PLAYER_NAME, trimmed);
    } catch {
      // ignore storage errors
    }
    if (result.mode === 'race' || result.mode === 'timetrial') {
      await leaderboardService.submitScore({
        playerName: trimmed,
        vehicleId: result.vehicleId,
        vehicleName: result.vehicleName,
        mode: result.mode,
        trackId: result.trackId ?? 'aslanapa',
        bestLapMs: result.bestLapMs,
        totalTimeMs: result.totalTimeMs,
      });
    }
    setSubmitted(true);
    onMarkSubmitted?.();
  };

  return (
    <dialog
      ref={dialogRef}
      aria-labelledby={titleId}
      onCancel={(e) => e.preventDefault()}
      {...({ closedby: 'none' } as Record<string, string>)}
      className="m-auto w-[calc(100%-2rem)] max-w-xl max-h-[90vh] p-0 rounded-xl bg-[#0e131c] border border-white/15 text-slate-100 shadow-2xl overflow-hidden backdrop:bg-black/76 open:flex flex-col"
    >
        <div className="px-6 py-5 border-b border-white/10 flex items-center justify-between">
          <div>
            <div className="text-xs font-semibold tracking-widest text-amber-400">
              {isTimeTrial
                ? `HOT LAP SESSION · ${track.name}`
                : result.isTractorCup
                  ? `${track.id === 'kutahya' ? 'KÜTAHYA' : 'ASLANAPA'} TRAKTÖR KUPASI · KÖY DERBİSİ`
                  : `CHECKERED FLAG · ${track.name}`}
            </div>
            <h1 id={titleId} className="font-display font-bold text-3xl text-white mt-0.5">
              {isTimeTrial
                ? 'TIME TRIAL COMPLETE'
                : result.position === 1
                  ? result.isTractorCup
                    ? 'TRAKTÖR KUPASI ŞAMPİYONU!'
                    : '1ST PLACE VICTORY'
                  : `FINISHED P${result.position} / ${result.totalRacers}`}
            </h1>
          </div>
          <Flag className="w-8 h-8 text-amber-400" />
        </div>

        <div className="p-6 overflow-y-auto modal-scroll flex flex-col gap-5">
          {/* Summary Metric Strip */}
          <div className="grid grid-cols-3 gap-3">
            <div className="p-3.5 rounded-lg bg-slate-900/90 border border-white/10">
              <div className="text-[11px] text-slate-400">{isTimeTrial ? 'LAPS COMPLETED' : 'TOTAL TIME'}</div>
              <div className="font-mono-telemetry font-bold text-lg text-white mt-0.5">
                {isTimeTrial ? result.lapTimesMs.length : formatLapTimeMs(result.totalTimeMs)}
              </div>
            </div>
            <div className="p-3.5 rounded-lg bg-slate-900/90 border border-white/10">
              <div className="text-[11px] text-slate-400">BEST LAP</div>
              <div className="font-mono-telemetry font-bold text-lg text-amber-400 mt-0.5">
                {formatLapTimeMs(result.bestLapMs)}
              </div>
            </div>
            <div className="p-3.5 rounded-lg bg-slate-900/90 border border-white/10">
              <div className="text-[11px] text-slate-400">VEHICLE</div>
              <div className="font-display font-semibold text-sm text-white mt-1 truncate">
                {result.vehicleName}
              </div>
            </div>
          </div>

          {/* Standings (Circuit Race) or Lap Breakdown (Time Trial) */}
          {isTimeTrial ? (
            <table className="w-full text-left border-collapse text-sm">
              <thead>
                <tr className="border-b border-white/10 text-[11px] text-slate-400">
                  <th className="py-2 pr-2">LAP</th>
                  <th className="py-2 text-right">LAP TIME</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-white/6">
                {result.lapTimesMs.map((lapMs, idx) => {
                  const isBest = lapMs === result.bestLapMs;
                  return (
                    <tr key={`tt-lap-${idx + 1}`} className={isBest ? 'bg-amber-500/12' : ''}>
                      <td className="py-2.5 pr-2 font-mono-telemetry font-bold text-white">
                        LAP {idx + 1}{' '}
                        {isBest && (
                          <span className="ml-1.5 text-[10px] font-semibold text-amber-400">★ BEST</span>
                        )}
                      </td>
                      <td className="py-2.5 text-right font-mono-telemetry text-slate-100">
                        {formatLapTimeMs(lapMs)}
                      </td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          ) : (
            <table className="w-full text-left border-collapse text-sm">
              <thead>
                <tr className="border-b border-white/10 text-[11px] text-slate-400">
                  <th className="py-2 pr-2">POS</th>
                  <th className="py-2 pr-2">DRIVER</th>
                  <th className="py-2 pr-2">PLATE</th>
                  <th className="py-2 text-right">TIME</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-white/6">
                {result.standings.map((row) => (
                  <tr key={`${row.plate}-${row.position}`} className={row.isPlayer ? 'bg-amber-500/12' : ''}>
                    <td className="py-2.5 pr-2 font-mono-telemetry font-bold text-amber-400">
                      P{row.position}
                    </td>
                    <td className="py-2.5 pr-2 font-semibold text-white">{row.name}</td>
                    <td className="py-2.5 pr-2 font-mono-telemetry text-xs text-slate-300">
                      TR {row.plate}
                    </td>
                    <td className="py-2.5 text-right font-mono-telemetry text-slate-100">
                      {formatLapTimeMs(row.totalTimeMs)}
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          )}

          {/* Save Time to Leaderboard */}
          {!submitted ? (
            <form onSubmit={handleSubmit} className="flex flex-col gap-2 pt-2 border-t border-white/10">
              <label htmlFor="driver-name-input" className="text-xs font-semibold text-slate-300">
                Record your time on the {track.name} Leaderboard
              </label>
              <div className="flex gap-2">
                <input
                  id="driver-name-input"
                  type="text"
                  maxLength={28}
                  value={driverName}
                  onChange={(e) => setDriverName(e.target.value)}
                  placeholder="Enter driver name (e.g. Ahmet 43)"
                  className="flex-1 px-3.5 py-2 rounded-lg bg-slate-950 border border-white/15 text-sm text-white placeholder:text-slate-500 focus:outline-none focus:border-amber-400"
                />
                <button
                  type="submit"
                  className="px-4 py-2 rounded-lg bg-sky-500 hover:bg-sky-400 text-slate-950 font-display font-bold text-xs tracking-wider cursor-pointer whitespace-nowrap"
                >
                  SAVE SCORE
                </button>
              </div>
              {errorMsg && <span className="text-xs text-rose-400">{errorMsg}</span>}
            </form>
          ) : (
            <div className="flex items-center justify-between px-4 py-3 rounded-lg bg-emerald-500/15 border border-emerald-400/30 text-sm text-emerald-300">
              <span className="flex items-center gap-2 font-medium">
                <Check className="w-4 h-4" />
                Time saved to Leaderboard!
              </span>
              <button
                type="button"
                onClick={onOpenLeaderboard}
                className="text-xs font-bold underline text-white cursor-pointer flex items-center gap-1"
              >
                <Trophy className="w-3.5 h-3.5" />
                View Records
              </button>
            </div>
          )}
        </div>

        <div className="px-6 py-4 border-t border-white/10 bg-[#0a0e16] flex items-center justify-between gap-3">
          <button
            type="button"
            onClick={onMainMenu}
            className="px-4 py-2.5 rounded-lg bg-slate-800 hover:bg-slate-700 text-slate-200 text-sm font-medium transition-colors cursor-pointer"
          >
            Main Menu
          </button>
          <button
            type="button"
            data-start="true"
            onClick={onPlayAgain}
            className="px-6 py-2.5 rounded-lg bg-amber-500 hover:bg-amber-400 text-slate-950 font-display font-bold text-sm tracking-wider transition-colors cursor-pointer"
          >
            {isTimeTrial ? 'DRIVE AGAIN' : 'RACE AGAIN'}
          </button>
        </div>
    </dialog>
  );
}
