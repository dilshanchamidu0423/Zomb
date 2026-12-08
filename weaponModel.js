import * as THREE from 'three';
import * as BufferGeometryUtils from 'three/addons/utils/BufferGeometryUtils.js';

export const OPTIC_CENTER_Y = 0.088;
export const OPTIC_CENTER_Z = 0.02;
export const MUZZLE_TIP_Z = -0.69;

function hash2(x, y) {
  let n = Math.imul(x, 374761393) + Math.imul(y, 668265263);
  n = (n ^ (n >>> 13)) >>> 0;
  return ((Math.imul(n, 1274126177) >>> 0) ^ (n >>> 16)) / 4294967295;
}

function createWeaponTextures(renderer) {
  const maxAniso = Math.min(renderer.capabilities.getMaxAnisotropy(), 8);

  // 1. Brushed Anodized Aluminum Albedo + Normal Map
  const size = 256;
  const colCanvas = document.createElement('canvas');
  colCanvas.width = colCanvas.height = size;
  const ctx = colCanvas.getContext('2d');
  ctx.fillStyle = '#2c323b';
  ctx.fillRect(0, 0, size, size);

  const normData = new Uint8Array(size * size * 4);
  for (let y = 0; y < size; y++) {
    const streak = (hash2(0, y) - 0.5) * 14;
    const base = Math.round(44 + streak);
    ctx.fillStyle = `rgb(${base},${base + 4},${base + 9})`;
    ctx.fillRect(0, y, size, 1);

    for (let x = 0; x < size; x++) {
      const micro = (hash2(x, y) - 0.5) * 0.25;
      const dY = (hash2(0, y + 1) - hash2(0, y)) * 0.65;
      const nx = micro;
      const ny = dY;
      const nz = 1.0;
      const inv = 1.0 / Math.sqrt(nx * nx + ny * ny + nz * nz);
      const idx = (y * size + x) * 4;
      normData[idx] = Math.round((nx * inv * 0.5 + 0.5) * 255);
      normData[idx + 1] = Math.round((ny * inv * 0.5 + 0.5) * 255);
      normData[idx + 2] = Math.round((nz * inv * 0.5 + 0.5) * 255);
      normData[idx + 3] = 255;
    }
  }

  const brushedMap = new THREE.CanvasTexture(colCanvas);
  brushedMap.colorSpace = THREE.SRGBColorSpace;
  brushedMap.wrapS = brushedMap.wrapT = THREE.RepeatWrapping;
  brushedMap.anisotropy = maxAniso;

  const brushedNormal = new THREE.DataTexture(normData, size, size, THREE.RGBAFormat);
  brushedNormal.wrapS = brushedNormal.wrapT = THREE.RepeatWrapping;
  brushedNormal.anisotropy = maxAniso;
  brushedNormal.generateMipmaps = true;
  brushedNormal.minFilter = THREE.LinearMipmapLinearFilter;
  brushedNormal.needsUpdate = true;

  // 2. Diamond Knurl / Polymer Stippling Normal Map
  const kSize = 128;
  const knurlData = new Uint8Array(kSize * kSize * 4);
  for (let y = 0; y < kSize; y++) {
    for (let x = 0; x < kSize; x++) {
      const u = (x / kSize) * Math.PI * 2 * 16;
      const v = (y / kSize) * Math.PI * 2 * 16;
      const dX = Math.cos(u + v) * 0.35 + Math.cos(u - v) * 0.35;
      const dY = Math.cos(u + v) * 0.35 - Math.cos(u - v) * 0.35;
      const nz = 1.0;
      const inv = 1.0 / Math.sqrt(dX * dX + dY * dY + nz * nz);
      const idx = (y * kSize + x) * 4;
      knurlData[idx] = Math.round((-dX * inv * 0.5 + 0.5) * 255);
      knurlData[idx + 1] = Math.round((-dY * inv * 0.5 + 0.5) * 255);
      knurlData[idx + 2] = Math.round((nz * inv * 0.5 + 0.5) * 255);
      knurlData[idx + 3] = 255;
    }
  }
  const knurlNormal = new THREE.DataTexture(knurlData, kSize, kSize, THREE.RGBAFormat);
  knurlNormal.wrapS = knurlNormal.wrapT = THREE.RepeatWrapping;
  knurlNormal.repeat.set(3, 3);
  knurlNormal.anisotropy = maxAniso;
  knurlNormal.generateMipmaps = true;
  knurlNormal.minFilter = THREE.LinearMipmapLinearFilter;
  knurlNormal.needsUpdate = true;

  return { brushedMap, brushedNormal, knurlNormal };
}

