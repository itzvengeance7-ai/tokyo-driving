import * as THREE from 'three';

export interface FacadeTextures {
  map: THREE.CanvasTexture;
  emissiveMap: THREE.CanvasTexture;
  roughnessMap: THREE.CanvasTexture;
  normalMap: THREE.CanvasTexture;
}

export interface TextureBundle {
  asphalt: THREE.CanvasTexture;
  asphaltRoughness: THREE.CanvasTexture;
  asphaltNormal: THREE.CanvasTexture;
  sidewalk: THREE.CanvasTexture;
  sidewalkNormal: THREE.CanvasTexture;
  tunnelWall: THREE.CanvasTexture;
  tunnelWallNormal: THREE.CanvasTexture;
  carbonWeave: THREE.CanvasTexture;
  tireTread: THREE.CanvasTexture;
  tireTreadNormal: THREE.CanvasTexture;
  grass: THREE.CanvasTexture;
  contactShadow: THREE.CanvasTexture;
  glowPool: THREE.CanvasTexture;
  neonSigns: THREE.CanvasTexture[];
  billboards: THREE.CanvasTexture[];
  vendingFront: THREE.CanvasTexture;
  facades: {
    glassTower: FacadeTextures;
    neonTower: FacadeTextures;
    izakaya: FacadeTextures;
    mansion: FacadeTextures;
  };
  dispose: () => void;
}

function makeCanvas(w: number, h: number): [HTMLCanvasElement, CanvasRenderingContext2D] {
  const c = document.createElement('canvas');
  c.width = w;
  c.height = h;
  return [c, c.getContext('2d')!];
}

// Compute crisp tangent-space normal map from any grayscale height canvas!
function buildNormalMapFromHeight(heightCanvas: HTMLCanvasElement, strength = 2.4, maxAniso = 8, rx = 1, ry = 1): THREE.CanvasTexture {
  const w = heightCanvas.width;
  const h = heightCanvas.height;
  const src = heightCanvas.getContext('2d')!.getImageData(0, 0, w, h).data;
  const [nc, nctx] = makeCanvas(w, h);
  const dst = nctx.createImageData(w, h);

  const sample = (x: number, y: number) => {
    const cx = (x + w) % w;
    const cy = (y + h) % h;
    return src[(cy * w + cx) * 4] / 255;
  };

  for (let y = 0; y < h; y++) {
    for (let x = 0; x < w; x++) {
      const dx = (sample(x - 1, y) - sample(x + 1, y)) * strength;
      const dy = (sample(x, y - 1) - sample(x, y + 1)) * strength;
      const len = Math.sqrt(dx * dx + dy * dy + 1);
      const i = (y * w + x) * 4;
      dst.data[i] = Math.round(((dx / len) * 0.5 + 0.5) * 255);
      dst.data[i + 1] = Math.round(((dy / len) * 0.5 + 0.5) * 255);
      dst.data[i + 2] = Math.round(((1 / len) * 0.5 + 0.5) * 255);
      dst.data[i + 3] = 255;
    }
  }
  nctx.putImageData(dst, 0, 0);
  const tex = new THREE.CanvasTexture(nc);
  tex.colorSpace = THREE.NoColorSpace;
  tex.wrapS = THREE.RepeatWrapping;
  tex.wrapT = THREE.RepeatWrapping;
  tex.repeat.set(rx, ry);
  tex.anisotropy = Math.min(8, maxAniso);
  tex.needsUpdate = true;
  return tex;
}

function finalizeTexture(
  canvas: HTMLCanvasElement,
  maxAniso: number,
  isColor: boolean,
  repeatX = 1,
  repeatY = 1,
): THREE.CanvasTexture {
  const tex = new THREE.CanvasTexture(canvas);
  tex.colorSpace = isColor ? THREE.SRGBColorSpace : THREE.NoColorSpace;
  tex.wrapS = THREE.RepeatWrapping;
  tex.wrapT = THREE.RepeatWrapping;
  tex.repeat.set(repeatX, repeatY);
  tex.anisotropy = Math.min(8, maxAniso);
  tex.needsUpdate = true;
  return tex;
}

