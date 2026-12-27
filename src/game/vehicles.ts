import * as THREE from 'three';
import { PAINT_COLORS, VEHICLE_SPECS, VehicleId } from './types';

export interface CarTextureMaps {
  carbonWeave: THREE.Texture;
  tireTread: THREE.Texture;
  tireTreadNormal: THREE.Texture;
}

export interface PlayerCarRig {
  root: THREE.Group;
  bodyTilt: THREE.Group;
  paintMaterial: THREE.MeshPhysicalMaterial;
  frontWheels: THREE.Group[];
  rearWheels: THREE.Group[];
  steeringWheel: THREE.Group;
  brakeLightMat: THREE.MeshBasicMaterial;
  headlightBulbMat: THREE.MeshBasicMaterial;
  headlightSpots: THREE.SpotLight[];
  headlightCones: THREE.Mesh[];
  dashboardCanvas: HTMLCanvasElement;
  dashboardCtx: CanvasRenderingContext2D;
  dashboardTexture: THREE.CanvasTexture;
  updateDashboard: (speedKmh: number, rpmRatio: number, gear: string, headlightsOn: boolean) => void;
  setPaintColor: (colorId: string) => void;
  setHeadlights: (on: boolean) => void;
  setBraking: (on: boolean) => void;
  dispose: () => void;
}

export function getPaintColorObj(colorId: string) {
  return PAINT_COLORS.find((c) => c.id === colorId) || PAINT_COLORS[0];
}

function makePlateTexture(text: string): THREE.CanvasTexture {
  const c = document.createElement('canvas');
  c.width = 256;
  c.height = 128;
  const ctx = c.getContext('2d')!;
  ctx.fillStyle = '#f8fafc';
  ctx.fillRect(0, 0, 256, 128);
  ctx.strokeStyle = '#065f46';
  ctx.lineWidth = 8;
  ctx.strokeRect(6, 6, 244, 116);
  ctx.fillStyle = '#065f46';
  ctx.font = 'bold 28px sans-serif';
  ctx.textAlign = 'center';
  const parts = text.split(' ');
  ctx.fillText(parts.slice(0, 2).join(' '), 128, 46);
  ctx.font = 'bold 46px sans-serif';
  ctx.fillText(parts.slice(2).join(' '), 128, 102);
  const t = new THREE.CanvasTexture(c);
  t.colorSpace = THREE.SRGBColorSpace;
  return t;
}

function makeNavMapTexture(): THREE.CanvasTexture {
  const c = document.createElement('canvas');
  c.width = 256;
  c.height = 128;
  const ctx = c.getContext('2d')!;
  ctx.fillStyle = '#08121f';
  ctx.fillRect(0, 0, 256, 128);
  ctx.strokeStyle = '#1e3a5f';
  ctx.lineWidth = 3;
  for (let x = 24; x < 256; x += 36) {
    ctx.beginPath(); ctx.moveTo(x, 0); ctx.lineTo(x, 128); ctx.stroke();
  }
  for (let y = 18; y < 128; y += 28) {
    ctx.beginPath(); ctx.moveTo(0, y); ctx.lineTo(256, y); ctx.stroke();
  }
  ctx.strokeStyle = '#22d3ee';
  ctx.lineWidth = 5;
  ctx.beginPath(); ctx.moveTo(40, 102); ctx.lineTo(128, 66); ctx.lineTo(212, 32); ctx.stroke();
  ctx.fillStyle = '#f59e0b';
  ctx.beginPath(); ctx.arc(128, 66, 6, 0, Math.PI * 2); ctx.fill();
  const tex = new THREE.CanvasTexture(c);
  tex.colorSpace = THREE.SRGBColorSpace;
  return tex;
}

