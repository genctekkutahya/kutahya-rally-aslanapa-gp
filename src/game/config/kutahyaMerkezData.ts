import { STORAGE_KEYS, ZoneInfo } from './constants';
import type {
  ChevronCurveRange,
  LandmarkDef,
  RoadControlPoint,
  RoadSignPlacement,
  TrackDefinition,
} from './kutahyaGeoData';

/**
 * 6 authentic Kütahya City Center & Hisar corridor landmark complexes:
 * Çinili Vazo (Zafer Meydanı), Tarihi Kütahya Lisesi (1890), Çiniciler Çarşısı,
 * Dumlupınar Üniversitesi (DPÜ) Taç Kapı, Çinikent Akaryakıt (D-650), and Kütahya Kalesi (Hisar).
 */
export const KUTAHYA_LANDMARKS: LandmarkDef[] = [
  {
    id: 'cinili-vazo',
    name: 'Kütahya Çinili Vazo',
    shortLabel: 'Çinili Vazo',
    subtitle: 'Zafer Meydanı · Kütahya Simgesi Çini Anıt',
    category: 'monument',
    t: 0.011,
    side: 'right',
    offsetFromEdge: 13.5,
    exclusionRadius: 26,
  },
  {
    id: 'kutahya-lisesi',
    name: 'Tarihi Kütahya Lisesi',
    shortLabel: 'Kütahya Lisesi',
    subtitle: '1890 Taş Mektep · T.C. Millî Eğitim Bakanlığı',
    category: 'school',
    t: 0.048,
    side: 'left',
    offsetFromEdge: 20.5,
    exclusionRadius: 34,
    hasSchoolCrosswalk: true,
  },
  {
    id: 'ciniciler-carsisi',
    name: 'Kütahya Çiniciler Çarşısı',
    shortLabel: 'Çiniciler',
    subtitle: 'El İşçiliği Çini & Porselen Atölyeleri',
    category: 'business',
    t: 0.215,
    side: 'right',
    offsetFromEdge: 20.0,
    exclusionRadius: 36,
  },
  {
    id: 'dpu-kampus',
    name: 'Dumlupınar Üniversitesi (DPÜ)',
    shortLabel: 'DPÜ Kampüs',
    subtitle: 'Evliya Çelebi Yerleşkesi · Tarihi Taç Kapı',
    category: 'school',
    t: 0.405,
    side: 'right',
    offsetFromEdge: 22.0,
    exclusionRadius: 38,
    hasSchoolCrosswalk: true,
  },
  {
    id: 'otogar-petrol',
    name: 'Çinikent Akaryakıt',
    shortLabel: 'Çinikent Petrol',
    subtitle: 'D-650 Çevreyolu İstasyonu · 7/24 Açık',
    category: 'fuel',
    t: 0.505,
    side: 'right',
    offsetFromEdge: 18.5,
    exclusionRadius: 34,
  },
  {
    id: 'kutahya-kalesi',
    name: 'Kütahya Kalesi (Hisar)',
    shortLabel: 'Hisar Kalesi',
    subtitle: '72 Burçlu Tarihi Kale & Döner Gazino · 1016 m',
    category: 'monument',
    t: 0.725,
    side: 'left',
    offsetFromEdge: 25.0,
    exclusionRadius: 44,
  },
];

/**
 * 5 named real-world zones across Kütahya City Center, D-650 Ring Road, Hisar Fortress, and Germiyan Old Town.
 */
