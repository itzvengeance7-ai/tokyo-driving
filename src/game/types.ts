export enum GameScreen {
  MainMenu = 'main_menu',
  Playing = 'playing',
  Paused = 'paused',
  Garage = 'garage',
  Missions = 'missions',
  Settings = 'settings',
  Credits = 'credits',
}

export enum GameMode {
  FreeRoam = 'free_roam',
  Mission = 'mission',
  Parking = 'parking',
}

export enum CameraMode {
  Cockpit = 'cockpit',
  Chase = 'chase',
  Front = 'front',
}

export enum VehicleId {
  Compact = 'compact',
  Sedan = 'sedan',
  Sports = 'sports',
  Drift = 'drift',
  Hyper = 'hyper',
  SUV = 'suv',
  Taxi = 'taxi',
  Van = 'van',
  Offroad = 'offroad',
}

export enum TimeOfDayPreset {
  Morning = 'morning',
  Afternoon = 'afternoon',
  Evening = 'evening',
  Night = 'night',
}

export enum WeatherPreset {
  Clear = 'clear',
  Cloudy = 'cloudy',
  Rain = 'rain',
}

export enum GraphicsPreset {
  Low = 'low',
  Medium = 'medium',
  High = 'high',
}

export interface VehicleSpec {
  id: VehicleId;
  name: string;
  category: string;
  description: string;
  plateText: string;
  caliperColor: number;
  maxSpeedKmh: number;
  accelForce: number;
  brakeForce: number;
  reverseSpeedKmh: number;
  steeringResponse: number;
  grip: number;
  length: number;
  width: number;
  height: number;
  wheelRadius: number;
  wheelBase: number;
  trackWidth: number;
  cockpitOffset: { x: number; y: number; z: number };
  hoodOffset: { x: number; y: number; z: number };
  chaseDistance: number;
  chaseHeight: number;
  stats: {
    speed: number;
    acceleration: number;
    handling: number;
    braking: number;
  };
}

export interface PaintColor {
  id: string;
  name: string;
  hex: string;
  metalness: number;
  roughness: number;
}

export interface Checkpoint {
  x: number;
  z: number;
  label?: string;
}

export interface MissionDef {
  id: string;
  type: 'delivery' | 'parking';
  title: string;
  difficulty: 'Easy' | 'Medium' | 'Hard';
  description: string;
  reward: number;
  timeLimitSec?: number;
  startPos: { x: number; z: number; heading: number };
  checkpoints?: Checkpoint[];
  parkingBay?: {
    x: number;
    z: number;
    width: number;
    length: number;
    heading: number;
    name: string;
  };
}

export interface LandmarkDef {
  id: string;
  name: string;
  district: string;
  x: number;
  z: number;
  radius: number;
  reward: number;
}

export interface GameSettings {
  graphics: GraphicsPreset;
  resolutionScale: number; // 0.5 to 1.0
  showFps: boolean;
  showMinimap: boolean;
  timeOfDay: TimeOfDayPreset;
  autoTimeCycle: boolean;
  weather: WeatherPreset;
  masterVolume: number;
  engineVolume: number;
  sfxVolume: number;
  ambienceVolume: number;
}

export interface SaveData {
  selectedVehicle: VehicleId;
  vehicleColor: string;
  completedMissions: string[];
  discoveredLandmarks: string[];
  credits: number;
  bestTimes: Record<string, number>;
  settings: GameSettings;
}

export interface HudSnapshot {
  speedKmh: number;
  gear: string;
  rpmRatio: number;
  headlightsOn: boolean;
  handbrakeOn: boolean;
  cameraMode: CameraMode;
  fps: number;
  currentDistrict: string;
  timeLabel: string;
  timeOfDay: TimeOfDayPreset;
  weather: WeatherPreset;
  credits: number;
  discoveredCount: number;
  totalLandmarks: number;
  completedMissionsCount: number;
  totalMissionsCount: number;
  activeMission: {
    id: string;
    title: string;
    type: 'delivery' | 'parking';
    stepIndex: number;
    totalSteps: number;
    distanceMeters: number;
    timeRemaining: number | null;
    elapsed: number;
    parkingAligned?: boolean;
    parkingInside?: boolean;
  } | null;
  toast: {
    title: string;
    subtitle?: string;
    kind: 'success' | 'info' | 'warning';
    id: number;
  } | null;
  missionResult: {
    missionId: string;
    title: string;
    success: boolean;
    reward: number;
    timeSec: number;
    reason?: string;
  } | null;
}

