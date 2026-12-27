import * as THREE from 'three';
import { createPostFx, loadCarModel } from './realism';
import { RoomEnvironment } from 'three/addons/environments/RoomEnvironment.js';
import { AudioSystem } from './audio';
import { buildTokyoCity, CityBuildResult } from './cityBuilder';
import {
  AABB,
  ALLEY_WIDTH,
  CITY_HALF_EXTENT,
  getDistrictName,
  LANDMARKS,
  MISSIONS,
  NARROW_ALLEYS,
  RIVER_HALF_WIDTH,
  RIVER_Z,
  ROAD_COORDS,
  ROAD_WIDTH,
  TUNNELS,
} from './cityLayout';
import { PedestrianSystem } from './pedestrians';
import { clearSaveData, persistSaveData } from './storage';
import { createTextureBundle, TextureBundle } from './textures';
import { TrafficSystem } from './traffic';
import {
  CameraMode,
  GameMode,
  GameScreen,
  GameSettings,
  GraphicsPreset,
  HudSnapshot,
  MissionDef,
  SaveData,
  VEHICLE_SPECS,
  VehicleId,
  WeatherPreset,
} from './types';
import { buildPlayerCar, PlayerCarRig } from './vehicles';
import { WeatherAndTimeSystem } from './weather';

const _v1 = new THREE.Vector3();
const _v2 = new THREE.Vector3();
const _v3 = new THREE.Vector3();

function detectSoftwareGl(): boolean {
  try {
    const gl = document.createElement('canvas').getContext('webgl2');
    if (!gl) return true;
    const ext = gl.getExtension('WEBGL_debug_renderer_info');
    const param = ext ? ext.UNMASKED_RENDERER_WEBGL : gl.RENDERER;
    const gpu = String(gl.getParameter(param));
    gl.getExtension('WEBGL_lose_context')?.loseContext();
    return /SwiftShader|llvmpipe|softpipe|Software|Basic Render/i.test(gpu);
  } catch {
    return false;
  }
}

interface SparkParticle {
  x: number; y: number; z: number;
  vx: number; vy: number; vz: number;
  life: number;
}

export class CityDriveEngine {
  private container: HTMLElement;
  private renderer: THREE.WebGLRenderer;
  private postFx?: ReturnType<typeof createPostFx>;
  private scene: THREE.Scene;
  private camera: THREE.PerspectiveCamera;
  private isSoftwareGl: boolean;
  private sunLight: THREE.DirectionalLight;
  private hemiLight: THREE.HemisphereLight;
  private textures: TextureBundle;
  private city: CityBuildResult;
  private traffic: TrafficSystem;
  private pedestrians: PedestrianSystem;
  private weather: WeatherAndTimeSystem;
  public audio: AudioSystem;

  private playerCar!: PlayerCarRig;
  private saveData: SaveData;
  private screen: GameScreen = GameScreen.MainMenu;
  private mode: GameMode = GameMode.FreeRoam;
  private cameraMode: CameraMode = CameraMode.Cockpit;

  // Player physics state — spawn facing Shibuya Scramble Crossing!
  private px = -3.35;
  private pz = 22;
  private heading = 0; // facing North (-Z) straight into Shibuya Scramble!
  private vx = 0;
  private vz = 0;
  private steerAngle = 0;
  private wheelSpin = 0;
  private suspensionPitch = 0;
  private suspensionRoll = 0;
  private headlightsOn = true;
  private currentGear = 'N';
  private rpmRatio = 0.1;
  private collisionCooldown = 0;
  private headBobPhase = 0;
  private lastSafePos = { x: -3.35, z: 22, heading: 0 };

  // Lightweight collision spark particles
  private sparks: SparkParticle[] = [];
  private readonly MAX_SPARKS = 64;
  private sparkPositions = new Float32Array(64 * 3);
  private sparkPoints: THREE.Points;

  // Camera smoothing
  private camPos = new THREE.Vector3();
  private camLook = new THREE.Vector3();
  private camInit = false;
  private orbitAngle = 0;

  // Input flags
  private keys = new Set<string>();

  // Mission / Parking markers
  private activeMission: MissionDef | null = null;
  private checkpointIdx = 0;
  private missionElapsed = 0;
  private missionCompletedOrFailed = false;
  private parkingHoldTimer = 0;
  private markerGroup = new THREE.Group();
  private checkpointRing: THREE.Mesh;
  private checkpointBeam: THREE.Mesh;
  private parkingBayGroup = new THREE.Group();
  private parkingOutlineMat: THREE.MeshBasicMaterial;
  private parkingFillMat: THREE.MeshBasicMaterial;

  // Toasts & Results
  private toastId = 0;
  private activeToast: HudSnapshot['toast'] = null;
  private toastTimer = 0;
  private missionResult: HudSnapshot['missionResult'] = null;

  private onHudUpdate: (snap: HudSnapshot) => void;
  private onSaveChange: (save: SaveData) => void;
  private minimapCanvas: HTMLCanvasElement | null = null;
  private onPauseHotkey: (() => void) | null = null;

  private frameId = 0;
  private disposed = false;
  private lastFrameTime = performance.now();
  private hudEmitAccum = 0;
  private fpsAccum = 0;
  private fpsFrames = 0;
  private measuredFps = 60;
  private dashboardAccum = 0;