export const KUTAHYA_ZONES: ZoneInfo[] = [
  {
    id: 'zafer-meydani',
    name: 'ZAFER MEYDANI & ATATÜRK BULVARI',
    subtitle: 'Çinili Vazo · Valilik Meydanı · Rakım 970 m',
    tStart: 0.0,
    tEnd: 0.16,
    speedLimitKmh: 50,
  },
  {
    id: 'ciniciler-eskisehir',
    name: 'ÇİNİCİLER ÇARŞISI & ESKİŞEHİR YOLU',
    subtitle: 'Kütahya Çini ve Porselen Bulvarı',
    tStart: 0.16,
    tEnd: 0.35,
    speedLimitKmh: 90,
  },
  {
    id: 'd650-dpu-cevreyolu',
    name: 'D-650 ÇEVREYOLU & DPÜ ETABI',
    subtitle: 'Afyon – Eskişehir Bölünmüş Devlet Yolu',
    tStart: 0.35,
    tEnd: 0.58,
    speedLimitKmh: 110,
  },
  {
    id: 'kutahya-kalesi-hisar',
    name: 'KÜTAHYA KALESİ (HİSAR TEPE) VİRAJLARI',
    subtitle: '72 Burçlu Tarihi Kale & Çamlık Tırmanışı',
    tStart: 0.58,
    tEnd: 0.84,
    speedLimitKmh: 60,
  },
  {
    id: 'germiyan-ulu-camii',
    name: 'GERMİYAN SOKAĞI & ULU CAMİİ İNİŞİ',
    subtitle: 'Tarihi Kütahya Konakları & Zafer Meydanı Finali',
    tStart: 0.84,
    tEnd: 1.0,
    speedLimitKmh: 50,
  },
];

/**
 * Closed ~6.1 km counter-clockwise city racing circuit anchored at Kütahya Zafer Meydanı (39.4200° N, 29.9850° E).
 * +X = East, -Z = North, Y = Elevation offset above 970m base.
 */
export const KUTAHYA_CONTROL_POINTS: RoadControlPoint[] = [
  // 1. Zafer Meydanı & Atatürk Bulvarı (Start/Finish heading North along -Z, then curving ENE)
  { x: 0, y: 0.0, z: 55, width: 18.0 },
  { x: 0, y: 0.0, z: -135, width: 18.0 },
  { x: 115, y: 1.5, z: -315, width: 17.0, bank: -0.03, hasCurbs: true },
  { x: 345, y: 3.5, z: -435, width: 16.5, bank: -0.04, hasCurbs: true },

  // 2. Çiniciler Çarşısı & Eskişehir Yolu (Fast ceramic boulevard sweeping NE -> N)
  { x: 625, y: 6.0, z: -505, width: 16.0, bank: -0.04 },
  { x: 855, y: 8.5, z: -645, width: 16.0, bank: 0.05, hasCurbs: true, hasGuardrailRight: true },
  { x: 785, y: 9.0, z: -865, width: 16.5, bank: 0.05, hasCurbs: true, hasGuardrailRight: true },

  // 3. D-650 Çevreyolu & DPÜ Kampüs Etabı (1.2 km flat-out divided northern ring road heading West)
  { x: 475, y: 7.0, z: -925, width: 18.0, hasGuardrailLeft: true, hasGuardrailRight: true },
  { x: 95, y: 5.5, z: -895, width: 18.0, hasGuardrailLeft: true, hasGuardrailRight: true },
  { x: -310, y: 6.5, z: -865, width: 18.0, hasGuardrailLeft: true, hasGuardrailRight: true },
  { x: -665, y: 10.5, z: -745, width: 16.5, bank: 0.05, hasCurbs: true, hasGuardrailRight: true },

  // 4. Kütahya Kalesi (Hisar Tepe) Virajları (Forested fortress climb on SW ridge up to +46m / 1016m ASL!)
  { x: -865, y: 20.0, z: -455, width: 14.5, bank: 0.05, hasCurbs: true, hasGuardrailRight: true },
  { x: -745, y: 30.0, z: -165, width: 14.0, bank: -0.06, hasCurbs: true, hasGuardrailLeft: true },
  { x: -895, y: 40.0, z: 135, width: 13.8, bank: 0.07, hasCurbs: true, hasGuardrailRight: true },
  { x: -765, y: 46.0, z: 465, width: 14.0, bank: 0.06, hasCurbs: true, hasGuardrailRight: true },
  { x: -535, y: 38.0, z: 745, width: 14.2, bank: 0.05, hasCurbs: true, hasGuardrailRight: true },

  // 5. Germiyan Sokağı & Ulu Camii İnişi (Historic mansion quarter descent back to Zafer Meydanı)
  { x: -265, y: 25.0, z: 835, width: 14.8, bank: 0.05, hasCurbs: true, hasGuardrailRight: true },
  { x: 15, y: 14.0, z: 735, width: 15.2, bank: 0.04, hasCurbs: true },
  { x: 135, y: 6.5, z: 505, width: 16.0, bank: 0.04, hasCurbs: true },
  { x: 32, y: 1.2, z: 265, width: 17.2, hasCurbs: true },
];

