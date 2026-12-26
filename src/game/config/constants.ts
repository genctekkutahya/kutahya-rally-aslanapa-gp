export type GameMode = 'race' | 'timetrial' | 'freeroam';

export type GamePhase = 'title' | 'countdown' | 'playing' | 'paused' | 'finished';

export type TimeOfDay = 'noon' | 'sunset' | 'night';

export type WeatherMode = 'clear' | 'rain' | 'snow';

export type TrackId = 'aslanapa' | 'kutahya';

export const TRACK_LABELS: Record<TrackId, string> = {
  aslanapa: 'Aslanapa GP',
  kutahya: 'Kütahya Merkez GP',
};

export type CameraMode = 'chase' | 'farChase' | 'hood' | 'bumper';

export type SatelliteProvider = 'esri' | 'google_satellite' | 'google_hybrid' | 'procedural';

export interface MapSettings {
  provider: SatelliteProvider;
  googleMapsApiKey: string;
  showTouchControls: 'auto' | 'on' | 'off';
  graphicsQuality: 'high' | 'performance';
  ruralTractorTraffic: boolean;
}

export interface ZoneInfo {
  id: string;
  name: string;
  subtitle: string;
  tStart: number;
  tEnd: number;
  speedLimitKmh: number;
}

export interface MinimapActor {
  id: string;
  name: string;
  plate: string;
  x: number;
  z: number;
  heading: number;
  isPlayer: boolean;
  kind?: 'player' | 'ai' | 'tractor';
  color: string;
}

export interface RadarTrapEvent {
  speedKmh: number;
  limitKmh: number;
  isOverLimit: boolean;
  isNewRecord: boolean;
  bestSpeedKmh: number;
  highwayLabel?: string;
}

export interface TelemetrySnapshot {
  phase: GamePhase;
  mode: GameMode;
  trackId: TrackId;
  speedKmh: number;
  rpm: number;
  maxRpm: number;
  gear: string; // 'R', 'N', 'D', '1'..'6'
  nitro: number; // 0..100
  isNitroActive: boolean;
  isDrifting: boolean;
  isOffRoad: boolean;
  wrongWay: boolean;
  countdownValue: number; // 3, 2, 1, 0 (GO)
  position: number;
  totalRacers: number;
  lap: number;
  totalLaps: number;
  currentLapMs: number;
  bestLapMs: number | null;
  totalRaceMs: number;
  lastSectorDeltaMs: number | null;
  currentZone: ZoneInfo;
  gpsLat: number;
  gpsLon: number;
  elevationM: number;
  cameraMode: CameraMode;
  timeOfDay: TimeOfDay;
  weather: WeatherMode;
  isTractorCup: boolean;
  isSlipperyZone: boolean;
  isHornActive: boolean;
  isHighBeamActive: boolean;
  muted: boolean;
  vehicleId: string;
  actors: MinimapActor[];
  finishResult: RaceFinishResult | null;
}

export interface RaceFinishResult {
  mode: GameMode;
  trackId?: TrackId;
  isTractorCup?: boolean;
  vehicleId: string;
  vehicleName: string;
  position: number;
  totalRacers: number;
  totalTimeMs: number;
  bestLapMs: number;
  lapTimesMs: number[];
  standings: {
    position: number;
    name: string;
    plate: string;
    vehicleName: string;
    totalTimeMs: number;
    isPlayer: boolean;
  }[];
}

export const TOTAL_RACE_LAPS = 3;
export const DEFAULT_ROAD_WIDTH = 14.5;
export const WORLD_ORIGIN_LAT = 39.2160;
export const WORLD_ORIGIN_LON = 29.8700;
export const WORLD_BASE_ELEVATION_M = 1000;
export const SATELLITE_ZOOM = 15;
export const SATELLITE_GRID_RADIUS = 2; // 5x5 grid around Aslanapa (~4.74 km x 4.74 km)

export const CAMERA_MODE_LABELS: Record<CameraMode, string> = {
  chase: 'Chase Cam',
  farChase: 'Far Chase',
  hood: 'Hood Rally',
  bumper: 'Bumper Cam',
};

export const TIME_OF_DAY_LABELS: Record<TimeOfDay, string> = {
  noon: 'Anatolian Noon',
  sunset: 'Kütahya Sunset',
  night: 'Night Drive',
};

export const WEATHER_LABELS: Record<WeatherMode, string> = {
  clear: 'Clear Highland',
  rain: 'Anatolian Rain',
  snow: 'Kütahya Snow',
};

export const STORAGE_KEYS = {
  MAP_SETTINGS: 'kutahya_rally_map_settings_v1',
  SELECTED_VEHICLE: 'kutahya_rally_vehicle_v2',
  SELECTED_PAINTS: 'kutahya_rally_paints_v1',
  SELECTED_TRACK: 'kutahya_rally_track_v1',
  TIME_OF_DAY: 'kutahya_rally_tod_v1',
  WEATHER: 'kutahya_rally_weather_v1',
  RADAR_RECORD: 'kutahya_rally_d240_radar_best_v1',
  RADAR_RECORD_KUTAHYA: 'kutahya_rally_d650_radar_best_v1',
  LEADERBOARD: 'kutahya_rally_leaderboard_v1',
  PLAYER_NAME: 'kutahya_rally_player_name_v1',
};