  constructor(
    container: HTMLElement,
    initialSave: SaveData,
    onHudUpdate: (snap: HudSnapshot) => void,
    onSaveChange: (save: SaveData) => void,
  ) {
    this.container = container;
    this.saveData = initialSave;
    this.onHudUpdate = onHudUpdate;
    this.onSaveChange = onSaveChange;

    this.isSoftwareGl = detectSoftwareGl();

    this.renderer = new THREE.WebGLRenderer({
      antialias: !this.isSoftwareGl,
      powerPreference: 'high-performance',
    });
    this.renderer.outputColorSpace = THREE.SRGBColorSpace;
    this.renderer.toneMapping = THREE.ACESFilmicToneMapping;
    this.renderer.toneMappingExposure = 1.16;
    this.renderer.shadowMap.type = THREE.PCFSoftShadowMap;
    this.container.appendChild(this.renderer.domElement);
    this.renderer.domElement.style.width = '100%';
    this.renderer.domElement.style.height = '100%';
    this.renderer.domElement.style.display = 'block';

    this.renderer.domElement.addEventListener('webglcontextlost', (e) => {
      e.preventDefault();
    });

    this.scene = new THREE.Scene();
    this.scene.fog = new THREE.FogExp2(0x070d1a, 0.0038);

    const pmrem = new THREE.PMREMGenerator(this.renderer);
    this.scene.environment = pmrem.fromScene(new RoomEnvironment(), 0.04).texture;
    pmrem.dispose();

    const w = Math.max(1, container.clientWidth);
    const h = Math.max(1, container.clientHeight);
    this.camera = new THREE.PerspectiveCamera(64, w / h, 0.12, 1200);

    this.sunLight = new THREE.DirectionalLight(0x6d93cc, 0.68);
    this.sunLight.position.set(-90, 120, -110);
    this.sunLight.shadow.mapSize.width = 1024;
    this.sunLight.shadow.mapSize.height = 1024;
    this.sunLight.shadow.camera.near = 10;
    this.sunLight.shadow.camera.far = 360;
    const d = 95;
    this.sunLight.shadow.camera.left = -d;
    this.sunLight.shadow.camera.right = d;
    this.sunLight.shadow.camera.top = d;
    this.sunLight.shadow.camera.bottom = -d;
    this.sunLight.shadow.bias = -0.0005;
    this.sunLight.shadow.normalBias = 0.025;
    this.scene.add(this.sunLight, this.sunLight.target);

    this.hemiLight = new THREE.HemisphereLight(0x243b61, 0x111722, 0.72);
    this.scene.add(this.hemiLight);

    this.audio = new AudioSystem(this.saveData.settings);

    // Build Tokyo World
    this.textures = createTextureBundle(this.renderer);
    this.city = buildTokyoCity(this.textures);
    this.scene.add(this.city.group);

    // Traffic (Japan Left-Hand driving + Tokyo Taxis!)
    this.traffic = new TrafficSystem(this.city.trafficLightNodes);
    this.scene.add(this.traffic.group);

    // Articulated Pedestrians & NPCs
    this.pedestrians = new PedestrianSystem();
    this.pedestrians.setRaining(this.saveData.settings.weather === WeatherPreset.Rain);
    this.scene.add(this.pedestrians.group);

    // Collision Spark Particles
    const sparkGeo = new THREE.BufferGeometry();
    sparkGeo.setAttribute('position', new THREE.BufferAttribute(this.sparkPositions, 3));
    const sparkMat = new THREE.PointsMaterial({
      color: 0xfde047,
      size: 0.24,
      transparent: true,
      opacity: 0.92,
      depthWrite: false,
      blending: THREE.AdditiveBlending,
    });
    this.sparkPoints = new THREE.Points(sparkGeo, sparkMat);
    this.sparkPoints.frustumCulled = false;
    this.scene.add(this.sparkPoints);

    // Weather & Time
    this.weather = new WeatherAndTimeSystem(this.scene, this.sunLight, this.hemiLight);
    this.weather.setState(
      this.saveData.settings.timeOfDay,
      this.saveData.settings.weather,
      this.saveData.settings.autoTimeCycle,
    );
    this.weather.applyImmediate(this.saveData.settings.timeOfDay, this.saveData.settings.weather);

    // Mission checkpoint beacon
    const ringGeo = new THREE.TorusGeometry(4.2, 0.24, 8, 28);
    const ringMat = new THREE.MeshBasicMaterial({ color: 0x22d3ee, transparent: true, opacity: 0.92 });
    this.checkpointRing = new THREE.Mesh(ringGeo, ringMat);
    this.checkpointRing.rotation.x = Math.PI / 2;
    this.checkpointRing.position.y = 0.45;
    const beamGeo = new THREE.CylinderGeometry(3.4, 3.8, 30, 16, 1, true);
    const beamMat = new THREE.MeshBasicMaterial({
      color: 0x22d3ee,
      transparent: true,
      opacity: 0.16,
      side: THREE.DoubleSide,
      depthWrite: false,
      blending: THREE.AdditiveBlending,
    });
    this.checkpointBeam = new THREE.Mesh(beamGeo, beamMat);
    this.checkpointBeam.position.y = 15;
    this.markerGroup.add(this.checkpointRing, this.checkpointBeam);
    this.markerGroup.visible = false;
    this.scene.add(this.markerGroup);

    // Parking bay
    this.parkingFillMat = new THREE.MeshBasicMaterial({
      color: 0xf59e0b,
      transparent: true,
      opacity: 0.22,
      depthWrite: false,
      polygonOffset: true,
      polygonOffsetFactor: -2,
    });
    this.parkingOutlineMat = new THREE.MeshBasicMaterial({
      color: 0xf59e0b,
      polygonOffset: true,
      polygonOffsetFactor: -3,
    });
    this.parkingBayGroup.visible = false;
    this.scene.add(this.parkingBayGroup);

    this.headlightsOn = this.saveData.settings.timeOfDay === 'night' || this.saveData.settings.timeOfDay === 'evening';
    this.spawnPlayerCar(this.saveData.selectedVehicle, this.saveData.vehicleColor);
    this.applyGraphicsSettings();

    window.addEventListener('resize', this.handleResize);
    window.addEventListener('keydown', this.handleKeyDown, { passive: false });
    window.addEventListener('keyup', this.handleKeyUp);

    this.handleResize();
    if (!this.isSoftwareGl) this.renderer.compile(this.scene, this.camera);

    this.lastFrameTime = performance.now();
    this.emitHud();
    this.scheduleNextTick();
  }

  public setPauseHotkeyHandler(fn: () => void): void {
    this.onPauseHotkey = fn;
  }

  public setMinimapCanvas(canvas: HTMLCanvasElement | null): void {
    this.minimapCanvas = canvas;
  }

  public getSaveData(): SaveData {
    return this.saveData;
  }

  private spawnPlayerCar(vehicleId: VehicleId, colorId: string): void {
    if (this.playerCar) {
      this.scene.remove(this.playerCar.root);
      this.playerCar.dispose();
    }
    this.playerCar = buildPlayerCar(vehicleId, colorId, this.textures.contactShadow, {
      carbonWeave: this.textures.carbonWeave,
      tireTread: this.textures.tireTread,
      tireTreadNormal: this.textures.tireTreadNormal,
    });
    this.playerCar.root.position.set(this.px, 0, this.pz);
    loadCarModel(this.playerCar.root, this.playerCar.root.children[0], vehicleId, VEHICLE_SPECS[vehicleId].length);
    this.playerCar.root.rotation.y = this.heading;
    this.playerCar.setHeadlights(this.headlightsOn);
    this.scene.add(this.playerCar.root);
    this.camInit = false;
  }

  public selectVehicle(vehicleId: VehicleId): void {
    this.audio.unlock();
    this.audio.playClick();
    this.saveData = { ...this.saveData, selectedVehicle: vehicleId };
    this.spawnPlayerCar(vehicleId, this.saveData.vehicleColor);
    persistSaveData(this.saveData);
    this.onSaveChange(this.saveData);
  }

  public selectPaintColor(colorId: string): void {
    this.audio.unlock();
    this.audio.playClick();
    this.saveData = { ...this.saveData, vehicleColor: colorId };
    this.playerCar.setPaintColor(colorId);
    persistSaveData(this.saveData);
    this.onSaveChange(this.saveData);
  }

  public updateSettings(partial: Partial<GameSettings>): void {
    const newSettings = { ...this.saveData.settings, ...partial };
    this.saveData = { ...this.saveData, settings: newSettings };
    this.audio.updateSettings(newSettings);
    this.weather.setState(newSettings.timeOfDay, newSettings.weather, newSettings.autoTimeCycle);
    this.pedestrians.setRaining(newSettings.weather === WeatherPreset.Rain);
    this.applyGraphicsSettings();
    persistSaveData(this.saveData);
    this.onSaveChange(this.saveData);
    this.emitHud();
  }

