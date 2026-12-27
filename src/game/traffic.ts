import * as THREE from 'three';
import { TrafficLightNode } from './cityBuilder';
import { HALF_ROAD, LANE_OFFSET, ROAD_COORDS } from './cityLayout';
import { buildTrafficCarMesh } from './vehicles';

type Axis = 'x' | 'z';

export interface TrafficAgent {
  id: number;
  group: THREE.Group;
  tailMeshes: THREE.Mesh[];
  x: number;
  z: number;
  heading: number;
  speed: number;
  targetSpeed: number;
  axis: Axis;
  dir: 1 | -1;
  roadCoord: number;
  width: number;
  length: number;
  lastDecisionCross: string;
  braking: boolean;
}

const TRAFFIC_COLORS = [
  0xe2e8f0, 0x1e293b, 0x991b1b, 0x1d4ed8, 0x0f172a, 0x475569, 0xd6d3d1, 0x3f6212, 0x6b21a8,
];

export class TrafficSystem {
  public readonly group = new THREE.Group();
  public agents: TrafficAgent[] = [];
  private lightNodes: TrafficLightNode[];
  private cycleTime = 0;
  private readonly sharedMats: {
    tireMat: THREE.MeshStandardMaterial;
    glassMat: THREE.MeshStandardMaterial;
    headMat: THREE.MeshBasicMaterial;
    tailMatOff: THREE.MeshBasicMaterial;
    tailMatOn: THREE.MeshBasicMaterial;
  };
  private readonly CYCLE_LEN = 25;

  constructor(lightNodes: TrafficLightNode[]) {
    this.lightNodes = lightNodes;
    this.sharedMats = {
      tireMat: new THREE.MeshStandardMaterial({ color: 0x14161a, roughness: 0.9 }),
      glassMat: new THREE.MeshStandardMaterial({ color: 0x152230, roughness: 0.12, metalness: 0.72 }),
      headMat: new THREE.MeshBasicMaterial({ color: 0xf4f9ff }),
      tailMatOff: new THREE.MeshBasicMaterial({ color: 0x6b1117 }),
      tailMatOn: new THREE.MeshBasicMaterial({ color: 0xff2233 }),
    };
  }

  public setCount(count: number): void {
    while (this.agents.length > count) {
      const a = this.agents.pop()!;
      this.group.remove(a.group);
    }
    while (this.agents.length < count) {
      this.spawnAgent(this.agents.length);
    }
  }

  public setNightMode(nightFactor: number): void {
    this.sharedMats.headMat.color.setHex(nightFactor > 0.3 ? 0xf8fbff : 0xcbd5e1);
  }

  public getLightState(ix: number, iz: number, axis: Axis): 'green' | 'yellow' | 'red' {
    const phaseOffset = (Math.abs(ix + iz) / 80) * 4.0;
    const t = (this.cycleTime + phaseOffset) % this.CYCLE_LEN;
    if (axis === 'z') {
      if (t < 10) return 'green';
      if (t < 12.5) return 'yellow';
      return 'red';
    } else {
      if (t >= 12.5 && t < 22.5) return 'green';
      if (t >= 22.5) return 'yellow';
      return 'red';
    }
  }

  // Authentic Japan LEFT-HAND driving lane offset!
  private getLeftLaneOffset(axis: Axis, dir: 1 | -1): number {
    if (axis === 'x') {
      // Moving +X faces East; left side is -Z
      return dir === 1 ? -LANE_OFFSET : LANE_OFFSET;
    } else {
      // Moving +Z faces South; left side is +X
      return dir === 1 ? LANE_OFFSET : -LANE_OFFSET;
    }
  }

