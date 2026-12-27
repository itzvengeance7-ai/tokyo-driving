import * as THREE from 'three';
import {
  AABB,
  ALLEY_WIDTH,
  buildCityData,
  HALF_ROAD,
  NARROW_ALLEYS,
  RIVER_HALF_WIDTH,
  RIVER_Z,
  ROAD_COORDS,
  ROAD_WIDTH,
  TUNNELS,
} from './cityLayout';
import { makeLeafCanopy, makeWater } from './realism';
import { TextureBundle } from './textures';

export interface TrafficLightNode {
  ix: number;
  iz: number;
  nsGreenMesh: THREE.Mesh;
  nsYellowMesh: THREE.Mesh;
  nsRedMesh: THREE.Mesh;
  ewGreenMesh: THREE.Mesh;
  ewYellowMesh: THREE.Mesh;
  ewRedMesh: THREE.Mesh;
}

export interface CityBuildResult {
  group: THREE.Group;
  colliders: AABB[];
  facadeMaterials: THREE.MeshStandardMaterial[];
  streetLampBulbMat: THREE.MeshBasicMaterial;
  streetLampPoolMat: THREE.MeshBasicMaterial;
  neonSignMaterials: THREE.MeshBasicMaterial[];
  neonGlowPoolsMat: THREE.MeshBasicMaterial[];
  waterMesh: THREE.Mesh;
  roadMat: THREE.MeshStandardMaterial;
  trafficLightNodes: TrafficLightNode[];
  fountainWaterMesh: THREE.Mesh | null;
  beaconLightMat: THREE.MeshBasicMaterial;
  ferrisWheelGroup: THREE.Group;
  ferrisGondolas: THREE.Object3D[];
  dispose: () => void;
}

function makeRoadSignTexture(label: string, subLabel: string, bg: string, border: string): THREE.CanvasTexture {
  const c = document.createElement('canvas');
  c.width = 512;
  c.height = 128;
  const ctx = c.getContext('2d')!;
  ctx.fillStyle = bg;
  ctx.fillRect(0, 0, 512, 128);
  ctx.strokeStyle = border;
  ctx.lineWidth = 8;
  ctx.strokeRect(6, 6, 500, 116);
  ctx.fillStyle = '#ffffff';
  ctx.font = 'bold 42px sans-serif';
  ctx.textAlign = 'center';
  ctx.fillText(label, 256, 62);
  ctx.font = '600 24px sans-serif';
  ctx.fillStyle = '#fde68a';
  ctx.fillText(subLabel, 256, 100);
  const tex = new THREE.CanvasTexture(c);
  tex.colorSpace = THREE.SRGBColorSpace;
  return tex;
}

function makeChevronTexture(): THREE.CanvasTexture {
  const c = document.createElement('canvas');
  c.width = 512;
  c.height = 64;
  const ctx = c.getContext('2d')!;
  ctx.fillStyle = '#f59e0b';
  ctx.fillRect(0, 0, 512, 64);
  ctx.fillStyle = '#0f172a';
  for (let x = -64; x < 576; x += 64) {
    ctx.beginPath();
    ctx.moveTo(x, 0);
    ctx.lineTo(x + 32, 0);
    ctx.lineTo(x, 64);
    ctx.lineTo(x - 32, 64);
    ctx.closePath();
    ctx.fill();
  }
  const tex = new THREE.CanvasTexture(c);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.wrapS = THREE.RepeatWrapping;
  tex.repeat.set(2, 1);
  return tex;
}