  private applyGraphicsSettings(): void {
    const s = this.saveData.settings;
    const baseDpr = this.isSoftwareGl ? 1 : Math.min(window.devicePixelRatio || 1, 2);
    const scale = Math.max(0.5, Math.min(1.0, s.resolutionScale));
    this.renderer.setPixelRatio(baseDpr * scale);

    if (s.graphics === GraphicsPreset.Low) {
      this.renderer.shadowMap.enabled = false;
      this.traffic.setCount(10);
    } else if (s.graphics === GraphicsPreset.Medium) {
      this.renderer.shadowMap.enabled = !this.isSoftwareGl;
      this.sunLight.shadow.mapSize.set(1024, 1024);
      this.traffic.setCount(16);
    } else {
      this.renderer.shadowMap.enabled = !this.isSoftwareGl;
      this.sunLight.shadow.mapSize.set(2048, 2048);
      this.traffic.setCount(24);
    }
    this.handleResize();
  }

  public resetAllProgress(): void {
    this.audio.playClick();
    this.saveData = clearSaveData();
    this.spawnPlayerCar(this.saveData.selectedVehicle, this.saveData.vehicleColor);
    this.updateSettings(this.saveData.settings);
    this.showToast('Progress Reset', 'All saved data cleared.', 'info');
  }

  public setScreen(screen: GameScreen): void {
    this.audio.unlock();
    this.screen = screen;
    if (screen !== GameScreen.Playing) {
      this.keys.clear();
      this.audio.setHorn(false);
    }
    if (screen === GameScreen.Playing) {
      this.camInit = false;
    }
    if (screen === GameScreen.Garage) {
      // Showcase right in front of illuminated TOKYO TOWER!
      this.px = -40;
      this.pz = 100;
      this.heading = 0.45;
      this.vx = 0;
      this.vz = 0;
      this.playerCar.root.position.set(this.px, 0, this.pz);
      this.playerCar.root.rotation.y = this.heading;
      this.playerCar.setHeadlights(true);
    }
    this.emitHud();
  }

  public startFreeRoam(): void {
    this.audio.unlock();
    this.audio.playClick();
    this.mode = GameMode.FreeRoam;
    this.activeMission = null;
    this.missionResult = null;
    this.markerGroup.visible = false;
    this.parkingBayGroup.visible = false;
    this.px = -3.35;
    this.pz = 22;
    this.heading = 0;
    this.vx = 0;
    this.vz = 0;
    this.steerAngle = 0;
    this.lastSafePos = { x: this.px, z: this.pz, heading: this.heading };
    this.playerCar.root.position.set(this.px, 0, this.pz);
    this.playerCar.root.rotation.y = this.heading;
    this.playerCar.setHeadlights(this.headlightsOn);
    this.cameraMode = CameraMode.Cockpit;
    this.camInit = false;
    this.setScreen(GameScreen.Playing);
    this.showToast('Shibuya, Tokyo', 'Drive left-hand lanes & explore narrow lantern alleys. Press C for camera.', 'info');
  }

  public startMission(missionId: string): void {
    const mission = MISSIONS.find((m) => m.id === missionId);
    if (!mission) return;
    this.audio.unlock();
    this.audio.playClick();
    this.activeMission = mission;
    this.mode = mission.type === 'parking' ? GameMode.Parking : GameMode.Mission;
    this.checkpointIdx = 0;
    this.missionElapsed = 0;
    this.missionCompletedOrFailed = false;
    this.missionResult = null;
    this.parkingHoldTimer = 0;

    this.px = mission.startPos.x;
    this.pz = mission.startPos.z;
    this.heading = mission.startPos.heading;
    this.vx = 0;
    this.vz = 0;
    this.steerAngle = 0;
    this.lastSafePos = { x: this.px, z: this.pz, heading: this.heading };
    this.playerCar.root.position.set(this.px, 0, this.pz);
    this.playerCar.root.rotation.y = this.heading;
    this.camInit = false;

    this.setupMissionVisuals();
    this.setScreen(GameScreen.Playing);
    this.showToast(mission.title, mission.description, 'info');
  }

  public restartActiveMission(): void {
    if (this.activeMission) this.startMission(this.activeMission.id);
    else this.startFreeRoam();
  }

  public dismissMissionResultAndContinue(): void {
    this.missionResult = null;
    this.activeMission = null;
    this.mode = GameMode.FreeRoam;
    this.markerGroup.visible = false;
    this.parkingBayGroup.visible = false;
    this.setScreen(GameScreen.Playing);
  }

  private setupMissionVisuals(): void {
    this.markerGroup.visible = false;
    this.parkingBayGroup.visible = false;
    if (!this.activeMission) return;

    if (this.activeMission.type === 'delivery' && this.activeMission.checkpoints) {
      const cp = this.activeMission.checkpoints[this.checkpointIdx];
      if (cp) {
        this.markerGroup.position.set(cp.x, 0, cp.z);
        this.markerGroup.visible = true;
      }
    } else if (this.activeMission.type === 'parking' && this.activeMission.parkingBay) {
      const bay = this.activeMission.parkingBay;
      while (this.parkingBayGroup.children.length > 0) {
        const ch = this.parkingBayGroup.children.pop()!;
        if (ch instanceof THREE.Mesh) ch.geometry.dispose();
      }
      const fill = new THREE.Mesh(new THREE.PlaneGeometry(bay.width, bay.length), this.parkingFillMat);
      fill.rotation.x = -Math.PI / 2;
      fill.position.y = 0.05;
      this.parkingBayGroup.add(fill);

      const t = 0.22;
      const top = new THREE.Mesh(new THREE.PlaneGeometry(bay.width + t, t), this.parkingOutlineMat);
      top.rotation.x = -Math.PI / 2; top.position.set(0, 0.06, -bay.length / 2);
      const bot = top.clone(); bot.position.z = bay.length / 2;
      const left = new THREE.Mesh(new THREE.PlaneGeometry(t, bay.length), this.parkingOutlineMat);
      left.rotation.x = -Math.PI / 2; left.position.set(-bay.width / 2, 0.06, 0);
      const right = left.clone(); right.position.x = bay.width / 2;
      this.parkingBayGroup.add(top, bot, left, right);

      const chev = new THREE.Mesh(new THREE.ConeGeometry(0.45, 0.8, 3), this.parkingOutlineMat);
      chev.rotation.x = -Math.PI / 2;
      chev.position.set(0, 0.12, -bay.length / 2 + 1.0);
      this.parkingBayGroup.add(chev);

      this.parkingBayGroup.position.set(bay.x, 0, bay.z);
      this.parkingBayGroup.rotation.y = bay.heading;
      this.parkingBayGroup.visible = true;
    }
  }

  public resetCarPosition(): void {
    this.audio.playClick();
    this.px = this.lastSafePos.x;
    this.pz = this.lastSafePos.z;
    this.heading = this.lastSafePos.heading;
    this.vx = 0;
    this.vz = 0;
    this.steerAngle = 0;
    this.suspensionPitch = 0;
    this.suspensionRoll = 0;
    this.playerCar.root.position.set(this.px, 0, this.pz);
    this.playerCar.root.rotation.y = this.heading;
    this.showToast('Car Reset', 'Returned to safe road position.', 'info');
  }

  public cycleCamera(): void {
    const order = [CameraMode.Cockpit, CameraMode.Chase, CameraMode.Front];
    this.cameraMode = order[(order.indexOf(this.cameraMode) + 1) % order.length];
    this.camInit = false;
    this.audio.playClick();
    this.emitHud();
  }

