import { useEffect, useId, useRef, useState } from 'react';
import { Trophy, X } from 'lucide-react';
import { TrackId } from '../game/config/constants';
import { getTrackById, TRACKS } from '../game/config/kutahyaGeoData';
import {
  formatLapTimeMs,
  LeaderboardEntry,
  leaderboardService,
} from '../services/leaderboardService';

interface LeaderboardModalProps {
  initialMode?: 'race' | 'timetrial';
  initialTrackId?: TrackId;
  onClose: () => void;
}

export function LeaderboardModal({
  initialMode = 'race',
  initialTrackId = 'aslanapa',
  onClose,
}: LeaderboardModalProps) {
  const [tab, setTab] = useState<'race' | 'timetrial'>(initialMode);
  const [selectedTrack, setSelectedTrack] = useState<TrackId>(initialTrackId);
  const [entries, setEntries] = useState<LeaderboardEntry[]>([]);
  const [loading, setLoading] = useState(true);
  const dialogRef = useRef<HTMLDialogElement | null>(null);
  const pressedOutsideRef = useRef(false);
  const titleId = useId();

  useEffect(() => {
    const dialog = dialogRef.current;
    if (dialog && !dialog.open) {
      dialog.showModal();
    }
  }, []);

  const isOutsideDialog = (e: React.PointerEvent<HTMLDialogElement>) => {
    const dialog = dialogRef.current;
    if (!dialog) return false;
    const r = dialog.getBoundingClientRect();
    return e.clientX < r.left || e.clientX > r.right || e.clientY < r.top || e.clientY > r.bottom;
  };

  useEffect(() => {
    let active = true;
    setLoading(true);
    leaderboardService.getTopScores(tab, 10, selectedTrack).then((rows) => {
      if (active) {
        setEntries(rows);
        setLoading(false);
      }
    });
    return () => {
      active = false;
    };
  }, [tab, selectedTrack]);

  const activeTrack = getTrackById(selectedTrack);

  return (
    <dialog
      ref={dialogRef}
      aria-labelledby={titleId}
      onClose={onClose}
      onPointerDown={(e) => {
        if (!('closedBy' in HTMLDialogElement.prototype)) {
          pressedOutsideRef.current = isOutsideDialog(e);
        }
      }}
      onPointerUp={(e) => {
        if (!('closedBy' in HTMLDialogElement.prototype) && pressedOutsideRef.current && isOutsideDialog(e)) {
          onClose();
        }
        pressedOutsideRef.current = false;
      }}
      {...({ closedby: 'any' } as Record<string, string>)}
      className="m-auto w-[calc(100%-2rem)] max-w-2xl max-h-[85vh] p-0 rounded-xl bg-[#0e131c] border border-white/15 text-slate-100 shadow-2xl overflow-hidden backdrop:bg-black/70 open:flex flex-col"
    >
        <div className="flex items-center justify-between px-6 py-4 border-b border-white/10">
          <div className="flex items-center gap-2.5">
            <Trophy className="w-5 h-5 text-amber-400" />
            <div>
              <h1 id={titleId} className="font-display font-bold text-xl tracking-wide text-white">
                {activeTrack.name} LEADERBOARD
              </h1>
              <p className="text-xs text-slate-400">
                Top Kütahya circuit times · Local storage active (Supabase drop-in ready)
              </p>
            </div>
          </div>
          <button
            type="button"
            autoFocus
            onClick={onClose}
            aria-label="Close Leaderboard"
            className="w-10 h-10 rounded-lg bg-slate-800/80 hover:bg-slate-700 text-slate-200 flex items-center justify-center transition-colors cursor-pointer"
          >
            <X className="w-5 h-5" />
          </button>
        </div>

        {/* Track & Mode Tabs */}
        <div className="px-6 pt-4 pb-2 flex flex-wrap items-center justify-between gap-2">
          <div className="flex items-center gap-2">
            <button
              type="button"
              onClick={() => setTab('race')}
              className={`px-3.5 py-2 rounded-lg text-xs font-display font-bold tracking-wider transition-colors cursor-pointer ${
                tab === 'race'
                  ? 'bg-amber-500 text-slate-950'
                  : 'bg-slate-800/80 text-slate-300 hover:bg-slate-700'
              }`}
            >
              CIRCUIT RACE (3 LAPS)
            </button>
            <button
              type="button"
              onClick={() => setTab('timetrial')}
              className={`px-3.5 py-2 rounded-lg text-xs font-display font-bold tracking-wider transition-colors cursor-pointer ${
                tab === 'timetrial'
                  ? 'bg-amber-500 text-slate-950'
                  : 'bg-slate-800/80 text-slate-300 hover:bg-slate-700'
              }`}
            >
              TIME TRIAL (BEST LAP)
            </button>
          </div>

          <div className="flex items-center gap-1.5">
            {TRACKS.map((t) => (
              <button
                key={t.id}
                type="button"
                onClick={() => setSelectedTrack(t.id)}
                className={`px-3 py-1.5 rounded-lg text-[11px] font-display font-bold tracking-wider transition-colors cursor-pointer ${
                  selectedTrack === t.id
                    ? 'bg-cyan-400 text-slate-950'
                    : 'bg-slate-800/80 text-slate-300 hover:bg-slate-700'
                }`}
              >
                {t.shortName}
              </button>
            ))}
          </div>
        </div>

        {/* Standings Table */}
        <div className="p-6 pt-3 overflow-y-auto modal-scroll">
          {loading ? (
            <div className="py-10 text-center text-sm text-slate-400">Loading records...</div>
          ) : entries.length === 0 ? (
            <div className="py-10 text-center text-sm text-slate-400">
              No times recorded yet. Complete a race to set the Aslanapa record!
            </div>
          ) : (
            <table className="w-full text-left border-collapse">
              <thead>
                <tr className="border-b border-white/10 text-[11px] font-semibold tracking-wider text-slate-400">
                  <th className="py-2.5 pr-3 w-10">#</th>
                  <th className="py-2.5 pr-3">DRIVER</th>
                  <th className="py-2.5 pr-3">VEHICLE</th>
                  <th className="py-2.5 pr-3 text-right">BEST LAP</th>
                  {tab === 'race' && <th className="py-2.5 text-right">TOTAL</th>}
                </tr>
              </thead>
              <tbody className="divide-y divide-white/6 text-sm">
                {entries.map((entry, idx) => (
                  <tr key={entry.id} className="hover:bg-white/4">
                    <td className="py-3 pr-3 font-mono-telemetry font-bold text-amber-400">
                      {idx + 1}
                    </td>
                    <td className="py-3 pr-3 font-medium text-white">{entry.playerName}</td>
                    <td className="py-3 pr-3 text-xs text-slate-300">{entry.vehicleName}</td>
                    <td className="py-3 pr-3 text-right font-mono-telemetry text-slate-200">
                      {formatLapTimeMs(entry.bestLapMs)}
                    </td>
                    {tab === 'race' && (
                      <td className="py-3 text-right font-mono-telemetry font-semibold text-amber-300">
                        {formatLapTimeMs(entry.totalTimeMs)}
                      </td>
                    )}
                  </tr>
                ))}
              </tbody>
            </table>
          )}
        </div>
    </dialog>
  );
}
