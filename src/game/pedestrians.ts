import * as THREE from 'three';
import { HALF_ROAD, NARROW_ALLEYS, ROAD_COORDS } from './cityLayout';

interface Pedestrian {
  group: THREE.Group;
  leftLeg: THREE.Group;
  rightLeg: THREE.Group;
  leftArm: THREE.Group;
  rightArm: THREE.Group;
  umbrella: THREE.Group;
  x: number;
  z: number;
  dirX: number;
  dirZ: number;
  minBound: number;
  maxBound: number;
  axis: 'x' | 'z';
  speed: number;
  phase: number;
  paused: boolean;
  staggerTimer: number;
}

const JACKET_COLORS = [
  0x1e293b, 0x334155, 0x7f1d1d, 0x1e3a5f, 0x064e3b, 0xd6d3d1, 0x92400e, 0x4c1d95, 0xbe123c, 0x0f172a,
];
const PANTS_COLORS = [0x111827, 0x1f2937, 0x374151, 0x1e293b, 0x44403c];
const SKIN_TONES = [0xf1c29b, 0xe8b48a, 0xd9a077, 0xf3d0b5];
const HAIR_COLORS = [0x0f1115, 0x1c1917, 0x292524, 0x3b2820];

export class PedestrianSystem {
  public readonly group = new THREE.Group();
  public npcs: Pedestrian[] = [];
  private sharedGeos: THREE.BufferGeometry[] = [];
  private sharedMats: THREE.Material[] = [];

