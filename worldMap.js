import * as THREE from 'three';
import * as BufferGeometryUtils from 'three/addons/utils/BufferGeometryUtils.js';
import { createEnvironmentTextures, tileableFbm } from './envTextures.js';

// Deterministic pseudo-random helper
function seededRand(seed) {
  let s = seed >>> 0;
  return () => {
    s = (Math.imul(1664525, s) + 1013904223) >>> 0;
    return s / 4294967296;
  };
}

function smoothstep(edge0, edge1, x) {
  const t = Math.max(0, Math.min(1, (x - edge0) / (edge1 - edge0)));
  return t * t * (3 - 2 * t);
}

// Pre-baked bilinear FBM lookup tables (50x faster than per-frame multi-octave noise!)
const LUT_HALF = 170;
const LUT_SIZE = 257;
const LUT_MAX = LUT_SIZE - 1;
const LUT_INV_SPAN = LUT_MAX / (LUT_HALF * 2);
const hillNoiseLUT = new Float32Array(LUT_SIZE * LUT_SIZE);
const rimNoiseLUT = new Float32Array(LUT_SIZE * LUT_SIZE);
{
  for (let iz = 0; iz < LUT_SIZE; iz++) {
    const z = -LUT_HALF + (iz / LUT_MAX) * (LUT_HALF * 2);
    const vHill = (z + 170) / 340;
    const vRim = (z + 200) / 400;
    const rowOff = iz * LUT_SIZE;
    for (let ix = 0; ix < LUT_SIZE; ix++) {
      const x = -LUT_HALF + (ix / LUT_MAX) * (LUT_HALF * 2);
      const uHill = (x + 170) / 340;
      const n1 = tileableFbm(uHill, vHill, 6, 4, 55) - 0.45;
      const n2 = tileableFbm(uHill, vHill, 14, 3, 91) - 0.5;
      hillNoiseLUT[rowOff + ix] = n1 * 3.6 + n2 * 1.1;
      rimNoiseLUT[rowOff + ix] = tileableFbm((x + 200) / 400, vRim, 8, 4, 143);
    }
  }
}

function sampleNoiseLUT(lut, x, z) {
  const fx = Math.max(0, Math.min(LUT_MAX - 0.0001, (x + LUT_HALF) * LUT_INV_SPAN));
  const fz = Math.max(0, Math.min(LUT_MAX - 0.0001, (z + LUT_HALF) * LUT_INV_SPAN));
  const ix = fx | 0;
  const iz = fz | 0;
  const tx = fx - ix;
  const tz = fz - iz;
  const row0 = iz * LUT_SIZE + ix;
  const row1 = row0 + LUT_SIZE;
  const a = lut[row0] + (lut[row0 + 1] - lut[row0]) * tx;
  const b = lut[row1] + (lut[row1 + 1] - lut[row1]) * tx;
  return a + (b - a) * tz;
}

// Smooth, continuous terrain heightfield across roads, workshop/house pad, temple terrace + stairs, clearings, and outer hills
export function getTerrainHeight(x, z) {
  // 1. Temple Terrace (East: x in [28, 62], z in [-22, 22]) with walkable stairs at x in [21.5, 28], z in [-4.5, 4.5]
  const tx = smoothstep(26.8, 28.2, x) * (1 - smoothstep(61.5, 63.2, x));
  const tz = smoothstep(-22.8, -21.2, z) * (1 - smoothstep(21.2, 22.8, z));
  const terraceMask = tx * tz;

  const stairX = smoothstep(21.5, 28.0, x);
  const stairZ = smoothstep(-4.8, -4.1, z) * (1 - smoothstep(4.1, 4.8, z));
  const stairHeight = stairX * stairZ * 1.25;

  const templeHeight = Math.max(terraceMask * 1.25, stairHeight);

  // 2. Workshop & Undead House Concrete/Yard Pad (West: x in [-56, -24], z in [-23, 22])
  const wx = smoothstep(-57.0, -55.2, x) * (1 - smoothstep(-24.8, -23.0, x));
  const wz = smoothstep(-24.0, -22.2, z) * (1 - smoothstep(21.2, 22.8, z));
  const workshopPad = wx * wz * 0.08;

  // 3. Flat clearings for North Ruin Sanctuary (0, -38) and South-West Crash Site (-24, 33)
  const northDist = Math.hypot(x, z + 38);
  const northClearingMask = 1 - smoothstep(10.5, 17.5, northDist);
  const crashDist = Math.hypot(x + 24, z - 33);
  const crashClearingMask = 1 - smoothstep(6.5, 12.5, crashDist);

  // 4. Natural rolling forest ground outside central crossroads, pads, & clearings
  const dist = Math.hypot(x, z);
  const roadClear = smoothstep(5.5, 11.0, Math.abs(z)) * smoothstep(5.5, 11.0, Math.abs(x));
  const centerFlat = smoothstep(24, 46, dist);
  const hillBase = sampleNoiseLUT(hillNoiseLUT, x, z);
  const rollingHills =
    hillBase *
    centerFlat *
    roadClear *
    (1 - terraceMask) *
    (1 - wx * wz) *
    (1 - northClearingMask) *
    (1 - crashClearingMask);

  // 5. Outer Valley Rim Mountains (r > 78m) framing the horizon
  const rim = smoothstep(76, 145, dist);
  const outerRidge = rim > 0 ? rim * rim * (14 + sampleNoiseLUT(rimNoiseLUT, x, z) * 18) : 0;

  return Math.max(templeHeight, workshopPad) + rollingHills + outerRidge;
}

function toMergeable(geo) {
  const g = geo.index ? geo.toNonIndexed() : geo.clone();
  if (!g.attributes.normal) g.computeVertexNormals();
  if (!g.attributes.uv) {
    const count = g.attributes.position.count;
    g.setAttribute('uv', new THREE.BufferAttribute(new Float32Array(count * 2), 2));
  }
  for (const key of Object.keys(g.attributes)) {
    if (key !== 'position' && key !== 'normal' && key !== 'uv') {
      g.deleteAttribute(key);
    }
  }
  return g;
}

function mergeGroup(geos) {
  if (!geos.length) return null;
  const normalized = geos.map(toMergeable);
  const merged = BufferGeometryUtils.mergeGeometries(normalized, false);
  for (const g of normalized) g.dispose();
  return merged;
}

function pushTransformed(bucket, geo, x, y, z, rx = 0, ry = 0, rz = 0, sx = 1, sy = 1, sz = 1) {
  const g = toMergeable(geo);
  const m = new THREE.Matrix4();
  const q = new THREE.Quaternion().setFromEuler(new THREE.Euler(rx, ry, rz));
  m.compose(new THREE.Vector3(x, y, z), q, new THREE.Vector3(sx, sy, sz));
  g.applyMatrix4(m);
  bucket.push(g);
  return g;
}

// Smooth subdivided displaced mossy boulder geometry
function createSmoothBoulderGeometry() {
  const geo = new THREE.IcosahedronGeometry(1, 1);
  const pos = geo.attributes.position;
  const v = new THREE.Vector3();
  for (let i = 0; i < pos.count; i++) {
    v.fromBufferAttribute(pos, i);
    const n1 = Math.sin(v.x * 2.9 + 0.5) * Math.cos(v.y * 3.1 - 0.3) * Math.sin(v.z * 2.7 + 1.1);
    const n2 = Math.sin(v.x * 6.3 + v.z * 5.2) * 0.08;
    const scale = 0.88 + n1 * 0.22 + n2;
    v.multiplyScalar(scale);
    v.y *= 0.72;
    pos.setXYZ(i, v.x, v.y, v.z);
  }
  pos.needsUpdate = true;
  geo.computeVertexNormals();
  return geo;
}