function buildFacadePair(
  maxAniso: number,
  style: 'glassTower' | 'neonTower' | 'izakaya' | 'mansion',
): FacadeTextures {
  const [c, ctx] = makeCanvas(512, 512);
  const [ec, ectx] = makeCanvas(512, 512);
  const [rc, rctx] = makeCanvas(512, 512);
  const [hc, hctx] = makeCanvas(256, 256);

  ectx.fillStyle = '#000000';
  ectx.fillRect(0, 0, 512, 512);
  rctx.fillStyle = '#d4d4d4';
  rctx.fillRect(0, 0, 512, 512);
  hctx.fillStyle = '#c8c8c8'; // raised concrete mullions
  hctx.fillRect(0, 0, 256, 256);

  if (style === 'glassTower') {
    ctx.fillStyle = '#142030';
    ctx.fillRect(0, 0, 512, 512);
    const cols = 10, rows = 12;
    const cw = 512 / cols, ch = 512 / rows;
    for (let r = 0; r < rows; r++) {
      const floorBias = Math.sin(r * 1.45) * 0.5 + 0.5;
      for (let col = 0; col < cols; col++) {
        const seed = Math.sin(r * 17.3 + col * 31.7 + 0.9) * 0.5 + 0.5;
        const lit = seed * 0.65 + floorBias * 0.35 > 0.48;
        ctx.fillStyle = lit ? '#466c94' : '#1b2c40';
        ctx.fillRect(col * cw + 3, r * ch + 4, cw - 6, ch - 8);
        rctx.fillStyle = '#181818';
        rctx.fillRect(col * cw + 3, r * ch + 4, cw - 6, ch - 8);
        hctx.fillStyle = '#404040'; // recessed glass
        hctx.fillRect((col * cw + 3) / 2, (r * ch + 4) / 2, (cw - 6) / 2, (ch - 8) / 2);
        // subtle interior curtain/desk hint
        if (lit) {
          ectx.fillStyle = seed > 0.78 ? '#ffebbc' : seed > 0.5 ? '#9cd4ff' : '#d8ebff';
          ectx.fillRect(col * cw + 5, r * ch + 6, cw - 10, ch - 12);
          ectx.fillStyle = 'rgba(0,0,0,0.22)';
          ectx.fillRect(col * cw + 5, r * ch + ch - 16, cw - 10, 6);
        }
      }
    }
  } else if (style === 'neonTower') {
    ctx.fillStyle = '#20242d';
    ctx.fillRect(0, 0, 512, 512);
    const rows = 8, rh = 512 / rows;
    const palette = ['#ef4444', '#06b6d4', '#f59e0b', '#ec4899', '#e2e8f0', '#22c55e'];
    const labels = ['ゲーム', 'カラオケ', 'ラーメン', '薬局', '電気街', 'カフェ', '酒場', 'ホテル'];
    for (let r = 0; r < rows; r++) {
      const y = r * rh;
      for (let col = 0; col < 6; col++) {
        const seed = Math.sin(r * 21.1 + col * 14.3) * 0.5 + 0.5;
        ctx.fillStyle = '#29394d';
        ctx.fillRect(col * 84 + 6, y + 8, 72, rh - 28);
        rctx.fillStyle = '#222222';
        rctx.fillRect(col * 84 + 6, y + 8, 72, rh - 28);
        hctx.fillStyle = '#484848';
        hctx.fillRect((col * 84 + 6) / 2, (y + 8) / 2, 36, (rh - 28) / 2);
        if (seed > 0.35) {
          ectx.fillStyle = seed > 0.72 ? '#ffe5ad' : '#9ee1ff';
          ectx.fillRect(col * 84 + 8, y + 10, 68, rh - 32);
        }
      }
      if (r % 2 === 0 || r === rows - 1) {
        const accent = palette[(r * 3) % palette.length];
        ctx.fillStyle = accent; ctx.fillRect(4, y + rh - 20, 504, 18);
        ectx.fillStyle = accent; ectx.fillRect(6, y + rh - 19, 500, 16);
        ctx.fillStyle = '#0a0e14'; ctx.font = 'bold 14px sans-serif'; ctx.textAlign = 'center';
        ctx.fillText(`${labels[r % labels.length]}   OPEN 24H`, 256, y + rh - 6);
        ectx.fillStyle = '#111111'; ectx.font = 'bold 14px sans-serif'; ectx.textAlign = 'center';
        ectx.fillText(`${labels[r % labels.length]}   OPEN 24H`, 256, y + rh - 6);
      }
    }
  } else if (style === 'izakaya') {
    ctx.fillStyle = '#38302b';
    ctx.fillRect(0, 0, 512, 512);
    for (let y = 0; y < 340; y += 84) {
      for (let x = 0; x < 512; x += 128) {
        const seed = Math.sin(y * 0.13 + x * 0.09) * 0.5 + 0.5;
        ctx.fillStyle = '#252f3b';
        ctx.fillRect(x + 18, y + 16, 92, 52);
        rctx.fillStyle = '#282828';
        rctx.fillRect(x + 18, y + 16, 92, 52);
        hctx.fillStyle = '#404040';
        hctx.fillRect((x + 18) / 2, (y + 16) / 2, 46, 26);
        if (seed > 0.32) {
          ectx.fillStyle = seed > 0.65 ? '#ffca7a' : '#ffdf9e';
          ectx.fillRect(x + 20, y + 18, 88, 48);
        }
      }
    }
    ctx.fillStyle = '#1e293b'; ctx.fillRect(0, 340, 512, 34);
    for (let nx = 10; nx < 502; nx += 62) {
      ctx.fillStyle = '#9f1239'; ctx.fillRect(nx, 346, 52, 26);
      ectx.fillStyle = '#fb7185'; ectx.fillRect(nx + 4, 349, 44, 18);
    }
    ctx.fillStyle = '#2b2019'; ctx.fillRect(0, 374, 512, 138);
    for (let sx = 12; sx < 500; sx += 124) {
      ctx.fillStyle = '#ffe1a8'; ctx.fillRect(sx, 392, 108, 108);
      ectx.fillStyle = '#ffd080'; ectx.fillRect(sx + 2, 394, 104, 104);
      ctx.fillStyle = '#3b2618'; ectx.fillStyle = '#110b06';
      for (let lx = 0; lx <= 108; lx += 36) {
        ctx.fillRect(sx + lx, 392, 4, 108);
        ectx.fillRect(sx + lx, 392, 4, 108);
      }
    }
  } else {
    ctx.fillStyle = '#535962';
    ctx.fillRect(0, 0, 512, 512);
    const rows = 8, rh = 512 / rows;
    for (let r = 0; r < rows; r++) {
      const y = r * rh;
      ctx.fillStyle = '#6f7582'; ctx.fillRect(0, y + rh - 20, 512, 20);
      hctx.fillStyle = '#f0f0f0'; hctx.fillRect(0, (y + rh - 20) / 2, 256, 10);
      for (let col = 0; col < 4; col++) {
        const seed = Math.sin(r * 19.3 + col * 23.7) * 0.5 + 0.5;
        ctx.fillStyle = '#1e2835'; ctx.fillRect(col * 128 + 16, y + 8, 96, rh - 28);
        rctx.fillStyle = '#242424'; rctx.fillRect(col * 128 + 16, y + 8, 96, rh - 28);
        hctx.fillStyle = '#383838'; hctx.fillRect((col * 128 + 16) / 2, (y + 8) / 2, 48, (rh - 28) / 2);
        if (seed > 0.42) {
          ectx.fillStyle = seed > 0.72 ? '#ffdd99' : '#c7e3ff';
          ectx.fillRect(col * 128 + 18, y + 10, 92, rh - 32);
        }
      }
    }
  }

  return {
    map: finalizeTexture(c, maxAniso, true, 1, 1),
    emissiveMap: finalizeTexture(ec, maxAniso, true, 1, 1),
    roughnessMap: finalizeTexture(rc, maxAniso, false, 1, 1),
    normalMap: buildNormalMapFromHeight(hc, 2.2, maxAniso, 1, 1),
  };
}

