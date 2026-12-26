import {
  AlertTriangle,
  Building2,
  Camera,
  CloudRain,
  CloudSun,
  Flag,
  Fuel,
  GraduationCap,
  Landmark,
  MapPin,
  Moon,
  Pause,
  Radio,
  RotateCcw,
  Settings,
  Snowflake,
  Sun,
  Sunset,
  Trophy,
  Volume2,
  VolumeX,
} from 'lucide-react';
import {
  CAMERA_MODE_LABELS,
  RadarTrapEvent,
  TelemetrySnapshot,
  TIME_OF_DAY_LABELS,
  WEATHER_LABELS,
} from '../game/config/constants';
import { getTrackById } from '../game/config/kutahyaGeoData';
import { DriverInteractionToast } from '../game/core/GameEngine';
import { RoadSpline } from '../game/physics/RoadSpline';
import { PlacedLandmarkPOI } from '../game/world/AslanapaLandmarks';
import { SatelliteTileManager } from '../game/world/SatelliteTileManager';
import { formatLapTimeMs } from '../services/leaderboardService';
import { SatelliteMinimap } from './SatelliteMinimap';

interface HUDProps {
  telemetry: TelemetrySnapshot;
  spline: RoadSpline | null;
  satelliteManager: SatelliteTileManager | null;
  tileVersion: number;
  landmarks: PlacedLandmarkPOI[];
  zoneBanner: { name: string; subtitle: string } | null;
  landmarkToast: PlacedLandmarkPOI | null;
  radarToast: RadarTrapEvent | null;
  driverToast: DriverInteractionToast | null;
  touchControlsVisible?: boolean;
  onCycleCamera: () => void;
  onCycleTimeOfDay: () => void;
  onCycleWeather: () => void;
  onResetToRoad: () => void;
  onToggleMute: () => void;
  onOpenSettings: () => void;
  onPause: () => void;
  onFinishTimeTrial?: () => void;
}

function formatDeltaMs(deltaMs: number): string {
  const sign = deltaMs > 0 ? '+' : '-';
  const absSec = Math.abs(deltaMs) / 1000;
  return `${sign}${absSec.toFixed(2)}s`;
}