export function buildHighQualityWorld(scene, renderer, isSoftwareGl) {
  const tex = createEnvironmentTextures(renderer);
  const obstacles = [];
  const worldColliders = [];
  const bulletProxyGeos = [];
  const bulletColliders = [];
  const animatedShaderUniforms = [];

  const addProxyBox = (x, y, z, w, h, d, ry = 0) => {
    const g = new THREE.BoxGeometry(w, h, d);
    pushTransformed(bulletProxyGeos, g, x, y, z, 0, ry, 0);
    g.dispose();
  };
  const addProxyCyl = (x, y, z, r, h) => {
    const g = new THREE.CylinderGeometry(r, r, h, 8);
    pushTransformed(bulletProxyGeos, g, x, y, z);
    g.dispose();
  };

  // Spatial Hash Grid for O(1) broadphase collision queries
  const GRID_CELL = 12;
  const spatialGrid = new Map();
  let collisionStamp = 0;

  const insertObstacleToGrid = (ob, minX, maxX, minZ, maxZ) => {
    const gx0 = Math.floor(minX / GRID_CELL);
    const gx1 = Math.floor(maxX / GRID_CELL);
    const gz0 = Math.floor(minZ / GRID_CELL);
    const gz1 = Math.floor(maxZ / GRID_CELL);
    for (let gz = gz0; gz <= gz1; gz++) {
      for (let gx = gx0; gx <= gx1; gx++) {
        const key = ((gx + 64) << 10) | (gz + 64);
        let bucket = spatialGrid.get(key);
        if (!bucket) {
          bucket = [];
          spatialGrid.set(key, bucket);
        }
        bucket.push(ob);
      }
    }
  };

  const addCircleObstacle = (x, z, radius) => {
    const ob = { type: 'circle', x, z, radius, _stamp: 0 };
    obstacles.push(ob);
    insertObstacleToGrid(ob, x - radius, x + radius, z - radius, z + radius);
  };
  const addBoxObstacle = (x, z, fullW, fullD, rotY = 0) => {
    const hw = fullW * 0.5;
    const hd = fullD * 0.5;
    const cosW = Math.cos(rotY);
    const sinW = Math.sin(rotY);
    const ob = {
      type: 'box',
      x,
      z,
      hw,
      hd,
      cos: Math.cos(-rotY),
      sin: Math.sin(-rotY),
      cosW,
      sinW,
      _stamp: 0
    };
    obstacles.push(ob);
    const extX = Math.abs(hw * cosW) + Math.abs(hd * sinW);
    const extZ = Math.abs(hw * sinW) + Math.abs(hd * cosW);
    insertObstacleToGrid(ob, x - extX, x + extX, z - extZ, z + extZ);
  };

  // =========================================================
  // 1. ATMOSPHERIC SKY DOME + VOLUMETRIC CLOUDS + IBL ENV MAP
  // =========================================================
  const sunDirection = new THREE.Vector3(52, 42, 34).normalize();
  const skyUniforms = {
    uTime: { value: 0 },
    uSunDir: { value: sunDirection }
  };

  const skyMat = new THREE.ShaderMaterial({
    side: THREE.BackSide,
    depthWrite: false,
    fog: false,
    uniforms: skyUniforms,
    vertexShader: `
      varying vec3 vWorldDir;
      void main() {
        vec4 wp = modelMatrix * vec4(position, 1.0);
        vWorldDir = normalize(wp.xyz);
        gl_Position = projectionMatrix * viewMatrix * wp;
      }
    `,
    fragmentShader: `
      varying vec3 vWorldDir;
      uniform float uTime;
      uniform vec3 uSunDir;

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
        for (int i = 0; i < 3; i++) {
          v += a * noise(p);
          p *= 2.04;
          a *= 0.5;
        }
        return v;
      }

      void main() {
        vec3 dir = normalize(vWorldDir);
        float elev = clamp(dir.y, -0.2, 1.0);

        vec3 zenith = vec3(0.21, 0.43, 0.72);
        vec3 midSky = vec3(0.52, 0.69, 0.84);
        vec3 horizon = vec3(0.79, 0.82, 0.83);
        vec3 groundCol = vec3(0.24, 0.27, 0.25);

        vec3 sky = elev >= 0.0
          ? mix(horizon, mix(midSky, zenith, pow(elev, 0.65)), smoothstep(0.0, 0.45, elev))
          : mix(horizon, groundCol, smoothstep(0.0, -0.2, elev));

        float sunCos = max(dot(dir, uSunDir), 0.0);
        sky += vec3(1.0, 0.78, 0.48) * pow(sunCos, 6.0) * 0.32;
        sky += vec3(1.0, 0.90, 0.70) * pow(sunCos, 64.0) * 0.55;
        sky += vec3(1.4, 1.32, 1.15) * smoothstep(0.9991, 0.9997, sunCos);

        if (dir.y > 0.02) {
          vec2 cloudUv = dir.xz / (dir.y + 0.18) * 1.45 + vec2(uTime * 0.008, uTime * 0.003);
          float c = fbm(cloudUv);
          float cloudMask = smoothstep(0.47, 0.78, c) * smoothstep(0.02, 0.22, dir.y);
          vec3 cloudLit = mix(vec3(0.76, 0.80, 0.85), vec3(1.0, 0.96, 0.89), pow(sunCos, 2.0) * 0.7 + 0.3);
          sky = mix(sky, cloudLit, cloudMask * 0.78);
        }

        gl_FragColor = vec4(sky, 1.0);
      }
    `
  });
  const skyDome = new THREE.Mesh(new THREE.SphereGeometry(195, 24, 16), skyMat);
  skyDome.renderOrder = 9999;
  skyDome.frustumCulled = false;
  scene.add(skyDome);

  // Build outdoor IBL reflection probe from sky scene
  const envScene = new THREE.Scene();
  const envGeo = new THREE.SphereGeometry(40, 20, 14);
  envScene.add(new THREE.Mesh(envGeo, skyMat));
  const pmrem = new THREE.PMREMGenerator(renderer);
  scene.environment = pmrem.fromScene(envScene, 0.04).texture;
  scene.environmentIntensity = 0.85;
  pmrem.dispose();
  envGeo.dispose();

  // =========================================================
  // 2. THREE-POINT OUTDOOR LIGHTING & ATMOSPHERIC FOG
  // =========================================================
  scene.fog = new THREE.FogExp2(0xc2cbd2, 0.0082);

  const hemiLight = new THREE.HemisphereLight(0xaad0ff, 0x454132, 1.12);
  scene.add(hemiLight);

  const sunLight = new THREE.DirectionalLight(0xfff0d4, 2.9);
  sunLight.position.copy(sunDirection).multiplyScalar(80);
  sunLight.castShadow = !isSoftwareGl;
  sunLight.shadow.mapSize.width = 768;
  sunLight.shadow.mapSize.height = 768;
  sunLight.shadow.camera.near = 10;
  sunLight.shadow.camera.far = 165;
  const shadowSpan = 34;
  sunLight.shadow.camera.left = -shadowSpan;
  sunLight.shadow.camera.right = shadowSpan;
  sunLight.shadow.camera.top = shadowSpan;
  sunLight.shadow.camera.bottom = -shadowSpan;
  sunLight.shadow.bias = -0.0005;
  sunLight.shadow.normalBias = 0.025;
  scene.add(sunLight);
  scene.add(sunLight.target);

  const bounceLight = new THREE.DirectionalLight(0x88b4dc, 0.48);
  bounceLight.position.set(-40, 25, -45);
  scene.add(bounceLight);

  // =========================================================
  // 3. SCULPTED TERRAIN WITH PRE-BAKED AO & FOREST TRAILS
  // =========================================================
  const terrainSize = 340;
  const terrainSegs = 76;
  const terrainGeo = new THREE.PlaneGeometry(terrainSize, terrainSize, terrainSegs, terrainSegs);
  terrainGeo.rotateX(-Math.PI / 2);

  const tPos = terrainGeo.attributes.position;
  const tColors = new Float32Array(tPos.count * 3);
  const cRoad = new THREE.Color(0x5a5e63);
  const cEarth = new THREE.Color(0x7c745c);
  const cGrass = new THREE.Color(0x526b3b);
  const cDeepMoss = new THREE.Color(0x3f542d);
  const cTemp = new THREE.Color();

  for (let i = 0; i < tPos.count; i++) {
    const x = tPos.getX(i);
    const z = tPos.getZ(i);
    const y = getTerrainHeight(x, z);
    tPos.setY(i, y);

    const distToRoadZ = Math.abs(z);
    const distToRoadX = Math.abs(x);
    const onMainRoad = (distToRoadZ < 4.5 && x > -34 && x < 23) || (distToRoadX < 4.5 && z > -28 && z < 28);
    const onNorthTrail = distToRoadX < 3.6 && z <= -24 && z > -40;
    const onNorthArenaFloor = Math.hypot(x, z + 38) < 10.5;
    const onCrashTrail = Math.abs(x + z * 0.72) < 3.0 && z > 10 && z < 34;
    const onCenterPlaza = Math.hypot(x, z) < 13.5;

    const macro = tileableFbm((x + 170) / 340, (z + 170) / 340, 10, 3, 33);
    if (onMainRoad || onCenterPlaza) {
      cTemp.copy(cRoad).lerp(cEarth, macro * 0.35);
    } else if (onNorthTrail || onNorthArenaFloor || onCrashTrail) {
      cTemp.copy(cEarth).lerp(cGrass, 0.25 + macro * 0.25);
    } else if (x < -20 && x > -60 && Math.abs(z) < 26) {
      cTemp.copy(cEarth).lerp(cRoad, 0.5);
    } else {
      cTemp.copy(cGrass).lerp(cDeepMoss, macro);
      if (y > 2.2) cTemp.lerp(cDeepMoss, 0.45);
    }

    let ao = 1.0;
    if (x > -53 && x < -31 && Math.abs(z) < 9.2) ao *= 0.72;
    if (x > -48 && x < -35 && z > -20 && z < -9) ao *= 0.78; // under Undead House eaves
    if (Math.abs(x - 27.5) < 2.2 && Math.abs(z) > 4.5 && Math.abs(z) < 22) ao *= 0.74;
    if (Math.hypot(x, z) > 30 && Math.abs(z) > 8 && (x > -18 || x < -58)) ao *= 0.88;

    tColors[i * 3] = cTemp.r * ao;
    tColors[i * 3 + 1] = cTemp.g * ao;
    tColors[i * 3 + 2] = cTemp.b * ao;
  }
  terrainGeo.setAttribute('color', new THREE.BufferAttribute(tColors, 3));
  terrainGeo.computeVertexNormals();

  const terrainMat = new THREE.MeshStandardMaterial({
    map: tex.forestFloor.map,
    normalMap: tex.forestFloor.normalMap,
    normalScale: new THREE.Vector2(1.25, 1.25),
    roughnessMap: tex.forestFloor.roughnessMap,
    roughness: 0.92,
    metalness: 0.04,
    envMapIntensity: 0,
    vertexColors: true
  });
  const terrainMesh = new THREE.Mesh(terrainGeo, terrainMat);
  terrainMesh.receiveShadow = true;
  terrainMesh.matrixAutoUpdate = false;
  terrainMesh.updateMatrix();
  scene.add(terrainMesh);
  worldColliders.push(terrainMesh);

  // Coarse 42x42 invisible terrain raycast proxy for instant gunshot hits
  const terrainProxyGeo = new THREE.PlaneGeometry(terrainSize, terrainSize, 42, 42);
  terrainProxyGeo.rotateX(-Math.PI / 2);
  const tpAttr = terrainProxyGeo.attributes.position;
  for (let i = 0; i < tpAttr.count; i++) {
    tpAttr.setY(i, getTerrainHeight(tpAttr.getX(i), tpAttr.getZ(i)));
  }
  terrainProxyGeo.computeVertexNormals();
  const terrainProxyMesh = new THREE.Mesh(terrainProxyGeo, new THREE.MeshBasicMaterial());
  terrainProxyMesh.updateMatrixWorld(true);
  bulletColliders.push(terrainProxyMesh);

  // Paved Cracked Asphalt Crossroads & Plaza
  const roadMat = new THREE.MeshStandardMaterial({
    map: tex.asphalt.map,
    normalMap: tex.asphalt.normalMap,
    normalScale: new THREE.Vector2(1.3, 1.3),
    roughnessMap: tex.asphalt.roughnessMap,
    roughness: 1.0,
    metalness: 0.08,
    polygonOffset: true,
    polygonOffsetFactor: -1,
    polygonOffsetUnits: -1
  });

  const roadParts = [];
  pushTransformed(roadParts, new THREE.BoxGeometry(52, 0.06, 7.6), -4, 0.01, 0);
  pushTransformed(roadParts, new THREE.BoxGeometry(7.6, 0.06, 54), 0, 0.01, 0);
  pushTransformed(roadParts, new THREE.CylinderGeometry(11.5, 12.2, 0.08, 40), 0, 0.01, 0);
  const roadMesh = new THREE.Mesh(mergeGroup(roadParts), roadMat);
  roadMesh.receiveShadow = true;
  roadMesh.matrixAutoUpdate = false;
  roadMesh.updateMatrix();
  scene.add(roadMesh);
  roadParts.forEach((g) => g.dispose());

  // =========================================================
  // SHARED PBR MATERIALS FOR STRUCTURES & BOULDERS
  // =========================================================
  const concreteMat = new THREE.MeshStandardMaterial({
    map: tex.concrete.map,
    normalMap: tex.concrete.normalMap,
    normalScale: new THREE.Vector2(1.2, 1.2),
    roughnessMap: tex.concrete.roughnessMap,
    roughness: 0.95,
    metalness: 0.05
  });

  const rustedSteelMat = new THREE.MeshStandardMaterial({
    map: tex.metalRust.map,
    normalMap: tex.metalRust.normalMap,
    normalScale: new THREE.Vector2(1.4, 1.4),
    roughnessMap: tex.metalRust.roughnessMap,
    roughness: 0.85,
    metalness: 0.72
  });

  const tealMetalMat = new THREE.MeshStandardMaterial({
    map: tex.metalTeal.map,
    normalMap: tex.metalTeal.normalMap,
    normalScale: new THREE.Vector2(1.5, 1.5),
    roughnessMap: tex.metalTeal.roughnessMap,
    roughness: 0.75,
    metalness: 0.65,
    side: THREE.DoubleSide
  });

  const ochreMetalMat = new THREE.MeshStandardMaterial({
    map: tex.metalOchre.map,
    normalMap: tex.metalOchre.normalMap,
    normalScale: new THREE.Vector2(1.5, 1.5),
    roughnessMap: tex.metalOchre.roughnessMap,
    roughness: 0.75,
    metalness: 0.62,
    side: THREE.DoubleSide
  });

  const darkIronMat = new THREE.MeshStandardMaterial({
    color: 0x26292e,
    normalMap: tex.concrete.normalMap,
    normalScale: new THREE.Vector2(0.4, 0.4),
    roughness: 0.42,
    metalness: 0.88
  });

  const templeStoneMat = new THREE.MeshStandardMaterial({
    map: tex.templeStone.map,
    normalMap: tex.templeStone.normalMap,
    normalScale: new THREE.Vector2(1.35, 1.35),
    roughnessMap: tex.templeStone.roughnessMap,
    roughness: 0.92,
    metalness: 0.04
  });

  const woodMat = new THREE.MeshStandardMaterial({
    map: tex.wood.map,
    normalMap: tex.wood.normalMap,
    normalScale: new THREE.Vector2(1.1, 1.1),
    roughness: 0.76,
    metalness: 0.06
  });

  const goldMat = new THREE.MeshStandardMaterial({
    color: 0xe2b144,
    roughness: 0.24,
    metalness: 0.92
  });

  const glassMat = new THREE.MeshStandardMaterial({
    color: 0x8db2c4,
    roughness: 0.16,
    metalness: 0.2,
    transparent: true,
    opacity: 0.42,
    side: THREE.DoubleSide
  });

  const addMerged = (geos, mat, cast = true, receive = true) => {
    const merged = mergeGroup(geos);
    geos.forEach((g) => g.dispose());
    if (!merged) return null;
    const mesh = new THREE.Mesh(merged, mat);
    mesh.castShadow = cast;
    mesh.receiveShadow = receive;
    mesh.matrixAutoUpdate = false;
    mesh.updateMatrix();
    scene.add(mesh);
    worldColliders.push(mesh);
    return mesh;
  };

  // =========================================================
  // 4. ZONE 1: ABANDONED WORKSHOP & SALVAGE YARD (West: x = -42)
  // =========================================================
  const wsConcrete = [];
  const wsIron = [];
  const wsCorrugated = [];
  const wsOchre = [];
  const wsWood = [];
  const wsGlass = [];

  const wsX = -42;
  const wsZ = 0;

  pushTransformed(wsConcrete, new THREE.BoxGeometry(22, 0.22, 18), wsX, 0.09, wsZ);
  pushTransformed(wsConcrete, new THREE.BoxGeometry(0.65, 3.6, 6.8), wsX - 10.5, 1.85, wsZ - 5.4);
  pushTransformed(wsConcrete, new THREE.BoxGeometry(0.65, 3.6, 6.8), wsX - 10.5, 1.85, wsZ + 5.4);
  pushTransformed(wsConcrete, new THREE.BoxGeometry(0.65, 1.2, 4.2), wsX - 10.5, 3.05, wsZ);
  addBoxObstacle(wsX - 10.5, wsZ - 5.4, 0.9, 6.8);
  addBoxObstacle(wsX - 10.5, wsZ + 5.4, 0.9, 6.8);

  pushTransformed(wsConcrete, new THREE.BoxGeometry(21.4, 1.3, 0.6), wsX, 0.7, wsZ - 8.6);
  pushTransformed(wsConcrete, new THREE.BoxGeometry(4.2, 2.3, 0.6), wsX - 8.5, 2.5, wsZ - 8.6);
  pushTransformed(wsConcrete, new THREE.BoxGeometry(4.4, 2.3, 0.6), wsX, 2.5, wsZ - 8.6);
  pushTransformed(wsConcrete, new THREE.BoxGeometry(4.2, 2.3, 0.6), wsX + 8.5, 2.5, wsZ - 8.6);
  pushTransformed(wsConcrete, new THREE.BoxGeometry(21.4, 0.7, 0.6), wsX, 4.0, wsZ - 8.6);
  addBoxObstacle(wsX, wsZ - 8.6, 21.4, 0.9);

  pushTransformed(wsConcrete, new THREE.BoxGeometry(10.5, 2.8, 0.6), wsX - 5.2, 1.45, wsZ + 8.6);
  pushTransformed(wsConcrete, new THREE.BoxGeometry(4.6, 1.5, 0.6), wsX + 8.2, 0.8, wsZ + 8.6);
  addBoxObstacle(wsX - 5.2, wsZ + 8.6, 10.5, 0.9);
  addBoxObstacle(wsX + 8.2, wsZ + 8.6, 4.6, 0.9);

  pushTransformed(wsConcrete, new THREE.BoxGeometry(0.65, 3.6, 3.8), wsX + 10.5, 1.85, wsZ - 6.8);
  pushTransformed(wsConcrete, new THREE.BoxGeometry(0.65, 3.6, 3.8), wsX + 10.5, 1.85, wsZ + 6.8);
  addBoxObstacle(wsX + 10.5, wsZ - 6.8, 0.9, 3.8);
  addBoxObstacle(wsX + 10.5, wsZ + 6.8, 0.9, 3.8);

  const iBeamShape = new THREE.Shape();
  iBeamShape.moveTo(-0.14, -0.18);
  iBeamShape.lineTo(0.14, -0.18);
  iBeamShape.lineTo(0.14, -0.12);
  iBeamShape.lineTo(0.04, -0.12);
  iBeamShape.lineTo(0.04, 0.12);
  iBeamShape.lineTo(0.14, 0.12);
  iBeamShape.lineTo(0.14, 0.18);
  iBeamShape.lineTo(-0.14, 0.18);
  iBeamShape.lineTo(-0.14, 0.12);
  iBeamShape.lineTo(-0.04, 0.12);
  iBeamShape.lineTo(-0.04, -0.12);
  iBeamShape.lineTo(-0.14, -0.12);
  iBeamShape.closePath();

  const colBeamGeo = new THREE.ExtrudeGeometry(iBeamShape, { depth: 5.2, bevelEnabled: false });
  colBeamGeo.rotateX(-Math.PI / 2);

  for (let i = 0; i < 4; i++) {
    const bx = wsX - 10.2 + i * 6.8;
    pushTransformed(wsIron, colBeamGeo, bx, 0.18, wsZ - 8.3);
    pushTransformed(wsIron, colBeamGeo, bx, 0.18, wsZ + 8.3);
    addCircleObstacle(bx, wsZ - 8.3, 0.32);
    addCircleObstacle(bx, wsZ + 8.3, 0.32);

    pushTransformed(wsIron, new THREE.BoxGeometry(0.18, 0.24, 9.6), bx, 6.2, wsZ - 4.3, 0.24, 0, 0);
    pushTransformed(wsIron, new THREE.BoxGeometry(0.18, 0.24, 9.6), bx, 6.2, wsZ + 4.3, -0.24, 0, 0);
    pushTransformed(wsIron, new THREE.BoxGeometry(0.16, 0.22, 16.8), bx, 5.2, wsZ);
    pushTransformed(wsIron, new THREE.BoxGeometry(0.14, 2.0, 0.14), bx, 6.2, wsZ);
  }
  colBeamGeo.dispose();

  for (const wxOff of [-4.2, 4.2]) {
    const winX = wsX + wxOff;
    for (let bar = -1.6; bar <= 1.6; bar += 0.8) {
      pushTransformed(wsIron, new THREE.BoxGeometry(0.05, 1.4, 0.08), winX + bar, 2.05, wsZ - 8.6);
    }
    pushTransformed(wsIron, new THREE.BoxGeometry(4.0, 0.06, 0.1), winX, 2.05, wsZ - 8.6);
    pushTransformed(wsGlass, new THREE.PlaneGeometry(1.6, 1.2), winX - 0.8, 2.05, wsZ - 8.6);
  }

  const roofPanelGeo = new THREE.BoxGeometry(7.2, 0.08, 9.4);
  pushTransformed(wsCorrugated, roofPanelGeo, wsX - 7.0, 6.42, wsZ - 4.4, 0.24, 0, 0);
  pushTransformed(wsCorrugated, roofPanelGeo, wsX + 0.1, 6.42, wsZ - 4.4, 0.24, 0, 0);
  pushTransformed(wsCorrugated, roofPanelGeo, wsX + 7.2, 6.42, wsZ - 4.4, 0.24, 0, 0);
  pushTransformed(wsCorrugated, roofPanelGeo, wsX - 7.0, 6.42, wsZ + 4.4, -0.24, 0, 0);
  pushTransformed(wsCorrugated, roofPanelGeo, wsX + 4.8, 3.8, wsZ + 5.8, -0.58, 0.12, -0.18);
  roofPanelGeo.dispose();

  pushTransformed(wsOchre, new THREE.BoxGeometry(19.5, 0.42, 0.36), wsX, 4.85, wsZ - 2.2);
  pushTransformed(wsOchre, new THREE.BoxGeometry(1.4, 0.55, 1.1), wsX - 2.5, 4.55, wsZ - 2.2);
  pushTransformed(wsIron, new THREE.CylinderGeometry(0.04, 0.04, 2.4, 10), wsX - 2.5, 3.1, wsZ - 2.2);
  pushTransformed(wsIron, new THREE.TorusGeometry(0.22, 0.05, 10, 20, Math.PI * 1.4), wsX - 2.5, 1.78, wsZ - 2.2, 0, 0, Math.PI * 0.8);

  // Wrecked Abandoned Pickup Truck on Blocks
  const trX = -39.5;
  const trZ = -2.2;
  const trRot = 0.28;
  pushTransformed(wsConcrete, new THREE.BoxGeometry(0.55, 0.35, 0.45), trX - 1.4, 0.35, trZ - 0.8, 0, trRot, 0);
  pushTransformed(wsConcrete, new THREE.BoxGeometry(0.55, 0.35, 0.45), trX + 1.4, 0.35, trZ + 0.8, 0, trRot, 0);
  pushTransformed(wsIron, new THREE.BoxGeometry(4.6, 0.24, 1.55), trX, 0.65, trZ, 0, trRot, 0);
  pushTransformed(wsOchre, new THREE.BoxGeometry(1.75, 0.72, 1.82), trX + 1.45, 1.05, trZ - 0.42, 0, trRot, 0);
  pushTransformed(wsOchre, new THREE.BoxGeometry(1.55, 1.15, 1.86), trX - 0.1, 1.45, trZ + 0.03, 0, trRot, 0);
  pushTransformed(wsOchre, new THREE.BoxGeometry(2.2, 0.58, 1.9), trX - 1.85, 1.05, trZ + 0.54, 0, trRot, 0);
  pushTransformed(wsGlass, new THREE.PlaneGeometry(1.6, 0.62), trX + 0.65, 1.68, trZ - 0.18, -0.35, trRot + Math.PI / 2, 0);
  const tireGeo = new THREE.CylinderGeometry(0.46, 0.46, 0.32, 22);
  tireGeo.rotateX(Math.PI / 2);
  for (const [lx, lz] of [[-1.55, -0.95], [-1.55, 0.95], [1.45, -0.95], [1.45, 0.95]]) {
    const wxw = trX + lx * Math.cos(trRot) - lz * Math.sin(trRot);
    const wzw = trZ + lx * Math.sin(trRot) + lz * Math.cos(trRot);
    pushTransformed(wsIron, tireGeo, wxw, 0.56, wzw, 0, trRot, 0);
  }
  tireGeo.dispose();
  addBoxObstacle(trX, trZ, 4.9, 2.3, trRot);

  // Heavy Industrial Lathe & Workbench
  pushTransformed(wsIron, new THREE.BoxGeometry(2.8, 0.95, 1.2), -46.5, 0.65, 4.6);
  pushTransformed(wsCorrugated, new THREE.CylinderGeometry(0.45, 0.45, 1.4, 20), -47.0, 1.45, 4.6, 0, 0, Math.PI / 2);
  pushTransformed(wsIron, new THREE.CylinderGeometry(0.38, 0.38, 0.14, 24), -45.6, 1.45, 4.6, 0, 0, Math.PI / 2);
  pushTransformed(wsIron, new THREE.CylinderGeometry(0.08, 0.08, 2.6, 12), -47.3, 2.5, 4.6);
  addBoxObstacle(-46.5, 4.6, 3.0, 1.5);

  pushTransformed(wsWood, new THREE.BoxGeometry(3.4, 0.12, 1.05), -44.0, 1.05, -7.2);
  pushTransformed(wsIron, new THREE.BoxGeometry(0.1, 0.9, 0.9), -45.5, 0.6, -7.2);
  pushTransformed(wsIron, new THREE.BoxGeometry(0.1, 0.9, 0.9), -42.5, 0.6, -7.2);
  pushTransformed(wsIron, new THREE.BoxGeometry(0.32, 0.25, 0.28), -43.2, 1.22, -7.0);
  addBoxObstacle(-44.0, -7.2, 3.6, 1.3);

  for (const [sx, sz] of [[-35.0, 5.2], [-33.5, -5.6]]) {
    pushTransformed(wsWood, new THREE.CylinderGeometry(0.65, 0.65, 0.08, 22), sx, 0.22, sz);
    pushTransformed(wsWood, new THREE.CylinderGeometry(0.65, 0.65, 0.08, 22), sx, 0.96, sz);
    pushTransformed(wsIron, new THREE.CylinderGeometry(0.38, 0.38, 0.72, 18), sx, 0.59, sz);
    addCircleObstacle(sx, sz, 0.85);
  }

  // Smoldering Burn Barrel outside Workshop Entrance
  const burnX = -29.2;
  const burnZ = 7.8;
  pushTransformed(wsIron, new THREE.CylinderGeometry(0.42, 0.42, 1.05, 22, 1, true), burnX, 0.58, burnZ);
  addCircleObstacle(burnX, burnZ, 0.65);

  const emberGlowMat = new THREE.MeshBasicMaterial({ color: 0xff6b24 });
  const emberBed = new THREE.Mesh(new THREE.CylinderGeometry(0.36, 0.36, 0.12, 18), emberGlowMat);
  emberBed.position.set(burnX, 0.75, burnZ);
  scene.add(emberBed);

  const glowSpriteMat = new THREE.SpriteMaterial({
    map: tex.warmGlow,
    color: 0xffaa55,
    transparent: true,
    opacity: 0.78,
    blending: THREE.AdditiveBlending,
    depthWrite: false
  });
  const burnHalo = new THREE.Sprite(glowSpriteMat);
  burnHalo.position.set(burnX, 1.15, burnZ);
  burnHalo.scale.set(2.3, 2.3, 1);
  scene.add(burnHalo);

  const warmPoolMat = new THREE.MeshBasicMaterial({
    map: tex.warmGlow,
    color: 0xff8c38,
    transparent: true,
    opacity: 0.36,
    blending: THREE.AdditiveBlending,
    depthWrite: false,
    polygonOffset: true,
    polygonOffsetFactor: -1,
    polygonOffsetUnits: -1
  });
  const burnPool = new THREE.Mesh(new THREE.PlaneGeometry(7.2, 7.2), warmPoolMat);
  burnPool.rotation.x = -Math.PI / 2;
  burnPool.position.set(burnX, getTerrainHeight(burnX, burnZ) + 0.05, burnZ);
  scene.add(burnPool);

  // Warning Danger Sign outside Workshop
  pushTransformed(wsIron, new THREE.CylinderGeometry(0.05, 0.05, 2.4, 10), -28.0, 1.2, -9.2);
  pushTransformed(wsIron, new THREE.CylinderGeometry(0.05, 0.05, 2.4, 10), -26.2, 1.2, -9.2);
  const signMesh = new THREE.Mesh(
    new THREE.BoxGeometry(2.1, 1.05, 0.08),
    new THREE.MeshStandardMaterial({ map: tex.warningSign, roughness: 0.55, metalness: 0.35 })
  );
  signMesh.position.set(-27.1, 1.9, -9.2);
  signMesh.rotation.y = 0.28;
  signMesh.castShadow = true;
  signMesh.matrixAutoUpdate = false;
  signMesh.updateMatrix();
  scene.add(signMesh);
  addCircleObstacle(-27.1, -9.2, 0.7);
  addProxyBox(-27.1, 1.9, -9.2, 2.1, 1.05, 0.15, 0.28);

  // Shipping Containers (West-South Yard, leaving North-West clear for the Undead House!)
  const addContainer = (cx, cz, rotY, mat) => {
    const grp = new THREE.Group();
    const body = new THREE.Mesh(new THREE.BoxGeometry(2.55, 2.75, 6.2), mat);
    body.position.y = 1.38;
    body.castShadow = true;
    body.receiveShadow = true;
    grp.add(body);
    for (const sx of [-1.26, 1.26]) {
      for (const sz of [-3.08, 3.08]) {
        const post = new THREE.Mesh(new THREE.BoxGeometry(0.14, 2.8, 0.14), darkIronMat);
        post.position.set(sx, 1.4, sz);
        grp.add(post);
      }
    }
    const cy = getTerrainHeight(cx, cz);
    grp.position.set(cx, cy, cz);
    grp.rotation.y = rotY;
    grp.matrixAutoUpdate = false;
    grp.updateMatrix();
    scene.add(grp);
    worldColliders.push(body);
    addBoxObstacle(cx, cz, 2.7, 6.3, rotY);
    addProxyBox(cx, cy + 1.38, cz, 2.6, 2.8, 6.2, rotY);
  };
  addContainer(-28.0, 16.5, -0.45, rustedSteelMat);
  addContainer(-53.5, 16.0, 1.2, ochreMetalMat);
  addContainer(-25.5, 10.5, 0.18, tealMetalMat);

  addProxyBox(wsX - 10.5, 1.85, wsZ - 5.4, 0.7, 3.6, 6.8);
  addProxyBox(wsX - 10.5, 1.85, wsZ + 5.4, 0.7, 3.6, 6.8);
  addProxyBox(wsX, 0.7, wsZ - 8.6, 21.4, 1.3, 0.65);
  addProxyBox(wsX - 8.5, 2.5, wsZ - 8.6, 4.2, 2.3, 0.65);
  addProxyBox(wsX, 2.5, wsZ - 8.6, 4.4, 2.3, 0.65);
  addProxyBox(wsX + 8.5, 2.5, wsZ - 8.6, 4.2, 2.3, 0.65);
  addProxyBox(wsX - 5.2, 1.45, wsZ + 8.6, 10.5, 2.8, 0.65);
  addProxyBox(wsX + 8.2, 0.8, wsZ + 8.6, 4.6, 1.5, 0.65);
  addProxyBox(wsX + 10.5, 1.85, wsZ - 6.8, 0.7, 3.6, 3.8);
  addProxyBox(wsX + 10.5, 1.85, wsZ + 6.8, 0.7, 3.6, 3.8);
  addProxyBox(trX, 1.2, trZ, 4.7, 1.7, 2.0, trRot);
  addProxyBox(-46.5, 1.1, 4.6, 2.9, 1.9, 1.3);
  addProxyBox(-44.0, 0.8, -7.2, 3.4, 1.1, 1.1);
  addProxyCyl(-35.0, 0.6, 5.2, 0.68, 0.9);
  addProxyCyl(-33.5, 0.6, -5.6, 0.68, 0.9);
  addProxyCyl(burnX, 0.6, burnZ, 0.45, 1.05);

  addMerged(wsConcrete, concreteMat);
  addMerged(wsIron, darkIronMat);
  addMerged(wsCorrugated, rustedSteelMat);
  addMerged(wsOchre, ochreMetalMat);
  addMerged(wsWood, woodMat);
  addMerged(wsGlass, glassMat, false, false);

  // =========================================================
  // 5. ZONE 2: ANCIENT TEMPLE TERRACE, MOONSTONE STAIRS & LANTERNS
  // =========================================================
  const tpStone = [];
  const tpGold = [];
  const tpBaseY = 1.25;

  // Raised Carved Stone Terrace (x: 28..62, z: -22..22)
  pushTransformed(tpStone, new THREE.BoxGeometry(34, 1.35, 44), 45, 0.62, 0);
  pushTransformed(tpStone, new THREE.BoxGeometry(0.6, 0.35, 17.5), 28.1, tpBaseY + 0.15, -13.2);
  pushTransformed(tpStone, new THREE.BoxGeometry(0.6, 0.35, 17.5), 28.1, tpBaseY + 0.15, 13.2);
  addBoxObstacle(28.1, -13.2, 0.9, 17.5);
  addBoxObstacle(28.1, 13.2, 0.9, 17.5);

  // Walkable Carved Stone Steps
  const numSteps = 8;
  for (let s = 0; s < numSteps; s++) {
    const stepH = ((s + 1) / numSteps) * tpBaseY;
    const stepX = 21.6 + s * 0.8;
    pushTransformed(tpStone, new THREE.BoxGeometry(0.92, stepH + 0.1, 8.8), stepX, stepH * 0.5 - 0.04, 0);
  }

  // Semicircular Moonstone (Sandakada Pahana) at foot of steps
  pushTransformed(tpStone, new THREE.CylinderGeometry(2.6, 2.75, 0.14, 36, 1, false, -Math.PI / 2, Math.PI), 21.3, 0.05, 0, 0, Math.PI, 0);

  const balustradeShape = new THREE.Shape();
  balustradeShape.moveTo(0, 0);
  balustradeShape.lineTo(6.6, 0);
  balustradeShape.lineTo(6.6, 2.15);
  balustradeShape.bezierCurveTo(4.8, 2.1, 3.2, 1.25, 0.5, 0.85);
  balustradeShape.quadraticCurveTo(-0.2, 0.65, 0, 0);
  const balGeo = new THREE.ExtrudeGeometry(balustradeShape, {
    depth: 0.45,
    bevelEnabled: true,
    bevelThickness: 0.06,
    bevelSize: 0.05,
    bevelSegments: 3
  });
  pushTransformed(tpStone, balGeo, 21.6, 0, -4.75);
  pushTransformed(tpStone, balGeo, 21.6, 0, 4.3);
  balGeo.dispose();
  addBoxObstacle(24.9, -4.55, 6.8, 0.8);
  addBoxObstacle(24.9, 4.55, 6.8, 0.8);

  for (const gz of [-4.55, 4.55]) {
    pushTransformed(tpStone, new THREE.BoxGeometry(0.65, 1.25, 0.55), 21.3, 0.62, gz);
    pushTransformed(tpStone, new THREE.SphereGeometry(0.32, 16, 12, 0, Math.PI * 2, 0, Math.PI * 0.65), 21.3, 1.24, gz);
    addCircleObstacle(21.3, gz, 0.6);
  }

  // Carved Stone Lotus Pedestal on Terrace for the Real Buddha Statue GLB (at x = 35.5, z = 9.5)
  const buddhaTerraceX = 35.5;
  const buddhaTerraceZ = 9.5;
  pushTransformed(tpStone, new THREE.BoxGeometry(4.4, 0.48, 4.4), buddhaTerraceX, tpBaseY + 0.24, buddhaTerraceZ);
  pushTransformed(tpStone, new THREE.CylinderGeometry(1.75, 2.05, 0.42, 24), buddhaTerraceX, tpBaseY + 0.68, buddhaTerraceZ);
  const lotusPlinthGeo = new THREE.LatheGeometry([
    new THREE.Vector2(0, 0),
    new THREE.Vector2(1.42, 0.05),
    new THREE.Vector2(1.08, 0.22),
    new THREE.Vector2(1.36, 0.44),
    new THREE.Vector2(1.24, 0.52),
    new THREE.Vector2(0, 0.52)
  ], 28);
  pushTransformed(tpGold, lotusPlinthGeo, buddhaTerraceX, tpBaseY + 0.88, buddhaTerraceZ);
  addBoxObstacle(buddhaTerraceX, buddhaTerraceZ, 4.5, 4.5);
  addProxyBox(buddhaTerraceX, tpBaseY + 0.5, buddhaTerraceZ, 4.4, 1.1, 4.4);

  // Second Stone Lotus Pedestal inside North Ruin Sanctuary (at x = 0, z = -42.5)
  const northBuddhaX = 0;
  const northBuddhaZ = -42.5;
  const northBuddhaGroundY = getTerrainHeight(northBuddhaX, northBuddhaZ);
  pushTransformed(tpStone, new THREE.CylinderGeometry(2.15, 2.45, 0.55, 24), northBuddhaX, northBuddhaGroundY + 0.27, northBuddhaZ);
  pushTransformed(tpGold, lotusPlinthGeo, northBuddhaX, northBuddhaGroundY + 0.54, northBuddhaZ);
  lotusPlinthGeo.dispose();
  addCircleObstacle(northBuddhaX, northBuddhaZ, 2.4);
  addProxyCyl(northBuddhaX, northBuddhaGroundY + 0.45, northBuddhaZ, 2.3, 0.9);

  // Warm sanctuary glow pool beneath Terrace Buddha & Temple Courtyard
  const shrinePool = new THREE.Mesh(new THREE.PlaneGeometry(11.5, 11.5), warmPoolMat);
  shrinePool.rotation.x = -Math.PI / 2;
  shrinePool.position.set(buddhaTerraceX, tpBaseY + 0.06, buddhaTerraceZ);
  scene.add(shrinePool);

  // Carved Stone Lanterns (Pahan Kanu) along path to Temple Stairs & North Sanctuary Trail
  const lampHalos = [];
  const lanternCoords = [
    [15.5, -4.6], [15.5, 4.6], [19.8, -5.0], [19.8, 5.0],
    [-4.2, -25.0], [4.2, -25.0], [-4.4, -34.5], [4.4, -34.5],
    [-33.5, -10.2] // porch lantern outside Undead House
  ];
  for (const [lx, lz] of lanternCoords) {
    const ly = getTerrainHeight(lx, lz);
    pushTransformed(tpStone, new THREE.BoxGeometry(0.65, 0.25, 0.65), lx, ly + 0.12, lz);
    pushTransformed(tpStone, new THREE.CylinderGeometry(0.16, 0.22, 1.35, 14), lx, ly + 0.9, lz);
    pushTransformed(tpStone, new THREE.BoxGeometry(0.56, 0.52, 0.56), lx, ly + 1.82, lz);
    pushTransformed(tpStone, new THREE.ConeGeometry(0.48, 0.36, 4), lx, ly + 2.26, lz, 0, Math.PI / 4, 0);
    const lGlow = new THREE.Mesh(
      new THREE.BoxGeometry(0.28, 0.28, 0.28),
      new THREE.MeshBasicMaterial({ color: 0xffd27a })
    );
    lGlow.position.set(lx, ly + 1.82, lz);
    scene.add(lGlow);
    const lHalo = new THREE.Sprite(glowSpriteMat);
    lHalo.position.set(lx, ly + 1.84, lz);
    lHalo.scale.set(1.4, 1.4, 1);
    scene.add(lHalo);
    lampHalos.push(lHalo);
    addCircleObstacle(lx, lz, 0.45);
    addProxyBox(lx, ly + 1.1, lz, 0.65, 2.2, 0.65);
  }

  addProxyBox(45, 0.62, 0, 34, 1.35, 44);
  addProxyBox(24.8, 0.58, 0, 6.4, 1.15, 8.8);

  addMerged(tpStone, templeStoneMat);
  addMerged(tpGold, goldMat);

  // =========================================================
  // 6. CROSSROADS TACTICAL COVER & MOSSY GRANITE BOULDERS (ගල්)
  // =========================================================
  const coverWood = [];
  const coverStone = [];
  const crateSpots = [
    [-10.5, -5.5, 0.4], [-9.2, -5.8, -0.2], [9.5, 6.2, 0.5], [11.2, -6.5, -0.35],
    [-6.5, 11.2, 0.2], [6.8, -11.5, 0.7]
  ];
  for (const [cx, cz, ry] of crateSpots) {
    const cy = getTerrainHeight(cx, cz);
    pushTransformed(coverWood, new THREE.BoxGeometry(1.45, 1.3, 1.45), cx, cy + 0.65, cz, 0, ry, 0);
    addBoxObstacle(cx, cz, 1.55, 1.55, ry);
    addProxyBox(cx, cy + 0.65, cz, 1.45, 1.3, 1.45, ry);
  }
  const barrierSpots = [
    [-14.5, 4.8, 1.35], [13.5, 2.2, 1.42], [2.5, 15.5, 0.15], [-3.2, -16.5, -0.18]
  ];
  for (const [bx, bz, ry] of barrierSpots) {
    const by = getTerrainHeight(bx, bz);
    pushTransformed(coverStone, new THREE.BoxGeometry(3.4, 1.15, 0.85), bx, by + 0.56, bz, 0, ry, 0);
    addBoxObstacle(bx, bz, 3.5, 0.95, ry);
    addProxyBox(bx, by + 0.56, bz, 3.4, 1.15, 0.85, ry);
  }
  addMerged(coverWood, woodMat);
  addMerged(coverStone, concreteMat);

  const rng = seededRand(2026);
  const dummy = new THREE.Object3D();
  const cTint = new THREE.Color();

  // Instanced Mossy Granite Boulders across forest ridges, ruins, & clearings
  const boulderGeo = createSmoothBoulderGeometry();
  const boulderCount = 44;
  const boulderMesh = new THREE.InstancedMesh(boulderGeo, templeStoneMat, boulderCount);
  boulderMesh.castShadow = false;
  boulderMesh.receiveShadow = true;

  let bIdx = 0;
  for (let attempt = 0; attempt < 340 && bIdx < boulderCount; attempt++) {
    const ang = rng() * Math.PI * 2;
    const dist = 15 + rng() * 68;
    const bx = Math.cos(ang) * dist;
    const bz = Math.sin(ang) * dist;
    if (Math.abs(bz) < 6.4 && bx > -32 && bx < 29) continue;
    if (Math.abs(bx) < 6.0 && Math.abs(bz) < 46) continue;
    if (bx > -58 && bx < -20 && Math.abs(bz) < 23) continue;
    if (bx > 21 && bx < 64 && Math.abs(bz) < 24) continue;
    if (Math.hypot(bx + 24, bz - 33) < 6.5) continue;

    const by = getTerrainHeight(bx, bz);
    const sx = 0.72 + rng() * 1.45;
    const sy = 0.58 + rng() * 1.15;
    const sz = 0.72 + rng() * 1.45;
    dummy.position.set(bx, by + sy * 0.28, bz);
    dummy.rotation.set(rng() * 0.35, rng() * Math.PI * 2, rng() * 0.35);
    dummy.scale.set(sx, sy, sz);
    dummy.updateMatrix();
    boulderMesh.setMatrixAt(bIdx, dummy.matrix);

    cTint.setRGB(0.68 + rng() * 0.28, 0.72 + rng() * 0.26, 0.64 + rng() * 0.26);
    boulderMesh.setColorAt(bIdx, cTint);
    addCircleObstacle(bx, bz, Math.max(sx, sz) * 0.85);
    addProxyBox(bx, by + sy * 0.28, bz, sx * 1.55, sy * 1.2, sz * 1.55);
    bIdx++;
  }
  boulderMesh.count = bIdx;
  boulderMesh.instanceMatrix.needsUpdate = true;
  if (boulderMesh.instanceColor) boulderMesh.instanceColor.needsUpdate = true;
  boulderMesh.computeBoundingSphere();
  boulderMesh.matrixAutoUpdate = false;
  boulderMesh.updateMatrix();
  scene.add(boulderMesh);
  worldColliders.push(boulderMesh);

  // =========================================================
  // 7. PRE-BAKED CANOPY SHADOWS & SHARED WIND UNIFORM
  // =========================================================
  const windUniform = { uTime: { value: 0 }, uCamPos: { value: new THREE.Vector3() } };
  animatedShaderUniforms.push(windUniform);

  const canopyGeo = new THREE.PlaneGeometry(1, 1);
  canopyGeo.rotateX(-Math.PI / 2);
  const canopyMat = new THREE.MeshBasicMaterial({
    map: tex.canopyShadow,
    transparent: true,
    depthWrite: false,
    polygonOffset: true,
    polygonOffsetFactor: -2,
    polygonOffsetUnits: -2
  });

  // =========================================================
  // 8. LIBRARY 3D ASSET LOADER & REBUILT ENVIRONMENT BUILDER
  // =========================================================
  const PROPS_LIB = {
    temple: './library/props/Stylized_Low_Poly_Ancient_Temple___Game_Ready_with_LODs/temple.glb',
    undeadHouse: './library/props/RTS_Undead_House_Lv2/rts_undead_house_lv2_proto_series.glb',
    buddha: './library/props/STATUE_OF_BUDDHA/theappxr_Statua_Budda_NODRACO_standard.glb',
    spaceship: './library/props/Low/low_poly_sci_fi_spaceship.glb',
    treeFan1: './library/props/FantasyAssets/fantasyassets_vol3_trees_and_bushes_1.glb',
    treeFan2: './library/props/FantasyAssets/fantasyassets_vol3_trees_and_bushes_2.glb',
    treeFan3: './library/props/FantasyAssets/fantasyassets_vol3_trees_and_bushes_3.glb',
    bushFan5: './library/props/FantasyAssets/fantasyassets_vol3_trees_and_bushes_5.glb',
    bushFan6: './library/props/FantasyAssets/fantasyassets_vol3_trees_and_bushes_6.glb',
    treePoplar: './library/props/Fall_Grijze_Populier_Tree_2K/fall_grijze_populier_tree_2k.glb',
    treePineScan: './library/props/Lowpoly_Scan_Trees_Pack_Part_2__Pine_w__Graffiti/lowpoly_scan_trees_pack_part_2_pine_w_graffiti.glb',
    treesWeb6: './library/props/Low_poly_trees__flowers_and_grass/low_poly_trees_flowers_and_grass_web_6.glb',
    treeFree1: './library/props/Low_Poly_Trees_Free/low_poly_trees_free_1.glb',
    treeFree2: './library/props/Low_Poly_Trees_Free/low_poly_trees_free_2.glb',
    treeFree3: './library/props/Low_Poly_Trees_Free/low_poly_trees_free_3.glb',
    treeStump: './library/props/Tree_Stump/tree_stump.glb',
    fallenLog: './library/props/Grassland_African_Tree_Log_Wood_Medium_03/grassland_african_tree_log_wood_medium_03_wkfpfaz_low.glb',
    fallenBranch: './library/props/Old_Tree_Branch/old_tree_branch_wdyheh3bw_mid.glb',
    flowersWeb3: './library/props/Low_poly_trees__flowers_and_grass/low_poly_trees_flowers_and_grass_web_3.glb',
    plantWeb1: './library/props/Low_poly_trees__flowers_and_grass/low_poly_trees_flowers_and_grass_web_1.glb',
    plantWeb2: './library/props/Low_poly_trees__flowers_and_grass/low_poly_trees_flowers_and_grass_web_2.glb',
    bushWeb4: './library/props/Low_poly_trees__flowers_and_grass/low_poly_trees_flowers_and_grass_web_4.glb',
    bushWeb5: './library/props/Low_poly_trees__flowers_and_grass/low_poly_trees_flowers_and_grass_web_5.glb',
    grass1: './library/props/Realistic_Grass_Pack_For_Games_Free/realistic_grass_pack_for_games_free_1.glb',
    grass5: './library/props/Realistic_Grass_Pack_For_Games_Free/realistic_grass_pack_for_games_free_5.glb',
    grass7: './library/props/Realistic_Grass_Pack_For_Games_Free/realistic_grass_pack_for_games_free_7.glb'
  };

  const libMaxAniso = Math.min(renderer.capabilities.getMaxAnisotropy(), 4);

  function capTextureResolution(texObj, maxDim) {
    if (!texObj || !texObj.image || !maxDim) return;
    if (texObj._cappedDim && texObj._cappedDim <= maxDim) return;
    const img = texObj.image;
    const w = img.width || img.naturalWidth || 0;
    const h = img.height || img.naturalHeight || 0;
    if (w <= maxDim && h <= maxDim) {
      texObj._cappedDim = maxDim;
      return;
    }
    const scale = maxDim / Math.max(w, h);
    const nw = Math.max(16, Math.round(w * scale));
    const nh = Math.max(16, Math.round(h * scale));
    const c = document.createElement('canvas');
    c.width = nw;
    c.height = nh;
    c.getContext('2d').drawImage(img, 0, 0, nw, nh);
    texObj.image = c;
    texObj.needsUpdate = true;
    texObj._cappedDim = maxDim;
  }

  function sanitizeMaterial(origMat, opts = {}) {
    const nameHint = (origMat.name || '').toLowerCase();
    const isAlphaBotanical =
      opts.isFoliage ||
      origMat.transparent ||
      origMat.alphaTest > 0 ||
      /leaf|leaves|branch|foliage|bush|grass|wheat|daisy|daffodil|flower|needles|plant/.test(nameHint);

    const maxTexDim = opts.maxTexDim || (isAlphaBotanical ? 256 : 512);

    // Use ultra-fast Lambert shader for foliage, grass, flowers, and lightweight canopies (3-4x less fragment ALU!)
    let mat;
    if (opts.useLambert || (isAlphaBotanical && !opts.keepOpaque)) {
      mat = new THREE.MeshLambertMaterial({
        color: origMat.color ? origMat.color.clone() : new THREE.Color(0xffffff),
        map: origMat.map || null,
        vertexColors: !!origMat.vertexColors
      });
      if (mat.map) {
        capTextureResolution(mat.map, maxTexDim);
        mat.map.colorSpace = THREE.SRGBColorSpace;
        mat.map.anisotropy = libMaxAniso;
      }
      if (!opts.keepOpaque) {
        mat.transparent = false;
        mat.alphaTest = opts.alphaTest !== undefined ? opts.alphaTest : 0.45;
        mat.depthWrite = true;
        mat.side = THREE.DoubleSide;
      }
    } else {
      mat = origMat.clone();
      if (mat.map) {
        capTextureResolution(mat.map, maxTexDim);
        mat.map.colorSpace = THREE.SRGBColorSpace;
        mat.map.anisotropy = libMaxAniso;
      }
      if (mat.emissiveMap) mat.emissiveMap.colorSpace = THREE.SRGBColorSpace;
      if (opts.stripDetailMaps) {
        mat.normalMap = null;
        mat.roughnessMap = null;
        mat.metalnessMap = null;
        mat.aoMap = null;
      } else {
        if (mat.normalMap) capTextureResolution(mat.normalMap, maxTexDim);
        if (mat.roughnessMap) capTextureResolution(mat.roughnessMap, maxTexDim);
      }
      mat.envMapIntensity = opts.envMapIntensity !== undefined ? opts.envMapIntensity : 0;
      if (typeof mat.roughness === 'number') {
        mat.roughness = Math.max(opts.minRoughness !== undefined ? opts.minRoughness : 0.62, mat.roughness);
      }
      if (typeof mat.metalness === 'number' && !opts.allowMetal) {
        mat.metalness = Math.min(0.15, mat.metalness);
      }
    }

    const useWind = opts.windAmp > 0 && isAlphaBotanical;
    const cullDist = opts.cullDist || 0;
    if (useWind || cullDist > 0) {
      const amp = useWind ? opts.windAmp : 0;
      const freq = opts.windFreq || 2.15;
      const baseY = opts.windBaseY !== undefined ? opts.windBaseY : 0.05;
      const heightInv = 1.0 / Math.max(0.25, opts.windHeightSpan || 0.72);
      const fadeStart = Math.max(8, cullDist - 8);
      const cacheKey = `dz_fol_${useWind ? 'w' : 's'}_${cullDist}`;
      mat.customProgramCacheKey = () => cacheKey;
      mat.onBeforeCompile = (shader) => {
        shader.uniforms.uTime = windUniform.uTime;
        shader.uniforms.uCamPos = windUniform.uCamPos;
        shader.vertexShader = 'uniform float uTime;\nuniform vec3 uCamPos;\n' + shader.vertexShader;
        shader.vertexShader = shader.vertexShader.replace(
          '#include <begin_vertex>',
          `
          #include <begin_vertex>
          #ifdef USE_INSTANCING
          vec4 dzWp = instanceMatrix * vec4(0.0, 0.0, 0.0, 1.0);
          #else
          vec4 dzWp = modelMatrix * vec4(0.0, 0.0, 0.0, 1.0);
          #endif
          ${
            useWind
              ? `
          float dzMask = clamp((transformed.y - ${baseY.toFixed(3)}) * ${heightInv.toFixed(3)}, 0.0, 1.0);
          transformed.x += sin(uTime * ${freq.toFixed(3)} + dzWp.x * 0.34 + dzWp.z * 0.28) * ${amp.toFixed(3)} * dzMask;
          transformed.z += cos(uTime * ${(freq * 0.82).toFixed(3)} + dzWp.z * 0.37) * ${(amp * 0.65).toFixed(3)} * dzMask;
          `
              : ''
          }
          ${
            cullDist > 0
              ? `
          float dzDist = length(dzWp.xz - uCamPos.xz);
          float dzDistFade = 1.0 - smoothstep(${fadeStart.toFixed(1)}, ${cullDist.toFixed(1)}, dzDist);
          transformed *= dzDistFade;
          `
              : ''
          }
          `
        );
      };
    }

    return mat;
  }

  // Extract static meshes from a GLTF root (or filtered subset of nodes), normalize XZ center & ground minY = 0
  function extractNormalizedAsset(rootObj, opts = {}) {
    rootObj.updateMatrixWorld(true);
    const meshes = [];
    rootObj.traverse((ch) => {
      if (!ch.isMesh || !ch.geometry) return;
      if (opts.filter && !opts.filter(ch)) return;
      meshes.push(ch);
    });
    if (!meshes.length) return null;

    const rawEntries = [];
    const box = new THREE.Box3();
    for (const m of meshes) {
      const geo = m.geometry.clone();
      geo.applyMatrix4(m.matrixWorld);
      if (!geo.attributes.normal) geo.computeVertexNormals();
      geo.computeBoundingBox();
      box.union(geo.boundingBox);
      rawEntries.push({ geo, mat: m.material });
    }

    const size = box.getSize(new THREE.Vector3());
    const cx = (box.min.x + box.max.x) * 0.5;
    const cz = (box.min.z + box.max.z) * 0.5;
    const minY = box.min.y;

    let scale = 1;
    if (opts.targetHeight) {
      scale = opts.targetHeight / Math.max(0.001, size.y);
    } else if (opts.targetLength) {
      scale = opts.targetLength / Math.max(0.001, Math.max(size.x, size.z));
    }

    // Group by source material so multi-instance calls stay compact while preserving multi-material meshes
    const matCache = new Map();
    const parts = [];
    for (const entry of rawEntries) {
      entry.geo.translate(-cx, -minY, -cz);
      if (scale !== 1) entry.geo.scale(scale, scale, scale);
      entry.geo.computeBoundingBox();
      entry.geo.computeBoundingSphere();

      let cleanMat;
      if (Array.isArray(entry.mat)) {
        cleanMat = entry.mat.map((mt) => {
          if (!matCache.has(mt)) matCache.set(mt, sanitizeMaterial(mt, opts));
          return matCache.get(mt);
        });
      } else {
        if (!matCache.has(entry.mat)) matCache.set(entry.mat, sanitizeMaterial(entry.mat, opts));
        cleanMat = matCache.get(entry.mat);
      }
      parts.push({ geo: entry.geo, mat: cleanMat });
    }

    const normSize = new THREE.Vector3(size.x * scale, size.y * scale, size.z * scale);
    return { parts, size: normSize };
  }

  function spawnInstancedAsset(asset, transforms, opts = {}) {
    if (!asset || !transforms.length) return;
    const { parts } = asset;
    const mat4 = new THREE.Matrix4();

    // 2x2 Spatial Quadrant Chunking lets Three.js frustum-cull 50-75% of forest/grass automatically!
    const buckets = (opts.chunked && transforms.length >= 16)
      ? [[], [], [], []]
      : [transforms];
    if (buckets.length === 4) {
      for (let i = 0; i < transforms.length; i++) {
        const t = transforms[i];
        const qIdx = (t.pos.x >= 0 ? 1 : 0) + (t.pos.z >= 0 ? 2 : 0);
        buckets[qIdx].push(t);
      }
    }

    const rOrder = opts.renderOrder !== undefined ? opts.renderOrder : 0;
    for (const bucket of buckets) {
      if (!bucket.length) continue;
      for (const part of parts) {
        const inst = new THREE.InstancedMesh(part.geo, part.mat, bucket.length);
        inst.castShadow = !!opts.castShadow && !isSoftwareGl;
        inst.receiveShadow = opts.receiveShadow !== undefined ? opts.receiveShadow : true;
        if (rOrder !== 0) inst.renderOrder = rOrder;
        for (let i = 0; i < bucket.length; i++) {
          const t = bucket[i];
          mat4.compose(t.pos, t.quat, t.scale);
          inst.setMatrixAt(i, mat4);
          if (t.color) inst.setColorAt(i, t.color);
        }
        inst.instanceMatrix.needsUpdate = true;
        if (inst.instanceColor) inst.instanceColor.needsUpdate = true;
        inst.computeBoundingSphere();
        inst.matrixAutoUpdate = false;
        inst.updateMatrix();
        scene.add(inst);
        if (opts.collider) worldColliders.push(inst);
      }
    }
  }

  function spawnSingleAsset(asset, x, y, z, rotY = 0, scaleMul = 1.0, opts = {}) {
    if (!asset) return null;
    const grp = new THREE.Group();
    for (const part of asset.parts) {
      const m = new THREE.Mesh(part.geo, part.mat);
      m.castShadow = opts.castShadow !== undefined ? (opts.castShadow && !isSoftwareGl) : false;
      m.receiveShadow = opts.receiveShadow !== undefined ? opts.receiveShadow : true;
      grp.add(m);
    }
    grp.position.set(x, y, z);
    grp.rotation.set(opts.rotX || 0, rotY, opts.rotZ || 0);
    grp.scale.setScalar(scaleMul);
    grp.matrixAutoUpdate = false;
    grp.updateMatrix();
    scene.add(grp);
    if (opts.collider !== false) worldColliders.push(grp);
    return grp;
  }

  async function loadLibraryAssets(gltfLoader, onProgress) {
    const entries = Object.entries(PROPS_LIB);
    const loaded = {};
    const prog = new Array(entries.length).fill(0);

    const emitProgress = () => {
      if (!onProgress) return;
      const sum = prog.reduce((a, b) => a + b, 0);
      onProgress(sum / entries.length);
    };

    await Promise.all(
      entries.map(([key, url], idx) =>
        new Promise((resolve) => {
          gltfLoader.load(
            url,
            (gltf) => {
              loaded[key] = gltf;
              prog[idx] = 1;
              emitProgress();
              resolve();
            },
            (xhr) => {
              if (xhr && xhr.lengthComputable && xhr.total > 0) {
                prog[idx] = Math.min(0.98, xhr.loaded / xhr.total);
                emitProgress();
              }
            },
            (err) => {
              console.warn(`Skipped optional prop ${key}:`, err?.message || err);
              prog[idx] = 1;
              emitProgress();
              resolve();
            }
          );
        })
      )
    );

    const makeTransform = (x, y, z, rx, ry, rz, sx, sy, sz, color = null) => ({
      pos: new THREE.Vector3(x, y, z),
      quat: new THREE.Quaternion().setFromEuler(new THREE.Euler(rx, ry, rz)),
      scale: new THREE.Vector3(sx, sy, sz),
      color
    });

    // ---------------------------------------------------------
    // A. HERO BUILDINGS & STATUES (Temple, Buddha, Undead House, Spaceship)
    // ---------------------------------------------------------
    // 1. Ancient Temple (LOD0 'Templa' only) on East Terrace
    if (loaded.temple) {
      const templeAsset = extractNormalizedAsset(loaded.temple.scene, {
        filter: (ch) => ch.name === 'Templa' || (ch.parent && ch.parent.name === 'Templa'),
        targetHeight: 9.8,
        keepOpaque: true,
        minRoughness: 0.72,
        maxTexDim: 1024
      });
      if (templeAsset) {
        const tx = 49.0;
        const tz = -4.5;
        spawnSingleAsset(templeAsset, tx, tpBaseY + 0.02, tz, -Math.PI * 0.5, 1.0, { castShadow: true });
        const bw = Math.max(templeAsset.size.x, 5.5);
        const bd = Math.max(templeAsset.size.z, 5.5);
        addBoxObstacle(tx, tz, bw * 0.88, bd * 0.88);
        addProxyBox(tx, tpBaseY + templeAsset.size.y * 0.5, tz, bw * 0.88, templeAsset.size.y, bd * 0.88);
      }
    }

    // 2. Sacred Buddha Statues (East Terrace Sanctuary + North Ancient Ruin Circle) — Completely Open & Unobstructed!
    if (loaded.buddha) {
      const buddhaAsset = extractNormalizedAsset(loaded.buddha.scene, {
        targetHeight: 4.5,
        keepOpaque: true,
        minRoughness: 0.62,
        envMapIntensity: 0.32,
        maxTexDim: 1024
      });
      if (buddhaAsset) {
        // East Terrace Buddha atop carved lotus plinth (y = tpBaseY + 1.36) — clear open daylight silhouette
        spawnSingleAsset(buddhaAsset, buddhaTerraceX, tpBaseY + 1.36, buddhaTerraceZ, -Math.PI * 0.62, 1.0, { castShadow: false });
        addProxyCyl(buddhaTerraceX, tpBaseY + 3.2, buddhaTerraceZ, 1.65, 4.2);

        // North Sanctuary Guardian Buddha atop north lotus plinth
        spawnSingleAsset(buddhaAsset, northBuddhaX, northBuddhaGroundY + 1.02, northBuddhaZ, 0, 0.84, { castShadow: false });
        addProxyCyl(northBuddhaX, northBuddhaGroundY + 2.6, northBuddhaZ, 1.35, 3.6);
      }
    }

    // 3. Haunted / Undead Outpost House (SkinnedMesh root -> wrap cleanly in normalized Group)
    if (loaded.undeadHouse) {
      const houseScene = loaded.undeadHouse.scene;
      houseScene.updateMatrixWorld(true);
      houseScene.traverse((ch) => {
        if (ch.isMesh && ch.material) {
          ch.material = sanitizeMaterial(ch.material, { keepOpaque: true, minRoughness: 0.72, maxTexDim: 1024 });
          ch.castShadow = !isSoftwareGl;
          ch.receiveShadow = true;
        }
      });
      const hBox = new THREE.Box3().setFromObject(houseScene);
      const hSize = hBox.getSize(new THREE.Vector3());
      const hCenter = hBox.getCenter(new THREE.Vector3());
      const s = 7.4 / Math.max(0.1, hSize.y);
      const houseWrap = new THREE.Group();
      houseScene.scale.setScalar(s);
      houseScene.position.set(-hCenter.x * s, -hBox.min.y * s, -hCenter.z * s);
      houseWrap.add(houseScene);
      const hx = -41.5;
      const hz = -15.5;
      const hy = getTerrainHeight(hx, hz);
      houseWrap.position.set(hx, hy - 0.05, hz);
      houseWrap.rotation.y = 0.12;
      scene.add(houseWrap);
      worldColliders.push(houseWrap);
      const colW = hSize.x * s * 0.78;
      const colD = hSize.z * s * 0.76;
      addBoxObstacle(hx, hz, colW, colD, 0.12);
      addProxyBox(hx, hy + (hSize.y * s) * 0.48, hz, colW, hSize.y * s * 0.92, colD, 0.12);
    }

    // 4. Crashed Sci-Fi Spaceship Landmark (South-West Forest Clearing)
    if (loaded.spaceship) {
      const shipAsset = extractNormalizedAsset(loaded.spaceship.scene, {
        targetLength: 6.4,
        allowMetal: true,
        minRoughness: 0.42,
        envMapIntensity: 0.85,
        maxTexDim: 1024
      });
      if (shipAsset) {
        const sx = -24.0;
        const sz = 33.0;
        const sy = getTerrainHeight(sx, sz);
        spawnSingleAsset(shipAsset, sx, sy - 0.25, sz, 0.65, 1.0, { rotX: 0.18, rotZ: -0.22, castShadow: true });
        addBoxObstacle(sx, sz, 4.4, 6.2, 0.65);
        addProxyBox(sx, sy + 1.3, sz, 4.4, 2.8, 6.2, 0.65);
      }
    }

    // 5. Lightweight Modular Carved Stone Ruins & North Sanctuary Gateway (0 extra textures, ~320 tris!)
    {
      const ruinStoneGeos = [];
      const addRuinArch = (ax, az, ry, span = 4.6, archH = 5.4, broken = false) => {
        const gy = getTerrainHeight(ax, az);
        const c = Math.cos(ry);
        const s = Math.sin(ry);
        const lx = ax - c * span * 0.5;
        const lz = az + s * span * 0.5;
        const rx = ax + c * span * 0.5;
        const rz = az - s * span * 0.5;
        const hL = broken ? archH * 0.86 : archH;
        const hR = broken ? archH * 0.62 : archH;

        for (const [px, pz, ph] of [[lx, lz, hL], [rx, rz, hR]]) {
          pushTransformed(ruinStoneGeos, new THREE.BoxGeometry(1.15, 0.42, 1.15), px, gy + 0.21, pz, 0, ry, 0);
          pushTransformed(ruinStoneGeos, new THREE.BoxGeometry(0.76, ph, 0.76), px, gy + 0.42 + ph * 0.5, pz, 0, ry, 0);
          pushTransformed(ruinStoneGeos, new THREE.BoxGeometry(1.08, 0.34, 1.08), px, gy + 0.42 + ph + 0.16, pz, 0, ry, 0);
          addCircleObstacle(px, pz, 0.68);
          addProxyBox(px, gy + ph * 0.5, pz, 0.95, ph + 0.6, 0.95, ry);
        }
        if (!broken) {
          pushTransformed(ruinStoneGeos, new THREE.BoxGeometry(span + 1.4, 0.68, 0.92), ax, gy + archH + 0.86, az, 0, ry, 0);
          pushTransformed(ruinStoneGeos, new THREE.BoxGeometry(span * 0.66, 0.48, 0.78), ax, gy + archH + 1.42, az, 0, ry, 0);
        } else {
          // Broken jagged lintel stub over taller pillar
          const stubX = lx + c * span * 0.22;
          const stubZ = lz - s * span * 0.22;
          pushTransformed(ruinStoneGeos, new THREE.BoxGeometry(span * 0.55, 0.55, 0.84), stubX, gy + hL + 0.78, stubZ, 0, ry, -0.08);
        }
      };

      // North Sanctuary Entry Archway (open walkway down x=0) + 4 Ancient Ruin Pillar Pairs
      addRuinArch(0, -27.5, 0, 5.4, 5.6, false);
      addRuinArch(-8.8, -34.0, 1.15, 3.8, 4.5, true);
      addRuinArch(8.8, -34.0, -1.15, 3.8, 4.5, true);
      addRuinArch(-7.5, -44.2, 2.25, 3.6, 4.2, true);
      addRuinArch(7.5, -44.2, -2.25, 3.6, 4.2, true);

      // Flanking stone guard pillars beside North Buddha
      for (const px of [-4.2, 4.2]) {
        const py = getTerrainHeight(px, -40.8);
        pushTransformed(ruinStoneGeos, new THREE.BoxGeometry(0.95, 0.35, 0.95), px, py + 0.17, -40.8);
        pushTransformed(ruinStoneGeos, new THREE.CylinderGeometry(0.28, 0.34, 3.8, 8), px, py + 2.2, -40.8);
        addCircleObstacle(px, -40.8, 0.58);
        addProxyCyl(px, py + 2.0, -40.8, 0.45, 4.0);
      }

      // Perimeter Ruins on Terrace Corners (well away from Buddha at (35.5, 9.5)) & Woods
      addRuinArch(32.5, -16.5, 0.38, 3.8, 4.4, true);
      addRuinArch(57.0, 14.5, -0.82, 4.0, 4.6, true);
      addRuinArch(-16.5, 22.0, 0.72, 3.8, 4.2, true);
      addRuinArch(18.0, 26.0, -0.65, 3.8, 4.3, true);

      addMerged(ruinStoneGeos, templeStoneMat, !isSoftwareGl, true);
    }

    // ---------------------------------------------------------
    // B. INSTANCED FOREST TREES (High-FPS Triangle Budget: 90 Trees + Canopy Shadows)
    // ---------------------------------------------------------
    const heroTreeSpecies = [];
    const lightTreeSpecies = [];
    const registerTree = (gltf, opts, isHero = false) => {
      if (!gltf) return;
      const asset = extractNormalizedAsset(gltf.scene, {
        ...opts,
        isFoliage: false, // per-material name heuristic keeps bark opaque & alpha-tests foliage
        useLambert: true,
        stripDetailMaps: true,
        maxTexDim: isHero ? 512 : 384
      });
      if (asset) {
        const entry = { asset, transforms: [], weight: opts.weight || 1, trunkRadius: opts.trunkRadius || 0.55 };
        if (isHero) heroTreeSpecies.push(entry);
        else lightTreeSpecies.push(entry);
      }
    };

    // Cap 22k–25k hero scan trees to just 5 landmark placements (saves ~1.9M tris!)
    registerTree(loaded.treeFan1, { targetHeight: 9.2, weight: 2.0, trunkRadius: 0.62 }, true);
    registerTree(loaded.treeFan2, { targetHeight: 8.8, weight: 1.5, trunkRadius: 0.58 }, true);
    registerTree(loaded.treeFan3, { targetHeight: 9.0, weight: 1.5, trunkRadius: 0.60 }, true);
    registerTree(loaded.treePineScan, { targetHeight: 10.6, weight: 1.2, trunkRadius: 0.62 }, true);

    // Lightweight 500–2,600 tri forest canopy species for dense woods at 60 FPS
    registerTree(loaded.treePoplar, { targetHeight: 11.4, weight: 2.6, trunkRadius: 0.55 }, false);
    if (loaded.treesWeb6) {
      for (const [prefix, h, w] of [
        ['tree-stylized-01_', 8.6, 2.2],
        ['tree-stylized-04-green_', 9.6, 2.5],
        ['tree-stylized-05-autumn-brown_', 8.9, 1.8]
      ]) {
        const asset = extractNormalizedAsset(loaded.treesWeb6.scene, {
          filter: (ch) => ch.name.startsWith(prefix),
          targetHeight: h,
          useLambert: true,
          stripDetailMaps: true,
          maxTexDim: 384
        });
        if (asset) lightTreeSpecies.push({ asset, transforms: [], weight: w, trunkRadius: 0.52 });
      }
    }
    registerTree(loaded.treeFree1, { targetHeight: 8.8, weight: 1.5, trunkRadius: 0.5 }, false);
    registerTree(loaded.treeFree2, { targetHeight: 9.4, weight: 1.5, trunkRadius: 0.5 }, false);
    registerTree(loaded.treeFree3, { targetHeight: 8.6, weight: 1.4, trunkRadius: 0.5 }, false);

    const totalLightWeight = lightTreeSpecies.reduce((s, sp) => s + sp.weight, 0);
    const pickLightTreeSpecies = () => {
      let r = rng() * totalLightWeight;
      for (const sp of lightTreeSpecies) {
        r -= sp.weight;
        if (r <= 0) return sp;
      }
      return lightTreeSpecies[0];
    };

    const treeCoords = [];
    const totalTreeTarget = 90;
    const heroTreeCap = Math.min(5, heroTreeSpecies.length ? 5 : 0);
    if (lightTreeSpecies.length > 0 || heroTreeSpecies.length > 0) {
      for (let attempt = 0; attempt < 560 && treeCoords.length < totalTreeTarget; attempt++) {
        const ang = rng() * Math.PI * 2;
        const dist = 19 + rng() * 68;
        const tx = Math.cos(ang) * dist;
        const tz = Math.sin(ang) * dist;

        // Keep roads, trails, central clearing, workshop/house pad, temple terrace, north sanctuary, crash clearing open
        if (Math.abs(tz) < 6.8 && tx > -34 && tx < 30) continue;
        if (Math.abs(tx) < 6.5 && tz > -48 && tz < 30) continue;
        if (tx > -58 && tx < -20 && Math.abs(tz) < 25) continue;
        if (tx > 21 && tx < 65 && Math.abs(tz) < 24) continue;
        if (Math.hypot(tx, tz + 38) < 13.5) continue;
        if (Math.hypot(tx + 24, tz - 33) < 8.5) continue;

        let tooClose = false;
        for (const prev of treeCoords) {
          if ((prev.x - tx) ** 2 + (prev.z - tz) ** 2 < 38) {
            tooClose = true;
            break;
          }
        }
        if (tooClose) continue;

        const ty = getTerrainHeight(tx, tz);
        const sc = 0.86 + rng() * 0.52;
        const useHero = treeCoords.length < heroTreeCap && dist < 44 && heroTreeSpecies.length > 0;
        const sp = useHero
          ? heroTreeSpecies[treeCoords.length % heroTreeSpecies.length]
          : (lightTreeSpecies.length ? pickLightTreeSpecies() : heroTreeSpecies[0]);
        const rotY = rng() * Math.PI * 2;

        sp.transforms.push(
          makeTransform(
            tx,
            ty - 0.14,
            tz,
            (rng() - 0.5) * 0.05,
            rotY,
            (rng() - 0.5) * 0.05,
            sc,
            sc * (0.94 + rng() * 0.14),
            sc,
            new THREE.Color().setRGB(0.88 + rng() * 0.2, 0.88 + rng() * 0.2, 0.88 + rng() * 0.18)
          )
        );
        treeCoords.push({ x: tx, z: tz, y: ty, scale: sc });

        if (dist < 76) {
          addCircleObstacle(tx, tz, sp.trunkRadius * sc);
          addProxyCyl(tx, ty + 3.2 * sc, tz, sp.trunkRadius * sc * 0.9, 6.4 * sc);
        }
      }

      for (const sp of heroTreeSpecies) spawnInstancedAsset(sp.asset, sp.transforms, { collider: false, chunked: true, renderOrder: 2 });
      for (const sp of lightTreeSpecies) spawnInstancedAsset(sp.asset, sp.transforms, { collider: false, chunked: true, renderOrder: 2 });
    }

    // Dappled Canopy Ground Shadows under every placed tree (zero GPU shadow cost!)
    if (treeCoords.length > 0) {
      const canopyShadowMesh = new THREE.InstancedMesh(canopyGeo, canopyMat, treeCoords.length);
      const nVec = new THREE.Vector3();
      const upVec = new THREE.Vector3(0, 1, 0);
      for (let i = 0; i < treeCoords.length; i++) {
        const t = treeCoords[i];
        const hx = getTerrainHeight(t.x + 1.0, t.z);
        const hz = getTerrainHeight(t.x, t.z + 1.0);
        nVec.set(t.y - hx, 1.0, t.y - hz).normalize();
        dummy.position.set(t.x, t.y + 0.04, t.z);
        dummy.quaternion.setFromUnitVectors(upVec, nVec);
        dummy.rotateY(i * 1.1);
        const dia = (8.2 + (i % 3) * 1.3) * t.scale;
        dummy.scale.set(dia, 1, dia);
        dummy.updateMatrix();
        canopyShadowMesh.setMatrixAt(i, dummy.matrix);
      }
      canopyShadowMesh.instanceMatrix.needsUpdate = true;
      canopyShadowMesh.computeBoundingSphere();
      canopyShadowMesh.matrixAutoUpdate = false;
      canopyShadowMesh.updateMatrix();
      scene.add(canopyShadowMesh);
    }

    // ---------------------------------------------------------
    // C. BUSHES & SHRUBS (2 Hero Bushes + 44 Ultra-Light Shrubs)
    // ---------------------------------------------------------
    const heroBushes = [];
    const lightBushes = [];
    for (const [k, h, isHero] of [
      ['bushFan5', 1.85, true],
      ['bushFan6', 1.65, true],
      ['bushWeb4', 1.25, false],
      ['bushWeb5', 1.45, false]
    ]) {
      if (!loaded[k]) continue;
      const asset = extractNormalizedAsset(loaded[k].scene, {
        targetHeight: h,
        isFoliage: true,
        useLambert: true,
        stripDetailMaps: true,
        maxTexDim: 256
      });
      if (asset) (isHero ? heroBushes : lightBushes).push({ asset, transforms: [] });
    }
    if (lightBushes.length > 0 || heroBushes.length > 0) {
      let bushPlaced = 0;
      for (let i = 0; i < 64 && bushPlaced < 46; i++) {
        const ang = rng() * Math.PI * 2;
        const dist = 13 + rng() * 54;
        const bx = Math.cos(ang) * dist;
        const bz = Math.sin(ang) * dist;
        if (Math.abs(bz) < 5.6 && bx > -32 && bx < 28) continue;
        if (Math.abs(bx) < 5.4 && bz > -44 && bz < 28) continue;
        if (bx > -50 && bx < -30 && Math.abs(bz) < 9.5) continue;
        const by = getTerrainHeight(bx, bz);
        const sc = 0.92 + rng() * 0.62;
        const sp = (bushPlaced < 2 && heroBushes.length)
          ? heroBushes[bushPlaced % heroBushes.length]
          : (lightBushes.length ? lightBushes[bushPlaced % lightBushes.length] : heroBushes[0]);
        sp.transforms.push(
          makeTransform(bx, by - 0.06, bz, 0, rng() * Math.PI * 2, 0, sc, sc * (0.85 + rng() * 0.3), sc)
        );
        bushPlaced++;
      }
      for (const sp of heroBushes) spawnInstancedAsset(sp.asset, sp.transforms, { receiveShadow: false, renderOrder: 10 });
      for (const sp of lightBushes) spawnInstancedAsset(sp.asset, sp.transforms, { receiveShadow: false, chunked: true, renderOrder: 10 });
    }

    // ---------------------------------------------------------
    // D. FALLEN LOGS & BRANCHES (බිමට වැටුනු ගස් කදන්) — Slope-Aligned!
    // ---------------------------------------------------------
    const logAsset = loaded.fallenLog
      ? extractNormalizedAsset(loaded.fallenLog.scene, {
          targetLength: 3.6,
          keepOpaque: true,
          minRoughness: 0.85,
          maxTexDim: 512
        })
      : null;

    const branchAsset = loaded.fallenBranch
      ? extractNormalizedAsset(loaded.fallenBranch.scene, {
          targetLength: 2.3,
          keepOpaque: true,
          minRoughness: 0.86,
          maxTexDim: 512
        })
      : null;

    const stumpAsset = loaded.treeStump
      ? extractNormalizedAsset(loaded.treeStump.scene, {
          targetHeight: 1.05,
          keepOpaque: true,
          minRoughness: 0.88,
          maxTexDim: 512
        })
      : null;

    // Helper: place slope-aligned fallen log on ground with collision & bullet proxy
    const placeFallenLog = (asset, lx, lz, yaw, scale, addCoverCollision) => {
      if (!asset) return null;
      const halfSpan = Math.max(asset.size.x, asset.size.z) * scale * 0.42;
      const dx = Math.cos(yaw) * halfSpan;
      const dz = Math.sin(yaw) * halfSpan;
      const yA = getTerrainHeight(lx - dx, lz - dz);
      const yB = getTerrainHeight(lx + dx, lz + dz);
      const yMid = (yA + yB) * 0.5 - 0.07;
      const slopeTilt = Math.atan2(yB - yA, halfSpan * 2);
      const majorIsX = asset.size.x >= asset.size.z;
      const rx = majorIsX ? (rng() - 0.5) * 0.08 : -slopeTilt;
      const rz = majorIsX ? slopeTilt : (rng() - 0.5) * 0.08;

      const t = makeTransform(lx, yMid, lz, rx, yaw, rz, scale, scale, scale);
      if (addCoverCollision) {
        const bw = asset.size.x * scale * 0.88;
        const bd = asset.size.z * scale * 0.88;
        addBoxObstacle(lx, lz, Math.max(0.7, bw), Math.max(0.7, bd), yaw);
        addProxyBox(lx, yMid + asset.size.y * scale * 0.42, lz, bw, asset.size.y * scale * 0.85, bd, yaw);
      }
      return t;
    };

    if (logAsset) {
      const logTransforms = [];
      const curatedLogs = [
        { x: -13.5, z: -12.5, ry: 0.55, sc: 1.08 },
        { x: 14.5, z: -11.5, ry: -0.45, sc: 1.1 },
        { x: -14.0, z: 14.5, ry: -0.62, sc: 1.05 },
        { x: 15.0, z: 13.5, ry: 0.72, sc: 1.08 },
        { x: -8.5, z: -26.5, ry: 0.28, sc: 1.15 },
        { x: 9.2, z: -24.0, ry: -0.35, sc: 1.05 }
      ];
      for (const cl of curatedLogs) {
        const tr = placeFallenLog(logAsset, cl.x, cl.z, cl.ry, cl.sc, true);
        if (tr) logTransforms.push(tr);
      }
      for (let attempt = 0; attempt < 90 && logTransforms.length < 9; attempt++) {
        const ang = rng() * Math.PI * 2;
        const dist = 20 + rng() * 38;
        const lx = Math.cos(ang) * dist;
        const lz = Math.sin(ang) * dist;
        if (Math.abs(lz) < 6.5 && lx > -32 && lx < 28) continue;
        if (Math.abs(lx) < 6.5 && lz >= -45 && lz <= 28) continue;
        if (lx > -56 && lx < -22 && Math.abs(lz) < 22) continue;
        if (lx > 22 && lx < 64 && Math.abs(lz) < 23) continue;
        const tr = placeFallenLog(logAsset, lx, lz, rng() * Math.PI * 2, 0.9 + rng() * 0.35, true);
        if (tr) logTransforms.push(tr);
      }
      spawnInstancedAsset(logAsset, logTransforms, {});
    }

    if (branchAsset) {
      const branchTransforms = [];
      for (let attempt = 0; attempt < 120 && branchTransforms.length < 10; attempt++) {
        const ang = rng() * Math.PI * 2;
        const dist = 15 + rng() * 44;
        const bx = Math.cos(ang) * dist;
        const bz = Math.sin(ang) * dist;
        if (Math.abs(bz) < 5.5 && bx > -32 && bx < 28) continue;
        if (Math.abs(bx) < 5.5 && Math.abs(bz) < 42) continue;
        if (bx > -52 && bx < -30 && Math.abs(bz) < 10) continue;
        const tr = placeFallenLog(branchAsset, bx, bz, rng() * Math.PI * 2, 0.9 + rng() * 0.4, false);
        if (tr) branchTransforms.push(tr);
      }
      spawnInstancedAsset(branchAsset, branchTransforms, {});
    }

    // ---------------------------------------------------------
    // E. CUT TREE STUMPS (කපපු ගස් වල මුල කැලි): 4 Hero + 14 Fast Fluted Bark Stumps
    // ---------------------------------------------------------
    const heroStumps = [
      [-16.2, -10.5, 1.1], [16.8, -13.5, 1.05], [-16.5, 12.2, 1.0], [17.2, 11.2, 1.12]
    ];
    if (stumpAsset) {
      const stumpTransforms = [];
      for (const [sx, sz, sc] of heroStumps) {
        const sy = getTerrainHeight(sx, sz);
        stumpTransforms.push(makeTransform(sx, sy - 0.1, sz, 0, rng() * Math.PI * 2, 0, sc, sc, sc));
        addCircleObstacle(sx, sz, 0.75 * sc);
        addProxyCyl(sx, sy + 0.45 * sc, sz, 0.65 * sc, 1.0 * sc);
      }
      spawnInstancedAsset(stumpAsset, stumpTransforms, {});
    }
    // Lightweight fluted procedural stumps in outer clearings (~80 tris each!)
    {
      const fastStumpGeo = new THREE.CylinderGeometry(0.42, 0.68, 0.95, 9, 2);
      const fsPos = fastStumpGeo.attributes.position;
      for (let i = 0; i < fsPos.count; i++) {
        const px = fsPos.getX(i);
        const py = fsPos.getY(i);
        const pz = fsPos.getZ(i);
        if (py < -0.15) {
          const ang = Math.atan2(pz, px);
          const rootFlare = 1.0 + 0.25 * Math.sin(ang * 5);
          fsPos.setX(i, px * rootFlare);
          fsPos.setZ(i, pz * rootFlare);
        }
      }
      fastStumpGeo.computeVertexNormals();
      const fastStumpCoords = [
        [-22.5, -14.2, 1.08], [-32.0, -18.5, 1.0], [11.5, -26.5, 1.15], [-11.5, -24.5, 1.0]
      ];
      for (let attempt = 0; attempt < 120 && fastStumpCoords.length < 18; attempt++) {
        const ang = rng() * Math.PI * 2;
        const dist = 18 + rng() * 44;
        const sx = Math.cos(ang) * dist;
        const sz = Math.sin(ang) * dist;
        if (Math.abs(sz) < 6.0 && sx > -32 && sx < 28) continue;
        if (Math.abs(sx) < 6.0 && Math.abs(sz) < 42) continue;
        if (sx > -56 && sx < -22 && Math.abs(sz) < 22) continue;
        if (sx > 22 && sx < 64 && Math.abs(sz) < 23) continue;
        fastStumpCoords.push([sx, sz, 0.88 + rng() * 0.48]);
      }
      const fastStumpInst = new THREE.InstancedMesh(fastStumpGeo, woodMat, fastStumpCoords.length);
      fastStumpInst.castShadow = false;
      fastStumpInst.receiveShadow = true;
      for (let i = 0; i < fastStumpCoords.length; i++) {
        const [sx, sz, sc] = fastStumpCoords[i];
        const sy = getTerrainHeight(sx, sz);
        dummy.position.set(sx, sy + 0.36 * sc, sz);
        dummy.rotation.set(0, rng() * Math.PI * 2, 0);
        dummy.scale.set(sc, sc, sc);
        dummy.updateMatrix();
        fastStumpInst.setMatrixAt(i, dummy.matrix);
        addCircleObstacle(sx, sz, 0.72 * sc);
        addProxyCyl(sx, sy + 0.45 * sc, sz, 0.6 * sc, 0.95 * sc);
      }
      fastStumpInst.instanceMatrix.needsUpdate = true;
      fastStumpInst.computeBoundingSphere();
      fastStumpInst.matrixAutoUpdate = false;
      fastStumpInst.updateMatrix();
      scene.add(fastStumpInst);
    }

    // ---------------------------------------------------------
    // F. FLOWER PLANTS (මල් ගස් — Daisies, Daffodils & Clover Blooms)
    // ---------------------------------------------------------
    const flowerAssets = [];
    if (loaded.flowersWeb3) {
      for (const [prefix, h] of [
        ['daisy-flower-diffuse-02', 0.74],
        ['daffodil-flower-01', 0.68],
        ['daffodil-flower-02', 0.68],
        ['daisy-flower-diffuse-03', 0.64]
      ]) {
        const asset = extractNormalizedAsset(loaded.flowersWeb3.scene, {
          filter: (ch) => ch.name.startsWith(prefix),
          targetHeight: h,
          isFoliage: true,
          useLambert: true,
          stripDetailMaps: true,
          maxTexDim: 256,
          cullDist: 56
        });
        if (asset) flowerAssets.push({ asset, transforms: [] });
      }
    }
    for (const [pk, h] of [['plantWeb1', 0.56], ['plantWeb2', 0.52]]) {
      if (!loaded[pk]) continue;
      const asset = extractNormalizedAsset(loaded[pk].scene, {
        targetHeight: h,
        isFoliage: true,
        useLambert: true,
        stripDetailMaps: true,
        maxTexDim: 256,
        cullDist: 56
      });
      if (asset) flowerAssets.push({ asset, transforms: [] });
    }

    if (flowerAssets.length > 0) {
      const flowerHubs = [
        [20.2, -6.2], [20.2, 6.2], [17.0, -6.0], [17.0, 6.0],
        [33.0, 12.2], [38.5, 12.2], [33.0, 6.5],
        [-36.5, -10.5], [-46.2, -10.8],
        [-5.8, -26.5], [5.8, -26.5], [-6.2, -35.5], [6.2, -35.5]
      ];
      for (const [hx, hz] of flowerHubs) {
        for (let k = 0; k < 4; k++) {
          const fx = hx + (rng() - 0.5) * 3.2;
          const fz = hz + (rng() - 0.5) * 3.2;
          const fy = getTerrainHeight(fx, fz);
          const sc = 0.95 + rng() * 0.55;
          const sp = flowerAssets[(k + Math.floor(rng() * 4)) % flowerAssets.length];
          sp.transforms.push(makeTransform(fx, fy - 0.02, fz, 0, rng() * Math.PI * 2, 0, sc, sc, sc));
        }
      }
      let fCount = 0;
      for (let attempt = 0; attempt < 520 && fCount < 110; attempt++) {
        const ang = rng() * Math.PI * 2;
        const dist = 10.5 + rng() * 45;
        const fx = Math.cos(ang) * dist;
        const fz = Math.sin(ang) * dist;
        if (Math.abs(fz) < 4.5 && fx > -31 && fx < 23) continue;
        if (Math.abs(fx) < 4.5 && Math.abs(fz) < 27) continue;
        if (fx > -53 && fx < -31 && Math.abs(fz) < 10) continue;
        if (fx > 27.5 && fx < 62 && Math.abs(fz) < 22) continue;
        const fy = getTerrainHeight(fx, fz);
        const sc = 0.92 + rng() * 0.65;
        const sp = flowerAssets[fCount % flowerAssets.length];
        sp.transforms.push(makeTransform(fx, fy - 0.02, fz, 0, rng() * Math.PI * 2, 0, sc, sc, sc));
        fCount++;
      }
      for (const sp of flowerAssets) spawnInstancedAsset(sp.asset, sp.transforms, { receiveShadow: false, chunked: true, renderOrder: 10 });
    }

    // ---------------------------------------------------------
    // G. LUSH WIND-SWAYING GRASS (තනකොල) — 300 Chunked + GPU-Culled Tufts!
    // ---------------------------------------------------------
    const grassAssets = [];
    for (const [gk, h] of [
      ['grass1', 0.78],
      ['grass5', 0.74],
      ['grass7', 0.80]
    ]) {
      if (!loaded[gk]) continue;
      const asset = extractNormalizedAsset(loaded[gk].scene, {
        targetHeight: h,
        isFoliage: true,
        useLambert: true,
        stripDetailMaps: true,
        maxTexDim: 256,
        cullDist: 46,
        windAmp: 0.095,
        windFreq: 2.2,
        windBaseY: 0.05,
        windHeightSpan: 0.74
      });
      if (asset) grassAssets.push({ asset, transforms: [] });
    }

    if (grassAssets.length > 0) {
      let gCount = 0;
      const targetGrass = 300;
      for (let attempt = 0; attempt < 1100 && gCount < targetGrass; attempt++) {
        const ang = rng() * Math.PI * 2;
        const dist = 10.5 + rng() * 48;
        const gx = Math.cos(ang) * dist;
        const gz = Math.sin(ang) * dist;

        if (Math.abs(gz) < 4.5 && gx > -31 && gx < 23) continue;
        if (Math.abs(gx) < 4.5 && Math.abs(gz) < 27) continue;
        if (gx > -53 && gx < -31 && Math.abs(gz) < 10) continue;
        if (gx > -48 && gx < -35 && gz > -20 && gz < -10) continue;
        if (gx > 27.5 && gx < 62 && Math.abs(gz) < 22) continue;

        const gy = getTerrainHeight(gx, gz);
        const sc = 1.05 + rng() * 0.85;
        const sp = grassAssets[gCount % grassAssets.length];
        sp.transforms.push(
          makeTransform(
            gx,
            gy - 0.03,
            gz,
            (rng() - 0.5) * 0.12,
            rng() * Math.PI * 2,
            (rng() - 0.5) * 0.12,
            sc,
            sc * (0.85 + rng() * 0.45),
            sc,
            new THREE.Color().setRGB(0.84 + rng() * 0.24, 0.88 + rng() * 0.22, 0.8 + rng() * 0.22)
          )
        );
        gCount++;
      }
      for (const sp of grassAssets) spawnInstancedAsset(sp.asset, sp.transforms, { receiveShadow: false, chunked: true, renderOrder: 10 });
    }

    // ---------------------------------------------------------
    // H. REBUILD MERGED STATIC BULLET RAYCAST PROXY (ONLY 2 MESHES TOTAL!)
    // ---------------------------------------------------------
    const staticProxyGeo = mergeGroup(bulletProxyGeos);
    bulletProxyGeos.forEach((g) => g.dispose());
    if (staticProxyGeo) {
      const staticProxyMesh = new THREE.Mesh(staticProxyGeo, new THREE.MeshBasicMaterial());
      staticProxyMesh.updateMatrixWorld(true);
      bulletColliders.push(staticProxyMesh);
    }

    if (onProgress) onProgress(1);
  }

  // =========================================================
  // 9. ATMOSPHERIC DUST MOTES & WORKSHOP EMBERS
  // =========================================================
  const moteCount = 90;
  const motePos = new Float32Array(moteCount * 3);
  for (let i = 0; i < moteCount; i++) {
    motePos[i * 3] = (rng() - 0.5) * 110;
    motePos[i * 3 + 1] = 0.6 + rng() * 6.5;
    motePos[i * 3 + 2] = (rng() - 0.5) * 110;
  }
  const moteGeo = new THREE.BufferGeometry();
  moteGeo.setAttribute('position', new THREE.BufferAttribute(motePos, 3));
  const moteMat = new THREE.PointsMaterial({
    color: 0xffe8b8,
    size: 0.09,
    transparent: true,
    opacity: 0.55,
    depthWrite: false
  });
  const motePoints = new THREE.Points(moteGeo, moteMat);
  scene.add(motePoints);

  const emberCount = 28;
  const emberPos = new Float32Array(emberCount * 3);
  const emberLife = new Float32Array(emberCount);
  for (let i = 0; i < emberCount; i++) {
    emberLife[i] = rng();
    emberPos[i * 3] = burnX + (rng() - 0.5) * 0.45;
    emberPos[i * 3 + 1] = 0.8 + emberLife[i] * 2.6;
    emberPos[i * 3 + 2] = burnZ + (rng() - 0.5) * 0.45;
  }
  const emberGeo = new THREE.BufferGeometry();
  emberGeo.setAttribute('position', new THREE.BufferAttribute(emberPos, 3));
  const emberPoints = new THREE.Points(
    emberGeo,
    new THREE.PointsMaterial({ color: 0xff8c32, size: 0.11, transparent: true, opacity: 0.9, blending: THREE.AdditiveBlending, depthWrite: false })
  );
  scene.add(emberPoints);

  // =========================================================
  // 10. COLLISION SLIDING, SPAWN CHECK & PER-FRAME UPDATE
  // =========================================================
  const MAX_ARENA_RADIUS = 74;

  function resolveWorldCollision(pos, entityRadius = 0.5) {
    const r = Math.hypot(pos.x, pos.z);
    if (r > MAX_ARENA_RADIUS) {
      const s = MAX_ARENA_RADIUS / r;
      pos.x *= s;
      pos.z *= s;
    }

    const pad = entityRadius + 0.05;
    const gx0 = Math.floor((pos.x - pad) / GRID_CELL);
    const gx1 = Math.floor((pos.x + pad) / GRID_CELL);
    const gz0 = Math.floor((pos.z - pad) / GRID_CELL);
    const gz1 = Math.floor((pos.z + pad) / GRID_CELL);
    const stamp = ++collisionStamp;

    for (let gz = gz0; gz <= gz1; gz++) {
      for (let gx = gx0; gx <= gx1; gx++) {
        const bucket = spatialGrid.get(((gx + 64) << 10) | (gz + 64));
        if (!bucket) continue;
        for (let i = 0; i < bucket.length; i++) {
          const ob = bucket[i];
          if (ob._stamp === stamp) continue;
          ob._stamp = stamp;

          if (ob.type === 'circle') {
            const dx = pos.x - ob.x;
            const dz = pos.z - ob.z;
            const minDist = ob.radius + entityRadius;
            const dSq = dx * dx + dz * dz;
            if (dSq < minDist * minDist && dSq > 1e-8) {
              const d = Math.sqrt(dSq);
              const push = (minDist - d) / d;
              pos.x += dx * push;
              pos.z += dz * push;
            }
          } else {
            const dx = pos.x - ob.x;
            const dz = pos.z - ob.z;
            const lx = dx * ob.cos - dz * ob.sin;
            const lz = dx * ob.sin + dz * ob.cos;

            const cx = Math.max(-ob.hw, Math.min(ob.hw, lx));
            const cz = Math.max(-ob.hd, Math.min(ob.hd, lz));
            const px = lx - cx;
            const pz = lz - cz;
            const dSq = px * px + pz * pz;

            if (dSq < entityRadius * entityRadius) {
              let pushLx = 0;
              let pushLz = 0;
              if (dSq > 1e-8) {
                const d = Math.sqrt(dSq);
                const pen = entityRadius - d;
                pushLx = (px / d) * pen;
                pushLz = (pz / d) * pen;
              } else {
                const penX = ob.hw - Math.abs(lx) + entityRadius;
                const penZ = ob.hd - Math.abs(lz) + entityRadius;
                if (penX < penZ) pushLx = lx >= 0 ? penX : -penX;
                else pushLz = lz >= 0 ? penZ : -penZ;
              }
              pos.x += pushLx * ob.cosW - pushLz * ob.sinW;
              pos.z += pushLx * ob.sinW + pushLz * ob.cosW;
            }
          }
        }
      }
    }
  }

  function isPositionClear(x, z, radius = 1.1) {
    if (Math.hypot(x, z) > MAX_ARENA_RADIUS - 2) return false;
    const probe = { x, z };
    resolveWorldCollision(probe, radius);
    return Math.hypot(probe.x - x, probe.z - z) < 0.05;
  }

  const sunOffset = sunDirection.clone().multiplyScalar(80);
  let lastShadowX = 9999;
  let lastShadowZ = 9999;
  function updateEnvironment(elapsed, delta, playerPos) {
    skyUniforms.uTime.value = elapsed;
    windUniform.uTime.value = elapsed;
    if (playerPos) {
      windUniform.uCamPos.value.copy(playerPos);
    }

    if (sunLight.castShadow && playerPos) {
      const dx = playerPos.x - lastShadowX;
      const dz = playerPos.z - lastShadowZ;
      if (dx * dx + dz * dz >= 2.25) {
        const snap = 1.5;
        const sx = Math.round(playerPos.x / snap) * snap;
        const sz = Math.round(playerPos.z / snap) * snap;
        lastShadowX = sx;
        lastShadowZ = sz;
        sunLight.target.position.set(sx, 0, sz);
        sunLight.position.set(sx + sunOffset.x, sunOffset.y, sz + sunOffset.z);
        renderer.shadowMap.needsUpdate = true;
      }
    }

    const flicker = Math.sin(elapsed * 13.7) * 0.14 + Math.cos(elapsed * 23.1) * 0.09;
    burnHalo.scale.setScalar(2.25 + flicker);
    warmPoolMat.opacity = 0.34 + flicker * 0.15;
    const lampScale = 1.22 + Math.sin(elapsed * 8.3) * 0.08;
    for (let i = 0; i < lampHalos.length; i++) {
      lampHalos[i].scale.setScalar(lampScale);
    }

    const eAttr = emberGeo.attributes.position;
    for (let i = 0; i < emberCount; i++) {
      emberLife[i] += delta * 0.55;
      if (emberLife[i] >= 1) {
        emberLife[i] = 0;
        eAttr.setXYZ(i, burnX + (Math.random() - 0.5) * 0.42, 0.82, burnZ + (Math.random() - 0.5) * 0.42);
      } else {
        const y = eAttr.getY(i) + delta * 1.45;
        const x = eAttr.getX(i) + Math.sin(elapsed * 4 + i) * delta * 0.25;
        const z = eAttr.getZ(i) + Math.cos(elapsed * 3.5 + i) * delta * 0.25;
        eAttr.setXYZ(i, x, y, z);
      }
    }
    eAttr.needsUpdate = true;
    motePoints.rotation.y = elapsed * 0.012;
  }

  return {
    obstacles,
    worldColliders,
    bulletColliders,
    loadLibraryAssets,
    resolveWorldCollision,
    isPositionClear,
    updateEnvironment,
    zoneMarkers: [
      { name: 'OUTPOST', x: -42, z: -4, color: '#f6ad55' },
      { name: 'TEMPLE', x: 46, z: 0, color: '#f6e05e' },
      { name: 'RUINS', x: 0, z: -38, color: '#68d391' },
      { name: 'CRASH', x: -24, z: 33, color: '#63b3ed' }
    ]
  };
}
