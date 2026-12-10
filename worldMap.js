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

// Smooth, continuous terrain heightfield across roads, workshop/house pad, temple terrace + stairs, launchpad, creek, clearings, and outer hills
export const LAUNCHPAD_POS = { x: 34, z: 38 };

export function getCreekFactor(x, z) {
  // Gentle meandering creek curving along the southern & north-eastern woods (clear of roads & buildings)
  const southCurveZ = 25.5 + Math.sin(x * 0.11) * 3.8;
  const inSouthSpan = smoothstep(-16, -8, x) * (1 - smoothstep(14, 22, x));
  const dSouth = Math.abs(z - southCurveZ);
  const southMask = (1 - smoothstep(1.3, 3.6, dSouth)) * inSouthSpan;

  const neCurveX = 24.5 + Math.sin(z * 0.13) * 3.5;
  const inNeSpan = (1 - smoothstep(-25, -21, z)) * smoothstep(-48, -42, z);
  const dNe = Math.abs(x - neCurveX);
  const neMask = (1 - smoothstep(1.2, 3.3, dNe)) * inNeSpan;

  return Math.max(southMask, neMask);
}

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

  // 3. Dedicated Sci-Fi Teleporter Launchpad Clearing (South-East Perimeter: (34, 38))
  const lpDist = Math.hypot(x - LAUNCHPAD_POS.x, z - LAUNCHPAD_POS.z);
  const launchpadMask = 1 - smoothstep(8.2, 13.8, lpDist);
  const launchpadPad = launchpadMask * 0.36;

  // 4. Flat clearings for North Ruin Sanctuary (0, -38) and South-West Crash Site (-24, 33)
  const northDist = Math.hypot(x, z + 38);
  const northClearingMask = 1 - smoothstep(10.5, 17.5, northDist);
  const crashDist = Math.hypot(x + 24, z - 33);
  const crashClearingMask = 1 - smoothstep(6.5, 12.5, crashDist);

  // 5. Shallow Creek Water Basins
  const creekMask = getCreekFactor(x, z);

  // 6. Natural rolling forest ground outside central crossroads, pads, & clearings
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
    (1 - launchpadMask) *
    (1 - northClearingMask) *
    (1 - crashClearingMask) *
    (1 - creekMask);

  // 7. Outer Valley Rim Mountains (r > 78m) framing the horizon
  const rim = smoothstep(76, 145, dist);
  const outerRidge = rim > 0 ? rim * rim * (14 + sampleNoiseLUT(rimNoiseLUT, x, z) * 18) : 0;

  return Math.max(templeHeight, workshopPad, launchpadPad) + rollingHills + outerRidge - creekMask * 0.34;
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
  // 3. SCULPTED TERRAIN WITH PBR MULTI-BIOME SPLATTING & WATER BASINS
  // =========================================================
  const terrainSize = 340;
  const terrainSegs = 120;
  const terrainGeo = new THREE.PlaneGeometry(terrainSize, terrainSize, terrainSegs, terrainSegs);
  terrainGeo.rotateX(-Math.PI / 2);

  const tPos = terrainGeo.attributes.position;
  const tColors = new Float32Array(tPos.count * 3);
  const tSplat = new Float32Array(tPos.count * 4); // x: rock/tundra, y: mud/trail, z: mossyConcrete, w: wetWaterMask
  const cRoad = new THREE.Color(0x767a7e);
  const cEarth = new THREE.Color(0x9c8b6d);
  const cGrass = new THREE.Color(0x8aa860);
  const cDeepMoss = new THREE.Color(0x668245);
  const cWetBed = new THREE.Color(0x283635);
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
    const lpDist = Math.hypot(x - LAUNCHPAD_POS.x, z - LAUNCHPAD_POS.z);
    const onLaunchpad = 1 - smoothstep(7.2, 11.5, lpDist);
    // Trail linking SE crossroads (12, 14) -> Launchpad (34, 38)
    const lpTrailDist = Math.abs((x - 10) * 0.72 - (z - 12) * 0.69);
    const onLaunchTrail = (1 - smoothstep(1.8, 3.8, lpTrailDist)) * smoothstep(10, 16, x) * (1 - smoothstep(32, 38, x));
    const onWorkshopYard = x < -20 && x > -60 && Math.abs(z) < 26 ? 1.0 : 0.0;
    const creekMask = getCreekFactor(x, z);

    const macro = tileableFbm((x + 170) / 340, (z + 170) / 340, 10, 3, 33);
    if (onMainRoad || onCenterPlaza) {
      cTemp.copy(cRoad).lerp(cEarth, macro * 0.25);
    } else if (onNorthTrail || onNorthArenaFloor || onCrashTrail || onLaunchTrail) {
      cTemp.copy(cEarth).lerp(cGrass, 0.22 + macro * 0.22);
    } else if (onWorkshopYard > 0.5 || onLaunchpad > 0.35) {
      cTemp.copy(cRoad).lerp(cEarth, 0.35);
    } else {
      cTemp.copy(cGrass).lerp(cDeepMoss, macro);
      if (y > 2.2) cTemp.lerp(cDeepMoss, 0.38);
    }

    if (creekMask > 0.05) {
      cTemp.lerp(cWetBed, creekMask * 0.85);
    }

    let ao = 1.0;
    if (x > -53 && x < -31 && Math.abs(z) < 9.2) ao *= 0.72;
    if (x > -48 && x < -35 && z > -20 && z < -9) ao *= 0.78;
    if (Math.abs(x - 27.5) < 2.2 && Math.abs(z) > 4.5 && Math.abs(z) < 22) ao *= 0.74;
    if (Math.hypot(x, z) > 30 && Math.abs(z) > 8 && (x > -18 || x < -58)) ao *= 0.88;

    tColors[i * 3] = cTemp.r * ao;
    tColors[i * 3 + 1] = cTemp.g * ao;
    tColors[i * 3 + 2] = cTemp.b * ao;

    const rockTundra = Math.min(1, Math.max(0, (y - 1.1) * 0.35 + (macro - 0.52) * 0.9));
    const mudTrail = Math.min(1, Math.max(onNorthTrail ? 0.85 : 0, onCrashTrail ? 0.85 : 0, onLaunchTrail * 0.9, onNorthArenaFloor ? 0.5 : 0));
    const mossConcrete = Math.min(1, Math.max(onWorkshopYard * 0.9, onLaunchpad * 0.95, onCenterPlaza ? 0.45 : 0));
    tSplat[i * 4] = rockTundra;
    tSplat[i * 4 + 1] = mudTrail;
    tSplat[i * 4 + 2] = mossConcrete;
    tSplat[i * 4 + 3] = creekMask;
  }
  terrainGeo.setAttribute('color', new THREE.BufferAttribute(tColors, 3));
  terrainGeo.setAttribute('aSplat', new THREE.BufferAttribute(tSplat, 4));
  terrainGeo.computeVertexNormals();

  // Splat uniforms initialized with lightweight procedural maps, hot-swapped at 1024px when ground PBR GLBs stream!
  const splatUniforms = {
    uTime: { value: 0 },
    uTexPine: { value: tex.forestFloor.map },
    uNormPine: { value: tex.forestFloor.normalMap },
    uTexRock: { value: tex.templeStone.map },
    uNormRock: { value: tex.templeStone.normalMap },
    uTexTundra: { value: tex.wood.map },
    uTexMud: { value: tex.forestFloor.map },
    uTexMossConcrete: { value: tex.concrete.map },
    uNormMossConcrete: { value: tex.concrete.normalMap },
    uUseExtracted: { value: 0.0 }
  };
  animatedShaderUniforms.push(splatUniforms);

  const terrainMat = new THREE.MeshStandardMaterial({
    normalMap: tex.forestFloor.normalMap,
    normalScale: new THREE.Vector2(1.45, 1.45),
    roughnessMap: tex.forestFloor.roughnessMap,
    roughness: 0.90,
    metalness: 0.04,
    envMapIntensity: 0.30,
    vertexColors: true
  });
  terrainMat.customProgramCacheKey = () => 'dz_terrain_splat_v3';
  terrainMat.onBeforeCompile = (shader) => {
    shader.uniforms.uTime = splatUniforms.uTime;
    shader.uniforms.uTexPine = splatUniforms.uTexPine;
    shader.uniforms.uNormPine = splatUniforms.uNormPine;
    shader.uniforms.uTexRock = splatUniforms.uTexRock;
    shader.uniforms.uNormRock = splatUniforms.uNormRock;
    shader.uniforms.uTexTundra = splatUniforms.uTexTundra;
    shader.uniforms.uTexMud = splatUniforms.uTexMud;
    shader.uniforms.uTexMossConcrete = splatUniforms.uTexMossConcrete;
    shader.uniforms.uNormMossConcrete = splatUniforms.uNormMossConcrete;
    shader.uniforms.uUseExtracted = splatUniforms.uUseExtracted;

    shader.vertexShader =
      `
      attribute vec4 aSplat;
      varying vec4 vSplat;
      varying vec3 vTerrainWorldPos;
      varying vec3 vTerrainWorldNormal;
      ` + shader.vertexShader;

    shader.vertexShader = shader.vertexShader.replace(
      '#include <begin_vertex>',
      `
      #include <begin_vertex>
      vSplat = aSplat;
      vTerrainWorldPos = (modelMatrix * vec4(position, 1.0)).xyz;
      vTerrainWorldNormal = normalize(mat3(modelMatrix) * normal);
      `
    );

    shader.fragmentShader =
      `
      uniform float uTime;
      uniform sampler2D uTexPine;
      uniform sampler2D uNormPine;
      uniform sampler2D uTexRock;
      uniform sampler2D uNormRock;
      uniform sampler2D uTexTundra;
      uniform sampler2D uTexMud;
      uniform sampler2D uTexMossConcrete;
      uniform sampler2D uNormMossConcrete;
      uniform float uUseExtracted;
      varying vec4 vSplat;
      varying vec3 vTerrainWorldPos;
      varying vec3 vTerrainWorldNormal;
      ` + shader.fragmentShader;

    shader.fragmentShader = shader.fragmentShader.replace(
      '#include <map_fragment>',
      `
      #include <map_fragment>
      vec2 wUvPine = vTerrainWorldPos.xz * 0.255;
      vec2 wUvPineMacro = mat2(0.8, -0.6, 0.6, 0.8) * (vTerrainWorldPos.xz * 0.085);
      vec2 wUvRock = vTerrainWorldPos.xz * 0.175;
      vec2 wUvConc = vTerrainWorldPos.xz * 0.24;

      vec3 cPine = mix(texture2D(uTexPine, wUvPine).rgb, texture2D(uTexPine, wUvPineMacro).rgb, 0.36);
      vec3 cRock = texture2D(uTexRock, wUvRock).rgb;
      vec3 cTundra = texture2D(uTexTundra, wUvRock * 0.78).rgb;
      vec3 cMud = texture2D(uTexMud, wUvPine * 0.86).rgb;
      vec3 cConc = texture2D(uTexMossConcrete, wUvConc).rgb;

      float slopeMask = smoothstep(0.10, 0.34, 1.0 - vTerrainWorldNormal.y);
      float rockBlend = clamp(max(slopeMask, vSplat.x * 0.75), 0.0, 1.0);
      float highTundra = smoothstep(3.2, 8.5, vTerrainWorldPos.y);

      vec3 biomeRgb = mix(cPine, cRock, rockBlend * 0.84);
      biomeRgb = mix(biomeRgb, cTundra, highTundra * 0.76);
      biomeRgb = mix(biomeRgb, cMud, clamp(vSplat.y, 0.0, 1.0) * 0.86);
      biomeRgb = mix(biomeRgb, cConc, clamp(vSplat.z, 0.0, 1.0) * 0.92);

      float grassBiomeMask = clamp((1.0 - rockBlend) * (1.0 - highTundra) * (1.0 - clamp(vSplat.y, 0.0, 1.0)) * (1.0 - clamp(vSplat.z, 0.0, 1.0)), 0.0, 1.0);
      vec3 meadowTint = mix(vec3(1.0), vec3(0.86, 1.12, 0.72), grassBiomeMask);

      // Blend extracted 1024px PBR ground albedo smoothly over vertex AO/tint without double-darkening
      diffuseColor.rgb = mix(diffuseColor.rgb, biomeRgb * meadowTint * (0.94 + diffuseColor.rgb * 0.68), 0.76 + uUseExtracted * 0.24);

      // Wet creek bed darkening & shimmer
      float wetBed = clamp(vSplat.w, 0.0, 1.0);
      diffuseColor.rgb = mix(diffuseColor.rgb, diffuseColor.rgb * vec3(0.45, 0.54, 0.52), wetBed * 0.78);
      `
    );

    shader.fragmentShader = shader.fragmentShader.replace(
      '#include <normal_fragment_maps>',
      `
      #include <normal_fragment_maps>
      if (uUseExtracted > 0.5) {
        vec3 nPine = texture2D(uNormPine, vTerrainWorldPos.xz * 0.255).xyz * 2.0 - 1.0;
        vec3 nRock = texture2D(uNormRock, vTerrainWorldPos.xz * 0.175).xyz * 2.0 - 1.0;
        vec3 nConc = texture2D(uNormMossConcrete, vTerrainWorldPos.xz * 0.24).xyz * 2.0 - 1.0;
        float sMaskN = smoothstep(0.10, 0.34, 1.0 - vTerrainWorldNormal.y);
        vec3 nMix = mix(nPine, nRock, clamp(max(sMaskN, vSplat.x * 0.75), 0.0, 1.0));
        nMix = mix(nMix, nConc, clamp(vSplat.z, 0.0, 1.0));
        vec3 wPerturb = vec3(nMix.x * 0.42, 0.0, nMix.y * 0.42);
        normal = normalize(normal + (viewMatrix * vec4(wPerturb, 0.0)).xyz);
      }
      `
    );

    shader.fragmentShader = shader.fragmentShader.replace(
      '#include <roughnessmap_fragment>',
      `
      #include <roughnessmap_fragment>
      float creekWet = clamp(vSplat.w, 0.0, 1.0);
      float shimmer = 0.03 * sin(vTerrainWorldPos.x * 3.8 + uTime * 2.2) * cos(vTerrainWorldPos.z * 3.4 - uTime * 1.8);
      roughnessFactor = mix(roughnessFactor, clamp(0.08 + shimmer, 0.04, 0.16), smoothstep(0.28, 0.85, creekWet));
      `
    );
  };

  const terrainMesh = new THREE.Mesh(terrainGeo, terrainMat);
  terrainMesh.receiveShadow = true;
  terrainMesh.matrixAutoUpdate = false;
  terrainMesh.updateMatrix();
  scene.add(terrainMesh);
  worldColliders.push(terrainMesh);

  // Translucent Reflective Water Surface Ribbons inside Shallow Creek Basins
  const waterUniform = { uTime: { value: 0 } };
  animatedShaderUniforms.push(waterUniform);
  const waterMat = new THREE.MeshStandardMaterial({
    color: 0x2c575c,
    roughness: 0.06,
    metalness: 0.28,
    envMapIntensity: 1.35,
    transparent: true,
    opacity: 0.74,
    depthWrite: false
  });
  waterMat.onBeforeCompile = (shader) => {
    shader.uniforms.uTime = waterUniform.uTime;
    shader.vertexShader = 'uniform float uTime;\nvarying vec3 vWatPos;\n' + shader.vertexShader;
    shader.vertexShader = shader.vertexShader.replace(
      '#include <begin_vertex>',
      `
      #include <begin_vertex>
      vWatPos = (modelMatrix * vec4(position, 1.0)).xyz;
      transformed.y += sin(vWatPos.x * 2.1 + uTime * 2.4) * 0.012 + cos(vWatPos.z * 2.5 - uTime * 1.9) * 0.012;
      `
    );
    shader.fragmentShader = 'uniform float uTime;\nvarying vec3 vWatPos;\n' + shader.fragmentShader;
    shader.fragmentShader = shader.fragmentShader.replace(
      '#include <roughnessmap_fragment>',
      `
      #include <roughnessmap_fragment>
      float rip = sin(vWatPos.x * 6.5 + uTime * 3.1) * cos(vWatPos.z * 6.2 - uTime * 2.7);
      roughnessFactor = clamp(0.05 + rip * 0.03, 0.02, 0.12);
      `
    );
  };
  const waterPools = [];
  for (let wx = -14; wx <= 18; wx += 4.5) {
    const wz = 25.5 + Math.sin(wx * 0.11) * 3.8;
    const wg = new THREE.CircleGeometry(2.6, 18);
    wg.rotateX(-Math.PI / 2);
    pushTransformed(waterPools, wg, wx, -0.11, wz, 0, 0, 0, 1.25, 1, 0.85);
    wg.dispose();
  }
  for (let wz = -46; wz <= -22; wz += 4.2) {
    const wx = 24.5 + Math.sin(wz * 0.13) * 3.5;
    const wg = new THREE.CircleGeometry(2.3, 18);
    wg.rotateX(-Math.PI / 2);
    pushTransformed(waterPools, wg, wx, -0.11, wz, 0, 0, 0, 0.85, 1, 1.2);
    wg.dispose();
  }
  const waterMesh = new THREE.Mesh(mergeGroup(waterPools), waterMat);
  waterPools.forEach((g) => g.dispose());
  waterMesh.matrixAutoUpdate = false;
  waterMesh.updateMatrix();
  scene.add(waterMesh);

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

  // Hearth / Burn Pit outside Workshop Entrance (Stone_fireplace LOD streams around this pit in Stage 2)
  const burnX = -29.2;
  const burnZ = 7.8;
  const burnGroundY = getTerrainHeight(burnX, burnZ);
  addCircleObstacle(burnX, burnZ, 0.85);

  const emberGlowMat = new THREE.MeshBasicMaterial({ color: 0xff6b24 });
  const emberBed = new THREE.Mesh(new THREE.CylinderGeometry(0.42, 0.42, 0.12, 16), emberGlowMat);
  emberBed.position.set(burnX, burnGroundY + 0.30, burnZ);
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

  // Stone Lantern Anchors (Halos & Physics ready immediately; Japanese_Stone_Lantern GLBs stream in Stage 2)
  const lampHalos = [];
  const lanternCoords = [
    [15.5, -4.6], [15.5, 4.6], [19.8, -5.0], [19.8, 5.0],
    [-4.2, -25.0], [4.2, -25.0], [-4.4, -34.5], [4.4, -34.5],
    [-33.5, -10.2],
    [27.2, 34.0], [36.8, 29.8] // Perimeter trail leading onto Teleporter Launchpad
  ];
  for (const [lx, lz] of lanternCoords) {
    const ly = getTerrainHeight(lx, lz);
    const lHalo = new THREE.Sprite(glowSpriteMat);
    lHalo.position.set(lx, ly + 1.68, lz);
    lHalo.scale.set(1.35, 1.35, 1);
    scene.add(lHalo);
    lampHalos.push(lHalo);
    addCircleObstacle(lx, lz, 0.48);
    addProxyBox(lx, ly + 1.1, lz, 0.68, 2.2, 0.68);
  }

  addProxyBox(45, 0.62, 0, 34, 1.35, 44);
  addProxyBox(24.8, 0.58, 0, 6.4, 1.15, 8.8);

  addMerged(tpStone, templeStoneMat);
  addMerged(tpGold, goldMat);

  // =========================================================
  // 6. CROSSROADS TACTICAL COVER & MOSSY GRANITE BOULDERS (ගල්)
  // =========================================================
  // Tactical Barrier Anchors (Collision & Bullet Proxy immediate; Industrial Concrete Sheet & Column GLBs stream in Stage 2)
  const barrierSpots = [
    [-14.5, 4.8, 1.35], [13.5, 2.2, 1.42], [2.5, 15.5, 0.15], [-3.2, -16.5, -0.18],
    [25.8, 37.5, 0.72], [39.2, 28.8, -0.45]
  ];
  for (const [bx, bz, ry] of barrierSpots) {
    const by = getTerrainHeight(bx, bz);
    addBoxObstacle(bx, bz, 3.45, 0.92, ry);
    addProxyBox(bx, by + 0.56, bz, 3.4, 1.15, 0.85, ry);
  }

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
  for (let attempt = 0; attempt < 360 && bIdx < boulderCount; attempt++) {
    const ang = rng() * Math.PI * 2;
    const dist = 15 + rng() * 68;
    const bx = Math.cos(ang) * dist;
    const bz = Math.sin(ang) * dist;
    if (Math.abs(bz) < 6.4 && bx > -32 && bx < 29) continue;
    if (Math.abs(bx) < 6.0 && Math.abs(bz) < 46) continue;
    if (bx > -58 && bx < -20 && Math.abs(bz) < 23) continue;
    if (bx > 21 && bx < 64 && Math.abs(bz) < 24) continue;
    if (Math.hypot(bx + 24, bz - 33) < 6.5) continue;
    if (Math.hypot(bx - LAUNCHPAD_POS.x, bz - LAUNCHPAD_POS.z) < 14.5) continue;
    if (getCreekFactor(bx, bz) > 0.14) continue;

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
  // 7B. DEDICATED TELEPORTER LAUNCHPAD & EXTRACTION BEACON (SE: 34, 38)
  // =========================================================
  const lpCenterGroundY = getTerrainHeight(LAUNCHPAD_POS.x, LAUNCHPAD_POS.z);
  const lpDeckTopY = lpCenterGroundY + 0.14;
  const lpPartsConcrete = [];
  const lpPartsIron = [];
  pushTransformed(lpPartsConcrete, new THREE.CylinderGeometry(6.4, 7.1, 0.24, 16), LAUNCHPAD_POS.x, lpCenterGroundY + 0.02, LAUNCHPAD_POS.z);
  pushTransformed(lpPartsIron, new THREE.CylinderGeometry(6.55, 6.7, 0.09, 16), LAUNCHPAD_POS.x, lpCenterGroundY + 0.09, LAUNCHPAD_POS.z);
  addMerged(lpPartsConcrete, concreteMat, false, true);
  addMerged(lpPartsIron, darkIronMat, false, true);

  const teleporterPadRingMat = new THREE.MeshBasicMaterial({
    color: 0x38bdf8,
    transparent: true,
    opacity: 0.72,
    blending: THREE.AdditiveBlending,
    side: THREE.DoubleSide,
    depthWrite: false
  });
  const teleporterPadRing = new THREE.Mesh(new THREE.RingGeometry(2.35, 2.58, 48), teleporterPadRingMat);
  teleporterPadRing.rotation.x = -Math.PI / 2;
  teleporterPadRing.position.set(LAUNCHPAD_POS.x, lpDeckTopY + 0.04, LAUNCHPAD_POS.z);
  scene.add(teleporterPadRing);

  const teleporterBeamUniforms = {
    uTime: { value: 0 },
    uBoost: { value: 0.25 },
    uColorA: { value: new THREE.Color(0x38bdf8) },
    uColorB: { value: new THREE.Color(0xf472b6) }
  };
  const teleporterBeamMat = new THREE.ShaderMaterial({
    uniforms: teleporterBeamUniforms,
    vertexShader: `
      varying vec2 vUv;
      varying vec3 vNormalW;
      varying vec3 vViewDirW;
      void main() {
        vUv = uv;
        vec4 wp = modelMatrix * vec4(position, 1.0);
        vNormalW = normalize(mat3(modelMatrix) * normal);
        vViewDirW = normalize(cameraPosition - wp.xyz);
        gl_Position = projectionMatrix * viewMatrix * wp;
      }
    `,
    fragmentShader: `
      uniform float uTime;
      uniform float uBoost;
      uniform vec3 uColorA;
      uniform vec3 uColorB;
      varying vec2 vUv;
      varying vec3 vNormalW;
      varying vec3 vViewDirW;
      void main() {
        float edge = pow(abs(dot(normalize(vNormalW), normalize(vViewDirW))), 1.35);
        float vFade = smoothstep(0.0, 0.12, vUv.y) * (1.0 - smoothstep(0.45, 1.0, vUv.y));
        float streaks = 0.55 + 0.45 * sin(vUv.x * 37.699 + uTime * 3.2 - vUv.y * 12.0);
        float rise = 0.5 + 0.5 * sin(vUv.y * 22.0 - uTime * 8.5);
        vec3 col = mix(uColorA, uColorB, clamp(uBoost * 0.55 + rise * 0.28, 0.0, 1.0));
        float alpha = edge * vFade * streaks * (0.14 + uBoost * 0.52);
        gl_FragColor = vec4(col, alpha);
      }
    `,
    transparent: true,
    blending: THREE.AdditiveBlending,
    side: THREE.DoubleSide,
    depthWrite: false
  });
  const teleporterBeamMesh = new THREE.Mesh(
    new THREE.CylinderGeometry(2.15, 2.35, 13.5, 32, 1, true),
    teleporterBeamMat
  );
  teleporterBeamMesh.position.set(LAUNCHPAD_POS.x, lpDeckTopY + 6.75, LAUNCHPAD_POS.z);
  teleporterBeamMesh.frustumCulled = false;
  scene.add(teleporterBeamMesh);

  let teleporterBeamBoostTarget = 0.22;
  const teleporter = {
    padCenter: new THREE.Vector3(LAUNCHPAD_POS.x, lpDeckTopY, LAUNCHPAD_POS.z),
    padTopY: lpDeckTopY + 0.28,
    batteryPos: new THREE.Vector3(LAUNCHPAD_POS.x - 4.4, lpCenterGroundY, LAUNCHPAD_POS.z + 3.8),
    triggerRadius: 4.4,
    forwardYaw: Math.atan2(-LAUNCHPAD_POS.x, -LAUNCHPAD_POS.z),
    ready: false,
    setBeamBoost(v) {
      teleporterBeamBoostTarget = Math.max(0.15, Number(v) || 0.15);
    }
  };

  // =========================================================
  // 8. 2-STAGE PROGRESSIVE ASSET STREAMING, GROUND PBR SPLATTING & LODs
  // =========================================================
  const CORE_PROPS = {
    teleporter: './library/props/Sci_Fi_Mobile_Teleporter/sci_fi_mobile_teleporter.glb',
    radar: './library/props/Sci/sci_fi_compact_radar.glb'
  };

  const STREAM_QUEUE_DEFS = [
    // 1. Ground PBR Textures first (highest visual impact, meshes immediately disposed after extraction!)
    { key: 'groundPine', url: './library/ground_textures/Forest_ground_soil_pine/forest_ground_soil_pine_free.glb', anchorX: LAUNCHPAD_POS.x, anchorZ: LAUNCHPAD_POS.z, priorityBoost: -155 },
    { key: 'groundMossConcrete', url: './library/ground_textures/Printed_concrete_floor_with_moss/printed_concrete_floor_with_moss_scan.glb', anchorX: LAUNCHPAD_POS.x, anchorZ: LAUNCHPAD_POS.z, priorityBoost: -150 },
    { key: 'groundRock', url: './library/ground_textures/Forest_European_Broadleaf_Ground_Rock_M_04/forest_european_broadleaf_ground_rock_m_04_xlnjfgys_mid.glb', anchorX: 0, anchorZ: 0, priorityBoost: -145 },
    { key: 'groundMud', url: './library/ground_textures/Ground_Material/ground_material.glb', anchorX: 0, anchorZ: -28, priorityBoost: -140 },
    { key: 'groundTundra', url: './library/ground_textures/Gigantic_Tundra_Terrain/gigantic_tundra_terrain_viyjcbq_mid.glb', anchorX: -30, anchorZ: 30, priorityBoost: -135 },

    // 2. Lush Ground Vegetation Mix, Clovers & Realistic Grass early so floor comes alive right away
    { key: 'grassVegMix', url: './library/props/Grass_Vegitation_Mix/grass_vegitation_mix.glb', anchorX: LAUNCHPAD_POS.x, anchorZ: LAUNCHPAD_POS.z, group: 'grass', priorityBoost: -120 },
    { key: 'clovers', url: './library/props/Clovers/clovers_plants_foliage.glb', anchorX: LAUNCHPAD_POS.x, anchorZ: LAUNCHPAD_POS.z, group: 'grass', priorityBoost: -116 },
    { key: 'grass1', url: './library/props/Realistic_Grass_Pack_For_Games_Free/realistic_grass_pack_for_games_free_1.glb', anchorX: LAUNCHPAD_POS.x, anchorZ: LAUNCHPAD_POS.z, group: 'grass', priorityBoost: -114 },
    { key: 'grass5', url: './library/props/Realistic_Grass_Pack_For_Games_Free/realistic_grass_pack_for_games_free_5.glb', anchorX: LAUNCHPAD_POS.x, anchorZ: LAUNCHPAD_POS.z, group: 'grass', priorityBoost: -112 },
    { key: 'grass7', url: './library/props/Realistic_Grass_Pack_For_Games_Free/realistic_grass_pack_for_games_free_7.glb', anchorX: LAUNCHPAD_POS.x, anchorZ: LAUNCHPAD_POS.z, group: 'grass', priorityBoost: -110 },

    // 3. Core Tactical Props & Landmarks
    { key: 'japaneseLantern', url: './library/props/Japanese_Stone_Lantern/japanese_stone_lantern_vkubdbv_mid.glb', anchorX: 20, anchorZ: 12, priorityBoost: -95 },
    { key: 'industrialSheet', url: './library/props/Industrial_Construction_Sheet_Cement_Worn_02/industrial_construction_sheet_cement_worn_02_xgukdhf_mid.glb', anchorX: 16, anchorZ: 10, priorityBoost: -92 },
    { key: 'industrialCol', url: './library/props/Industrial_Miscellaneous_Support_Column_Concrete_Weathered_03/industrial_miscellaneous_support_column_concrete_weathered_03_xeunajfs_mid.glb', anchorX: 16, anchorZ: 10, priorityBoost: -90 },
    { key: 'temple', url: './library/props/Stylized_Low_Poly_Ancient_Temple___Game_Ready_with_LODs/temple.glb', anchorX: 49, anchorZ: -4.5, priorityBoost: -82 },
    { key: 'buddha', url: './library/props/STATUE_OF_BUDDHA/theappxr_Statua_Budda_NODRACO_standard.glb', anchorX: 35.5, anchorZ: 9.5, priorityBoost: -80 },
    { key: 'bossArena', url: './library/props/Boss_Fight_Arena_PVP_Arena/boss_fight_arenapvp_arena.glb', anchorX: 0, anchorZ: -36, priorityBoost: -72 },
    { key: 'undeadHouse', url: './library/props/RTS_Undead_House_Lv2/rts_undead_house_lv2_proto_series.glb', anchorX: -41.5, anchorZ: -15.5, priorityBoost: -68 },
    { key: 'stoneFireplace', url: './library/props/Stone_fireplace/stone_fireplace.glb', anchorX: burnX, anchorZ: burnZ, priorityBoost: -64 },
    { key: 'spaceship', url: './library/props/Low/low_poly_sci_fi_spaceship.glb', anchorX: -24, anchorZ: 33, priorityBoost: -60 },

    // 4. High-Detail Trees (Japanese Maple, English Oak Set, Pine + Fantasy/Scan/Poplar)
    { key: 'treeMaple', url: './library/props/Trees__4/japanese_maple_tree.glb', anchorX: 0, anchorZ: 0, group: 'trees', priorityBoost: -52 },
    { key: 'treeOakSet', url: './library/props/3_English_Oak/3_english_oak_set_quercus_robur_updated.glb', anchorX: 0, anchorZ: 0, group: 'trees', priorityBoost: -50 },
    { key: 'treePine', url: './library/props/Tree/pine_tree.glb', anchorX: 0, anchorZ: 0, group: 'trees', priorityBoost: -48 },
    { key: 'treeFan1', url: './library/props/FantasyAssets/fantasyassets_vol3_trees_and_bushes_1.glb', anchorX: 0, anchorZ: 0, group: 'trees', priorityBoost: -46 },
    { key: 'treeFan2', url: './library/props/FantasyAssets/fantasyassets_vol3_trees_and_bushes_2.glb', anchorX: 0, anchorZ: 0, group: 'trees', priorityBoost: -45 },
    { key: 'treeFan3', url: './library/props/FantasyAssets/fantasyassets_vol3_trees_and_bushes_3.glb', anchorX: 0, anchorZ: 0, group: 'trees', priorityBoost: -44 },
    { key: 'treePineScan', url: './library/props/Lowpoly_Scan_Trees_Pack_Part_2__Pine_w__Graffiti/lowpoly_scan_trees_pack_part_2_pine_w_graffiti.glb', anchorX: 0, anchorZ: 0, group: 'trees', priorityBoost: -43 },
    { key: 'treesWeb6', url: './library/props/Low_poly_trees__flowers_and_grass/low_poly_trees_flowers_and_grass_web_6.glb', anchorX: 0, anchorZ: 0, group: 'trees', priorityBoost: -42 },
    { key: 'treeFree1', url: './library/props/Low_Poly_Trees_Free/low_poly_trees_free_1.glb', anchorX: 0, anchorZ: 0, group: 'trees', priorityBoost: -41 },
    { key: 'treeFree2', url: './library/props/Low_Poly_Trees_Free/low_poly_trees_free_2.glb', anchorX: 0, anchorZ: 0, group: 'trees', priorityBoost: -41 },
    { key: 'treeFree3', url: './library/props/Low_Poly_Trees_Free/low_poly_trees_free_3.glb', anchorX: 0, anchorZ: 0, group: 'trees', priorityBoost: -41 },
    { key: 'treePoplar', url: './library/props/Fall_Grijze_Populier_Tree_2K/fall_grijze_populier_tree_2k.glb', anchorX: 0, anchorZ: 0, group: 'trees', priorityBoost: -40 },

    // 5. Bushes, Logs & Wildflowers
    { key: 'bushFan5', url: './library/props/FantasyAssets/fantasyassets_vol3_trees_and_bushes_5.glb', anchorX: 0, anchorZ: 0, group: 'bushes', priorityBoost: 0 },
    { key: 'bushFan6', url: './library/props/FantasyAssets/fantasyassets_vol3_trees_and_bushes_6.glb', anchorX: 0, anchorZ: 0, group: 'bushes', priorityBoost: 0 },
    { key: 'bushWeb4', url: './library/props/Low_poly_trees__flowers_and_grass/low_poly_trees_flowers_and_grass_web_4.glb', anchorX: 0, anchorZ: 0, group: 'bushes', priorityBoost: 0 },
    { key: 'bushWeb5', url: './library/props/Low_poly_trees__flowers_and_grass/low_poly_trees_flowers_and_grass_web_5.glb', anchorX: 0, anchorZ: 0, group: 'bushes', priorityBoost: 0 },

    { key: 'fallenLog', url: './library/props/Grassland_African_Tree_Log_Wood_Medium_03/grassland_african_tree_log_wood_medium_03_wkfpfaz_low.glb', anchorX: 0, anchorZ: 0, group: 'logs', priorityBoost: 4 },
    { key: 'fallenBranch', url: './library/props/Old_Tree_Branch/old_tree_branch_wdyheh3bw_mid.glb', anchorX: 0, anchorZ: 0, group: 'logs', priorityBoost: 4 },
    { key: 'treeStump', url: './library/props/Tree_Stump/tree_stump.glb', anchorX: 0, anchorZ: 0, group: 'logs', priorityBoost: 4 },

    { key: 'flowersWeb3', url: './library/props/Low_poly_trees__flowers_and_grass/low_poly_trees_flowers_and_grass_web_3.glb', anchorX: 0, anchorZ: 0, group: 'flowers', priorityBoost: 8 },
    { key: 'plantWeb1', url: './library/props/Low_poly_trees__flowers_and_grass/low_poly_trees_flowers_and_grass_web_1.glb', anchorX: 0, anchorZ: 0, group: 'flowers', priorityBoost: 8 },
    { key: 'plantWeb2', url: './library/props/Low_poly_trees__flowers_and_grass/low_poly_trees_flowers_and_grass_web_2.glb', anchorX: 0, anchorZ: 0, group: 'flowers', priorityBoost: 8 }
  ];

  const zoneChunks = [];
  const activeLODs = [];
  const registerZoneChunk = (id, x, z, enterR, exitR, group) => {
    zoneChunks.push({ id, x, z, enterR, exitR, group });
    return group;
  };
  const foliageQuadrants = [
    registerZoneChunk('fol_nw', -34, -34, 78, 92, new THREE.Group()),
    registerZoneChunk('fol_ne', 34, -34, 78, 92, new THREE.Group()),
    registerZoneChunk('fol_sw', -34, 34, 78, 92, new THREE.Group()),
    registerZoneChunk('fol_se', 34, 34, 78, 92, new THREE.Group())
  ];
  for (const qg of foliageQuadrants) scene.add(qg);

  const zoneTempleGroup = registerZoneChunk('temple', 45, 0, 74, 88, new THREE.Group());
  const zoneWorkshopGroup = registerZoneChunk('workshop', -41, 0, 74, 88, new THREE.Group());
  const zoneRuinsGroup = registerZoneChunk('ruins', 0, -36, 74, 88, new THREE.Group());
  const zoneCrashGroup = registerZoneChunk('crash', -24, 33, 68, 82, new THREE.Group());
  scene.add(zoneTempleGroup, zoneWorkshopGroup, zoneRuinsGroup, zoneCrashGroup);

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

  function extractGroundPBRMaps(gltf, texMaxDim = 512) {
    let mapTex = null;
    let normalTex = null;
    const geos = new Set();
    const mats = new Set();
    const extraTex = new Set();

    gltf.scene.traverse((ch) => {
      if (!ch.isMesh) return;
      if (ch.geometry) geos.add(ch.geometry);
      const mList = Array.isArray(ch.material) ? ch.material : [ch.material];
      for (const m of mList) {
        if (!m) continue;
        mats.add(m);
        if (!mapTex && m.map) mapTex = m.map;
        else if (m.map && m.map !== mapTex) extraTex.add(m.map);
        if (!normalTex && m.normalMap) normalTex = m.normalMap;
        else if (m.normalMap && m.normalMap !== normalTex) extraTex.add(m.normalMap);
        if (m.roughnessMap) extraTex.add(m.roughnessMap);
        if (m.metalnessMap) extraTex.add(m.metalnessMap);
        if (m.aoMap) extraTex.add(m.aoMap);
        if (m.emissiveMap) extraTex.add(m.emissiveMap);
      }
    });

    if (mapTex) {
      capTextureResolution(mapTex, texMaxDim);
      mapTex.wrapS = THREE.RepeatWrapping;
      mapTex.wrapT = THREE.RepeatWrapping;
      mapTex.colorSpace = THREE.SRGBColorSpace;
      mapTex.anisotropy = libMaxAniso;
      mapTex.needsUpdate = true;
    }
    if (normalTex) {
      capTextureResolution(normalTex, texMaxDim);
      normalTex.wrapS = THREE.RepeatWrapping;
      normalTex.wrapT = THREE.RepeatWrapping;
      normalTex.needsUpdate = true;
    }

    geos.forEach((g) => g.dispose());
    mats.forEach((m) => m.dispose());
    extraTex.forEach((t) => t.dispose());
    return { map: mapTex, normalMap: normalTex };
  }

  function sanitizeMaterial(origMat, opts = {}) {
    const nameHint = (origMat.name || '').toLowerCase();
    const isAlphaBotanical =
      opts.isFoliage ||
      origMat.transparent ||
      origMat.alphaTest > 0 ||
      /leaf|leaves|branch|foliage|bush|grass|wheat|daisy|daffodil|flower|needles|plant/.test(nameHint);

    const maxTexDim = opts.maxTexDim || (isAlphaBotanical ? 256 : 512);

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
        mat.alphaTest = opts.alphaTest !== undefined
          ? opts.alphaTest
          : (typeof origMat.alphaTest === 'number' && origMat.alphaTest > 0 ? Math.max(0.26, origMat.alphaTest) : 0.42);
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
      if (mat.emissiveMap) {
        capTextureResolution(mat.emissiveMap, maxTexDim);
        mat.emissiveMap.colorSpace = THREE.SRGBColorSpace;
      }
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

    const useQuadChunks = opts.chunked && transforms.length >= 8;
    const buckets = useQuadChunks ? [[], [], [], []] : [transforms];
    if (useQuadChunks) {
      for (let i = 0; i < transforms.length; i++) {
        const t = transforms[i];
        const qIdx = (t.pos.x >= 0 ? 1 : 0) + (t.pos.z >= 0 ? 2 : 0);
        buckets[qIdx].push(t);
      }
    }

    const rOrder = opts.renderOrder !== undefined ? opts.renderOrder : 0;
    for (let bIdx = 0; bIdx < buckets.length; bIdx++) {
      const bucket = buckets[bIdx];
      if (!bucket.length) continue;
      const targetParent = opts.parent || (useQuadChunks ? foliageQuadrants[bIdx] : scene);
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
        targetParent.add(inst);
        if (opts.collider) worldColliders.push(inst);
      }
    }
  }

  function buildAssetGroup(asset, opts = {}) {
    const grp = new THREE.Group();
    for (const part of asset.parts) {
      const m = new THREE.Mesh(part.geo, part.mat);
      m.castShadow = opts.castShadow !== undefined ? (opts.castShadow && !isSoftwareGl) : false;
      m.receiveShadow = opts.receiveShadow !== undefined ? opts.receiveShadow : true;
      grp.add(m);
    }
    return grp;
  }

  function spawnSingleAsset(asset, x, y, z, rotY = 0, scaleMul = 1.0, opts = {}) {
    if (!asset) return null;
    const grp = buildAssetGroup(asset, opts);
    grp.position.set(x, y, z);
    grp.rotation.set(opts.rotX || 0, rotY, opts.rotZ || 0);
    grp.scale.setScalar(scaleMul);
    grp.matrixAutoUpdate = false;
    grp.updateMatrix();
    (opts.parent || scene).add(grp);
    if (opts.collider !== false) worldColliders.push(grp);
    return grp;
  }

  function createAssetLOD(hiObject, proxyGeo, proxyMat, midDist = 28, cullDist = 72) {
    const lod = new THREE.LOD();
    lod.addLevel(hiObject, 0);
    if (proxyGeo && proxyMat) {
      const proxyMesh = new THREE.Mesh(proxyGeo, proxyMat);
      proxyMesh.receiveShadow = true;
      lod.addLevel(proxyMesh, midDist);
    }
    lod.addLevel(new THREE.Group(), cullDist);
    activeLODs.push(lod);
    return lod;
  }

  const makeTransform = (x, y, z, rx, ry, rz, sx, sy, sz, color = null) => ({
    pos: new THREE.Vector3(x, y, z),
    quat: new THREE.Quaternion().setFromEuler(new THREE.Euler(rx, ry, rz)),
    scale: new THREE.Vector3(sx, sy, sz),
    color
  });

  // Shared helpers for Stage 2 Streaming Queue
  let streamStarted = false;
  let storedGltfLoader = null;
  const loadedStreamed = {};
  const pendingBuildQueue = [];
  const foliageGroupsDone = { trees: false, bushes: false, logs: false, flowers: false, grass: false };

  function buildStreamedAssetNow(item) {
    const { key, gltf } = item;
    if (!gltf) return;

    // 1. Ground PBR Texture Extraction (1024px) + Immediate High-Poly Scan Mesh Disposal
    if (key === 'groundPine') {
      const maps = extractGroundPBRMaps(gltf, 1024);
      if (maps.map) {
        splatUniforms.uTexPine.value = maps.map;
        splatUniforms.uUseExtracted.value = 1.0;
      }
      if (maps.normalMap) splatUniforms.uNormPine.value = maps.normalMap;
      return;
    }
    if (key === 'groundRock') {
      const maps = extractGroundPBRMaps(gltf, 1024);
      if (maps.map) splatUniforms.uTexRock.value = maps.map;
      if (maps.normalMap) splatUniforms.uNormRock.value = maps.normalMap;
      return;
    }
    if (key === 'groundTundra') {
      const maps = extractGroundPBRMaps(gltf, 1024);
      if (maps.map) splatUniforms.uTexTundra.value = maps.map;
      return;
    }
    if (key === 'groundMud') {
      const maps = extractGroundPBRMaps(gltf, 1024);
      if (maps.map) splatUniforms.uTexMud.value = maps.map;
      return;
    }
    if (key === 'groundMossConcrete') {
      const maps = extractGroundPBRMaps(gltf, 1024);
      if (maps.map) splatUniforms.uTexMossConcrete.value = maps.map;
      if (maps.normalMap) splatUniforms.uNormMossConcrete.value = maps.normalMap;
      return;
    }

    // 2. Japanese Stone Lanterns (Instanced along Shrine / Sanctuary / Launchpad Paths)
    if (key === 'japaneseLantern') {
      const lanternAsset = extractNormalizedAsset(gltf.scene, {
        targetHeight: 2.35,
        keepOpaque: true,
        minRoughness: 0.78,
        maxTexDim: 512
      });
      if (lanternAsset) {
        const transforms = [];
        for (let i = 0; i < lanternCoords.length; i++) {
          const [lx, lz] = lanternCoords[i];
          const ly = getTerrainHeight(lx, lz);
          transforms.push(makeTransform(lx, ly - 0.02, lz, 0, i * 0.9, 0, 1, 1, 1));
        }
        spawnInstancedAsset(lanternAsset, transforms, { collider: false });
      }
      return;
    }

    // 3. Industrial Concrete Barrier Sheets & Weathered Support Columns
    if (key === 'industrialSheet') {
      const sheetAsset = extractNormalizedAsset(gltf.scene, {
        targetLength: 3.45,
        keepOpaque: true,
        minRoughness: 0.85,
        maxTexDim: 512
      });
      if (sheetAsset) {
        const transforms = barrierSpots.map(([bx, bz, ry]) =>
          makeTransform(bx, getTerrainHeight(bx, bz) - 0.03, bz, 0, ry, 0, 1, 1, 1)
        );
        spawnInstancedAsset(sheetAsset, transforms, { collider: false });
      }
      return;
    }
    if (key === 'industrialCol') {
      const colAsset = extractNormalizedAsset(gltf.scene, {
        targetHeight: 2.65,
        keepOpaque: true,
        minRoughness: 0.88,
        maxTexDim: 512
      });
      if (colAsset) {
        const colSpots = [
          [-26.5, 11.2, 0.2], [-26.5, -11.2, -0.4],
          [26.2, 34.2, 0.7], [38.5, 29.2, 1.1]
        ];
        const transforms = [];
        for (const [cx, cz, ry] of colSpots) {
          const cy = getTerrainHeight(cx, cz);
          transforms.push(makeTransform(cx, cy - 0.04, cz, 0, ry, 0, 1, 1, 1));
          addCircleObstacle(cx, cz, 0.48);
        }
        spawnInstancedAsset(colAsset, transforms, { collider: false });
      }
      return;
    }

    // 4. Heavy Stone Fireplace outside Workshop (LOD0 250k -> LOD1 Stone Ring -> LOD2 Culled)
    if (key === 'stoneFireplace') {
      const fpAsset = extractNormalizedAsset(gltf.scene, {
        targetHeight: 1.55,
        keepOpaque: true,
        minRoughness: 0.86,
        maxTexDim: 512
      });
      if (fpAsset) {
        const hi = buildAssetGroup(fpAsset, { castShadow: false, receiveShadow: true });
        const proxyGeo = new THREE.CylinderGeometry(0.75, 0.88, 0.72, 10);
        proxyGeo.translate(0, 0.36, 0);
        const fpLOD = createAssetLOD(hi, proxyGeo, templeStoneMat, 26, 66);
        fpLOD.position.set(burnX, burnGroundY - 0.02, burnZ);
        fpLOD.rotation.y = 0.45;
        zoneWorkshopGroup.add(fpLOD);
      }
      return;
    }

    // 5. Ancient Temple (LOD0 'Templa' -> LOD1 Block Proxy -> LOD2 Culled)
    if (key === 'temple') {
      const templeAsset = extractNormalizedAsset(gltf.scene, {
        filter: (ch) => ch.name === 'Templa' || (ch.parent && ch.parent.name === 'Templa'),
        targetHeight: 9.8,
        keepOpaque: true,
        minRoughness: 0.72,
        maxTexDim: 1024
      });
      if (templeAsset) {
        const tx = 49.0;
        const tz = -4.5;
        const bw = Math.max(templeAsset.size.x, 5.5);
        const bd = Math.max(templeAsset.size.z, 5.5);
        const hi = buildAssetGroup(templeAsset, { castShadow: true, receiveShadow: true });
        const proxyGeo = new THREE.BoxGeometry(bw * 0.85, templeAsset.size.y * 0.78, bd * 0.85);
        proxyGeo.translate(0, templeAsset.size.y * 0.39, 0);
        const templeLOD = createAssetLOD(hi, proxyGeo, templeStoneMat, 48, 95);
        templeLOD.position.set(tx, tpBaseY + 0.02, tz);
        templeLOD.rotation.y = -Math.PI * 0.5;
        zoneTempleGroup.add(templeLOD);
        worldColliders.push(templeLOD);
        addBoxObstacle(tx, tz, bw * 0.88, bd * 0.88);
        const colBox = new THREE.Mesh(
          new THREE.BoxGeometry(bw * 0.88, templeAsset.size.y, bd * 0.88),
          new THREE.MeshBasicMaterial()
        );
        colBox.position.set(tx, tpBaseY + templeAsset.size.y * 0.5, tz);
        colBox.updateMatrixWorld(true);
        bulletColliders.push(colBox);
      }
      return;
    }

    // 6. Sacred Buddha Statues (East Terrace Sanctuary + North Ancient Ruin Circle)
    if (key === 'buddha') {
      const buddhaAsset = extractNormalizedAsset(gltf.scene, {
        targetHeight: 4.5,
        keepOpaque: true,
        minRoughness: 0.62,
        envMapIntensity: 0.32,
        maxTexDim: 1024
      });
      if (buddhaAsset) {
        spawnSingleAsset(buddhaAsset, buddhaTerraceX, tpBaseY + 1.36, buddhaTerraceZ, -Math.PI * 0.62, 1.0, { castShadow: false, parent: zoneTempleGroup });
        const bProxy1 = new THREE.Mesh(new THREE.CylinderGeometry(1.5, 1.65, 4.2, 8), new THREE.MeshBasicMaterial());
        bProxy1.position.set(buddhaTerraceX, tpBaseY + 3.2, buddhaTerraceZ);
        bProxy1.updateMatrixWorld(true);
        bulletColliders.push(bProxy1);

        spawnSingleAsset(buddhaAsset, northBuddhaX, northBuddhaGroundY + 1.02, northBuddhaZ, 0, 0.84, { castShadow: false, parent: zoneRuinsGroup });
        const bProxy2 = new THREE.Mesh(new THREE.CylinderGeometry(1.25, 1.35, 3.6, 8), new THREE.MeshBasicMaterial());
        bProxy2.position.set(northBuddhaX, northBuddhaGroundY + 2.6, northBuddhaZ);
        bProxy2.updateMatrixWorld(true);
        bulletColliders.push(bProxy2);
      }
      return;
    }

    // 7. Haunted / Undead Outpost House
    if (key === 'undeadHouse') {
      const houseScene = gltf.scene;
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
      zoneWorkshopGroup.add(houseWrap);
      worldColliders.push(houseWrap);
      const colW = hSize.x * s * 0.78;
      const colD = hSize.z * s * 0.76;
      addBoxObstacle(hx, hz, colW, colD, 0.12);
      const colBox = new THREE.Mesh(new THREE.BoxGeometry(colW, hSize.y * s * 0.92, colD), new THREE.MeshBasicMaterial());
      colBox.position.set(hx, hy + (hSize.y * s) * 0.48, hz);
      colBox.rotation.y = 0.12;
      colBox.updateMatrixWorld(true);
      bulletColliders.push(colBox);
      return;
    }

    // 8. Crashed Sci-Fi Spaceship
    if (key === 'spaceship') {
      const shipAsset = extractNormalizedAsset(gltf.scene, {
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
        spawnSingleAsset(shipAsset, sx, sy - 0.25, sz, 0.65, 1.0, { rotX: 0.18, rotZ: -0.22, castShadow: true, parent: zoneCrashGroup });
        addBoxObstacle(sx, sz, 4.4, 6.2, 0.65);
        const colBox = new THREE.Mesh(new THREE.BoxGeometry(4.4, 2.8, 6.2), new THREE.MeshBasicMaterial());
        colBox.position.set(sx, sy + 1.3, sz);
        colBox.rotation.y = 0.65;
        colBox.updateMatrixWorld(true);
        bulletColliders.push(colBox);
      }
      return;
    }

    // 9. Modular Boss_Fight_Arena Carved Ruins replacing procedural BoxGeometry arches!
    if (key === 'bossArena') {
      const extractPiece = (rx, targetH) =>
        extractNormalizedAsset(gltf.scene, {
          filter: (ch) => rx.test(ch.name),
          targetHeight: targetH,
          keepOpaque: true,
          minRoughness: 0.82,
          maxTexDim: 512
        });

      const middleArch = extractPiece(/MiddleArch/i, 6.0);
      const brokenArches = [
        extractPiece(/archbroken1/i, 4.4),
        extractPiece(/archbroken2/i, 4.4),
        extractPiece(/archbroken3/i, 4.2),
        extractPiece(/archbroken4/i, 4.2)
      ].filter(Boolean);

      if (middleArch) {
        const gy = getTerrainHeight(0, -27.5);
        spawnSingleAsset(middleArch, 0, gy - 0.12, -27.5, 0, 1.0, { parent: zoneRuinsGroup, collider: false });
        for (const sx of [-2.8, 2.8]) addCircleObstacle(sx, -27.5, 0.72);
      }
      if (brokenArches.length > 0) {
        const archSpots = [
          [-8.8, -34.0, 1.15, zoneRuinsGroup],
          [8.8, -34.0, -1.15, zoneRuinsGroup],
          [-7.5, -44.2, 2.25, zoneRuinsGroup],
          [7.5, -44.2, -2.25, zoneRuinsGroup],
          [32.5, -16.5, 0.38, zoneTempleGroup],
          [57.0, 14.5, -0.82, zoneTempleGroup],
          [-16.5, 22.0, 0.72, scene],
          [18.0, 26.0, -0.65, scene]
        ];
        archSpots.forEach(([ax, az, ry, parentGrp], idx) => {
          const piece = brokenArches[idx % brokenArches.length];
          const gy = getTerrainHeight(ax, az);
          spawnSingleAsset(piece, ax, gy - 0.12, az, ry, 1.0, { parent: parentGrp, collider: false });
          addCircleObstacle(ax - Math.cos(ry) * 1.6, az + Math.sin(ry) * 1.6, 0.65);
          addCircleObstacle(ax + Math.cos(ry) * 1.6, az - Math.sin(ry) * 1.6, 0.65);
        });
      }
      // Lightweight bullet collision proxy for Boss_Fight_Arena arches
      const ruinColMesh = new THREE.Mesh(
        new THREE.CylinderGeometry(0.68, 0.72, 4.4, 8),
        new THREE.MeshBasicMaterial()
      );
      const ruinSpotCoords = [
        [-2.8, -27.5], [2.8, -27.5],
        [-8.8, -34.0], [8.8, -34.0], [-7.5, -44.2], [7.5, -44.2]
      ];
      for (const [rx, rz] of ruinSpotCoords) {
        const m = ruinColMesh.clone();
        m.position.set(rx, getTerrainHeight(rx, rz) + 2.2, rz);
        m.updateMatrixWorld(true);
        bulletColliders.push(m);
      }
      return;
    }

    // 10. Foliage Groups (Trees, Bushes, Logs/Stumps, Flowers, Dense Grass Vegetation Mix & Clovers)
    if (!foliageGroupsDone.trees &&
      ['treeMaple', 'treeOakSet', 'treePine', 'treePoplar', 'treesWeb6', 'treeFree1', 'treeFree2', 'treeFree3', 'treeFan1', 'treeFan2', 'treeFan3', 'treePineScan'].every((k) => k in loadedStreamed)) {
      foliageGroupsDone.trees = true;
      buildTreesSection();
      return;
    }
    if (!foliageGroupsDone.bushes &&
      ['bushFan5', 'bushFan6', 'bushWeb4', 'bushWeb5'].every((k) => k in loadedStreamed)) {
      foliageGroupsDone.bushes = true;
      buildBushesSection();
      return;
    }
    if (!foliageGroupsDone.logs &&
      ['fallenLog', 'fallenBranch', 'treeStump'].every((k) => k in loadedStreamed)) {
      foliageGroupsDone.logs = true;
      buildLogsSection();
      return;
    }
    if (!foliageGroupsDone.flowers &&
      ['flowersWeb3', 'plantWeb1', 'plantWeb2'].every((k) => k in loadedStreamed)) {
      foliageGroupsDone.flowers = true;
      buildFlowersSection();
      return;
    }
    if (!foliageGroupsDone.grass &&
      ['grassVegMix', 'clovers', 'grass1', 'grass5', 'grass7'].every((k) => k in loadedStreamed)) {
      foliageGroupsDone.grass = true;
      buildGrassSection();
    }
  }

  function buildTreesSection() {
    const heroTreeSpecies = [];
    const lightTreeSpecies = [];
    const registerTree = (gltf, opts, isHero = false) => {
      if (!gltf) return;
      const asset = extractNormalizedAsset(gltf.scene, {
        ...opts,
        isFoliage: false,
        useLambert: true,
        stripDetailMaps: true,
        maxTexDim: isHero ? 512 : 384
      });
      if (asset) {
        const entry = { asset, transforms: [], weight: opts.weight || 1, trunkRadius: opts.trunkRadius || 0.58 };
        if (isHero) heroTreeSpecies.push(entry);
        else lightTreeSpecies.push(entry);
      }
    };

    registerTree(loadedStreamed.treeMaple, { targetHeight: 8.8, weight: 2.2, trunkRadius: 0.56 }, true);
    registerTree(loadedStreamed.treePine, { targetHeight: 11.4, weight: 2.4, trunkRadius: 0.60 }, true);
    if (loadedStreamed.treeOakSet) {
      // Only extract bareOak (single grounded trunk Object_3 + canopy Object_2); Object_4/5 share a merged canopy with floating height offsets
      const bareOak = extractNormalizedAsset(loadedStreamed.treeOakSet.scene, {
        filter: (ch) => /^(Object_2|Object_3)$/i.test(ch.name),
        targetHeight: 9.6,
        useLambert: true,
        stripDetailMaps: true,
        alphaTest: 0.35,
        maxTexDim: 512
      });
      if (bareOak) lightTreeSpecies.push({ asset: bareOak, transforms: [], weight: 0.9, trunkRadius: 0.62 });
    }
    registerTree(loadedStreamed.treeFan1, { targetHeight: 9.4, weight: 2.0, trunkRadius: 0.62 }, true);
    registerTree(loadedStreamed.treeFan2, { targetHeight: 8.8, weight: 1.6, trunkRadius: 0.58 }, true);
    registerTree(loadedStreamed.treeFan3, { targetHeight: 9.0, weight: 1.6, trunkRadius: 0.60 }, true);
    if (loadedStreamed.treePineScan) {
      // Split the two trees inside Lowpoly_Scan_Trees_Pack so neither trunk floats above the other's base!
      const pineCrazy = extractNormalizedAsset(loadedStreamed.treePineScan.scene, {
        filter: (ch) => /^(CrazyRootsLOW_CrazyRootsLOW_0|leaves_NeedlesLOW_0)$/i.test(ch.name),
        targetHeight: 10.6,
        useLambert: true,
        stripDetailMaps: true,
        alphaTest: 0.28,
        maxTexDim: 512
      });
      if (pineCrazy) heroTreeSpecies.push({ asset: pineCrazy, transforms: [], weight: 1.4, trunkRadius: 0.60 });

      const pineGraf = extractNormalizedAsset(loadedStreamed.treePineScan.scene, {
        filter: (ch) => /^(GrafTree2LOW_GrafTree2LOW_0|leaves1_NeedlesLOW_0|leaves2_NeedlesLOW_0)$/i.test(ch.name),
        targetHeight: 9.8,
        useLambert: true,
        stripDetailMaps: true,
        alphaTest: 0.28,
        maxTexDim: 512
      });
      if (pineGraf) heroTreeSpecies.push({ asset: pineGraf, transforms: [], weight: 1.2, trunkRadius: 0.58 });
    }

    registerTree(loadedStreamed.treePoplar, { targetHeight: 11.4, weight: 2.4, trunkRadius: 0.55 }, false);
    if (loadedStreamed.treesWeb6) {
      for (const [prefix, h, w] of [
        ['tree-stylized-01_', 8.6, 2.0],
        ['tree-stylized-04-green_', 9.6, 2.4],
        ['tree-stylized-05-autumn-brown_', 8.9, 1.8]
      ]) {
        const asset = extractNormalizedAsset(loadedStreamed.treesWeb6.scene, {
          filter: (ch) => ch.name.startsWith(prefix),
          targetHeight: h,
          useLambert: true,
          stripDetailMaps: true,
          maxTexDim: 384
        });
        if (asset) lightTreeSpecies.push({ asset, transforms: [], weight: w, trunkRadius: 0.52 });
      }
    }
    registerTree(loadedStreamed.treeFree1, { targetHeight: 8.8, weight: 1.5, trunkRadius: 0.5 }, false);
    registerTree(loadedStreamed.treeFree2, { targetHeight: 9.4, weight: 1.5, trunkRadius: 0.5 }, false);
    registerTree(loadedStreamed.treeFree3, { targetHeight: 8.6, weight: 1.4, trunkRadius: 0.5 }, false);

    const allSpecies = [...heroTreeSpecies, ...lightTreeSpecies];
    const totalWeight = allSpecies.reduce((s, sp) => s + sp.weight, 0);
    const pickTreeSpecies = () => {
      let r = rng() * totalWeight;
      for (const sp of allSpecies) {
        r -= sp.weight;
        if (r <= 0) return sp;
      }
      return allSpecies[0];
    };

    const treeCoords = [];
    const totalTreeTarget = 116;
    if (allSpecies.length > 0) {
      for (let attempt = 0; attempt < 720 && treeCoords.length < totalTreeTarget; attempt++) {
        const ang = rng() * Math.PI * 2;
        const dist = 18 + rng() * 68;
        const tx = Math.cos(ang) * dist;
        const tz = Math.sin(ang) * dist;

        if (Math.abs(tz) < 6.8 && tx > -34 && tx < 30) continue;
        if (Math.abs(tx) < 6.5 && tz > -48 && tz < 30) continue;
        if (tx > -58 && tx < -20 && Math.abs(tz) < 25) continue;
        if (tx > 21 && tx < 65 && Math.abs(tz) < 24) continue;
        if (Math.hypot(tx, tz + 38) < 13.5) continue;
        if (Math.hypot(tx + 24, tz - 33) < 8.5) continue;
        if (Math.hypot(tx - LAUNCHPAD_POS.x, tz - LAUNCHPAD_POS.z) < 14.2) continue;
        if (getCreekFactor(tx, tz) > 0.16) continue;

        let tooClose = false;
        for (const prev of treeCoords) {
          if ((prev.x - tx) ** 2 + (prev.z - tz) ** 2 < 32) {
            tooClose = true;
            break;
          }
        }
        if (tooClose) continue;

        const ty = getTerrainHeight(tx, tz);
        // Sample surrounding footprint terrain height so sloped hills never leave any side of a trunk floating!
        const minSlopeY = Math.min(
          ty,
          getTerrainHeight(tx - 1.15, tz),
          getTerrainHeight(tx + 1.15, tz),
          getTerrainHeight(tx, tz - 1.15),
          getTerrainHeight(tx, tz + 1.15)
        );
        const sc = 0.88 + rng() * 0.54;
        const sp = pickTreeSpecies();
        const rotY = rng() * Math.PI * 2;

        sp.transforms.push(
          makeTransform(
            tx,
            minSlopeY - 0.30,
            tz,
            (rng() - 0.5) * 0.04,
            rotY,
            (rng() - 0.5) * 0.04,
            sc,
            sc * (0.94 + rng() * 0.14),
            sc,
            new THREE.Color().setRGB(0.88 + rng() * 0.2, 0.88 + rng() * 0.2, 0.88 + rng() * 0.18)
          )
        );
        treeCoords.push({ x: tx, z: tz, y: ty, scale: sc });
        if (dist < 76) addCircleObstacle(tx, tz, sp.trunkRadius * sc);
      }

      for (const sp of allSpecies) spawnInstancedAsset(sp.asset, sp.transforms, { collider: false, chunked: true, renderOrder: 2 });
    }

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
  }

  function buildBushesSection() {
    const heroBushes = [];
    const lightBushes = [];
    for (const [k, h, isHero] of [
      ['bushFan5', 1.85, true],
      ['bushFan6', 1.65, true],
      ['bushWeb4', 1.25, false],
      ['bushWeb5', 1.45, false]
    ]) {
      const gltf = loadedStreamed[k];
      if (!gltf) continue;
      const asset = extractNormalizedAsset(gltf.scene, {
        targetHeight: h,
        isFoliage: true,
        useLambert: true,
        stripDetailMaps: true,
        maxTexDim: 384
      });
      if (asset) (isHero ? heroBushes : lightBushes).push({ asset, transforms: [] });
    }
    if (lightBushes.length > 0 || heroBushes.length > 0) {
      let bushPlaced = 0;
      for (let i = 0; i < 110 && bushPlaced < 72; i++) {
        const ang = rng() * Math.PI * 2;
        const dist = 12 + rng() * 58;
        const bx = Math.cos(ang) * dist;
        const bz = Math.sin(ang) * dist;
        if (Math.abs(bz) < 5.6 && bx > -32 && bx < 28) continue;
        if (Math.abs(bx) < 5.4 && bz > -44 && bz < 28) continue;
        if (bx > -50 && bx < -30 && Math.abs(bz) < 9.5) continue;
        if (Math.hypot(bx - LAUNCHPAD_POS.x, bz - LAUNCHPAD_POS.z) < 11.5) continue;
        if (getCreekFactor(bx, bz) > 0.18) continue;
        const by = getTerrainHeight(bx, bz);
        const sc = 0.92 + rng() * 0.65;
        const pool = [...heroBushes, ...lightBushes];
        const sp = pool[bushPlaced % pool.length];
        sp.transforms.push(
          makeTransform(bx, by - 0.06, bz, 0, rng() * Math.PI * 2, 0, sc, sc * (0.85 + rng() * 0.3), sc)
        );
        bushPlaced++;
      }
      for (const sp of heroBushes) spawnInstancedAsset(sp.asset, sp.transforms, { receiveShadow: false, chunked: true, renderOrder: 10 });
      for (const sp of lightBushes) spawnInstancedAsset(sp.asset, sp.transforms, { receiveShadow: false, chunked: true, renderOrder: 10 });
    }
  }

  function buildLogsSection() {
    const logAsset = loadedStreamed.fallenLog
      ? extractNormalizedAsset(loadedStreamed.fallenLog.scene, { targetLength: 3.6, keepOpaque: true, minRoughness: 0.85, maxTexDim: 512 })
      : null;
    const branchAsset = loadedStreamed.fallenBranch
      ? extractNormalizedAsset(loadedStreamed.fallenBranch.scene, { targetLength: 2.3, keepOpaque: true, minRoughness: 0.86, maxTexDim: 512 })
      : null;
    const stumpAsset = loadedStreamed.treeStump
      ? extractNormalizedAsset(loadedStreamed.treeStump.scene, { targetHeight: 1.05, keepOpaque: true, minRoughness: 0.88, maxTexDim: 512 })
      : null;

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
      if (addCoverCollision) {
        const bw = asset.size.x * scale * 0.88;
        const bd = asset.size.z * scale * 0.88;
        addBoxObstacle(lx, lz, Math.max(0.7, bw), Math.max(0.7, bd), yaw);
      }
      return makeTransform(lx, yMid, lz, rx, yaw, rz, scale, scale, scale);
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
        if (Math.hypot(lx - LAUNCHPAD_POS.x, lz - LAUNCHPAD_POS.z) < 13.5) continue;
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
        if (Math.hypot(bx - LAUNCHPAD_POS.x, bz - LAUNCHPAD_POS.z) < 12.0) continue;
        const tr = placeFallenLog(branchAsset, bx, bz, rng() * Math.PI * 2, 0.9 + rng() * 0.4, false);
        if (tr) branchTransforms.push(tr);
      }
      spawnInstancedAsset(branchAsset, branchTransforms, {});
    }

    if (stumpAsset) {
      const stumpTransforms = [];
      for (const [sx, sz, sc] of [[-16.2, -10.5, 1.1], [16.8, -13.5, 1.05], [-16.5, 12.2, 1.0], [17.2, 11.2, 1.12]]) {
        const sy = getTerrainHeight(sx, sz);
        stumpTransforms.push(makeTransform(sx, sy - 0.1, sz, 0, rng() * Math.PI * 2, 0, sc, sc, sc));
        addCircleObstacle(sx, sz, 0.75 * sc);
      }
      spawnInstancedAsset(stumpAsset, stumpTransforms, {});
    }
  }

  function buildFlowersSection() {
    const flowerAssets = [];
    if (loadedStreamed.flowersWeb3) {
      for (const [prefix, h] of [
        ['daisy-flower-diffuse-02', 0.72],
        ['daffodil-flower-01', 0.66],
        ['daffodil-flower-02', 0.66]
      ]) {
        const asset = extractNormalizedAsset(loadedStreamed.flowersWeb3.scene, {
          filter: (ch) => ch.name.startsWith(prefix),
          targetHeight: h,
          isFoliage: true,
          useLambert: true,
          stripDetailMaps: true,
          maxTexDim: 384,
          cullDist: 56
        });
        if (asset) flowerAssets.push({ asset, transforms: [] });
      }
    }
    for (const [pk, h] of [['plantWeb1', 0.56], ['plantWeb2', 0.52]]) {
      const gltf = loadedStreamed[pk];
      if (!gltf) continue;
      const asset = extractNormalizedAsset(gltf.scene, {
        targetHeight: h,
        isFoliage: true,
        useLambert: true,
        stripDetailMaps: true,
        maxTexDim: 384,
        cullDist: 56
      });
      if (asset) flowerAssets.push({ asset, transforms: [] });
    }
    if (flowerAssets.length > 0) {
      const flowerHubs = [
        [20.2, -6.2], [20.2, 6.2], [17.0, -6.0], [17.0, 6.0],
        [33.0, 12.2], [38.5, 12.2], [33.0, 6.5],
        [-36.5, -10.5], [-46.2, -10.8],
        [-5.8, -26.5], [5.8, -26.5], [-6.2, -35.5], [6.2, -35.5],
        [26.5, 34.5], [41.5, 32.0]
      ];
      for (const [hx, hz] of flowerHubs) {
        for (let k = 0; k < 5; k++) {
          const fx = hx + (rng() - 0.5) * 3.6;
          const fz = hz + (rng() - 0.5) * 3.6;
          const fy = getTerrainHeight(fx, fz);
          const sc = 0.95 + rng() * 0.55;
          const sp = flowerAssets[(k + Math.floor(rng() * flowerAssets.length)) % flowerAssets.length];
          sp.transforms.push(makeTransform(fx, fy - 0.02, fz, 0, rng() * Math.PI * 2, 0, sc, sc, sc));
        }
      }
      let fCount = 0;
      for (let attempt = 0; attempt < 680 && fCount < 165; attempt++) {
        const ang = rng() * Math.PI * 2;
        const dist = 10.0 + rng() * 54;
        const fx = Math.cos(ang) * dist;
        const fz = Math.sin(ang) * dist;
        if (Math.abs(fz) < 4.5 && fx > -31 && fx < 23) continue;
        if (Math.abs(fx) < 4.5 && Math.abs(fz) < 27) continue;
        if (fx > -53 && fx < -31 && Math.abs(fz) < 10) continue;
        if (fx > 27.5 && fx < 62 && Math.abs(fz) < 22) continue;
        if (Math.hypot(fx - LAUNCHPAD_POS.x, fz - LAUNCHPAD_POS.z) < 8.4) continue;
        if (getCreekFactor(fx, fz) > 0.25) continue;
        const fy = getTerrainHeight(fx, fz);
        const sc = 0.92 + rng() * 0.65;
        const sp = flowerAssets[fCount % flowerAssets.length];
        sp.transforms.push(makeTransform(fx, fy - 0.02, fz, 0, rng() * Math.PI * 2, 0, sc, sc, sc));
        fCount++;
      }
      for (const sp of flowerAssets) spawnInstancedAsset(sp.asset, sp.transforms, { receiveShadow: false, chunked: true, renderOrder: 10 });
    }
  }

  function buildGrassSection() {
    const grassMixTemplates = [];
    const grassPackSpecies = [];

    // Extract 1 clean upright prototype per unique material from grass_vegitation_mix.glb (ignoring world scatter offsets!)
    if (loadedStreamed.grassVegMix) {
      loadedStreamed.grassVegMix.scene.updateMatrixWorld(true);
      const repMeshByMat = new Map();
      loadedStreamed.grassVegMix.scene.traverse((ch) => {
        if (!ch.isMesh || !ch.geometry || !ch.material) return;
        const matKey = Array.isArray(ch.material) ? ch.material[0] : ch.material;
        if (!repMeshByMat.has(matKey)) repMeshByMat.set(matKey, ch);
      });
      for (const [matObj, repMesh] of repMeshByMat.entries()) {
        const probeBox = new THREE.Box3();
        const probeGeo = repMesh.geometry.clone();
        probeGeo.applyMatrix4(repMesh.matrixWorld);
        probeGeo.computeBoundingBox();
        probeBox.copy(probeGeo.boundingBox);
        probeGeo.dispose();
        const sz = probeBox.getSize(new THREE.Vector3());
        if (sz.y < 0.005) continue;
        const horiz = Math.max(sz.x, sz.z);
        const isGroundCarpet = sz.y < horiz * 0.14;
        const isTuftMat = !isGroundCarpet && sz.y < horiz * 0.34;
        const asset = extractNormalizedAsset(loadedStreamed.grassVegMix.scene, {
          filter: (ch) => ch === repMesh,
          ...(isGroundCarpet
            ? { targetLength: 2.35 }
            : isTuftMat
              ? { targetLength: 1.72 }
              : { targetHeight: THREE.MathUtils.clamp(sz.y > horiz * 0.7 ? 0.74 : 0.66, 0.56, 0.78) }),
          isFoliage: true,
          useLambert: true,
          stripDetailMaps: true,
          alphaTest: isGroundCarpet ? 0.08 : 0.18,
          maxTexDim: 512,
          cullDist: 68,
          windAmp: isGroundCarpet ? 0.045 : 0.115,
          windFreq: 2.35,
          windBaseY: 0.03,
          windHeightSpan: isGroundCarpet ? 0.25 : 0.68
        });
        if (asset) {
          grassMixTemplates.push({
            asset,
            yBoost: isGroundCarpet ? 2.15 : isTuftMat ? 1.72 : 1.12,
            weight: isGroundCarpet ? 1 : isTuftMat ? 3 : 2,
            transforms: []
          });
        }
      }
    }

    // Extract single clover clump D01 from clovers_plants_foliage.glb
    if (loadedStreamed.clovers) {
      const cloverAsset = extractNormalizedAsset(loadedStreamed.clovers.scene, {
        filter: (ch) => ch.name === 'D01_phong2_0',
        targetLength: 1.55,
        isFoliage: true,
        useLambert: true,
        stripDetailMaps: true,
        alphaTest: 0.28,
        maxTexDim: 512,
        cullDist: 56,
        windAmp: 0.04,
        windFreq: 2.0,
        windBaseY: 0.02,
        windHeightSpan: 0.24
      });
      if (cloverAsset) grassPackSpecies.push({ asset: cloverAsset, transforms: [] });
    }

    for (const [gk, h] of [['grass1', 0.56], ['grass5', 0.52], ['grass7', 0.58]]) {
      const gltf = loadedStreamed[gk];
      if (!gltf) continue;
      const asset = extractNormalizedAsset(gltf.scene, {
        targetHeight: h,
        isFoliage: true,
        useLambert: true,
        stripDetailMaps: true,
        maxTexDim: 384,
        cullDist: 52,
        windAmp: 0.08,
        windFreq: 2.2,
        windBaseY: 0.05,
        windHeightSpan: 0.56
      });
      if (asset) grassPackSpecies.push({ asset, transforms: [] });
    }

    const isValidGrassSpot = (gx, gz) => {
      if (Math.abs(gz) < 4.4 && gx > -32 && gx < 23) return false;
      if (Math.abs(gx) < 4.4 && gz > -28 && gz < 28) return false;
      if (Math.hypot(gx, gz) < 11.8) return false;
      if (gx > -53.5 && gx < -31 && Math.abs(gz) < 9.5) return false;
      if (gx > -47.5 && gx < -35.5 && gz > -20 && gz < -10) return false;
      if (gx > 27.6 && gx < 62.5 && Math.abs(gz) < 22) return false;
      if (Math.hypot(gx - LAUNCHPAD_POS.x, gz - LAUNCHPAD_POS.z) < 7.6) return false;
      if (getCreekFactor(gx, gz) > 0.24) return false;
      return true;
    };

    // Dominant lush grass_vegitation_mix scatter across meadows, pathsides, outskirts & launchpad perimeter (2,150 clumps!)
    if (grassMixTemplates.length > 0) {
      const mixPool = [];
      for (const tpl of grassMixTemplates) {
        for (let w = 0; w < tpl.weight; w++) mixPool.push(tpl);
      }
      let mCount = 0;
      const targetMix = 2150;
      for (let attempt = 0; attempt < 6200 && mCount < targetMix; attempt++) {
        const ang = rng() * Math.PI * 2;
        const dist = 9.0 + Math.pow(rng(), 0.78) * 58.0;
        const gx = Math.cos(ang) * dist;
        const gz = Math.sin(ang) * dist;
        if (!isValidGrassSpot(gx, gz)) continue;
        const gy = getTerrainHeight(gx, gz);
        const sc = 0.96 + rng() * 0.72;
        const sp = mixPool[mCount % mixPool.length];
        sp.transforms.push(
          makeTransform(
            gx,
            gy - 0.008,
            gz,
            (rng() - 0.5) * 0.12,
            rng() * Math.PI * 2,
            (rng() - 0.5) * 0.12,
            sc,
            sc * sp.yBoost * (0.88 + rng() * 0.36),
            sc,
            new THREE.Color().setRGB(0.92 + rng() * 0.24, 0.96 + rng() * 0.22, 0.86 + rng() * 0.22)
          )
        );
        mCount++;
      }
      for (const sp of grassMixTemplates) {
        spawnInstancedAsset(sp.asset, sp.transforms, { receiveShadow: false, chunked: true, renderOrder: 10 });
      }
    }

    // Subtle secondary Clovers & Realistic_Grass_Pack accent (280 clumps total so grass_vegitation_mix stays primary)
    if (grassPackSpecies.length > 0) {
      let gCount = 0;
      const targetGrass = 280;
      for (let attempt = 0; attempt < 1100 && gCount < targetGrass; attempt++) {
        const ang = rng() * Math.PI * 2;
        const dist = 9.5 + Math.sqrt(rng()) * 54.0;
        const gx = Math.cos(ang) * dist;
        const gz = Math.sin(ang) * dist;
        if (!isValidGrassSpot(gx, gz)) continue;
        const gy = getTerrainHeight(gx, gz);
        const sc = 0.88 + rng() * 0.62;
        const sp = grassPackSpecies[gCount % grassPackSpecies.length];
        sp.transforms.push(
          makeTransform(
            gx,
            gy - 0.015,
            gz,
            (rng() - 0.5) * 0.10,
            rng() * Math.PI * 2,
            (rng() - 0.5) * 0.10,
            sc,
            sc * (0.88 + rng() * 0.35),
            sc,
            new THREE.Color().setRGB(0.88 + rng() * 0.22, 0.92 + rng() * 0.20, 0.84 + rng() * 0.20)
          )
        );
        gCount++;
      }
      for (const sp of grassPackSpecies) {
        spawnInstancedAsset(sp.asset, sp.transforms, { receiveShadow: false, chunked: true, renderOrder: 10 });
      }
    }
  }

  // Stage 1: Fast Core Boot (ONLY Teleporter Pad + Radar Battery + immediate collision proxies)
  async function loadLibraryAssets(gltfLoader, onProgress) {
    storedGltfLoader = gltfLoader;
    const coreEntries = Object.entries(CORE_PROPS);
    const loadedCore = {};
    const prog = new Array(coreEntries.length).fill(0);

    const emitProgress = () => {
      if (!onProgress) return;
      onProgress(prog.reduce((a, b) => a + b, 0) / coreEntries.length);
    };

    await Promise.all(
      coreEntries.map(([key, url], idx) =>
        new Promise((resolve) => {
          gltfLoader.load(
            url,
            (gltf) => {
              loadedCore[key] = gltf;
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
              console.warn(`Optional core prop ${key}:`, err?.message || err);
              prog[idx] = 1;
              emitProgress();
              resolve();
            }
          );
        })
      )
    );

    // Mount Sci-Fi Mobile Teleporter + Exact Rear Bezier Cable Terminal Snap for Compact Radar Battery
    if (loadedCore.teleporter) {
      const tpRoot = loadedCore.teleporter.scene;
      tpRoot.updateMatrixWorld(true);
      let padMesh = null;
      let cableMesh = null;
      tpRoot.traverse((ch) => {
        if (!ch.isMesh) return;
        ch.material = sanitizeMaterial(ch.material, { allowMetal: true, minRoughness: 0.32, envMapIntensity: 0.85, maxTexDim: 1024 });
        ch.castShadow = !isSoftwareGl;
        ch.receiveShadow = true;
        if (/cylinder/i.test(ch.name)) padMesh = ch;
        if (/bezier/i.test(ch.name)) cableMesh = ch;
      });

      // Measure pad cylinder in original space to compute unified scale (~4.9m pad width)
      const padBoxLocal = new THREE.Box3();
      if (padMesh) padBoxLocal.setFromObject(padMesh);
      else padBoxLocal.setFromObject(tpRoot);
      const padSize = padBoxLocal.getSize(new THREE.Vector3());
      const padCenter = padBoxLocal.getCenter(new THREE.Vector3());
      const fullBox = new THREE.Box3().setFromObject(tpRoot);
      const tpScale = 4.9 / Math.max(0.01, padSize.x, padSize.z);

      const tpWrapper = new THREE.Group();
      tpRoot.scale.setScalar(tpScale);
      tpRoot.position.set(-padCenter.x * tpScale, -fullBox.min.y * tpScale, -padCenter.z * tpScale);
      tpWrapper.add(tpRoot);
      tpWrapper.position.set(LAUNCHPAD_POS.x, lpDeckTopY - 0.01, LAUNCHPAD_POS.z);
      tpWrapper.rotation.y = teleporter.forwardYaw;
      scene.add(tpWrapper);
      tpWrapper.updateMatrixWorld(true);

      if (padMesh) {
        const padWorldBox = new THREE.Box3().setFromObject(padMesh);
        padWorldBox.getCenter(teleporter.padCenter);
        teleporter.padTopY = padWorldBox.max.y + 0.01;
        teleporterPadRing.position.set(teleporter.padCenter.x, teleporter.padTopY + 0.02, teleporter.padCenter.z);
        teleporterBeamMesh.position.set(teleporter.padCenter.x, teleporter.padTopY + 6.75, teleporter.padCenter.z);
      }

      // Trace BezierCurve_teleporter_0 world vertices to find farthest terminal away from padCenter!
      let cableEndWorld = new THREE.Vector3(LAUNCHPAD_POS.x - 4.4, lpDeckTopY, LAUNCHPAD_POS.z + 3.6);
      if (cableMesh && cableMesh.geometry && cableMesh.geometry.attributes.position) {
        cableMesh.updateMatrixWorld(true);
        const cAttr = cableMesh.geometry.attributes.position;
        const vTmp = new THREE.Vector3();
        let bestDistSq = -1;
        for (let i = 0; i < cAttr.count; i++) {
          vTmp.fromBufferAttribute(cAttr, i).applyMatrix4(cableMesh.matrixWorld);
          const dx = vTmp.x - teleporter.padCenter.x;
          const dz = vTmp.z - teleporter.padCenter.z;
          const dSq = dx * dx + dz * dz;
          if (dSq > bestDistSq) {
            bestDistSq = dSq;
            cableEndWorld.copy(vTmp);
          }
        }
      }
      teleporter.batteryPos.copy(cableEndWorld);
      teleporter.ready = true;

      if (loadedCore.radar) {
        // Preserve SkinnedMesh bone pose so the battery stands upright on its 4 feet instead of lying flat in bind pose!
        const radarRoot = loadedCore.radar.scene;
        radarRoot.traverse((ch) => {
          if (!ch.isMesh) return;
          ch.material = sanitizeMaterial(ch.material, {
            allowMetal: true,
            minRoughness: 0.36,
            envMapIntensity: 0.88,
            maxTexDim: 1024
          });
          ch.castShadow = !isSoftwareGl;
          ch.receiveShadow = true;
          ch.frustumCulled = false;
        });
        radarRoot.updateMatrixWorld(true);

        const posedBox = new THREE.Box3();
        const vTmp = new THREE.Vector3();
        radarRoot.traverse((ch) => {
          if (!ch.isMesh || !ch.geometry) return;
          if (ch.isSkinnedMesh && ch.skeleton) {
            ch.skeleton.update();
            const posAttr = ch.geometry.attributes.position;
            const step = posAttr.count > 12000 ? 3 : 1;
            for (let i = 0; i < posAttr.count; i += step) {
              ch.getVertexPosition(i, vTmp).applyMatrix4(ch.matrixWorld);
              posedBox.expandByPoint(vTmp);
            }
          } else {
            const b = new THREE.Box3().setFromObject(ch);
            posedBox.union(b);
          }
        });

        const posedSize = posedBox.getSize(new THREE.Vector3());
        const posedCenter = posedBox.getCenter(new THREE.Vector3());
        if (posedSize.y > 0.01) {
          const rScale = 2.35 / posedSize.y;
          radarRoot.scale.multiplyScalar(rScale);
          radarRoot.position.set(
            -posedCenter.x * rScale,
            -posedBox.min.y * rScale,
            -posedCenter.z * rScale
          );
          const radarHi = new THREE.Group();
          radarHi.add(radarRoot);

          const bx = cableEndWorld.x;
          const bz = cableEndWorld.z;
          const by = getTerrainHeight(bx, bz) - 0.02;
          const awayAngle = Math.atan2(bx - teleporter.padCenter.x, bz - teleporter.padCenter.z);
          const proxyGeo = new THREE.CylinderGeometry(0.62, 0.72, 2.25, 10);
          proxyGeo.translate(0, 1.12, 0);
          const radarLOD = createAssetLOD(radarHi, proxyGeo, darkIronMat, 42, 92);
          radarLOD.position.set(bx, by, bz);
          radarLOD.rotation.y = awayAngle;
          scene.add(radarLOD);
          worldColliders.push(radarLOD);
          addCircleObstacle(bx, bz, 1.05);
          addProxyCyl(bx, by + 1.12, bz, 0.82, 2.25);
        }
      }
    }

    // Merge immediate core bullet collision proxies
    const staticProxyGeo = mergeGroup(bulletProxyGeos);
    bulletProxyGeos.forEach((g) => g.dispose());
    bulletProxyGeos.length = 0;
    if (staticProxyGeo) {
      const staticProxyMesh = new THREE.Mesh(staticProxyGeo, new THREE.MeshBasicMaterial());
      staticProxyMesh.updateMatrixWorld(true);
      bulletColliders.push(staticProxyMesh);
    }

    if (onProgress) onProgress(1);
  }

  // Stage 2: Non-blocking Background Streaming Queue (distance-sorted, max 4 concurrent downloads)
  function startBackgroundStreaming() {
    if (streamStarted || !storedGltfLoader) return;
    streamStarted = true;

    const sortedQueue = [...STREAM_QUEUE_DEFS].sort((a, b) => {
      const da = Math.hypot(a.anchorX - LAUNCHPAD_POS.x, a.anchorZ - LAUNCHPAD_POS.z) + (a.priorityBoost || 0);
      const db = Math.hypot(b.anchorX - LAUNCHPAD_POS.x, b.anchorZ - LAUNCHPAD_POS.z) + (b.priorityBoost || 0);
      return da - db;
    });

    let qIdx = 0;
    let inFlight = 0;
    const pumpQueue = () => {
      while (inFlight < 4 && qIdx < sortedQueue.length) {
        const entry = sortedQueue[qIdx++];
        inFlight++;
        storedGltfLoader.load(
          entry.url,
          (gltf) => {
            inFlight--;
            loadedStreamed[entry.key] = gltf;
            pendingBuildQueue.push({ key: entry.key, gltf });
            pumpQueue();
          },
          undefined,
          (err) => {
            inFlight--;
            console.warn(`Optional streamed prop ${entry.key}:`, err?.message || err);
            loadedStreamed[entry.key] = null;
            pendingBuildQueue.push({ key: entry.key, gltf: null });
            pumpQueue();
          }
        );
      }
    };
    pumpQueue();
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
  let zoneCullAccum = 0;

  function updateEnvironment(elapsed, delta, playerPos, camera) {
    skyUniforms.uTime.value = elapsed;
    waterUniform.uTime.value = elapsed;
    splatUniforms.uTime.value = elapsed;
    windUniform.uTime.value = elapsed;
    teleporterBeamUniforms.uTime.value = elapsed;
    teleporterBeamUniforms.uBoost.value = THREE.MathUtils.damp(
      teleporterBeamUniforms.uBoost.value,
      teleporterBeamBoostTarget,
      5.5,
      delta
    );
    teleporterPadRingMat.opacity = 0.58 + Math.sin(elapsed * 4.2) * 0.14 + teleporterBeamUniforms.uBoost.value * 0.22;

    let builtThisFrame = 0;
    while (pendingBuildQueue.length > 0 && builtThisFrame < 2) {
      buildStreamedAssetNow(pendingBuildQueue.shift());
      builtThisFrame++;
    }

    if (playerPos) {
      windUniform.uCamPos.value.copy(playerPos);

      // Hysteresis distance culling for Zone Chunks (checked cleanly every ~120ms, 0 GC)
      zoneCullAccum += delta;
      if (zoneCullAccum >= 0.12) {
        zoneCullAccum = 0;
        for (let i = 0; i < zoneChunks.length; i++) {
          const zc = zoneChunks[i];
          const dx = playerPos.x - zc.x;
          const dz = playerPos.z - zc.z;
          const dSq = dx * dx + dz * dz;
          if (zc.group.visible && dSq > zc.exitR * zc.exitR) {
            zc.group.visible = false;
          } else if (!zc.group.visible && dSq < zc.enterR * zc.enterR) {
            zc.group.visible = true;
          }
        }
      }
    }

    if (camera) {
      for (let i = 0; i < activeLODs.length; i++) {
        activeLODs[i].update(camera);
      }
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
        eAttr.setXYZ(i, burnX + (Math.random() - 0.5) * 0.42, burnGroundY + 0.35, burnZ + (Math.random() - 0.5) * 0.42);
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
    teleporter,
    loadLibraryAssets,
    startBackgroundStreaming,
    resolveWorldCollision,
    isPositionClear,
    updateEnvironment,
    zoneMarkers: [
      { name: 'OUTPOST', x: -42, z: -4, color: '#f6ad55' },
      { name: 'TEMPLE', x: 46, z: 0, color: '#f6e05e' },
      { name: 'RUINS', x: 0, z: -38, color: '#68d391' },
      { name: 'CRASH', x: -24, z: 33, color: '#63b3ed' },
      { name: 'TELEPORT', x: LAUNCHPAD_POS.x, z: LAUNCHPAD_POS.z, color: '#38bdf8', isTeleporter: true }
    ]
  };
}
