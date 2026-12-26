import {
  STORAGE_KEYS,
  TrackId,
  WORLD_BASE_ELEVATION_M,
  WORLD_ORIGIN_LAT,
  WORLD_ORIGIN_LON,
  ZoneInfo,
} from './constants';
import { KUTAHYA_MERKEZ_TRACK } from './kutahyaMerkezData';

export interface RoadControlPoint {
  x: number;
  y: number;
  z: number;
  width?: number;
  bank?: number; // radians
  hasGuardrailLeft?: boolean;
  hasGuardrailRight?: boolean;
  hasCurbs?: boolean;
}

export type SignType =
  | 'town_enter'
  | 'town_exit'
  | 'gantry_intercity'
  | 'directional_blue'
  | 'village_turnoff'
  | 'highway_shield'
  | 'speed_limit'
  | 'warning_curve_left'
  | 'warning_curve_right'
  | 'warning_winding'
  | 'warning_slippery'
  | 'school_crossing'
  | 'radar_control'
  | 'km_marker';

export interface RoadSignPlacement {
  t: number; // Normalized position [0, 1) along circuit
  side: 'left' | 'right' | 'overhead';
  offsetFromEdge?: number;
  type: SignType;
  title?: string;
  lines?: string[];
  value?: string;
}

export type LandmarkCategory = 'fuel' | 'business' | 'school' | 'monument';

export interface LandmarkDef {
  id: string;
  name: string;
  shortLabel: string;
  subtitle: string;
  category: LandmarkCategory;
  t: number;
  side: 'left' | 'right';
  offsetFromEdge: number;
  exclusionRadius: number;
  hasSchoolCrosswalk?: boolean;
}

export type AslanapaLandmarkDef = LandmarkDef;

export interface ChevronCurveRange {
  tStart: number;
  tEnd: number;
  outsideSide: 'left' | 'right';
  count: number;
}

export interface TrackDefinition {
  id: TrackId;
  name: string;
  shortName: string;
  originLat: number;
  originLon: number;
  baseElevationM: number;
  coordLabel: string;
  locationLine: string;
  settingsOriginLine: string;
  minimapTitle: string;
  freeRoamTitle: string;
  startGridLabel: string;
  pauseSubtitle: string;
  gantryTitle: string;
  gantrySubtitle: string;
  gantryHighwayCode: string;
  kmMarkerRouteCode: string;
  radarHighwayLabel: string;
  radarTrapT: number;
  radarStorageKey: string;
  slipperyZoneRange: [number, number];
  townFlattenCenter: { x: number; z: number; innerRadius: number; outerRadius: number };
  townSidewalkRanges: [number, number][];
  controlPoints: RoadControlPoint[];
  zones: ZoneInfo[];
  signs: RoadSignPlacement[];
  chevrons: ChevronCurveRange[];
  landmarks: LandmarkDef[];
}

/**
 * 6 authentic Aslanapa District Center & roadside corridor landmark complexes:
 * 3 local businesses + 3 Ministry of National Education (MEB) schools.
 */
