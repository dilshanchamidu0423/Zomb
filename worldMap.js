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

// Smooth, continuous terrain heightfield across roads, workshop pad, temple terrace + stairs, and outer hills
export function getTerrainHeight(x, z) {
  // 1. Temple Terrace (East: x in [28, 62], z in [-22, 22]) with walkable stairs at x in [21.5, 28], z in [-4.5, 4.5]
  const tx = smoothstep(26.8, 28.2, x) * (1 - smoothstep(61.5, 63.2, x));
  const tz = smoothstep(-22.8, -21.2, z) * (1 - smoothstep(21.2, 22.8, z));
  const terraceMask = tx * tz;

  const stairX = smoothstep(21.5, 28.0, x);
  const stairZ = smoothstep(-4.8, -4.1, z) * (1 - smoothstep(4.1, 4.8, z));
  const stairHeight = stairX * stairZ * 1.25;

  const templeHeight = Math.max(terraceMask * 1.25, stairHeight);

  // 2. Workshop Concrete Pad (West: x in [-56, -24], z in [-22, 22])
  const wx = smoothstep(-57.0, -55.2, x) * (1 - smoothstep(-24.8, -23.0, x));
  const wz = smoothstep(-22.8, -21.2, z) * (1 - smoothstep(21.2, 22.8, z));
  const workshopPad = wx * wz * 0.08;

  // 3. Natural rolling forest ground outside the central crossroads & pads
  const dist = Math.hypot(x, z);
  const roadClear = smoothstep(5.5, 11.0, Math.abs(z)) * smoothstep(5.5, 11.0, Math.abs(x));
  const centerFlat = smoothstep(24, 46, dist);
  const n1 = tileableFbm((x + 170) / 340, (z + 170) / 340, 6, 4, 55) - 0.45;
  const n2 = tileableFbm((x + 170) / 340, (z + 170) / 340, 14, 3, 91) - 0.5;
  const rollingHills = (n1 * 3.6 + n2 * 1.1) * centerFlat * roadClear * (1 - terraceMask) * (1 - wx * wz);

  // 4. Outer Valley Rim Mountains (r > 78m) so horizon is naturally framed by forested ridges
  const rim = smoothstep(76, 145, dist);
  const rimNoise = tileableFbm((x + 200) / 400, (z + 200) / 400, 8, 4, 143);
  const outerRidge = rim * rim * (14 + rimNoise * 18);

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

// Create curved tapered branch geometry along a 3D spline
function createTaperedBranch(points, rStart, rEnd, tubularSegs = 12, radialSegs = 9) {
  const curve = new THREE.CatmullRomCurve3(points);
  const geo = new THREE.TubeGeometry(curve, tubularSegs, 1, radialSegs, false);
  const pos = geo.attributes.position;
  const ringStride = radialSegs + 1;
  const tmpCenter = new THREE.Vector3();
  const tmpVert = new THREE.Vector3();

  for (let i = 0; i <= tubularSegs; i++) {
    const t = i / tubularSegs;
    curve.getPointAt(t, tmpCenter);
    const radius = THREE.MathUtils.lerp(rStart, rEnd, Math.pow(t, 0.85));
    for (let j = 0; j < ringStride; j++) {
      const idx = i * ringStride + j;
      tmpVert.fromBufferAttribute(pos, idx);
      tmpVert.sub(tmpCenter).multiplyScalar(radius).add(tmpCenter);
      pos.setXYZ(idx, tmpVert.x, tmpVert.y, tmpVert.z);
    }
  }
  pos.needsUpdate = true;
  geo.computeVertexNormals();
  return geo;
}

// Curved 2-plane crossed botanical foliage cluster geometry (lush 54-leaf texture, 33% less overdraw)
function createBotanicalClusterGeometry(width = 2.6, height = 2.3) {
  const parts = [];
  for (let i = 0; i < 2; i++) {
    const plane = new THREE.PlaneGeometry(width, height, 2, 2);
    const pos = plane.attributes.position;
    for (let v = 0; v < pos.count; v++) {
      const px = pos.getX(v);
      const py = pos.getY(v);
      const arch = -0.22 * (px * px + py * py * 0.6);
      pos.setZ(v, arch);
    }
    plane.computeVertexNormals();
    plane.rotateY((i * Math.PI) / 2);
    plane.rotateX(i === 0 ? 0.14 : -0.14);
    parts.push(plane);
  }
  const merged = mergeGroup(parts);
  parts.forEach((p) => p.dispose());
  return merged;
}

// Curved 2-plane crossed grass/fern tuft geometry
function createGrassTuftGeometry(width = 1.15, height = 0.85) {
  const parts = [];
  for (let i = 0; i < 2; i++) {
    const plane = new THREE.PlaneGeometry(width, height, 2, 2);
    plane.translate(0, height * 0.48, 0);
    const pos = plane.attributes.position;
    for (let v = 0; v < pos.count; v++) {
      const py = pos.getY(v);
      const bend = Math.pow(Math.max(0, py / height), 1.7) * 0.24;
      pos.setZ(v, pos.getZ(v) + bend);
    }
    plane.computeVertexNormals();
    plane.rotateY((i * Math.PI) / 2);
    parts.push(plane);
  }
  const merged = mergeGroup(parts);
  parts.forEach((p) => p.dispose());
  return merged;
}

// Smooth subdivided displaced boulder geometry (detail 2 = 320 smooth tris, 4x faster than detail 3)
function createSmoothBoulderGeometry() {
  const geo = new THREE.IcosahedronGeometry(1, 2);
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

  const addCircleObstacle = (x, z, radius) => {
    obstacles.push({ type: 'circle', x, z, radius });
  };
  const addBoxObstacle = (x, z, fullW, fullD, rotY = 0) => {
    obstacles.push({
      type: 'box',
      x,
      z,
      hw: fullW * 0.5,
      hd: fullD * 0.5,
      cos: Math.cos(-rotY),
      sin: Math.sin(-rotY),
      cosW: Math.cos(rotY),
      sinW: Math.sin(rotY)
    });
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

        // Mie solar scattering & sun disc
        float sunCos = max(dot(dir, uSunDir), 0.0);
        sky += vec3(1.0, 0.78, 0.48) * pow(sunCos, 6.0) * 0.32;
        sky += vec3(1.0, 0.90, 0.70) * pow(sunCos, 64.0) * 0.55;
        sky += vec3(1.4, 1.32, 1.15) * smoothstep(0.9991, 0.9997, sunCos);

        // Soft drifting FBM cloud layer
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
  const skyDome = new THREE.Mesh(new THREE.SphereGeometry(260, 32, 20), skyMat);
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
  scene.fog = new THREE.FogExp2(0xc2cbd2, 0.0088);

  const hemiLight = new THREE.HemisphereLight(0xaad0ff, 0x454132, 1.05);
  scene.add(hemiLight);

  const sunLight = new THREE.DirectionalLight(0xfff0d4, 2.9);
  sunLight.position.copy(sunDirection).multiplyScalar(80);
  sunLight.castShadow = !isSoftwareGl;
  sunLight.shadow.mapSize.width = 1024;
  sunLight.shadow.mapSize.height = 1024;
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

  const bounceLight = new THREE.DirectionalLight(0x88b4dc, 0.45);
  bounceLight.position.set(-40, 25, -45);
  scene.add(bounceLight);

  // =========================================================
  // 3. SCULPTED TERRAIN WITH PRE-BAKED AO & BLENDED ROADWAYS
  // =========================================================
  const terrainSize = 340;
  const terrainSegs = 108;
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
    const onCenterPlaza = Math.hypot(x, z) < 13.5;

    const macro = tileableFbm((x + 170) / 340, (z + 170) / 340, 10, 3, 33);
    if (onMainRoad || onCenterPlaza) {
      cTemp.copy(cRoad).lerp(cEarth, macro * 0.35);
    } else if (x < -20 && x > -60 && Math.abs(z) < 25) {
      cTemp.copy(cEarth).lerp(cRoad, 0.55);
    } else {
      cTemp.copy(cGrass).lerp(cDeepMoss, macro);
      if (y > 2.2) cTemp.lerp(cDeepMoss, 0.45);
    }

    // Pre-bake ambient occlusion in workshop interior, temple terrace foot, and outer forest floor
    let ao = 1.0;
    if (x > -53 && x < -31 && Math.abs(z) < 9.2) ao *= 0.72;
    if (Math.abs(x - 27.5) < 2.2 && Math.abs(z) > 4.5 && Math.abs(z) < 22) ao *= 0.74;
    if (Math.hypot(x, z) > 30 && Math.abs(z) > 8 && (x > -18 || x < -58)) ao *= 0.86;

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

  // Paved Cracked Asphalt Crossroads & Workshop Yard Overlay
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
  // SHARED PBR MATERIALS FOR STRUCTURES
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

  const whiteStuccoMat = new THREE.MeshStandardMaterial({
    color: 0xe6dfd3,
    normalMap: tex.concrete.normalMap,
    normalScale: new THREE.Vector2(0.8, 0.8),
    roughnessMap: tex.concrete.roughnessMap,
    roughness: 0.88,
    metalness: 0.02
  });

  const clayTileMat = new THREE.MeshStandardMaterial({
    map: tex.clayTiles.map,
    normalMap: tex.clayTiles.normalMap,
    normalScale: new THREE.Vector2(1.45, 1.45),
    roughnessMap: tex.clayTiles.roughnessMap,
    roughness: 0.78,
    metalness: 0.05,
    side: THREE.DoubleSide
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
    roughness: 0.22,
    metalness: 0.94
  });

  const bronzeMat = new THREE.MeshStandardMaterial({
    color: 0x8f6b36,
    normalMap: tex.concrete.normalMap,
    normalScale: new THREE.Vector2(0.35, 0.35),
    roughness: 0.34,
    metalness: 0.86
  });

  const glassMat = new THREE.MeshStandardMaterial({
    color: 0x8db2c4,
    roughness: 0.16,
    metalness: 0.2,
    transparent: true,
    opacity: 0.42,
    side: THREE.DoubleSide
  });

  const barkMat = new THREE.MeshStandardMaterial({
    map: tex.bark.map,
    normalMap: tex.bark.normalMap,
    normalScale: new THREE.Vector2(1.5, 1.5),
    roughnessMap: tex.bark.roughnessMap,
    roughness: 0.95,
    metalness: 0.02
  });

  // =========================================================
  // 4. ZONE 1: ABANDONED INDUSTRIAL WORKSHOP (West: x = -42)
  // =========================================================
  const wsConcrete = [];
  const wsIron = [];
  const wsCorrugated = [];
  const wsOchre = [];
  const wsWood = [];
  const wsGlass = [];

  const wsX = -42;
  const wsZ = 0;

  // Concrete workshop floor slab & curb
  pushTransformed(wsConcrete, new THREE.BoxGeometry(22, 0.22, 18), wsX, 0.09, wsZ);
  // Concrete perimeter half-walls (open wide front bay facing East toward player, broken side openings)
  // Back wall (West, x = -52.5) with doorway gap at z = [-2, 2]
  pushTransformed(wsConcrete, new THREE.BoxGeometry(0.65, 3.6, 6.8), wsX - 10.5, 1.85, wsZ - 5.4);
  pushTransformed(wsConcrete, new THREE.BoxGeometry(0.65, 3.6, 6.8), wsX - 10.5, 1.85, wsZ + 5.4);
  pushTransformed(wsConcrete, new THREE.BoxGeometry(0.65, 1.2, 4.2), wsX - 10.5, 3.05, wsZ);
  addBoxObstacle(wsX - 10.5, wsZ - 5.4, 0.9, 6.8);
  addBoxObstacle(wsX - 10.5, wsZ + 5.4, 0.9, 6.8);

  // North wall (z = -8.6) with 2 industrial window cutouts
  pushTransformed(wsConcrete, new THREE.BoxGeometry(21.4, 1.3, 0.6), wsX, 0.7, wsZ - 8.6);
  pushTransformed(wsConcrete, new THREE.BoxGeometry(4.2, 2.3, 0.6), wsX - 8.5, 2.5, wsZ - 8.6);
  pushTransformed(wsConcrete, new THREE.BoxGeometry(4.4, 2.3, 0.6), wsX, 2.5, wsZ - 8.6);
  pushTransformed(wsConcrete, new THREE.BoxGeometry(4.2, 2.3, 0.6), wsX + 8.5, 2.5, wsZ - 8.6);
  pushTransformed(wsConcrete, new THREE.BoxGeometry(21.4, 0.7, 0.6), wsX, 4.0, wsZ - 8.6);
  addBoxObstacle(wsX, wsZ - 8.6, 21.4, 0.9);

  // South wall (z = +8.6) partially ruined with open breach at x in [-41, -36]
  pushTransformed(wsConcrete, new THREE.BoxGeometry(10.5, 2.8, 0.6), wsX - 5.2, 1.45, wsZ + 8.6);
  pushTransformed(wsConcrete, new THREE.BoxGeometry(4.6, 1.5, 0.6), wsX + 8.2, 0.8, wsZ + 8.6);
  addBoxObstacle(wsX - 5.2, wsZ + 8.6, 10.5, 0.9);
  addBoxObstacle(wsX + 8.2, wsZ + 8.6, 4.6, 0.9);

  // Front bay corner walls (East, x = -31.5), wide 10m central opening
  pushTransformed(wsConcrete, new THREE.BoxGeometry(0.65, 3.6, 3.8), wsX + 10.5, 1.85, wsZ - 6.8);
  pushTransformed(wsConcrete, new THREE.BoxGeometry(0.65, 3.6, 3.8), wsX + 10.5, 1.85, wsZ + 6.8);
  addBoxObstacle(wsX + 10.5, wsZ - 6.8, 0.9, 3.8);
  addBoxObstacle(wsX + 10.5, wsZ + 6.8, 0.9, 3.8);

  // Extruded Steel I-Beam Columns & Gabled Roof Trusses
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

    // Pitched Roof Truss (2 angled rafters + tie chord + vertical king post)
    pushTransformed(wsIron, new THREE.BoxGeometry(0.18, 0.24, 9.6), bx, 6.2, wsZ - 4.3, 0.24, 0, 0);
    pushTransformed(wsIron, new THREE.BoxGeometry(0.18, 0.24, 9.6), bx, 6.2, wsZ + 4.3, -0.24, 0, 0);
    pushTransformed(wsIron, new THREE.BoxGeometry(0.16, 0.22, 16.8), bx, 5.2, wsZ);
    pushTransformed(wsIron, new THREE.BoxGeometry(0.14, 2.0, 0.14), bx, 6.2, wsZ);
  }
  colBeamGeo.dispose();

  // Industrial Window Frames & Broken Glass Panes along North Wall
  for (const wxOff of [-4.2, 4.2]) {
    const winX = wsX + wxOff;
    for (let bar = -1.6; bar <= 1.6; bar += 0.8) {
      pushTransformed(wsIron, new THREE.BoxGeometry(0.05, 1.4, 0.08), winX + bar, 2.05, wsZ - 8.6);
    }
    pushTransformed(wsIron, new THREE.BoxGeometry(4.0, 0.06, 0.1), winX, 2.05, wsZ - 8.6);
    pushTransformed(wsGlass, new THREE.PlaneGeometry(1.6, 1.2), winX - 0.8, 2.05, wsZ - 8.6);
  }

  // Partially Collapsed Corrugated Roof Panels (leaving dramatic sunlit openings)
  const roofPanelGeo = new THREE.BoxGeometry(7.2, 0.08, 9.4);
  pushTransformed(wsCorrugated, roofPanelGeo, wsX - 7.0, 6.42, wsZ - 4.4, 0.24, 0, 0);
  pushTransformed(wsCorrugated, roofPanelGeo, wsX + 0.1, 6.42, wsZ - 4.4, 0.24, 0, 0);
  pushTransformed(wsCorrugated, roofPanelGeo, wsX + 7.2, 6.42, wsZ - 4.4, 0.24, 0, 0);
  pushTransformed(wsCorrugated, roofPanelGeo, wsX - 7.0, 6.42, wsZ + 4.4, -0.24, 0, 0);
  // Tilted collapsed panel resting on beam/floor at South-East bay
  pushTransformed(wsCorrugated, roofPanelGeo, wsX + 4.8, 3.8, wsZ + 5.8, -0.58, 0.12, -0.18);
  roofPanelGeo.dispose();

  // Overhead Gantry Crane Trolley & Hanging Chain Hook
  pushTransformed(wsOchre, new THREE.BoxGeometry(19.5, 0.42, 0.36), wsX, 4.85, wsZ - 2.2);
  pushTransformed(wsOchre, new THREE.BoxGeometry(1.4, 0.55, 1.1), wsX - 2.5, 4.55, wsZ - 2.2);
  pushTransformed(wsIron, new THREE.CylinderGeometry(0.04, 0.04, 2.4, 10), wsX - 2.5, 3.1, wsZ - 2.2);
  pushTransformed(wsIron, new THREE.TorusGeometry(0.22, 0.05, 10, 20, Math.PI * 1.4), wsX - 2.5, 1.78, wsZ - 2.2, 0, 0, Math.PI * 0.8);

  // Wrecked Abandoned Pickup Truck on Blocks inside Workshop (x = -40, z = -2.2)
  const trX = -39.5;
  const trZ = -2.2;
  const trRot = 0.28;
  // Cinder blocks + chassis rails + axles
  pushTransformed(wsConcrete, new THREE.BoxGeometry(0.55, 0.35, 0.45), trX - 1.4, 0.35, trZ - 0.8, 0, trRot, 0);
  pushTransformed(wsConcrete, new THREE.BoxGeometry(0.55, 0.35, 0.45), trX + 1.4, 0.35, trZ + 0.8, 0, trRot, 0);
  pushTransformed(wsIron, new THREE.BoxGeometry(4.6, 0.24, 1.55), trX, 0.65, trZ, 0, trRot, 0);
  // Cab + Engine Hood + Flatbed
  pushTransformed(wsOchre, new THREE.BoxGeometry(1.75, 0.72, 1.82), trX + 1.45, 1.05, trZ - 0.42, 0, trRot, 0); // Hood
  pushTransformed(wsOchre, new THREE.BoxGeometry(1.55, 1.15, 1.86), trX - 0.1, 1.45, trZ + 0.03, 0, trRot, 0); // Cab
  pushTransformed(wsOchre, new THREE.BoxGeometry(2.2, 0.58, 1.9), trX - 1.85, 1.05, trZ + 0.54, 0, trRot, 0); // Bed
  pushTransformed(wsGlass, new THREE.PlaneGeometry(1.6, 0.62), trX + 0.65, 1.68, trZ - 0.18, -0.35, trRot + Math.PI / 2, 0);
  // 4 Heavy Rubber Tires
  const tireGeo = new THREE.CylinderGeometry(0.46, 0.46, 0.32, 22);
  tireGeo.rotateX(Math.PI / 2);
  for (const [lx, lz] of [[-1.55, -0.95], [-1.55, 0.95], [1.45, -0.95], [1.45, 0.95]]) {
    const wxw = trX + lx * Math.cos(trRot) - lz * Math.sin(trRot);
    const wzw = trZ + lx * Math.sin(trRot) + lz * Math.cos(trRot);
    pushTransformed(wsIron, tireGeo, wxw, 0.56, wzw, 0, trRot, 0);
  }
  tireGeo.dispose();
  addBoxObstacle(trX, trZ, 4.9, 2.3, trRot);

  // Heavy Industrial Lathe / Generator Machine (x = -46.5, z = +4.6)
  pushTransformed(wsIron, new THREE.BoxGeometry(2.8, 0.95, 1.2), -46.5, 0.65, 4.6);
  pushTransformed(wsCorrugated, new THREE.CylinderGeometry(0.45, 0.45, 1.4, 20), -47.0, 1.45, 4.6, 0, 0, Math.PI / 2);
  pushTransformed(wsIron, new THREE.CylinderGeometry(0.38, 0.38, 0.14, 24), -45.6, 1.45, 4.6, 0, 0, Math.PI / 2);
  pushTransformed(wsIron, new THREE.CylinderGeometry(0.08, 0.08, 2.6, 12), -47.3, 2.5, 4.6);
  addBoxObstacle(-46.5, 4.6, 3.0, 1.5);

  // Workbench & Stacked Wooden Pallets & Cable Spools
  pushTransformed(wsWood, new THREE.BoxGeometry(3.4, 0.12, 1.05), -44.0, 1.05, -7.2);
  pushTransformed(wsIron, new THREE.BoxGeometry(0.1, 0.9, 0.9), -45.5, 0.6, -7.2);
  pushTransformed(wsIron, new THREE.BoxGeometry(0.1, 0.9, 0.9), -42.5, 0.6, -7.2);
  pushTransformed(wsIron, new THREE.BoxGeometry(0.32, 0.25, 0.28), -43.2, 1.22, -7.0); // Bench vise
  addBoxObstacle(-44.0, -7.2, 3.6, 1.3);

  // Cable spools
  for (const [sx, sz] of [[-35.0, 5.2], [-33.5, -5.6]]) {
    pushTransformed(wsWood, new THREE.CylinderGeometry(0.65, 0.65, 0.08, 22), sx, 0.22, sz);
    pushTransformed(wsWood, new THREE.CylinderGeometry(0.65, 0.65, 0.08, 22), sx, 0.96, sz);
    pushTransformed(wsIron, new THREE.CylinderGeometry(0.38, 0.38, 0.72, 18), sx, 0.59, sz);
    addCircleObstacle(sx, sz, 0.85);
  }

  // Smoldering Burn Barrel outside Workshop Entrance (-29.2, 7.8)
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

  // Zero-cost additive warm ground-light pool under burn barrel (replaces expensive scene-wide PointLight loop)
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

  // Rusted Corrugated Shipping Containers in Yard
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
  addContainer(-25.5, -15.5, 0.35, tealMetalMat);
  addContainer(-28.0, 16.5, -0.45, rustedSteelMat);
  addContainer(-53.5, 16.0, 1.2, ochreMetalMat);

  // Workshop bullet raycast proxies (walls, truck, lathe, workbench, spools, roof slabs)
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

  // Assemble Workshop Merged Meshes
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
  addMerged(wsConcrete, concreteMat);
  addMerged(wsIron, darkIronMat);
  addMerged(wsCorrugated, rustedSteelMat);
  addMerged(wsOchre, ochreMetalMat);
  addMerged(wsWood, woodMat);
  addMerged(wsGlass, glassMat, false, false);

  // =========================================================
  // 5. ZONE 2: ANCIENT FOREST TEMPLE COMPLEX (East: x = +45)
  // =========================================================
  const tpStone = [];
  const tpStucco = [];
  const tpTile = [];
  const tpWood = [];
  const tpGold = [];
  const tpBronze = [];

  const tpBaseY = 1.25;

  // Raised Carved Stone Terrace (x: 28..62, z: -22..22)
  pushTransformed(tpStone, new THREE.BoxGeometry(34, 1.35, 44), 45, 0.62, 0);
  // Decorative carved stone coping trim along terrace edges
  pushTransformed(tpStone, new THREE.BoxGeometry(0.6, 0.35, 17.5), 28.1, tpBaseY + 0.15, -13.2);
  pushTransformed(tpStone, new THREE.BoxGeometry(0.6, 0.35, 17.5), 28.1, tpBaseY + 0.15, 13.2);
  addBoxObstacle(28.1, -13.2, 0.9, 17.5);
  addBoxObstacle(28.1, 13.2, 0.9, 17.5);

  // Walkable Carved Stone Steps (x: 21.5..28, z: -4.4..4.4)
  const numSteps = 8;
  for (let s = 0; s < numSteps; s++) {
    const stepH = ((s + 1) / numSteps) * tpBaseY;
    const stepX = 21.6 + s * 0.8;
    pushTransformed(tpStone, new THREE.BoxGeometry(0.92, stepH + 0.1, 8.8), stepX, stepH * 0.5 - 0.04, 0);
  }

  // Semicircular Moonstone (Sandakada Pahana) carved entrance disc at foot of steps
  pushTransformed(tpStone, new THREE.CylinderGeometry(2.6, 2.75, 0.14, 36, 1, false, -Math.PI / 2, Math.PI), 21.3, 0.05, 0, 0, Math.PI, 0);

  // Carved Stone Makara Balustrades & Guardstones (Muragala) flanking stairs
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

  // Guardstones with lotus tops
  for (const gz of [-4.55, 4.55]) {
    pushTransformed(tpStone, new THREE.BoxGeometry(0.65, 1.25, 0.55), 21.3, 0.62, gz);
    pushTransformed(tpStone, new THREE.SphereGeometry(0.32, 16, 12, 0, Math.PI * 2, 0, Math.PI * 0.65), 21.3, 1.24, gz);
    addCircleObstacle(21.3, gz, 0.6);
  }

  // Main Temple Shrine Pavilion (Vihara Mandiraya) centered at (x = 46, z = -4.5)
  const shX = 46.5;
  const shZ = -4.5;
  // Stepped shrine plinth
  pushTransformed(tpStone, new THREE.BoxGeometry(15.2, 0.42, 13.6), shX, tpBaseY + 0.21, shZ);
  pushTransformed(tpStone, new THREE.BoxGeometry(14.4, 0.25, 12.8), shX, tpBaseY + 0.52, shZ);
  const shFloorY = tpBaseY + 0.64;

  // Inner Sanctum Walls (back + sides, open front colonnade facing West toward stairs)
  pushTransformed(tpStucco, new THREE.BoxGeometry(0.55, 4.1, 10.6), shX + 5.8, shFloorY + 2.05, shZ);
  pushTransformed(tpStucco, new THREE.BoxGeometry(7.2, 4.1, 0.55), shX + 2.3, shFloorY + 2.05, shZ - 5.1);
  pushTransformed(tpStucco, new THREE.BoxGeometry(7.2, 4.1, 0.55), shX + 2.3, shFloorY + 2.05, shZ + 5.1);
  addBoxObstacle(shX + 5.8, shZ, 0.85, 10.8);
  addBoxObstacle(shX + 2.3, shZ - 5.1, 7.2, 0.85);
  addBoxObstacle(shX + 2.3, shZ + 5.1, 7.2, 0.85);

  // Turned Carved Timber Columns (LatheGeometry with base, shaft, & bracket capital)
  const colProfile = [
    new THREE.Vector2(0.0, 0.0),
    new THREE.Vector2(0.34, 0.0),
    new THREE.Vector2(0.34, 0.22),
    new THREE.Vector2(0.24, 0.34),
    new THREE.Vector2(0.21, 1.8),
    new THREE.Vector2(0.18, 3.65),
    new THREE.Vector2(0.28, 3.82),
    new THREE.Vector2(0.36, 4.05),
    new THREE.Vector2(0.0, 4.05)
  ];
  const templeColGeo = new THREE.LatheGeometry(colProfile, 20);
  const colPositions = [
    [shX - 6.2, shZ - 5.1], [shX - 6.2, shZ - 1.9], [shX - 6.2, shZ + 1.9], [shX - 6.2, shZ + 5.1],
    [shX - 2.2, shZ - 5.1], [shX - 2.2, shZ + 5.1]
  ];
  for (const [cx, cz] of colPositions) {
    pushTransformed(tpWood, templeColGeo, cx, shFloorY, cz);
    addCircleObstacle(cx, cz, 0.42);
  }
  templeColGeo.dispose();

  // Ornate Timber Roof Beams & Two-Tiered Curved Kandyan Clay-Tile Hipped Roof
  pushTransformed(tpWood, new THREE.BoxGeometry(14.6, 0.35, 12.6), shX, shFloorY + 4.12, shZ);

  function addCurvedHippedRoofTier(cx, cy, cz, w, d, h, eaveCurl = 0.38) {
    // Build smooth curved 4-sided pitched roof with upturned eaves (ZERO low-poly flat pyramids!)
    const segs = 12;
    const hw = w * 0.5;
    const hd = d * 0.5;
    const sides = [
      [new THREE.Vector3(-hw, 0, -hd), new THREE.Vector3(hw, 0, -hd), new THREE.Vector3(-hw * 0.32, h, -hd * 0.32), new THREE.Vector3(hw * 0.32, h, -hd * 0.32)],
      [new THREE.Vector3(hw, 0, -hd), new THREE.Vector3(hw, 0, hd), new THREE.Vector3(hw * 0.32, h, -hd * 0.32), new THREE.Vector3(hw * 0.32, h, hd * 0.32)],
      [new THREE.Vector3(hw, 0, hd), new THREE.Vector3(-hw, 0, hd), new THREE.Vector3(hw * 0.32, h, hd * 0.32), new THREE.Vector3(-hw * 0.32, h, hd * 0.32)],
      [new THREE.Vector3(-hw, 0, hd), new THREE.Vector3(-hw, 0, -hd), new THREE.Vector3(-hw * 0.32, h, hd * 0.32), new THREE.Vector3(-hw * 0.32, h, -hd * 0.32)]
    ];
    for (const [b0, b1, t0, t1] of sides) {
      const g = new THREE.PlaneGeometry(1, 1, segs, segs);
      const pos = g.attributes.position;
      const uv = g.attributes.uv;
      for (let i = 0; i < pos.count; i++) {
        const u = uv.getX(i);
        const v = uv.getY(i);
        const bot = new THREE.Vector3().lerpVectors(b0, b1, u);
        const top = new THREE.Vector3().lerpVectors(t0, t1, u);
        const p = new THREE.Vector3().lerpVectors(bot, top, v);
        // Concave traditional roof sag + upturned corner eaves
        const sag = -Math.sin(v * Math.PI) * 0.32;
        const cornerFlare = Math.pow(Math.abs(u - 0.5) * 2, 2) * (1 - v) * eaveCurl;
        p.y += sag + cornerFlare;
        pos.setXYZ(i, p.x, p.y, p.z);
        uv.setXY(i, u * 3.5, v * 2.2);
      }
      g.computeVertexNormals();
      pushTransformed(tpTile, g, cx, cy, cz);
      g.dispose();
    }
  }
  addCurvedHippedRoofTier(shX, shFloorY + 4.18, shZ, 16.6, 14.8, 2.35, 0.45);
  pushTransformed(tpWood, new THREE.BoxGeometry(7.8, 1.0, 6.8), shX, shFloorY + 6.45, shZ);
  addCurvedHippedRoofTier(shX, shFloorY + 6.85, shZ, 9.6, 8.4, 2.25, 0.36);

  // Gilded Brass Finial (Kotha) atop Shrine Roof
  const finialGeo = new THREE.LatheGeometry([
    new THREE.Vector2(0, 0),
    new THREE.Vector2(0.32, 0.05),
    new THREE.Vector2(0.18, 0.35),
    new THREE.Vector2(0.28, 0.55),
    new THREE.Vector2(0.1, 1.05),
    new THREE.Vector2(0.01, 1.55)
  ], 24);
  pushTransformed(tpGold, finialGeo, shX, shFloorY + 9.05, shZ);
  finialGeo.dispose();

  // Sacred Interior Altar & Sculpted Lotus Pedestal + Statue Silhouette + Halo
  const altX = shX + 3.4;
  pushTransformed(tpStone, new THREE.BoxGeometry(2.6, 1.1, 4.2), altX, shFloorY + 0.55, shZ);
  addBoxObstacle(altX, shZ, 2.8, 4.4);

  const lotusGeo = new THREE.LatheGeometry([
    new THREE.Vector2(0, 0),
    new THREE.Vector2(0.95, 0.05),
    new THREE.Vector2(0.72, 0.25),
    new THREE.Vector2(0.92, 0.48),
    new THREE.Vector2(0.84, 0.55),
    new THREE.Vector2(0, 0.55)
  ], 32);
  pushTransformed(tpGold, lotusGeo, altX, shFloorY + 1.1, shZ);
  lotusGeo.dispose();

  // Serene Seated Statue (smooth high-segment sculpted forms)
  const stY = shFloorY + 1.65;
  pushTransformed(tpBronze, new THREE.CylinderGeometry(0.75, 0.92, 0.42, 28), altX, stY + 0.2, shZ); // Crossed base
  pushTransformed(tpBronze, new THREE.LatheGeometry([
    new THREE.Vector2(0.48, 0),
    new THREE.Vector2(0.42, 0.5),
    new THREE.Vector2(0.46, 0.95),
    new THREE.Vector2(0.18, 1.15),
    new THREE.Vector2(0, 1.15)
  ], 28), altX, stY + 0.35, shZ); // Torso & shoulders
  pushTransformed(tpBronze, new THREE.SphereGeometry(0.24, 24, 20), altX, stY + 1.68, shZ); // Head
  pushTransformed(tpBronze, new THREE.SphereGeometry(0.11, 16, 12), altX, stY + 1.92, shZ); // Ushnisha
  // Radiating Golden Halo (Aureole)
  pushTransformed(tpGold, new THREE.TorusGeometry(0.72, 0.045, 16, 40), altX + 0.35, stY + 1.55, shZ, 0, Math.PI / 2, 0);

  // Brass Oil Lamps (Pahana) with warm flickering flame light
  const lampStandGeo = new THREE.LatheGeometry([
    new THREE.Vector2(0, 0),
    new THREE.Vector2(0.28, 0),
    new THREE.Vector2(0.08, 0.15),
    new THREE.Vector2(0.05, 0.95),
    new THREE.Vector2(0.26, 1.08),
    new THREE.Vector2(0.28, 1.14),
    new THREE.Vector2(0.04, 1.14),
    new THREE.Vector2(0.03, 1.42),
    new THREE.Vector2(0, 1.46)
  ], 20);
  const lampHalos = [];
  for (const lz of [-2.4, 2.4]) {
    const lx = shX - 1.5;
    pushTransformed(tpGold, lampStandGeo, lx, shFloorY, shZ + lz);
    addCircleObstacle(lx, shZ + lz, 0.4);
    const flame = new THREE.Mesh(
      new THREE.SphereGeometry(0.09, 8, 6),
      new THREE.MeshBasicMaterial({ color: 0xffd27a })
    );
    flame.position.set(lx, shFloorY + 1.18, shZ + lz);
    scene.add(flame);
    const halo = new THREE.Sprite(glowSpriteMat);
    halo.position.set(lx, shFloorY + 1.22, shZ + lz);
    halo.scale.set(1.25, 1.25, 1);
    scene.add(halo);
    lampHalos.push(halo);
  }
  lampStandGeo.dispose();

  // Zero-cost additive warm sanctuary floor glow pool inside temple shrine
  const shrinePool = new THREE.Mesh(new THREE.PlaneGeometry(9.5, 9.5), warmPoolMat);
  shrinePool.rotation.x = -Math.PI / 2;
  shrinePool.position.set(shX - 0.8, shFloorY + 0.04, shZ);
  scene.add(shrinePool);

  // Whitewashed & Moss-Streaked Stupa / Dagaba (Chaitya) at (x = 44, z = +11.5)
  const stuX = 44.5;
  const stuZ = 11.5;
  pushTransformed(tpStucco, new THREE.CylinderGeometry(5.6, 5.9, 0.55, 48), stuX, tpBaseY + 0.27, stuZ);
  pushTransformed(tpStucco, new THREE.CylinderGeometry(5.0, 5.2, 0.5, 48), stuX, tpBaseY + 0.78, stuZ);
  pushTransformed(tpStucco, new THREE.CylinderGeometry(4.4, 4.6, 0.45, 48), stuX, tpBaseY + 1.24, stuZ);
  const domePts = [];
  for (let i = 0; i <= 20; i++) {
    const t = i / 20;
    const angle = t * Math.PI * 0.52;
    const r = Math.cos(angle) * 4.25;
    const y = Math.sin(angle) * 4.55;
    domePts.push(new THREE.Vector2(Math.max(0.05, r), y));
  }
  domePts.push(new THREE.Vector2(0, 4.6));
  const domeGeo = new THREE.LatheGeometry(domePts, 48);
  pushTransformed(tpStucco, domeGeo, stuX, tpBaseY + 1.45, stuZ);
  domeGeo.dispose();
  pushTransformed(tpStucco, new THREE.BoxGeometry(2.1, 0.95, 2.1), stuX, tpBaseY + 6.15, stuZ);
  pushTransformed(tpStucco, new THREE.CylinderGeometry(0.65, 0.72, 0.65, 24), stuX, tpBaseY + 6.9, stuZ);
  const spirePts = [
    new THREE.Vector2(0.75, 0),
    new THREE.Vector2(0.12, 2.6),
    new THREE.Vector2(0.02, 3.2)
  ];
  pushTransformed(tpGold, new THREE.LatheGeometry(spirePts, 28), stuX, tpBaseY + 7.2, stuZ);
  addCircleObstacle(stuX, stuZ, 5.8);

  // Carved Stone Lanterns (Pahan Kanu) along path to Temple Stairs
  for (const [lx, lz] of [[15.5, -4.6], [15.5, 4.6], [19.8, -5.0], [19.8, 5.0]]) {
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
    addCircleObstacle(lx, lz, 0.45);
    addProxyBox(lx, ly + 1.1, lz, 0.65, 2.2, 0.65);
  }

  // Temple bullet proxies (terrace, stairs, walls, columns, roof, altar, stupa)
  addProxyBox(45, 0.62, 0, 34, 1.35, 44);
  addProxyBox(24.8, 0.58, 0, 6.4, 1.15, 8.8);
  addProxyBox(shX + 5.8, shFloorY + 2.05, shZ, 0.65, 4.1, 10.6);
  addProxyBox(shX + 2.3, shFloorY + 2.05, shZ - 5.1, 7.2, 4.1, 0.65);
  addProxyBox(shX + 2.3, shFloorY + 2.05, shZ + 5.1, 7.2, 4.1, 0.65);
  for (const [cx, cz] of colPositions) addProxyCyl(cx, shFloorY + 2.0, cz, 0.3, 4.1);
  addProxyBox(shX, shFloorY + 5.3, shZ, 16.0, 2.3, 14.2);
  addProxyBox(altX, shFloorY + 0.55, shZ, 2.6, 1.1, 4.2);
  addProxyCyl(stuX, tpBaseY + 3.2, stuZ, 4.8, 5.2);
  addProxyCyl(34.5, tpBaseY + 0.47, 12.5, 3.1, 0.95);

  addMerged(tpStone, templeStoneMat);
  addMerged(tpStucco, whiteStuccoMat);
  addMerged(tpTile, clayTileMat);
  addMerged(tpWood, woodMat);
  addMerged(tpGold, goldMat);
  addMerged(tpBronze, bronzeMat);

  // =========================================================
  // 6. CROSSROADS TACTICAL COVER (Sandbags & Crates)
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

  // =========================================================
  // 7. ZONE 3: LUSH NON-LOW-POLY FOREST & UNDERGROWTH
  // =========================================================
  // Sacred Bodhi Tree on Temple Terrace (x = 34.5, z = +12.5)
  const bodhiX = 34.5;
  const bodhiZ = 12.5;
  const bodhiWallParts = [];
  pushTransformed(bodhiWallParts, new THREE.CylinderGeometry(3.0, 3.2, 0.95, 8), bodhiX, tpBaseY + 0.47, bodhiZ);
  addMerged(bodhiWallParts, templeStoneMat);
  addCircleObstacle(bodhiX, bodhiZ, 3.2);

  // Build Curved Organic Tree Archetypes (TubeGeometry trunks + branching limbs + Instanced leaf cards!)
  const barkGeos = [];
  const leafInstances = [];
  const rng = seededRand(2026);

  function buildOrganicTree(tx, tz, baseY, scale = 1.0, spreadFactor = 1.0, isSacred = false) {
    const h = (7.2 + rng() * 4.5) * scale;
    const leanX = (rng() - 0.5) * 1.4 * scale;
    const leanZ = (rng() - 0.5) * 1.4 * scale;

    // Main curved trunk
    const trunkPts = [
      new THREE.Vector3(tx, baseY - 0.15, tz),
      new THREE.Vector3(tx + leanX * 0.25, baseY + h * 0.28, tz + leanZ * 0.25),
      new THREE.Vector3(tx + leanX * 0.65, baseY + h * 0.58, tz + leanZ * 0.65),
      new THREE.Vector3(tx + leanX, baseY + h * 0.88, tz + leanZ)
    ];
    const rBase = (0.36 + rng() * 0.16) * scale * (isSacred ? 1.45 : 1.0);
    barkGeos.push(createTaperedBranch(trunkPts, rBase, rBase * 0.28, 8, 6));

    // Buttress roots flaring out at base
    const rootCount = isSacred ? 4 : 3;
    for (let r = 0; r < rootCount; r++) {
      const ang = (r / rootCount) * Math.PI * 2 + rng() * 0.6;
      const rootPts = [
        new THREE.Vector3(tx + Math.cos(ang) * rBase * 0.4, baseY + 0.95 * scale, tz + Math.sin(ang) * rBase * 0.4),
        new THREE.Vector3(tx + Math.cos(ang) * rBase * 1.5, baseY + 0.25 * scale, tz + Math.sin(ang) * rBase * 1.5),
        new THREE.Vector3(tx + Math.cos(ang) * rBase * 2.4, baseY - 0.1, tz + Math.sin(ang) * rBase * 2.4)
      ];
      barkGeos.push(createTaperedBranch(rootPts, rBase * 0.45, rBase * 0.1, 4, 5));
    }

    // Primary & secondary spreading limbs + fuller botanical leaf clusters (50% fewer cards, same canopy volume)
    const branchCount = isSacred ? 5 : 4;
    for (let b = 0; b < branchCount; b++) {
      const tJoin = 0.48 + (b / branchCount) * 0.42;
      const startPt = new THREE.Vector3().lerpVectors(trunkPts[1], trunkPts[3], tJoin);
      const bAng = (b / branchCount) * Math.PI * 2 + rng() * 0.85;
      const bLen = (2.6 + rng() * 2.2) * scale * spreadFactor;
      const bRise = (1.2 + rng() * 1.8) * scale;

      const midPt = new THREE.Vector3(
        startPt.x + Math.cos(bAng) * bLen * 0.55,
        startPt.y + bRise * 0.6,
        startPt.z + Math.sin(bAng) * bLen * 0.55
      );
      const endPt = new THREE.Vector3(
        startPt.x + Math.cos(bAng) * bLen,
        startPt.y + bRise,
        startPt.z + Math.sin(bAng) * bLen
      );
      barkGeos.push(createTaperedBranch([startPt, midPt, endPt], rBase * 0.36, rBase * 0.08, 5, 5));

      const clusterCount = isSacred ? 4 : 3;
      for (let c = 0; c < clusterCount; c++) {
        const cPos = new THREE.Vector3().lerpVectors(midPt, endPt, 0.38 + (c / clusterCount) * 0.72);
        cPos.x += (rng() - 0.5) * 1.8 * scale;
        cPos.y += (rng() - 0.35) * 1.2 * scale;
        cPos.z += (rng() - 0.5) * 1.8 * scale;
        leafInstances.push({
          pos: cPos,
          rotY: rng() * Math.PI * 2,
          rotX: (rng() - 0.5) * 0.45,
          scale: (1.18 + rng() * 0.65) * scale,
          isSacred
        });
      }
    }

    // Crown leaf clusters
    for (let c = 0; c < (isSacred ? 5 : 3); c++) {
      leafInstances.push({
        pos: new THREE.Vector3(
          trunkPts[3].x + (rng() - 0.5) * 2.2 * scale,
          trunkPts[3].y + (rng() * 1.5) * scale,
          trunkPts[3].z + (rng() - 0.5) * 2.2 * scale
        ),
        rotY: rng() * Math.PI * 2,
        rotX: (rng() - 0.5) * 0.4,
        scale: (1.28 + rng() * 0.6) * scale,
        isSacred
      });
    }
  }

  // Place Sacred Bodhi Tree
  buildOrganicTree(bodhiX, bodhiZ, tpBaseY + 0.85, 1.25, 1.35, true);

  // Place 115+ Forest Trees across the Forest Sector, North/South Woods, and Perimeter Hills
  const treeCoords = [];
  for (let attempt = 0; attempt < 420 && treeCoords.length < 120; attempt++) {
    const ang = rng() * Math.PI * 2;
    const dist = 22 + rng() * 88;
    const tx = Math.cos(ang) * dist;
    const tz = Math.sin(ang) * dist;

    // Keep clear of main roads, center plaza, workshop pad, and temple terrace
    if (Math.abs(tz) < 6.8 && tx > -32 && tx < 29) continue;
    if (Math.abs(tx) < 6.5 && Math.abs(tz) < 30) continue;
    if (tx > -58 && tx < -20 && Math.abs(tz) < 23) continue; // Workshop zone
    if (tx > 21 && tx < 65 && Math.abs(tz) < 24) continue;  // Temple terrace

    // Bias denser trees toward the Forest Quadrant (North-East, North, South, South-East)
    if (tx < -10 && dist < 52 && rng() < 0.65) continue;

    // Ensure spacing between trunks
    let tooClose = false;
    for (const prev of treeCoords) {
      if ((prev.x - tx) ** 2 + (prev.z - tz) ** 2 < 34) {
        tooClose = true;
        break;
      }
    }
    if (tooClose) continue;

    const ty = getTerrainHeight(tx, tz);
    const scale = 0.85 + rng() * 0.65;
    treeCoords.push({ x: tx, z: tz, y: ty, scale });
    buildOrganicTree(tx, tz, ty, scale, 0.9 + rng() * 0.35, false);

    if (dist < 78) {
      addCircleObstacle(tx, tz, 0.55 * scale);
      addProxyCyl(tx, ty + 3.0 * scale, tz, 0.5 * scale, 6.0 * scale);
    }
  }

  // Merge all Forest Trunks & Limbs into a single mesh (canopyShadowMesh handles forest shadows at 0 GPU shadow cost)
  addMerged(barkGeos, barkMat, false, true);

  // Pre-baked Dappled Ground Canopy Shadows under every tree (zero runtime shadow-map cost!)
  const canopyList = [{ x: bodhiX, z: bodhiZ, y: tpBaseY + 0.1, scale: 1.55 }, ...treeCoords];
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
  const canopyShadowMesh = new THREE.InstancedMesh(canopyGeo, canopyMat, canopyList.length);
  const cDummy = new THREE.Object3D();
  const nVec = new THREE.Vector3();
  const upVec = new THREE.Vector3(0, 1, 0);
  for (let i = 0; i < canopyList.length; i++) {
    const t = canopyList[i];
    const h0 = t.y !== undefined ? t.y : getTerrainHeight(t.x, t.z);
    const hx = getTerrainHeight(t.x + 1.0, t.z);
    const hz = getTerrainHeight(t.x, t.z + 1.0);
    nVec.set(h0 - hx, 1.0, h0 - hz).normalize();
    cDummy.position.set(t.x, h0 + 0.04, t.z);
    cDummy.quaternion.setFromUnitVectors(upVec, nVec);
    cDummy.rotateY(i * 1.1);
    const dia = (8.8 + (i % 3) * 1.4) * (t.scale || 1.0);
    cDummy.scale.set(dia, 1, dia);
    cDummy.updateMatrix();
    canopyShadowMesh.setMatrixAt(i, cDummy.matrix);
  }
  canopyShadowMesh.instanceMatrix.needsUpdate = true;
  canopyShadowMesh.matrixAutoUpdate = false;
  canopyShadowMesh.updateMatrix();
  scene.add(canopyShadowMesh);

  // Instanced Botanical Foliage Cards with Wind-Sway GLSL Shader (`onBeforeCompile`)
  const windUniform = { uTime: { value: 0 } };
  animatedShaderUniforms.push(windUniform);

  const leafMat = new THREE.MeshStandardMaterial({
    map: tex.leafCluster,
    alphaTest: 0.42,
    side: THREE.DoubleSide,
    roughness: 0.72,
    metalness: 0.02
  });
  leafMat.onBeforeCompile = (shader) => {
    shader.uniforms.uTime = windUniform.uTime;
    shader.vertexShader = 'uniform float uTime;\n' + shader.vertexShader;
    shader.vertexShader = shader.vertexShader.replace(
      '#include <begin_vertex>',
      `
      #include <begin_vertex>
      vec4 instWp = instanceMatrix * vec4(0.0, 0.0, 0.0, 1.0);
      float sway = sin(uTime * 1.65 + instWp.x * 0.27 + instWp.z * 0.23) * 0.14;
      transformed.x += sway * max(0.0, transformed.y + 1.0);
      transformed.z += cos(uTime * 1.25 + instWp.z * 0.31) * 0.09 * max(0.0, transformed.y + 1.0);
      `
    );
  };

  const leafGeo = createBotanicalClusterGeometry(2.9, 2.6);
  const leafInstMesh = new THREE.InstancedMesh(leafGeo, leafMat, leafInstances.length);
  leafInstMesh.castShadow = false; // Pre-baked canopyShadowMesh handles ground shade cleanly at 0 GPU shadow cost!
  leafInstMesh.receiveShadow = false;

  const dummy = new THREE.Object3D();
  const cLeaf = new THREE.Color();
  for (let i = 0; i < leafInstances.length; i++) {
    const inst = leafInstances[i];
    dummy.position.copy(inst.pos);
    dummy.rotation.set(inst.rotX, inst.rotY, 0);
    dummy.scale.setScalar(inst.scale);
    dummy.updateMatrix();
    leafInstMesh.setMatrixAt(i, dummy.matrix);

    if (inst.isSacred) {
      cLeaf.setHSL(0.24 + rng() * 0.05, 0.58, 0.42 + rng() * 0.16);
    } else {
      cLeaf.setHSL(0.26 + rng() * 0.07, 0.48 + rng() * 0.15, 0.34 + rng() * 0.18);
    }
    leafInstMesh.setColorAt(i, cLeaf);
  }
  leafInstMesh.instanceMatrix.needsUpdate = true;
  if (leafInstMesh.instanceColor) leafInstMesh.instanceColor.needsUpdate = true;
  leafInstMesh.computeBoundingSphere();
  leafInstMesh.matrixAutoUpdate = false;
  leafInstMesh.updateMatrix();
  scene.add(leafInstMesh);

  // =========================================================
  // 8. INSTANCED SMOOTH MOSSY BOULDERS & FOREST UNDERGROWTH
  // =========================================================
  const boulderGeo = createSmoothBoulderGeometry();
  const boulderCount = 64;
  const boulderMesh = new THREE.InstancedMesh(boulderGeo, templeStoneMat, boulderCount);
  boulderMesh.castShadow = false;
  boulderMesh.receiveShadow = true;

  let bIdx = 0;
  for (let attempt = 0; attempt < 300 && bIdx < boulderCount; attempt++) {
    const ang = rng() * Math.PI * 2;
    const dist = 16 + rng() * 68;
    const bx = Math.cos(ang) * dist;
    const bz = Math.sin(ang) * dist;
    if (Math.abs(bz) < 6.2 && bx > -32 && bx < 29) continue;
    if (Math.abs(bx) < 6.0 && Math.abs(bz) < 28) continue;
    if (bx > -56 && bx < -22 && Math.abs(bz) < 21) continue;
    if (bx > 22 && bx < 64 && Math.abs(bz) < 23) continue;

    const by = getTerrainHeight(bx, bz);
    const sx = 0.65 + rng() * 1.45;
    const sy = 0.55 + rng() * 1.1;
    const sz = 0.65 + rng() * 1.45;
    dummy.position.set(bx, by + sy * 0.32, bz);
    dummy.rotation.set(rng() * 0.3, rng() * Math.PI * 2, rng() * 0.3);
    dummy.scale.set(sx, sy, sz);
    dummy.updateMatrix();
    boulderMesh.setMatrixAt(bIdx, dummy.matrix);

    cLeaf.setScalar(0.75 + rng() * 0.35);
    boulderMesh.setColorAt(bIdx, cLeaf);
    addCircleObstacle(bx, bz, Math.max(sx, sz) * 0.85);
    addProxyBox(bx, by + sy * 0.32, bz, sx * 1.6, sy * 1.2, sz * 1.6);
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

  // Merge all static bullet proxy boxes/cylinders into a single fast invisible mesh (total 2 raycast objects!)
  const staticProxyGeo = mergeGroup(bulletProxyGeos);
  bulletProxyGeos.forEach((g) => g.dispose());
  const bulletColliders = [terrainProxyMesh];
  if (staticProxyGeo) {
    const staticProxyMesh = new THREE.Mesh(staticProxyGeo, new THREE.MeshBasicMaterial());
    staticProxyMesh.updateMatrixWorld(true);
    bulletColliders.push(staticProxyMesh);
  }

  // Instanced Forest Grass & Fern Tufts with Wind-Sway (650 lush 2-plane tufts in playable ring)
  const grassGeo = createGrassTuftGeometry(1.35, 0.98);
  const grassMat = new THREE.MeshStandardMaterial({
    map: tex.grassTuft,
    alphaTest: 0.38,
    side: THREE.DoubleSide,
    roughness: 0.82,
    metalness: 0.0
  });
  grassMat.onBeforeCompile = (shader) => {
    shader.uniforms.uTime = windUniform.uTime;
    shader.vertexShader = 'uniform float uTime;\n' + shader.vertexShader;
    shader.vertexShader = shader.vertexShader.replace(
      '#include <begin_vertex>',
      `
      #include <begin_vertex>
      vec4 instWp = instanceMatrix * vec4(0.0, 0.0, 0.0, 1.0);
      float w = sin(uTime * 2.2 + instWp.x * 0.4 + instWp.z * 0.35) * 0.16;
      transformed.x += w * clamp(position.y, 0.0, 1.0);
      `
    );
  };

  const maxGrass = 420;
  const grassMesh = new THREE.InstancedMesh(grassGeo, grassMat, maxGrass);
  grassMesh.receiveShadow = false;

  let gIdx = 0;
  for (let attempt = 0; attempt < 1500 && gIdx < maxGrass; attempt++) {
    const ang = rng() * Math.PI * 2;
    const dist = 10 + rng() * 48;
    const gx = Math.cos(ang) * dist;
    const gz = Math.sin(ang) * dist;

    if (Math.abs(gz) < 4.5 && gx > -31 && gx < 23) continue;
    if (Math.abs(gx) < 4.5 && Math.abs(gz) < 26) continue;
    if (gx > -53 && gx < -31 && Math.abs(gz) < 10) continue;
    if (gx > 27 && gx < 62 && Math.abs(gz) < 22) continue;

    const gy = getTerrainHeight(gx, gz);
    dummy.position.set(gx, gy - 0.03, gz);
    dummy.rotation.set((rng() - 0.5) * 0.15, rng() * Math.PI * 2, (rng() - 0.5) * 0.15);
    const sc = 0.78 + rng() * 0.95;
    dummy.scale.set(sc, sc * (0.8 + rng() * 0.65), sc);
    dummy.updateMatrix();
    grassMesh.setMatrixAt(gIdx, dummy.matrix);

    cLeaf.setHSL(0.24 + rng() * 0.08, 0.45 + rng() * 0.2, 0.42 + rng() * 0.22);
    grassMesh.setColorAt(gIdx, cLeaf);
    gIdx++;
  }
  grassMesh.count = gIdx;
  grassMesh.instanceMatrix.needsUpdate = true;
  if (grassMesh.instanceColor) grassMesh.instanceColor.needsUpdate = true;
  grassMesh.computeBoundingSphere();
  grassMesh.matrixAutoUpdate = false;
  grassMesh.updateMatrix();
  scene.add(grassMesh);

  // =========================================================
  // 9. ATMOSPHERIC DUST MOTES & WORKSHOP EMBERS
  // =========================================================
  const moteCount = 240;
  const motePos = new Float32Array(moteCount * 3);
  for (let i = 0; i < moteCount; i++) {
    motePos[i * 3] = (rng() - 0.5) * 115;
    motePos[i * 3 + 1] = 0.6 + rng() * 6.5;
    motePos[i * 3 + 2] = (rng() - 0.5) * 115;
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

  // Rising embers above workshop burn barrel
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
    // Clamp inside valley playable perimeter
    const r = Math.hypot(pos.x, pos.z);
    if (r > MAX_ARENA_RADIUS) {
      const s = MAX_ARENA_RADIUS / r;
      pos.x *= s;
      pos.z *= s;
    }

    for (const ob of obstacles) {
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
        // Transform position into box local space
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
            // Center is inside box: push out along nearest edge
            const penX = ob.hw - Math.abs(lx) + entityRadius;
            const penZ = ob.hd - Math.abs(lz) + entityRadius;
            if (penX < penZ) pushLx = lx >= 0 ? penX : -penX;
            else pushLz = lz >= 0 ? penZ : -penZ;
          }
          // Rotate push vector back to world space
          pos.x += pushLx * ob.cosW - pushLz * ob.sinW;
          pos.z += pushLx * ob.sinW + pushLz * ob.cosW;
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

    // Cache static directional shadow map and only re-bake when player moves > 1.5m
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

    // Flicker warm halos & glow pools without per-frame PointLight shader cost
    const flicker = Math.sin(elapsed * 13.7) * 0.14 + Math.cos(elapsed * 23.1) * 0.09;
    burnHalo.scale.setScalar(2.25 + flicker);
    warmPoolMat.opacity = 0.34 + flicker * 0.15;
    const lampScale = 1.22 + Math.sin(elapsed * 8.3) * 0.08;
    for (let i = 0; i < lampHalos.length; i++) {
      lampHalos[i].scale.setScalar(lampScale);
    }

    // Animate burn barrel rising embers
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

    // Gentle sunlit dust drift
    motePoints.rotation.y = elapsed * 0.012;
  }

  return {
    obstacles,
    worldColliders,
    bulletColliders,
    resolveWorldCollision,
    isPositionClear,
    updateEnvironment,
    zoneMarkers: [
      { name: 'WORKSHOP', x: -42, z: 0, color: '#f6ad55' },
      { name: 'TEMPLE', x: 45, z: 0, color: '#f6e05e' },
      { name: 'FOREST', x: 18, z: -48, color: '#68d391' }
    ]
  };
}
