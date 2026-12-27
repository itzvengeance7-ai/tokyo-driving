import * as THREE from 'three';
import { EffectComposer } from 'three/addons/postprocessing/EffectComposer.js';
import { RenderPass } from 'three/addons/postprocessing/RenderPass.js';
import { GTAOPass } from 'three/addons/postprocessing/GTAOPass.js';
import { UnrealBloomPass } from 'three/addons/postprocessing/UnrealBloomPass.js';
import { OutputPass } from 'three/addons/postprocessing/OutputPass.js';
import { Water } from 'three/addons/objects/Water.js';
import { GLTFLoader } from 'three/addons/loaders/GLTFLoader.js';

export function createPostFx(r: THREE.WebGLRenderer, scene: THREE.Scene, camera: THREE.Camera) {
  const target = new THREE.WebGLRenderTarget(1, 1, { type: THREE.HalfFloatType, samples: 4 });
  const composer = new EffectComposer(r, target);
  const ao = new GTAOPass(scene, camera, 1, 1);
  ao.updateGtaoMaterial({ radius: 0.8, distanceFallOff: 1, thickness: 1, samples: 12 });
  ao.blendIntensity = 0.9;
  const bloom = new UnrealBloomPass(new THREE.Vector2(1, 1), 0.35, 0.5, 0.92);
  composer.addPass(new RenderPass(scene, camera));
  composer.addPass(ao);
  composer.addPass(bloom);
  composer.addPass(new OutputPass());
  const size = new THREE.Vector2();
  let last = '';
  return {
    render(high: boolean) {
      r.getSize(size);
      const key = `${size.x},${size.y},${r.getPixelRatio()}`;
      if (key !== last) {
        last = key;
        composer.setPixelRatio(r.getPixelRatio());
        composer.setSize(size.x, size.y);
      }
      ao.enabled = high;
      composer.render();
    },
    dispose() {
      composer.passes.forEach((p) => p.dispose());
      composer.dispose();
    },
  };
}

function waterNormals(): THREE.DataTexture {
  const n = 256;
  const data = new Uint8Array(n * n * 4);
  const waves = [[3, 1, 0.9], [-2, 5, 0.6], [7, -4, 0.35], [11, 9, 0.2], [-17, 13, 0.12]];
  for (let y = 0; y < n; y++) {
    for (let x = 0; x < n; x++) {
      let dx = 0, dy = 0;
      for (const [fx, fy, a] of waves) {
        const c = Math.cos((2 * Math.PI * (fx * x + fy * y)) / n) * a;
        dx += (c * fx) / 12;
        dy += (c * fy) / 12;
      }
      const v = new THREE.Vector3(-dx, -dy, 1).normalize();
      data.set([(v.x + 1) * 127.5, (v.y + 1) * 127.5, (v.z + 1) * 127.5, 255], (y * n + x) * 4);
    }
  }
  const t = new THREE.DataTexture(data, n, n);
  t.wrapS = t.wrapT = THREE.RepeatWrapping;
  t.generateMipmaps = true;
  t.minFilter = THREE.LinearMipmapLinearFilter;
  t.magFilter = THREE.LinearFilter;
  t.needsUpdate = true;
  return t;
}

/** Water with true planar reflections. */
export function makeWater(geometry: THREE.BufferGeometry): THREE.Mesh {
  const water = new Water(geometry, {
    textureWidth: 512,
    textureHeight: 512,
    waterNormals: waterNormals(),
    sunDirection: new THREE.Vector3(0.4, 0.8, 0.3).normalize(),
    sunColor: 0x8899aa,
    waterColor: 0x061a26,
    distortionScale: 1.8,
    fog: true,
  });
  const reflect = water.onBeforeRender;
  water.onBeforeRender = (...args) => {
    if (args[1].overrideMaterial) return; // skip during the AO pass
    water.material.uniforms.time.value = performance.now() * 0.0004;
    reflect.apply(water, args);
  };
  return water;
}

/** Dense leaf-card canopy replacing the low-poly ball. */
export function makeLeafCanopy(radius: number, leaves = 420): THREE.BufferGeometry {
  const pos: number[] = [];
  const nor: number[] = [];
  const q = new THREE.Quaternion();
  const e = new THREE.Euler();
  const c = new THREE.Vector3();
  const shape = [[0, 0.26], [-0.13, 0], [0, -0.26], [0, -0.26], [0.13, 0], [0, 0.26]];
  for (let i = 0; i < leaves; i++) {
    c.randomDirection().multiplyScalar(radius * (0.55 + Math.random() * 0.5));
    q.setFromEuler(e.set(Math.random() * 6.3, Math.random() * 6.3, Math.random() * 6.3));
    const n = c.clone().normalize();
    for (const [x, y] of shape) {
      const v = new THREE.Vector3(x, y, 0).applyQuaternion(q).add(c);
      pos.push(v.x, v.y, v.z);
      nor.push(n.x, n.y, n.z);
    }
  }
  const g = new THREE.BufferGeometry();
  g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3));
  g.setAttribute('normal', new THREE.Float32BufferAttribute(nor, 3));
  return g;
}

/** Uses public/models/<id>.glb if present; otherwise the built-in body stays. */
export function loadCarModel(root: THREE.Group, holder: THREE.Object3D, id: string, length: number) {
  new GLTFLoader().load(
    `/models/${id}.glb`,
    (gltf) => {
      const model = gltf.scene;
      const box = new THREE.Box3().setFromObject(model);
      const s = box.getSize(new THREE.Vector3());
      model.scale.setScalar(length / Math.max(s.x, s.z));
      model.rotation.y = s.x > s.z ? Math.PI / 2 : Math.PI;
      box.setFromObject(model);
      const c = box.getCenter(new THREE.Vector3());
      model.position.set(-c.x, -box.min.y, -c.z);
      root.traverse((o) => {
        if (o instanceof THREE.Mesh && o.geometry.type !== 'PlaneGeometry') o.visible = false;
      });
      model.traverse((o) => (o.castShadow = true));
      holder.add(model);
    },
    undefined,
    () => {},
  );
}