  public toggleHeadlights(): void {
    this.headlightsOn = !this.headlightsOn;
    this.playerCar.setHeadlights(this.headlightsOn);
    this.audio.playClick();
    this.emitHud();
  }

  public showToast(title: string, subtitle?: string, kind: 'success' | 'info' | 'warning' = 'info'): void {
    this.toastId += 1;
    this.activeToast = { title, subtitle, kind, id: this.toastId };
    this.toastTimer = 3.2;
    this.emitHud();
  }

  private emitSparks(cx: number, cz: number, count: number): void {
    for (let i = 0; i < count; i++) {
      if (this.sparks.length >= this.MAX_SPARKS) this.sparks.shift();
      this.sparks.push({
        x: cx,
        y: 0.45 + Math.random() * 0.4,
        z: cz,
        vx: (Math.random() - 0.5) * 9,
        vy: 1.5 + Math.random() * 4.5,
        vz: (Math.random() - 0.5) * 9,
        life: 0.25 + Math.random() * 0.25,
      });
    }
  }

  private updateSparks(dt: number): void {
    let i = 0;
    while (i < this.sparks.length) {
      const s = this.sparks[i];
      s.life -= dt;
      if (s.life <= 0) {
        this.sparks.splice(i, 1);
        continue;
      }
      s.vy -= 14 * dt;
      s.x += s.vx * dt;
      s.y = Math.max(0.05, s.y + s.vy * dt);
      s.z += s.vz * dt;
      i++;
    }
    for (let j = 0; j < this.MAX_SPARKS; j++) {
      if (j < this.sparks.length) {
        const s = this.sparks[j];
        this.sparkPositions[j * 3] = s.x;
        this.sparkPositions[j * 3 + 1] = s.y;
        this.sparkPositions[j * 3 + 2] = s.z;
      } else {
        this.sparkPositions[j * 3] = 0;
        this.sparkPositions[j * 3 + 1] = -999;
        this.sparkPositions[j * 3 + 2] = 0;
      }
    }
    (this.sparkPoints.geometry.attributes.position as THREE.BufferAttribute).needsUpdate = true;
  }

  private handleResize = (): void => {
    const w = Math.max(1, this.container.clientWidth);
    const h = Math.max(1, this.container.clientHeight);
    this.camera.aspect = w / h;
    this.camera.updateProjectionMatrix();
    this.renderer.setSize(w, h, false);
  };

  private handleKeyDown = (e: KeyboardEvent): void => {
    this.audio.unlock();
    const code = e.code;
    if (['ArrowUp', 'ArrowDown', 'ArrowLeft', 'ArrowRight', 'Space'].includes(code)) {
      e.preventDefault();
    }
    if (code === 'Escape' || code === 'KeyP') {
      if (this.screen === GameScreen.Playing || this.screen === GameScreen.Paused) {
        this.onPauseHotkey?.();
      }
      return;
    }
    if (this.screen !== GameScreen.Playing) return;
    if (!this.keys.has(code)) {
      if (code === 'KeyC') this.cycleCamera();
      else if (code === 'KeyH') this.toggleHeadlights();
      else if (code === 'KeyR') this.resetCarPosition();
      else if (code === 'KeyF') this.audio.setHorn(true);
    }
    this.keys.add(code);
  };

  private handleKeyUp = (e: KeyboardEvent): void => {
    this.keys.delete(e.code);
    if (e.code === 'KeyF') this.audio.setHorn(false);
  };

  private scheduleNextTick(): void {
    if (this.disposed) return;
    if (this.isSoftwareGl) {
      const gl = this.renderer.getContext() as WebGL2RenderingContext;
      const sync = gl.fenceSync?.(gl.SYNC_GPU_COMMANDS_COMPLETE, 0);
      gl.flush();
      const poll = () => {
        if (this.disposed) return;
        const state = sync && gl.getSyncParameter(sync, gl.SYNC_STATUS);
        if (state === gl.UNSIGNALED) {
          this.frameId = window.setTimeout(poll, 5);
        } else {
          if (sync) gl.deleteSync(sync);
          this.frameId = window.setTimeout(this.tick, 80);
        }
      };
      this.frameId = window.setTimeout(poll, 5);
    } else {
      this.frameId = requestAnimationFrame(this.tick);
    }
  }

  private tick = (): void => {
    if (this.disposed) return;
    const now = performance.now();
    const rawDt = (now - this.lastFrameTime) / 1000;
    this.lastFrameTime = now;
    const dt = Math.min(0.05, Math.max(0.001, rawDt));

    this.fpsAccum += rawDt;
    this.fpsFrames += 1;
    if (this.fpsAccum >= 0.4) {
      this.measuredFps = Math.round(this.fpsFrames / this.fpsAccum);
      this.fpsAccum = 0;
      this.fpsFrames = 0;
    }

    if (this.toastTimer > 0) {
      this.toastTimer -= dt;
      if (this.toastTimer <= 0) this.activeToast = null;
    }

    const playerSpeedMs = Math.hypot(this.vx, this.vz);

    if (this.screen === GameScreen.Playing && !this.missionResult) {
      this.updatePhysics(dt);
      this.traffic.update(dt, this.px, this.pz);
      this.pedestrians.update(dt, this.px, this.pz, playerSpeedMs);
      this.updateMissionsAndLandmarks(dt);
    } else if (this.screen !== GameScreen.Paused && this.screen !== GameScreen.Garage) {
      this.traffic.update(dt, -999, -999);
      this.pedestrians.update(dt, -999, -999, 0);
      this.audio.updateEngine(false, 0, 0, 0, 0, false);
    } else {
      this.audio.updateEngine(false, 0, 0, 0, 0, false);
    }

    this.updateSparks(dt);

    // Tokyo Tower aviation beacon gentle blink & Odaiba Ferris Wheel rotation
    this.city.beaconLightMat.color.setHex(Math.sin(now * 0.005) > 0 ? 0xff2233 : 0x440a10);
    this.city.ferrisWheelGroup.rotation.z += dt * 0.085;
    for (const g of this.city.ferrisGondolas) {
      g.rotation.z = -this.city.ferrisWheelGroup.rotation.z;
    }

    this.weather.update(
      dt,
      _v1.set(this.px, 0, this.pz),
      this.city.facadeMaterials,
      this.city.streetLampBulbMat,
      this.city.streetLampPoolMat,
      this.city.neonGlowPoolsMat,
      this.city.roadMat,
    );
    this.traffic.setNightMode(this.weather.nightFactor);

    if (this.markerGroup.visible) {
      this.checkpointRing.position.y = 0.55 + Math.sin(now * 0.004) * 0.2;
      this.checkpointBeam.rotation.y += dt * 0.5;
    }

    this.updateCamera(dt, now);
    this.renderMinimap();
    const gfx = this.saveData.settings.graphics;
    if (this.isSoftwareGl || gfx === GraphicsPreset.Low) {
      this.renderer.render(this.scene, this.camera);
    } else {
      this.postFx ??= createPostFx(this.renderer, this.scene, this.camera);
      this.postFx.render(gfx === GraphicsPreset.High);
    }

    this.hudEmitAccum += dt;
    if (this.hudEmitAccum >= 0.065) {
      this.hudEmitAccum = 0;
      this.emitHud();
    }

    this.scheduleNextTick();
  };