/**
 * 24 authentic Turkish KGM road signage placements for Kütahya Merkez GP.
 */
export const KUTAHYA_ROAD_SIGNS: RoadSignPlacement[] = [
  // Zafer Meydanı Start/Finish Area
  {
    t: 0.005,
    side: 'right',
    offsetFromEdge: 2.8,
    type: 'town_enter',
    title: 'KÜTAHYA',
    lines: ['Nüfus: 275.111', 'Rakım: 970 m'],
  },
  {
    t: 0.006,
    side: 'left',
    offsetFromEdge: 2.8,
    type: 'speed_limit',
    value: '50',
  },
  // School Zone 1: Tarihi Kütahya Lisesi (t = 0.048 left)
  {
    t: 0.042,
    side: 'left',
    offsetFromEdge: 2.6,
    type: 'school_crossing',
  },
  {
    t: 0.044,
    side: 'left',
    offsetFromEdge: 2.6,
    type: 'speed_limit',
    value: '30',
  },
  {
    t: 0.095,
    side: 'overhead',
    type: 'gantry_intercity',
    lines: ['↑ ESKİŞEHİR  78', '← TAVŞANLI  51', '→ AFYONKARAHİSAR  95'],
  },
  {
    t: 0.145,
    side: 'right',
    offsetFromEdge: 3.0,
    type: 'km_marker',
    value: 'KM 1',
  },

  // Çiniciler Çarşısı & Eskişehir Yolu
  {
    t: 0.168,
    side: 'right',
    offsetFromEdge: 3.0,
    type: 'speed_limit',
    value: '90',
  },
  {
    t: 0.195,
    side: 'right',
    offsetFromEdge: 3.4,
    type: 'directional_blue',
    lines: ['→ ÇİNİCİLER ÇARŞISI', '↑ ESKİŞEHİR  76', '← D-650 ÇEVREYOLU'],
  },
  {
    t: 0.275,
    side: 'right',
    offsetFromEdge: 3.0,
    type: 'warning_curve_left',
  },
  {
    t: 0.305,
    side: 'right',
    offsetFromEdge: 2.8,
    type: 'km_marker',
    value: 'KM 2',
  },

  // D-650 Çevreyolu & DPÜ Etabı
  {
    t: 0.358,
    side: 'overhead',
    type: 'gantry_intercity',
    lines: ['↑ TAVŞANLI  51', '← DPÜ KAMPÜS  2', '← YONCALI  16'],
  },
  {
    t: 0.375,
    side: 'right',
    offsetFromEdge: 3.2,
    type: 'highway_shield',
    value: 'D-650',
  },
  {
    t: 0.388,
    side: 'right',
    offsetFromEdge: 3.0,
    type: 'speed_limit',
    value: '110',
  },
  // University crossing before DPÜ Taç Kapı (t = 0.405 right)
  {
    t: 0.398,
    side: 'right',
    offsetFromEdge: 2.8,
    type: 'school_crossing',
  },
  {
    t: 0.465,
    side: 'right',
    offsetFromEdge: 3.4,
    type: 'radar_control',
    lines: ['RADAR', 'KONTROL'],
  },
  {
    t: 0.488,
    side: 'right',
    offsetFromEdge: 2.8,
    type: 'km_marker',
    value: 'KM 3',
  },
  {
    t: 0.548,
    side: 'right',
    offsetFromEdge: 3.6,
    type: 'directional_blue',
    lines: ['← KÜTAHYA KALESİ (HİSAR)', '↑ ASLANAPA  39', '→ YONCALI KAPLICA  15'],
  },

  // Kütahya Kalesi (Hisar Tepe) Virajları
  {
    t: 0.592,
    side: 'right',
    offsetFromEdge: 3.0,
    type: 'speed_limit',
    value: '60',
  },
  {
    t: 0.608,
    side: 'right',
    offsetFromEdge: 3.0,
    type: 'warning_winding',
  },
  {
    t: 0.655,
    side: 'right',
    offsetFromEdge: 2.8,
    type: 'km_marker',
    value: 'KM 4',
  },
  {
    t: 0.695,
    side: 'right',
    offsetFromEdge: 3.0,
    type: 'warning_slippery',
    lines: ['DİKKAT', 'KAYGAN YOL'],
  },
  {
    t: 0.815,
    side: 'right',
    offsetFromEdge: 2.8,
    type: 'km_marker',
    value: 'KM 5',
  },

  // Germiyan Sokağı & Ulu Camii İnişi
  {
    t: 0.855,
    side: 'right',
    offsetFromEdge: 3.6,
    type: 'directional_blue',
    lines: ['↑ ZAFER MEYDANI  1 km', '← GERMİYAN SOKAĞI', '← ULU CAMİİ'],
  },
  {
    t: 0.945,
    side: 'right',
    offsetFromEdge: 2.8,
    type: 'km_marker',
    value: 'KM 6',
  },
];

