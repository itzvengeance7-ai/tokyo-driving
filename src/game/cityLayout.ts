import { LandmarkDef, MissionDef } from './types';

// Expanded 7x7 Tokyo Road Grid (~660m x 660m — nearly 3x larger open world!)
export const ROAD_COORDS = [-240, -160, -80, 0, 80, 160, 240];
export const ROAD_WIDTH = 14;
export const HALF_ROAD = ROAD_WIDTH / 2;
export const LANE_OFFSET = 3.5; // Japan LEFT-HAND driving
export const CITY_HALF_EXTENT = 278;

// Expanded Narrow Tokyo Yokocho Alleys (6.2m wide — tight, lantern-lit, drivable!)
export const ALLEY_WIDTH = 6.2;
export interface NarrowAlley {
  axis: 'x' | 'z';
  coord: number;
  min: number;
  max: number;
  hasLanterns: boolean;
  name: string;
}

export const NARROW_ALLEYS: NarrowAlley[] = [
  // Shinjuku Omoide Yokocho & Kabukicho
  { axis: 'z', coord: -40, min: -160, max: -80, hasLanterns: true, name: 'Omoide Yokocho' },
  { axis: 'x', coord: -120, min: -80, max: 0, hasLanterns: true, name: 'Kabukicho Alley' },
  { axis: 'z', coord: -120, min: -160, max: -80, hasLanterns: true, name: 'Golden Gai Lane' },
  // Akihabara Electric Town
  { axis: 'z', coord: 120, min: -160, max: -80, hasLanterns: true, name: 'Akiba Electric Lane' },
  { axis: 'x', coord: -120, min: 80, max: 160, hasLanterns: false, name: 'Kanda Service St' },
  // Ginza & Roppongi narrow lanes
  { axis: 'z', coord: 120, min: -80, max: 0, hasLanterns: false, name: 'Ginza Narrow Way' },
  { axis: 'z', coord: -40, min: -80, max: 0, hasLanterns: true, name: 'Center-Gai Lane' },
  // Asakusa Nakamise traditional lantern lanes
  { axis: 'z', coord: -120, min: 80, max: 160, hasLanterns: true, name: 'Asakusa Lantern Row' },
  { axis: 'z', coord: -200, min: -80, max: 0, hasLanterns: true, name: 'Nakano Backstreet' },
  // Azabu & Shimokitazawa
  { axis: 'x', coord: 120, min: 0, max: 80, hasLanterns: true, name: 'Azabu Backstreet' },
  { axis: 'z', coord: 200, min: -160, max: -80, hasLanterns: false, name: 'Ueno Market Way' },
  { axis: 'x', coord: -200, min: -160, max: -80, hasLanterns: true, name: 'Ikebukuro Yokocho' },
];

// Drivable Highway Tunnels!
export interface TunnelDef {
  id: string;
  name: string;
  axis: 'x' | 'z';
  coord: number; // x center if axis='z', z center if axis='x'
  start: number;
  end: number;
  width: number;
  height: number;
}

export const TUNNELS: TunnelDef[] = [
  // Shuto Yamate Tunnel (North Chuo Avenue straight underground-feeling concrete vault!)
  {
    id: 't_yamate',
    name: 'Yamate Express Tunnel',
    axis: 'z',
    coord: 0,
    start: -232,
    end: -168,
    width: ROAD_WIDTH + 1.2,
    height: 6.8,
  },
  // Bayside Underwater Tunnel (East Waterfront Avenue running under Sumida River!)
  {
    id: 't_bayside',
    name: 'Tokyo Bayside Tunnel',
    axis: 'z',
    coord: 240,
    start: -6,
    end: 90,
    width: ROAD_WIDTH + 1.4,
    height: 6.8,
  },
  // West Shinjuku Underpass Tunnel
  {
    id: 't_shinjuku',
    name: 'Shinjuku West Tunnel',
    axis: 'x',
    coord: -160,
    start: -232,
    end: -168,
    width: ROAD_WIDTH + 1.2,
    height: 6.6,
  },
];

// Sumida River runs East-West at z = 40; Tokyo Bay opens along south past z = 255
export const RIVER_Z = 40;
export const RIVER_HALF_WIDTH = 13.5;

export interface AABB {
  minX: number;
  maxX: number;
  minZ: number;
  maxZ: number;
  height: number;
}