// High-detail LatheGeometry tire with rounded sidewalls, stepped forged alloy barrel, 8 twin spokes, slotted rotor & caliper!
function makeWheel(
  radius: number,
  width: number,
  tireMat: THREE.Material,
  rimMat: THREE.Material,
  rotorMat: THREE.Material,
  caliperColor: number,
  isFront: boolean,
): THREE.Group {
  const steerPivot = new THREE.Group();
  const spinGroup = new THREE.Group();
  spinGroup.name = 'spin';

  // Curved sidewall tire profile via LatheGeometry
  const hw = width / 2;
  const rimR = radius * 0.69;
  const treadPts = [
    new THREE.Vector2(rimR, -hw * 0.88),
    new THREE.Vector2(radius * 0.9, -hw * 1.02),
    new THREE.Vector2(radius * 0.985, -hw * 0.9),
    new THREE.Vector2(radius, -hw * 0.45),
    new THREE.Vector2(radius, hw * 0.45),
    new THREE.Vector2(radius * 0.985, hw * 0.9),
    new THREE.Vector2(radius * 0.9, hw * 1.02),
    new THREE.Vector2(rimR, hw * 0.88),
  ];
  const tireGeo = new THREE.LatheGeometry(treadPts, 28);
  tireGeo.rotateZ(Math.PI / 2);
  const tire = new THREE.Mesh(tireGeo, tireMat);
  tire.castShadow = true;
  spinGroup.add(tire);

  // Stepped deep-dish alloy rim barrel via LatheGeometry
  const lipPts = [
    new THREE.Vector2(rimR * 0.86, -hw * 0.72),
    new THREE.Vector2(rimR * 0.99, -hw * 0.72),
    new THREE.Vector2(rimR * 1.01, -hw * 0.92),
    new THREE.Vector2(rimR * 0.93, -hw * 0.92),
    new THREE.Vector2(rimR * 0.9, -hw * 0.42),
    new THREE.Vector2(rimR * 0.9, hw * 0.42),
    new THREE.Vector2(rimR * 0.93, hw * 0.92),
    new THREE.Vector2(rimR * 1.01, hw * 0.92),
    new THREE.Vector2(rimR * 0.99, hw * 0.72),
    new THREE.Vector2(rimR * 0.86, hw * 0.72),
  ];
  const lipGeo = new THREE.LatheGeometry(lipPts, 28);
  lipGeo.rotateZ(Math.PI / 2);
  spinGroup.add(new THREE.Mesh(lipGeo, rimMat));

  // Slotted metallic brake rotor disc inside wheel barrel
  const rotor = new THREE.Mesh(
    new THREE.CylinderGeometry(rimR * 0.78, rimR * 0.78, width * 0.16, 24),
    rotorMat,
  );
  rotor.rotation.z = Math.PI / 2;
  spinGroup.add(rotor);

  // 8 angled forged alloy spokes (twin-paired visual pattern)
  const spokeGeo = new THREE.BoxGeometry(width * 0.18, rimR * 0.88, radius * 0.068);
  for (let i = 0; i < 8; i++) {
    const baseAng = (i / 8) * Math.PI * 2;
    const tilt = i % 2 === 0 ? 0.12 : -0.12;
    for (const face of [-1, 1]) {
      const spoke = new THREE.Mesh(spokeGeo, rimMat);
      spoke.position.set(face * hw * 0.68, Math.cos(baseAng) * rimR * 0.46, Math.sin(baseAng) * rimR * 0.46);
      spoke.rotation.x = -(baseAng + tilt);
      spinGroup.add(spoke);
    }
  }

  // Center cap + 5 chrome lug nuts
  const capGeo = new THREE.CylinderGeometry(radius * 0.16, radius * 0.18, width * 0.98, 14);
  capGeo.rotateZ(Math.PI / 2);
  spinGroup.add(new THREE.Mesh(capGeo, rimMat));

  const lugGeo = new THREE.CylinderGeometry(radius * 0.025, radius * 0.025, width * 0.94, 6);
  lugGeo.rotateZ(Math.PI / 2);
  for (let i = 0; i < 5; i++) {
    const ang = (i / 5) * Math.PI * 2;
    const lug = new THREE.Mesh(lugGeo, rotorMat);
    lug.position.set(0, Math.cos(ang) * radius * 0.21, Math.sin(ang) * radius * 0.21);
    spinGroup.add(lug);
  }

  steerPivot.add(spinGroup);

  // Non-spinning painted performance Brake Caliper!
  const caliper = new THREE.Mesh(
    new THREE.BoxGeometry(width * 0.56, radius * 0.3, radius * 0.19),
    new THREE.MeshStandardMaterial({ color: caliperColor, roughness: 0.26, metalness: 0.52 }),
  );
  caliper.position.set(0, radius * 0.12, isFront ? radius * 0.3 : -radius * 0.3);
  steerPivot.add(caliper);

  return steerPivot;
}

// Smooth spline-curved lower body hull with rounded bumper noses, hood bulge, and muscular haunches!
function buildSculptedLowerBody(
  vehicleId: VehicleId,
  length: number,
  width: number,
  height: number,
  mat: THREE.Material,
): THREE.Mesh {
  const shape = new THREE.Shape();
  const hl = length / 2;
  const noseH =
    vehicleId === VehicleId.Hyper
      ? 0.32
      : vehicleId === VehicleId.Drift || vehicleId === VehicleId.Sports
        ? 0.37
        : vehicleId === VehicleId.SUV
          ? 0.68
          : 0.48;
  const beltH = height;

  shape.moveTo(-hl + 0.14, 0.04);
  shape.lineTo(hl - 0.14, 0.04);
  shape.quadraticCurveTo(hl + 0.03, 0.08, hl + 0.02, beltH * 0.42);
  shape.quadraticCurveTo(hl, beltH * 0.94, hl * 0.78, beltH);
  shape.bezierCurveTo(hl * 0.3, beltH * 1.04, -hl * 0.18, beltH * 1.0, -hl * 0.38, beltH * 0.94);
  shape.bezierCurveTo(-hl * 0.66, noseH * 1.38, -hl * 0.88, noseH * 1.15, -hl, noseH * 0.78);
  shape.quadraticCurveTo(-hl - 0.06, noseH * 0.35, -hl + 0.14, 0.04);
  shape.closePath();

  const extrude = new THREE.ExtrudeGeometry(shape, {
    depth: width - 0.16,
    bevelEnabled: true,
    bevelThickness: 0.085,
    bevelSize: 0.065,
    bevelSegments: 4,
    curveSegments: 16,
  });
  extrude.translate(0, 0, -(width - 0.16) / 2);
  extrude.rotateY(-Math.PI / 2);

  const mesh = new THREE.Mesh(extrude, mat);
  mesh.castShadow = true;
  mesh.receiveShadow = true;
  return mesh;
}

// Smooth curved roofline arc shell keeping the windshield/cockpit window completely unobstructed!
function buildCurvedRoofArc(
  vehicleId: VehicleId,
  cabinLen: number,
  width: number,
  upperH: number,
  mat: THREE.Material,
): THREE.Mesh {
  const shape = new THREE.Shape();
  const frontX = -cabinLen * 0.38;
  const rearX = cabinLen * 0.44;
  const archTop = upperH + 0.04;
  const crown = vehicleId === VehicleId.Hyper ? 0.09 : vehicleId === VehicleId.SUV ? 0.04 : 0.06;

  shape.moveTo(frontX, upperH - 0.04);
  shape.quadraticCurveTo(0, archTop + crown, rearX, upperH - (vehicleId === VehicleId.SUV ? 0.02 : 0.08));
  shape.lineTo(rearX - 0.08, upperH - (vehicleId === VehicleId.SUV ? 0.09 : 0.16));
  shape.quadraticCurveTo(0, archTop + crown - 0.075, frontX + 0.08, upperH - 0.1);
  shape.closePath();

  const extrude = new THREE.ExtrudeGeometry(shape, {
    depth: width * 0.78,
    bevelEnabled: true,
    bevelThickness: 0.04,
    bevelSize: 0.03,
    bevelSegments: 3,
    curveSegments: 12,
  });
  extrude.translate(0, 0, -(width * 0.78) / 2);
  extrude.rotateY(-Math.PI / 2);

  const mesh = new THREE.Mesh(extrude, mat);
  mesh.castShadow = true;
  return mesh;
}