function toMergeable(geo) {
  const g = geo.index ? geo.toNonIndexed() : geo.clone();
  if (!g.attributes.normal) g.computeVertexNormals();
  if (!g.attributes.uv) {
    g.setAttribute('uv', new THREE.BufferAttribute(new Float32Array(g.attributes.position.count * 2), 2));
  }
  for (const k of Object.keys(g.attributes)) {
    if (k !== 'position' && k !== 'normal' && k !== 'uv') g.deleteAttribute(k);
  }
  return g;
}

function pushPart(bucket, geo, x = 0, y = 0, z = 0, rx = 0, ry = 0, rz = 0, sx = 1, sy = 1, sz = 1) {
  const g = toMergeable(geo);
  const m = new THREE.Matrix4().compose(
    new THREE.Vector3(x, y, z),
    new THREE.Quaternion().setFromEuler(new THREE.Euler(rx, ry, rz)),
    new THREE.Vector3(sx, sy, sz)
  );
  g.applyMatrix4(m);
  bucket.push(g);
}

function mergeBucket(bucket, mat) {
  if (!bucket.length) return null;
  const merged = BufferGeometryUtils.mergeGeometries(bucket, false);
  bucket.forEach((g) => g.dispose());
  const mesh = new THREE.Mesh(merged, mat);
  mesh.castShadow = false;
  mesh.receiveShadow = false;
  return mesh;
}

