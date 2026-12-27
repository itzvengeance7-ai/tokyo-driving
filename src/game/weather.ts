import * as THREE from 'three';
import { TimeOfDayPreset, WeatherPreset } from './types';

interface LightingPreset {
  hour: number;
  sky: number;
  zenith: number;
  fogDensity: number;
  sunColor: number;
  sunIntensity: number;
  sunPos: [number, number, number];
  hemiSky: number;
  hemiGround: number;
  hemiIntensity: number;
  windowGlow: number;
  lampOpacity: number;
  neonPoolOpacity: number;
  nightFactor: number;
}

const PRESETS: Record<TimeOfDayPreset, LightingPreset> = {
  [TimeOfDayPreset.Morning]: {
    hour: 8,
    sky: 0xc2d8ee,
    zenith: 0x3b7bc4,
    fogDensity: 0.0021,
    sunColor: 0xffe4b8,
    sunIntensity: 2.05,
    sunPos: [140, 82, 95],
    hemiSky: 0xc2e2ff,
    hemiGround: 0x4b5563,
    hemiIntensity: 0.94,
    windowGlow: 0.12,
    lampOpacity: 0.0,
    neonPoolOpacity: 0.04,
    nightFactor: 0.0,
  },
  [TimeOfDayPreset.Afternoon]: {
    hour: 14,
    sky: 0xaad0f0,
    zenith: 0x1d63b8,
    fogDensity: 0.0018,
    sunColor: 0xfff3dc,
    sunIntensity: 2.35,
    sunPos: [95, 165, 80],
    hemiSky: 0xaad4ff,
    hemiGround: 0x525c6b,
    hemiIntensity: 0.96,
    windowGlow: 0.06,
    lampOpacity: 0.0,
    neonPoolOpacity: 0.0,
    nightFactor: 0.0,
  },
  [TimeOfDayPreset.Evening]: {
    hour: 18.5,
    sky: 0xb8524c,
    zenith: 0x1c2548,
    fogDensity: 0.0027,
    sunColor: 0xff8d4f,
    sunIntensity: 1.6,
    sunPos: [-160, 38, -60],
    hemiSky: 0x7e6d9e,
    hemiGround: 0x2f2b36,
    hemiIntensity: 0.8,
    windowGlow: 0.98,
    lampOpacity: 0.3,
    neonPoolOpacity: 0.28,
    nightFactor: 0.58,
  },
  [TimeOfDayPreset.Night]: {
    hour: 23.0,
    sky: 0x0d182b,
    zenith: 0x03060f,
    fogDensity: 0.0031,
    sunColor: 0x6d93cc,
    sunIntensity: 0.72,
    sunPos: [-90, 120, -110],
    hemiSky: 0x243b61,
    hemiGround: 0x111722,
    hemiIntensity: 0.76,
    windowGlow: 1.42,
    lampOpacity: 0.44,
    neonPoolOpacity: 0.36,
    nightFactor: 1.0,
  },
};

const SKY_VERTEX_SHADER = /* glsl */ `
  varying vec3 vWorldDir;
  void main() {
    vWorldDir = normalize(position);
    gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0);
  }
`;