export function HUD({
  telemetry,
  spline,
  satelliteManager,
  tileVersion,
  landmarks,
  zoneBanner,
  landmarkToast,
  radarToast,
  driverToast,
  touchControlsVisible = false,
  onCycleCamera,
  onCycleTimeOfDay,
  onCycleWeather,
  onResetToRoad,
  onToggleMute,
  onOpenSettings,
  onPause,
  onFinishTimeTrial,
}: HUDProps) {
  const activeTrack = getTrackById(telemetry.trackId);
  const rpmRatio = Math.max(0, Math.min(1, telemetry.rpm / Math.max(1000, telemetry.maxRpm)));
  // Radial arc math for 220-degree tachometer sweep
  const radius = 58;
  const circumference = 2 * Math.PI * radius;
  const maxArc = circumference * (220 / 360);
  const activeArc = maxArc * rpmRatio;
  const isRedline = rpmRatio > 0.85;

  const TimeIcon =
    telemetry.timeOfDay === 'noon'
      ? Sun
      : telemetry.timeOfDay === 'sunset'
        ? Sunset
        : Moon;

  const WeatherIcon =
    telemetry.weather === 'snow'
      ? Snowflake
      : telemetry.weather === 'rain'
        ? CloudRain
        : CloudSun;

  const surfaceGripLabel = telemetry.isDrifting
    ? 'DRIFT ACTIVE'
    : telemetry.isOffRoad
      ? 'OFF-ROAD'
      : telemetry.weather === 'snow'
        ? telemetry.isSlipperyZone
          ? 'KAYGAN · BUZ/KAR'
          : 'KARLI ZEMİN'
        : telemetry.weather === 'rain'
          ? telemetry.isSlipperyZone
            ? 'KAYGAN · YAĞMUR'
            : 'ISLAK ASFALT'
          : 'GRIP';

  return (
    <div className="fixed inset-0 z-10 pointer-events-none flex flex-col justify-between p-3 sm:p-5 [@media(max-height:540px)]:p-2 safe-area-inset">
      {/* Top Row: Race Telemetry (Left) + Compact Landscape Speed Pill (Center, Touch Mode) + Utility Controls (Right) */}
      <div className="flex items-start justify-between gap-2">
        {/* Top-Left Cluster */}
        <div className="flex flex-col gap-1.5 min-w-0">
          <div className="flex items-stretch gap-2 sm:gap-2.5 bg-[#0b0e14]/88 border border-white/12 rounded-lg px-2.5 sm:px-3.5 py-2 sm:py-2.5 shadow-lg">
            {telemetry.mode === 'race' && (
              <>
                <div className="flex flex-col justify-center pr-2 sm:pr-3 border-r border-white/10">
                  <span className="text-[9px] sm:text-[10px] font-semibold tracking-wider text-slate-400">POS</span>
                  <div className="font-display font-bold text-xl sm:text-2xl leading-none text-white font-mono-telemetry">
                    <span className="text-amber-400">{telemetry.position}</span>
                    <span className="text-xs sm:text-sm text-slate-400">/{telemetry.totalRacers}</span>
                  </div>
                </div>
                <div className="flex flex-col justify-center pr-2 sm:pr-3 border-r border-white/10">
                  <span className="text-[9px] sm:text-[10px] font-semibold tracking-wider text-slate-400">LAP</span>
                  <div className="font-display font-bold text-xl sm:text-2xl leading-none text-white font-mono-telemetry">
                    {telemetry.lap}
                    <span className="text-xs sm:text-sm text-slate-400">/{telemetry.totalLaps}</span>
                  </div>
                </div>
              </>
            )}

            {telemetry.mode === 'timetrial' && (
              <div className="flex flex-col justify-center pr-2.5 border-r border-white/10">
                <span className="text-[9px] sm:text-[10px] font-semibold tracking-wider text-amber-400">TIME TRIAL</span>
                <div className="font-display font-bold text-lg sm:text-xl leading-none text-white font-mono-telemetry">
                  LAP {telemetry.lap}
                </div>
              </div>
            )}

            {telemetry.mode === 'freeroam' && (
              <div className="flex flex-col justify-center pr-2.5 border-r border-white/10">
                <span className="text-[9px] sm:text-[10px] font-semibold tracking-wider text-emerald-400">FREE ROAM</span>
                <div className="font-display font-bold text-sm sm:text-lg leading-tight text-white">
                  {activeTrack.freeRoamTitle}
                </div>
              </div>
            )}

            {telemetry.mode !== 'freeroam' && (
              <div className="flex flex-col justify-center min-w-[82px] sm:min-w-[118px]">
                <div className="flex items-center justify-between gap-2 text-[10px] sm:text-[11px] text-slate-400">
                  <span>TIME</span>
                  <span className="font-mono-telemetry text-white font-semibold text-xs sm:text-sm">
                    {formatLapTimeMs(telemetry.currentLapMs)}
                  </span>
                </div>
                <div className="flex items-center justify-between gap-2 text-[10px] sm:text-[11px] text-slate-400">
                  <span>BEST</span>
                  <span className="font-mono-telemetry text-amber-300 font-semibold">
                    {formatLapTimeMs(telemetry.bestLapMs)}
                  </span>
                </div>
                {telemetry.lastSectorDeltaMs !== null && (
                  <div className="flex items-center justify-between gap-2 text-[9px] sm:text-[10px] text-slate-400 mt-0.5">
                    <span>DELTA</span>
                    <span
                      className={`font-mono-telemetry font-bold ${
                        telemetry.lastSectorDeltaMs <= 0 ? 'text-emerald-400' : 'text-rose-400'
                      }`}
                    >
                      {formatDeltaMs(telemetry.lastSectorDeltaMs)}
                    </span>
                  </div>
                )}
              </div>
            )}

            {telemetry.mode === 'timetrial' && telemetry.bestLapMs !== null && onFinishTimeTrial && (
              <div className="pointer-events-auto flex items-center pl-2 border-l border-white/10">
                <button
                  type="button"
                  tabIndex={-1}
                  onClick={(e) => {
                    e.currentTarget.blur();
                    onFinishTimeTrial();
                  }}
                  title="Finish Time Trial & Save Best Lap"
                  className="px-2.5 py-1.5 rounded-md bg-amber-500 hover:bg-amber-400 text-slate-950 font-display font-bold text-[11px] tracking-wider flex items-center gap-1 transition-colors cursor-pointer whitespace-nowrap"
                >
                  <Flag className="w-3 h-3" />
                  SAVE LAP
                </button>
              </div>
            )}
          </div>

          {/* Current Zone Name + Authentic KGM Speed Limit Badge + Tractor Cup / Slippery Road Pills */}
          <div className="flex flex-wrap items-center gap-1.5">
            <div className="inline-flex items-center gap-2 px-2.5 py-1 rounded bg-[#0b0e14]/82 border border-white/10 text-[11px] sm:text-xs text-slate-200 max-w-[245px] sm:max-w-sm">
              <MapPin className="w-3.5 h-3.5 text-amber-400 shrink-0" />
              <span className="font-display font-semibold tracking-wide truncate">
                {telemetry.currentZone.name}
              </span>
              <span
                title={`KGM Speed Limit: ${telemetry.currentZone.speedLimitKmh} km/h`}
                className="ml-auto inline-flex items-center justify-center w-6 h-6 rounded-full bg-white border-2 border-[#d61f26] text-slate-950 font-mono-telemetry font-bold text-[9px] leading-none shrink-0"
              >
                {telemetry.currentZone.speedLimitKmh}
              </span>
            </div>

            {telemetry.mode === 'race' && telemetry.isTractorCup && (
              <div
                data-testid="tractor-cup-badge"
                className="inline-flex items-center gap-1.5 px-2.5 py-1 rounded bg-[#0b0e14]/92 border border-amber-400/75 text-[10px] sm:text-[11px] font-display font-bold tracking-wider text-amber-300 shadow-lg"
              >
                <Trophy className="w-3.5 h-3.5 text-amber-400 shrink-0" />
                {telemetry.trackId === 'kutahya' ? 'KÜTAHYA TRAKTÖR KUPASI' : 'ASLANAPA TRAKTÖR KUPASI'}
              </div>
            )}

            {telemetry.isSlipperyZone && telemetry.weather !== 'clear' && (
              <div
                data-testid="slippery-road-warning"
                className="inline-flex items-center gap-1.5 px-2.5 py-1 rounded bg-[#1a090d]/94 border border-rose-400/75 text-[10px] sm:text-[11px] font-display font-bold tracking-wider text-rose-200 shadow-lg"
              >
                <AlertTriangle className="w-3.5 h-3.5 text-amber-400 shrink-0" />
                DİKKAT KAYGAN YOL
              </div>
            )}
          </div>
        </div>

        {/* Compact Top-Center Speed + Gear + Nitro Bar on Short Mobile Landscape Screens when Touch Pedals occupy Bottom Corners */}
        {touchControlsVisible && (
          <div className="hidden [@media(max-height:540px)]:flex items-center gap-2.5 px-3 py-1.5 rounded-lg bg-[#0b0e14]/90 border border-white/14 shadow-lg shrink-0">
            <div className="flex items-baseline gap-1">
              <span className="font-display font-bold text-2xl leading-none text-white font-mono-telemetry">
                {telemetry.speedKmh}
              </span>
              <span className="text-[9px] font-semibold text-slate-400">KM/H</span>
            </div>
            <span className="inline-flex items-center justify-center w-6 h-6 rounded bg-amber-500 text-slate-950 font-display font-bold text-xs font-mono-telemetry">
              {telemetry.gear}
            </span>
            <div className="flex flex-col w-14 gap-0.5">
              <div className="flex justify-between text-[8px] font-mono-telemetry text-slate-300">
                <span>N2O</span>
                <span>{telemetry.nitro}%</span>
              </div>
              <div className="w-full h-1.5 rounded-sm bg-slate-800 overflow-hidden">
                <div
                  className={telemetry.isNitroActive ? 'h-full bg-sky-400' : 'h-full bg-amber-400'}
                  style={{ width: `${telemetry.nitro}%` }}
                />
              </div>
            </div>
          </div>
        )}

        {/* Top-Right Compact Utility Controls */}
        <div className="pointer-events-auto flex flex-wrap justify-end items-center gap-1.5 shrink-0 max-w-[180px] sm:max-w-none">
          <button
            type="button"
            tabIndex={-1}
            onClick={(e) => {
              e.currentTarget.blur();
              onCycleCamera();
            }}
            aria-label={`Switch Camera (${CAMERA_MODE_LABELS[telemetry.cameraMode]})`}
            title={`Camera [C]: ${CAMERA_MODE_LABELS[telemetry.cameraMode]}`}
            className="h-9 w-9 sm:w-auto sm:h-10 sm:px-2.5 rounded-lg bg-[#0b0e14]/88 hover:bg-slate-800 border border-white/14 text-slate-100 flex items-center justify-center gap-1.5 text-xs font-medium transition-colors whitespace-nowrap shrink-0 cursor-pointer"
          >
            <Camera className="w-4 h-4 text-sky-400" />
            <span className="hidden md:inline">{CAMERA_MODE_LABELS[telemetry.cameraMode]}</span>
          </button>

          <button
            type="button"
            tabIndex={-1}
            data-testid="hud-weather-btn"
            onClick={(e) => {
              e.currentTarget.blur();
              onCycleWeather();
            }}
            aria-label={`Change Weather (${WEATHER_LABELS[telemetry.weather]})`}
            title={`Weather [V]: ${WEATHER_LABELS[telemetry.weather]}`}
            className="h-9 w-9 sm:w-auto sm:h-10 sm:px-2.5 rounded-lg bg-[#0b0e14]/88 hover:bg-slate-800 border border-white/14 text-slate-100 flex items-center justify-center gap-1.5 text-xs font-medium transition-colors whitespace-nowrap shrink-0 cursor-pointer"
          >
            <WeatherIcon
              className={`w-4 h-4 ${
                telemetry.weather === 'snow'
                  ? 'text-cyan-300'
                  : telemetry.weather === 'rain'
                    ? 'text-sky-400'
                    : 'text-amber-300'
              }`}
            />
            <span className="hidden xl:inline">{WEATHER_LABELS[telemetry.weather]}</span>
          </button>

          <button
            type="button"
            tabIndex={-1}
            onClick={(e) => {
              e.currentTarget.blur();
              onCycleTimeOfDay();
            }}
            aria-label={`Change Time of Day (${TIME_OF_DAY_LABELS[telemetry.timeOfDay]})`}
            title={`Time of Day: ${TIME_OF_DAY_LABELS[telemetry.timeOfDay]}`}
            className="h-9 w-9 sm:w-auto sm:h-10 sm:px-2.5 rounded-lg bg-[#0b0e14]/88 hover:bg-slate-800 border border-white/14 text-slate-100 flex items-center justify-center gap-1.5 text-xs font-medium transition-colors whitespace-nowrap shrink-0 cursor-pointer"
          >
            <TimeIcon className="w-4 h-4 text-amber-400" />
            <span className="hidden lg:inline">{TIME_OF_DAY_LABELS[telemetry.timeOfDay]}</span>
          </button>

          <button
            type="button"
            tabIndex={-1}
            onClick={(e) => {
              e.currentTarget.blur();
              onResetToRoad();
            }}
            aria-label="Reset Car to Road"
            title="Reset to Road [R]"
            className="w-9 h-9 sm:w-10 sm:h-10 rounded-lg bg-[#0b0e14]/88 hover:bg-slate-800 border border-white/14 text-slate-100 flex items-center justify-center transition-colors shrink-0 cursor-pointer"
          >
            <RotateCcw className="w-4 h-4" />
          </button>

          <button
            type="button"
            tabIndex={-1}
            onClick={(e) => {
              e.currentTarget.blur();
              onToggleMute();
            }}
            aria-label={telemetry.muted ? 'Unmute Audio' : 'Mute Audio'}
            title={telemetry.muted ? 'Unmute [M]' : 'Mute [M]'}
            className="w-9 h-9 sm:w-10 sm:h-10 rounded-lg bg-[#0b0e14]/88 hover:bg-slate-800 border border-white/14 text-slate-100 flex items-center justify-center transition-colors shrink-0 cursor-pointer"
          >
            {telemetry.muted ? <VolumeX className="w-4 h-4 text-rose-400" /> : <Volume2 className="w-4 h-4" />}
          </button>

          <button
            type="button"
            tabIndex={-1}
            onClick={(e) => {
              e.currentTarget.blur();
              onOpenSettings();
            }}
            aria-label="Open Map Settings"
            title="Map & Satellite Settings"
            className="w-9 h-9 sm:w-10 sm:h-10 rounded-lg bg-[#0b0e14]/88 hover:bg-slate-800 border border-white/14 text-slate-100 flex items-center justify-center transition-colors shrink-0 cursor-pointer"
          >
            <Settings className="w-4 h-4" />
          </button>

          <button
            type="button"
            tabIndex={-1}
            onClick={(e) => {
              e.currentTarget.blur();
              onPause();
            }}
            aria-label="Pause Game"
            title="Pause [Esc]"
            className="w-9 h-9 sm:w-10 sm:h-10 rounded-lg bg-[#0b0e14]/88 hover:bg-slate-800 border border-white/14 text-slate-100 flex items-center justify-center transition-colors shrink-0 cursor-pointer"
          >
            <Pause className="w-4 h-4" />
          </button>
        </div>
      </div>

      {/* Center Transient Alerts: Countdown / Radar / Tractor Yield / Zone Notification / Wrong Way */}
      <div className="fixed inset-x-0 top-28 sm:top-24 flex flex-col items-center gap-2 pointer-events-none px-4">
        {telemetry.phase === 'countdown' && (
          <div className="mt-10 flex flex-col items-center">
            <div className="font-display font-bold text-7xl sm:text-8xl tracking-tight text-amber-400 telemetry-stroke">
              {telemetry.countdownValue > 0 ? telemetry.countdownValue : 'GO!'}
            </div>
            <div className="text-xs font-semibold tracking-widest text-slate-200 telemetry-stroke mt-1">
              {activeTrack.startGridLabel}
            </div>
          </div>
        )}

        {telemetry.wrongWay && telemetry.phase === 'playing' && (
          <div className="px-5 py-2 rounded-lg bg-rose-600/95 border border-rose-300/40 text-white font-display font-bold text-lg tracking-wider shadow-xl">
            WRONG WAY · TERS YÖN
          </div>
        )}

        {/* D-240 Electronic Speed Radar Measurement & Xenon Flash Toast */}
        {radarToast && telemetry.phase === 'playing' && !telemetry.wrongWay && (
          <div
            data-testid="radar-toast"
            className={`inline-flex items-center gap-3 px-4 py-2.5 rounded-xl bg-[#0b0e14]/94 border-2 shadow-2xl ${
              radarToast.isOverLimit
                ? 'border-rose-500/80'
                : 'border-emerald-400/65'
            }`}
          >
            <div className="inline-flex items-center justify-center w-9 h-9 rounded-full bg-white border-[3px] border-[#d61f26] text-slate-950 font-mono-telemetry font-extrabold text-xs leading-none shrink-0">
              {radarToast.limitKmh}
            </div>
            <div className="text-left">
              <div className="flex items-center gap-1.5">
                <Radio
                  className={`w-3.5 h-3.5 ${
                    radarToast.isOverLimit ? 'text-rose-400' : 'text-emerald-400'
                  }`}
                />
                <span
                  className={`font-display font-bold text-xs sm:text-sm tracking-wider ${
                    radarToast.isOverLimit ? 'text-rose-400' : 'text-emerald-300'
                  }`}
                >
                  {radarToast.isOverLimit
                    ? `${radarToast.highwayLabel ?? activeTrack.radarHighwayLabel} RADAR FLAŞI · HIZ SINIRI AŞILDI!`
                    : `${radarToast.highwayLabel ?? activeTrack.radarHighwayLabel} RADAR KONTROL · LİMİT DAHİLİNDE`}
                </span>
              </div>
              <div className="text-xs text-slate-200 font-mono-telemetry mt-0.5">
                Ölçülen: <strong className="text-white text-sm">{radarToast.speedKmh} KM/H</strong>
                <span className="text-slate-400 mx-1.5">·</span>
                <span className="text-amber-300">
                  {radarToast.highwayLabel ?? activeTrack.radarHighwayLabel} Rekor: {radarToast.bestSpeedKmh} km/h
                  {radarToast.isNewRecord ? ' ★ YENİ' : ''}
                </span>
              </div>
            </div>
          </div>
        )}

        {/* Local Village Tractor Yielding Toast (Horn [H] / Selektör [F]) */}
        {driverToast && !radarToast && telemetry.phase === 'playing' && !telemetry.wrongWay && (
          <div
            data-testid="driver-toast"
            className="inline-flex items-center gap-2.5 px-4 py-2 rounded-lg bg-[#0b0e14]/92 border border-amber-400/60 shadow-xl"
          >
            <div className="w-7 h-7 rounded-md bg-amber-500/20 text-amber-300 flex items-center justify-center font-display font-bold text-xs shrink-0">
              43
            </div>
            <div className="text-left">
              <div className="font-display font-bold text-sm leading-tight tracking-wide text-amber-300">
                {driverToast.title}
              </div>
              <div className="text-[11px] leading-tight text-slate-300">{driverToast.subtitle}</div>
            </div>
          </div>
        )}

        {landmarkToast && !radarToast && !driverToast && telemetry.phase === 'playing' && !telemetry.wrongWay && (
          <div
            data-testid="landmark-toast"
            className={`inline-flex items-center gap-2.5 px-4 py-2 rounded-lg bg-[#0b0e14]/92 border shadow-xl ${
              landmarkToast.category === 'fuel'
                ? 'border-red-400/55'
                : landmarkToast.category === 'school'
                  ? 'border-sky-400/55'
                  : landmarkToast.category === 'monument'
                    ? 'border-cyan-400/60'
                    : 'border-amber-400/55'
            }`}
          >
            <div
              className={`w-7 h-7 rounded-md flex items-center justify-center shrink-0 ${
                landmarkToast.category === 'fuel'
                  ? 'bg-red-500/20 text-red-400'
                  : landmarkToast.category === 'school'
                    ? 'bg-sky-500/20 text-sky-300'
                    : landmarkToast.category === 'monument'
                      ? 'bg-cyan-500/20 text-cyan-300'
                      : 'bg-amber-500/20 text-amber-300'
              }`}
            >
              {landmarkToast.category === 'fuel' ? (
                <Fuel className="w-4 h-4" />
              ) : landmarkToast.category === 'school' ? (
                <GraduationCap className="w-4 h-4" />
              ) : landmarkToast.category === 'monument' ? (
                <Landmark className="w-4 h-4" />
              ) : (
                <Building2 className="w-4 h-4" />
              )}
            </div>
            <div className="text-left">
              <div className="font-display font-bold text-sm sm:text-base leading-tight tracking-wide text-white">
                {landmarkToast.name}
              </div>
              <div className="text-[11px] leading-tight text-slate-300">{landmarkToast.subtitle}</div>
            </div>
          </div>
        )}

        {zoneBanner && !landmarkToast && !radarToast && !driverToast && telemetry.phase === 'playing' && !telemetry.wrongWay && (
          <div className="px-5 py-2 rounded-lg bg-[#0b0e14]/88 border border-amber-400/35 text-center shadow-xl">
            <div className="font-display font-bold text-base sm:text-lg tracking-wider text-amber-400">
              {zoneBanner.name}
            </div>
            <div className="text-[11px] text-slate-300">{zoneBanner.subtitle}</div>
          </div>
        )}
      </div>

      {/* Bottom Row: Live Satellite Minimap (Left) + Radial Tachometer & Speedometer (Right) */}
      <div
        className={`flex items-end justify-between gap-4 ${
          touchControlsVisible ? '[@media(max-height:540px)]:hidden' : ''
        }`}
      >
        {/* Bottom-Left Satellite Minimap (hidden on ultra-compact mobile when touch controls are active via sm:block) */}
        <div className="hidden sm:block">
          <SatelliteMinimap
            spline={spline}
            satelliteManager={satelliteManager}
            tileVersion={tileVersion}
            actors={telemetry.actors}
            landmarks={landmarks}
            gpsLat={telemetry.gpsLat}
            gpsLon={telemetry.gpsLon}
            elevationM={telemetry.elevationM}
            minimapTitle={activeTrack.minimapTitle}
          />
        </div>

        {/* Mobile compact GPS readout */}
        <div className="sm:hidden px-2.5 py-1 rounded bg-[#0b0e14]/88 border border-white/10 text-[10px] font-mono-telemetry text-slate-200">
          {telemetry.gpsLat.toFixed(4)}°N, {telemetry.gpsLon.toFixed(4)}°E · {telemetry.elevationM}m
        </div>

        {/* Bottom-Right Radial RPM Tachometer, Speed, Gear & Nitro */}
        <div className="flex flex-col items-end gap-2">
          <div className="relative w-40 h-40 sm:w-44 sm:h-44 rounded-full bg-[#0b0e14]/90 border border-white/14 shadow-2xl flex items-center justify-center">
            <svg viewBox="0 0 140 140" className="w-full h-full">
              {/* Background gauge track */}
              <circle
                cx="70"
                cy="70"
                r={radius}
                fill="none"
                stroke="rgba(148, 163, 184, 0.2)"
                strokeWidth="9"
                strokeLinecap="round"
                strokeDasharray={`${maxArc} ${circumference}`}
                transform="rotate(160 70 70)"
              />
              {/* Active RPM sweep */}
              <circle
                cx="70"
                cy="70"
                r={radius}
                fill="none"
                stroke={isRedline ? '#ef4444' : telemetry.isNitroActive ? '#38bdf8' : '#f59e0b'}
                strokeWidth="9"
                strokeLinecap="round"
                strokeDasharray={`${activeArc} ${circumference}`}
                transform="rotate(160 70 70)"
              />
            </svg>

            {/* Center Digital Speed + Gear */}
            <div className="absolute inset-0 flex flex-col items-center justify-center pt-1">
              <div
                data-testid="speed-readout"
                className="font-display font-bold text-4xl sm:text-5xl leading-none text-white font-mono-telemetry"
              >
                {telemetry.speedKmh}
              </div>
              <div className="text-[10px] font-semibold tracking-widest text-slate-400 mt-0.5">
                KM/H
              </div>

              <div className="mt-1.5 flex items-center gap-1.5">
                <span
                  title="High-Beam Flash / Selektör [F]"
                  className={`px-1.5 py-0.5 rounded text-[9px] font-mono-telemetry font-bold border transition-colors ${
                    telemetry.isHighBeamActive
                      ? 'bg-sky-500 text-slate-950 border-sky-300 shadow-[0_0_8px_rgba(56,189,248,0.85)]'
                      : 'bg-slate-900/70 text-slate-500 border-white/10'
                  }`}
                >
                  ≡D
                </span>
                <span
                  data-testid="gear-readout"
                  className="inline-flex items-center justify-center w-7 h-7 rounded bg-amber-500 text-slate-950 font-display font-bold text-base font-mono-telemetry"
                >
                  {telemetry.gear}
                </span>
                <span
                  title="Horn / Korna [H]"
                  className={`px-1.5 py-0.5 rounded text-[9px] font-mono-telemetry font-bold border transition-colors ${
                    telemetry.isHornActive
                      ? 'bg-amber-400 text-slate-950 border-amber-200 shadow-[0_0_8px_rgba(251,191,36,0.85)]'
                      : 'bg-slate-900/70 text-slate-500 border-white/10'
                  }`}
                >
                  H
                </span>
              </div>
            </div>
          </div>

          {/* Nitrous Bar & Dynamic Road Surface Grip Indicator */}
          <div className="w-44 bg-[#0b0e14]/88 border border-white/14 rounded-lg px-3 py-2 shadow-lg">
            <div className="flex items-center justify-between text-[10px] font-semibold tracking-wider mb-1">
              <span className={telemetry.isNitroActive ? 'text-sky-400' : 'text-slate-300'}>
                NITRO [SHIFT]
              </span>
              <span className="font-mono-telemetry text-slate-200">{telemetry.nitro}%</span>
            </div>
            <div className="w-full h-2 rounded-sm bg-slate-800 overflow-hidden">
              <div
                className={`h-full transition-[width] duration-75 ${
                  telemetry.isNitroActive ? 'bg-sky-400' : 'bg-amber-400'
                }`}
                style={{ width: `${telemetry.nitro}%` }}
              />
            </div>
            <div className="flex items-center justify-between text-[10px] text-slate-400 mt-1">
              <span
                className={
                  telemetry.isDrifting
                    ? 'text-amber-300 font-semibold'
                    : telemetry.weather !== 'clear'
                      ? 'text-sky-300 font-semibold'
                      : ''
                }
              >
                {surfaceGripLabel}
              </span>
              <span className="font-mono-telemetry">{telemetry.rpm} RPM</span>
            </div>
          </div>
        </div>
      </div>
    </div>
  );
}