  private updatePhysics(dt: number): void {
    const spec = VEHICLE_SPECS[this.saveData.selectedVehicle];
    const throttleInput = (this.keys.has('KeyW') || this.keys.has('ArrowUp')) ? 1 : 0;
    const brakeInput = (this.keys.has('KeyS') || this.keys.has('ArrowDown')) ? 1 : 0;
    const leftInput = (this.keys.has('KeyA') || this.keys.has('ArrowLeft')) ? 1 : 0;
    const rightInput = (this.keys.has('KeyD') || this.keys.has('ArrowRight')) ? 1 : 0;
    const handbrake = this.keys.has('Space');
    const isRaining = this.saveData.settings.weather === WeatherPreset.Rain;

    const fx = -Math.sin(this.heading);
    const fz = -Math.cos(this.heading);
    const rx = Math.cos(this.heading);
    const rz = -Math.sin(this.heading);

    let forwardVel = this.vx * fx + this.vz * fz;
    let lateralVel = this.vx * rx + this.vz * rz;

    const maxSpeedMs = spec.maxSpeedKmh / 3.6;
    const maxReverseMs = spec.reverseSpeedKmh / 3.6;

    let accel = 0;
    let isBraking = false;

    if (throttleInput > 0) {
      if (forwardVel < -0.5) {
        accel = spec.brakeForce;
        isBraking = true;
      } else {
        const powerFactor = Math.max(0.28, 1 - Math.abs(forwardVel) / (maxSpeedMs * 1.15));
        accel = spec.accelForce * powerFactor;
      }
    }
    if (brakeInput > 0) {
      if (forwardVel > 0.6) {
        accel -= spec.brakeForce * (isRaining ? 0.85 : 1.0);
        isBraking = true;
      } else {
        accel -= spec.accelForce * 0.52;
      }
    }
    if (handbrake) {
      isBraking = true;
      const hbDecel = 19 * dt;
      if (Math.abs(forwardVel) <= hbDecel) forwardVel = 0;
      else forwardVel -= Math.sign(forwardVel) * hbDecel;
    }

    forwardVel += accel * dt;
    const rollingDrag = throttleInput === 0 && brakeInput === 0 ? 1.85 : 0.42;
    forwardVel *= Math.exp(-rollingDrag * dt);
    forwardVel = THREE.MathUtils.clamp(forwardVel, -maxReverseMs, maxSpeedMs);

    const rawSteer = leftInput - rightInput;
    this.steerAngle = THREE.MathUtils.damp(this.steerAngle, rawSteer * 0.58, 9.5, dt);

    const speedRatio = Math.min(1, Math.abs(forwardVel) / maxSpeedMs);
    const steerSensitivity = spec.steeringResponse * (1 - speedRatio * 0.46);
    if (Math.abs(forwardVel) > 0.25) {
      const turnDir = forwardVel >= 0 ? 1 : -1;
      this.heading += this.steerAngle * steerSensitivity * Math.min(1, Math.abs(forwardVel) / 4.2) * turnDir * dt;
    }

    const nfx = -Math.sin(this.heading);
    const nfz = -Math.cos(this.heading);
    const nrx = Math.cos(this.heading);
    const nrz = -Math.sin(this.heading);

    // Rain lowers lateral tire grip slightly for thrilling Tokyo midnight drifts!
    const grip = handbrake ? 1.9 : spec.grip * (isRaining ? 0.78 : 1.0);
    lateralVel *= Math.exp(-grip * dt);

    this.vx = nfx * forwardVel + nrx * lateralVel;
    this.vz = nfz * forwardVel + nrz * lateralVel;

    this.px += this.vx * dt;
    this.pz += this.vz * dt;

    const bound = CITY_HALF_EXTENT + 6;
    if (this.px < -bound) { this.px = -bound; this.vx *= -0.2; }
    if (this.px > bound) { this.px = bound; this.vx *= -0.2; }
    if (this.pz < -bound) { this.pz = -bound; this.vz *= -0.2; }
    if (this.pz > bound) { this.pz = bound; this.vz *= -0.2; }

    // --- Precision Multi-Circle OBB Collision Spine (Front Bumper, Center, Rear Bumper) ---
    this.collisionCooldown = Math.max(0, this.collisionCooldown - dt);
    this.resolveSpineStaticCollisions(this.city.colliders, spec.width * 0.52, spec.length * 0.34);
    this.resolveSpineTrafficCollisions(spec.width * 0.52, spec.length * 0.34);

    // Save safe position when cleanly on main avenue or alley
    const onMainRoad = ROAD_COORDS.some((rc) => Math.abs(this.px - rc) < ROAD_WIDTH * 0.48 || Math.abs(this.pz - rc) < ROAD_WIDTH * 0.48);
    if (onMainRoad && Math.abs(this.pz - RIVER_Z) > RIVER_HALF_WIDTH) {
      this.lastSafePos.x = this.px;
      this.lastSafePos.z = this.pz;
      this.lastSafePos.heading = this.heading;
    }

    const targetPitch = THREE.MathUtils.clamp(-accel * 0.0022 + (isBraking ? 0.02 : 0), -0.045, 0.045);
    const targetRoll = THREE.MathUtils.clamp(lateralVel * 0.009 + this.steerAngle * speedRatio * 0.035, -0.06, 0.06);
    this.suspensionPitch = THREE.MathUtils.damp(this.suspensionPitch, targetPitch, 8, dt);
    this.suspensionRoll = THREE.MathUtils.damp(this.suspensionRoll, targetRoll, 8, dt);

    this.playerCar.root.position.set(this.px, 0, this.pz);
    this.playerCar.root.rotation.y = this.heading;
    this.playerCar.bodyTilt.rotation.x = this.suspensionPitch;
    this.playerCar.bodyTilt.rotation.z = this.suspensionRoll;
    this.playerCar.setBraking(isBraking);

    this.wheelSpin += (forwardVel / spec.wheelRadius) * dt;
    for (const fw of this.playerCar.frontWheels) {
      fw.rotation.y = this.steerAngle;
      const spin = fw.getObjectByName('spin');
      if (spin) spin.rotation.x = -this.wheelSpin;
    }
    for (const rw of this.playerCar.rearWheels) {
      const spin = rw.getObjectByName('spin');
      if (spin) spin.rotation.x = -this.wheelSpin;
    }
    this.playerCar.steeringWheel.rotation.z = this.steerAngle * 2.55;
    this.headBobPhase += dt * Math.min(18, Math.abs(forwardVel) * 0.85);

    const speedKmh = Math.abs(forwardVel) * 3.6;
    if (forwardVel < -0.5) {
      this.currentGear = 'R';
      this.rpmRatio = Math.min(1, 0.18 + (Math.abs(forwardVel) / maxReverseMs) * 0.72);
    } else if (speedKmh < 1.2 && throttleInput === 0) {
      this.currentGear = 'N';
      this.rpmRatio = 0.1;
    } else {
      const ratio = speedKmh / spec.maxSpeedKmh;
      const gearNum = Math.min(6, Math.max(1, Math.floor(ratio * 6) + 1));
      this.currentGear = String(gearNum);
      const gearSpan = 1 / 6;
      const inGear = (ratio - (gearNum - 1) * gearSpan) / gearSpan;
      this.rpmRatio = THREE.MathUtils.clamp(0.28 + inGear * 0.68, 0.15, 0.98);
    }

    this.dashboardAccum += dt;
    if (this.dashboardAccum >= 0.065) {
      this.dashboardAccum = 0;
      this.playerCar.updateDashboard(speedKmh, this.rpmRatio, this.currentGear, this.headlightsOn);
    }

    const skidAmount =
      (handbrake && speedKmh > 12 ? 0.9 : 0) +
      (Math.abs(lateralVel) > 2.8 ? Math.min(0.85, (Math.abs(lateralVel) - 2.8) * 0.25) : 0);
    this.audio.updateEngine(true, this.rpmRatio, throttleInput, speedKmh, skidAmount, isRaining);
  }