const SKY_FRAGMENT_SHADER = /* glsl */ `
  uniform vec3 uZenithColor;
  uniform vec3 uHorizonColor;
  uniform vec3 uSunDir;
  uniform vec3 uSunColor;
  uniform float uNightFactor;
  uniform float uCloudDensity;
  uniform float uTime;
  varying vec3 vWorldDir;

  float hash(vec2 p) {
    return fract(sin(dot(p, vec2(127.1, 311.7))) * 43758.5453123);
  }

  float noise(vec2 p) {
    vec2 i = floor(p);
    vec2 f = fract(p);
    vec2 u = f * f * (3.0 - 2.0 * f);
    return mix(
      mix(hash(i + vec2(0.0, 0.0)), hash(i + vec2(1.0, 0.0)), u.x),
      mix(hash(i + vec2(0.0, 1.0)), hash(i + vec2(1.0, 1.0)), u.x),
      u.y
    );
  }

  float fbm(vec2 p) {
    float v = 0.0;
    float a = 0.5;
    for (int i = 0; i < 4; i++) {
      v += a * noise(p);
      p = p * 2.04 + vec2(1.7, 9.2);
      a *= 0.5;
    }
    return v;
  }

  void main() {
    vec3 dir = normalize(vWorldDir);
    float elev = max(0.0, dir.y);
    float grad = pow(elev, 0.52);
    vec3 col = mix(uHorizonColor, uZenithColor, grad);

    // Subtle atmospheric horizon Mie glow toward the sun/moon
    float sunAmt = max(0.0, dot(dir, normalize(uSunDir)));
    float halo = pow(sunAmt, 12.0) * 0.45 + pow(sunAmt, 160.0) * 1.1;
    col += uSunColor * halo * (1.0 - uCloudDensity * 0.55);

    // Twinkling stars fading in at night (hidden under heavy clouds/rain)
    if (uNightFactor > 0.05 && dir.y > 0.06 && uCloudDensity < 0.72) {
      vec2 starUv = floor(dir.xz / max(0.08, dir.y) * 145.0);
      float s = hash(starUv);
      if (s > 0.9965) {
        float twinkle = 0.55 + 0.45 * sin(uTime * 2.8 + s * 220.0);
        col += vec3(0.85, 0.92, 1.0) * twinkle * uNightFactor * smoothstep(0.06, 0.35, dir.y) * (1.0 - uCloudDensity);
      }
    }

    // Soft drifting atmospheric cloud wisps
    if (dir.y > 0.02 && uCloudDensity > 0.01) {
      vec2 cuv = dir.xz / (dir.y + 0.22) * 1.45 + vec2(uTime * 0.008, uTime * 0.004);
      float c = fbm(cuv);
      float threshold = mix(0.68, 0.26, uCloudDensity);
      float mask = smoothstep(threshold, threshold + 0.34, c) * smoothstep(0.02, 0.2, dir.y);
      vec3 cloudCol = mix(uHorizonColor * 1.25, uSunColor * 0.85 + vec3(0.18), 0.25 + sunAmt * 0.3);
      cloudCol = mix(cloudCol, vec3(0.14, 0.19, 0.28), uNightFactor * 0.72);
      col = mix(col, cloudCol, mask * clamp(uCloudDensity * 1.15, 0.0, 0.88));
    }

    gl_FragColor = vec4(col, 1.0);
  }
`;

export class WeatherAndTimeSystem {
  private scene: THREE.Scene;
  private sunLight: THREE.DirectionalLight;
  private hemiLight: THREE.HemisphereLight;
  private skyColor = new THREE.Color();
  private zenithColor = new THREE.Color();
  private sunColor = new THREE.Color();
  private hemiSky = new THREE.Color();
  private hemiGround = new THREE.Color();
  private targetSky = new THREE.Color();
  private targetZenith = new THREE.Color();

  private currentPreset: TimeOfDayPreset = TimeOfDayPreset.Night;
  private currentWeather: WeatherPreset = WeatherPreset.Rain;
  private autoCycle = false;
  private timeHours = 23;
  private elapsed = 0;
  public nightFactor = 1.0;

  // Custom GLSL Atmospheric Sky Dome
  private skyDome: THREE.Mesh;
  private skyUniforms: {
    uZenithColor: { value: THREE.Color };
    uHorizonColor: { value: THREE.Color };
    uSunDir: { value: THREE.Vector3 };
    uSunColor: { value: THREE.Color };
    uNightFactor: { value: number };
    uCloudDensity: { value: number };
    uTime: { value: number };
  };

  // Lightweight GPU rain line segments anchored near camera
  private rainLines: THREE.LineSegments;
  private rainPositions: Float32Array;
  private readonly RAIN_COUNT = 780;
  private readonly RAIN_BOX = 54;
  private readonly RAIN_HEIGHT = 28;