export const PAINT_COLORS: PaintColor[] = [
  { id: 'tokyo_midnight', name: 'Midnight Bayside', hex: '#1e4fa3', metalness: 0.78, roughness: 0.16 },
  { id: 'championship_white', name: 'Championship White', hex: '#f0f2f5', metalness: 0.25, roughness: 0.18 },
  { id: 'shibuya_red', name: 'Torii Crimson', hex: '#c81e2c', metalness: 0.65, roughness: 0.18 },
  { id: 'sunset_gold', name: 'Ginza Amber', hex: '#d97724', metalness: 0.74, roughness: 0.2 },
  { id: 'titanium_silver', name: 'Liquid Silver', hex: '#cbd2dc', metalness: 0.88, roughness: 0.14 },
  { id: 'jade_metallic', name: 'Jade Mica', hex: '#166a54', metalness: 0.72, roughness: 0.18 },
  { id: 'obsidian_black', name: 'Obsidian Gloss', hex: '#161920', metalness: 0.72, roughness: 0.15 },
  { id: 'sakura_pearl', name: 'Sakura Rose', hex: '#d8708c', metalness: 0.58, roughness: 0.2 },
];

// Authentic Right-Hand Drive (RHD) Japanese specs with crisp sculpted proportions
export const VEHICLE_SPECS: Record<VehicleId, VehicleSpec> = {
  [VehicleId.Compact]: {
    id: VehicleId.Compact,
    name: 'Kei Urban',
    category: 'Tokyo Kei Car',
    description: 'Compact boxy kei runner engineered to thread Tokyo’s narrowest lantern alleys effortlessly.',
    plateText: '品川 580 あ 10-24',
    caliperColor: 0x38bdf8,
    maxSpeedKmh: 126,
    accelForce: 14.0,
    brakeForce: 23,
    reverseSpeedKmh: 38,
    steeringResponse: 3.15,
    grip: 9.8,
    length: 3.42,
    width: 1.62,
    height: 1.56,
    wheelRadius: 0.29,
    wheelBase: 2.34,
    trackWidth: 1.48,
    cockpitOffset: { x: 0.34, y: 1.18, z: 0.28 },
    hoodOffset: { x: 0, y: 0.98, z: -1.66 },
    chaseDistance: 5.5,
    chaseHeight: 2.38,
    stats: { speed: 60, acceleration: 74, handling: 96, braking: 86 },
  },
  [VehicleId.Sedan]: {
    id: VehicleId.Sedan,
    name: 'Aurelia S4',
    category: 'Executive Sedan',
    description: 'Poised Tokyo flagship saloon combining balanced poise, crisp steering, and quiet comfort.',
    plateText: '渋谷 330 さ 48-02',
    caliperColor: 0x94a3b8,
    maxSpeedKmh: 162,
    accelForce: 16.5,
    brakeForce: 25,
    reverseSpeedKmh: 42,
    steeringResponse: 2.65,
    grip: 8.9,
    length: 4.55,
    width: 1.84,
    height: 1.4,
    wheelRadius: 0.33,
    wheelBase: 2.74,
    trackWidth: 1.68,
    cockpitOffset: { x: 0.38, y: 1.09, z: 0.26 },
    hoodOffset: { x: 0, y: 0.95, z: -2.2 },
    chaseDistance: 6.4,
    chaseHeight: 2.48,
    stats: { speed: 78, acceleration: 77, handling: 83, braking: 86 },
  },
  [VehicleId.Sports]: {
    id: VehicleId.Sports,
    name: 'Veloce GT',
    category: 'Sports Coupe',
    description: 'Low-slung rear-wing coupe sculpted for rapid boulevard acceleration and razor turn-in.',
    plateText: '新宿 300 わ 77-99',
    caliperColor: 0xef4444,
    maxSpeedKmh: 196,
    accelForce: 21.0,
    brakeForce: 29,
    reverseSpeedKmh: 48,
    steeringResponse: 2.9,
    grip: 9.7,
    length: 4.44,
    width: 1.92,
    height: 1.24,
    wheelRadius: 0.33,
    wheelBase: 2.64,
    trackWidth: 1.74,
    cockpitOffset: { x: 0.38, y: 0.95, z: 0.28 },
    hoodOffset: { x: 0, y: 0.82, z: -2.14 },
    chaseDistance: 6.2,
    chaseHeight: 2.25,
    stats: { speed: 94, acceleration: 92, handling: 91, braking: 92 },
  },
  [VehicleId.Drift]: {
    id: VehicleId.Drift,
    name: 'Kuro RX-Spec',
    category: 'JDM Street Legend',
    description: 'Wide-body rotary icon with deep splitter, rear diffuser, GT wing, and playful drift balance.',
    plateText: '港 301 め 19-95',
    caliperColor: 0xf59e0b,
    maxSpeedKmh: 208,
    accelForce: 22.8,
    brakeForce: 30,
    reverseSpeedKmh: 50,
    steeringResponse: 3.1,
    grip: 8.4,
    length: 4.48,
    width: 1.98,
    height: 1.22,
    wheelRadius: 0.34,
    wheelBase: 2.66,
    trackWidth: 1.82,
    cockpitOffset: { x: 0.39, y: 0.93, z: 0.28 },
    hoodOffset: { x: 0, y: 0.82, z: -2.18 },
    chaseDistance: 6.3,
    chaseHeight: 2.22,
    stats: { speed: 96, acceleration: 95, handling: 94, braking: 93 },
  },
  [VehicleId.Hyper]: {
    id: VehicleId.Hyper,
    name: 'Hyperion Neo',
    category: 'Tokyo Hypercar',
    description: 'Ultra-low aero teardrop flagship with instant electric torque and ferocious top speed.',
    plateText: '千代田 310 せ 00-01',
    caliperColor: 0xfbbf24,
    maxSpeedKmh: 242,
    accelForce: 27.5,
    brakeForce: 34,
    reverseSpeedKmh: 56,
    steeringResponse: 3.0,
    grip: 10.6,
    length: 4.58,
    width: 2.02,
    height: 1.15,
    wheelRadius: 0.34,
    wheelBase: 2.74,
    trackWidth: 1.84,
    cockpitOffset: { x: 0.39, y: 0.89, z: 0.25 },
    hoodOffset: { x: 0, y: 0.76, z: -2.2 },
    chaseDistance: 6.4,
    chaseHeight: 2.15,
    stats: { speed: 100, acceleration: 100, handling: 96, braking: 98 },
  },
  [VehicleId.SUV]: {
    id: VehicleId.SUV,
    name: 'Highland 4x4',
    category: 'Urban SUV',
    description: 'Commanding ride height with generous stability, roof rails, and all-weather traction.',
    plateText: '世田谷 300 た 55-20',
    caliperColor: 0x38bdf8,
    maxSpeedKmh: 150,
    accelForce: 15.2,
    brakeForce: 22,
    reverseSpeedKmh: 38,
    steeringResponse: 2.32,
    grip: 8.6,
    length: 4.7,
    width: 1.98,
    height: 1.72,
    wheelRadius: 0.39,
    wheelBase: 2.84,
    trackWidth: 1.78,
    cockpitOffset: { x: 0.42, y: 1.38, z: 0.14 },
    hoodOffset: { x: 0, y: 1.22, z: -2.26 },
    chaseDistance: 7.1,
    chaseHeight: 2.95,
    stats: { speed: 72, acceleration: 70, handling: 76, braking: 80 },
  },
};