  private spawnAgent(idx: number): void {
    const kinds: ('taxi' | 'sedan' | 'hatch' | 'van' | 'coupe' | 'bus')[] = [
      'taxi', 'sedan', 'hatch', 'coupe', 'taxi', 'van', 'bus', 'sedan',
    ];
    const kind = kinds[idx % kinds.length];
    const color = TRAFFIC_COLORS[idx % TRAFFIC_COLORS.length];
    const built = buildTrafficCarMesh(kind, color, this.sharedMats);

    const axis: Axis = idx % 2 === 0 ? 'x' : 'z';
    const dir: 1 | -1 = idx % 4 < 2 ? 1 : -1;
    const roadCoord = ROAD_COORDS[(idx * 3 + 1) % ROAD_COORDS.length];
    const spread = ((idx * 67) % 420) - 210;

    let x = 0;
    let z = 0;
    let heading = 0;
    const laneOff = this.getLeftLaneOffset(axis, dir);
    if (axis === 'x') {
      x = spread;
      z = roadCoord + laneOff;
      heading = dir === 1 ? -Math.PI / 2 : Math.PI / 2;
    } else {
      z = spread;
      x = roadCoord + laneOff;
      heading = dir === 1 ? Math.PI : 0;
    }

    built.group.position.set(x, 0, z);
    built.group.rotation.y = heading;
    this.group.add(built.group);

    this.agents.push({
      id: idx,
      group: built.group,
      tailMeshes: built.tailMeshes,
      x,
      z,
      heading,
      speed: 7.5 + (idx % 4) * 1.4,
      targetSpeed: 9 + (idx % 4) * 1.4,
      axis,
      dir,
      roadCoord,
      width: built.width,
      length: built.length,
      lastDecisionCross: '',
      braking: false,
    });
  }

  public update(dt: number, playerX: number, playerZ: number): void {
    this.cycleTime = (this.cycleTime + dt) % this.CYCLE_LEN;

    for (const node of this.lightNodes) {
      const ns = this.getLightState(node.ix, node.iz, 'z');
      const ew = this.getLightState(node.ix, node.iz, 'x');
      (node.nsGreenMesh.material as THREE.MeshBasicMaterial).color.setHex(ns === 'green' ? 0x22c55e : 0x111d17);
      (node.nsYellowMesh.material as THREE.MeshBasicMaterial).color.setHex(ns === 'yellow' ? 0xf59e0b : 0x262115);
      (node.nsRedMesh.material as THREE.MeshBasicMaterial).color.setHex(ns === 'red' ? 0xef4444 : 0x261515);

      (node.ewGreenMesh.material as THREE.MeshBasicMaterial).color.setHex(ew === 'green' ? 0x22c55e : 0x111d17);
      (node.ewYellowMesh.material as THREE.MeshBasicMaterial).color.setHex(ew === 'yellow' ? 0xf59e0b : 0x262115);
      (node.ewRedMesh.material as THREE.MeshBasicMaterial).color.setHex(ew === 'red' ? 0xef4444 : 0x261515);
    }

    for (const a of this.agents) {
      const fx = -Math.sin(a.heading);
      const fz = -Math.cos(a.heading);
      let shouldStop = false;

      const coordAlong = a.axis === 'x' ? a.x : a.z;
      for (const cross of ROAD_COORDS) {
        if (Math.abs(a.roadCoord) > 80 || Math.abs(cross) > 80) continue;
        const dist = (cross - coordAlong) * a.dir;
        if (dist > HALF_ROAD - 0.5 && dist < HALF_ROAD + 8.5) {
          const ix = a.axis === 'x' ? cross : a.roadCoord;
          const iz = a.axis === 'x' ? a.roadCoord : cross;
          if (this.getLightState(ix, iz, a.axis) !== 'green') {
            shouldStop = true;
            break;
          }
        }
      }

      if (!shouldStop) {
        for (const other of this.agents) {
          if (other.id === a.id) continue;
          const dx = other.x - a.x;
          const dz = other.z - a.z;
          const forward = dx * fx + dz * fz;
          const lateral = Math.abs(-dx * fz + dz * fx);
          if (forward > 0.5 && forward < 10.5 && lateral < 2.2) {
            shouldStop = true;
            break;
          }
        }
      }

      if (!shouldStop) {
        const dx = playerX - a.x;
        const dz = playerZ - a.z;
        const forward = dx * fx + dz * fz;
        const lateral = Math.abs(-dx * fz + dz * fx);
        if (forward > 0.5 && forward < 9.5 && lateral < 2.4) {
          shouldStop = true;
        }
      }

      const desiredSpeed = shouldStop ? 0 : a.targetSpeed;
      const prevSpeed = a.speed;
      if (a.speed < desiredSpeed) a.speed = Math.min(desiredSpeed, a.speed + 5.6 * dt);
      else a.speed = Math.max(desiredSpeed, a.speed - 12 * dt);

      const isBraking = a.speed < prevSpeed - 0.02 || a.speed < 0.35;
      if (isBraking !== a.braking) {
        a.braking = isBraking;
        const mat = isBraking ? this.sharedMats.tailMatOn : this.sharedMats.tailMatOff;
        for (const tm of a.tailMeshes) tm.material = mat;
      }

      a.x += fx * a.speed * dt;
      a.z += fz * a.speed * dt;

      const posAlong = a.axis === 'x' ? a.x : a.z;
      if (posAlong > 246 || posAlong < -246) {
        const edgeCross = posAlong > 0 ? 240 : -240;
        if (Math.abs(posAlong - edgeCross) < 6.5) {
          this.turnAgent(a, edgeCross, posAlong > 0 ? -1 : 1);
        }
      } else {
        for (const cross of ROAD_COORDS) {
          if (Math.abs(posAlong - cross) < 1.2) {
            const key = `${a.roadCoord}_${cross}`;
            if (a.lastDecisionCross !== key) {
              a.lastDecisionCross = key;
              if (Math.abs(cross) <= 240 && Math.random() < 0.28) {
                const newDir: 1 | -1 = cross >= 240 ? -1 : cross <= -240 ? 1 : Math.random() > 0.5 ? 1 : -1;
                this.turnAgent(a, cross, newDir);
                break;
              }
            }
          }
        }
      }

      const laneOff = this.getLeftLaneOffset(a.axis, a.dir);
      if (a.axis === 'x') {
        a.z = THREE.MathUtils.lerp(a.z, a.roadCoord + laneOff, Math.min(1, dt * 6));
        a.heading = a.dir === 1 ? -Math.PI / 2 : Math.PI / 2;
      } else {
        a.x = THREE.MathUtils.lerp(a.x, a.roadCoord + laneOff, Math.min(1, dt * 6));
        a.heading = a.dir === 1 ? Math.PI : 0;
      }

      a.group.position.set(a.x, 0, a.z);
      a.group.rotation.y = a.heading;
    }
  }