  constructor(
    scene: THREE.Scene,
    sunLight: THREE.DirectionalLight,
    hemiLight: THREE.HemisphereLight,
  ) {
    this.scene = scene;
    this.sunLight = sunLight;
    this.hemiLight = hemiLight;

    this.skyUniforms = {
      uZenithColor: { value: new THREE.Color(0x03060f) },
      uHorizonColor: { value: new THREE.Color(0x0d182b) },
      uSunDir: { value: new THREE.Vector3(-0.5, 0.7, -0.5).normalize() },
      uSunColor: { value: new THREE.Color(0x6d93cc) },
      uNightFactor: { value: 1.0 },
      uCloudDensity: { value: 0.65 },
      uTime: { value: 0 },
    };

    const skyMat = new THREE.ShaderMaterial({
      vertexShader: SKY_VERTEX_SHADER,
      fragmentShader: SKY_FRAGMENT_SHADER,
      uniforms: this.skyUniforms,
      side: THREE.BackSide,
      depthWrite: false,
      fog: false,
    });
    this.skyDome = new THREE.Mesh(new THREE.SphereGeometry(720, 32, 20), skyMat);
    this.skyDome.frustumCulled = false;
    this.scene.add(this.skyDome);

    this.rainPositions = new Float32Array(this.RAIN_COUNT * 2 * 3);
    for (let i = 0; i < this.RAIN_COUNT; i++) {
      const rx = (Math.random() - 0.5) * this.RAIN_BOX;
      const ry = Math.random() * this.RAIN_HEIGHT;
      const rz = (Math.random() - 0.5) * this.RAIN_BOX;
      const idx = i * 6;
      this.rainPositions[idx] = rx;
      this.rainPositions[idx + 1] = ry;
      this.rainPositions[idx + 2] = rz;
      this.rainPositions[idx + 3] = rx;
      this.rainPositions[idx + 4] = ry - 1.65;
      this.rainPositions[idx + 5] = rz;
    }
    const rainGeo = new THREE.BufferGeometry();
    rainGeo.setAttribute('position', new THREE.BufferAttribute(this.rainPositions, 3));
    const rainMat = new THREE.LineBasicMaterial({
      color: 0xdbeafe,
      transparent: true,
      opacity: 0.45,
      depthWrite: false,
    });
    this.rainLines = new THREE.LineSegments(rainGeo, rainMat);
    this.rainLines.frustumCulled = false;
    this.rainLines.visible = false;
    this.scene.add(this.rainLines);

    this.applyImmediate(this.currentPreset, this.currentWeather);
  }

  public setState(preset: TimeOfDayPreset, weather: WeatherPreset, autoCycle: boolean): void {
    this.currentPreset = preset;
    this.currentWeather = weather;
    this.autoCycle = autoCycle;
    this.rainLines.visible = weather === WeatherPreset.Rain;
    if (!autoCycle) this.timeHours = PRESETS[preset].hour;
  }

  public getTimeLabel(): string {
    const h = Math.floor(this.timeHours) % 24;
    const m = Math.floor((this.timeHours % 1) * 60);
    return `${String(h).padStart(2, '0')}:${String(m).padStart(2, '0')}`;
  }