export function buildTokyoCity(textures: TextureBundle): CityBuildResult {
  const group = new THREE.Group();
  const data = buildCityData();
  const geometries: THREE.BufferGeometry[] = [];
  const materials: THREE.Material[] = [];
  const extraTextures: THREE.Texture[] = [];

  const trackGeo = <T extends THREE.BufferGeometry>(g: T): T => {
    geometries.push(g);
    return g;
  };
  const trackMat = <T extends THREE.Material>(m: T): T => {
    materials.push(m);
    return m;
  };
  const trackTex = <T extends THREE.Texture>(t: T): T => {
    extraTextures.push(t);
    return t;
  };

  // --- Physically-based Tokyo Materials with Tangent-Space Normal Maps ---
  const terrainMat = trackMat(
    new THREE.MeshStandardMaterial({
      color: 0x355231,
      map: textures.grass,
      roughness: 0.94,
      metalness: 0,
    }),
  );

  // Glossy wet-ready Tokyo asphalt reflecting sky, neon, & headlights with crisp surface micro-normal!
  const roadMat = trackMat(
    new THREE.MeshStandardMaterial({
      color: 0x2c323c,
      map: textures.asphalt,
      roughnessMap: textures.asphaltRoughness,
      normalMap: textures.asphaltNormal,
      normalScale: new THREE.Vector2(0.85, 0.85),
      roughness: 0.8,
      metalness: 0.28,
      envMapIntensity: 1.65,
    }),
  );

  const alleyAsphaltMat = trackMat(
    new THREE.MeshStandardMaterial({
      color: 0x252a33,
      map: textures.asphalt,
      roughnessMap: textures.asphaltRoughness,
      normalMap: textures.asphaltNormal,
      normalScale: new THREE.Vector2(0.75, 0.75),
      roughness: 0.68,
      metalness: 0.34,
      envMapIntensity: 1.75,
    }),
  );

  const sidewalkMat = trackMat(
    new THREE.MeshStandardMaterial({
      color: 0x767c87,
      map: textures.sidewalk,
      normalMap: textures.sidewalkNormal,
      normalScale: new THREE.Vector2(0.7, 0.7),
      roughness: 0.76,
      metalness: 0.1,
    }),
  );

  const tunnelWallMat = trackMat(
    new THREE.MeshStandardMaterial({
      color: 0x7b8391,
      map: textures.tunnelWall,
      normalMap: textures.tunnelWallNormal,
      normalScale: new THREE.Vector2(1.15, 1.15),
      roughness: 0.66,
      metalness: 0.14,
      side: THREE.DoubleSide,
    }),
  );

  const whiteLineMat = trackMat(
    new THREE.MeshBasicMaterial({
      color: 0xeaf0f6,
      polygonOffset: true,
      polygonOffsetFactor: -1,
      polygonOffsetUnits: -1,
    }),
  );
  const yellowLineMat = trackMat(
    new THREE.MeshBasicMaterial({
      color: 0xf59e0b,
      polygonOffset: true,
      polygonOffsetFactor: -1,
      polygonOffsetUnits: -1,
    }),
  );
  const darkMetalMat = trackMat(
    new THREE.MeshStandardMaterial({
      color: 0x1d232c,
      roughness: 0.36,
      metalness: 0.84,
      envMapIntensity: 1.35,
    }),
  );
  const concreteMat = trackMat(
    new THREE.MeshStandardMaterial({
      color: 0x6b7280,
      normalMap: textures.sidewalkNormal,
      normalScale: new THREE.Vector2(0.35, 0.35),
      roughness: 0.82,
      metalness: 0.08,
    }),
  );
  const roofMat = trackMat(
    new THREE.MeshStandardMaterial({
      color: 0x262d38,
      roughness: 0.86,
      metalness: 0.14,
    }),
  );
  const toriiRedMat = trackMat(
    new THREE.MeshStandardMaterial({
      color: 0xb91c1c,
      roughness: 0.32,
      metalness: 0.12,
    }),
  );
  const chevronTex = trackTex(makeChevronTexture());
  const chevronMat = trackMat(
    new THREE.MeshBasicMaterial({ map: chevronTex }),
  );

  // Building facades with matching emissive, roughness, & tangent-space normal maps!
  const makeFacadeMat = (
    pair: {
      map: THREE.CanvasTexture;
      emissiveMap: THREE.CanvasTexture;
      roughnessMap: THREE.CanvasTexture;
      normalMap: THREE.CanvasTexture;
    },
    rough: number,
    metal: number,
    normStrength: number,
  ) =>
    trackMat(
      new THREE.MeshStandardMaterial({
        map: pair.map,
        roughnessMap: pair.roughnessMap,
        normalMap: pair.normalMap,
        normalScale: new THREE.Vector2(normStrength, normStrength),
        emissive: new THREE.Color(0xffffff),
        emissiveMap: pair.emissiveMap,
        emissiveIntensity: 0.9,
        roughness: rough,
        metalness: metal,
        envMapIntensity: 1.35,
      }),
    );

  const glassTowerMat = makeFacadeMat(textures.facades.glassTower, 0.48, 0.78, 0.9);
  const neonTowerMat = makeFacadeMat(textures.facades.neonTower, 0.68, 0.35, 0.75);
  const izakayaMat = makeFacadeMat(textures.facades.izakaya, 0.82, 0.12, 0.8);
  const mansionMat = makeFacadeMat(textures.facades.mansion, 0.78, 0.16, 0.85);
  const facadeMaterials = [glassTowerMat, neonTowerMat, izakayaMat, mansionMat];

  // --- Extended Tokyo Ground (7x7 Grid up to ±278) & Tokyo Bay Ocean ---
  const outerGround = new THREE.Mesh(trackGeo(new THREE.PlaneGeometry(1600, 1200)), terrainMat);
  outerGround.rotation.x = -Math.PI / 2;
  outerGround.position.set(0, -0.14, -340);
  outerGround.receiveShadow = true;
  group.add(outerGround);

  // City concrete bases north and south of Sumida River (up to z = 258 waterfront seawall)
  const cityNorthBase = new THREE.Mesh(trackGeo(new THREE.BoxGeometry(568, 0.16, 294)), sidewalkMat);
  cityNorthBase.position.set(0, -0.09, -120);
  cityNorthBase.receiveShadow = true;
  group.add(cityNorthBase);

  const citySouthBase = new THREE.Mesh(trackGeo(new THREE.BoxGeometry(568, 0.16, 206)), sidewalkMat);
  citySouthBase.position.set(0, -0.09, 155);
  citySouthBase.receiveShadow = true;
  group.add(citySouthBase);

  // Distant Tokyo skyline silhouette ring (wider for expanded 7x7 city!)
  const skylineGeo = trackGeo(new THREE.BoxGeometry(1, 1, 1));
  const skylineMat = trackMat(
    new THREE.MeshStandardMaterial({
      color: 0x151e2d,
      emissive: 0x1b2b42,
      emissiveIntensity: 0.48,
      roughness: 0.62,
      metalness: 0.42,
    }),
  );
  const skyCount = 72;
  const skyInst = new THREE.InstancedMesh(skylineGeo, skylineMat, skyCount);
  const dummy = new THREE.Object3D();
  let skyPlaced = 0;
  for (let i = 0; i < skyCount; i++) {
    const ang = (i / skyCount) * Math.PI * 2;
    const rad = 365 + (i % 5) * 28;
    const sx = Math.cos(ang) * rad;
    const sz = Math.sin(ang) * rad;
    // Leave open vista over Tokyo Bay to the south
    if (sz > 280) {
      dummy.position.set(0, -100, 0);
      dummy.scale.set(0.01, 0.01, 0.01);
    } else {
      const h = 50 + ((i * 31) % 108);
      const w = 22 + ((i * 13) % 28);
      dummy.position.set(sx, h / 2 - 1, sz);
      dummy.rotation.set(0, -ang, 0);
      dummy.scale.set(w, h, 22);
    }
    dummy.updateMatrix();
    skyInst.setMatrixAt(skyPlaced++, dummy.matrix);
  }
  skyInst.instanceMatrix.needsUpdate = true;
  skyInst.computeBoundingSphere();
  group.add(skyInst);

  // --- Sumida River, Tokyo Bay Waterfront & Rainbow Arch Bridges ---
  const waterMat = trackMat(
    new THREE.MeshStandardMaterial({
      color: 0x0a2540,
      roughness: 0.1,
      metalness: 0.72,
      envMapIntensity: 2.1,
    }),
  );
  const waterMesh = makeWater(trackGeo(new THREE.PlaneGeometry(1600, RIVER_HALF_WIDTH * 2 + 2)));
  waterMesh.rotation.x = -Math.PI / 2;
  waterMesh.position.set(0, -1.65, RIVER_Z);
  group.add(waterMesh);

  // Vast reflective Tokyo Bay opening south of z = 258
  const bayWater = makeWater(trackGeo(new THREE.PlaneGeometry(1800, 620)));
  bayWater.rotation.x = -Math.PI / 2;
  bayWater.position.set(0, -1.5, 568);
  group.add(bayWater);

  // Concrete seawall & harbor guardrail along Tokyo Bay Promenade
  const seawall = new THREE.Mesh(trackGeo(new THREE.BoxGeometry(572, 1.9, 1.6)), concreteMat);
  seawall.position.set(0, -0.82, 258.4);
  const bayRail = new THREE.Mesh(trackGeo(new THREE.BoxGeometry(570, 0.95, 0.24)), darkMetalMat);
  bayRail.position.set(0, 0.52, 258.4);
  group.add(seawall, bayRail);

  const bankGeo = trackGeo(new THREE.BoxGeometry(572, 1.9, 1.2));
  const nBank = new THREE.Mesh(bankGeo, concreteMat);
  nBank.position.set(0, -0.82, RIVER_Z - RIVER_HALF_WIDTH - 0.5);
  const sBank = new THREE.Mesh(bankGeo, concreteMat);
  sBank.position.set(0, -0.82, RIVER_Z + RIVER_HALF_WIDTH + 0.5);
  group.add(nBank, sBank);

  // River guardrails outside bridges
  for (let i = 0; i < ROAD_COORDS.length + 1; i++) {
    const startX = i === 0 ? -280 : ROAD_COORDS[i - 1] + HALF_ROAD + 1.2;
    const endX = i === ROAD_COORDS.length ? 280 : ROAD_COORDS[i] - HALF_ROAD - 1.2;
    const segLen = endX - startX;
    if (segLen <= 2) continue;
    const midX = (startX + endX) / 2;
    const railGeo = trackGeo(new THREE.BoxGeometry(segLen, 0.9, 0.22));
    const nR = new THREE.Mesh(railGeo, darkMetalMat);
    nR.position.set(midX, 0.5, RIVER_Z - RIVER_HALF_WIDTH - 0.5);
    const sR = new THREE.Mesh(railGeo, darkMetalMat);
    sR.position.set(midX, 0.5, RIVER_Z + RIVER_HALF_WIDTH + 0.5);
    group.add(nR, sR);
  }

  // --- Main Tokyo Avenues (wet asphalt with normal map!) ---
  const roadLen = 544;
  const nsGeo = trackGeo(new THREE.PlaneGeometry(ROAD_WIDTH, roadLen));
  const ewGeo = trackGeo(new THREE.PlaneGeometry(roadLen, ROAD_WIDTH));

  const bridgeGlowMat = trackMat(new THREE.MeshBasicMaterial({ color: 0xe0f2fe }));

  for (const rx of ROAD_COORDS) {
    const road = new THREE.Mesh(nsGeo, roadMat);
    road.rotation.x = -Math.PI / 2;
    road.position.set(rx, 0.01, 0);
    road.receiveShadow = true;
    group.add(road);

    // Skip open arch bridge on East Harbor road where the Bayside Tunnel encloses the river crossing
    const coveredByTunnel = TUNNELS.some((t) => t.axis === 'z' && t.coord === rx && t.start < RIVER_Z && t.end > RIVER_Z);
    const deck = new THREE.Mesh(
      trackGeo(new THREE.BoxGeometry(ROAD_WIDTH + 3.6, 0.72, RIVER_HALF_WIDTH * 2 + 4)),
      concreteMat,
    );
    deck.position.set(rx, -0.37, RIVER_Z);
    group.add(deck);

    if (!coveredByTunnel) {
      for (const side of [-1, 1]) {
        const parapet = new THREE.Mesh(
          trackGeo(new THREE.BoxGeometry(0.65, 1.15, RIVER_HALF_WIDTH * 2 + 4)),
          concreteMat,
        );
        parapet.position.set(rx + side * (HALF_ROAD + 1.25), 0.55, RIVER_Z);
        group.add(parapet);

        const arch = new THREE.Mesh(
          trackGeo(new THREE.TorusGeometry(RIVER_HALF_WIDTH, 0.48, 8, 28, Math.PI)),
          rx === 0 ? bridgeGlowMat : darkMetalMat,
        );
        arch.position.set(rx + side * (HALF_ROAD + 1.25), 0.3, RIVER_Z);
        arch.rotation.y = Math.PI / 2;
        group.add(arch);
      }
    }

    // Japanese crisp center double yellow + white edge markings
    for (let z = -260; z <= 260; z += 8) {
      const inCross = ROAD_COORDS.some((c) => Math.abs(z - c) < HALF_ROAD + 1.5);
      if (inCross) continue;
      for (const off of [-0.18, 0.18]) {
        const line = new THREE.Mesh(trackGeo(new THREE.PlaneGeometry(0.14, 7.6)), yellowLineMat);
        line.rotation.x = -Math.PI / 2;
        line.position.set(rx + off, 0.025, z);
        group.add(line);
      }
      for (const edge of [-HALF_ROAD + 0.32, HALF_ROAD - 0.32]) {
        const edgeLine = new THREE.Mesh(trackGeo(new THREE.PlaneGeometry(0.16, 7.8)), whiteLineMat);
        edgeLine.rotation.x = -Math.PI / 2;
        edgeLine.position.set(rx + edge, 0.025, z);
        group.add(edgeLine);
      }
    }
  }

  for (const rz of ROAD_COORDS) {
    const road = new THREE.Mesh(ewGeo, roadMat);
    road.rotation.x = -Math.PI / 2;
    road.position.set(0, 0.012, rz);
    road.receiveShadow = true;
    group.add(road);

    for (let x = -260; x <= 260; x += 8) {
      const inCross = ROAD_COORDS.some((c) => Math.abs(x - c) < HALF_ROAD + 1.5);
      if (inCross) continue;
      for (const off of [-0.18, 0.18]) {
        const line = new THREE.Mesh(trackGeo(new THREE.PlaneGeometry(7.6, 0.14)), yellowLineMat);
        line.rotation.x = -Math.PI / 2;
        line.position.set(x, 0.025, rz + off);
        group.add(line);
      }
      for (const edge of [-HALF_ROAD + 0.32, HALF_ROAD - 0.32]) {
        const edgeLine = new THREE.Mesh(trackGeo(new THREE.PlaneGeometry(7.8, 0.16)), whiteLineMat);
        edgeLine.rotation.x = -Math.PI / 2;
        edgeLine.position.set(x, 0.025, rz + edge);
        group.add(edgeLine);
      }
    }
  }

  // --- DRIVABLE HIGHWAY TUNNELS (Arched Vaults, Tiled Walls, LED Ceiling Strips!) ---
  const ledStripWhiteMat = trackMat(new THREE.MeshBasicMaterial({ color: 0xf1f5ff }));
  const ledStripAmberMat = trackMat(new THREE.MeshBasicMaterial({ color: 0xffc864 }));
  const tunnelPoolMat = trackMat(
    new THREE.MeshBasicMaterial({
      color: 0xffd58a,
      map: textures.glowPool,
      transparent: true,
      opacity: 0.24,
      depthWrite: false,
      blending: THREE.AdditiveBlending,
    }),
  );

  for (const t of TUNNELS) {
    const tGroup = new THREE.Group();
    const len = t.end - t.start;
    const mid = (t.start + t.end) / 2;
    const hw = t.width / 2;

    if (t.axis === 'z') {
      tGroup.position.set(t.coord, 0, mid);
    } else {
      tGroup.position.set(mid, 0, t.coord);
      tGroup.rotation.y = Math.PI / 2;
    }

    // Thick concrete side walls (matching collider thickness)
    for (const side of [-1, 1]) {
      const wall = new THREE.Mesh(
        trackGeo(new THREE.BoxGeometry(1.15, t.height * 0.72, len)),
        tunnelWallMat,
      );
      wall.position.set(side * (hw + 0.58), t.height * 0.36, 0);
      wall.receiveShadow = true;
      tGroup.add(wall);

      // Safety yellow/amber reflector curb along tunnel walls
      const curb = new THREE.Mesh(trackGeo(new THREE.BoxGeometry(0.28, 0.5, len)), concreteMat);
      curb.position.set(side * (hw - 0.14), 0.25, 0);
      tGroup.add(curb);

      // Amber edge LED guide dots along lower wall
      for (let pz = -len / 2 + 4; pz <= len / 2 - 4; pz += 8) {
        const dot = new THREE.Mesh(trackGeo(new THREE.BoxGeometry(0.08, 0.12, 0.85)), ledStripAmberMat);
        dot.position.set(side * (hw - 0.02), 1.35, pz);
        tGroup.add(dot);
      }
    }

    // Arched concrete vault ceiling shell
    const vaultGeo = trackGeo(
      new THREE.CylinderGeometry(hw + 0.65, hw + 0.65, len, 20, 1, true, 0, Math.PI),
    );
    vaultGeo.rotateZ(Math.PI / 2);
    vaultGeo.rotateY(Math.PI / 2);
    vaultGeo.scale(1, 0.42, 1);
    const vault = new THREE.Mesh(vaultGeo, tunnelWallMat);
    vault.position.y = t.height * 0.64;
    tGroup.add(vault);

    // Outer structural flat concrete deck roof above vault (for realism from chase/menu view)
    const roofSlab = new THREE.Mesh(
      trackGeo(new THREE.BoxGeometry(t.width + 2.6, 0.9, len + 1.2)),
      concreteMat,
    );
    roofSlab.position.y = t.height + 0.45;
    roofSlab.castShadow = true;
    tGroup.add(roofSlab);

    // Overhead structural concrete ribs every 10m
    for (let pz = -len / 2 + 5; pz <= len / 2 - 5; pz += 10) {
      const rib = new THREE.Mesh(
        trackGeo(new THREE.BoxGeometry(t.width + 0.8, 0.35, 0.65)),
        darkMetalMat,
      );
      rib.position.set(0, t.height - 0.1, pz);
      tGroup.add(rib);
    }

    // Continuous dual LED ceiling strip arrays (bright iconic Japanese expressway look!)
    const isWarm = t.id === 't_shinjuku';
    const stripMat = isWarm ? ledStripAmberMat : ledStripWhiteMat;
    for (const sx of [-3.4, 3.4]) {
      for (let pz = -len / 2 + 4; pz <= len / 2 - 4; pz += 7.5) {
        const strip = new THREE.Mesh(trackGeo(new THREE.BoxGeometry(0.45, 0.12, 4.2)), stripMat);
        strip.position.set(sx, t.height - 0.34, pz);
        tGroup.add(strip);
      }
      // Subtle floor light reflection strips
      for (let pz = -len / 2 + 8; pz <= len / 2 - 8; pz += 15) {
        const pool = new THREE.Mesh(trackGeo(new THREE.PlaneGeometry(7.5, 11.5)), tunnelPoolMat);
        pool.rotation.x = -Math.PI / 2;
        pool.position.set(sx, 0.045, pz);
        tGroup.add(pool);
      }
    }

    // Portal Headers with Hazard Chevrons & Green Expressway Name Signs!
    const signTex = trackTex(
      makeRoadSignTexture(
        t.name.toUpperCase(),
        `HEIGHT ${t.height.toFixed(1)}M · HEADLIGHTS ON`,
        '#065f46',
        '#e2e8f0',
      ),
    );
    const signMat = trackMat(new THREE.MeshBasicMaterial({ map: signTex }));
    for (const endDir of [-1, 1]) {
      const portalZ = endDir * (len / 2 + 0.6);
      const beam = new THREE.Mesh(
        trackGeo(new THREE.BoxGeometry(t.width + 2.8, 1.85, 1.4)),
        concreteMat,
      );
      beam.position.set(0, t.height + 0.35, portalZ);
      tGroup.add(beam);

      const chev = new THREE.Mesh(trackGeo(new THREE.PlaneGeometry(t.width + 1.4, 0.72)), chevronMat);
      chev.position.set(0, t.height - 0.25, portalZ + endDir * 0.72);
      if (endDir === -1) chev.rotation.y = Math.PI;
      tGroup.add(chev);

      const sign = new THREE.Mesh(trackGeo(new THREE.PlaneGeometry(7.6, 1.8)), signMat);
      sign.position.set(0, t.height + 1.15, portalZ + endDir * 0.74);
      if (endDir === -1) sign.rotation.y = Math.PI;
      tGroup.add(sign);
    }

    group.add(tGroup);
  }

  // --- ELEVATED SHUTO EXPRESSWAY VIADUCT spanning East-West across z = -160! ---
  {
    const viaZ = -160;
    const viaY = 12.2;
    const viaW = 14.5;
    const viaLen = 580;

    const deck = new THREE.Mesh(trackGeo(new THREE.BoxGeometry(viaLen, 1.25, viaW)), concreteMat);
    deck.position.set(0, viaY, viaZ);
    deck.castShadow = true;
    deck.receiveShadow = true;
    group.add(deck);

    // Side noise barriers & overhead amber highway lamp arches
    for (const sz of [-1, 1]) {
      const barrier = new THREE.Mesh(trackGeo(new THREE.BoxGeometry(viaLen, 1.3, 0.48)), concreteMat);
      barrier.position.set(0, viaY + 1.15, viaZ + sz * (viaW / 2 - 0.24));
      group.add(barrier);
    }

    // Massive concrete support piers safely positioned between intersections!
    const pierPositions = [-200, -120, -40, 40, 120, 200];
    for (const px of pierPositions) {
      const col = new THREE.Mesh(trackGeo(new THREE.BoxGeometry(2.8, viaY - 0.6, 2.2)), concreteMat);
      col.position.set(px, (viaY - 0.6) / 2, viaZ);
      col.castShadow = true;
      group.add(col);
      const cap = new THREE.Mesh(trackGeo(new THREE.BoxGeometry(4.2, 1.2, viaW + 0.6)), concreteMat);
      cap.position.set(px, viaY - 0.9, viaZ);
      group.add(cap);
    }

    // Overhead highway light dots lining the elevated viaduct
    for (let x = -250; x <= 250; x += 28) {
      const lamp = new THREE.Mesh(trackGeo(new THREE.BoxGeometry(0.9, 0.28, 0.4)), ledStripAmberMat);
      lamp.position.set(x, viaY + 4.4, viaZ - viaW / 2 + 1.2);
      const lPole = new THREE.Mesh(trackGeo(new THREE.BoxGeometry(0.18, 3.2, 0.18)), darkMetalMat);
      lPole.position.set(x, viaY + 2.8, viaZ - viaW / 2 + 0.4);
      group.add(lamp, lPole);
    }

    // Green Shuto Expressway overhead sign gantry facing Shibuya/Shinjuku
    const expTex = trackTex(makeRoadSignTexture('首都高速 C1 SHUTO EXPWY', 'YAMATE TUNNEL ◀  ·  BAYSIDE ▶', '#065f46', '#e2e8f0'));
    const expSign = new THREE.Mesh(trackGeo(new THREE.PlaneGeometry(11.5, 2.7)), trackMat(new THREE.MeshBasicMaterial({ map: expTex })));
    expSign.position.set(0, viaY + 2.6, viaZ + viaW / 2 + 0.3);
    group.add(expSign);
  }

  // --- Narrow Tokyo Yokocho Streets (Wet Asphalt + Overhead Lantern Strings!) ---
  const lanternRedMat = trackMat(new THREE.MeshBasicMaterial({ color: 0xff4d4d }));
  const lanternWarmMat = trackMat(new THREE.MeshBasicMaterial({ color: 0xffb84d }));
  const lanternGeo = trackGeo(new THREE.CylinderGeometry(0.18, 0.18, 0.42, 8));
  const wireGeo = trackGeo(new THREE.BoxGeometry(ALLEY_WIDTH + 1.8, 0.04, 0.04));
  const wireMat = trackMat(new THREE.MeshBasicMaterial({ color: 0x11151b }));

  for (const alley of NARROW_ALLEYS) {
    const len = alley.max - alley.min;
    const mid = (alley.min + alley.max) / 2;
    const plane = new THREE.Mesh(
      trackGeo(
        alley.axis === 'z'
          ? new THREE.PlaneGeometry(ALLEY_WIDTH + 1.6, len)
          : new THREE.PlaneGeometry(len, ALLEY_WIDTH + 1.6),
      ),
      alleyAsphaltMat,
    );
    plane.rotation.x = -Math.PI / 2;
    plane.position.set(alley.axis === 'z' ? alley.coord : mid, 0.018, alley.axis === 'z' ? mid : alley.coord);
    plane.receiveShadow = true;
    group.add(plane);

    for (const side of [-1, 1]) {
      const edgeLine = new THREE.Mesh(
        trackGeo(
          alley.axis === 'z'
            ? new THREE.PlaneGeometry(0.12, len - 2)
            : new THREE.PlaneGeometry(len - 2, 0.12),
        ),
        whiteLineMat,
      );
      edgeLine.rotation.x = -Math.PI / 2;
      edgeLine.position.set(
        alley.axis === 'z' ? alley.coord + side * (ALLEY_WIDTH / 2) : mid,
        0.028,
        alley.axis === 'z' ? mid : alley.coord + side * (ALLEY_WIDTH / 2),
      );
      group.add(edgeLine);
    }

    if (alley.hasLanterns) {
      for (let p = alley.min + 14; p <= alley.max - 14; p += 13) {
        const strand = new THREE.Group();
        strand.position.set(alley.axis === 'z' ? alley.coord : p, 5.15, alley.axis === 'z' ? p : alley.coord);
        if (alley.axis === 'x') strand.rotation.y = Math.PI / 2;

        strand.add(new THREE.Mesh(wireGeo, wireMat));
        for (let lx = -2.4; lx <= 2.4; lx += 1.2) {
          const lMesh = new THREE.Mesh(lanternGeo, Math.abs(lx) > 1.5 ? lanternRedMat : lanternWarmMat);
          lMesh.position.set(lx, -0.22 - (1 - Math.abs(lx) / 2.8) * 0.22, 0);
          strand.add(lMesh);
        }
        group.add(strand);
      }
    }
  }

  // --- Intersections, Crosswalks & Shibuya Scramble Diagonal Stripes ---
  const trafficLightNodes: TrafficLightNode[] = [];
  const poleGeo = trackGeo(new THREE.CylinderGeometry(0.1, 0.13, 5.4, 8));
  const armGeo = trackGeo(new THREE.BoxGeometry(3.4, 0.14, 0.14));
  const horizBoxGeo = trackGeo(new THREE.BoxGeometry(1.32, 0.44, 0.36));
  const bulbGeo = trackGeo(new THREE.SphereGeometry(0.14, 8, 8));
  const zebraGeo = trackGeo(new THREE.PlaneGeometry(0.55, 2.3));

  for (const ix of ROAD_COORDS) {
    for (const iz of ROAD_COORDS) {
      for (let s = -4.5; s <= 4.5; s += 1.5) {
        const zN = new THREE.Mesh(zebraGeo, whiteLineMat);
        zN.rotation.x = -Math.PI / 2; zN.position.set(ix + s, 0.028, iz - HALF_ROAD - 1.2);
        const zS = new THREE.Mesh(zebraGeo, whiteLineMat);
        zS.rotation.x = -Math.PI / 2; zS.position.set(ix + s, 0.028, iz + HALF_ROAD + 1.2);
        const zW = new THREE.Mesh(zebraGeo, whiteLineMat);
        zW.rotation.x = -Math.PI / 2; zW.rotation.z = Math.PI / 2; zW.position.set(ix - HALF_ROAD - 1.2, 0.028, iz + s);
        const zE = new THREE.Mesh(zebraGeo, whiteLineMat);
        zE.rotation.x = -Math.PI / 2; zE.rotation.z = Math.PI / 2; zE.position.set(ix + HALF_ROAD + 1.2, 0.028, iz + s);
        group.add(zN, zS, zW, zE);
      }

      if (ix === 0 && iz === 0) {
        for (const angle of [Math.PI / 4, -Math.PI / 4]) {
          for (let k = -6; k <= 6; k += 1.6) {
            const dStrip = new THREE.Mesh(trackGeo(new THREE.PlaneGeometry(1.85, 0.52)), whiteLineMat);
            dStrip.rotation.x = -Math.PI / 2;
            dStrip.rotation.z = angle;
            dStrip.position.set(-Math.sin(angle) * (k * 0.72), 0.03, Math.cos(angle) * (k * 0.72));
            group.add(dStrip);
          }
        }
        const bbMat0 = trackMat(new THREE.MeshBasicMaterial({ map: textures.billboards[0] }));
        const bbMat1 = trackMat(new THREE.MeshBasicMaterial({ map: textures.billboards[1] }));
        const bb1 = new THREE.Mesh(trackGeo(new THREE.PlaneGeometry(18, 9)), bbMat0);
        bb1.position.set(-14, 15, -14);
        bb1.rotation.y = Math.PI / 4;
        const bb2 = new THREE.Mesh(trackGeo(new THREE.PlaneGeometry(18, 9)), bbMat1);
        bb2.position.set(14, 16, -14);
        bb2.rotation.y = -Math.PI / 4;
        group.add(bb1, bb2);
      }

      if (Math.abs(ix) <= 80 && Math.abs(iz) <= 80) {
        const nsG = trackMat(new THREE.MeshBasicMaterial({ color: 0x22c55e }));
        const nsY = trackMat(new THREE.MeshBasicMaterial({ color: 0x262216 }));
        const nsR = trackMat(new THREE.MeshBasicMaterial({ color: 0x291818 }));
        const ewG = trackMat(new THREE.MeshBasicMaterial({ color: 0x16211c }));
        const ewY = trackMat(new THREE.MeshBasicMaterial({ color: 0x262216 }));
        const ewR = trackMat(new THREE.MeshBasicMaterial({ color: 0xef4444 }));

        const createSignalHead = (px: number, pz: number, rotY: number, gMat: THREE.MeshBasicMaterial, yMat: THREE.MeshBasicMaterial, rMat: THREE.MeshBasicMaterial) => {
          const rig = new THREE.Group();
          rig.position.set(px, 0, pz);
          rig.rotation.y = rotY;
          const pole = new THREE.Mesh(poleGeo, darkMetalMat); pole.position.y = 2.7;
          const arm = new THREE.Mesh(armGeo, darkMetalMat); arm.position.set(1.6, 5.1, 0);
          const box = new THREE.Mesh(horizBoxGeo, darkMetalMat); box.position.set(2.9, 4.95, 0);
          rig.add(pole, arm, box);
          const gB = new THREE.Mesh(bulbGeo, gMat); gB.position.set(2.5, 4.95, 0.16);
          const yB = new THREE.Mesh(bulbGeo, yMat); yB.position.set(2.9, 4.95, 0.16);
          const rB = new THREE.Mesh(bulbGeo, rMat); rB.position.set(3.3, 4.95, 0.16);
          rig.add(gB, yB, rB);
          const gB2 = gB.clone(); gB2.position.z = -0.16;
          const yB2 = yB.clone(); yB2.position.z = -0.16;
          const rB2 = rB.clone(); rB2.position.z = -0.16;
          rig.add(gB2, yB2, rB2);
          group.add(rig);
          return { g: gB, y: yB, r: rB };
        };

        const nsLights = createSignalHead(ix - HALF_ROAD - 1.1, iz + HALF_ROAD + 1.1, 0, nsG, nsY, nsR);
        const ewLights = createSignalHead(ix + HALF_ROAD + 1.1, iz - HALF_ROAD - 1.1, -Math.PI / 2, ewG, ewY, ewR);
        trafficLightNodes.push({
          ix,
          iz,
          nsGreenMesh: nsLights.g,
          nsYellowMesh: nsLights.y,
          nsRedMesh: nsLights.r,
          ewGreenMesh: ewLights.g,
          ewYellowMesh: ewLights.y,
          ewRedMesh: ewLights.r,
        });
      }
    }
  }

  // --- Yoyogi Park, Tower Plaza & Odaiba Pier ---
  let fountainWaterMesh: THREE.Mesh | null = null;
  for (const block of data.blocks) {
    if (block.kind === 'yoyogi') {
      const grassPatch = new THREE.Mesh(trackGeo(new THREE.PlaneGeometry(62, 62)), terrainMat);
      grassPatch.rotation.x = -Math.PI / 2;
      grassPatch.position.set(block.cx, 0.025, block.cz);
      grassPatch.receiveShadow = true;
      group.add(grassPatch);

      const basin = new THREE.Mesh(trackGeo(new THREE.CylinderGeometry(4.8, 5.2, 0.85, 24)), concreteMat);
      basin.position.set(block.cx, 0.42, block.cz);
      group.add(basin);
      fountainWaterMesh = new THREE.Mesh(trackGeo(new THREE.CylinderGeometry(4.2, 4.2, 0.2, 24)), waterMat);
      fountainWaterMesh.position.set(block.cx, 0.72, block.cz);
      group.add(fountainWaterMesh);
    } else if (block.kind === 'tower_plaza' || block.kind === 'odaiba_pier') {
      const pad = new THREE.Mesh(trackGeo(new THREE.PlaneGeometry(62, 62)), alleyAsphaltMat);
      pad.rotation.x = -Math.PI / 2;
      pad.position.set(block.cx, 0.022, block.cz);
      pad.receiveShadow = true;
      group.add(pad);
    }
  }

  // --- Corrugated Shipping Containers at Tokyo Container Dock ---
  const contGeo = trackGeo(new THREE.BoxGeometry(10.2, 2.55, 2.9));
  const contRibGeo = trackGeo(new THREE.BoxGeometry(0.18, 2.5, 3.0));
  for (const c of data.containers) {
    const cMat = trackMat(new THREE.MeshStandardMaterial({ color: c.color, roughness: 0.56, metalness: 0.42 }));
    const stackCount = (Math.abs(Math.round(c.x + c.z)) % 2) + 1;
    for (let st = 0; st < stackCount; st++) {
      const cg = new THREE.Group();
      cg.position.set(c.x, 1.28 + st * 2.58, c.z);
      cg.rotation.y = c.rotY;
      const box = new THREE.Mesh(contGeo, cMat);
      box.castShadow = true;
      box.receiveShadow = true;
      cg.add(box);
      for (let rx = -4.2; rx <= 4.2; rx += 1.4) {
        const rib = new THREE.Mesh(contRibGeo, cMat);
        rib.position.x = rx;
        cg.add(rib);
      }
      group.add(cg);
    }
  }

  // --- GIANT ROTATING LED ODAIBA FERRIS WHEEL! ---
  const ferrisWheelGroup = new THREE.Group();
  const ferrisGondolas: THREE.Object3D[] = [];
  {
    const fwBase = new THREE.Group();
    fwBase.position.set(data.ferrisWheelPos.x, 0, data.ferrisWheelPos.z);

    const wheelY = 30;
    const wheelR = 23;
    const neonCyan = trackMat(new THREE.MeshBasicMaterial({ color: 0x22d3ee }));
    const neonPink = trackMat(new THREE.MeshBasicMaterial({ color: 0xf472b6 }));
    const neonGold = trackMat(new THREE.MeshBasicMaterial({ color: 0xfde047 }));
    const frameWhite = trackMat(new THREE.MeshStandardMaterial({ color: 0xe2e8f0, roughness: 0.32, metalness: 0.72 }));

    // Steel A-frame legs
    for (const side of [-1, 1]) {
      for (const legSpread of [-1, 1]) {
        const leg = new THREE.Mesh(trackGeo(new THREE.CylinderGeometry(0.45, 0.72, 34, 8)), frameWhite);
        leg.position.set(legSpread * 5.8, 15, side * 3.4);
        leg.rotation.z = legSpread * 0.34;
        fwBase.add(leg);
      }
    }
    const hub = new THREE.Mesh(trackGeo(new THREE.CylinderGeometry(2.1, 2.1, 8.2, 16)), darkMetalMat);
    hub.rotation.x = Math.PI / 2;
    hub.position.y = wheelY;
    fwBase.add(hub);

    ferrisWheelGroup.position.set(0, wheelY, 0);
    // Dual glowing outer neon rings
    const outerRim1 = new THREE.Mesh(trackGeo(new THREE.TorusGeometry(wheelR, 0.34, 10, 48)), neonCyan);
    outerRim1.position.z = 1.65;
    const outerRim2 = new THREE.Mesh(trackGeo(new THREE.TorusGeometry(wheelR, 0.34, 10, 48)), neonPink);
    outerRim2.position.z = -1.65;
    const innerRim = new THREE.Mesh(trackGeo(new THREE.TorusGeometry(wheelR * 0.65, 0.24, 8, 40)), neonGold);
    ferrisWheelGroup.add(outerRim1, outerRim2, innerRim);

    const gondolaCount = 16;
    const gondolaGeo = trackGeo(new THREE.BoxGeometry(2.1, 2.0, 2.6));
    const spokeGeo = trackGeo(new THREE.CylinderGeometry(0.11, 0.11, wheelR, 6));
    for (let i = 0; i < gondolaCount; i++) {
      const ang = (i / gondolaCount) * Math.PI * 2;
      const spoke = new THREE.Mesh(spokeGeo, frameWhite);
      spoke.position.set(Math.cos(ang) * wheelR * 0.5, Math.sin(ang) * wheelR * 0.5, 0);
      spoke.rotation.z = ang + Math.PI / 2;
      ferrisWheelGroup.add(spoke);

      const gondPivot = new THREE.Group();
      gondPivot.position.set(Math.cos(ang) * wheelR, Math.sin(ang) * wheelR, 0);
      const cabin = new THREE.Mesh(
        gondolaGeo,
        i % 3 === 0 ? neonCyan : i % 3 === 1 ? neonPink : neonGold,
      );
      cabin.position.y = -1.1;
      gondPivot.add(cabin);
      ferrisWheelGroup.add(gondPivot);
      ferrisGondolas.push(gondPivot);
    }

    fwBase.add(ferrisWheelGroup);
    group.add(fwBase);
  }

  // --- Red Torii Gates (Yoyogi Shrine & Asakusa Lantern Row) ---
  for (const tg of data.toriiGates) {
    const torii = new THREE.Group();
    torii.position.set(tg.x, 0, tg.z);
    torii.rotation.y = tg.rotY;
    for (const sx of [-3.6, 3.6]) {
      const col = new THREE.Mesh(trackGeo(new THREE.CylinderGeometry(0.32, 0.42, 7.6, 12)), toriiRedMat);
      col.position.set(sx, 3.8, 0);
      torii.add(col);
      const base = new THREE.Mesh(trackGeo(new THREE.CylinderGeometry(0.48, 0.52, 0.7, 12)), darkMetalMat);
      base.position.set(sx, 0.35, 0);
      torii.add(base);
    }
    const kasagi = new THREE.Mesh(trackGeo(new THREE.BoxGeometry(10.6, 0.55, 0.88)), toriiRedMat);
    kasagi.position.set(0, 7.55, 0);
    const cap = new THREE.Mesh(trackGeo(new THREE.BoxGeometry(11.2, 0.28, 1.05)), darkMetalMat);
    cap.position.set(0, 7.92, 0);
    const nuki = new THREE.Mesh(trackGeo(new THREE.BoxGeometry(8.8, 0.42, 0.52)), toriiRedMat);
    nuki.position.set(0, 5.95, 0);
    const tablet = new THREE.Mesh(trackGeo(new THREE.BoxGeometry(1.1, 1.3, 0.42)), darkMetalMat);
    tablet.position.set(0, 6.75, 0);
    torii.add(kasagi, cap, nuki, tablet);
    group.add(torii);
  }

  // --- Iconic TOKYO TOWER Landmark (Refined multi-tier lattice & illuminated decks) ---
  const beaconLightMat = trackMat(new THREE.MeshBasicMaterial({ color: 0xff2222 }));
  {
    const tt = new THREE.Group();
    tt.position.set(data.tokyoTowerPos.x, 0, data.tokyoTowerPos.z);
    const towerRedMat = trackMat(
      new THREE.MeshStandardMaterial({
        color: 0xe64522,
        emissive: 0x551605,
        emissiveIntensity: 0.75,
        roughness: 0.32,
        metalness: 0.65,
      }),
    );
    const towerWhiteMat = trackMat(
      new THREE.MeshStandardMaterial({
        color: 0xf4f6f9,
        emissive: 0x505050,
        emissiveIntensity: 0.48,
        roughness: 0.32,
        metalness: 0.52,
      }),
    );
    const deckGlowMat = trackMat(new THREE.MeshBasicMaterial({ color: 0xffe4a8 }));

    const tiers = [
      { y: 12, rBot: 11.5, rTop: 7.4, h: 24, mat: towerRedMat },
      { y: 34, rBot: 7.4, rTop: 5.0, h: 20, mat: towerWhiteMat },
      { y: 56, rBot: 5.0, rTop: 3.1, h: 24, mat: towerRedMat },
      { y: 78, rBot: 3.1, rTop: 1.7, h: 20, mat: towerWhiteMat },
      { y: 100, rBot: 1.7, rTop: 0.7, h: 24, mat: towerRedMat },
    ];
    for (const tier of tiers) {
      const mesh = new THREE.Mesh(trackGeo(new THREE.CylinderGeometry(tier.rTop, tier.rBot, tier.h, 4, 1, false)), tier.mat);
      mesh.rotation.y = Math.PI / 4;
      mesh.position.y = tier.y;
      tt.add(mesh);
      // Cross-ring collar accent
      const ring = new THREE.Mesh(trackGeo(new THREE.BoxGeometry(tier.rTop * 1.48, 0.55, tier.rTop * 1.48)), towerWhiteMat);
      ring.position.y = tier.y + tier.h / 2;
      tt.add(ring);
    }

    const obs1 = new THREE.Mesh(trackGeo(new THREE.BoxGeometry(10.8, 4.4, 10.8)), towerWhiteMat);
    obs1.position.y = 44;
    const obs1Glow = new THREE.Mesh(trackGeo(new THREE.BoxGeometry(11.1, 1.5, 11.1)), deckGlowMat);
    obs1Glow.position.y = 44;
    const obs2 = new THREE.Mesh(trackGeo(new THREE.BoxGeometry(5.8, 3.3, 5.8)), towerWhiteMat);
    obs2.position.y = 87;
    const obs2Glow = new THREE.Mesh(trackGeo(new THREE.BoxGeometry(6.1, 1.1, 6.1)), deckGlowMat);
    obs2Glow.position.y = 87;

    const spire = new THREE.Mesh(trackGeo(new THREE.CylinderGeometry(0.14, 0.55, 24, 8)), towerWhiteMat);
    spire.position.y = 123;
    const beacon = new THREE.Mesh(trackGeo(new THREE.SphereGeometry(0.85, 10, 10)), beaconLightMat);
    beacon.position.y = 135;
    tt.add(obs1, obs1Glow, obs2, obs2Glow, spire, beacon);
    group.add(tt);
  }

  // --- Buildings ---
  const boxUnit = trackGeo(new THREE.BoxGeometry(1, 1, 1));
  const antennaGeo = trackGeo(new THREE.CylinderGeometry(0.12, 0.24, 10, 6));

  for (const b of data.buildings) {
    const mat =
      b.style === 'glassTower'
        ? glassTowerMat
        : b.style === 'neonTower'
          ? neonTowerMat
          : b.style === 'izakaya'
            ? izakayaMat
            : mansionMat;

    const bGroup = new THREE.Group();
    bGroup.position.set(b.x, 0, b.z);

    const mesh = new THREE.Mesh(boxUnit, [mat, mat, roofMat, roofMat, mat, mat]);
    mesh.scale.set(b.w, b.h, b.d);
    mesh.position.y = b.h / 2;
    mesh.castShadow = true;
    mesh.receiveShadow = true;
    bGroup.add(mesh);

    const cap = new THREE.Mesh(boxUnit, roofMat);
    cap.scale.set(b.w + 0.45, 0.7, b.d + 0.45);
    cap.position.y = b.h + 0.25;
    bGroup.add(cap);

    if (b.hasSteppedTop) {
      const topH = Math.min(8, b.h * 0.16);
      const tier = new THREE.Mesh(boxUnit, [mat, mat, roofMat, roofMat, mat, mat]);
      tier.scale.set(b.w * 0.68, topH, b.d * 0.68);
      tier.position.y = b.h + topH / 2;
      bGroup.add(tier);
    }

    if (b.hasRoofTower) {
      const spire = new THREE.Mesh(antennaGeo, darkMetalMat);
      spire.position.y = b.h + 9.5;
      bGroup.add(spire);
      const bcn = new THREE.Mesh(trackGeo(new THREE.SphereGeometry(0.32, 6, 6)), beaconLightMat);
      bcn.position.y = b.h + 14.5;
      bGroup.add(bcn);
    }

    group.add(bGroup);
  }

  // --- Projecting Vertical Japanese Neon Blade Signs ---
  const neonSignMaterials = textures.neonSigns.map((tex) =>
    trackMat(new THREE.MeshBasicMaterial({ map: tex, side: THREE.DoubleSide })),
  );
  const signBoxGeo = trackGeo(new THREE.BoxGeometry(1, 1, 0.22));
  const neonGlowColors = [0xff4d6d, 0x22d3ee, 0xfbbf24, 0xe879f9];
  const neonGlowPoolsMat = neonGlowColors.map((col) =>
    trackMat(
      new THREE.MeshBasicMaterial({
        color: col,
        map: textures.glowPool,
        transparent: true,
        opacity: 0.26,
        depthWrite: false,
        blending: THREE.AdditiveBlending,
      }),
    ),
  );
  const poolGeo = trackGeo(new THREE.PlaneGeometry(11, 11));

  data.neonSigns.forEach((s, idx) => {
    const sign = new THREE.Mesh(signBoxGeo, neonSignMaterials[s.variant % neonSignMaterials.length]);
    sign.position.set(s.x, s.y, s.z);
    sign.rotation.y = s.rotY;
    sign.scale.set(s.w, s.h, 1);
    group.add(sign);

    if (idx % 4 === 0) {
      const gp = new THREE.Mesh(poolGeo, neonGlowPoolsMat[s.variant % neonGlowPoolsMat.length]);
      gp.rotation.x = -Math.PI / 2;
      gp.position.set(s.x, 0.045, s.z);
      group.add(gp);
    }
  });

  // --- Glowing Japanese Vending Machines along curbs ---
  const vmGeo = trackGeo(new THREE.BoxGeometry(0.92, 1.85, 0.72));
  const vmSideMat = trackMat(new THREE.MeshStandardMaterial({ color: 0xb91c1c, roughness: 0.35, metalness: 0.25 }));
  const vmFrontMat = trackMat(new THREE.MeshBasicMaterial({ map: textures.vendingFront }));
  const vmMats = [vmSideMat, vmSideMat, vmSideMat, vmSideMat, vmFrontMat, vmSideMat];

  for (const vm of data.vendingMachines) {
    const mesh = new THREE.Mesh(vmGeo, vmMats);
    mesh.position.set(vm.x, 0.92, vm.z);
    mesh.rotation.y = vm.rotY;
    group.add(mesh);
  }

  // --- Smooth Multi-Lobe Organic Trees (Sakura Cherry Blossoms + Green Maples) ---
  const treeCount = data.trees.length;
  const trunkGeo = trackGeo(new THREE.CylinderGeometry(0.18, 0.32, 2.6, 8));
  const trunkMat = trackMat(new THREE.MeshStandardMaterial({ color: 0x4b3628, roughness: 0.92 }));
  const crownGeo = trackGeo(makeLeafCanopy(1.95));
  const crownMat = trackMat(new THREE.MeshStandardMaterial({ color: 0xffffff, roughness: 0.75, side: THREE.DoubleSide }));

  const trunksInst = new THREE.InstancedMesh(trunkGeo, trunkMat, treeCount);
  const crownsInst = new THREE.InstancedMesh(crownGeo, crownMat, treeCount * 2);
  const cHelper = new THREE.Color();

  data.trees.forEach((t, i) => {
    dummy.position.set(t.x, 1.3 * t.scale, t.z);
    dummy.rotation.set(0, i * 0.7, 0);
    dummy.scale.set(t.scale, t.scale, t.scale);
    dummy.updateMatrix();
    trunksInst.setMatrixAt(i, dummy.matrix);

    if (t.isSakura) cHelper.setRGB(0.95 * t.tint, 0.64 * t.tint, 0.76 * t.tint);
    else cHelper.setRGB(0.22 * t.tint, 0.48 * t.tint, 0.24 * t.tint);

    dummy.position.set(t.x, 3.6 * t.scale, t.z);
    dummy.scale.set(t.scale * 1.15, t.scale * 0.95, t.scale * 1.1);
    dummy.updateMatrix();
    crownsInst.setMatrixAt(i * 2, dummy.matrix);
    crownsInst.setColorAt(i * 2, cHelper);

    dummy.position.set(t.x + 0.65 * t.scale, 4.15 * t.scale, t.z - 0.55 * t.scale);
    dummy.scale.set(t.scale * 0.78, t.scale * 0.7, t.scale * 0.78);
    dummy.updateMatrix();
    crownsInst.setMatrixAt(i * 2 + 1, dummy.matrix);
    crownsInst.setColorAt(i * 2 + 1, cHelper);
  });
  trunksInst.instanceMatrix.needsUpdate = true;
  crownsInst.instanceMatrix.needsUpdate = true;
  if (crownsInst.instanceColor) crownsInst.instanceColor.needsUpdate = true;
  trunksInst.computeBoundingSphere();
  crownsInst.computeBoundingSphere();
  crownsInst.castShadow = true;
  group.add(trunksInst, crownsInst);

  // --- Instanced Streetlights & Road Specular Glow Pools ---
  const slCount = data.streetlights.length;
  const slPoleGeo = trackGeo(new THREE.CylinderGeometry(0.08, 0.13, 6.4, 6));
  const slArmGeo = trackGeo(new THREE.BoxGeometry(2.0, 0.1, 0.12));
  const slBulbGeo = trackGeo(new THREE.BoxGeometry(0.55, 0.12, 0.28));
  const slPoolGeo = trackGeo(new THREE.PlaneGeometry(8.5, 8.5));

  const streetLampBulbMat = trackMat(new THREE.MeshBasicMaterial({ color: 0xeaf4ff }));
  const streetLampPoolMat = trackMat(
    new THREE.MeshBasicMaterial({
      color: 0xdbeafe,
      map: textures.glowPool,
      transparent: true,
      opacity: 0.3,
      depthWrite: false,
      blending: THREE.AdditiveBlending,
    }),
  );

  const slPoles = new THREE.InstancedMesh(slPoleGeo, darkMetalMat, slCount);
  const slArms = new THREE.InstancedMesh(slArmGeo, darkMetalMat, slCount);
  const slBulbs = new THREE.InstancedMesh(slBulbGeo, streetLampBulbMat, slCount);
  const slPools = new THREE.InstancedMesh(slPoolGeo, streetLampPoolMat, slCount);

  data.streetlights.forEach((s, i) => {
    dummy.position.set(s.x, 3.2, s.z);
    dummy.rotation.set(0, s.rotY, 0);
    dummy.scale.set(1, 1, 1);
    dummy.updateMatrix();
    slPoles.setMatrixAt(i, dummy.matrix);

    const dx = Math.cos(s.rotY);
    const dz = -Math.sin(s.rotY);
    dummy.position.set(s.x + dx * 0.9, 6.3, s.z + dz * 0.9);
    dummy.updateMatrix();
    slArms.setMatrixAt(i, dummy.matrix);

    dummy.position.set(s.x + dx * 1.75, 6.22, s.z + dz * 1.75);
    dummy.updateMatrix();
    slBulbs.setMatrixAt(i, dummy.matrix);

    dummy.position.set(s.x + dx * 3.0, 0.04, s.z + dz * 3.0);
    dummy.rotation.set(-Math.PI / 2, 0, 0);
    dummy.updateMatrix();
    slPools.setMatrixAt(i, dummy.matrix);
  });

  slPoles.instanceMatrix.needsUpdate = true;
  slArms.instanceMatrix.needsUpdate = true;
  slBulbs.instanceMatrix.needsUpdate = true;
  slPools.instanceMatrix.needsUpdate = true;
  slPoles.computeBoundingSphere();
  slArms.computeBoundingSphere();
  slBulbs.computeBoundingSphere();
  slPools.computeBoundingSphere();
  group.add(slPoles, slArms, slBulbs, slPools);

  return {
    group,
    colliders: data.colliders,
    facadeMaterials,
    streetLampBulbMat,
    streetLampPoolMat,
    neonSignMaterials,
    neonGlowPoolsMat,
    waterMesh,
    roadMat,
    trafficLightNodes,
    fountainWaterMesh,
    beaconLightMat,
    ferrisWheelGroup,
    ferrisGondolas,
    dispose: () => {
      geometries.forEach((g) => g.dispose());
      materials.forEach((m) => m.dispose());
      extraTextures.forEach((t) => t.dispose());
    },
  };
}
