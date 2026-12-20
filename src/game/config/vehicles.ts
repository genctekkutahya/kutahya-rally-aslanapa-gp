export type VehicleArchetype =
  | 'togg_t10x'
  | 'mercedes_s_class'
  | 'bmw_m_sedan'
  | 'tesla_model_y'
  | 'tofas_dogan_slx'
  | 'tofas_sahin'
  | 'anadolu_tractor';

export type VehicleSoundProfile =
  | 'electric'
  | 'v8_luxury'
  | 'inline6_turbo'
  | 'carb_rwd'
  | 'vintage_4cyl'
  | 'diesel_tractor';

export interface PaintPreset {
  id: string;
  name: string;
  hex: string;
}

export interface VehicleStats {
  speed: number; // 0..100 display
  torque: number;
  handling: number;
  offRoad: number;
}

export interface VehiclePhysicsConfig {
  maxSpeedKmh: number;
  nitroBonusKmh: number;
  accelForce: number;
  brakeForce: number;
  reverseMaxKmh: number;
  steerRate: number;
  gripNormal: number;
  gripDrift: number;
  offRoadGrip: number;
  offRoadDrag: number;
  nitroDrainPerSec: number;
  nitroRechargePerSec: number;
  bodyRollFactor: number;
  pitchFactor: number;
  wheelRadius: number;
  rearWheelRadius?: number;
  wheelBase: number;
  trackWidth: number;
  rideHeight: number;
  maxRpm: number;
  isElectric?: boolean;
  isDieselTractor?: boolean;
  isAwd?: boolean;
  gearRatios: number[]; // Speed thresholds km/h for gears 1..6
}

export interface VehicleSpec {
  id: string;
  name: string;
  tagline: string;
  category: string;
  archetype: VehicleArchetype;
  soundProfile: VehicleSoundProfile;
  plate: string;
  primaryColor: string;
  secondaryColor: string;
  accentColor: string;
  rimColor: string;
  paintPresets: PaintPreset[];
  stats: VehicleStats;
  physics: VehiclePhysicsConfig;
}

export interface AIRivalSpec {
  id: string;
  name: string;
  plate: string;
  vehicleId: string;
  primaryColor: string;
  accentColor: string;
  skillFactor: number;
  laneOffset: number;
  aggression: number;
}