export const ASLANAPA_LANDMARKS: AslanapaLandmarkDef[] = [
  {
    id: 'pinar-giyim',
    name: 'Pınar Giyim',
    shortLabel: 'Pınar',
    subtitle: 'Giyim Mağazası · Bay / Bayan / Çocuk',
    category: 'business',
    t: 0.0175,
    side: 'right',
    offsetFromEdge: 11.5,
    exclusionRadius: 24,
  },
  {
    id: 'aslanapa-ilkokulu',
    name: 'Aslanapa İlkokulu',
    shortLabel: 'İlkokul',
    subtitle: 'T.C. Millî Eğitim Bakanlığı · Okul Bölgesi',
    category: 'school',
    t: 0.028,
    side: 'left',
    offsetFromEdge: 19.5,
    exclusionRadius: 32,
    hasSchoolCrosswalk: true,
  },
  {
    id: 'sehit-ramazan-yel-ortaokulu',
    name: 'Şehit Ramazan Yel Ortaokulu',
    shortLabel: 'Ortaokul',
    subtitle: 'T.C. Millî Eğitim Bakanlığı · Okul Bölgesi',
    category: 'school',
    t: 0.056,
    side: 'right',
    offsetFromEdge: 20.5,
    exclusionRadius: 34,
    hasSchoolCrosswalk: true,
  },
  {
    id: 'aslanapa-anadolu-lisesi',
    name: 'Aslanapa Anadolu Lisesi',
    shortLabel: 'Lise',
    subtitle: 'T.C. Millî Eğitim Bakanlığı · Okul Bölgesi',
    category: 'school',
    t: 0.086,
    side: 'left',
    offsetFromEdge: 22.0,
    exclusionRadius: 36,
    hasSchoolCrosswalk: true,
  },
  {
    id: 'esenler-insaat',
    name: 'Esenler İnşaat',
    shortLabel: 'Esenler',
    subtitle: 'İnşaat Malzemeleri · Kum · Çimento · Tuğla',
    category: 'business',
    t: 0.122,
    side: 'right',
    offsetFromEdge: 19.0,
    exclusionRadius: 34,
  },
  {
    id: 'okumuslar-petrol',
    name: 'Okumuşlar Petrol',
    shortLabel: 'Petrol',
    subtitle: 'Akaryakıt İstasyonu · Market & Oto Yıkama',
    category: 'fuel',
    t: 0.455,
    side: 'right',
    offsetFromEdge: 17.5,
    exclusionRadius: 34,
  },
];

/**
 * 5 named real-world zones around Aslanapa & the Kütahya highland corridor.
 */
export const CIRCUIT_ZONES: ZoneInfo[] = [
  {
    id: 'aslanapa-center',
    name: 'ASLANAPA İLÇE MERKEZİ',
    subtitle: 'Başlangıç / Bitiş · Rakım 1000 m',
    tStart: 0.0,
    tEnd: 0.14,
    speedLimitKmh: 50,
  },
  {
    id: 'orenkoy-kureysler',
    name: 'ÖRENKÖY & KUREYŞLER KIRSAL ETABI',
    subtitle: 'Anadolu Yaylası & Buğday Tarlaları',
    tStart: 0.14,
    tEnd: 0.36,
    speedLimitKmh: 90,
  },
  {
    id: 'd240-highway',
    name: 'D-240 KÜTAHYA – GEDİZ KAVŞAĞI',
    subtitle: 'Yüksek Hızlı Bölünmüş Devlet Yolu',
    tStart: 0.36,
    tEnd: 0.58,
    speedLimitKmh: 110,
  },
  {
    id: 'calkoy-goynukoren',
    name: 'ÇALKÖY & GÖYNÜKÖREN VİRAJLARI',
    subtitle: 'Çam & Meşe Ormanı Dağ Etabı',
    tStart: 0.58,
    tEnd: 0.84,
    speedLimitKmh: 70,
  },
  {
    id: 'aslanapa-south',
    name: 'ASLANAPA GÜNEY GİRİŞİ',
    subtitle: 'Final Düzlüğü & İniş Etabı',
    tStart: 0.84,
    tEnd: 1.0,
    speedLimitKmh: 90,
  },
];

/**
 * Closed ~5.45 km racing circuit centered on Aslanapa District Center (0, 0, 0).
 * +X = East, -Z = North, Y = Elevation offset above 1000m base.
 * Start/Finish grid is at t = 0 near (0, 0, 0) heading North (-Z) along Aslanapa Boulevard!
 */