export interface BuildingFootprint {
  x: number;
  z: number;
  w: number;
  d: number;
  h: number;
  style: 'glassTower' | 'neonTower' | 'izakaya' | 'mansion';
  hasRoofTower?: boolean;
  hasSteppedTop?: boolean;
  hasBillboard?: boolean;
  district: string;
}

export interface BlockZone {
  cx: number;
  cz: number;
  minX: number;
  maxX: number;
  minZ: number;
  maxZ: number;
  kind:
    | 'shibuya'
    | 'shinjuku'
    | 'akihabara'
    | 'ginza'
    | 'asakusa'
    | 'yoyogi'
    | 'tower_plaza'
    | 'odaiba_pier'
    | 'nakano'
    | 'residential'
    | 'riverbank';
  name: string;
}

export interface NeonSignProp {
  x: number;
  y: number;
  z: number;
  rotY: number;
  w: number;
  h: number;
  variant: number;
}

export interface VendingMachineProp {
  x: number;
  z: number;
  rotY: number;
}

export function getDistrictName(x: number, z: number): string {
  // Check if inside a tunnel!
  for (const t of TUNNELS) {
    if (t.axis === 'z') {
      if (Math.abs(x - t.coord) < t.width * 0.55 && z >= t.start && z <= t.end) return t.name;
    } else {
      if (Math.abs(z - t.coord) < t.width * 0.55 && x >= t.start && x <= t.end) return t.name;
    }
  }
  if (Math.abs(x) < 24 && Math.abs(z) < 24) return 'Shibuya Scramble Crossing';
  if (z >= 24 && z <= 56) return 'Sumida Riverfront';
  if (z >= 175 && x >= 75) return 'Odaiba Bayfront & Pier';
  if (z >= 210) return 'Tokyo Bay Promenade';
  if (x >= 10 && x <= 70 && z >= -70 && z <= -10) return 'Yoyogi Park & Shrine';
  if (x >= -75 && x <= -10 && z >= -155 && z <= -85) return 'Shinjuku Omoide Yokocho';
  if (x <= -170 && z <= -10) return 'Nakano & West Shinjuku';
  if (x <= -85 && z <= -10) return 'Shinjuku Neon District';
  if (x >= 170 && z <= -85) return 'Ueno Market District';
  if (x >= 85 && z <= -85) return 'Akihabara Electric Town';
  if (x >= 85 && z >= -80 && z <= 22) return 'Ginza Luxury Boulevard';
  if (x >= -75 && x <= -8 && z >= 82 && z <= 158) return 'Tokyo Tower Plaza';
  if (x <= -85 && z >= 82) return 'Asakusa Temple Town';
  if (x >= 85 && z >= 82) return 'Odaiba District';
  return 'Shibuya Central';
}

export const LANDMARKS: LandmarkDef[] = [
  { id: 'lm_shibuya_scramble', name: 'Shibuya Scramble Crossing', district: 'Shibuya', x: 0, z: 0, radius: 22, reward: 250 },
  { id: 'lm_tokyo_tower', name: 'Tokyo Tower Plaza', district: 'Minato', x: -40, z: 120, radius: 28, reward: 300 },
  { id: 'lm_yamate_tunnel', name: 'Yamate Express Tunnel', district: 'Shuto Expressway', x: 0, z: -200, radius: 22, reward: 320 },
  { id: 'lm_bayside_tunnel', name: 'Tokyo Bayside Tunnel', district: 'East Harbor', x: 240, z: 40, radius: 22, reward: 350 },
  { id: 'lm_ferris_wheel', name: 'Odaiba Ferris Wheel Pier', district: 'Odaiba Bayfront', x: 120, z: 200, radius: 28, reward: 300 },
  { id: 'lm_shinjuku_alley', name: 'Omoide Yokocho Alley', district: 'Shinjuku', x: -40, z: -120, radius: 18, reward: 220 },
  { id: 'lm_yoyogi_shrine', name: 'Yoyogi Torii & Sakura Park', district: 'Yoyogi Park', x: 40, z: -40, radius: 24, reward: 200 },
  { id: 'lm_akihabara', name: 'Akihabara Electric Lane', district: 'Akihabara', x: 120, z: -120, radius: 20, reward: 240 },
  { id: 'lm_asakusa_torii', name: 'Asakusa Lantern Row', district: 'Asakusa', x: -120, z: 120, radius: 22, reward: 220 },
  { id: 'lm_sumida_bridge', name: 'Sumida Rainbow Arch', district: 'Sumida River', x: 0, z: 40, radius: 18, reward: 200 },
  { id: 'lm_ginza_strip', name: 'Ginza Luxury Strip', district: 'Ginza', x: 120, z: -40, radius: 20, reward: 220 },
  { id: 'lm_nakano_alley', name: 'Nakano Backstreet', district: 'West Tokyo', x: -200, z: -40, radius: 20, reward: 240 },
];

