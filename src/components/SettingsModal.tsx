import { useEffect, useId, useRef, useState } from 'react';
import { Globe, MapPin, X } from 'lucide-react';
import {
  MapSettings,
  SatelliteProvider,
  TimeOfDay,
  TIME_OF_DAY_LABELS,
  TrackId,
  WEATHER_LABELS,
  WeatherMode,
} from '../game/config/constants';
import { getTrackById, TRACKS } from '../game/config/kutahyaGeoData';

const SHORT_TOD_LABELS: Record<TimeOfDay, string> = {
  noon: 'Noon',
  sunset: 'Sunset',
  night: 'Night',
};

const SHORT_WEATHER_LABELS: Record<WeatherMode, string> = {
  clear: 'Clear',
  rain: 'Rain',
  snow: 'Snow',
};

interface SettingsModalProps {
  settings: MapSettings;
  trackId: TrackId;
  timeOfDay: TimeOfDay;
  weather: WeatherMode;
  onSelectTrack: (trackId: TrackId) => void;
  onSaveSettings: (next: MapSettings) => void;
  onChangeTimeOfDay: (tod: TimeOfDay) => void;
  onChangeWeather: (weather: WeatherMode) => void;
  onClose: () => void;
}

const PROVIDERS: { id: SatelliteProvider; label: string; desc: string }[] = [
  {
    id: 'esri',
    label: 'Esri World Imagery (Default)',
    desc: 'Streams real high-resolution Kütahya & Aslanapa satellite tiles out of the box — no API key needed.',
  },
  {
    id: 'google_satellite',
    label: 'Google Maps Satellite (Map Tiles API)',
    desc: 'Uses Google Maps 2D Satellite tiles when a valid Google Maps Map Tiles API key is supplied below.',
  },
  {
    id: 'google_hybrid',
    label: 'Google Maps Hybrid (Satellite + Road Labels)',
    desc: 'Overlays road names onto Google satellite tiles using your Map Tiles API key.',
  },
  {
    id: 'procedural',
    label: 'Offline Procedural Anatolian Highland',
    desc: 'Zero network traffic: synthesizes Anatolian wheat fields, ochre steppe, and pine hills locally.',
  },
];

