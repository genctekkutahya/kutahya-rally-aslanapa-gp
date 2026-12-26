import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { GarageMenu } from './components/GarageMenu';
import { HUD } from './components/HUD';
import { LeaderboardModal } from './components/LeaderboardModal';
import { FinishModal, PauseModal } from './components/RaceModals';
import { SettingsModal } from './components/SettingsModal';
import { TitleOverlay } from './components/TitleOverlay';
import { TouchControls } from './components/TouchControls';
import {
  GameMode,
  MapSettings,
  RadarTrapEvent,
  STORAGE_KEYS,
  TelemetrySnapshot,
  TimeOfDay,
  TrackId,
  WeatherMode,
  WORLD_BASE_ELEVATION_M,
  WORLD_ORIGIN_LAT,
  WORLD_ORIGIN_LON,
} from './game/config/constants';
import { CIRCUIT_ZONES, getTrackById } from './game/config/kutahyaGeoData';
import { getVehicleById, VEHICLES } from './game/config/vehicles';
import { DriverInteractionToast, GameEngine } from './game/core/GameEngine';
import { TouchInputState } from './game/core/InputManager';
import { PlacedLandmarkPOI } from './game/world/AslanapaLandmarks';

function loadSavedMapSettings(): MapSettings {
  const defaults: MapSettings = {
    provider: 'esri',
    googleMapsApiKey: '',
    showTouchControls: 'auto',
    graphicsQuality: 'high',
    ruralTractorTraffic: true,
  };
  try {
    const raw = window.localStorage.getItem(STORAGE_KEYS.MAP_SETTINGS);
    if (!raw) return defaults;
    const parsed = JSON.parse(raw) as Partial<Omit<MapSettings, 'graphicsQuality'>> & {
      graphicsQuality?: string;
    };
    const rawQuality = parsed.graphicsQuality;
    const normalizedQuality: 'high' | 'performance' =
      rawQuality === 'performance' || rawQuality === 'balanced' ? 'performance' : 'high';
    return {
      ...defaults,
      ...parsed,
      graphicsQuality: normalizedQuality,
    };
  } catch {
    return defaults;
  }
}

function loadSavedVehicleId(): string {
  try {
    const raw = window.localStorage.getItem(STORAGE_KEYS.SELECTED_VEHICLE);
    if (raw && VEHICLES.some((v) => v.id === raw)) return raw;
  } catch {
    // ignore
  }
  return VEHICLES[0].id;
}

function loadSavedPaints(): Record<string, string> {
  const defaults: Record<string, string> = {};
  for (const v of VEHICLES) {
    defaults[v.id] = v.primaryColor;
  }
  try {
    const raw = window.localStorage.getItem(STORAGE_KEYS.SELECTED_PAINTS);
    if (!raw) return defaults;
    return { ...defaults, ...(JSON.parse(raw) as Record<string, string>) };
  } catch {
    return defaults;
  }
}

function loadSavedTimeOfDay(): TimeOfDay {
  try {
    const raw = window.localStorage.getItem(STORAGE_KEYS.TIME_OF_DAY);
    if (raw === 'noon' || raw === 'sunset' || raw === 'night') return raw;
  } catch {
    // ignore
  }
  return 'noon';
}

function loadSavedWeather(): WeatherMode {
  try {
    const raw = window.localStorage.getItem(STORAGE_KEYS.WEATHER);
    if (raw === 'clear' || raw === 'rain' || raw === 'snow') return raw;
  } catch {
    // ignore
  }
  return 'clear';
}

function loadSavedTrackId(): TrackId {
  try {
    const raw = window.localStorage.getItem(STORAGE_KEYS.SELECTED_TRACK);
    if (raw === 'aslanapa' || raw === 'kutahya') return raw;
  } catch {
    // ignore
  }
  return 'aslanapa';
}

const INITIAL_TELEMETRY: TelemetrySnapshot = {
  phase: 'title',
  mode: 'race',
  trackId: 'aslanapa',
  speedKmh: 0,
  rpm: 950,
  maxRpm: 8000,
  gear: 'N',
  nitro: 100,
  isNitroActive: false,
  isDrifting: false,
  isOffRoad: false,
  wrongWay: false,
  countdownValue: 3,
  position: 1,
  totalRacers: 4,
  lap: 1,
  totalLaps: 3,
  currentLapMs: 0,
  bestLapMs: null,
  totalRaceMs: 0,
  lastSectorDeltaMs: null,
  currentZone: CIRCUIT_ZONES[0],
  gpsLat: WORLD_ORIGIN_LAT,
  gpsLon: WORLD_ORIGIN_LON,
  elevationM: WORLD_BASE_ELEVATION_M,
  cameraMode: 'chase',
  timeOfDay: 'noon',
  weather: 'clear',
  isTractorCup: false,
  isSlipperyZone: false,
  isHornActive: false,
  isHighBeamActive: false,
  muted: false,
  vehicleId: VEHICLES[0].id,
  actors: [],
  finishResult: null,
};