export const MISSIONS: MissionDef[] = [
  {
    id: 'm_tunnel_blast',
    type: 'delivery',
    title: 'Dual Tunnel Midnight Blast',
    difficulty: 'Medium',
    description: 'Rocket north through the Yamate Express Tunnel, sweep east, and dive straight through the Bayside Underwater Tunnel.',
    reward: 750,
    timeLimitSec: 120,
    startPos: { x: -3.5, z: -120, heading: 0 },
    checkpoints: [
      { x: 0, z: -200, label: 'Yamate Express Tunnel' },
      { x: 80, z: -240, label: 'North Expressway' },
      { x: 240, z: -160, label: 'East Harbor Turn' },
      { x: 240, z: 40, label: 'Tokyo Bayside Tunnel' },
      { x: 160, z: 160, label: 'Odaiba Pier' },
    ],
  },
  {
    id: 'm_shibuya_neon_run',
    type: 'delivery',
    title: 'Shibuya Midnight Courier',
    difficulty: 'Easy',
    description: 'Leave Center-Gai narrow lane, blast across Shibuya Scramble, and deliver along Tokyo Bay Promenade.',
    reward: 450,
    timeLimitSec: 105,
    startPos: { x: -40, z: -18, heading: Math.PI },
    checkpoints: [
      { x: -40, z: 0, label: 'Center-Gai Exit' },
      { x: 0, z: 0, label: 'Shibuya Scramble' },
      { x: 0, z: 40, label: 'Sumida Arch Bridge' },
      { x: 120, z: 200, label: 'Odaiba Ferris Wheel' },
    ],
  },
  {
    id: 'm_yokocho_express',
    type: 'delivery',
    title: 'Narrow Alley Express',
    difficulty: 'Hard',
    description: 'Precision delivery threading four tight lantern-lit Tokyo side streets across Shinjuku, Shibuya, and Akihabara.',
    reward: 880,
    timeLimitSec: 130,
    startPos: { x: -40, z: -150, heading: Math.PI },
    checkpoints: [
      { x: -40, z: -120, label: 'Omoide Yokocho' },
      { x: -40, z: -40, label: 'Center-Gai Lanterns' },
      { x: 0, z: 0, label: 'Shibuya Crossing' },
      { x: 120, z: -80, label: 'Akihabara Gate' },
      { x: 120, z: -120, label: 'Electric Lane Core' },
    ],
  },
  {
    id: 'm_wangan_grand',
    type: 'delivery',
    title: 'Full Wangan Outer Loop',
    difficulty: 'Hard',
    description: 'Conquer the entire expanded outer ring road of Tokyo, hitting both tunnels and the Bayfront.',
    reward: 1200,
    timeLimitSec: 145,
    startPos: { x: 0, z: -240, heading: Math.PI / 2 },
    checkpoints: [
      { x: -240, z: -240, label: 'Northwest Expressway' },
      { x: -200, z: -160, label: 'Shinjuku West Tunnel' },
      { x: -240, z: 240, label: 'Southwest Bay' },
      { x: 0, z: 240, label: 'Bay Promenade' },
      { x: 240, z: 240, label: 'Odaiba Container Dock' },
      { x: 240, z: 40, label: 'Bayside Tunnel' },
      { x: 240, z: -240, label: 'Northeast Corner' },
    ],
  },
  {
    id: 'p_ginza_alley',
    type: 'parking',
    title: 'Ginza Boutique Bay',
    difficulty: 'Easy',
    description: 'Pull neatly off Ginza Boulevard into the marked curb parking slot.',
    reward: 280,
    startPos: { x: 120, z: -12, heading: 0 },
    parkingBay: { x: 120, z: -38, width: 3.1, length: 5.5, heading: 0, name: 'Ginza Bay 1' },
  },
  {
    id: 'p_tower_plaza',
    type: 'parking',
    title: 'Tokyo Tower Plaza Stall',
    difficulty: 'Medium',
    description: 'Park cleanly right beneath the illuminated Tokyo Tower observation plaza.',
    reward: 420,
    timeLimitSec: 65,
    startPos: { x: -40, z: 92, heading: Math.PI },
    parkingBay: { x: -40, z: 102, width: 3.0, length: 5.4, heading: Math.PI, name: 'Tower VIP' },
  },
  {
    id: 'p_odaiba_pier',
    type: 'parking',
    title: 'Odaiba Pier Waterfront Slot',
    difficulty: 'Hard',
    description: 'Stop straight inside the waterfront bay overlooking the giant glowing Ferris Wheel.',
    reward: 580,
    timeLimitSec: 65,
    startPos: { x: 106, z: 186, heading: -Math.PI / 2 },
    parkingBay: { x: 124, z: 186, width: 2.95, length: 5.4, heading: -Math.PI / 2, name: 'Pier Bay 7' },
  },
];