export const CIRCUIT_CONTROL_POINTS: RoadControlPoint[] = [
  // 1. Aslanapa İlçe Merkezi (Start/Finish straight heading North along -Z)
  { x: 0, y: 0.0, z: 45, width: 17.5 },
  { x: 0, y: 0.0, z: -135, width: 17.5 },
  { x: 18, y: 1.5, z: -320, width: 16.0, hasCurbs: true },

  // 2. Örenköy & Kureyşler Kırsal Etabı (Sweeping fast rural curves heading NE -> E)
  { x: 135, y: 5.5, z: -520, width: 14.5, bank: -0.04, hasCurbs: true },
  { x: 365, y: 11.0, z: -640, width: 14.5, bank: -0.04 },
  { x: 640, y: 15.0, z: -610, width: 14.5, bank: -0.05, hasCurbs: true },
  { x: 850, y: 12.0, z: -435, width: 14.5, bank: -0.05, hasGuardrailLeft: true },
  { x: 920, y: 8.0, z: -175, width: 15.0, hasGuardrailLeft: true },

  // 3. D-240 Kütahya – Gediz Kavşağı (Long high-speed divided highway feel heading S-SW)
  { x: 895, y: 6.5, z: 125, width: 17.0, hasGuardrailLeft: true, hasGuardrailRight: true },
  { x: 825, y: 7.0, z: 465, width: 17.5, hasGuardrailLeft: true, hasGuardrailRight: true },
  { x: 685, y: 9.0, z: 755, width: 17.0, hasGuardrailLeft: true, hasGuardrailRight: true },
  { x: 420, y: 14.0, z: 895, width: 15.5, bank: -0.06, hasCurbs: true, hasGuardrailLeft: true },

  // 4. Çalköy & Göynükören Virajları (Technical highland hairpins climbing West & North-West)
  { x: 110, y: 22.0, z: 865, width: 14.0, bank: -0.05, hasCurbs: true, hasGuardrailLeft: true },
  { x: -165, y: 29.0, z: 730, width: 13.8, bank: 0.06, hasCurbs: true, hasGuardrailRight: true },
  { x: -340, y: 34.0, z: 875, width: 13.8, bank: -0.07, hasCurbs: true, hasGuardrailLeft: true },
  { x: -615, y: 38.0, z: 790, width: 13.8, bank: -0.06, hasCurbs: true, hasGuardrailLeft: true },
  { x: -755, y: 32.0, z: 545, width: 14.0, bank: -0.05, hasCurbs: true, hasGuardrailLeft: true },
  { x: -630, y: 24.0, z: 335, width: 14.0, bank: 0.06, hasCurbs: true, hasGuardrailRight: true },
  { x: -735, y: 18.0, z: 105, width: 14.2, bank: -0.06, hasCurbs: true, hasGuardrailLeft: true },

  // 5. Aslanapa Güney Girişi (Sweeping descent back into Aslanapa Center)
  { x: -575, y: 11.0, z: -120, width: 14.8, bank: -0.04, hasCurbs: true },
  { x: -340, y: 5.0, z: -30, width: 15.2, bank: 0.04, hasCurbs: true },
  { x: -175, y: 2.0, z: 185, width: 16.0, bank: -0.04, hasCurbs: true },
  { x: -42, y: 0.5, z: 225, width: 17.0, hasCurbs: true },
];

/**
 * Authentic Turkish Karayolları Genel Müdürlüğü (KGM) road signage placements.
 */