export const VEHICLES: VehicleSpec[] = [
  {
    id: 'togg-t10x',
    name: 'TOGG T10X',
    tagline:
      'Türkiye’nin elektrikli C-SUV gururu. Anında elektrikli tork, AWD yol tutuşu ve D-240 düzlüğünde sessiz yüksek hız.',
    category: 'Elektrikli AWD C-SUV',
    archetype: 'togg_t10x',
    soundProfile: 'electric',
    plate: '43 TOG 23',
    primaryColor: '#1b3b6f',
    secondaryColor: '#0f172a',
    accentColor: '#e2e8f0',
    rimColor: '#cbd5e1',
    paintPresets: [
      { id: 'gemlik', name: 'Gemlik Mavisi', hex: '#1b3b6f' },
      { id: 'anadolu', name: 'Anadolu Kırmızısı', hex: '#9e1b22' },
      { id: 'pamukkale', name: 'Pamukkale Beyazı', hex: '#f1f5f9' },
      { id: 'kapadokya', name: 'Kapadokya Beji', hex: '#c9b89e' },
      { id: 'kula', name: 'Kula Grisi', hex: '#525866' },
      { id: 'oltu', name: 'Oltu Siyahı', hex: '#14161a' },
    ],
    stats: {
      speed: 94,
      torque: 97,
      handling: 91,
      offRoad: 72,
    },
    physics: {
      maxSpeedKmh: 244,
      nitroBonusKmh: 46,
      accelForce: 34.5,
      brakeForce: 52,
      reverseMaxKmh: 52,
      steerRate: 2.38,
      gripNormal: 9.4,
      gripDrift: 2.85,
      offRoadGrip: 5.8,
      offRoadDrag: 0.62,
      nitroDrainPerSec: 25,
      nitroRechargePerSec: 11.0,
      bodyRollFactor: 0.068,
      pitchFactor: 0.036,
      wheelRadius: 0.365,
      wheelBase: 2.89,
      trackWidth: 1.63,
      rideHeight: 0.21,
      maxRpm: 12000,
      isElectric: true,
      isAwd: true,
      gearRatios: [0, 60, 110, 155, 195, 230, 295],
    },
  },
  {
    id: 'mercedes-s580',
    name: 'MERCEDES-BENZ S 580',
    tagline:
      'Alman lüksünün amiral gemisi W223. Kaput üstü dik yıldız logosu, V8 Biturbo pürüzsüz güç ve 4MATIC ıslak/karlı zemin dengesi.',
    category: 'V8 Biturbo 4MATIC Lüks Sedan',
    archetype: 'mercedes_s_class',
    soundProfile: 'v8_luxury',
    plate: '43 MER 580',
    primaryColor: '#11151c',
    secondaryColor: '#0f172a',
    accentColor: '#e2e8f0',
    rimColor: '#dce3ec',
    paintPresets: [
      { id: 'obsidyen', name: 'Obsidyen Siyahı', hex: '#11151c' },
      { id: 'elmas-beyaz', name: 'Elmas Beyazı', hex: '#f4f6f8' },
      { id: 'selenit', name: 'Selenit Grisi', hex: '#59616e' },
      { id: 'zumrut', name: 'Zümrüt Yeşili', hex: '#0d3b2e' },
      { id: 'nautik-mavi', name: 'Nautik Mavisi', hex: '#162c4e' },
      { id: 'rubellit', name: 'Rubellit Bordo', hex: '#4f1524' },
    ],
    stats: {
      speed: 96,
      torque: 94,
      handling: 89,
      offRoad: 68,
    },
    physics: {
      maxSpeedKmh: 256,
      nitroBonusKmh: 46,
      accelForce: 34.8,
      brakeForce: 54,
      reverseMaxKmh: 54,
      steerRate: 2.34,
      gripNormal: 9.6,
      gripDrift: 3.1,
      offRoadGrip: 5.9,
      offRoadDrag: 0.64,
      nitroDrainPerSec: 24,
      nitroRechargePerSec: 11.2,
      bodyRollFactor: 0.055,
      pitchFactor: 0.032,
      wheelRadius: 0.36,
      wheelBase: 3.06,
      trackWidth: 1.66,
      rideHeight: 0.19,
      maxRpm: 7000,
      isAwd: true,
      gearRatios: [0, 56, 102, 148, 192, 232, 305],
    },
  },
  {
    id: 'bmw-m3-comp',
    name: 'BMW M3 COMPETITION',
    tagline:
      'İkonik dikey M böbrek ızgara, mavi-beyaz Bavyera logosu, karbon tavan, dörtlü egzoz ve yüksek devirli TwinPower Turbo çevikliği.',
    category: '3.0L Twin-Turbo Spor Sedan',
    archetype: 'bmw_m_sedan',
    soundProfile: 'inline6_turbo',
    plate: '43 BMW 043',
    primaryColor: '#0e6b48',
    secondaryColor: '#0f131a',
    accentColor: '#e2e8f0',
    rimColor: '#1e242d',
    paintPresets: [
      { id: 'isle-of-man', name: 'Isle of Man Yeşili', hex: '#0e6b48' },
      { id: 'marina-bay', name: 'Marina Bay Mavisi', hex: '#16459e' },
      { id: 'sao-paulo', name: 'Sao Paulo Sarısı', hex: '#d8df20' },
      { id: 'toronto-red', name: 'Toronto Kırmızısı', hex: '#c8231c' },
      { id: 'brooklyn-grey', name: 'Brooklyn Grisi', hex: '#7c848d' },
      { id: 'sapphire-black', name: 'Safir Siyahı', hex: '#12151b' },
    ],
    stats: {
      speed: 99,
      torque: 95,
      handling: 98,
      offRoad: 52,
    },
    physics: {
      maxSpeedKmh: 268,
      nitroBonusKmh: 48,
      accelForce: 36.2,
      brakeForce: 56,
      reverseMaxKmh: 54,
      steerRate: 2.66,
      gripNormal: 9.2,
      gripDrift: 2.05,
      offRoadGrip: 4.8,
      offRoadDrag: 0.78,
      nitroDrainPerSec: 25,
      nitroRechargePerSec: 12.2,
      bodyRollFactor: 0.058,
      pitchFactor: 0.034,
      wheelRadius: 0.35,
      wheelBase: 2.86,
      trackWidth: 1.65,
      rideHeight: 0.17,
      maxRpm: 7600,
      gearRatios: [0, 58, 105, 152, 198, 240, 318],
    },
  },
  {
    id: 'tesla-model-y',
    name: 'TESLA MODEL Y PERF.',
    tagline:
      'Çift motorlu AWD elektrikli fastback SUV. Panoramik cam tavan, 21 inç Überturbine jantlar ve nefes kesen anlık ivmelenme.',
    category: 'Dual-Motor AWD Elektrikli SUV',
    archetype: 'tesla_model_y',
    soundProfile: 'electric',
    plate: '43 TSL 099',
    primaryColor: '#f1f5f9',
    secondaryColor: '#0f172a',
    accentColor: '#1e293b',
    rimColor: '#272e3a',
    paintPresets: [
      { id: 'pearl-white', name: 'İnci Beyazı', hex: '#f1f5f9' },
      { id: 'ultra-red', name: 'Ultra Kırmızı', hex: '#b31422' },
      { id: 'quicksilver', name: 'Quicksilver Gümüş', hex: '#8b939e' },
      { id: 'deep-blue', name: 'Derin Mavi Metalik', hex: '#183a7a' },
      { id: 'midnight-cherry', name: 'Gece Yarısı Kiraz', hex: '#491220' },
      { id: 'solid-black', name: 'Solid Siyah', hex: '#14171d' },
    ],
    stats: {
      speed: 95,
      torque: 100,
      handling: 92,
      offRoad: 70,
    },
    physics: {
      maxSpeedKmh: 250,
      nitroBonusKmh: 45,
      accelForce: 37.4,
      brakeForce: 54,
      reverseMaxKmh: 52,
      steerRate: 2.44,
      gripNormal: 9.5,
      gripDrift: 2.75,
      offRoadGrip: 5.9,
      offRoadDrag: 0.63,
      nitroDrainPerSec: 25,
      nitroRechargePerSec: 11.4,
      bodyRollFactor: 0.062,
      pitchFactor: 0.034,
      wheelRadius: 0.365,
      wheelBase: 2.89,
      trackWidth: 1.64,
      rideHeight: 0.2,
      maxRpm: 13500,
      isElectric: true,
      isAwd: true,
      gearRatios: [0, 62, 115, 160, 200, 238, 300],
    },
  },
  {
    id: 'tofas-dogan-slx',
    name: 'TOFAŞ DOĞAN SLX',
    tagline:
      '90’ların efsanevi arkadan itişli drift kralı. 1.6 karbüratörlü tok egzoz sesi ve Aslanapa virajlarında kıvrak yanlama keyfi.',
    category: 'RWD 90s Drift Sedan',
    archetype: 'tofas_dogan_slx',
    soundProfile: 'carb_rwd',
    plate: '43 SLX 43',
    primaryColor: '#7f1d1d',
    secondaryColor: '#111827',
    accentColor: '#e2e8f0',
    rimColor: '#e2e8f0',
    paintPresets: [
      { id: 'bordo', name: 'Klasik Bordo', hex: '#7f1d1d' },
      { id: 'beyaz', name: 'SLX Beyazı', hex: '#f3f4f6' },
      { id: 'lacivert', name: 'Lacivert', hex: '#172554' },
      { id: 'fume', name: 'Füme Metalik', hex: '#374151' },
      { id: 'petrol', name: 'Petrol Yeşili', hex: '#115e59' },
    ],
    stats: {
      speed: 84,
      torque: 82,
      handling: 95,
      offRoad: 48,
    },
    physics: {
      maxSpeedKmh: 214,
      nitroBonusKmh: 48,
      accelForce: 28.5,
      brakeForce: 43,
      reverseMaxKmh: 46,
      steerRate: 2.65,
      gripNormal: 7.5,
      gripDrift: 1.85,
      offRoadGrip: 4.5,
      offRoadDrag: 0.84,
      nitroDrainPerSec: 23,
      nitroRechargePerSec: 12.0,
      bodyRollFactor: 0.105,
      pitchFactor: 0.056,
      wheelRadius: 0.34,
      wheelBase: 2.58,
      trackWidth: 1.66,
      rideHeight: 0.31,
      maxRpm: 7200,
      gearRatios: [0, 44, 80, 118, 156, 192, 265],
    },
  },
  {
    id: 'tofas-sahin',
    name: 'TOFAŞ ŞAHİN',
    tagline:
      'Anadolu yollarının ölümsüz klasiği. Yumuşak nostaljik süspansiyon, hafif arkadan itişli gövde ve saf sürüş keyfi.',
    category: 'Klasik Anadolu Sedan',
    archetype: 'tofas_sahin',
    soundProfile: 'vintage_4cyl',
    plate: '43 SHN 94',
    primaryColor: '#ffffff',
    secondaryColor: '#18181b',
    accentColor: '#9ca3af',
    rimColor: '#cbd5e1',
    paintPresets: [
      { id: 'efsane-beyaz', name: 'Efsane Beyaz', hex: '#ffffff' },
      { id: 'krem', name: 'Anadolu Kremi', hex: '#fef3c7' },
      { id: 'kirmizi', name: 'Kırmızı', hex: '#dc2626' },
      { id: 'acik-mavi', name: 'Açık Mavi', hex: '#60a5fa' },
    ],
    stats: {
      speed: 76,
      torque: 74,
      handling: 88,
      offRoad: 56,
    },
    physics: {
      maxSpeedKmh: 196,
      nitroBonusKmh: 44,
      accelForce: 25.5,
      brakeForce: 40,
      reverseMaxKmh: 42,
      steerRate: 2.55,
      gripNormal: 7.2,
      gripDrift: 2.05,
      offRoadGrip: 5.0,
      offRoadDrag: 0.72,
      nitroDrainPerSec: 22,
      nitroRechargePerSec: 12.5,
      bodyRollFactor: 0.145,
      pitchFactor: 0.075,
      wheelRadius: 0.34,
      wheelBase: 2.58,
      trackWidth: 1.64,
      rideHeight: 0.35,
      maxRpm: 6800,
      gearRatios: [0, 40, 74, 108, 144, 176, 245],
    },
  },
  {
    id: 'anadolu-traktor-43',
    name: 'ANADOLU TRAKTÖR 43',
    tagline:
      'Aslanapa yaylasının yorulmaz dizel gücü. Devasa arka dişli lastikler, sıfır arazi hız kaybı ve Turbo Çiftçi Nitrosu!',
    category: '4x4 Tarım Traktörü',
    archetype: 'anadolu_tractor',
    soundProfile: 'diesel_tractor',
    plate: '43 ASL 043',
    primaryColor: '#dc2626',
    secondaryColor: '#1e293b',
    accentColor: '#facc15',
    rimColor: '#e2e8f0',
    paintPresets: [
      { id: 'ciftci-kirmizi', name: 'Çiftçi Kırmızısı', hex: '#dc2626' },
      { id: 'anadolu-mavi', name: 'Anadolu Mavisi', hex: '#2563eb' },
      { id: 'tarla-yesil', name: 'Tarla Yeşili', hex: '#15803d' },
      { id: 'turuncu', name: 'Turuncu', hex: '#ea580c' },
    ],
    stats: {
      speed: 44,
      torque: 98,
      handling: 66,
      offRoad: 100,
    },
    physics: {
      maxSpeedKmh: 82,
      nitroBonusKmh: 33, // Up to 115 km/h with Turbo Çiftçi Nitro!
      accelForce: 33.0, // Monstrous low-end tractor torque
      brakeForce: 42,
      reverseMaxKmh: 28,
      steerRate: 2.15,
      gripNormal: 8.8,
      gripDrift: 4.5,
      offRoadGrip: 8.8, // Zero off-road traction loss!
      offRoadDrag: 0.16, // Zero off-road speed penalty across wheat fields & hills!
      nitroDrainPerSec: 20,
      nitroRechargePerSec: 14.0,
      bodyRollFactor: 0.11,
      pitchFactor: 0.085,
      wheelRadius: 0.44,
      rearWheelRadius: 0.86,
      wheelBase: 2.65,
      trackWidth: 1.92,
      rideHeight: 0.56,
      maxRpm: 3200,
      isDieselTractor: true,
      isAwd: true,
      gearRatios: [0, 18, 32, 48, 64, 78, 120],
    },
  },
];