function buildNeonSignTexture(maxAniso: number, variant: number): THREE.CanvasTexture {
  const configs = [
    { bg: '#991b1b', glow: '#ff4d6d', text: 'ラーメン' },
    { bg: '#0e7490', glow: '#22d3ee', text: 'ゲーム' },
    { bg: '#854d0e', glow: '#fbbf24', text: '居酒屋' },
    { bg: '#6b21a8', glow: '#e879f9', text: 'カラオケ' },
    { bg: '#1e3a8a', glow: '#60a5fa', text: 'ホテル' },
    { bg: '#065f46', glow: '#34d399', text: 'カフェ' },
  ];
  const cfg = configs[variant % configs.length];
  const [c, ctx] = makeCanvas(128, 384);
  ctx.fillStyle = cfg.bg;
  ctx.fillRect(0, 0, 128, 384);
  ctx.strokeStyle = cfg.glow;
  ctx.lineWidth = 10;
  ctx.strokeRect(5, 5, 118, 374);
  ctx.fillStyle = '#ffffff';
  ctx.shadowColor = cfg.glow;
  ctx.shadowBlur = 16;
  ctx.font = 'bold 58px sans-serif';
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  const chars = cfg.text.split('');
  const step = 320 / Math.max(1, chars.length);
  chars.forEach((ch, idx) => ctx.fillText(ch, 64, 52 + idx * step + step * 0.25));
  const tex = new THREE.CanvasTexture(c);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.anisotropy = Math.min(8, maxAniso);
  return tex;
}