  constructor() {
    // Smooth rounded anatomical capsule/sphere NPC geometry!
    const headGeo = new THREE.SphereGeometry(0.115, 14, 12);
    const hairGeo = new THREE.SphereGeometry(0.123, 14, 10, 0, Math.PI * 2, 0, Math.PI * 0.62);
    const neckGeo = new THREE.CylinderGeometry(0.048, 0.056, 0.09, 10);
    const torsoGeo = new THREE.CapsuleGeometry(0.165, 0.28, 6, 14);
    const armGeo = new THREE.CapsuleGeometry(0.048, 0.36, 5, 10);
    const handGeo = new THREE.SphereGeometry(0.042, 8, 8);
    const legGeo = new THREE.CapsuleGeometry(0.062, 0.44, 5, 10);
    const shoeGeo = new THREE.CapsuleGeometry(0.052, 0.11, 5, 8);
    shoeGeo.rotateX(Math.PI / 2);
    const bagGeo = new THREE.BoxGeometry(0.24, 0.28, 0.11);
    const umbPoleGeo = new THREE.CylinderGeometry(0.012, 0.012, 0.9, 6);
    const umbTopGeo = new THREE.SphereGeometry(0.54, 16, 10, 0, Math.PI * 2, 0, Math.PI * 0.46);

    this.sharedGeos.push(headGeo, hairGeo, neckGeo, torsoGeo, armGeo, handGeo, legGeo, shoeGeo, bagGeo, umbPoleGeo, umbTopGeo);

    const umbClearMat = new THREE.MeshPhysicalMaterial({
      color: 0xf1f5f9,
      transparent: true,
      opacity: 0.56,
      roughness: 0.14,
      metalness: 0.08,
      clearcoat: 0.7,
      side: THREE.DoubleSide,
    });
    const umbDarkMat = new THREE.MeshStandardMaterial({ color: 0x1e293b, roughness: 0.55, side: THREE.DoubleSide });
    const poleMat = new THREE.MeshStandardMaterial({ color: 0x94a3b8, metalness: 0.85, roughness: 0.25 });
    const shoeMat = new THREE.MeshStandardMaterial({ color: 0x0f1216, roughness: 0.72 });
    const bagMat = new THREE.MeshStandardMaterial({ color: 0x292524, roughness: 0.82 });
    this.sharedMats.push(umbClearMat, umbDarkMat, poleMat, shoeMat, bagMat);

    const makeNpcMesh = (idx: number) => {
      const g = new THREE.Group();
      const skinMat = new THREE.MeshStandardMaterial({ color: SKIN_TONES[idx % SKIN_TONES.length], roughness: 0.68 });
      const hairMat = new THREE.MeshStandardMaterial({ color: HAIR_COLORS[idx % HAIR_COLORS.length], roughness: 0.82 });
      const jacketMat = new THREE.MeshStandardMaterial({ color: JACKET_COLORS[idx % JACKET_COLORS.length], roughness: 0.76 });
      const pantsMat = new THREE.MeshStandardMaterial({ color: PANTS_COLORS[idx % PANTS_COLORS.length], roughness: 0.86 });
      this.sharedMats.push(skinMat, hairMat, jacketMat, pantsMat);

      // Rounded torso (adult proportions ~1.74m tall)
      const torso = new THREE.Mesh(torsoGeo, jacketMat);
      torso.scale.set(1.12, 1.0, 0.72);
      torso.position.y = 1.06;
      torso.castShadow = true;
      g.add(torso);

      // Occasional commuter backpack for authentic Tokyo vibe
      if (idx % 3 === 0) {
        const bag = new THREE.Mesh(bagGeo, bagMat);
        bag.position.set(0, 1.08, -0.16);
        g.add(bag);
      }

      // Neck, rounded Head & sculpted Hair cap
      const neck = new THREE.Mesh(neckGeo, skinMat);
      neck.position.y = 1.38;
      const head = new THREE.Mesh(headGeo, skinMat);
      head.scale.set(0.95, 1.08, 1.0);
      head.position.y = 1.5;
      const hair = new THREE.Mesh(hairGeo, hairMat);
      hair.position.set(0, 1.525, -0.01);
      g.add(neck, head, hair);

      // Articulated rounded legs + shoes
      const makeLeg = (sx: number) => {
        const pivot = new THREE.Group();
        pivot.position.set(sx, 0.78, 0);
        const leg = new THREE.Mesh(legGeo, pantsMat);
        leg.position.y = -0.32;
        const shoe = new THREE.Mesh(shoeGeo, shoeMat);
        shoe.position.set(0, -0.64, 0.045);
        pivot.add(leg, shoe);
        return pivot;
      };
      const leftLeg = makeLeg(-0.105);
      const rightLeg = makeLeg(0.105);
      g.add(leftLeg, rightLeg);

      // Articulated rounded arms + hands
      const makeArm = (sx: number) => {
        const pivot = new THREE.Group();
        pivot.position.set(sx, 1.28, 0);
        const arm = new THREE.Mesh(armGeo, jacketMat);
        arm.position.y = -0.22;
        const hand = new THREE.Mesh(handGeo, skinMat);
        hand.position.y = -0.45;
        pivot.add(arm, hand);
        return pivot;
      };
      const leftArm = makeArm(-0.24);
      const rightArm = makeArm(0.24);
      g.add(leftArm, rightArm);

      // Curved Japanese clear vinyl dome umbrella!
      const umbrella = new THREE.Group();
      umbrella.position.set(0.24, 1.48, 0.06);
      const pole = new THREE.Mesh(umbPoleGeo, poleMat);
      pole.position.y = 0.04;
      const dome = new THREE.Mesh(umbTopGeo, idx % 3 === 0 ? umbDarkMat : umbClearMat);
      dome.position.y = -0.02;
      umbrella.add(pole, dome);
      umbrella.visible = false;
      g.add(umbrella);

      return { g, leftLeg, rightLeg, leftArm, rightArm, umbrella };
    };

    const spawnList: { x: number; z: number; axis: 'x' | 'z'; min: number; max: number; dir: 1 | -1 }[] = [];

    // 1. Busy Tokyo Main Avenue Sidewalk walkers across expanded 7x7 city
    const sidewalkCoords = [-160, -80, 0, 80, 160];
    for (const rc of sidewalkCoords) {
      for (const side of [-1, 1]) {
        const off = rc + side * (HALF_ROAD + 1.9);
        const zStart = (side * 38) + (rc % 160 === 0 ? -90 : 90);
        spawnList.push({
          x: off,
          z: zStart,
          axis: 'z',
          min: -225,
          max: 225,
          dir: side === 1 ? -1 : 1,
        });
      }
    }

    // 2. Shibuya Scramble lively crossing walkers
    for (let i = 0; i < 10; i++) {
      const side = i % 2 === 0 ? 1 : -1;
      spawnList.push({
        x: -16 + (i % 5) * 8,
        z: side * 8.5,
        axis: 'x',
        min: -36,
        max: 36,
        dir: side === 1 ? 1 : -1,
      });
    }

    // 3. Narrow Yokocho Alley curb walkers (all 12 alleys!)
    for (const alley of NARROW_ALLEYS) {
      for (const side of [-1, 1]) {
        const curOff = alley.coord + side * 2.55;
        if (alley.axis === 'z') {
          spawnList.push({
            x: curOff,
            z: (alley.min + alley.max) / 2 + side * 11,
            axis: 'z',
            min: alley.min + 10,
            max: alley.max - 10,
            dir: side === 1 ? -1 : 1,
          });
        } else {
          spawnList.push({
            x: (alley.min + alley.max) / 2 + side * 11,
            z: curOff,
            axis: 'x',
            min: alley.min + 10,
            max: alley.max - 10,
            dir: side === 1 ? 1 : -1,
          });
        }
      }
    }

    // 4. Odaiba Bayfront Pier promenade walkers near Ferris Wheel!
    for (let i = 0; i < 6; i++) {
      spawnList.push({
        x: 96 + i * 9,
        z: 192 + (i % 2) * 3,
        axis: 'x',
        min: 92,
        max: 148,
        dir: i % 2 === 0 ? 1 : -1,
      });
    }

    // 5. Outer intersection crosswalk walkers
    for (const rc of ROAD_COORDS) {
      if (Math.abs(rc) === 80 || Math.abs(rc) === 240) {
        spawnList.push({ x: rc - HALF_ROAD - 1.8, z: -120, axis: 'z', min: -148, max: -92, dir: 1 });
      }
    }

    spawnList.forEach((sp, idx) => {
      const m = makeNpcMesh(idx);
      const speed = 1.25 + (idx % 5) * 0.16;
      const npc: Pedestrian = {
        group: m.g,
        leftLeg: m.leftLeg,
        rightLeg: m.rightLeg,
        leftArm: m.leftArm,
        rightArm: m.rightArm,
        umbrella: m.umbrella,
        x: sp.x,
        z: sp.z,
        axis: sp.axis,
        dirX: sp.axis === 'x' ? sp.dir : 0,
        dirZ: sp.axis === 'z' ? sp.dir : 0,
        minBound: sp.min,
        maxBound: sp.max,
        speed,
        phase: idx * 1.13,
        paused: false,
        staggerTimer: 0,
      };
      m.g.position.set(npc.x, 0, npc.z);
      m.g.rotation.y = Math.atan2(npc.dirX, npc.dirZ);
      this.group.add(m.g);
      this.npcs.push(npc);
    });
  }