export function SettingsModal({
  settings,
  trackId,
  timeOfDay,
  weather,
  onSelectTrack,
  onSaveSettings,
  onChangeTimeOfDay,
  onChangeWeather,
  onClose,
}: SettingsModalProps) {
  const activeTrack = getTrackById(trackId);
  const [draft, setDraft] = useState<MapSettings>(settings);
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

  const handleApply = () => {
    onSaveSettings(draft);
    onClose();
  };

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
      className="m-auto w-[calc(100%-2rem)] max-w-2xl max-h-[88vh] p-0 rounded-xl bg-[#0e131c] border border-white/15 text-slate-100 shadow-2xl overflow-hidden backdrop:bg-black/70 open:flex flex-col"
    >
        <div className="flex items-center justify-between px-6 py-4 border-b border-white/10">
          <div className="flex items-center gap-2.5">
            <Globe className="w-5 h-5 text-sky-400" />
            <div>
              <h1 id={titleId} className="font-display font-bold text-xl tracking-wide text-white">
                MAP & SATELLITE SETTINGS
              </h1>
              <p className="text-xs text-slate-400">
                {activeTrack.settingsOriginLine}
              </p>
            </div>
          </div>
          <button
            type="button"
            autoFocus
            onClick={onClose}
            aria-label="Close Settings"
            className="w-10 h-10 rounded-lg bg-slate-800/80 hover:bg-slate-700 text-slate-200 flex items-center justify-center transition-colors cursor-pointer"
          >
            <X className="w-5 h-5" />
          </button>
        </div>

        <div className="p-6 overflow-y-auto modal-scroll flex flex-col gap-6">
          {/* Circuit / Map Selection */}
          <div>
            <h3 className="text-xs font-semibold tracking-wider text-slate-400 mb-3 flex items-center gap-1.5">
              <MapPin className="w-3.5 h-3.5 text-cyan-400" />
              HARİTA / PİST SEÇİMİ (CIRCUIT MAP)
            </h3>
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
              {TRACKS.map((t) => {
                const active = t.id === trackId;
                return (
                  <button
                    key={t.id}
                    type="button"
                    data-testid={`select-track-${t.id}`}
                    onClick={() => onSelectTrack(t.id)}
                    className={`text-left px-4 py-3 rounded-lg border transition-colors cursor-pointer ${
                      active
                        ? 'bg-slate-800/95 border-cyan-400 shadow-lg'
                        : 'bg-slate-900/75 border-white/10 hover:border-white/25'
                    }`}
                  >
                    <div className="flex items-center justify-between gap-2">
                      <span className="font-display font-bold text-sm text-white">{t.name}</span>
                      {active && (
                        <span className="text-[10px] font-bold px-2 py-0.5 rounded bg-cyan-400 text-slate-950">
                          AKTİF
                        </span>
                      )}
                    </div>
                    <div className="text-[11px] font-mono-telemetry text-amber-300 mt-1">
                      {t.coordLabel}
                    </div>
                    <div className="text-xs text-slate-400 mt-1 leading-snug">{t.locationLine}</div>
                  </button>
                );
              })}
            </div>
          </div>

          {/* Satellite Imagery Provider */}
          <div>
            <h3 className="text-xs font-semibold tracking-wider text-slate-400 mb-3">
              SATELLITE TERRAIN PROVIDER
            </h3>
            <div className="flex flex-col gap-2.5">
              {PROVIDERS.map((p) => {
                const active = draft.provider === p.id;
                return (
                  <button
                    key={p.id}
                    type="button"
                    onClick={() => setDraft((prev) => ({ ...prev, provider: p.id }))}
                    className={`text-left px-4 py-3 rounded-lg border transition-colors cursor-pointer ${
                      active
                        ? 'bg-slate-800 border-amber-400'
                        : 'bg-slate-900/75 border-white/10 hover:border-white/25'
                    }`}
                  >
                    <div className="font-semibold text-sm text-white">{p.label}</div>
                    <div className="text-xs text-slate-400 mt-0.5">{p.desc}</div>
                  </button>
                );
              })}
            </div>
          </div>

          {/* Optional Google Maps API Key */}
          <div>
            <label
              htmlFor="gmaps-api-key"
              className="block text-xs font-semibold tracking-wider text-slate-400 mb-1.5"
            >
              OPTIONAL GOOGLE MAPS MAP TILES API KEY
            </label>
            <input
              id="gmaps-api-key"
              type="password"
              value={draft.googleMapsApiKey}
              onChange={(e) => setDraft((prev) => ({ ...prev, googleMapsApiKey: e.target.value }))}
              placeholder="Leave empty to use Esri World Imagery or VITE_GOOGLE_MAPS_API_KEY"
              className="w-full px-3.5 py-2.5 rounded-lg bg-slate-950 border border-white/15 text-sm text-slate-100 placeholder:text-slate-500 focus:outline-none focus:border-amber-400"
            />
            <p className="text-[11px] text-slate-400 mt-1.5">
              Stored locally in your browser. If a Google tile request fails or is offline, the terrain
              automatically falls back to Esri World Imagery or high-detail procedural Anatolian textures.
            </p>
          </div>

          {/* Time of Day, Kütahya Weather & Touch Controls */}
          <div className="grid grid-cols-1 sm:grid-cols-3 gap-4 pt-2 border-t border-white/10">
            <div>
              <span className="block text-xs font-semibold tracking-wider text-slate-400 mb-2">
                TIME OF DAY
              </span>
              <div className="flex gap-1.5">
                {(['noon', 'sunset', 'night'] as TimeOfDay[]).map((tod) => (
                  <button
                    key={tod}
                    type="button"
                    title={TIME_OF_DAY_LABELS[tod]}
                    onClick={() => onChangeTimeOfDay(tod)}
                    className={`flex-1 py-2 px-2 rounded-lg text-xs font-semibold transition-colors cursor-pointer whitespace-nowrap ${
                      timeOfDay === tod
                        ? 'bg-amber-500 text-slate-950'
                        : 'bg-slate-800 text-slate-300 hover:bg-slate-700'
                    }`}
                  >
                    {SHORT_TOD_LABELS[tod]}
                  </button>
                ))}
              </div>
            </div>

            <div>
              <span className="block text-xs font-semibold tracking-wider text-slate-400 mb-2">
                KÜTAHYA WEATHER [V]
              </span>
              <div className="flex gap-1.5">
                {(['clear', 'rain', 'snow'] as WeatherMode[]).map((wMode) => (
                  <button
                    key={wMode}
                    type="button"
                    data-testid={`weather-${wMode}`}
                    title={WEATHER_LABELS[wMode]}
                    onClick={() => onChangeWeather(wMode)}
                    className={`flex-1 py-2 px-2 rounded-lg text-xs font-semibold transition-colors cursor-pointer whitespace-nowrap ${
                      weather === wMode
                        ? 'bg-cyan-400 text-slate-950'
                        : 'bg-slate-800 text-slate-300 hover:bg-slate-700'
                    }`}
                  >
                    {SHORT_WEATHER_LABELS[wMode]}
                  </button>
                ))}
              </div>
            </div>

            <div>
              <span className="block text-xs font-semibold tracking-wider text-slate-400 mb-2">
                TOUCH CONTROLS
              </span>
              <div className="flex gap-1.5">
                {(['auto', 'on', 'off'] as const).map((opt) => (
                  <button
                    key={opt}
                    type="button"
                    onClick={() => setDraft((prev) => ({ ...prev, showTouchControls: opt }))}
                    className={`flex-1 py-2 px-2 rounded-lg text-xs font-semibold uppercase transition-colors cursor-pointer whitespace-nowrap ${
                      draft.showTouchControls === opt
                        ? 'bg-sky-500 text-slate-950'
                        : 'bg-slate-800 text-slate-300 hover:bg-slate-700'
                    }`}
                  >
                    {opt}
                  </button>
                ))}
              </div>
            </div>
          </div>

          {/* Graphics Quality Toggle (Bloom + 2048px Shadows vs Performance) */}
          <div className="flex items-center justify-between gap-4 pt-3 border-t border-white/10">
            <div>
              <div className="text-xs font-semibold tracking-wider text-slate-200">
                GRAPHICS QUALITY
              </div>
              <p className="text-[11px] text-slate-400 mt-0.5">
                High enables cinematic Bloom post-processing on headlights & signs plus 2048px soft shadows.
              </p>
            </div>
            <div className="flex gap-1.5 shrink-0">
              <button
                type="button"
                data-testid="graphics-high"
                onClick={() => setDraft((prev) => ({ ...prev, graphicsQuality: 'high' }))}
                className={`px-3.5 py-2 rounded-lg text-xs font-semibold uppercase transition-colors cursor-pointer ${
                  draft.graphicsQuality === 'high'
                    ? 'bg-amber-500 text-slate-950'
                    : 'bg-slate-800 text-slate-300 hover:bg-slate-700'
                }`}
              >
                HIGH
              </button>
              <button
                type="button"
                data-testid="graphics-performance"
                onClick={() => setDraft((prev) => ({ ...prev, graphicsQuality: 'performance' }))}
                className={`px-3.5 py-2 rounded-lg text-xs font-semibold uppercase transition-colors cursor-pointer ${
                  draft.graphicsQuality === 'performance'
                    ? 'bg-sky-500 text-slate-950'
                    : 'bg-slate-800 text-slate-300 hover:bg-slate-700'
                }`}
              >
                PERFORMANCE
              </button>
            </div>
          </div>

          {/* Rural Anatolian Tractor Traffic Toggle */}
          <div className="flex items-center justify-between gap-4 pt-3 border-t border-white/10">
            <div>
              <div className="text-xs font-semibold tracking-wider text-slate-200">
                RURAL TRACTOR TRAFFIC
              </div>
              <p className="text-[11px] text-slate-400 mt-0.5">
                Slow-moving Anatolian farm tractors with flashing beacons & hay trailers along Örenköy, Kureyşler & Çalköy.
              </p>
            </div>
            <div className="flex gap-1.5 shrink-0">
              <button
                type="button"
                data-testid="tractor-traffic-on"
                onClick={() => setDraft((prev) => ({ ...prev, ruralTractorTraffic: true }))}
                className={`px-3.5 py-2 rounded-lg text-xs font-semibold uppercase transition-colors cursor-pointer ${
                  draft.ruralTractorTraffic
                    ? 'bg-amber-500 text-slate-950'
                    : 'bg-slate-800 text-slate-300 hover:bg-slate-700'
                }`}
              >
                ON
              </button>
              <button
                type="button"
                data-testid="tractor-traffic-off"
                onClick={() => setDraft((prev) => ({ ...prev, ruralTractorTraffic: false }))}
                className={`px-3.5 py-2 rounded-lg text-xs font-semibold uppercase transition-colors cursor-pointer ${
                  !draft.ruralTractorTraffic
                    ? 'bg-slate-600 text-white'
                    : 'bg-slate-800 text-slate-300 hover:bg-slate-700'
                }`}
              >
                OFF
              </button>
            </div>
          </div>
        </div>

        <div className="flex items-center justify-end gap-3 px-6 py-4 border-t border-white/10 bg-[#0a0e16]">
          <button
            type="button"
            onClick={onClose}
            className="px-4 py-2 rounded-lg bg-slate-800 hover:bg-slate-700 text-slate-200 text-sm font-medium transition-colors cursor-pointer"
          >
            Cancel
          </button>
          <button
            type="button"
            onClick={handleApply}
            className="px-5 py-2 rounded-lg bg-amber-500 hover:bg-amber-400 text-slate-950 font-display font-bold text-sm tracking-wide transition-colors cursor-pointer"
          >
            Save & Reload Tiles
          </button>
        </div>
    </dialog>
  );
}