function buildBillboardTexture(maxAniso: number, idx: number): THREE.CanvasTexture {
  const [c, ctx] = makeCanvas(512, 256);
  const grad = ctx.createLinearGradient(0, 0, 512, 256);
  if (idx === 0) {
    grad.addColorStop(0, '#0c4a6e'); grad.addColorStop(0.55, '#0284c7'); grad.addColorStop(1, '#38bdf8');
  } else {
    grad.addColorStop(0, '#4c0519'); grad.addColorStop(0.55, '#be123c'); grad.addColorStop(1, '#f59e0b');
  }
  ctx.fillStyle = grad; ctx.fillRect(0, 0, 512, 256);
  ctx.fillStyle = 'rgba(0,0,0,0.12)';
  for (let y = 0; y < 256; y += 6) ctx.fillRect(0, y, 512, 1);
  ctx.fillStyle = '#ffffff'; ctx.textAlign = 'center';
  if (idx === 0) {
    ctx.font = 'bold 64px sans-serif'; ctx.fillText('渋谷 SHIBUYA', 256, 118);
    ctx.font = '600 28px sans-serif'; ctx.fillStyle = '#e0f2fe'; ctx.fillText('TOKYO MIDNIGHT DRIVE', 256, 174);
  } else {
    ctx.font = 'bold 58px sans-serif'; ctx.fillText('秋葉原 ELECTRIC', 256, 118);
    ctx.font = '600 28px sans-serif'; ctx.fillStyle = '#fef3c7'; ctx.fillText('SHUTO EXPRESSWAY · OPEN 24H', 256, 174);
  }
  const tex = new THREE.CanvasTexture(c);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.anisotropy = Math.min(8, maxAniso);
  return tex;
}