  // Exact 3-node chassis spine collision (front bumper, cabin, rear bumper) vs building AABBs!
  private resolveSpineStaticCollisions(colliders: AABB[], halfWidth: number, spineOffset: number): void {
    const offsets = [-spineOffset, 0, spineOffset];
    for (let o = 0; o < offsets.length; o++) {
      const off = offsets[o];
      const fx = -Math.sin(this.heading);
      const fz = -Math.cos(this.heading);
      const cx = this.px + fx * off;
      const cz = this.pz + fz * off;

      for (let i = 0; i < colliders.length; i++) {
        const box = colliders[i];
        const closestX = Math.max(box.minX, Math.min(cx, box.maxX));
        const closestZ = Math.max(box.minZ, Math.min(cz, box.maxZ));
        const dx = cx - closestX;
        const dz = cz - closestZ;
        const distSq = dx * dx + dz * dz;
        if (distSq < halfWidth * halfWidth) {
          const dist = Math.sqrt(distSq) || 0.001;
          const nx = dx / dist;
          const nz = dz / dist;
          const pen = halfWidth - dist;
          this.px += nx * pen;
          this.pz += nz * pen;

          const vn = this.vx * nx + this.vz * nz;
          if (vn < 0) {
            const impact = Math.abs(vn);
            this.vx -= (1 + 0.28) * vn * nx;
            this.vz -= (1 + 0.28) * vn * nz;
            this.vx *= 0.86;
            this.vz *= 0.86;
            if (impact > 2.6) {
              this.emitSparks(closestX, closestZ, Math.min(10, Math.floor(impact)));
              if (this.collisionCooldown <= 0) {
                this.audio.playCollision(Math.min(1, impact / 16));
                this.collisionCooldown = 0.24;
              }
            }
          }
        }
      }
    }
  }

  private resolveSpineTrafficCollisions(halfWidth: number, spineOffset: number): void {
    const fx = -Math.sin(this.heading);
    const fz = -Math.cos(this.heading);
    const offsets = [-spineOffset, spineOffset];

    for (const a of this.traffic.agents) {
      const afx = -Math.sin(a.heading);
      const afz = -Math.cos(a.heading);
      const aRad = a.width * 0.52;
      const aOff = a.length * 0.3;

      for (const po of offsets) {
        const pxNode = this.px + fx * po;
        const pzNode = this.pz + fz * po;
        for (const ao of [-aOff, aOff]) {
          const axNode = a.x + afx * ao;
          const azNode = a.z + afz * ao;
          const minDist = halfWidth + aRad;
          const dx = pxNode - axNode;
          const dz = pzNode - azNode;
          const distSq = dx * dx + dz * dz;
          if (distSq < minDist * minDist) {
            const dist = Math.sqrt(distSq) || 0.001;
            const nx = dx / dist;
            const nz = dz / dist;
            const pen = minDist - dist;
            this.px += nx * pen * 0.8;
            this.pz += nz * pen * 0.8;

            const vn = this.vx * nx + this.vz * nz;
            if (vn < 0) {
              const impact = Math.abs(vn);
              this.vx -= (1 + 0.36) * vn * nx;
              this.vz -= (1 + 0.36) * vn * nz;
              a.speed = Math.max(0, a.speed * 0.2);
              if (impact > 2.2) {
                this.emitSparks((pxNode + axNode) / 2, (pzNode + azNode) / 2, Math.min(12, Math.floor(impact)));
                if (this.collisionCooldown <= 0) {
                  this.audio.playCollision(Math.min(1, impact / 15));
                  this.collisionCooldown = 0.26;
                }
              }
            }
          }
        }
      }
    }
  }

  private updateMissionsAndLandmarks(dt: number): void {
    for (const lm of LANDMARKS) {
      if (this.saveData.discoveredLandmarks.includes(lm.id)) continue;
      const dx = this.px - lm.x;
      const dz = this.pz - lm.z;
      if (dx * dx + dz * dz <= lm.radius * lm.radius) {
        this.saveData = {
          ...this.saveData,
          discoveredLandmarks: [...this.saveData.discoveredLandmarks, lm.id],
          credits: this.saveData.credits + lm.reward,
        };
        persistSaveData(this.saveData);
        this.onSaveChange(this.saveData);
        this.audio.playChime('discover');
        this.showToast(`Discovered: ${lm.name}`, `+$${lm.reward} exploration bonus`, 'success');
      }
    }

    if (!this.activeMission || this.missionCompletedOrFailed) return;

    this.missionElapsed += dt;
    if (this.activeMission.timeLimitSec && this.missionElapsed >= this.activeMission.timeLimitSec) {
      this.missionCompletedOrFailed = true;
      this.audio.playChime('fail');
      this.missionResult = {
        missionId: this.activeMission.id,
        title: this.activeMission.title,
        success: false,
        reward: 0,
        timeSec: this.missionElapsed,
        reason: 'Time limit exceeded.',
      };
      this.emitHud();
      return;
    }

    if (this.activeMission.type === 'delivery' && this.activeMission.checkpoints) {
      const cp = this.activeMission.checkpoints[this.checkpointIdx];
      if (cp && Math.hypot(this.px - cp.x, this.pz - cp.z) < 6.4) {
        this.checkpointIdx += 1;
        if (this.checkpointIdx >= this.activeMission.checkpoints.length) {
          this.completeActiveMission();
        } else {
          this.audio.playChime('checkpoint');
          const next = this.activeMission.checkpoints[this.checkpointIdx];
          this.markerGroup.position.set(next.x, 0, next.z);
          this.showToast('Checkpoint Reached', next.label || `Proceed to checkpoint ${this.checkpointIdx + 1}`, 'info');
        }
      }
    } else if (this.activeMission.type === 'parking' && this.activeMission.parkingBay) {
      const bay = this.activeMission.parkingBay;
      const dx = this.px - bay.x;
      const dz = this.pz - bay.z;
      const cos = Math.cos(-bay.heading);
      const sin = Math.sin(-bay.heading);
      const lx = dx * cos - dz * sin;
      const lz = dx * sin + dz * cos;
      const inside = Math.abs(lx) < bay.width * 0.45 && Math.abs(lz) < bay.length * 0.42;
      const diffH = Math.abs(((this.heading - bay.heading + Math.PI * 3) % (Math.PI * 2)) - Math.PI);
      const aligned = diffH < 0.34 || Math.abs(diffH - Math.PI) < 0.34;
      const speedMs = Math.hypot(this.vx, this.vz);

      if (inside && aligned) {
        this.parkingOutlineMat.color.setHex(0x10b981);
        this.parkingFillMat.color.setHex(0x10b981);
        if (speedMs < 0.75) {
          this.parkingHoldTimer += dt;
          if (this.parkingHoldTimer >= 0.75) this.completeActiveMission();
        } else {
          this.parkingHoldTimer = 0;
        }
      } else {
        this.parkingOutlineMat.color.setHex(inside ? 0x38bdf8 : 0xf59e0b);
        this.parkingFillMat.color.setHex(inside ? 0x38bdf8 : 0xf59e0b);
        this.parkingHoldTimer = 0;
      }
    }
  }