const BODY_STYLE: Partial<Record<VehicleId, VehicleId>> = {
  [VehicleId.Taxi]: VehicleId.Sedan,
  [VehicleId.Van]: VehicleId.Compact,
  [VehicleId.Offroad]: VehicleId.SUV,
};

export function buildPlayerCar(
  vehicleId: VehicleId,
  colorId: string,
  contactShadowTex: THREE.Texture,
  carTextures?: CarTextureMaps,
): PlayerCarRig {
  const spec = VEHICLE_SPECS[vehicleId];
  const modelId = vehicleId;
  vehicleId = BODY_STYLE[modelId] ?? modelId;
  const paintDef = getPaintColorObj(colorId);

  const root = new THREE.Group();
  const bodyTilt = new THREE.Group();
  root.add(bodyTilt);

  // Studio-grade automotive metallic clearcoat paint!
  const paintMaterial = new THREE.MeshPhysicalMaterial({
    color: new THREE.Color(paintDef.hex),
    metalness: paintDef.metalness,
    roughness: paintDef.roughness,
    clearcoat: 1.0,
    clearcoatRoughness: 0.06,
    envMapIntensity: 1.6,
  });

  const carbonMat = new THREE.MeshStandardMaterial({
    color: carTextures ? 0xffffff : 0x161920,
    map: carTextures?.carbonWeave,
    roughness: 0.36,
    metalness: 0.56,
    envMapIntensity: 1.35,
  });
  const dashMat = new THREE.MeshStandardMaterial({
    color: 0x14171d,
    roughness: 0.84,
    metalness: 0.06,
  });
  const seatMat = new THREE.MeshStandardMaterial({
    color: 0x1e222a,
    roughness: 0.9,
    metalness: 0.02,
  });
  const chromeMat = new THREE.MeshStandardMaterial({
    color: 0xe6ecf4,
    roughness: 0.14,
    metalness: 0.96,
    envMapIntensity: 1.65,
  });
  const tireMat = new THREE.MeshStandardMaterial({
    color: carTextures ? 0xffffff : 0x14161a,
    map: carTextures?.tireTread,
    normalMap: carTextures?.tireTreadNormal,
    normalScale: new THREE.Vector2(1.4, 1.4),
    roughness: 0.92,
    metalness: 0.04,
  });
  const rimMat = new THREE.MeshStandardMaterial({
    color: vehicleId === VehicleId.Hyper || vehicleId === VehicleId.Drift ? 0xd4af37 : 0xd5dde8,
    roughness: 0.2,
    metalness: 0.92,
    envMapIntensity: 1.55,
  });
  const rotorMat = new THREE.MeshStandardMaterial({
    color: 0x9aa4b2,
    roughness: 0.28,
    metalness: 0.92,
  });
  const glassMat = new THREE.MeshPhysicalMaterial({
    color: 0x7aa4cc,
    roughness: 0.04,
    metalness: 0.15,
    transparent: true,
    opacity: 0.24,
    depthWrite: false,
    side: THREE.DoubleSide,
  });
  const mirrorGlassMat = new THREE.MeshStandardMaterial({
    color: 0xb0d6f8,
    roughness: 0.05,
    metalness: 0.99,
  });
  const housingMat = new THREE.MeshStandardMaterial({ color: 0x0b0d12, roughness: 0.4, metalness: 0.5 });
  const brakeLightMat = new THREE.MeshBasicMaterial({ color: 0x6b1117 });
  const headlightBulbMat = new THREE.MeshBasicMaterial({ color: 0xf8fbff });
  const drlMat = new THREE.MeshBasicMaterial({ color: 0xe0f2fe });

  // Ground contact shadow
  const shadowPlane = new THREE.Mesh(
    new THREE.PlaneGeometry(spec.width * 1.55, spec.length * 1.3),
    new THREE.MeshBasicMaterial({
      map: contactShadowTex,
      transparent: true,
      opacity: 0.76,
      depthWrite: false,
    }),
  );
  shadowPlane.rotation.x = -Math.PI / 2;
  shadowPlane.position.y = 0.04;
  root.add(shadowPlane);

  const w = spec.width;
  const l = spec.length;
  const wr = spec.wheelRadius;
  const baseBottomY = wr * 0.76;
  const lowerH =
    vehicleId === VehicleId.SUV
      ? 0.72
      : vehicleId === VehicleId.Hyper
        ? 0.42
        : vehicleId === VehicleId.Drift || vehicleId === VehicleId.Sports
          ? 0.47
          : 0.58;
  const upperH =
    vehicleId === VehicleId.SUV
      ? 0.64
      : vehicleId === VehicleId.Hyper
        ? 0.4
        : vehicleId === VehicleId.Compact
          ? 0.64
          : 0.48;

  // 1. Sculpted spline-curved lower chassis hull
  const sculptedHull = buildSculptedLowerBody(vehicleId, l, w, lowerH, paintMaterial);
  sculptedHull.position.y = baseBottomY;
  bodyTilt.add(sculptedHull);

  // Carbon-weave aero skirts, front splitter & rear diffuser
  const splitter = new THREE.Mesh(new THREE.BoxGeometry(w + 0.06, 0.075, l * 0.94), carbonMat);
  splitter.position.set(0, baseBottomY + 0.065, 0);
  bodyTilt.add(splitter);

  if (vehicleId === VehicleId.Drift || vehicleId === VehicleId.Hyper || vehicleId === VehicleId.Sports) {
    const frontLip = new THREE.Mesh(new THREE.BoxGeometry(w + 0.16, 0.055, 0.38), carbonMat);
    frontLip.position.set(0, baseBottomY + 0.065, -l / 2 - 0.1);
    bodyTilt.add(frontLip);
    const diffuser = new THREE.Mesh(new THREE.BoxGeometry(w * 0.92, 0.22, 0.28), carbonMat);
    diffuser.position.set(0, baseBottomY + 0.15, l / 2 + 0.03);
    bodyTilt.add(diffuser);
    for (const fx of [-0.48, -0.22, 0.0, 0.22, 0.48]) {
      const fin = new THREE.Mesh(new THREE.BoxGeometry(0.035, 0.21, 0.3), carbonMat);
      fin.position.set(fx, baseBottomY + 0.15, l / 2 + 0.1);
      bodyTilt.add(fin);
    }
    // Side intake scoops behind doors
    for (const side of [-1, 1]) {
      const scoop = new THREE.Mesh(new THREE.BoxGeometry(0.08, 0.26, 0.65), housingMat);
      scoop.position.set(side * (w / 2 + 0.01), baseBottomY + lowerH * 0.52, 0.58);
      bodyTilt.add(scoop);
    }
  }

  // Smooth rounded fender arches around wheel wells
  if (vehicleId === VehicleId.Drift || vehicleId === VehicleId.Hyper || vehicleId === VehicleId.Sports) {
    const archGeo = new THREE.TorusGeometry(wr * 1.14, 0.075, 8, 18, Math.PI);
    archGeo.rotateY(Math.PI / 2);
    for (const side of [-1, 1]) {
      for (const az of [-spec.wheelBase / 2, spec.wheelBase / 2]) {
        const arch = new THREE.Mesh(archGeo, paintMaterial);
        arch.position.set(side * (w / 2 - 0.02), wr, az);
        bodyTilt.add(arch);
      }
    }
  }

  // Front recessed aggressive mesh grille
  const grille = new THREE.Mesh(new THREE.BoxGeometry(w * 0.64, lowerH * 0.36, 0.1), housingMat);
  grille.position.set(0, baseBottomY + lowerH * 0.38, -l / 2 - 0.04);
  bodyTilt.add(grille);

  // Authentic Japanese License Plates
  const plateTex = makePlateTexture(spec.plateText);
  const plateMat = new THREE.MeshBasicMaterial({ map: plateTex });
  const plateGeo = new THREE.PlaneGeometry(0.36, 0.18);
  const fPlate = new THREE.Mesh(plateGeo, plateMat);
  fPlate.position.set(0, baseBottomY + 0.21, -l / 2 - 0.11);
  fPlate.rotation.y = Math.PI;
  const rPlate = new THREE.Mesh(plateGeo, plateMat);
  rPlate.position.set(0, baseBottomY + 0.35, l / 2 + 0.11);
  bodyTilt.add(fPlate, rPlate);

  // Smooth curved hollow cabin roof arc & slim pillars (crystal-clear cockpit view!)
  const cabinLen = vehicleId === VehicleId.Compact ? l * 0.64 : vehicleId === VehicleId.SUV ? l * 0.66 : l * 0.52;
  const cabinZ = vehicleId === VehicleId.Compact ? 0.3 : vehicleId === VehicleId.SUV ? 0.42 : 0.24;
  const beltY = baseBottomY + lowerH;
  const roofY = beltY + upperH;

  const curvedRoof = buildCurvedRoofArc(
    vehicleId,
    cabinLen,
    w,
    upperH,
    vehicleId === VehicleId.Hyper ? carbonMat : paintMaterial,
  );
  curvedRoof.position.set(0, beltY, cabinZ + 0.05);
  bodyTilt.add(curvedRoof);

  for (const side of [-1, 1]) {
    const aP = new THREE.Mesh(new THREE.CylinderGeometry(0.036, 0.042, upperH + 0.2, 8), carbonMat);
    aP.position.set(side * (w * 0.405), beltY + upperH * 0.46, cabinZ - cabinLen * 0.42);
    aP.rotation.x = vehicleId === VehicleId.Hyper ? 0.72 : 0.52;
    bodyTilt.add(aP);

    const cP = new THREE.Mesh(new THREE.BoxGeometry(0.095, upperH + 0.14, 0.22), paintMaterial);
    cP.position.set(side * (w * 0.405), beltY + upperH * 0.46, cabinZ + cabinLen * 0.42);
    cP.rotation.x = vehicleId === VehicleId.SUV || vehicleId === VehicleId.Compact ? 0.14 : -0.48;
    bodyTilt.add(cP);

    const bP = new THREE.Mesh(new THREE.BoxGeometry(0.055, upperH - 0.02, 0.1), carbonMat);
    bP.position.set(side * (w * 0.415), beltY + upperH * 0.46, cabinZ + 0.06);
    bodyTilt.add(bP);
  }

  // Windshield & rear glass
  const ws = new THREE.Mesh(new THREE.PlaneGeometry(w * 0.8, upperH + 0.2), glassMat);
  ws.position.set(0, beltY + upperH * 0.47, cabinZ - cabinLen * 0.42);
  ws.rotation.x = -Math.PI + (vehicleId === VehicleId.Hyper ? 0.72 : 0.52);
  bodyTilt.add(ws);

  const rw = new THREE.Mesh(new THREE.PlaneGeometry(w * 0.78, upperH + 0.08), glassMat);
  rw.position.set(0, beltY + upperH * 0.47, cabinZ + cabinLen * 0.42);
  rw.rotation.x = vehicleId === VehicleId.SUV || vehicleId === VehicleId.Compact ? 0.14 : -0.48;
  bodyTilt.add(rw);

  // Rear Carbon GT Wings / Roof Rails
  if (vehicleId === VehicleId.Drift || vehicleId === VehicleId.Sports || vehicleId === VehicleId.Hyper) {
    const wingY = vehicleId === VehicleId.Drift ? beltY + 0.39 : beltY + 0.27;
    const wingBlade = new THREE.Mesh(new THREE.BoxGeometry(w * 1.04, 0.05, 0.38), carbonMat);
    wingBlade.position.set(0, wingY, l / 2 - 0.16);
    wingBlade.rotation.x = 0.15;
    bodyTilt.add(wingBlade);
    for (const sx of [-0.54, 0.54]) {
      const endPlate = new THREE.Mesh(new THREE.BoxGeometry(0.038, 0.26, 0.46), paintMaterial);
      endPlate.position.set(sx > 0 ? w * 0.52 : -w * 0.52, wingY, l / 2 - 0.16);
      bodyTilt.add(endPlate);
      const strut = new THREE.Mesh(new THREE.BoxGeometry(0.045, wingY - beltY, 0.2), carbonMat);
      strut.position.set(sx, (wingY + beltY) / 2, l / 2 - 0.2);
      bodyTilt.add(strut);
    }
  } else if (vehicleId === VehicleId.SUV) {
    for (const sx of [-w * 0.34, w * 0.34]) {
      const rail = new THREE.Mesh(new THREE.BoxGeometry(0.065, 0.085, cabinLen * 0.8), chromeMat);
      rail.position.set(sx, roofY + 0.07, cabinZ + 0.06);
      bodyTilt.add(rail);
    }
  }

  // Twin or Quad Titanium Exhausts with dark inner bore
  const exhaustOffsets = vehicleId === VehicleId.Hyper ? [-0.42, -0.22, 0.22, 0.42] : [-w * 0.3, w * 0.3];
  for (const ex of exhaustOffsets) {
    const pipe = new THREE.Mesh(new THREE.CylinderGeometry(0.062, 0.062, 0.26, 14), chromeMat);
    pipe.rotation.x = Math.PI / 2;
    pipe.position.set(ex, baseBottomY + 0.14, l / 2 + 0.06);
    const bore = new THREE.Mesh(new THREE.CylinderGeometry(0.046, 0.046, 0.27, 12), housingMat);
    bore.rotation.x = Math.PI / 2;
    bore.position.set(ex, baseBottomY + 0.14, l / 2 + 0.065);
    bodyTilt.add(pipe, bore);
  }

  // Aerodynamic rounded side mirrors
  for (const side of [-1, 1]) {
    const stalk = new THREE.Mesh(new THREE.BoxGeometry(0.18, 0.05, 0.085), carbonMat);
    stalk.position.set(side * (w * 0.5 + 0.05), beltY + 0.08, cabinZ - cabinLen * 0.38);
    bodyTilt.add(stalk);
    const housing = new THREE.Mesh(new THREE.SphereGeometry(0.11, 12, 10), paintMaterial);
    housing.scale.set(1.2, 0.65, 0.85);
    housing.position.set(side * (w * 0.5 + 0.17), beltY + 0.1, cabinZ - cabinLen * 0.36);
    bodyTilt.add(housing);
    const mGlass = new THREE.Mesh(new THREE.PlaneGeometry(0.18, 0.09), mirrorGlassMat);
    mGlass.position.set(side * (w * 0.5 + 0.17), beltY + 0.1, cabinZ - cabinLen * 0.36 + 0.092);
    bodyTilt.add(mGlass);
  }

  // --- Detailed RIGHT-HAND DRIVE (RHD) Tokyo Cockpit ---
  const dashZ = cabinZ - cabinLen * 0.4;
  const dashY = beltY - 0.03;
  const dash = new THREE.Mesh(new THREE.BoxGeometry(w * 0.84, 0.25, 0.46), dashMat);
  dash.position.set(0, dashY + 0.04, dashZ + 0.16);
  bodyTilt.add(dash);

  const consoleBox = new THREE.Mesh(new THREE.BoxGeometry(0.28, 0.24, 0.98), carbonMat);
  consoleBox.position.set(0, baseBottomY + 0.32, cabinZ - 0.1);
  bodyTilt.add(consoleBox);

  const shiftStick = new THREE.Mesh(new THREE.CylinderGeometry(0.017, 0.022, 0.18, 10), chromeMat);
  shiftStick.position.set(0, baseBottomY + 0.52, cabinZ - 0.18);
  const shiftKnob = new THREE.Mesh(
    new THREE.SphereGeometry(0.036, 12, 12),
    new THREE.MeshStandardMaterial({ color: spec.caliperColor, roughness: 0.26, metalness: 0.4 }),
  );
  shiftKnob.position.set(0, baseBottomY + 0.61, cabinZ - 0.18);
  bodyTilt.add(shiftStick, shiftKnob);

  // Live CanvasTexture Instrument Cluster
  const dashboardCanvas = document.createElement('canvas');
  dashboardCanvas.width = 512;
  dashboardCanvas.height = 192;
  const dashboardCtx = dashboardCanvas.getContext('2d')!;
  const dashboardTexture = new THREE.CanvasTexture(dashboardCanvas);
  dashboardTexture.colorSpace = THREE.SRGBColorSpace;

  const driverX = spec.cockpitOffset.x; // Positive X = authentic Right-Hand Drive!
  const gaugeScreen = new THREE.Mesh(
    new THREE.PlaneGeometry(0.36, 0.135),
    new THREE.MeshBasicMaterial({ map: dashboardTexture }),
  );
  gaugeScreen.position.set(driverX, dashY + 0.2, dashZ + 0.36);
  gaugeScreen.rotation.x = -0.15;
  bodyTilt.add(gaugeScreen);

  // Navigation screen with crisp Tokyo street grid!
  const navTex = makeNavMapTexture();
  const infoScreen = new THREE.Mesh(
    new THREE.PlaneGeometry(0.26, 0.135),
    new THREE.MeshBasicMaterial({ map: navTex }),
  );
  infoScreen.position.set(-0.04, dashY + 0.17, dashZ + 0.378);
  infoScreen.rotation.x = -0.14;
  bodyTilt.add(infoScreen);

  // Flat-bottom sport steering wheel
  const steeringWheel = new THREE.Group();
  steeringWheel.position.set(driverX, dashY + 0.12, dashZ + 0.5);
  steeringWheel.rotation.x = -0.32;
  const swRim = new THREE.Mesh(new THREE.TorusGeometry(0.152, 0.022, 10, 28), dashMat);
  const swHub = new THREE.Mesh(new THREE.CylinderGeometry(0.052, 0.052, 0.04, 14), carbonMat);
  swHub.rotation.x = Math.PI / 2;
  const swTopMark = new THREE.Mesh(
    new THREE.BoxGeometry(0.025, 0.048, 0.048),
    new THREE.MeshBasicMaterial({ color: 0xef4444 }),
  );
  swTopMark.position.set(0, 0.152, 0);
  steeringWheel.add(swRim, swHub, swTopMark);
  for (const ang of [0, Math.PI, -Math.PI / 2]) {
    const sp = new THREE.Mesh(new THREE.BoxGeometry(0.14, 0.026, 0.022), chromeMat);
    sp.position.set(Math.cos(ang) * 0.075, Math.sin(ang) * 0.075, 0);
    sp.rotation.z = ang;
    steeringWheel.add(sp);
  }
  bodyTilt.add(steeringWheel);

  // Interior Rear-View Mirror
  const rvMount = new THREE.Mesh(new THREE.BoxGeometry(0.03, 0.1, 0.03), carbonMat);
  rvMount.position.set(0, roofY - 0.07, cabinZ - cabinLen * 0.34);
  const rvHousing = new THREE.Mesh(new THREE.BoxGeometry(0.26, 0.075, 0.04), carbonMat);
  rvHousing.position.set(0, roofY - 0.12, cabinZ - cabinLen * 0.32);
  const rvMirror = new THREE.Mesh(new THREE.PlaneGeometry(0.23, 0.056), mirrorGlassMat);
  rvMirror.position.set(0, roofY - 0.12, cabinZ - cabinLen * 0.32 + 0.023);
  bodyTilt.add(rvMount, rvHousing, rvMirror);

  // Bolstered sport bucket seats
  for (const sx of [driverX, -driverX]) {
    const base = new THREE.Mesh(new THREE.BoxGeometry(0.46, 0.14, 0.48), seatMat);
    base.position.set(sx, baseBottomY + 0.24, cabinZ + 0.04);
    const back = new THREE.Mesh(new THREE.BoxGeometry(0.42, 0.56, 0.12), seatMat);
    back.position.set(sx, baseBottomY + 0.56, cabinZ + 0.26);
    back.rotation.x = -0.18;
    const hr = new THREE.Mesh(new THREE.CapsuleGeometry(0.09, 0.1, 6, 10), seatMat);
    hr.rotation.z = Math.PI / 2;
    hr.position.set(sx, baseBottomY + 0.9, cabinZ + 0.32);
    bodyTilt.add(base, back, hr);
  }

  // --- Smoked Twin-Projector LED Headlights & Sculpted Full-Width OLED Taillights ---
  const headlightSpots: THREE.SpotLight[] = [];
  const headlightCones: THREE.Mesh[] = [];
  const coneMat = new THREE.MeshBasicMaterial({
    color: 0xeaf4ff,
    transparent: true,
    opacity: 0.14,
    depthWrite: false,
    blending: THREE.AdditiveBlending,
    side: THREE.DoubleSide,
  });

  for (const side of [-1, 1]) {
    // Smoked internal housing
    const hlBox = new THREE.Mesh(new THREE.BoxGeometry(0.44, 0.13, 0.1), housingMat);
    hlBox.position.set(side * (w * 0.34), baseBottomY + lowerH * 0.54, -l / 2 - 0.03);
    bodyTilt.add(hlBox);
    // Twin glowing projector lenses
    for (const px of [-0.1, 0.1]) {
      const lens = new THREE.Mesh(new THREE.SphereGeometry(0.045, 10, 10), headlightBulbMat);
      lens.position.set(side * (w * 0.34) + px, baseBottomY + lowerH * 0.55, -l / 2 - 0.075);
      bodyTilt.add(lens);
    }
    // Signature DRL brow
    const drl = new THREE.Mesh(new THREE.BoxGeometry(0.42, 0.02, 0.03), drlMat);
    drl.position.set(side * (w * 0.34), baseBottomY + lowerH * 0.61, -l / 2 - 0.08);
    bodyTilt.add(drl);

    const cone = new THREE.Mesh(new THREE.ConeGeometry(2.9, 18, 12, 1, true), coneMat);
    cone.rotation.x = Math.PI / 2 - 0.08;
    cone.position.set(side * (w * 0.34), baseBottomY + 0.28, -l / 2 - 9.0);
    cone.visible = false;
    bodyTilt.add(cone);
    headlightCones.push(cone);
  }

  // Full-width OLED taillight bar on Hypercar / Drift / Sports
  if (vehicleId === VehicleId.Hyper || vehicleId === VehicleId.Drift || vehicleId === VehicleId.Sports) {
    const tailHousing = new THREE.Mesh(new THREE.BoxGeometry(w * 0.9, 0.11, 0.08), housingMat);
    tailHousing.position.set(0, baseBottomY + lowerH * 0.68, l / 2 + 0.055);
    const bar = new THREE.Mesh(new THREE.BoxGeometry(w * 0.86, 0.055, 0.085), brakeLightMat);
    bar.position.set(0, baseBottomY + lowerH * 0.68, l / 2 + 0.068);
    bodyTilt.add(tailHousing, bar);
  } else {
    for (const side of [-1, 1]) {
      const bl = new THREE.Mesh(new THREE.BoxGeometry(0.44, 0.13, 0.08), brakeLightMat);
      bl.position.set(side * (w * 0.34), baseBottomY + lowerH * 0.64, l / 2 + 0.065);
      bodyTilt.add(bl);
    }
  }

  const mainSpot = new THREE.SpotLight(0xeef6ff, 0, 62, Math.PI / 4, 0.56, 1.2);
  mainSpot.position.set(0, baseBottomY + 0.65, -l / 2);
  mainSpot.target.position.set(0, 0, -l / 2 - 22);
  bodyTilt.add(mainSpot, mainSpot.target);
  headlightSpots.push(mainSpot);

  // --- Forged Multi-Spoke Wheels with Lathe Sidewalls & Slotted Rotors ---
  const frontWheels: THREE.Group[] = [];
  const rearWheels: THREE.Group[] = [];
  const axleZ = spec.wheelBase / 2;
  const wheelX = spec.trackWidth / 2;
  const wheelWidth =
    vehicleId === VehicleId.Hyper || vehicleId === VehicleId.Drift ? 0.3 : vehicleId === VehicleId.SUV ? 0.29 : 0.25;

  for (const side of [-1, 1]) {
    const fw = makeWheel(wr, wheelWidth, tireMat, rimMat, rotorMat, spec.caliperColor, true);
    fw.position.set(side * wheelX, wr, -axleZ);
    root.add(fw);
    frontWheels.push(fw);

    const rw = makeWheel(wr, wheelWidth, tireMat, rimMat, rotorMat, spec.caliperColor, false);
    rw.position.set(side * wheelX, wr, axleZ);
    root.add(rw);
    rearWheels.push(rw);
  }

  const updateDashboard = (speedKmh: number, rpmRatio: number, gear: string, headlightsOn: boolean) => {
    const ctx = dashboardCtx;
    ctx.fillStyle = '#090d14';
    ctx.fillRect(0, 0, 512, 192);
    ctx.strokeStyle = 'rgba(255,255,255,0.14)';
    ctx.lineWidth = 4;
    ctx.strokeRect(6, 6, 500, 180);

    const barW = 420;
    const bx = 46;
    ctx.fillStyle = '#1b2330';
    ctx.fillRect(bx, 22, barW, 14);
    ctx.fillStyle = rpmRatio > 0.84 ? '#ef4444' : rpmRatio > 0.62 ? '#f59e0b' : '#22d3ee';
    ctx.fillRect(bx, 22, Math.max(0, Math.min(1, rpmRatio)) * barW, 14);

    ctx.fillStyle = '#f8fafc';
    ctx.font = 'bold 84px monospace';
    ctx.textAlign = 'center';
    ctx.fillText(String(Math.round(Math.abs(speedKmh))).padStart(3, '0'), 228, 134);
    ctx.fillStyle = '#94a3b8';
    ctx.font = '600 22px sans-serif';
    ctx.fillText('KM/H', 228, 166);

    ctx.fillStyle = '#f59e0b';
    ctx.font = 'bold 72px monospace';
    ctx.fillText(gear, 405, 130);
    ctx.fillStyle = '#94a3b8';
    ctx.font = '600 18px sans-serif';
    ctx.fillText('GEAR', 405, 162);

    ctx.fillStyle = headlightsOn ? '#fbbf24' : '#334155';
    ctx.font = 'bold 18px sans-serif';
    ctx.textAlign = 'left';
    ctx.fillText(headlightsOn ? 'BEAMS ON' : 'BEAMS OFF', 46, 152);
    dashboardTexture.needsUpdate = true;
  };
  updateDashboard(0, 0.1, 'N', false);

  const setPaintColor = (newColorId: string) => {
    const p = getPaintColorObj(newColorId);
    paintMaterial.color.set(p.hex);
    paintMaterial.metalness = p.metalness;
    paintMaterial.roughness = p.roughness;
  };
  const setHeadlights = (on: boolean) => {
    headlightBulbMat.color.setHex(on ? 0xf8fbff : 0x9ea8b8);
    headlightCones.forEach((c) => (c.visible = on));
    headlightSpots.forEach((s) => (s.intensity = on ? 95 : 0));
  };
  const setBraking = (on: boolean) => {
    brakeLightMat.color.setHex(on ? 0xff2233 : 0x6b1117);
  };

  return {
    root,
    bodyTilt,
    paintMaterial,
    frontWheels,
    rearWheels,
    steeringWheel,
    brakeLightMat,
    headlightBulbMat,
    headlightSpots,
    headlightCones,
    dashboardCanvas,
    dashboardCtx,
    dashboardTexture,
    updateDashboard,
    setPaintColor,
    setHeadlights,
    setBraking,
    dispose: () => {
      dashboardTexture.dispose();
      plateTex.dispose();
      navTex.dispose();
      root.traverse((obj) => {
        if (obj instanceof THREE.Mesh) {
          obj.geometry.dispose();
          if (Array.isArray(obj.material)) obj.material.forEach((m) => m.dispose());
          else obj.material.dispose();
        }
      });
    },
  };
}