export const AI_RIVALS: AIRivalSpec[] = [
  {
    id: 'ai-kutahya',
    name: 'Mert Yılmaz',
    plate: '43 KTH 19',
    vehicleId: 'togg-t10x',
    primaryColor: '#1b3b6f', // Official Gemlik Mavisi Togg T10X
    accentColor: '#e2e8f0',
    skillFactor: 0.94,
    laneOffset: -3.2,
    aggression: 0.85,
  },
  {
    id: 'ai-gediz',
    name: 'Emre Kaya',
    plate: '43 GDZ 88',
    vehicleId: 'bmw-m3-comp',
    primaryColor: '#0e6b48', // Isle of Man Yeşili BMW M3
    accentColor: '#f8fafc',
    skillFactor: 0.91,
    laneOffset: 3.1,
    aggression: 0.78,
  },
  {
    id: 'ai-tavsanli',
    name: 'Burak Demir',
    plate: '43 TVN 07',
    vehicleId: 'tofas-dogan-slx',
    primaryColor: '#7f1d1d', // Klasik Bordo Doğan SLX
    accentColor: '#e2e8f0',
    skillFactor: 0.89,
    laneOffset: -0.6,
    aggression: 0.72,
  },
];

/**
 * Dedicated "Aslanapa Traktör Kupası" AI rivals activated automatically when the player races with Anadolu Traktör 43!
 */