export const ROAD_SIGN_PLACEMENTS: RoadSignPlacement[] = [
  // Aslanapa Start/Finish Area (visible right from the Title Showcase & Start Grid!)
  {
    t: 0.0055,
    side: 'right',
    offsetFromEdge: 2.8,
    type: 'town_enter',
    title: 'ASLANAPA',
    lines: ['Nüfus: 2.388', 'Rakım: 1000 m'],
  },
  {
    t: 0.0065,
    side: 'left',
    offsetFromEdge: 2.8,
    type: 'speed_limit',
    value: '50',
  },
  // School Zone 1: Aslanapa İlkokulu (t = 0.028 left)
  {
    t: 0.0235,
    side: 'left',
    offsetFromEdge: 2.6,
    type: 'school_crossing',
  },
  {
    t: 0.0252,
    side: 'left',
    offsetFromEdge: 2.6,
    type: 'speed_limit',
    value: '30',
  },
  {
    t: 0.045,
    side: 'overhead',
    type: 'gantry_intercity',
    lines: ['↑ KÜTAHYA  39', '← ÇAVDARHİSAR  27', '→ ALTINTAŞ  32'],
  },
  // School Zone 2: Şehit Ramazan Yel Ortaokulu (t = 0.056 right)
  {
    t: 0.0512,
    side: 'right',
    offsetFromEdge: 2.8,
    type: 'school_crossing',
  },
  {
    t: 0.0528,
    side: 'right',
    offsetFromEdge: 2.8,
    type: 'speed_limit',
    value: '30',
  },
  {
    t: 0.068,
    side: 'right',
    offsetFromEdge: 3.2,
    type: 'highway_shield',
    value: '43-51',
  },
  // School Zone 3: Aslanapa Anadolu Lisesi (t = 0.086 left)
  {
    t: 0.0808,
    side: 'left',
    offsetFromEdge: 2.8,
    type: 'school_crossing',
  },
  {
    t: 0.0825,
    side: 'left',
    offsetFromEdge: 2.8,
    type: 'speed_limit',
    value: '30',
  },
  {
    t: 0.112,
    side: 'right',
    offsetFromEdge: 3.2,
    type: 'town_exit',
    title: 'ASLANAPA',
  },

  // Örenköy & Kureyşler Rural Stage
  {
    t: 0.145,
    side: 'right',
    offsetFromEdge: 3.0,
    type: 'speed_limit',
    value: '90',
  },
  {
    t: 0.165,
    side: 'right',
    offsetFromEdge: 3.4,
    type: 'village_turnoff',
    lines: ['ÖRENKÖY  4 →', 'KUREYŞLER  6 →'],
  },
  {
    t: 0.195,
    side: 'right',
    offsetFromEdge: 2.8,
    type: 'km_marker',
    value: 'KM 1',
  },
  {
    t: 0.255,
    side: 'right',
    offsetFromEdge: 3.0,
    type: 'warning_curve_right',
  },
  {
    t: 0.305,
    side: 'right',
    offsetFromEdge: 3.4,
    type: 'village_turnoff',
    lines: ['ASLIHANLAR  5 →', 'BAYAT  7 →'],
  },

  // D-240 Kütahya – Gediz Highway Straight
  {
    t: 0.365,
    side: 'overhead',
    type: 'gantry_intercity',
    lines: ['↑ GEDİZ  60', '↑ KÜTAHYA  39', '→ TAVŞANLI  86'],
  },
  {
    t: 0.382,
    side: 'right',
    offsetFromEdge: 3.2,
    type: 'highway_shield',
    value: 'D-240',
  },
  {
    t: 0.395,
    side: 'right',
    offsetFromEdge: 3.0,
    type: 'speed_limit',
    value: '110',
  },
  {
    t: 0.415,
    side: 'right',
    offsetFromEdge: 2.8,
    type: 'km_marker',
    value: 'KM 2',
  },
  {
    t: 0.465,
    side: 'right',
    offsetFromEdge: 3.4,
    type: 'radar_control',
    lines: ['RADAR', 'KONTROL'],
  },
  {
    t: 0.525,
    side: 'right',
    offsetFromEdge: 3.6,
    type: 'directional_blue',
    lines: ['↑ GEDİZ  58', '← ÇALKÖY  8', '← GÖYNÜKÖREN  9'],
  },

  // Çalköy & Göynükören Highland Hairpins
  {
    t: 0.585,
    side: 'right',
    offsetFromEdge: 3.0,
    type: 'speed_limit',
    value: '70',
  },
  {
    t: 0.598,
    side: 'right',
    offsetFromEdge: 3.0,
    type: 'warning_winding',
  },
  {
    t: 0.615,
    side: 'right',
    offsetFromEdge: 2.8,
    type: 'km_marker',
    value: 'KM 3',
  },
  {
    t: 0.648,
    side: 'right',
    offsetFromEdge: 3.4,
    type: 'village_turnoff',
    lines: ['ÇALKÖY  8 ←', 'GÖYNÜKÖREN  9 ←'],
  },
  {
    t: 0.695,
    side: 'right',
    offsetFromEdge: 3.0,
    type: 'warning_slippery',
    lines: ['DİKKAT', 'KAYGAN YOL'],
  },
  {
    t: 0.742,
    side: 'right',
    offsetFromEdge: 3.0,
    type: 'warning_curve_left',
  },
  {
    t: 0.795,
    side: 'right',
    offsetFromEdge: 2.8,
    type: 'km_marker',
    value: 'KM 4',
  },

  // Aslanapa South Approach
  {
    t: 0.852,
    side: 'right',
    offsetFromEdge: 3.6,
    type: 'directional_blue',
    lines: ['↑ ASLANAPA MERKEZ  2 km', '↑ KÜTAHYA  39', '← ÇAVDARHİSAR  27'],
  },
  {
    t: 0.895,
    side: 'right',
    offsetFromEdge: 3.0,
    type: 'speed_limit',
    value: '70',
  },
  {
    t: 0.935,
    side: 'right',
    offsetFromEdge: 2.8,
    type: 'km_marker',
    value: 'KM 5',
  },
  {
    t: 0.968,
    side: 'right',
    offsetFromEdge: 3.2,
    type: 'town_enter',
    title: 'ASLANAPA',
    lines: ['Nüfus: 2.388', 'Rakım: 1000 m'],
  },
  {
    t: 0.978,
    side: 'left',
    offsetFromEdge: 3.2,
    type: 'speed_limit',
    value: '50',
  },
];

