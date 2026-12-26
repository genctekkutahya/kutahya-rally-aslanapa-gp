import { Car, CloudRain, CloudSun, Compass, Flag, Globe, MapPin, Snowflake, Timer, Trophy } from 'lucide-react';
import { GameMode, WEATHER_LABELS, WeatherMode } from '../game/config/constants';
import { TrackDefinition } from '../game/config/kutahyaGeoData';
import { VehicleSpec } from '../game/config/vehicles';
import { InstallAppButton } from './InstallAppButton';

interface TitleOverlayProps {
  track: TrackDefinition;
  selectedVehicle: VehicleSpec;
  selectedPaintHex: string;
  weather: WeatherMode;
  onStartMode: (mode: GameMode) => void;
  onCycleTrack: () => void;
  onCycleWeather: () => void;
  onOpenGarage: () => void;
  onOpenLeaderboard: () => void;
  onOpenSettings: () => void;
}

export function TitleOverlay({
  track,
  selectedVehicle,
  selectedPaintHex,
  weather,
  onStartMode,
  onCycleTrack,
  onCycleWeather,
  onOpenGarage,
  onOpenLeaderboard,
  onOpenSettings,
}: TitleOverlayProps) {
  const isTractorCup = selectedVehicle.archetype === 'anadolu_tractor';
  const WeatherIcon = weather === 'snow' ? Snowflake : weather === 'rain' ? CloudRain : CloudSun;
  return (
    <div className="fixed inset-0 z-20 pointer-events-none flex flex-col justify-between p-5 sm:p-8 lg:p-10 [@media(max-height:540px)]:px-4 [@media(max-height:540px)]:py-2.5 overflow-y-auto modal-scroll safe-area-inset">
      {/* Subtle left-side contrast scrim so typography is always razor sharp over bright Anatolian skies */}
      <div
        aria-hidden="true"
        className="fixed inset-y-0 left-0 w-full sm:w-[480px] [@media(max-height:540px)]:w-[380px] pointer-events-none"
        style={{
          background:
            'linear-gradient(90deg, rgba(8,11,17,0.88) 0%, rgba(8,11,17,0.68) 65%, rgba(8,11,17,0) 100%)',
        }}
      />

      {/* Main Left-Third Lockup & Primary Actions */}
      <div className="relative z-10 max-w-md [@media(max-height:540px)]:max-w-[340px] flex flex-col gap-6 [@media(max-height:540px)]:gap-2 my-auto">
        {/* Bespoke SVG Motorsport Crest + Display Title Lockup */}
        <div className="flex flex-col gap-3 [@media(max-height:540px)]:gap-1">
          <div className="flex items-center gap-3.5 [@media(max-height:540px)]:gap-2">
            <svg
              viewBox="0 0 56 56"
              className="w-12 h-12 [@media(max-height:540px)]:w-8 [@media(max-height:540px)]:h-8 shrink-0"
              aria-hidden="true"
            >
              <polygon
                points="28,3 52,15 48,43 28,53 8,43 4,15"
                fill="#0f172a"
                stroke="#f59e0b"
                strokeWidth="2.5"
              />
              <polygon points="28,9 46,18 43,39 28,47 13,39 10,18" fill="#dc2626" />
              <path
                d="M17 34 L25 18 L30 18 L24 34 Z M31 34 L37 22 L41 22 L35 34 Z"
                fill="#f8fafc"
              />
              <rect x="15" y="37" width="26" height="4" fill="#f59e0b" />
            </svg>
            <div>
              <div
                data-testid="title-track-coords"
                className="text-xs [@media(max-height:540px)]:text-[10px] font-mono-telemetry text-amber-400 tracking-widest font-semibold"
              >
                {track.coordLabel}
              </div>
              <div className="text-xs text-slate-300 mt-0.5 [@media(max-height:540px)]:hidden">
                {track.locationLine}
              </div>
            </div>
          </div>

          <h1 className="font-display font-bold text-4xl sm:text-5xl [@media(max-height:540px)]:text-2xl [@media(max-height:540px)]:leading-tight tracking-tight leading-[0.98] text-white telemetry-stroke [text-wrap:balance]">
            KÜTAHYA RALLY
            <span
              data-testid="title-track-name"
              className="block text-amber-400 mt-1 [@media(max-height:540px)]:inline [@media(max-height:540px)]:ml-1.5 [@media(max-height:540px)]:mt-0"
            >
              {track.name}
            </span>
          </h1>
        </div>

        {/* Active Vehicle, Map Switcher & Weather Summary Line (compact single-row fit on 800x360 phones) */}
        <div className="text-sm [@media(max-height:540px)]:text-xs text-slate-200 flex flex-wrap items-center gap-2 [@media(max-height:540px)]:gap-1.5">
          <span
            className="w-3.5 h-3.5 [@media(max-height:540px)]:w-3 [@media(max-height:540px)]:h-3 rounded-sm border border-white/30 shrink-0"
            style={{ backgroundColor: selectedPaintHex }}
          />
          <span className="font-display font-semibold text-white">{selectedVehicle.name}</span>
          <span className="text-slate-500 [@media(max-height:540px)]:hidden" aria-hidden="true">·</span>
          <span className="font-mono-telemetry text-xs text-slate-300 [@media(max-height:540px)]:hidden">
            TR {selectedVehicle.plate}
          </span>
          <button
            type="button"
            data-testid="title-track-btn"
            onClick={onCycleTrack}
            title="Harita Değiştir (Aslanapa GP ⇄ Kütahya Merkez GP)"
            className="pointer-events-auto inline-flex items-center gap-1.5 px-2.5 py-1 [@media(max-height:540px)]:px-2 [@media(max-height:540px)]:py-0.5 rounded-md bg-[#0f172a]/92 hover:bg-slate-800 border border-cyan-400/45 text-xs [@media(max-height:540px)]:text-[11px] font-semibold text-cyan-200 transition-colors cursor-pointer"
          >
            <MapPin className="w-3.5 h-3.5 text-cyan-300 shrink-0" />
            {track.shortName}
          </button>
          <button
            type="button"
            data-testid="title-weather-btn"
            onClick={onCycleWeather}
            title="Cycle Kütahya Weather [V]"
            className="pointer-events-auto inline-flex items-center gap-1.5 px-2.5 py-1 [@media(max-height:540px)]:px-2 [@media(max-height:540px)]:py-0.5 rounded-md bg-[#0f172a]/90 hover:bg-slate-800 border border-white/15 text-xs [@media(max-height:540px)]:text-[11px] font-semibold text-slate-100 transition-colors cursor-pointer"
          >
            <WeatherIcon
              className={`w-3.5 h-3.5 ${
                weather === 'snow'
                  ? 'text-cyan-300'
                  : weather === 'rain'
                    ? 'text-sky-400'
                    : 'text-amber-300'
              }`}
            />
            {WEATHER_LABELS[weather]}
          </button>
        </div>

        {/* Primary Play Actions */}
        <div className="pointer-events-auto flex flex-col gap-2.5 [@media(max-height:540px)]:gap-1.5 max-w-sm">
          <button
            type="button"
            data-start="true"
            onClick={() => onStartMode('race')}
            className="w-full py-3.5 px-5 [@media(max-height:540px)]:py-2 [@media(max-height:540px)]:px-3.5 rounded-lg bg-amber-500 hover:bg-amber-400 text-slate-950 font-display font-bold text-base [@media(max-height:540px)]:text-sm tracking-wider flex items-center justify-between transition-colors shadow-xl cursor-pointer whitespace-nowrap"
          >
            <span className="flex items-center gap-2.5 [@media(max-height:540px)]:gap-2">
              <Flag className="w-5 h-5 [@media(max-height:540px)]:w-4 [@media(max-height:540px)]:h-4" />
              {isTractorCup ? 'TRAKTÖR KUPASI' : 'START RACE'}
            </span>
            <span className="text-xs [@media(max-height:540px)]:text-[11px] font-mono-telemetry font-bold opacity-85">
              {isTractorCup ? '3 TUR · KÖY DERBİSİ' : '3 LAPS · VS 3 AI'}
            </span>
          </button>

          <div className="grid grid-cols-2 gap-2.5 [@media(max-height:540px)]:gap-1.5">
            <button
              type="button"
              onClick={() => onStartMode('timetrial')}
              className="py-3 px-4 [@media(max-height:540px)]:py-1.5 [@media(max-height:540px)]:px-3 rounded-lg bg-[#0f172a]/92 hover:bg-slate-800 border border-white/15 text-white font-display font-semibold text-sm [@media(max-height:540px)]:text-xs tracking-wide flex items-center justify-center gap-2 [@media(max-height:540px)]:gap-1.5 transition-colors cursor-pointer whitespace-nowrap"
            >
              <Timer className="w-4 h-4 [@media(max-height:540px)]:w-3.5 [@media(max-height:540px)]:h-3.5 text-sky-400" />
              TIME TRIAL
            </button>

            <button
              type="button"
              onClick={() => onStartMode('freeroam')}
              className="py-3 px-4 [@media(max-height:540px)]:py-1.5 [@media(max-height:540px)]:px-3 rounded-lg bg-[#0f172a]/92 hover:bg-slate-800 border border-white/15 text-white font-display font-semibold text-sm [@media(max-height:540px)]:text-xs tracking-wide flex items-center justify-center gap-2 [@media(max-height:540px)]:gap-1.5 transition-colors cursor-pointer whitespace-nowrap"
            >
              <Compass className="w-4 h-4 [@media(max-height:540px)]:w-3.5 [@media(max-height:540px)]:h-3.5 text-emerald-400" />
              FREE ROAM
            </button>
          </div>

          {/* Secondary Utility Actions */}
          <div className="grid grid-cols-3 gap-2 [@media(max-height:540px)]:gap-1.5 pt-1 [@media(max-height:540px)]:pt-0">
            <button
              type="button"
              onClick={onOpenGarage}
              className="py-2.5 px-3 [@media(max-height:540px)]:py-1.5 [@media(max-height:540px)]:px-2 rounded-lg bg-[#0b0e14]/88 hover:bg-slate-800 border border-white/12 text-slate-100 text-xs [@media(max-height:540px)]:text-[11px] font-semibold flex items-center justify-center gap-1.5 [@media(max-height:540px)]:gap-1 transition-colors cursor-pointer whitespace-nowrap"
            >
              <Car className="w-3.5 h-3.5 text-amber-400" />
              GARAGE
            </button>

            <button
              type="button"
              onClick={onOpenLeaderboard}
              className="py-2.5 px-3 [@media(max-height:540px)]:py-1.5 [@media(max-height:540px)]:px-2 rounded-lg bg-[#0b0e14]/88 hover:bg-slate-800 border border-white/12 text-slate-100 text-xs [@media(max-height:540px)]:text-[11px] font-semibold flex items-center justify-center gap-1.5 [@media(max-height:540px)]:gap-1 transition-colors cursor-pointer whitespace-nowrap"
            >
              <Trophy className="w-3.5 h-3.5 text-amber-400" />
              RECORDS
            </button>

            <button
              type="button"
              onClick={onOpenSettings}
              className="py-2.5 px-3 [@media(max-height:540px)]:py-1.5 [@media(max-height:540px)]:px-2 rounded-lg bg-[#0b0e14]/88 hover:bg-slate-800 border border-white/12 text-slate-100 text-xs [@media(max-height:540px)]:text-[11px] font-semibold flex items-center justify-center gap-1.5 [@media(max-height:540px)]:gap-1 transition-colors cursor-pointer whitespace-nowrap"
            >
              <Globe className="w-3.5 h-3.5 text-sky-400" />
              MAP
            </button>
          </div>

          <InstallAppButton />
        </div>
      </div>

      {/* Single Flat Borderless Control Hint along Bottom Safe Margin (hidden on short mobile landscape screens) */}
      <div className="relative z-10 text-xs text-slate-300/90 telemetry-stroke tracking-wide [@media(max-height:540px)]:hidden">
        WASD / Arrows Drive · Space Drift · Shift Nitro · H Horn · F Selektör · V Weather · C Cam · R Reset · Esc Pause
      </div>
    </div>
  );
}