export const TRACTOR_CUP_AI_RIVALS: AIRivalSpec[] = [
  {
    id: 'ai-tractor-orenkoy',
    name: 'Hüseyin Dayı (Örenköy)',
    plate: '43 ÖRN 43',
    vehicleId: 'anadolu-traktor-43',
    primaryColor: '#2563eb', // Anadolu Mavisi Traktör
    accentColor: '#facc15',
    skillFactor: 0.96,
    laneOffset: -3.2,
    aggression: 0.86,
  },
  {
    id: 'ai-tractor-kureysler',
    name: 'Mustafa Usta (Kureyşler)',
    plate: '43 KRY 43',
    vehicleId: 'anadolu-traktor-43',
    primaryColor: '#15803d', // Tarla Yeşili Traktör
    accentColor: '#facc15',
    skillFactor: 0.93,
    laneOffset: 3.1,
    aggression: 0.8,
  },
  {
    id: 'ai-tractor-calkoy',
    name: 'İsmail Ağa (Çalköy)',
    plate: '43 ÇLK 43',
    vehicleId: 'anadolu-traktor-43',
    primaryColor: '#ea580c', // Turuncu Traktör
    accentColor: '#facc15',
    skillFactor: 0.89,
    laneOffset: -0.6,
    aggression: 0.75,
  },
];

export function getRivalsForPlayerVehicle(playerVehicleId: string): AIRivalSpec[] {
  const spec = getVehicleById(playerVehicleId);
  if (spec.archetype === 'anadolu_tractor') {
    return TRACTOR_CUP_AI_RIVALS;
  }
  return AI_RIVALS;
}

export function getVehicleById(id: string): VehicleSpec {
  return VEHICLES.find((v) => v.id === id) ?? VEHICLES[0];
}