  public applyImmediate(preset: TimeOfDayPreset, weather: WeatherPreset): void {
    const p = PRESETS[preset];
    this.timeHours = p.hour;
    this.nightFactor = p.nightFactor;
    this.skyColor.setHex(p.sky);
    this.zenithColor.setHex(p.zenith);
    if (weather !== WeatherPreset.Clear) {
      this.skyColor.lerp(new THREE.Color(0x2a3444), preset === TimeOfDayPreset.Night ? 0.16 : 0.42);
      this.zenithColor.lerp(new THREE.Color(0x1f2837), preset === TimeOfDayPreset.Night ? 0.2 : 0.45);
    }
    this.scene.background = this.skyColor;
    if (this.scene.fog instanceof THREE.FogExp2) {
      this.scene.fog.color.copy(this.skyColor);
      this.scene.fog.density = p.fogDensity * (weather === WeatherPreset.Rain ? 1.38 : weather === WeatherPreset.Cloudy ? 1.18 : 1);
    }
    this.sunColor.setHex(p.sunColor);
    this.sunLight.color.copy(this.sunColor);
    this.sunLight.intensity = p.sunIntensity * (weather === WeatherPreset.Clear ? 1 : 0.72);
    this.sunLight.position.set(p.sunPos[0], p.sunPos[1], p.sunPos[2]);

    this.skyUniforms.uHorizonColor.value.copy(this.skyColor);
    this.skyUniforms.uZenithColor.value.copy(this.zenithColor);
    this.skyUniforms.uSunColor.value.copy(this.sunColor);
    this.skyUniforms.uSunDir.value.set(p.sunPos[0], p.sunPos[1], p.sunPos[2]).normalize();
    this.skyUniforms.uNightFactor.value = p.nightFactor;
    this.skyUniforms.uCloudDensity.value = weather === WeatherPreset.Rain ? 0.85 : weather === WeatherPreset.Cloudy ? 0.58 : 0.18;

    this.hemiSky.setHex(p.hemiSky);
    this.hemiGround.setHex(p.hemiGround);
    this.hemiLight.color.copy(this.hemiSky);
    this.hemiLight.groundColor.copy(this.hemiGround);
    this.hemiLight.intensity = p.hemiIntensity;
    this.rainLines.visible = weather === WeatherPreset.Rain;
  }