export default function App() {
  const canvasMountRef = useRef<HTMLDivElement | null>(null);
  const engineRef = useRef<GameEngine | null>(null);
  const zoneTimeoutRef = useRef<number | null>(null);
  const landmarkTimeoutRef = useRef<number | null>(null);
  const radarTimeoutRef = useRef<number | null>(null);
  const radarFlashTimeoutRef = useRef<number | null>(null);
  const driverToastTimeoutRef = useRef<number | null>(null);

  const [telemetry, setTelemetry] = useState<TelemetrySnapshot>(INITIAL_TELEMETRY);
  const [selectedVehicleId, setSelectedVehicleId] = useState<string>(loadSavedVehicleId);
  const [selectedPaints, setSelectedPaints] = useState<Record<string, string>>(loadSavedPaints);
  const [selectedTrackId, setSelectedTrackId] = useState<TrackId>(loadSavedTrackId);
  const [timeOfDay, setTimeOfDay] = useState<TimeOfDay>(loadSavedTimeOfDay);
  const [weather, setWeather] = useState<WeatherMode>(loadSavedWeather);
  const [mapSettings, setMapSettings] = useState<MapSettings>(loadSavedMapSettings);
  const [tileVersion, setTileVersion] = useState(0);
  const [landmarkPois, setLandmarkPois] = useState<PlacedLandmarkPOI[]>([]);
  const [zoneBanner, setZoneBanner] = useState<{ name: string; subtitle: string } | null>(null);
  const [landmarkToast, setLandmarkToast] = useState<PlacedLandmarkPOI | null>(null);
  const [radarToast, setRadarToast] = useState<RadarTrapEvent | null>(null);
  const [radarScreenFlash, setRadarScreenFlash] = useState(false);
  const [driverToast, setDriverToast] = useState<DriverInteractionToast | null>(null);
  const [submittedFinishKey, setSubmittedFinishKey] = useState<string | null>(null);

  const [openModal, setOpenModal] = useState<'none' | 'garage' | 'settings' | 'leaderboard'>('none');
  const [isTouchDevice, setIsTouchDevice] = useState(false);

  // Detect coarse pointer / mobile touch devices cleanly
  useEffect(() => {
    const checkTouch = () => {
      const coarse =
        window.matchMedia?.('(pointer: coarse)').matches ||
        'ontouchstart' in window ||
        navigator.maxTouchPoints > 0;
      setIsTouchDevice(Boolean(coarse));
    };
    checkTouch();
    window.addEventListener('resize', checkTouch);
    return () => window.removeEventListener('resize', checkTouch);
  }, []);

  // Sync modal open state & live 3D garage turntable mode to engine
  useEffect(() => {
    engineRef.current?.setModalOpen(openModal !== 'none');
    engineRef.current?.setGaragePreviewMode(openModal === 'garage');
  }, [openModal]);

  // Mount Three.js GameEngine ONCE on initial mount (strict WebGL lifecycle discipline!)
  useEffect(() => {
    const container = canvasMountRef.current;
    if (!container) return;

    const params = new URLSearchParams(window.location.search);
    const requestedVehicle = params.get('vehicle');
    const initVehicle =
      requestedVehicle && VEHICLES.some((v) => v.id === requestedVehicle)
        ? requestedVehicle
        : loadSavedVehicleId();
    if (requestedVehicle && VEHICLES.some((v) => v.id === requestedVehicle)) {
      setSelectedVehicleId(initVehicle);
    }
    const initPaints = loadSavedPaints();
    const requestedTod = params.get('tod');
    const initTod: TimeOfDay =
      requestedTod === 'noon' || requestedTod === 'sunset' || requestedTod === 'night'
        ? requestedTod
        : loadSavedTimeOfDay();
    if (requestedTod === 'noon' || requestedTod === 'sunset' || requestedTod === 'night') {
      setTimeOfDay(initTod);
    }
    const requestedWeather = params.get('weather');
    const initWeather: WeatherMode =
      requestedWeather === 'clear' || requestedWeather === 'rain' || requestedWeather === 'snow'
        ? requestedWeather
        : loadSavedWeather();
    if (requestedWeather === 'clear' || requestedWeather === 'rain' || requestedWeather === 'snow') {
      setWeather(initWeather);
    }
    const requestedTrack = params.get('track');
    const initTrack: TrackId =
      requestedTrack === 'aslanapa' || requestedTrack === 'kutahya'
        ? requestedTrack
        : loadSavedTrackId();
    if (requestedTrack === 'aslanapa' || requestedTrack === 'kutahya') {
      setSelectedTrackId(initTrack);
    }
    const initSettings = loadSavedMapSettings();

    const engine = new GameEngine(
      container,
      initVehicle,
      initPaints[initVehicle],
      initTod,
      initWeather,
      initSettings,
      initTrack,
      {
        onTelemetry: (snap) => {
          setTelemetry(snap);
        },
        onZoneChanged: (name, subtitle) => {
          setZoneBanner({ name, subtitle });
          if (zoneTimeoutRef.current !== null) {
            window.clearTimeout(zoneTimeoutRef.current);
          }
          zoneTimeoutRef.current = window.setTimeout(() => {
            setZoneBanner(null);
          }, 3400);
        },
        onLandmarkPassed: (landmark) => {
          setLandmarkToast(landmark);
          if (landmarkTimeoutRef.current !== null) {
            window.clearTimeout(landmarkTimeoutRef.current);
          }
          landmarkTimeoutRef.current = window.setTimeout(() => {
            setLandmarkToast(null);
          }, 2500);
        },
        onRadarTrap: (event) => {
          setRadarToast(event);
          if (radarTimeoutRef.current !== null) {
            window.clearTimeout(radarTimeoutRef.current);
          }
          radarTimeoutRef.current = window.setTimeout(() => {
            setRadarToast(null);
          }, 4200);

          if (event.isOverLimit) {
            setRadarScreenFlash(true);
            if (radarFlashTimeoutRef.current !== null) {
              window.clearTimeout(radarFlashTimeoutRef.current);
            }
            radarFlashTimeoutRef.current = window.setTimeout(() => {
              setRadarScreenFlash(false);
            }, 190);
          }
        },
        onDriverToast: (toast) => {
          setDriverToast(toast);
          if (driverToastTimeoutRef.current !== null) {
            window.clearTimeout(driverToastTimeoutRef.current);
          }
          driverToastTimeoutRef.current = window.setTimeout(() => {
            setDriverToast(null);
          }, 3000);
        },
        onWeatherChanged: (nextWeather) => {
          setWeather(nextWeather);
          try {
            window.localStorage.setItem(STORAGE_KEYS.WEATHER, nextWeather);
          } catch {
            // ignore
          }
        },
        onSatelliteTilesUpdated: () => {
          setTileVersion((v) => v + 1);
        },
        onPhaseChanged: () => {
          // Phase updates flow through telemetry snapshot
        },
      }
    );

    engineRef.current = engine;
    setLandmarkPois(engine.getLandmarkPois());

    // Support ?autostart=1 (& optional mode/spawnT/tod) for instant gameplay boot & verification
    if (params.get('autostart') === '1') {
      const requestedMode = params.get('mode');
      const mode: GameMode =
        requestedMode === 'timetrial' || requestedMode === 'freeroam' ? requestedMode : 'race';
      const spawnTParam = Number(params.get('spawnT'));
      const startT = Number.isFinite(spawnTParam) && params.has('spawnT') ? spawnTParam : 0.0015;
      engine.startMode(mode, true, startT);
    }

    return () => {
      if (zoneTimeoutRef.current !== null) window.clearTimeout(zoneTimeoutRef.current);
      if (landmarkTimeoutRef.current !== null) window.clearTimeout(landmarkTimeoutRef.current);
      if (radarTimeoutRef.current !== null) window.clearTimeout(radarTimeoutRef.current);
      if (radarFlashTimeoutRef.current !== null) window.clearTimeout(radarFlashTimeoutRef.current);
      if (driverToastTimeoutRef.current !== null) window.clearTimeout(driverToastTimeoutRef.current);
      engine.dispose();
      engineRef.current = null;
    };
  }, []);

  const handleStartMode = useCallback((mode: GameMode) => {
    setOpenModal('none');
    engineRef.current?.startMode(mode);
  }, []);

  const handleSelectVehicle = useCallback(
    (vehicleId: string) => {
      setSelectedVehicleId(vehicleId);
      try {
        window.localStorage.setItem(STORAGE_KEYS.SELECTED_VEHICLE, vehicleId);
      } catch {
        // ignore
      }
      const paintHex = selectedPaints[vehicleId] || getVehicleById(vehicleId).primaryColor;
      engineRef.current?.selectVehicle(vehicleId, paintHex);
    },
    [selectedPaints]
  );

  const handleSelectPaint = useCallback(
    (vehicleId: string, paintHex: string) => {
      setSelectedPaints((prev) => {
        const next = { ...prev, [vehicleId]: paintHex };
        try {
          window.localStorage.setItem(STORAGE_KEYS.SELECTED_PAINTS, JSON.stringify(next));
        } catch {
          // ignore
        }
        return next;
      });
      if (vehicleId === selectedVehicleId) {
        engineRef.current?.setVehiclePaint(paintHex);
      }
    },
    [selectedVehicleId]
  );

  const handleChangeTimeOfDay = useCallback((tod: TimeOfDay) => {
    setTimeOfDay(tod);
    try {
      window.localStorage.setItem(STORAGE_KEYS.TIME_OF_DAY, tod);
    } catch {
      // ignore
    }
    engineRef.current?.setTimeOfDay(tod);
  }, []);

  const handleCycleTimeOfDay = useCallback(() => {
    const next = engineRef.current?.cycleTimeOfDay();
    if (next) {
      setTimeOfDay(next);
      try {
        window.localStorage.setItem(STORAGE_KEYS.TIME_OF_DAY, next);
      } catch {
        // ignore
      }
    }
  }, []);

  const handleChangeWeather = useCallback((nextWeather: WeatherMode) => {
    setWeather(nextWeather);
    try {
      window.localStorage.setItem(STORAGE_KEYS.WEATHER, nextWeather);
    } catch {
      // ignore
    }
    engineRef.current?.setWeather(nextWeather);
  }, []);

  const handleCycleWeather = useCallback(() => {
    const next = engineRef.current?.cycleWeather();
    if (next) {
      setWeather(next);
      try {
        window.localStorage.setItem(STORAGE_KEYS.WEATHER, next);
      } catch {
        // ignore
      }
    }
  }, []);

  const handleSaveMapSettings = useCallback((next: MapSettings) => {
    setMapSettings(next);
    try {
      window.localStorage.setItem(STORAGE_KEYS.MAP_SETTINGS, JSON.stringify(next));
    } catch {
      // ignore
    }
    engineRef.current?.applyMapSettings(next);
  }, []);

  const handleSelectTrack = useCallback((nextTrack: TrackId) => {
    setSelectedTrackId(nextTrack);
    try {
      window.localStorage.setItem(STORAGE_KEYS.SELECTED_TRACK, nextTrack);
    } catch {
      // ignore
    }
    engineRef.current?.selectTrack(nextTrack);
    if (engineRef.current) {
      setLandmarkPois(engineRef.current.getLandmarkPois());
      setTileVersion((v) => v + 1);
    }
  }, []);

  const handleCycleTrack = useCallback(() => {
    const nextTrack: TrackId = selectedTrackId === 'aslanapa' ? 'kutahya' : 'aslanapa';
    handleSelectTrack(nextTrack);
  }, [selectedTrackId, handleSelectTrack]);

  const handleTouchControl = useCallback(
    <K extends keyof TouchInputState>(key: K, pressed: boolean) => {
      engineRef.current?.setTouchControl(key, pressed);
    },
    []
  );

  const selectedVehicle = useMemo(() => getVehicleById(selectedVehicleId), [selectedVehicleId]);
  const selectedTrack = useMemo(() => getTrackById(selectedTrackId), [selectedTrackId]);

  const showTouchControls =
    (telemetry.phase === 'playing' || telemetry.phase === 'countdown') &&
    openModal === 'none' &&
    (mapSettings.showTouchControls === 'on' ||
      (mapSettings.showTouchControls === 'auto' && isTouchDevice));

  return (
    <main className="relative w-full h-full overflow-hidden bg-[#0b0e14]">
      {/* Dedicated Isolated WebGL Canvas Mount — Never Re-Created on React State Changes */}
      <div ref={canvasMountRef} className="fixed inset-0 z-0 w-full h-full" />

      {/* D-240 Speed Radar Xenon Strobe Screen-Edge Flash */}
      {radarScreenFlash && (
        <div
          aria-hidden="true"
          className="fixed inset-0 z-30 pointer-events-none bg-white/35 transition-opacity duration-150"
        />
      )}

      {/* Title Screen Live 3D Showcase Overlay */}
      {telemetry.phase === 'title' && openModal === 'none' && (
        <TitleOverlay
          track={selectedTrack}
          selectedVehicle={selectedVehicle}
          selectedPaintHex={selectedPaints[selectedVehicle.id] || selectedVehicle.primaryColor}
          weather={weather}
          onStartMode={handleStartMode}
          onCycleTrack={handleCycleTrack}
          onCycleWeather={handleCycleWeather}
          onOpenGarage={() => setOpenModal('garage')}
          onOpenLeaderboard={() => setOpenModal('leaderboard')}
          onOpenSettings={() => setOpenModal('settings')}
        />
      )}

      {/* Active Driving Motorsport HUD */}
      {(telemetry.phase === 'playing' || telemetry.phase === 'countdown') && (
        <HUD
          telemetry={telemetry}
          spline={engineRef.current?.spline ?? null}
          satelliteManager={engineRef.current?.satelliteManager ?? null}
          tileVersion={tileVersion}
          landmarks={landmarkPois}
          zoneBanner={zoneBanner}
          landmarkToast={landmarkToast}
          radarToast={radarToast}
          driverToast={driverToast}
          touchControlsVisible={showTouchControls}
          onCycleCamera={() => engineRef.current?.cycleCamera()}
          onCycleTimeOfDay={handleCycleTimeOfDay}
          onCycleWeather={handleCycleWeather}
          onResetToRoad={() => engineRef.current?.resetPlayerToRoad()}
          onToggleMute={() => engineRef.current?.toggleMute()}
          onOpenSettings={() => {
            engineRef.current?.setPaused(true);
            setOpenModal('settings');
          }}
          onPause={() => engineRef.current?.setPaused(true)}
          onFinishTimeTrial={() => engineRef.current?.finishTimeTrialSession()}
        />
      )}

      {/* Responsive Mobile Touch Pedals & Steering */}
      {showTouchControls && <TouchControls onControlChange={handleTouchControl} />}

      {/* Pause Modal */}
      {telemetry.phase === 'paused' && openModal === 'none' && (
        <PauseModal
          mode={telemetry.mode}
          trackId={telemetry.trackId}
          canFinishTimeTrial={telemetry.mode === 'timetrial' && telemetry.bestLapMs !== null}
          onResume={() => engineRef.current?.setPaused(false)}
          onFinishTimeTrial={() => engineRef.current?.finishTimeTrialSession()}
          onRestart={() => engineRef.current?.startMode(telemetry.mode)}
          onOpenGarage={() => setOpenModal('garage')}
          onOpenSettings={() => setOpenModal('settings')}
          onMainMenu={() => engineRef.current?.returnToTitle()}
        />
      )}

      {/* Race Finish Results Modal */}
      {telemetry.phase === 'finished' && telemetry.finishResult && openModal === 'none' && (() => {
        const finishKey = `${telemetry.finishResult.mode}-${telemetry.finishResult.totalTimeMs}-${telemetry.finishResult.bestLapMs}`;
        return (
          <FinishModal
            result={telemetry.finishResult}
            alreadySubmitted={submittedFinishKey === finishKey}
            onMarkSubmitted={() => setSubmittedFinishKey(finishKey)}
            onPlayAgain={() => engineRef.current?.startMode(telemetry.mode)}
            onMainMenu={() => engineRef.current?.returnToTitle()}
            onOpenLeaderboard={() => setOpenModal('leaderboard')}
          />
        );
      })()}

      {/* Live 3D Showroom Garage Overlay */}
      {openModal === 'garage' && (
        <GarageMenu
          selectedVehicleId={selectedVehicleId}
          selectedPaints={selectedPaints}
          onSelectVehicle={handleSelectVehicle}
          onSelectPaint={handleSelectPaint}
          onClose={() => setOpenModal('none')}
        />
      )}

      {/* Map & Satellite Provider Settings Modal */}
      {openModal === 'settings' && (
        <SettingsModal
          settings={mapSettings}
          trackId={selectedTrackId}
          timeOfDay={timeOfDay}
          weather={weather}
          onSelectTrack={handleSelectTrack}
          onSaveSettings={handleSaveMapSettings}
          onChangeTimeOfDay={handleChangeTimeOfDay}
          onChangeWeather={handleChangeWeather}
          onClose={() => setOpenModal('none')}
        />
      )}

      {/* Leaderboard Records Modal */}
      {openModal === 'leaderboard' && (
        <LeaderboardModal
          initialMode={telemetry.mode === 'timetrial' ? 'timetrial' : 'race'}
          initialTrackId={selectedTrackId}
          onClose={() => setOpenModal('none')}
        />
      )}
    </main>
  );
}