  public setRaining(raining: boolean): void {
    for (const npc of this.npcs) {
      npc.umbrella.visible = raining;
    }
  }

  public update(dt: number, playerX: number, playerZ: number, playerSpeedMs: number): void {
    for (const npc of this.npcs) {
      if (npc.staggerTimer > 0) {
        npc.staggerTimer -= dt;
        continue;
      }

      const dx = playerX - npc.x;
      const dz = playerZ - npc.z;
      const distSq = dx * dx + dz * dz;

      if (distSq < 1.9 * 1.9 && playerSpeedMs > 0.8) {
        const dist = Math.sqrt(distSq) || 0.01;
        npc.x -= (dx / dist) * 0.85;
        npc.z -= (dz / dist) * 0.85;
        npc.staggerTimer = 0.65;
        npc.group.position.set(npc.x, 0, npc.z);
        continue;
      }

      const ahead = dx * npc.dirX + dz * npc.dirZ;
      npc.paused = distSq < 5.5 * 5.5 && ahead > 0.2 && playerSpeedMs > 1.2;

      if (!npc.paused) {
        npc.x += npc.dirX * npc.speed * dt;
        npc.z += npc.dirZ * npc.speed * dt;
        npc.phase += dt * npc.speed * 5.6;

        if (npc.axis === 'z') {
          if (npc.z > npc.maxBound) { npc.z = npc.maxBound; npc.dirZ = -1; }
          if (npc.z < npc.minBound) { npc.z = npc.minBound; npc.dirZ = 1; }
        } else {
          if (npc.x > npc.maxBound) { npc.x = npc.maxBound; npc.dirX = -1; }
          if (npc.x < npc.minBound) { npc.x = npc.minBound; npc.dirX = 1; }
        }
      }

      const swing = npc.paused ? 0 : Math.sin(npc.phase) * 0.48;
      npc.leftLeg.rotation.x = swing;
      npc.rightLeg.rotation.x = -swing;
      npc.leftArm.rotation.x = -swing * 0.72;
      npc.rightArm.rotation.x = npc.umbrella.visible ? -0.35 : swing * 0.72;

      const bob = npc.paused ? 0 : Math.abs(Math.cos(npc.phase)) * 0.045;
      npc.group.position.set(npc.x, bob, npc.z);
      npc.group.rotation.y = Math.atan2(npc.dirX, npc.dirZ);
    }
  }

  public dispose(): void {
    this.sharedGeos.forEach((g) => g.dispose());
    this.sharedMats.forEach((m) => m.dispose());
  }
}