  public update(
    dt: number,
    playerPos: THREE.Vector3,
    facadeMaterials: THREE.MeshStandardMaterial[],
    streetLampBulbMat: THREE.MeshBasicMaterial,
    streetLampPoolMat: THREE.MeshBasicMaterial,
    neonGlowPoolsMat: THREE.MeshBasicMaterial[],
    roadMat: THREE.MeshStandardMaterial,
  ): void {
    this.elapsed += dt;
    if (this.autoCycle) {
      this.timeHours = (this.timeHours + dt * 0.22) % 24;
      if (this.timeHours >= 6 && this.timeHours < 11) this.currentPreset = TimeOfDayPreset.Morning;
      else if (this.timeHours >= 11 && this.timeHours < 17) this.currentPreset = TimeOfDayPreset.Afternoon;
      else if (this.timeHours >= 17 && this.timeHours < 20.5) this.currentPreset = TimeOfDayPreset.Evening;
      else this.currentPreset = TimeOfDayPreset.Night;
    }

    const p = PRESETS[this.currentPreset];
    const k = 1 - Math.exp(-dt * 2.4);

    this.targetSky.setHex(p.sky);
    this.targetZenith.setHex(p.zenith);
    if (this.currentWeather === WeatherPreset.Cloudy) {
      this.targetSky.lerp(new THREE.Color(0x3a4352), this.currentPreset === TimeOfDayPreset.Night ? 0.18 : 0.42);
      this.targetZenith.lerp(new THREE.Color(0x283142), this.currentPreset === TimeOfDayPreset.Night ? 0.2 : 0.48);
    } else if (this.currentWeather === WeatherPreset.Rain) {
      this.targetSky.lerp(new THREE.Color(0x1f2a3b), this.currentPreset === TimeOfDayPreset.Night ? 0.2 : 0.52);
      this.targetZenith.lerp(new THREE.Color(0x121b28), this.currentPreset === TimeOfDayPreset.Night ? 0.22 : 0.55);
    }

    this.skyColor.lerp(this.targetSky, k);
    this.zenithColor.lerp(this.targetZenith, k);
    this.scene.background = this.skyColor;
    if (this.scene.fog instanceof THREE.FogExp2) {
      this.scene.fog.color.copy(this.skyColor);
      const targetDensity =
        p.fogDensity *
        (this.currentWeather === WeatherPreset.Rain ? 1.42 : this.currentWeather === WeatherPreset.Cloudy ? 1.18 : 1);
      this.scene.fog.density = THREE.MathUtils.lerp(this.scene.fog.density, targetDensity, k);
    }

    const weatherSunMul =
      this.currentWeather === WeatherPreset.Rain ? 0.65 : this.currentWeather === WeatherPreset.Cloudy ? 0.78 : 1;
    this.sunColor.setHex(p.sunColor);
    this.sunLight.color.lerp(this.sunColor, k);
    this.sunLight.intensity = THREE.MathUtils.lerp(this.sunLight.intensity, p.sunIntensity * weatherSunMul, k);

    this.sunLight.position.set(
      playerPos.x + p.sunPos[0] * 0.55,
      p.sunPos[1],
      playerPos.z + p.sunPos[2] * 0.55,
    );
    this.sunLight.target.position.set(playerPos.x, 0, playerPos.z);
    this.sunLight.target.updateMatrixWorld();

    // Sync GLSL Atmospheric Sky Dome uniforms & anchor around player
    this.skyDome.position.set(playerPos.x, 0, playerPos.z);
    this.skyUniforms.uHorizonColor.value.copy(this.skyColor);
    this.skyUniforms.uZenithColor.value.copy(this.zenithColor);
    this.skyUniforms.uSunColor.value.copy(this.sunColor);
    this.skyUniforms.uSunDir.value.set(p.sunPos[0], p.sunPos[1], p.sunPos[2]).normalize();
    this.skyUniforms.uNightFactor.value = this.nightFactor;
    const targetClouds = this.currentWeather === WeatherPreset.Rain ? 0.85 : this.currentWeather === WeatherPreset.Cloudy ? 0.58 : 0.18;
    this.skyUniforms.uCloudDensity.value = THREE.MathUtils.lerp(this.skyUniforms.uCloudDensity.value, targetClouds, k);
    this.skyUniforms.uTime.value = this.elapsed;

    this.hemiSky.setHex(p.hemiSky);
    this.hemiGround.setHex(p.hemiGround);
    this.hemiLight.color.lerp(this.hemiSky, k);
    this.hemiLight.groundColor.lerp(this.hemiGround, k);
    this.hemiLight.intensity = THREE.MathUtils.lerp(this.hemiLight.intensity, p.hemiIntensity, k);

    this.nightFactor = THREE.MathUtils.lerp(this.nightFactor, p.nightFactor, k);

    for (const fm of facadeMaterials) {
      fm.emissiveIntensity = THREE.MathUtils.lerp(fm.emissiveIntensity, p.windowGlow, k);
    }
    streetLampBulbMat.color.setHex(p.nightFactor > 0.3 ? 0xeaf4ff : 0x9aa0a8);
    streetLampPoolMat.opacity = THREE.MathUtils.lerp(streetLampPoolMat.opacity, p.lampOpacity, k);
    for (const nm of neonGlowPoolsMat) {
      nm.opacity = THREE.MathUtils.lerp(
        nm.opacity,
        p.neonPoolOpacity * (this.currentWeather === WeatherPreset.Rain ? 1.35 : 1),
        k,
      );
    }

    const targetRough = this.currentWeather === WeatherPreset.Rain ? 0.48 : 0.9;
    const targetMetal = this.currentWeather === WeatherPreset.Rain ? 0.46 : 0.14;
    roadMat.roughness = THREE.MathUtils.lerp(roadMat.roughness, targetRough, k);
    roadMat.metalness = THREE.MathUtils.lerp(roadMat.metalness, targetMetal, k);

    if (this.currentWeather === WeatherPreset.Rain) {
      this.rainLines.visible = true;
      this.rainLines.position.set(playerPos.x, 0, playerPos.z);
      const posAttr = this.rainLines.geometry.attributes.position as THREE.BufferAttribute;
      const arr = this.rainPositions;
      const fallSpeed = 36 * dt;
      for (let i = 0; i < this.RAIN_COUNT; i++) {
        const idx = i * 6;
        let y = arr[idx + 1] - fallSpeed;
        if (y < 0) y = this.RAIN_HEIGHT;
        arr[idx + 1] = y;
        arr[idx + 4] = y - 1.65;
      }
      posAttr.needsUpdate = true;
    } else {
      this.rainLines.visible = false;
    }
  }

  public dispose(): void {
    this.rainLines.geometry.dispose();
    (this.rainLines.material as THREE.Material).dispose();
    this.skyDome.geometry.dispose();
    (this.skyDome.material as THREE.Material).dispose();
  }
}