  private completeActiveMission(): void {
    if (!this.activeMission) return;
    this.missionCompletedOrFailed = true;
    const m = this.activeMission;
    const alreadyDone = this.saveData.completedMissions.includes(m.id);
    const reward = alreadyDone ? Math.round(m.reward * 0.5) : m.reward;
    const prevBest = this.saveData.bestTimes[m.id];
    const bestTimes = { ...this.saveData.bestTimes };
    if (prevBest === undefined || this.missionElapsed < prevBest) bestTimes[m.id] = this.missionElapsed;

    this.saveData = {
      ...this.saveData,
      credits: this.saveData.credits + reward,
      completedMissions: alreadyDone ? this.saveData.completedMissions : [...this.saveData.completedMissions, m.id],
      bestTimes,
    };
    persistSaveData(this.saveData);
    this.onSaveChange(this.saveData);
    this.audio.playChime('success');
    this.markerGroup.visible = false;
    this.missionResult = {
      missionId: m.id,
      title: m.title,
      success: true,
      reward,
      timeSec: this.missionElapsed,
    };
    this.emitHud();
  }

  private updateCamera(dt: number, nowMs: number): void {
    const spec = VEHICLE_SPECS[this.saveData.selectedVehicle];

    if (this.screen === GameScreen.Garage) {
      this.orbitAngle += dt * 0.34;
      const dist = 5.9;
      const tx = this.px + Math.sin(this.orbitAngle) * dist;
      const tz = this.pz + Math.cos(this.orbitAngle) * dist;
      this.camera.position.lerp(_v1.set(tx, 1.95, tz), 1 - Math.exp(-dt * 5));
      this.camera.lookAt(this.px, 0.85, this.pz);
      this.camera.fov = THREE.MathUtils.damp(this.camera.fov, 48, 5, dt);
      this.camera.updateProjectionMatrix();
      return;
    }

    if (this.screen === GameScreen.MainMenu || this.screen === GameScreen.Missions || this.screen === GameScreen.Settings || this.screen === GameScreen.Credits) {
      // Dramatic low-angle sweeping orbit right over Shibuya Scramble Crossing & Tokyo Tower!
      const t = nowMs * 0.00014;
      const tx = Math.sin(t) * 62;
      const tz = 18 + Math.cos(t) * 62;
      this.camera.position.set(tx, 26, tz);
      this.camera.lookAt(0, 10, -14);
      this.camera.fov = 58;
      this.camera.updateProjectionMatrix();
      return;
    }

    const speedMs = Math.hypot(this.vx, this.vz);
    const speedRatio = Math.min(1, speedMs / (spec.maxSpeedKmh / 3.6));
    this.playerCar.root.updateMatrixWorld(true);

    if (this.cameraMode === CameraMode.Cockpit) {
      const bobY = Math.sin(this.headBobPhase) * 0.008 * speedRatio;
      const swayX = -this.steerAngle * 0.05 * speedRatio;
      _v1.set(spec.cockpitOffset.x + swayX, spec.cockpitOffset.y + bobY, spec.cockpitOffset.z);
      this.playerCar.bodyTilt.localToWorld(_v1);
      _v2.set(spec.cockpitOffset.x * 0.45 - this.steerAngle * 1.4, spec.cockpitOffset.y - 0.14, spec.cockpitOffset.z - 22);
      this.playerCar.bodyTilt.localToWorld(_v2);
      this.camera.position.copy(_v1);
      this.camera.lookAt(_v2);
      this.camera.fov = THREE.MathUtils.damp(this.camera.fov, 68 + speedRatio * 6, 4, dt);
      this.camera.updateProjectionMatrix();
    } else if (this.cameraMode === CameraMode.Front) {
      _v1.set(spec.hoodOffset.x, spec.hoodOffset.y, spec.hoodOffset.z);
      this.playerCar.bodyTilt.localToWorld(_v1);
      _v2.set(0, spec.hoodOffset.y - 0.08, spec.hoodOffset.z - 24);
      this.playerCar.bodyTilt.localToWorld(_v2);
      this.camera.position.copy(_v1);
      this.camera.lookAt(_v2);
      this.camera.fov = THREE.MathUtils.damp(this.camera.fov, 70 + speedRatio * 10, 5, dt);
      this.camera.updateProjectionMatrix();
    } else {
      const backX = Math.sin(this.heading);
      const backZ = Math.cos(this.heading);
      _v1.set(this.px + backX * spec.chaseDistance, spec.chaseHeight, this.pz + backZ * spec.chaseDistance);
      _v2.set(this.px - backX * 4.5, 1.25, this.pz - backZ * 4.5);
      if (!this.camInit) {
        this.camPos.copy(_v1);
        this.camLook.copy(_v2);
        this.camInit = true;
      } else {
        const k = 1 - Math.exp(-dt * 8.5);
        this.camPos.lerp(_v1, k);
        this.camLook.lerp(_v2, 1 - Math.exp(-dt * 12));
      }
      this.camera.position.copy(this.camPos);
      this.camera.lookAt(_v3.copy(this.camLook));
      this.camera.fov = THREE.MathUtils.damp(this.camera.fov, 60 + speedRatio * 14, 4, dt);
      this.camera.updateProjectionMatrix();
    }
  }