export const DEFAULT_SETTINGS: GameSettings = {
  graphics: GraphicsPreset.High,
  resolutionScale: 1.0,
  showFps: false,
  showMinimap: true,
  timeOfDay: TimeOfDayPreset.Night,
  autoTimeCycle: false,
  weather: WeatherPreset.Rain,
  masterVolume: 0.7,
  engineVolume: 0.58,
  sfxVolume: 0.68,
  ambienceVolume: 0.42,
};

VEHICLE_SPECS[VehicleId.Taxi] = {
  ...VEHICLE_SPECS[VehicleId.Sedan],
  id: VehicleId.Taxi,
  name: 'Crown Cab',
  category: 'Tokyo Taxi',
  description: 'Long, soft-riding city cab.',
  length: 4.9, height: 1.62, maxSpeedKmh: 148, grip: 8.4,
};
VEHICLE_SPECS[VehicleId.Van] = {
  ...VEHICLE_SPECS[VehicleId.Compact],
  id: VehicleId.Van,
  name: 'Hako Van',
  category: 'Delivery Van',
  description: 'Tall, long and slow to turn.',
  length: 4.4, width: 1.72, height: 1.95, wheelBase: 2.7, maxSpeedKmh: 118, steeringResponse: 2.3,
};
VEHICLE_SPECS[VehicleId.Offroad] = {
  ...VEHICLE_SPECS[VehicleId.SUV],
  id: VehicleId.Offroad,
  name: 'Yama 4x4',
  category: 'Off-roader',
  description: 'High-riding, big-wheeled 4x4.',
  height: 2.0, wheelRadius: 0.45, width: 2.02, maxSpeedKmh: 140,
};