// Upgraded Smooth-Profile AI Traffic Vehicle builder (including Tokyo Taxis, Sport Coupes & City Buses!)
export function buildTrafficCarMesh(
  kind: 'sedan' | 'hatch' | 'van' | 'taxi' | 'coupe' | 'bus',
  colorHex: number,
  shared: {
    tireMat: THREE.Material;
    glassMat: THREE.Material;
    headMat: THREE.Material;
    tailMatOff: THREE.Material;
    tailMatOn: THREE.Material;
  },
): { group: THREE.Group; tailMeshes: THREE.Mesh[]; width: number; length: number } {
  const group = new THREE.Group();
  const isBus = kind === 'bus';
  const w = isBus ? 2.38 : kind === 'van' ? 1.88 : 1.78;
  const l = isBus ? 8.6 : kind === 'hatch' ? 3.6 : kind === 'van' ? 4.55 : kind === 'coupe' ? 4.25 : 4.35;
  const totalH = isBus ? 2.65 : kind === 'van' ? 1.72 : kind === 'coupe' ? 1.12 : 1.24;
  const baseY = 0.28;

  const paintMat = new THREE.MeshPhysicalMaterial({
    color: kind === 'taxi' ? 0x16221c : isBus ? 0xf8fafc : colorHex,
    roughness: 0.22,
    metalness: 0.56,
    clearcoat: 0.9,
    clearcoatRoughness: 0.08,
  });
  const rimMat = new THREE.MeshStandardMaterial({ color: 0xcbd5e1, roughness: 0.25, metalness: 0.85 });

  // Sculpted full curved side profile via ExtrudeGeometry!
  const hl = l / 2;
  const sh = new THREE.Shape();
  if (isBus) {
    sh.moveTo(-hl + 0.18, 0.08);
    sh.lineTo(hl - 0.18, 0.08);
    sh.quadraticCurveTo(hl, 0.12, hl, totalH - 0.24);
    sh.quadraticCurveTo(hl, totalH, hl - 0.28, totalH);
    sh.lineTo(-hl + 0.28, totalH);
    sh.quadraticCurveTo(-hl, totalH, -hl, totalH - 0.35);
    sh.quadraticCurveTo(-hl, 0.12, -hl + 0.18, 0.08);
  } else if (kind === 'van') {
    sh.moveTo(-hl + 0.14, 0.06);
    sh.lineTo(hl - 0.14, 0.06);
    sh.quadraticCurveTo(hl, 0.14, hl, totalH - 0.18);
    sh.quadraticCurveTo(hl, totalH, hl - 0.25, totalH);
    sh.lineTo(-hl * 0.42, totalH);
    sh.quadraticCurveTo(-hl * 0.72, totalH * 0.65, -hl * 0.88, totalH * 0.5);
    sh.quadraticCurveTo(-hl, 0.36, -hl + 0.14, 0.06);
  } else if (kind === 'hatch') {
    sh.moveTo(-hl + 0.12, 0.06);
    sh.lineTo(hl - 0.14, 0.06);
    sh.quadraticCurveTo(hl, 0.14, hl * 0.96, totalH * 0.85);
    sh.quadraticCurveTo(hl * 0.8, totalH, hl * 0.4, totalH);
    sh.lineTo(-hl * 0.18, totalH);
    sh.quadraticCurveTo(-hl * 0.5, totalH * 0.62, -hl * 0.82, totalH * 0.52);
    sh.quadraticCurveTo(-hl, 0.35, -hl + 0.12, 0.06);
  } else {
    // Sleek Sedan / Taxi / Sport Coupe curve
    const roofPeak = kind === 'coupe' ? totalH * 0.96 : totalH;
    sh.moveTo(-hl + 0.14, 0.06);
    sh.lineTo(hl - 0.14, 0.06);
    sh.quadraticCurveTo(hl, 0.18, hl * 0.96, totalH * 0.55);
    sh.quadraticCurveTo(hl * 0.68, totalH * 0.58, hl * 0.48, roofPeak * 0.96);
    sh.quadraticCurveTo(0, roofPeak * 1.04, -hl * 0.28, roofPeak * 0.96);
    sh.quadraticCurveTo(-hl * 0.56, totalH * 0.58, -hl * 0.84, totalH * 0.48);
    sh.quadraticCurveTo(-hl, 0.32, -hl + 0.14, 0.06);
  }
  sh.closePath();

  const bodyGeo = new THREE.ExtrudeGeometry(sh, {
    depth: w - 0.14,
    bevelEnabled: true,
    bevelThickness: 0.07,
    bevelSize: 0.055,
    bevelSegments: 3,
    curveSegments: 12,
  });
  bodyGeo.translate(0, 0, -(w - 0.14) / 2);
  bodyGeo.rotateY(-Math.PI / 2);
  const body = new THREE.Mesh(bodyGeo, paintMat);
  body.position.y = baseY;
  body.castShadow = true;
  group.add(body);

  // Recessed dark tinted cabin window band
  const winLen = isBus ? l * 0.9 : kind === 'van' ? l * 0.72 : kind === 'hatch' ? l * 0.56 : l * 0.46;
  const winH = isBus ? totalH * 0.38 : totalH * 0.32;
  const winY = isBus ? baseY + totalH * 0.64 : baseY + totalH * 0.72;
  const winZ = isBus ? -0.1 : kind === 'van' ? 0.22 : 0.18;
  const winBand = new THREE.Mesh(new THREE.BoxGeometry(w * 1.005, winH, winLen), shared.glassMat);
  winBand.position.set(0, winY, winZ);
  group.add(winBand);

  if (isBus) {
    // Tokyo metropolitan bus green stripe
    const stripe = new THREE.Mesh(
      new THREE.BoxGeometry(w * 1.01, 0.32, l * 0.94),
      new THREE.MeshBasicMaterial({ color: 0x059669 }),
    );
    stripe.position.set(0, baseY + 0.85, 0);
    group.add(stripe);
  }

  // Iconic Tokyo Taxi glowing roof lantern & golden accent band!
  if (kind === 'taxi') {
    const sign = new THREE.Mesh(
      new THREE.BoxGeometry(0.42, 0.16, 0.22),
      new THREE.MeshBasicMaterial({ color: 0xfde047 }),
    );
    sign.position.set(0, baseY + totalH + 0.12, 0.1);
    group.add(sign);
    const band = new THREE.Mesh(
      new THREE.BoxGeometry(w * 1.008, 0.08, l * 0.86),
      new THREE.MeshBasicMaterial({ color: 0xf59e0b }),
    );
    band.position.set(0, baseY + 0.42, 0);
    group.add(band);
  }

  // Rounded wheels with alloy centers
  const wr = isBus ? 0.44 : 0.32;
  const wheelGeo = new THREE.CylinderGeometry(wr, wr, 0.24, 14);
  const rGeo = new THREE.CylinderGeometry(wr * 0.58, wr * 0.58, 0.26, 10);
  const axleOffsets = isBus ? [-l * 0.32, l * 0.3] : [-l * 0.31, l * 0.31];
  for (const sx of [-w / 2 + 0.06, w / 2 - 0.06]) {
    for (const sz of axleOffsets) {
      const wheel = new THREE.Mesh(wheelGeo, shared.tireMat);
      wheel.rotation.z = Math.PI / 2;
      wheel.position.set(sx, wr, sz);
      const rim = new THREE.Mesh(rGeo, rimMat);
      rim.rotation.z = Math.PI / 2;
      rim.position.set(sx, wr, sz);
      group.add(wheel, rim);
    }
  }

  for (const sx of [-w * 0.34, w * 0.34]) {
    const hlMesh = new THREE.Mesh(new THREE.BoxGeometry(0.32, 0.11, 0.08), shared.headMat);
    hlMesh.position.set(sx, baseY + 0.38, -l / 2 - 0.04);
    group.add(hlMesh);
  }

  const tailMeshes: THREE.Mesh[] = [];
  for (const sx of [-w * 0.34, w * 0.34]) {
    const tl = new THREE.Mesh(new THREE.BoxGeometry(0.36, 0.11, 0.08), shared.tailMatOff);
    tl.position.set(sx, baseY + 0.44, l / 2 + 0.04);
    group.add(tl);
    tailMeshes.push(tl);
  }

  return { group, tailMeshes, width: w, length: l };
}