/**
 * Curve sections where reflective red-white chevron boards are automatically placed on the outside edge.
 */
export const CHEVRON_CURVE_RANGES: ChevronCurveRange[] = [
  { tStart: 0.24, tEnd: 0.29, outsideSide: 'left', count: 5 },
  { tStart: 0.54, tEnd: 0.585, outsideSide: 'left', count: 5 },
  { tStart: 0.655, tEnd: 0.70, outsideSide: 'right', count: 5 },
  { tStart: 0.71, tEnd: 0.765, outsideSide: 'left', count: 6 },
  { tStart: 0.785, tEnd: 0.825, outsideSide: 'right', count: 5 },
  { tStart: 0.885, tEnd: 0.925, outsideSide: 'right', count: 4 },
];

export const ASLANAPA_TRACK: TrackDefinition = {
  id: 'aslanapa',
  name: 'ASLANAPA GP',
  shortName: 'Aslanapa GP',
  originLat: WORLD_ORIGIN_LAT,
  originLon: WORLD_ORIGIN_LON,
  baseElevationM: WORLD_BASE_ELEVATION_M,
  coordLabel: '39.2160° N · 29.8700° E · 1000m',
  locationLine: 'Kütahya Province, Türkiye · 5.5 km Highland Circuit',
  settingsOriginLine: 'Origin Anchor: Aslanapa District Center (39.2160° N, 29.8700° E · 1000m)',
  minimapTitle: 'ASLANAPA · KÜTAHYA',
  freeRoamTitle: 'Kütahya · Aslanapa',
  startGridLabel: 'ASLANAPA İLÇE MERKEZİ · START GRID',
  pauseSubtitle: 'Aslanapa GP · Kütahya',
  gantryTitle: 'KÜTAHYA RALLY · ASLANAPA GP',
  gantrySubtitle: 'BAŞLANGIÇ / BİTİŞ  •  ASLANAPA İLÇE MERKEZİ  •  1000m',
  gantryHighwayCode: 'D-240',
  kmMarkerRouteCode: '43-51',
  radarHighwayLabel: 'D-240',
  radarTrapT: 0.472,
  radarStorageKey: STORAGE_KEYS.RADAR_RECORD,
  slipperyZoneRange: [0.58, 0.84],
  townFlattenCenter: { x: 0, z: -55, innerRadius: 125, outerRadius: 260 },
  townSidewalkRanges: [
    [0, 0.072],
    [0.968, 1.0],
  ],
  controlPoints: CIRCUIT_CONTROL_POINTS,
  zones: CIRCUIT_ZONES,
  signs: ROAD_SIGN_PLACEMENTS,
  chevrons: CHEVRON_CURVE_RANGES,
  landmarks: ASLANAPA_LANDMARKS,
};

export { KUTAHYA_MERKEZ_TRACK };

export const TRACKS: TrackDefinition[] = [ASLANAPA_TRACK, KUTAHYA_MERKEZ_TRACK];

export function getTrackById(id: TrackId): TrackDefinition {
  return id === 'kutahya' ? KUTAHYA_MERKEZ_TRACK : ASLANAPA_TRACK;
}

export function getZoneForT(t: number, zones: ZoneInfo[] = CIRCUIT_ZONES): ZoneInfo {
  const norm = ((t % 1) + 1) % 1;
  for (const zone of zones) {
    if (norm >= zone.tStart && norm < zone.tEnd) {
      return zone;
    }
  }
  return zones[0];
}