function seededRandom(seed: number): () => number {
  let s = seed % 2147483647;
  if (s <= 0) s += 2147483646;
  return () => {
    s = (s * 16807) % 2147483647;
    return (s - 1) / 2147483646;
  };
}

export function buildCityData(): {
  blocks: BlockZone[];
  buildings: BuildingFootprint[];
  colliders: AABB[];
  trees: { x: number; z: number; scale: number; isSakura: boolean; tint: number }[];
  streetlights: { x: number; z: number; rotY: number }[];
  neonSigns: NeonSignProp[];
  vendingMachines: VendingMachineProp[];
  toriiGates: { x: number; z: number; rotY: number }[];
  tokyoTowerPos: { x: number; z: number };
  ferrisWheelPos: { x: number; z: number };
  containers: { x: number; z: number; rotY: number; color: number }[];
} {
  const rand = seededRandom(20261227);
  const blocks: BlockZone[] = [];
  const buildings: BuildingFootprint[] = [];
  const colliders: AABB[] = [];
  const trees: { x: number; z: number; scale: number; isSakura: boolean; tint: number }[] = [];
  const streetlights: { x: number; z: number; rotY: number }[] = [];
  const neonSigns: NeonSignProp[] = [];
  const vendingMachines: VendingMachineProp[] = [];
  const toriiGates: { x: number; z: number; rotY: number }[] = [];
  const containers: { x: number; z: number; rotY: number; color: number }[] = [];

  const tokyoTowerPos = { x: -40, z: 126 };
  const ferrisWheelPos = { x: 120, z: 212 };

  const gridCenters = [-200, -120, -40, 40, 120, 200];
  const halfBlock = 40 - HALF_ROAD - 2.3;

  const addBuilding = (b: BuildingFootprint) => {
    buildings.push(b);
    colliders.push({
      minX: b.x - b.w / 2,
      maxX: b.x + b.w / 2,
      minZ: b.z - b.d / 2,
      maxZ: b.z + b.d / 2,
      height: b.h,
    });
  };

  const maybeAddAlleySigns = (x: number, z: number, faceDir: number, minH: number, maxH: number) => {
    const count = 1 + Math.floor(rand() * 2);
    for (let i = 0; i < count; i++) {
      neonSigns.push({
        x,
        y: minH + rand() * (maxH - minH),
        z: z + (rand() - 0.5) * 8,
        rotY: faceDir,
        w: 0.72 + rand() * 0.45,
        h: 3.2 + rand() * 3.4,
        variant: Math.floor(rand() * 6),
      });
    }
  };

  for (const gx of gridCenters) {
    for (const gz of gridCenters) {
      if (gz === 40) {
        blocks.push({
          cx: gx, cz: gz, minX: gx - 31, maxX: gx + 31, minZ: gz - 31, maxZ: gz + 31,
          kind: 'riverbank', name: 'Sumida Riverbank',
        });
        continue;
      }

      if (gx === 40 && gz === -40) {
        blocks.push({ cx: gx, cz: gz, minX: gx - halfBlock, maxX: gx + halfBlock, minZ: gz - halfBlock, maxZ: gz + halfBlock, kind: 'yoyogi', name: 'Yoyogi Park & Shrine' });
        toriiGates.push({ x: gx - 22, z: gz + 26, rotY: 0 });
        toriiGates.push({ x: gx, z: gz + 16, rotY: 0 });
        for (let i = 0; i < 26; i++) {
          const ang = (i / 26) * Math.PI * 2 + (rand() - 0.5) * 0.25;
          const r = 13 + rand() * 14;
          trees.push({ x: gx + Math.cos(ang) * r, z: gz + Math.sin(ang) * r, scale: 0.9 + rand() * 0.42, isSakura: i % 2 === 0, tint: 0.88 + rand() * 0.24 });
        }
        colliders.push({ minX: gx - 4.8, maxX: gx + 4.8, minZ: gz - 4.8, maxZ: gz + 4.8, height: 4 });
        continue;
      }

      if (gx === -40 && gz === 120) {
        blocks.push({ cx: gx, cz: gz, minX: gx - halfBlock, maxX: gx + halfBlock, minZ: gz - halfBlock, maxZ: gz + halfBlock, kind: 'tower_plaza', name: 'Tokyo Tower Plaza' });
        colliders.push({ minX: tokyoTowerPos.x - 10, maxX: tokyoTowerPos.x + 10, minZ: tokyoTowerPos.z - 10, maxZ: tokyoTowerPos.z + 10, height: 145 });
        for (const sx of [-22, 22]) {
          trees.push({ x: gx + sx, z: gz - 20, scale: 1.05, isSakura: true, tint: 0.98 });
          trees.push({ x: gx + sx, z: gz + 20, scale: 0.95, isSakura: false, tint: 0.92 });
        }
        continue;
      }

      // Odaiba Waterfront Pier & Giant Ferris Wheel Plaza!
      if (gx === 120 && gz === 200) {
        blocks.push({ cx: gx, cz: gz, minX: gx - halfBlock, maxX: gx + halfBlock, minZ: gz - halfBlock, maxZ: gz + halfBlock, kind: 'odaiba_pier', name: 'Odaiba Ferris Wheel Pier' });
        colliders.push({ minX: ferrisWheelPos.x - 14, maxX: ferrisWheelPos.x + 14, minZ: ferrisWheelPos.z - 4, maxZ: ferrisWheelPos.z + 4, height: 55 });
        continue;
      }

      // Container dock yard beside Odaiba pier
      if (gx === 200 && gz === 200) {
        blocks.push({ cx: gx, cz: gz, minX: gx - halfBlock, maxX: gx + halfBlock, minZ: gz - halfBlock, maxZ: gz + halfBlock, kind: 'odaiba_pier', name: 'Tokyo Container Dock' });
        const cColors = [0xb91c1c, 0x0369a1, 0x047857, 0xd97706, 0x334155];
        for (let r = -1; r <= 1; r++) {
          for (let c = -1; c <= 1; c++) {
            const cx = gx + c * 15;
            const cz = gz + r * 14;
            containers.push({ x: cx, z: cz, rotY: 0, color: cColors[Math.floor(rand() * cColors.length)] });
            colliders.push({ minX: cx - 5.2, maxX: cx + 5.2, minZ: cz - 1.8, maxZ: cz + 1.8, height: 5.2 });
          }
        }
        continue;
      }

      const hasVerticalAlley = NARROW_ALLEYS.some((a) => a.axis === 'z' && a.coord === gx && gz >= a.min && gz <= a.max);
      const hasHorizontalAlley = NARROW_ALLEYS.some((a) => a.axis === 'x' && a.coord === gz && gx >= a.min && gx <= a.max);

      const isShinjuku = gx <= -40 && gz <= -40;
      const isAkiba = gx >= 80 && gz <= -80;
      const isAsakusa = gx <= -80 && gz >= 80;
      const isGinza = gx >= 80 && gz === -40;
      const isNakano = gx <= -160;

      const districtName = isAkiba
        ? 'Akihabara Electric Town'
        : isAsakusa
          ? 'Asakusa Temple Town'
          : isGinza
            ? 'Ginza Boulevard'
            : isNakano
              ? 'Nakano District'
              : isShinjuku
                ? 'Shinjuku District'
                : 'Shibuya Central';

      blocks.push({
        cx: gx, cz: gz, minX: gx - halfBlock, maxX: gx + halfBlock, minZ: gz - halfBlock, maxZ: gz + halfBlock,
        kind: isAkiba ? 'akihabara' : isAsakusa ? 'asakusa' : isGinza ? 'ginza' : isNakano ? 'nakano' : isShinjuku ? 'shinjuku' : 'shibuya',
        name: districtName,
      });

      if (hasVerticalAlley) {
        const laneHalf = ALLEY_WIDTH / 2 + 1.1;
        for (const side of [-1, 1]) {
          for (let row = -1; row <= 1; row++) {
            const bz = gz + row * 18.5;
            const bw = 20 + rand() * 3.5;
            const bd = 15.5 + rand() * 2.0;
            const bx = gx + side * (laneHalf + bw / 2);
            const h = isAsakusa
              ? 10 + rand() * 10
              : isShinjuku || isAkiba
                ? 24 + rand() * 48
                : 18 + rand() * 34;
            const style: BuildingFootprint['style'] = isAsakusa
              ? 'izakaya'
              : isGinza
                ? rand() > 0.35 ? 'glassTower' : 'neonTower'
                : rand() > 0.35 ? 'neonTower' : 'izakaya';

            addBuilding({
              x: bx, z: bz, w: bw, d: bd, h, style,
              hasRoofTower: h > 56, hasSteppedTop: h > 36 && rand() > 0.45,
              hasBillboard: rand() > 0.55 && row !== 0, district: districtName,
            });
            maybeAddAlleySigns(gx + side * (laneHalf - 0.15), bz, side === -1 ? Math.PI / 2 : -Math.PI / 2, 4.2, Math.min(h - 2, 16));
          }
          vendingMachines.push({ x: gx + side * (laneHalf - 0.4), z: gz + (side === -1 ? -8 : 8), rotY: side === -1 ? Math.PI / 2 : -Math.PI / 2 });
        }
        if (isAsakusa) {
          toriiGates.push({ x: gx, z: gz - 26, rotY: 0 });
          toriiGates.push({ x: gx, z: gz + 26, rotY: 0 });
        }
      } else if (hasHorizontalAlley) {
        const laneHalf = ALLEY_WIDTH / 2 + 1.1;
        for (const side of [-1, 1]) {
          for (let col = -1; col <= 1; col++) {
            const bx = gx + col * 18.5;
            const bw = 15.5 + rand() * 2.0;
            const bd = 20 + rand() * 3.5;
            const bz = gz + side * (laneHalf + bd / 2);
            const h = 18 + rand() * 44;
            addBuilding({
              x: bx, z: bz, w: bw, d: bd, h,
              style: rand() > 0.4 ? 'neonTower' : 'glassTower',
              hasRoofTower: h > 54, hasSteppedTop: h > 34, district: districtName,
            });
            neonSigns.push({ x: bx + (rand() - 0.5) * 6, y: 5 + rand() * 10, z: gz + side * (laneHalf - 0.15), rotY: side === -1 ? 0 : Math.PI, w: 0.85, h: 3.6 + rand() * 3, variant: Math.floor(rand() * 6) });
          }
          vendingMachines.push({ x: gx + (side === -1 ? -9 : 9), z: gz + side * (laneHalf - 0.4), rotY: side === -1 ? 0 : Math.PI });
        }
      } else {
        const offsets = [{ dx: -14.5, dz: -14.5 }, { dx: 14.5, dz: -14.5 }, { dx: -14.5, dz: 14.5 }, { dx: 14.5, dz: 14.5 }];
        offsets.forEach(({ dx, dz }) => {
          const isTall = gz <= 0 && Math.abs(gx) <= 200;
          const h = isTall ? 28 + rand() * 58 : 13 + rand() * 18;
          const style: BuildingFootprint['style'] = isTall
            ? rand() > 0.45 ? 'glassTower' : 'neonTower'
            : rand() > 0.4 ? 'mansion' : 'izakaya';
          addBuilding({
            x: gx + dx, z: gz + dz, w: 22 + rand() * 2.5, d: 22 + rand() * 2.5, h, style,
            hasRoofTower: h > 60, hasSteppedTop: h > 38 && rand() > 0.4,
            hasBillboard: isTall && rand() > 0.65, district: districtName,
          });
          if (rand() > 0.45) {
            neonSigns.push({ x: gx + dx + (dx > 0 ? 11.4 : -11.4), y: 6 + rand() * 14, z: gz + dz + (rand() - 0.5) * 10, rotY: dx > 0 ? Math.PI / 2 : -Math.PI / 2, w: 1.0, h: 4.5 + rand() * 4.5, variant: Math.floor(rand() * 6) });
          }
        });
        vendingMachines.push({ x: gx - 27, z: gz, rotY: -Math.PI / 2 });
        trees.push({ x: gx, z: gz, scale: 0.9, isSakura: rand() > 0.6, tint: 0.95 });
      }
    }
  }

  // Sumida Riverbank Sakura promenade
  for (let x = -260; x <= 260; x += 20) {
    const onRoad = ROAD_COORDS.some((rc) => Math.abs(x - rc) < HALF_ROAD + 4);
    if (onRoad) continue;
    trees.push({ x, z: RIVER_Z - RIVER_HALF_WIDTH - 5.2, scale: 0.95 + rand() * 0.3, isSakura: true, tint: 0.94 + rand() * 0.14 });
    trees.push({ x: x + 5, z: RIVER_Z + RIVER_HALF_WIDTH + 5.2, scale: 0.9 + rand() * 0.3, isSakura: x % 40 === 0, tint: 0.9 + rand() * 0.16 });
  }

  // Tunnel side-wall colliders (exact tight interior walls so you stay inside the tunnel!)
  for (const t of TUNNELS) {
    const hw = t.width / 2;
    if (t.axis === 'z') {
      colliders.push({ minX: t.coord - hw - 1.2, maxX: t.coord - hw, minZ: t.start, maxZ: t.end, height: t.height });
      colliders.push({ minX: t.coord + hw, maxX: t.coord + hw + 1.2, minZ: t.start, maxZ: t.end, height: t.height });
    } else {
      colliders.push({ minX: t.start, maxX: t.end, minZ: t.coord - hw - 1.2, maxZ: t.coord - hw, height: t.height });
      colliders.push({ minX: t.start, maxX: t.end, minZ: t.coord + hw, maxZ: t.coord + hw + 1.2, height: t.height });
    }
  }

  // Riverbank guardrails outside bridges / tunnels
  const riverSegments: [number, number][] = [];
  let segStart = -280;
  for (const rc of [...ROAD_COORDS].sort((a, b) => a - b)) {
    const leftEdge = rc - HALF_ROAD - 1.2;
    if (leftEdge > segStart) riverSegments.push([segStart, leftEdge]);
    segStart = rc + HALF_ROAD + 1.2;
  }
  if (280 > segStart) riverSegments.push([segStart, 280]);
  for (const [minX, maxX] of riverSegments) {
    colliders.push({ minX, maxX, minZ: RIVER_Z - RIVER_HALF_WIDTH - 0.6, maxZ: RIVER_Z + RIVER_HALF_WIDTH + 0.6, height: 2 });
  }

  // Streetlights on avenues (skip inside tunnels!)
  for (const r of ROAD_COORDS) {
    for (let pos = -250; pos <= 250; pos += 40) {
      const nearCross = ROAD_COORDS.some((c) => Math.abs(pos - c) < 12.5);
      if (nearCross) continue;
      const inTunnelZ = TUNNELS.some((t) => t.axis === 'z' && t.coord === r && pos > t.start - 4 && pos < t.end + 4);
      if (!inTunnelZ) {
        streetlights.push({ x: r + HALF_ROAD + 1.2, z: pos, rotY: Math.PI });
        streetlights.push({ x: r - HALF_ROAD - 1.2, z: pos + 20, rotY: 0 });
      }
      const inTunnelX = TUNNELS.some((t) => t.axis === 'x' && t.coord === r && pos > t.start - 4 && pos < t.end + 4);
      if (!inTunnelX && Math.abs(r - RIVER_Z) > 5) {
        streetlights.push({ x: pos, z: r + HALF_ROAD + 1.2, rotY: Math.PI / 2 });
        streetlights.push({ x: pos + 20, z: r - HALF_ROAD - 1.2, rotY: -Math.PI / 2 });
      }
    }
  }

  // Outer perimeter sakura & maple trees
  for (let i = 0; i < 68; i++) {
    const angle = (i / 68) * Math.PI * 2;
    const rad = 296 + rand() * 34;
    const tx = Math.cos(angle) * rad;
    const tz = Math.sin(angle) * rad;
    if (tz > 265 || Math.abs(tz - RIVER_Z) < RIVER_HALF_WIDTH + 8) continue;
    trees.push({ x: tx, z: tz, scale: 1.3 + rand() * 0.6, isSakura: i % 5 === 0, tint: 0.8 + rand() * 0.2 });
  }

  return {
    blocks, buildings, colliders, trees, streetlights, neonSigns,
    vendingMachines, toriiGates, tokyoTowerPos, ferrisWheelPos, containers,
  };
}