export function createTextureBundle(renderer: THREE.WebGLRenderer): TextureBundle {
  const maxAniso = renderer.capabilities.getMaxAnisotropy();

  // --- Wet Tokyo Asphalt + Roughness + TRUE Tangent-Space Normal Map ---
  const [ac, actx] = makeCanvas(512, 512);
  const [arc, arctx] = makeCanvas(512, 512);
  const [ahc, ahctx] = makeCanvas(256, 256);
  actx.fillStyle = '#1f232b'; actx.fillRect(0, 0, 512, 512);
  arctx.fillStyle = '#c8c8c8'; arctx.fillRect(0, 0, 512, 512);
  ahctx.fillStyle = '#808080'; ahctx.fillRect(0, 0, 256, 256);

  for (let i = 0; i < 11000; i++) {
    const x = Math.random() * 512, y = Math.random() * 512;
    const v = 22 + Math.floor(Math.random() * 30);
    actx.fillStyle = `rgb(${v},${v + 2},${v + 5})`;
    actx.fillRect(x, y, 2, 2);
    const hv = 90 + Math.floor(Math.random() * 80);
    ahctx.fillStyle = `rgb(${hv},${hv},${hv})`;
    ahctx.fillRect(x / 2, y / 2, 1.5, 1.5);
  }
  // Glossy rain puddles (smooth normal = flat mirror water, roughness = near 0!)
  for (let i = 0; i < 20; i++) {
    const px = Math.random() * 512, py = Math.random() * 512, r = 36 + Math.random() * 76;
    const rg = arctx.createRadialGradient(px, py, 6, px, py, r);
    rg.addColorStop(0, 'rgba(18,18,18,0.92)'); rg.addColorStop(1, 'rgba(200,200,200,0)');
    arctx.fillStyle = rg; arctx.beginPath(); arctx.arc(px, py, r, 0, Math.PI * 2); arctx.fill();

    const hg = ahctx.createRadialGradient(px / 2, py / 2, 4, px / 2, py / 2, r / 2);
    hg.addColorStop(0, 'rgba(128,128,128,0.95)'); hg.addColorStop(1, 'rgba(128,128,128,0)');
    ahctx.fillStyle = hg; ahctx.beginPath(); ahctx.arc(px / 2, py / 2, r / 2, 0, Math.PI * 2); ahctx.fill();

    const cg = actx.createRadialGradient(px, py, 6, px, py, r);
    cg.addColorStop(0, 'rgba(11,14,20,0.6)'); cg.addColorStop(1, 'rgba(31,35,43,0)');
    actx.fillStyle = cg; actx.beginPath(); actx.arc(px, py, r, 0, Math.PI * 2); actx.fill();
  }
  const asphalt = finalizeTexture(ac, maxAniso, true, 20, 20);
  const asphaltRoughness = finalizeTexture(arc, maxAniso, false, 20, 20);
  const asphaltNormal = buildNormalMapFromHeight(ahc, 1.8, maxAniso, 20, 20);

  // --- Sidewalk stone + Normal ---
  const [sc, sctx] = makeCanvas(256, 256);
  const [shcc, swHctx] = makeCanvas(256, 256);
  sctx.fillStyle = '#5b616b'; sctx.fillRect(0, 0, 256, 256);
  swHctx.fillStyle = '#c8c8c8'; swHctx.fillRect(0, 0, 256, 256);
  sctx.strokeStyle = 'rgba(20,24,30,0.45)'; sctx.lineWidth = 3;
  swHctx.strokeStyle = '#303030'; swHctx.lineWidth = 3;
  for (let i = 0; i <= 256; i += 64) {
    sctx.beginPath(); sctx.moveTo(i, 0); sctx.lineTo(i, 256); sctx.stroke();
    sctx.beginPath(); sctx.moveTo(0, i); sctx.lineTo(256, i); sctx.stroke();
    swHctx.beginPath(); swHctx.moveTo(i, 0); swHctx.lineTo(i, 256); swHctx.stroke();
    swHctx.beginPath(); swHctx.moveTo(0, i); swHctx.lineTo(256, i); swHctx.stroke();
  }
  const sidewalk = finalizeTexture(sc, maxAniso, true, 8, 8);
  const sidewalkNormal = buildNormalMapFromHeight(shcc, 2.0, maxAniso, 8, 8);

  // --- Concrete Tunnel Wall Tiles + Normal ---
  const [twc, twctx] = makeCanvas(256, 256);
  const [twh, twhctx] = makeCanvas(256, 256);
  twctx.fillStyle = '#3f4650'; twctx.fillRect(0, 0, 256, 256);
  twhctx.fillStyle = '#cccccc'; twhctx.fillRect(0, 0, 256, 256);
  for (let y = 0; y < 256; y += 32) {
    for (let x = 0; x < 256; x += 64) {
      twctx.fillStyle = (x / 64 + y / 32) % 2 === 0 ? '#474f5c' : '#3a414c';
      twctx.fillRect(x + 2, y + 2, 60, 28);
      twhctx.strokeStyle = '#282828'; twhctx.lineWidth = 2;
      twhctx.strokeRect(x, y, 64, 32);
    }
  }
  // Subtle grime streak near bottom edge
  const gGrime = twctx.createLinearGradient(0, 180, 0, 256);
  gGrime.addColorStop(0, 'rgba(0,0,0,0)'); gGrime.addColorStop(1, 'rgba(0,0,0,0.52)');
  twctx.fillStyle = gGrime; twctx.fillRect(0, 180, 256, 76);
  const tunnelWall = finalizeTexture(twc, maxAniso, true, 6, 1);
  const tunnelWallNormal = buildNormalMapFromHeight(twh, 2.6, maxAniso, 6, 1);

  // --- Carbon Fiber Twill Weave ---
  const [cf, cfctx] = makeCanvas(64, 64);
  cfctx.fillStyle = '#12151b'; cfctx.fillRect(0, 0, 64, 64);
  for (let y = 0; y < 64; y += 8) {
    for (let x = 0; x < 64; x += 8) {
      cfctx.fillStyle = (x + y) % 16 === 0 ? '#242a35' : '#161a21';
      cfctx.fillRect(x, y, 6, 6);
    }
  }
  const carbonWeave = finalizeTexture(cf, maxAniso, true, 4, 4);

  // --- Circumferential Tire Tread + Normal ---
  const [ttc, ttctx] = makeCanvas(256, 128);
  const [tth, tthctx] = makeCanvas(256, 128);
  ttctx.fillStyle = '#14161a'; ttctx.fillRect(0, 0, 256, 128);
  tthctx.fillStyle = '#dcdcdc'; tthctx.fillRect(0, 0, 256, 128);
  // Rain grooves
  for (const gy of [28, 56, 72, 100]) {
    ttctx.fillStyle = '#07080a'; ttctx.fillRect(0, gy, 256, 5);
    tthctx.fillStyle = '#202020'; tthctx.fillRect(0, gy, 256, 5);
  }
  for (let x = 0; x < 256; x += 16) {
    tthctx.strokeStyle = '#383838'; tthctx.lineWidth = 3;
    tthctx.beginPath(); tthctx.moveTo(x, 0); tthctx.lineTo(x + 8, 28); tthctx.stroke();
    tthctx.beginPath(); tthctx.moveTo(x + 8, 100); tthctx.lineTo(x, 128); tthctx.stroke();
  }
  const tireTread = finalizeTexture(ttc, maxAniso, true, 3, 1);
  const tireTreadNormal = buildNormalMapFromHeight(tth, 3.0, maxAniso, 3, 1);

  // --- Grass ---
  const [gc, gctx] = makeCanvas(256, 256);
  gctx.fillStyle = '#2d4d2a'; gctx.fillRect(0, 0, 256, 256);
  for (let i = 0; i < 2400; i++) {
    gctx.fillStyle = Math.random() > 0.5 ? '#385d33' : '#244021';
    gctx.fillRect(Math.random() * 256, Math.random() * 256, 3, 3);
  }
  const grass = finalizeTexture(gc, maxAniso, true, 12, 12);

  // --- Soft radial contact shadow & neon bounce glow ---
  const [shc, shctx] = makeCanvas(128, 128);
  const sgrad = shctx.createRadialGradient(64, 64, 14, 64, 64, 62);
  sgrad.addColorStop(0, 'rgba(0,0,0,0.82)'); sgrad.addColorStop(0.55, 'rgba(0,0,0,0.42)'); sgrad.addColorStop(1, 'rgba(0,0,0,0)');
  shctx.fillStyle = sgrad; shctx.fillRect(0, 0, 128, 128);
  const contactShadow = finalizeTexture(shc, maxAniso, true, 1, 1);
  contactShadow.wrapS = THREE.ClampToEdgeWrapping; contactShadow.wrapT = THREE.ClampToEdgeWrapping;

  const [glc, glctx] = makeCanvas(128, 128);
  const ggrad = glctx.createRadialGradient(64, 64, 2, 64, 64, 62);
  ggrad.addColorStop(0, 'rgba(255,255,255,0.9)'); ggrad.addColorStop(0.45, 'rgba(255,255,255,0.32)'); ggrad.addColorStop(1, 'rgba(255,255,255,0)');
  glctx.fillStyle = ggrad; glctx.fillRect(0, 0, 128, 128);
  const glowPool = finalizeTexture(glc, maxAniso, true, 1, 1);
  glowPool.wrapS = THREE.ClampToEdgeWrapping; glowPool.wrapT = THREE.ClampToEdgeWrapping;

  // --- Vending machine front ---
  const [vmc, vmctx] = makeCanvas(128, 256);
  vmctx.fillStyle = '#dc2626'; vmctx.fillRect(0, 0, 128, 256);
  vmctx.fillStyle = '#f8fafc'; vmctx.fillRect(10, 16, 108, 132);
  for (let r = 0; r < 3; r++) {
    for (let c = 0; c < 5; c++) {
      vmctx.fillStyle = ['#0284c7', '#16a34a', '#f59e0b', '#e11d48', '#475569'][(r * 3 + c) % 5];
      vmctx.fillRect(18 + c * 19, 26 + r * 40, 12, 26);
    }
  }
  vmctx.fillStyle = '#1e293b'; vmctx.fillRect(16, 178, 96, 56);
  const vendingFront = new THREE.CanvasTexture(vmc);
  vendingFront.colorSpace = THREE.SRGBColorSpace;

  const neonSigns = [0, 1, 2, 3, 4, 5].map((i) => buildNeonSignTexture(maxAniso, i));
  const billboards = [0, 1].map((i) => buildBillboardTexture(maxAniso, i));

  const facades = {
    glassTower: buildFacadePair(maxAniso, 'glassTower'),
    neonTower: buildFacadePair(maxAniso, 'neonTower'),
    izakaya: buildFacadePair(maxAniso, 'izakaya'),
    mansion: buildFacadePair(maxAniso, 'mansion'),
  };

  return {
    asphalt, asphaltRoughness, asphaltNormal,
    sidewalk, sidewalkNormal,
    tunnelWall, tunnelWallNormal,
    carbonWeave, tireTread, tireTreadNormal,
    grass, contactShadow, glowPool,
    neonSigns, billboards, vendingFront, facades,
    dispose: () => {
      [asphalt, asphaltRoughness, asphaltNormal, sidewalk, sidewalkNormal, tunnelWall, tunnelWallNormal, carbonWeave, tireTread, tireTreadNormal, grass, contactShadow, glowPool, vendingFront, ...neonSigns, ...billboards].forEach((t) => t.dispose());
      Object.values(facades).forEach((p) => { p.map.dispose(); p.emissiveMap.dispose(); p.roughnessMap.dispose(); p.normalMap.dispose(); });
    },
  };
}