  private renderMinimap(): void {
    const c = this.minimapCanvas;
    if (!c || this.screen !== GameScreen.Playing || !this.saveData.settings.showMinimap) return;
    const ctx = c.getContext('2d');
    if (!ctx) return;

    const w = c.width;
    const h = c.height;
    const scale = w / 560;
    const toX = (wx: number) => w / 2 + wx * scale;
    const toY = (wz: number) => h / 2 + wz * scale;

    ctx.fillStyle = '#090e17';
    ctx.fillRect(0, 0, w, h);

    // Tokyo Bay waterfront south of z = 258
    ctx.fillStyle = '#0d3154';
    ctx.fillRect(0, toY(258), w, h - toY(258));

    // Sumida River
    ctx.fillStyle = '#143c60';
    ctx.fillRect(0, toY(RIVER_Z - RIVER_HALF_WIDTH), w, RIVER_HALF_WIDTH * 2 * scale);

    // Yoyogi Park
    ctx.fillStyle = '#244c2e';
    ctx.fillRect(toX(10), toY(-70), 60 * scale, 60 * scale);

    // Main Avenues
    ctx.fillStyle = '#334155';
    const rw = ROAD_WIDTH * scale;
    for (const r of ROAD_COORDS) {
      ctx.fillRect(toX(r) - rw / 2, 0, rw, h);
      ctx.fillRect(0, toY(r) - rw / 2, w, rw);
    }

    // Drivable Highway Tunnels (slate fill + crisp amber walls!)
    for (const t of TUNNELS) {
      ctx.fillStyle = '#1e293b';
      ctx.strokeStyle = '#f59e0b';
      ctx.lineWidth = 1.25;
      const tw = t.width * scale;
      if (t.axis === 'z') {
        ctx.fillRect(toX(t.coord) - tw / 2, toY(t.start), tw, (t.end - t.start) * scale);
        ctx.strokeRect(toX(t.coord) - tw / 2, toY(t.start), tw, (t.end - t.start) * scale);
      } else {
        ctx.fillRect(toX(t.start), toY(t.coord) - tw / 2, (t.end - t.start) * scale, tw);
        ctx.strokeRect(toX(t.start), toY(t.coord) - tw / 2, (t.end - t.start) * scale, tw);
      }
    }

    // Narrow Tokyo Yokocho Alleys
    ctx.fillStyle = '#64748b';
    const aw = Math.max(1.5, ALLEY_WIDTH * scale);
    for (const a of NARROW_ALLEYS) {
      if (a.axis === 'z') ctx.fillRect(toX(a.coord) - aw / 2, toY(a.min), aw, (a.max - a.min) * scale);
      else ctx.fillRect(toX(a.min), toY(a.coord) - aw / 2, (a.max - a.min) * scale, aw);
    }

    // Tokyo Tower crimson marker & Odaiba Ferris Wheel cyan marker
    ctx.fillStyle = '#ef4444';
    ctx.fillRect(toX(-40) - 2.5, toY(126) - 2.5, 5, 5);
    ctx.fillStyle = '#22d3ee';
    ctx.beginPath();
    ctx.arc(toX(120), toY(212), 3.2, 0, Math.PI * 2);
    ctx.fill();

    // Landmarks
    for (const lm of LANDMARKS) {
      const found = this.saveData.discoveredLandmarks.includes(lm.id);
      ctx.fillStyle = found ? 'rgba(16,185,129,0.65)' : 'rgba(245,158,11,0.75)';
      ctx.beginPath();
      ctx.arc(toX(lm.x), toY(lm.z), 2.5, 0, Math.PI * 2);
      ctx.fill();
    }

    // Active objective
    if (this.activeMission && !this.missionCompletedOrFailed) {
      const target =
        this.activeMission.type === 'delivery' && this.activeMission.checkpoints
          ? this.activeMission.checkpoints[this.checkpointIdx]
          : this.activeMission.parkingBay;
      if (target) {
        ctx.fillStyle = '#22d3ee';
        ctx.beginPath();
        ctx.arc(toX(target.x), toY(target.z), 5, 0, Math.PI * 2);
        ctx.fill();
        ctx.strokeStyle = '#ffffff';
        ctx.lineWidth = 1.5;
        ctx.stroke();
      }
    }

    // Player arrow
    ctx.save();
    ctx.translate(toX(this.px), toY(this.pz));
    ctx.rotate(-this.heading);
    ctx.fillStyle = '#f59e0b';
    ctx.beginPath();
    ctx.moveTo(0, -6);
    ctx.lineTo(4.5, 5);
    ctx.lineTo(-4.5, 5);
    ctx.closePath();
    ctx.fill();
    ctx.strokeStyle = '#0b0f17';
    ctx.lineWidth = 1;
    ctx.stroke();
    ctx.restore();
  }

  private emitHud(): void {
    const speedKmh = Math.hypot(this.vx, this.vz) * 3.6;
    let missionSnap: HudSnapshot['activeMission'] = null;
    if (this.activeMission && !this.missionCompletedOrFailed) {
      let dist = 0;
      let totalSteps = 1;
      let stepIndex = 0;
      let parkingAligned = false;
      let parkingInside = false;

      if (this.activeMission.type === 'delivery' && this.activeMission.checkpoints) {
        totalSteps = this.activeMission.checkpoints.length;
        stepIndex = Math.min(this.checkpointIdx, totalSteps - 1);
        const cp = this.activeMission.checkpoints[stepIndex];
        if (cp) dist = Math.hypot(this.px - cp.x, this.pz - cp.z);
      } else if (this.activeMission.type === 'parking' && this.activeMission.parkingBay) {
        const bay = this.activeMission.parkingBay;
        dist = Math.hypot(this.px - bay.x, this.pz - bay.z);
        const dx = this.px - bay.x;
        const dz = this.pz - bay.z;
        const cos = Math.cos(-bay.heading);
        const sin = Math.sin(-bay.heading);
        const lx = dx * cos - dz * sin;
        const lz = dx * sin + dz * cos;
        parkingInside = Math.abs(lx) < bay.width * 0.45 && Math.abs(lz) < bay.length * 0.42;
        const diffH = Math.abs(((this.heading - bay.heading + Math.PI * 3) % (Math.PI * 2)) - Math.PI);
        parkingAligned = diffH < 0.34 || Math.abs(diffH - Math.PI) < 0.34;
      }

      missionSnap = {
        id: this.activeMission.id,
        title: this.activeMission.title,
        type: this.activeMission.type,
        stepIndex,
        totalSteps,
        distanceMeters: Math.round(dist),
        timeRemaining: this.activeMission.timeLimitSec
          ? Math.max(0, this.activeMission.timeLimitSec - this.missionElapsed)
          : null,
        elapsed: this.missionElapsed,
        parkingAligned,
        parkingInside,
      };
    }

    this.onHudUpdate({
      speedKmh,
      gear: this.currentGear,
      rpmRatio: this.rpmRatio,
      headlightsOn: this.headlightsOn,
      handbrakeOn: this.keys.has('Space'),
      cameraMode: this.cameraMode,
      fps: this.measuredFps,
      currentDistrict: getDistrictName(this.px, this.pz),
      timeLabel: this.weather.getTimeLabel(),
      timeOfDay: this.saveData.settings.timeOfDay,
      weather: this.saveData.settings.weather,
      credits: this.saveData.credits,
      discoveredCount: this.saveData.discoveredLandmarks.length,
      totalLandmarks: LANDMARKS.length,
      completedMissionsCount: this.saveData.completedMissions.length,
      totalMissionsCount: MISSIONS.length,
      activeMission: missionSnap,
      toast: this.activeToast,
      missionResult: this.missionResult,
    });
  }

  public dispose(): void {
    this.disposed = true;
    cancelAnimationFrame(this.frameId);
    clearTimeout(this.frameId);
    window.removeEventListener('resize', this.handleResize);
    window.removeEventListener('keydown', this.handleKeyDown);
    window.removeEventListener('keyup', this.handleKeyUp);

    this.audio.dispose();
    this.playerCar.dispose();
    this.city.dispose();
    this.traffic.dispose();
    this.pedestrians.dispose();
    this.weather.dispose();
    this.textures.dispose();
    this.sparkPoints.geometry.dispose();
    (this.sparkPoints.material as THREE.Material).dispose();
    this.postFx?.dispose();
    this.renderer.dispose();
    if (this.renderer.domElement.parentNode === this.container) {
      this.container.removeChild(this.renderer.domElement);
    }
  }
}