export function createTacticalWeapon(renderer, muzzleTex) {
  const tex = createWeaponTextures(renderer);

  // Distinct PBR materials with realistic metalness & roughness contrast
  const gunmetalMat = new THREE.MeshStandardMaterial({
    color: 0x383f49,
    map: tex.brushedMap,
    normalMap: tex.brushedNormal,
    normalScale: new THREE.Vector2(0.75, 0.75),
    roughness: 0.34,
    metalness: 0.86
  });

  const darkAlloyMat = new THREE.MeshStandardMaterial({
    color: 0x20252c,
    map: tex.brushedMap,
    normalMap: tex.brushedNormal,
    normalScale: new THREE.Vector2(0.55, 0.55),
    roughness: 0.44,
    metalness: 0.78
  });

  const polymerMat = new THREE.MeshStandardMaterial({
    color: 0x171a1f,
    normalMap: tex.knurlNormal,
    normalScale: new THREE.Vector2(0.85, 0.85),
    roughness: 0.82,
    metalness: 0.08
  });

  const steelMat = new THREE.MeshStandardMaterial({
    color: 0x697482,
    normalMap: tex.brushedNormal,
    normalScale: new THREE.Vector2(0.45, 0.45),
    roughness: 0.22,
    metalness: 0.95
  });

  const accentMat = new THREE.MeshStandardMaterial({
    color: 0xd9822b,
    roughness: 0.38,
    metalness: 0.65
  });

  const gunmetalParts = [];
  const darkAlloyParts = [];
  const polymerParts = [];
  const steelParts = [];
  const accentParts = [];

  // -----------------------------------------------------------------
  // 1. SCULPTED UPPER & LOWER RECEIVER (Beveled ExtrudeGeometry, -Z = Forward)
  // Extrude along X (centered via translate -width/2) from 2D profile (x2d -> -Z, y2d -> Y)
  // -----------------------------------------------------------------
  function extrudeSideProfile(shape, thickness, bevelSize = 0.004) {
    const g = new THREE.ExtrudeGeometry(shape, {
      depth: thickness,
      bevelEnabled: true,
      bevelThickness: bevelSize,
      bevelSize,
      bevelSegments: 2,
      curveSegments: 12
    });
    g.translate(0, 0, -thickness * 0.5);
    g.rotateY(Math.PI / 2); // Maps shape +X -> world -Z (forward), shape +Y -> world +Y, depth Z -> world X
    return g;
  }

  // Upper Receiver body (z: +0.16 down to -0.15)
  const upperShape = new THREE.Shape();
  upperShape.moveTo(-0.16, -0.002);
  upperShape.lineTo(0.15, -0.002);
  upperShape.lineTo(0.15, 0.036);
  upperShape.lineTo(-0.145, 0.036);
  upperShape.quadraticCurveTo(-0.162, 0.025, -0.16, -0.002);
  const upperGeo = extrudeSideProfile(upperShape, 0.044, 0.0045);
  pushPart(gunmetalParts, upperGeo);
  upperGeo.dispose();

  // Brass Deflector & Forward Assist Sculpted Cheek on right side (+X)
  pushPart(gunmetalParts, new THREE.CylinderGeometry(0.0085, 0.01, 0.036, 12), 0.024, 0.014, 0.085, -Math.PI / 2 + 0.2, 0, -0.18);
  pushPart(darkAlloyParts, new THREE.BoxGeometry(0.014, 0.018, 0.024), 0.024, 0.016, 0.03);

  // Lower Receiver + Magwell + Trigger Guard
  const lowerShape = new THREE.Shape();
  lowerShape.moveTo(-0.155, -0.004);
  lowerShape.lineTo(0.145, -0.004);
  lowerShape.lineTo(0.145, -0.046);
  lowerShape.lineTo(0.125, -0.064); // Magwell front flare
  lowerShape.lineTo(0.055, -0.064);
  lowerShape.lineTo(0.045, -0.038);
  lowerShape.lineTo(-0.075, -0.038);
  lowerShape.lineTo(-0.11, -0.052);
  lowerShape.lineTo(-0.155, -0.032);
  lowerShape.closePath();
  const lowerGeo = extrudeSideProfile(lowerShape, 0.041, 0.004);
  pushPart(darkAlloyParts, lowerGeo);
  lowerGeo.dispose();

  // Trigger Guard Loop + Curved Match Trigger
  const guardCurve = new THREE.CatmullRomCurve3([
    new THREE.Vector3(0, -0.038, -0.052),
    new THREE.Vector3(0, -0.062, -0.034),
    new THREE.Vector3(0, -0.062, 0.022),
    new THREE.Vector3(0, -0.038, 0.044)
  ]);
  pushPart(darkAlloyParts, new THREE.TubeGeometry(guardCurve, 14, 0.004, 8, false));
  const trigCurve = new THREE.CatmullRomCurve3([
    new THREE.Vector3(0, -0.034, 0.004),
    new THREE.Vector3(0, -0.047, 0.008),
    new THREE.Vector3(0, -0.055, -0.002)
  ]);
  pushPart(steelParts, new THREE.TubeGeometry(trigCurve, 8, 0.0028, 8, false));

  // Fire Selector & Charging Handle Latch
  pushPart(accentParts, new THREE.BoxGeometry(0.052, 0.007, 0.012), 0, -0.022, 0.095);
  pushPart(darkAlloyParts, new THREE.BoxGeometry(0.048, 0.01, 0.022), 0, 0.029, 0.165);

  // -----------------------------------------------------------------
  // 2. ERGONOMIC STIPPLED PISTOL GRIP
  // -----------------------------------------------------------------
  const gripShape = new THREE.Shape();
  gripShape.moveTo(-0.125, -0.036);
  gripShape.lineTo(-0.075, -0.036);
  gripShape.bezierCurveTo(-0.088, -0.07, -0.096, -0.105, -0.112, -0.145);
  gripShape.lineTo(-0.158, -0.136);
  gripShape.bezierCurveTo(-0.142, -0.095, -0.138, -0.06, -0.125, -0.036);
  const gripGeo = extrudeSideProfile(gripShape, 0.032, 0.005);
  pushPart(polymerParts, gripGeo);
  gripGeo.dispose();

  // -----------------------------------------------------------------
  // 3. SKELETONIZED TACTICAL CARBINE STOCK
  // -----------------------------------------------------------------
  // Buffer Tube (LatheGeometry)
  const bufPts = [
    new THREE.Vector2(0.018, 0.0),
    new THREE.Vector2(0.019, 0.16),
    new THREE.Vector2(0.015, 0.17),
    new THREE.Vector2(0.0, 0.17)
  ];
  const bufGeo = new THREE.LatheGeometry(bufPts, 20);
  bufGeo.rotateX(Math.PI / 2); // Extends along +Z (backward)
  pushPart(darkAlloyParts, bufGeo, 0, 0.012, 0.155);
  bufGeo.dispose();

  // Stock body with triangular skeletal cutout
  const stockShape = new THREE.Shape();
  stockShape.moveTo(-0.17, 0.029);
  stockShape.lineTo(-0.37, 0.028);
  stockShape.lineTo(-0.382, -0.098);
  stockShape.lineTo(-0.34, -0.102);
  stockShape.lineTo(-0.20, -0.014);
  stockShape.lineTo(-0.17, 0.0);
  stockShape.closePath();

  const stockHole = new THREE.Path();
  stockHole.moveTo(-0.225, 0.008);
  stockHole.lineTo(-0.342, 0.008);
  stockHole.lineTo(-0.342, -0.058);
  stockHole.closePath();
  stockShape.holes.push(stockHole);

  const stockGeo = extrudeSideProfile(stockShape, 0.028, 0.004);
  pushPart(polymerParts, stockGeo);
  stockGeo.dispose();
  // Ribbed rubber buttpad
  pushPart(polymerParts, new THREE.BoxGeometry(0.038, 0.135, 0.018), 0, -0.034, 0.385);

  // -----------------------------------------------------------------
  // 4. CURVED 30-ROUND TACTICAL MAGAZINE + AMMO WINDOW
  // -----------------------------------------------------------------
  const magShape = new THREE.Shape();
  magShape.moveTo(0.058, -0.048);
  magShape.lineTo(0.122, -0.048);
  magShape.quadraticCurveTo(0.138, -0.125, 0.162, -0.185);
  magShape.lineTo(0.095, -0.198);
  magShape.quadraticCurveTo(0.072, -0.125, 0.058, -0.048);
  const magGeo = extrudeSideProfile(magShape, 0.027, 0.003);
  pushPart(polymerParts, magGeo);
  magGeo.dispose();
  // Grip ribs & flared baseplate
  for (let r = 0; r < 3; r++) {
    pushPart(darkAlloyParts, new THREE.BoxGeometry(0.031, 0.005, 0.068), 0, -0.105 - r * 0.022, -0.102 - r * 0.008, -0.22);
  }
  pushPart(accentParts, new THREE.BoxGeometry(0.032, 0.011, 0.072), 0, -0.194, -0.128, -0.22);

  // -----------------------------------------------------------------
  // 5. OCTAGONAL M-LOK HANDGUARD + FULL PICATINNY RAIL + FOREGRIP
  // -----------------------------------------------------------------
  // Chamfered 8-sided shroud (z: -0.15..-0.46)
  const shroudGeo = new THREE.CylinderGeometry(0.028, 0.03, 0.31, 8, 1);
  shroudGeo.rotateX(Math.PI / 2);
  shroudGeo.rotateZ(Math.PI / 8);
  pushPart(gunmetalParts, shroudGeo, 0, 0.005, -0.305);
  shroudGeo.dispose();

  // Cooling vent collars & M-LOK rail slots along left/right flanks
  for (let v = 0; v < 5; v++) {
    const vz = -0.19 - v * 0.054;
    pushPart(darkAlloyParts, new THREE.BoxGeometry(0.058, 0.01, 0.028), 0, 0.005, vz);
  }

  // Full-length notched Picatinny Top Rail (24 machined teeth)
  pushPart(darkAlloyParts, new THREE.BoxGeometry(0.022, 0.006, 0.60), 0, 0.039, -0.145);
  for (let i = 0; i < 24; i++) {
    const tz = 0.135 - i * 0.0245;
    pushPart(gunmetalParts, new THREE.BoxGeometry(0.026, 0.005, 0.013), 0, 0.044, tz);
  }

  // Vertical Tactical Foregrip (LatheGeometry)
  const fgPts = [
    new THREE.Vector2(0.0, 0.0),
    new THREE.Vector2(0.018, 0.0),
    new THREE.Vector2(0.014, 0.015),
    new THREE.Vector2(0.016, 0.055),
    new THREE.Vector2(0.013, 0.088),
    new THREE.Vector2(0.017, 0.095),
    new THREE.Vector2(0.0, 0.095)
  ];
  const fgGeo = new THREE.LatheGeometry(fgPts, 18);
  fgGeo.rotateX(Math.PI);
  pushPart(polymerParts, fgGeo, 0, -0.022, -0.32);
  fgGeo.dispose();

  // -----------------------------------------------------------------
  // 6. HEAVY FLUTED BARREL, GAS BLOCK & STEPPED SUPPRESSOR
  // -----------------------------------------------------------------
  const barrelGeo = new THREE.CylinderGeometry(0.011, 0.0125, 0.38, 18);
  barrelGeo.rotateX(Math.PI / 2);
  pushPart(steelParts, barrelGeo, 0, 0.005, -0.34);
  barrelGeo.dispose();

  // Stainless gas tube & gas block
  const gasTubeGeo = new THREE.CylinderGeometry(0.0032, 0.0032, 0.28, 10);
  gasTubeGeo.rotateX(Math.PI / 2);
  pushPart(steelParts, gasTubeGeo, 0, 0.024, -0.29);
  gasTubeGeo.dispose();
  pushPart(steelParts, new THREE.BoxGeometry(0.024, 0.034, 0.034), 0, 0.011, -0.45);

  // Sculpted Stepped Suppressor / Muzzle Compensator (LatheGeometry, 28 segments)
  const supPts = [
    new THREE.Vector2(0.0, 0.0),
    new THREE.Vector2(0.014, 0.0),
    new THREE.Vector2(0.021, 0.012),
    new THREE.Vector2(0.021, 0.048),
    new THREE.Vector2(0.0185, 0.054),
    new THREE.Vector2(0.0205, 0.062),
    new THREE.Vector2(0.0205, 0.145),
    new THREE.Vector2(0.0175, 0.158),
    new THREE.Vector2(0.021, 0.172),
    new THREE.Vector2(0.021, 0.186),
    new THREE.Vector2(0.009, 0.186),
    new THREE.Vector2(0.007, 0.172)
  ];
  const supGeo = new THREE.LatheGeometry(supPts, 28);
  supGeo.rotateX(-Math.PI / 2); // Tip extends along -Z
  pushPart(darkAlloyParts, supGeo, 0, 0.005, -0.50);
  supGeo.dispose();

  // Machined suppressor cooling rings
  for (let r = 0; r < 3; r++) {
    const ringGeo = new THREE.TorusGeometry(0.0212, 0.0018, 8, 24);
    pushPart(steelParts, ringGeo, 0, 0.005, -0.575 - r * 0.024);
    ringGeo.dispose();
  }

  // -----------------------------------------------------------------
  // 7. PRECISION HOLOGRAPHIC REFLEX OPTIC (Centered at Y=OPTIC_CENTER_Y, Z=OPTIC_CENTER_Z)
  // -----------------------------------------------------------------
  // Quick-detach rail mount base
  pushPart(darkAlloyParts, new THREE.BoxGeometry(0.034, 0.016, 0.088), 0, 0.053, OPTIC_CENTER_Z);
  // QD thumb wheel on left side
  const qdWheel = new THREE.CylinderGeometry(0.008, 0.008, 0.008, 16);
  qdWheel.rotateZ(Math.PI / 2);
  pushPart(accentParts, qdWheel, -0.021, 0.052, OPTIC_CENTER_Z + 0.01);
  qdWheel.dispose();

  // Protective Arch Hood (ExtrudeGeometry with open window cutout so view is 100% clear)
  const hoodOuter = new THREE.Shape();
  hoodOuter.moveTo(-0.026, 0.060);
  hoodOuter.lineTo(0.026, 0.060);
  hoodOuter.lineTo(0.024, 0.110);
  hoodOuter.quadraticCurveTo(0.0, 0.123, -0.024, 0.110);
  hoodOuter.closePath();

  const hoodInner = new THREE.Path();
  hoodInner.moveTo(-0.020, 0.066);
  hoodInner.lineTo(-0.019, 0.105);
  hoodInner.quadraticCurveTo(0.0, 0.116, 0.019, 0.105);
  hoodInner.lineTo(0.020, 0.066);
  hoodInner.closePath();
  hoodOuter.holes.push(hoodInner);

  const hoodGeo = new THREE.ExtrudeGeometry(hoodOuter, {
    depth: 0.072,
    bevelEnabled: true,
    bevelThickness: 0.0022,
    bevelSize: 0.0018,
    bevelSegments: 2,
    curveSegments: 16
  });
  hoodGeo.translate(0, 0, -0.036);
  pushPart(gunmetalParts, hoodGeo, 0, 0, OPTIC_CENTER_Z);
  hoodGeo.dispose();

  // Windage & Elevation Turret Knobs
  const turretGeo = new THREE.CylinderGeometry(0.006, 0.006, 0.008, 16);
  pushPart(steelParts, turretGeo, 0, 0.118, OPTIC_CENTER_Z - 0.012);
  turretGeo.rotateZ(Math.PI / 2);
  pushPart(steelParts, turretGeo, 0.027, 0.085, OPTIC_CENTER_Z - 0.01);
  turretGeo.dispose();

  // Build final merged weapon meshes
  const gunGroup = new THREE.Group();
  const mGunmetal = mergeBucket(gunmetalParts, gunmetalMat);
  const mDark = mergeBucket(darkAlloyParts, darkAlloyMat);
  const mPoly = mergeBucket(polymerParts, polymerMat);
  const mSteel = mergeBucket(steelParts, steelMat);
  const mAccent = mergeBucket(accentParts, accentMat);
  if (mGunmetal) gunGroup.add(mGunmetal);
  if (mDark) gunGroup.add(mDark);
  if (mPoly) gunGroup.add(mPoly);
  if (mSteel) gunGroup.add(mSteel);
  if (mAccent) gunGroup.add(mAccent);

  // Reciprocating Titanium Bolt Carrier (moves back on fire)
  const boltMesh = new THREE.Mesh(
    new THREE.CylinderGeometry(0.012, 0.012, 0.075, 16),
    steelMat
  );
  boltMesh.rotation.x = Math.PI / 2;
  boltMesh.position.set(0.009, 0.015, 0.01);
  gunGroup.add(boltMesh);

  // Coated Sapphire Reflex Optic Glass
  const opticGlass = new THREE.Mesh(
    new THREE.PlaneGeometry(0.039, 0.046),
    new THREE.MeshPhysicalMaterial({
      color: 0x38bdf8,
      roughness: 0.06,
      metalness: 0.05,
      clearcoat: 1.0,
      transparent: true,
      opacity: 0.16,
      depthWrite: false,
      side: THREE.DoubleSide
    })
  );
  opticGlass.position.set(0, OPTIC_CENTER_Y, OPTIC_CENTER_Z - 0.014);
  gunGroup.add(opticGlass);

  // Glowing Holographic Reticle Ring + Center Dot
  const reticleMat = new THREE.MeshBasicMaterial({
    color: 0xff3b30,
    transparent: true,
    opacity: 0.92,
    depthWrite: false
  });
  const reticleRing = new THREE.Mesh(new THREE.RingGeometry(0.0085, 0.0096, 32), reticleMat);
  reticleRing.position.set(0, OPTIC_CENTER_Y, OPTIC_CENTER_Z - 0.013);
  gunGroup.add(reticleRing);

  const reticleDot = new THREE.Mesh(new THREE.CircleGeometry(0.0014, 16), reticleMat);
  reticleDot.position.set(0, OPTIC_CENTER_Y, OPTIC_CENTER_Z - 0.0125);
  gunGroup.add(reticleDot);

  // Muzzle Flash Sprite + Dynamic PointLight
  const muzzleSprite = new THREE.Sprite(
    new THREE.SpriteMaterial({
      map: muzzleTex,
      blending: THREE.AdditiveBlending,
      transparent: true,
      depthWrite: false
    })
  );
  muzzleSprite.scale.set(0.32, 0.32, 1);
  muzzleSprite.position.set(0, 0.005, MUZZLE_TIP_Z);
  muzzleSprite.visible = false;

  const muzzleLight = new THREE.PointLight(0xffb84d, 0, 11);
  muzzleLight.position.set(0, 0.01, MUZZLE_TIP_Z);

  gunGroup.add(muzzleSprite, muzzleLight);

  return {
    gunGroup,
    boltMesh,
    muzzleSprite,
    muzzleLight,
    reticleMat
  };
}