export const KUTAHYA_CHEVRONS: ChevronCurveRange[] = [
  { tStart: 0.255, tEnd: 0.325, outsideSide: 'right', count: 6 },
  { tStart: 0.555, tEnd: 0.605, outsideSide: 'right', count: 5 },
  { tStart: 0.635, tEnd: 0.68, outsideSide: 'left', count: 5 },
  { tStart: 0.695, tEnd: 0.75, outsideSide: 'right', count: 6 },
  { tStart: 0.785, tEnd: 0.835, outsideSide: 'right', count: 5 },
  { tStart: 0.885, tEnd: 0.925, outsideSide: 'right', count: 4 },
];

export const KUTAHYA_MERKEZ_TRACK: TrackDefinition = {
  id: 'kutahya',
  name: 'KÜTAHYA MERKEZ GP',
  shortName: 'Kütahya Merkez',
  originLat: 39.4200,
  originLon: 29.9850,
  baseElevationM: 970,
  coordLabel: '39.4200° N · 29.9850° E · 970m',
  locationLine: 'Zafer Meydanı · Kütahya Kalesi & D-650 · 6.1 km Şehir Pisti',
  settingsOriginLine:
    'Origin Anchor: Kütahya Zafer Meydanı & Çinili Vazo (39.4200° N, 29.9850° E · 970m)',
  minimapTitle: 'KÜTAHYA MERKEZ · 43',
  freeRoamTitle: 'Kütahya Merkez · 43',
  startGridLabel: 'ZAFER MEYDANI · ÇİNİLİ VAZO · START GRID',
  pauseSubtitle: 'Kütahya Merkez GP · 43',
  gantryTitle: 'KÜTAHYA RALLY · KÜTAHYA MERKEZ GP',
  gantrySubtitle: 'BAŞLANGIÇ / BİTİŞ  •  ZAFER MEYDANI & ÇİNİLİ VAZO  •  970m',
  gantryHighwayCode: 'D-650',
  kmMarkerRouteCode: '43-01',
  radarHighwayLabel: 'D-650',
  radarTrapT: 0.472,
  radarStorageKey: STORAGE_KEYS.RADAR_RECORD_KUTAHYA,
  slipperyZoneRange: [0.58, 0.84],
  townFlattenCenter: { x: 0, z: -45, innerRadius: 145, outerRadius: 295 },
  townSidewalkRanges: [
    [0, 0.12],
    [0.88, 1.0],
  ],
  controlPoints: KUTAHYA_CONTROL_POINTS,
  zones: KUTAHYA_ZONES,
  signs: KUTAHYA_ROAD_SIGNS,
  chevrons: KUTAHYA_CHEVRONS,
  landmarks: KUTAHYA_LANDMARKS,
};