  private turnAgent(a: TrafficAgent, crossCoord: number, newDir: 1 | -1): void {
    const newAxis: Axis = a.axis === 'x' ? 'z' : 'x';
    a.axis = newAxis;
    a.dir = newDir;
    a.roadCoord = crossCoord;
    a.lastDecisionCross = `${a.roadCoord}_${crossCoord}`;
    const laneOff = this.getLeftLaneOffset(a.axis, a.dir);
    if (a.axis === 'x') {
      a.z = a.roadCoord + laneOff;
      a.heading = a.dir === 1 ? -Math.PI / 2 : Math.PI / 2;
    } else {
      a.x = a.roadCoord + laneOff;
      a.heading = a.dir === 1 ? Math.PI : 0;
    }
  }

  public dispose(): void {
    this.group.traverse((obj) => {
      if (obj instanceof THREE.Mesh) {
        obj.geometry.dispose();
        if (
          obj.material !== this.sharedMats.tireMat &&
          obj.material !== this.sharedMats.glassMat &&
          obj.material !== this.sharedMats.headMat &&
          obj.material !== this.sharedMats.tailMatOff &&
          obj.material !== this.sharedMats.tailMatOn
        ) {
          if (Array.isArray(obj.material)) obj.material.forEach((m) => m.dispose());
          else obj.material.dispose();
        }
      }
    });
    Object.values(this.sharedMats).forEach((m) => m.dispose());
  }
}
