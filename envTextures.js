import * as THREE from 'three';

function hash2(ix, iy, seed = 1337) {
  let n = Math.imul(ix, 374761393) + Math.imul(iy, 668265263) + Math.imul(seed, 1442695041);
  n = (n ^ (n >>> 13)) >>> 0;
  n = Math.imul(n, 1274126177) >>> 0;
  return ((n ^ (n >>> 16)) >>> 0) / 4294967295;
}

function tileableValueNoise(x, y, period, seed) {
  const fx = ((x % period) + period) % period;
  const fy = ((y % period) + period) % period;
  const x0 = Math.floor(fx);
  const y0 = Math.floor(fy);
  const x1 = (x0 + 1) % period;
  const y1 = (y0 + 1) % period;
  const tx = fx - x0;
  const ty = fy - y0;
  const ux = tx * tx * (3 - 2 * tx);
  const uy = ty * ty * (3 - 2 * ty);

  const a = hash2(x0, y0, seed);
  const b = hash2(x1, y0, seed);
  const c = hash2(x0, y1, seed);
  const d = hash2(x1, y1, seed);

  return (a * (1 - ux) + b * ux) * (1 - uy) + (c * (1 - ux) + d * ux) * uy;
}

export function tileableFbm(u, v, baseFreq = 8, octaves = 4, seed = 101) {
  let sum = 0;
  let amp = 0.5;
  let norm = 0;
  let freq = baseFreq;
  for (let o = 0; o < octaves; o++) {
    sum += tileableValueNoise(u * freq, v * freq, freq, seed + o * 73) * amp;
    norm += amp;
    amp *= 0.5;
    freq *= 2;
  }
  return sum / norm;
}

// Fast pre-cooked FBM buffer so we never recompute multi-octave noise per-channel
function precomputeFbmGrid(size, baseFreq, octaves, seed, scaleX = 1, scaleY = 1) {
  const out = new Float32Array(size * size);
  for (let y = 0; y < size; y++) {
    const v = (y / size) * scaleY;
    for (let x = 0; x < size; x++) {
      const u = (x / size) * scaleX;
      out[y * size + x] = tileableFbm(u, v, baseFreq, octaves, seed);
    }
  }
  return out;
}

function buildNormalTextureFromHeight(height, size, strength = 2.6, repeatX = 1, repeatY = 1, maxAniso = 8) {
  const data = new Uint8Array(size * size * 4);
  for (let y = 0; y < size; y++) {
    const ym = (y - 1 + size) % size;
    const yp = (y + 1) % size;
    for (let x = 0; x < size; x++) {
      const xm = (x - 1 + size) % size;
      const xp = (x + 1) % size;

      const tl = height[ym * size + xm];
      const t = height[ym * size + x];
      const tr = height[ym * size + xp];
      const l = height[y * size + xm];
      const r = height[y * size + xp];
      const bl = height[yp * size + xm];
      const b = height[yp * size + x];
      const br = height[yp * size + xp];

      const dX = (tr + 2 * r + br) - (tl + 2 * l + bl);
      const dY = (bl + 2 * b + br) - (tl + 2 * t + tr);

      let nx = -dX * strength;
      let ny = -dY * strength;
      let nz = 1.0;
      const invLen = 1.0 / Math.sqrt(nx * nx + ny * ny + nz * nz);
      nx *= invLen;
      ny *= invLen;
      nz *= invLen;

      const idx = (y * size + x) * 4;
      data[idx] = Math.round((nx * 0.5 + 0.5) * 255);
      data[idx + 1] = Math.round((ny * 0.5 + 0.5) * 255);
      data[idx + 2] = Math.round((nz * 0.5 + 0.5) * 255);
      data[idx + 3] = 255;
    }
  }
  const tex = new THREE.DataTexture(data, size, size, THREE.RGBAFormat);
  tex.wrapS = tex.wrapT = THREE.RepeatWrapping;
  tex.repeat.set(repeatX, repeatY);
  tex.anisotropy = maxAniso;
  tex.generateMipmaps = true;
  tex.minFilter = THREE.LinearMipmapLinearFilter;
  tex.needsUpdate = true;
  return tex;
}

function buildGrayTexture(buffer, size, repeatX = 1, repeatY = 1, maxAniso = 8) {
  const data = new Uint8Array(size * size * 4);
  for (let i = 0; i < size * size; i++) {
    const v = Math.max(0, Math.min(255, Math.round(buffer[i] * 255)));
    data[i * 4] = v;
    data[i * 4 + 1] = v;
    data[i * 4 + 2] = v;
    data[i * 4 + 3] = 255;
  }
  const tex = new THREE.DataTexture(data, size, size, THREE.RGBAFormat);
  tex.wrapS = tex.wrapT = THREE.RepeatWrapping;
  tex.repeat.set(repeatX, repeatY);
  tex.anisotropy = maxAniso;
  tex.generateMipmaps = true;
  tex.minFilter = THREE.LinearMipmapLinearFilter;
  tex.needsUpdate = true;
  return tex;
}

function finalizeColorTex(canvas, repeatX = 1, repeatY = 1, maxAniso = 8) {
  const tex = new THREE.CanvasTexture(canvas);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.wrapS = tex.wrapT = THREE.RepeatWrapping;
  tex.repeat.set(repeatX, repeatY);
  tex.anisotropy = maxAniso;
  return tex;
}

export function createEnvironmentTextures(renderer) {
  const maxAniso = Math.min(renderer.capabilities.getMaxAnisotropy(), 8);

  // Shared fast noise grids (pre-cooked once)
  const noiseMacro256 = precomputeFbmGrid(256, 6, 3, 101);
  const noiseDetail256 = precomputeFbmGrid(256, 22, 2, 211);
  const noiseStreak256 = precomputeFbmGrid(256, 8, 3, 419, 1, 0.25);

  // 1. Cracked Asphalt with Wet Puddle Patches (256x256, tiled 18x)
  function makeAsphaltSet(repeat = 18) {
    const size = 256;
    const canvas = document.createElement('canvas');
    canvas.width = canvas.height = size;
    const ctx = canvas.getContext('2d');
    const img = ctx.createImageData(size, size);
    const height = new Float32Array(size * size);
    const rough = new Float32Array(size * size);

    for (let i = 0; i < size * size; i++) {
      const macro = noiseMacro256[i];
      const grain = noiseDetail256[i];
      const puddle = Math.min(1, Math.max(0, (macro - 0.6) * 4.5));
      const base = 54 + grain * 34 + (macro - 0.5) * 20;
      const wet = 1 - puddle * 0.36;
      const mossTint = Math.max(0, (0.34 - macro) * 2.2);

      const idx = i * 4;
      img.data[idx] = Math.min(255, Math.max(0, base * wet - mossTint * 14));
      img.data[idx + 1] = Math.min(255, Math.max(0, (base + 1) * wet + mossTint * 18));
      img.data[idx + 2] = Math.min(255, Math.max(0, (base + 4) * wet - mossTint * 16));
      img.data[idx + 3] = 255;

      height[i] = grain * 0.65 * (1 - puddle * 0.85) + macro * 0.25;
      rough[i] = 0.88 - puddle * 0.7 + (grain - 0.5) * 0.12;
    }
    ctx.putImageData(img, 0, 0);

    ctx.strokeStyle = 'rgba(18, 20, 22, 0.72)';
    ctx.lineWidth = 1.3;
    for (let c = 0; c < 8; c++) {
      let cx = hash2(c, 1, 77) * size;
      let cy = hash2(c, 2, 77) * size;
      ctx.beginPath();
      ctx.moveTo(cx, cy);
      for (let s = 0; s < 10; s++) {
        cx += (hash2(c * 19 + s, 3, 88) - 0.5) * 28;
        cy += (hash2(c * 19 + s, 4, 88) - 0.5) * 28;
        ctx.lineTo(cx, cy);
      }
      ctx.stroke();
    }

    return {
      map: finalizeColorTex(canvas, repeat, repeat, maxAniso),
      normalMap: buildNormalTextureFromHeight(height, size, 2.4, repeat, repeat, maxAniso),
      roughnessMap: buildGrayTexture(rough, size, repeat, repeat, maxAniso)
    };
  }

  // 2. Forest Floor (Soil, Moss, Fallen Leaves — 256x256, tiled 32x)
  function makeForestFloorSet(repeat = 32) {
    const size = 256;
    const canvas = document.createElement('canvas');
    canvas.width = canvas.height = size;
    const ctx = canvas.getContext('2d');
    const img = ctx.createImageData(size, size);
    const height = new Float32Array(size * size);
    const rough = new Float32Array(size * size);

    for (let i = 0; i < size * size; i++) {
      const macro = noiseMacro256[i];
      const micro = noiseDetail256[i];
      const moss = Math.max(0, Math.min(1, (macro - 0.43) * 3.1));

      const soilR = 68 + micro * 38;
      const soilG = 54 + micro * 30;
      const soilB = 36 + micro * 20;

      const mossR = 54 + micro * 36;
      const mossG = 86 + micro * 48;
      const mossB = 38 + micro * 22;

      const idx = i * 4;
      img.data[idx] = soilR * (1 - moss) + mossR * moss;
      img.data[idx + 1] = soilG * (1 - moss) + mossG * moss;
      img.data[idx + 2] = soilB * (1 - moss) + mossB * moss;
      img.data[idx + 3] = 255;

      height[i] = macro * 0.55 + micro * 0.45;
      rough[i] = 0.86 + micro * 0.12;
    }
    ctx.putImageData(img, 0, 0);

    for (let i = 0; i < 220; i++) {
      const lx = hash2(i, 1, 303) * size;
      const ly = hash2(i, 2, 303) * size;
      const rot = hash2(i, 3, 303) * Math.PI * 2;
      const huePick = hash2(i, 4, 303);
      ctx.save();
      ctx.translate(lx, ly);
      ctx.rotate(rot);
      ctx.fillStyle = huePick < 0.45 ? 'rgba(112, 82, 42, 0.72)' :
        (huePick < 0.8 ? 'rgba(84, 96, 44, 0.7)' : 'rgba(138, 102, 48, 0.65)');
      ctx.beginPath();
      ctx.ellipse(0, 0, 3.2, 1.4, 0, 0, Math.PI * 2);
      ctx.fill();
      ctx.restore();
    }

    return {
      map: finalizeColorTex(canvas, repeat, repeat, maxAniso),
      normalMap: buildNormalTextureFromHeight(height, size, 2.8, repeat, repeat, maxAniso),
      roughnessMap: buildGrayTexture(rough, size, repeat, repeat, maxAniso)
    };
  }

  // 3. Weathered Concrete (256x256)
  function makeConcreteSet(repeatX = 2, repeatY = 2) {
    const size = 256;
    const canvas = document.createElement('canvas');
    canvas.width = canvas.height = size;
    const ctx = canvas.getContext('2d');
    const img = ctx.createImageData(size, size);
    const height = new Float32Array(size * size);
    const rough = new Float32Array(size * size);

    for (let y = 0; y < size; y++) {
      const v = y / size;
      const baseGrime = Math.pow(v, 2.2) * 36;
      for (let x = 0; x < size; x++) {
        const i = y * size + x;
        const n1 = noiseMacro256[i];
        const n2 = noiseDetail256[i];
        const streak = noiseStreak256[i];

        const lum = 132 + (n1 - 0.5) * 44 + (n2 - 0.5) * 24 - (streak - 0.45) * 26 - baseGrime;
        const idx = i * 4;
        img.data[idx] = Math.min(255, Math.max(25, lum));
        img.data[idx + 1] = Math.min(255, Math.max(25, lum - 2));
        img.data[idx + 2] = Math.min(255, Math.max(25, lum - 5));
        img.data[idx + 3] = 255;

        height[i] = n1 * 0.45 + n2 * 0.55;
        rough[i] = 0.84 + (1 - n2) * 0.14;
      }
    }
    ctx.putImageData(img, 0, 0);

    ctx.strokeStyle = 'rgba(42, 40, 38, 0.34)';
    ctx.lineWidth = 1.5;
    for (let p = 64; p < size; p += 64) {
      ctx.beginPath(); ctx.moveTo(0, p); ctx.lineTo(size, p); ctx.stroke();
      ctx.beginPath(); ctx.moveTo(p, 0); ctx.lineTo(p, size); ctx.stroke();
    }

    return {
      map: finalizeColorTex(canvas, repeatX, repeatY, maxAniso),
      normalMap: buildNormalTextureFromHeight(height, size, 2.0, repeatX, repeatY, maxAniso),
      roughnessMap: buildGrayTexture(rough, size, repeatX, repeatY, maxAniso)
    };
  }

  // 4. Rusted Corrugated Iron (256x256)
  function makeCorrugatedMetalSet(paintHex = '#4b636e', repeatX = 2, repeatY = 1) {
    const size = 256;
    const canvas = document.createElement('canvas');
    canvas.width = canvas.height = size;
    const ctx = canvas.getContext('2d');
    const img = ctx.createImageData(size, size);
    const height = new Float32Array(size * size);
    const rough = new Float32Array(size * size);

    const col = new THREE.Color(paintHex);
    const pr = col.r * 255;
    const pg = col.g * 255;
    const pb = col.b * 255;

    for (let y = 0; y < size; y++) {
      const v = y / size;
      const botRust = Math.pow(v, 2.5) * 0.4;
      for (let x = 0; x < size; x++) {
        const u = x / size;
        const i = y * size + x;
        const rib = 0.5 + 0.5 * Math.sin(u * Math.PI * 2 * 14);
        const rustNoise = noiseMacro256[i];
        const micro = noiseDetail256[i];
        const rustMask = Math.max(0, Math.min(1, (rustNoise - 0.42) * 3.2 + botRust));

        const shade = 0.72 + rib * 0.36;
        const rustR = 112 + micro * 45;
        const rustG = 52 + micro * 24;
        const rustB = 26 + micro * 12;

        const idx = i * 4;
        img.data[idx] = Math.min(255, (pr * (1 - rustMask) + rustR * rustMask) * shade);
        img.data[idx + 1] = Math.min(255, (pg * (1 - rustMask) + rustG * rustMask) * shade);
        img.data[idx + 2] = Math.min(255, (pb * (1 - rustMask) + rustB * rustMask) * shade);
        img.data[idx + 3] = 255;

        height[i] = rib * 0.78 + micro * 0.22;
        rough[i] = 0.42 + rustMask * 0.52;
      }
    }
    ctx.putImageData(img, 0, 0);

    return {
      map: finalizeColorTex(canvas, repeatX, repeatY, maxAniso),
      normalMap: buildNormalTextureFromHeight(height, size, 3.4, repeatX, repeatY, maxAniso),
      roughnessMap: buildGrayTexture(rough, size, repeatX, repeatY, maxAniso)
    };
  }

  // 5. Ancient Carved Temple Stone (256x256)
  function makeTempleStoneSet(repeatX = 3, repeatY = 2) {
    const size = 256;
    const canvas = document.createElement('canvas');
    canvas.width = canvas.height = size;
    const ctx = canvas.getContext('2d');
    const img = ctx.createImageData(size, size);
    const height = new Float32Array(size * size);
    const rough = new Float32Array(size * size);

    const rows = 4;
    const cols = 4;
    for (let y = 0; y < size; y++) {
      const v = y / size;
      const row = Math.floor(v * rows);
      const rowFrac = v * rows - row;
      const stagger = (row % 2) * 0.5;
      for (let x = 0; x < size; x++) {
        const u = x / size;
        const uShifted = (u * cols + stagger) % cols;
        const col = Math.floor(uShifted);
        const colFrac = uShifted - col;

        const mortarDist = Math.min(rowFrac, 1 - rowFrac, colFrac, 1 - colFrac);
        const isMortar = mortarDist < 0.048;
        const blockTint = (hash2(col, row, 601) - 0.5) * 26;

        const i = y * size + x;
        const grain = noiseDetail256[i];
        const mossNoise = noiseMacro256[i];
        const moss = Math.max(0, Math.min(1, (mossNoise - 0.55) * 2.8 + (isMortar ? 0.35 : 0)));

        let lum = 152 + blockTint + (grain - 0.5) * 38;
        if (isMortar) lum *= 0.55;

        const idx = i * 4;
        img.data[idx] = Math.min(255, Math.max(0, lum * (1 - moss * 0.55) + 64 * moss * 0.55));
        img.data[idx + 1] = Math.min(255, Math.max(0, (lum - 2) * (1 - moss * 0.4) + 92 * moss * 0.4));
        img.data[idx + 2] = Math.min(255, Math.max(0, (lum - 8) * (1 - moss * 0.65) + 42 * moss * 0.65));
        img.data[idx + 3] = 255;

        height[i] = isMortar ? 0.15 : (0.55 + grain * 0.45);
        rough[i] = 0.82 + (1 - grain) * 0.14;
      }
    }
    ctx.putImageData(img, 0, 0);

    return {
      map: finalizeColorTex(canvas, repeatX, repeatY, maxAniso),
      normalMap: buildNormalTextureFromHeight(height, size, 2.8, repeatX, repeatY, maxAniso),
      roughnessMap: buildGrayTexture(rough, size, repeatX, repeatY, maxAniso)
    };
  }

  // 6. Terracotta Clay Roof Tiles (256x256)
  function makeClayTileSet(repeatX = 5, repeatY = 3) {
    const size = 256;
    const canvas = document.createElement('canvas');
    canvas.width = canvas.height = size;
    const ctx = canvas.getContext('2d');
    const img = ctx.createImageData(size, size);
    const height = new Float32Array(size * size);
    const rough = new Float32Array(size * size);

    const cols = 10;
    const rows = 8;
    for (let y = 0; y < size; y++) {
      const v = y / size;
      const row = Math.floor(v * rows);
      const rowFrac = v * rows - row;
      for (let x = 0; x < size; x++) {
        const u = x / size;
        const col = Math.floor(u * cols);
        const colFrac = u * cols - col;

        const arch = Math.sin(colFrac * Math.PI);
        const step = 1 - rowFrac * 0.35;
        const i = y * size + x;
        const weather = noiseMacro256[i];
        const moss = Math.max(0, Math.min(1, (weather - 0.62) * 3.5));
        const tileVar = (hash2(col, row, 719) - 0.5) * 28;

        const baseR = (146 + tileVar) * (0.72 + arch * 0.28) * step;
        const baseG = (64 + tileVar * 0.4) * (0.72 + arch * 0.28) * step;
        const baseB = (42 + tileVar * 0.3) * (0.72 + arch * 0.28) * step;

        const idx = i * 4;
        img.data[idx] = Math.min(255, baseR * (1 - moss) + 74 * moss);
        img.data[idx + 1] = Math.min(255, baseG * (1 - moss) + 92 * moss);
        img.data[idx + 2] = Math.min(255, baseB * (1 - moss) + 48 * moss);
        img.data[idx + 3] = 255;

        height[i] = arch * 0.65 + (1 - rowFrac) * 0.35;
        rough[i] = 0.68 + moss * 0.24;
      }
    }
    ctx.putImageData(img, 0, 0);

    return {
      map: finalizeColorTex(canvas, repeatX, repeatY, maxAniso),
      normalMap: buildNormalTextureFromHeight(height, size, 3.2, repeatX, repeatY, maxAniso),
      roughnessMap: buildGrayTexture(rough, size, repeatX, repeatY, maxAniso)
    };
  }

  // 7. Deep-Furrowed Organic Tree Bark (256x256)
  function makeBarkSet(repeatX = 2, repeatY = 4) {
    const size = 256;
    const canvas = document.createElement('canvas');
    canvas.width = canvas.height = size;
    const ctx = canvas.getContext('2d');
    const img = ctx.createImageData(size, size);
    const height = new Float32Array(size * size);
    const rough = new Float32Array(size * size);

    const barkRidge = precomputeFbmGrid(size, 8, 3, 809, 2.5, 0.45);
    for (let i = 0; i < size * size; i++) {
      const ridge = barkRidge[i];
      const micro = noiseDetail256[i];
      const moss = Math.max(0, Math.min(1, (noiseMacro256[i] - 0.58) * 3.0));

      const furrow = Math.pow(ridge, 1.35);
      const idx = i * 4;
      img.data[idx] = Math.min(255, (52 + furrow * 64 + micro * 16) * (1 - moss) + 64 * moss);
      img.data[idx + 1] = Math.min(255, (41 + furrow * 50 + micro * 14) * (1 - moss) + 92 * moss);
      img.data[idx + 2] = Math.min(255, (30 + furrow * 36 + micro * 10) * (1 - moss) + 42 * moss);
      img.data[idx + 3] = 255;

      height[i] = furrow * 0.8 + micro * 0.2;
      rough[i] = 0.88 + (1 - furrow) * 0.1;
    }
    ctx.putImageData(img, 0, 0);

    return {
      map: finalizeColorTex(canvas, repeatX, repeatY, maxAniso),
      normalMap: buildNormalTextureFromHeight(height, size, 3.4, repeatX, repeatY, maxAniso),
      roughnessMap: buildGrayTexture(rough, size, repeatX, repeatY, maxAniso)
    };
  }

  // 8. Carved Teak Wood (128x128)
  function makeWoodSet(repeatX = 1, repeatY = 2) {
    const size = 128;
    const canvas = document.createElement('canvas');
    canvas.width = canvas.height = size;
    const ctx = canvas.getContext('2d');
    const img = ctx.createImageData(size, size);
    const height = new Float32Array(size * size);

    const woodN = precomputeFbmGrid(size, 6, 3, 907, 2.0, 0.35);
    for (let y = 0; y < size; y++) {
      for (let x = 0; x < size; x++) {
        const u = x / size;
        const i = y * size + x;
        const n = woodN[i];
        const ring = 0.5 + 0.5 * Math.sin((u * 12 + n * 4.2) * Math.PI * 2);
        const idx = i * 4;
        img.data[idx] = 68 + ring * 38;
        img.data[idx + 1] = 42 + ring * 24;
        img.data[idx + 2] = 24 + ring * 14;
        img.data[idx + 3] = 255;
        height[i] = ring * 0.6 + n * 0.4;
      }
    }
    ctx.putImageData(img, 0, 0);

    return {
      map: finalizeColorTex(canvas, repeatX, repeatY, maxAniso),
      normalMap: buildNormalTextureFromHeight(height, size, 1.6, repeatX, repeatY, maxAniso)
    };
  }

  // 9. Rich Botanical Alpha-Cutout Foliage Cluster Texture (384x384 -> crisp & fuller)
  function makeLeafClusterTexture() {
    const size = 384;
    const canvas = document.createElement('canvas');
    canvas.width = canvas.height = size;
    const ctx = canvas.getContext('2d');
    ctx.clearRect(0, 0, size, size);

    ctx.strokeStyle = '#4a3822';
    ctx.lineCap = 'round';
    ctx.lineWidth = 6;
    ctx.beginPath();
    ctx.moveTo(size * 0.5, size * 0.96);
    ctx.quadraticCurveTo(size * 0.48, size * 0.55, size * 0.5, size * 0.12);
    ctx.stroke();

    const twigs = [
      [0.49, 0.78, 0.2, 0.62],
      [0.5, 0.74, 0.8, 0.58],
      [0.49, 0.54, 0.16, 0.38],
      [0.5, 0.5, 0.84, 0.34],
      [0.49, 0.32, 0.25, 0.16],
      [0.5, 0.3, 0.75, 0.14]
    ];
    ctx.lineWidth = 3;
    for (const [x1, y1, x2, y2] of twigs) {
      ctx.beginPath();
      ctx.moveTo(x1 * size, y1 * size);
      ctx.lineTo(x2 * size, y2 * size);
      ctx.stroke();
    }

    // Dense 54 leaves so 2 crossed planes look lush & opaque without overdraw lag
    for (let i = 0; i < 54; i++) {
      const t = i / 54;
      const side = i % 2 === 0 ? -1 : 1;
      const anchorY = 0.86 - t * 0.74;
      const spread = (1 - Math.abs(t - 0.45)) * 0.36;
      const cx = (0.5 + side * (0.06 + hash2(i, 1, 951) * spread)) * size;
      const cy = (anchorY + (hash2(i, 2, 951) - 0.5) * 0.08) * size;
      const angle = side * (0.4 + hash2(i, 3, 951) * 0.8) - 0.22;
      const len = 36 + hash2(i, 4, 951) * 26;
      const wid = len * (0.46 + hash2(i, 5, 951) * 0.14);

      ctx.save();
      ctx.translate(cx, cy);
      ctx.rotate(angle);

      const shade = 0.8 + hash2(i, 6, 951) * 0.4;
      const g = ctx.createLinearGradient(0, -len, 0, len);
      g.addColorStop(0, `rgb(${Math.round(90 * shade)}, ${Math.round(142 * shade)}, ${Math.round(48 * shade)})`);
      g.addColorStop(0.6, `rgb(${Math.round(58 * shade)}, ${Math.round(106 * shade)}, ${Math.round(36 * shade)})`);
      g.addColorStop(1, `rgb(${Math.round(42 * shade)}, ${Math.round(78 * shade)}, ${Math.round(28 * shade)})`);

      ctx.fillStyle = g;
      ctx.beginPath();
      ctx.moveTo(0, len * 0.5);
      ctx.bezierCurveTo(wid, len * 0.2, wid * 0.9, -len * 0.35, 0, -len * 0.75);
      ctx.bezierCurveTo(-wid * 0.9, -len * 0.35, -wid, len * 0.2, 0, len * 0.5);
      ctx.closePath();
      ctx.fill();

      ctx.strokeStyle = 'rgba(130, 168, 76, 0.5)';
      ctx.lineWidth = 1.2;
      ctx.beginPath();
      ctx.moveTo(0, len * 0.42);
      ctx.lineTo(0, -len * 0.6);
      ctx.stroke();
      ctx.restore();
    }

    const tex = new THREE.CanvasTexture(canvas);
    tex.colorSpace = THREE.SRGBColorSpace;
    tex.anisotropy = maxAniso;
    return tex;
  }

  // 10. Tropical Wild Grass & Fern Tuft Alpha Texture (192x192)
  function makeGrassTuftTexture() {
    const size = 192;
    const canvas = document.createElement('canvas');
    canvas.width = canvas.height = size;
    const ctx = canvas.getContext('2d');
    ctx.clearRect(0, 0, size, size);

    for (let i = 0; i < 16; i++) {
      const bx = size * (0.18 + (i / 15) * 0.64);
      const bend = (hash2(i, 1, 991) - 0.5) * size * 0.55;
      const topY = size * (0.08 + hash2(i, 2, 991) * 0.28);
      const w = 5 + hash2(i, 3, 991) * 4;

      const grad = ctx.createLinearGradient(0, size, 0, topY);
      grad.addColorStop(0, '#2e441e');
      grad.addColorStop(0.55, '#4b6e2a');
      grad.addColorStop(1, '#7a9c42');

      ctx.fillStyle = grad;
      ctx.beginPath();
      ctx.moveTo(bx - w * 0.5, size);
      ctx.quadraticCurveTo(bx + bend * 0.35, size * 0.55, bx + bend, topY);
      ctx.quadraticCurveTo(bx + bend * 0.45 + w * 0.35, size * 0.58, bx + w * 0.5, size);
      ctx.closePath();
      ctx.fill();
    }

    const tex = new THREE.CanvasTexture(canvas);
    tex.colorSpace = THREE.SRGBColorSpace;
    tex.anisotropy = maxAniso;
    return tex;
  }

  // 11. Pre-baked Dappled Tree Canopy Shadow Texture (zero shadow-map cost!)
  function makeCanopyShadowTexture() {
    const size = 128;
    const canvas = document.createElement('canvas');
    canvas.width = canvas.height = size;
    const ctx = canvas.getContext('2d');
    ctx.clearRect(0, 0, size, size);

    const grad = ctx.createRadialGradient(size / 2, size / 2, 6, size / 2, size / 2, size * 0.48);
    grad.addColorStop(0, 'rgba(12, 18, 10, 0.56)');
    grad.addColorStop(0.6, 'rgba(14, 20, 12, 0.36)');
    grad.addColorStop(1, 'rgba(14, 20, 12, 0)');
    ctx.fillStyle = grad;
    ctx.fillRect(0, 0, size, size);

    // Subtle dappled sunlight holes
    ctx.globalCompositeOperation = 'destination-out';
    for (let i = 0; i < 16; i++) {
      const ang = hash2(i, 1, 45) * Math.PI * 2;
      const dist = hash2(i, 2, 45) * size * 0.32;
      const r = 4 + hash2(i, 3, 45) * 7;
      ctx.fillStyle = 'rgba(0,0,0,0.45)';
      ctx.beginPath();
      ctx.arc(size / 2 + Math.cos(ang) * dist, size / 2 + Math.sin(ang) * dist, r, 0, Math.PI * 2);
      ctx.fill();
    }
    ctx.globalCompositeOperation = 'source-over';

    const tex = new THREE.CanvasTexture(canvas);
    tex.colorSpace = THREE.SRGBColorSpace;
    return tex;
  }

  // 12. Pre-baked Soft Warm Glow Halo Texture (replaces expensive full-screen bloom pass!)
  function makeWarmGlowTexture() {
    const size = 128;
    const canvas = document.createElement('canvas');
    canvas.width = canvas.height = size;
    const ctx = canvas.getContext('2d');
    const grad = ctx.createRadialGradient(size / 2, size / 2, 1, size / 2, size / 2, size / 2);
    grad.addColorStop(0, 'rgba(255, 232, 168, 0.95)');
    grad.addColorStop(0.28, 'rgba(255, 165, 58, 0.5)');
    grad.addColorStop(0.65, 'rgba(255, 110, 28, 0.14)');
    grad.addColorStop(1, 'rgba(255, 90, 10, 0)');
    ctx.fillStyle = grad;
    ctx.fillRect(0, 0, size, size);
    const tex = new THREE.CanvasTexture(canvas);
    tex.colorSpace = THREE.SRGBColorSpace;
    return tex;
  }

  // 13. Workshop Danger Sign Texture
  function makeWarningSignTexture() {
    const canvas = document.createElement('canvas');
    canvas.width = 256;
    canvas.height = 128;
    const ctx = canvas.getContext('2d');
    ctx.fillStyle = '#d4a62a';
    ctx.fillRect(0, 0, 256, 128);
    ctx.fillStyle = '#1b1d20';
    ctx.fillRect(7, 7, 242, 114);
    ctx.fillStyle = '#b91c1c';
    ctx.fillRect(13, 13, 230, 37);

    ctx.fillStyle = '#f8fafc';
    ctx.font = 'bold 23px sans-serif';
    ctx.textAlign = 'center';
    ctx.fillText('DANGER', 128, 40);

    ctx.fillStyle = '#eab308';
    ctx.font = 'bold 15px sans-serif';
    ctx.fillText('ABANDONED FOUNDRY', 128, 76);
    ctx.font = 'bold 11px sans-serif';
    ctx.fillStyle = '#cbd5e1';
    ctx.fillText('KEEP OUT • BIOHAZARD SECTOR', 128, 100);

    for (let i = 0; i < 35; i++) {
      ctx.fillStyle = `rgba(92, 46, 18, ${0.18 + hash2(i, 1, 97) * 0.35})`;
      ctx.beginPath();
      ctx.arc(hash2(i, 2, 97) * 256, hash2(i, 3, 97) * 128, 2 + hash2(i, 4, 97) * 9, 0, Math.PI * 2);
      ctx.fill();
    }
    const tex = new THREE.CanvasTexture(canvas);
    tex.colorSpace = THREE.SRGBColorSpace;
    tex.anisotropy = maxAniso;
    return tex;
  }

  return {
    asphalt: makeAsphaltSet(18),
    forestFloor: makeForestFloorSet(32),
    concrete: makeConcreteSet(2, 2),
    metalTeal: makeCorrugatedMetalSet('#425b66', 2, 1),
    metalRust: makeCorrugatedMetalSet('#6d432e', 2, 1),
    metalOchre: makeCorrugatedMetalSet('#786135', 2, 1),
    templeStone: makeTempleStoneSet(3, 2),
    clayTiles: makeClayTileSet(5, 3),
    bark: makeBarkSet(2, 4),
    wood: makeWoodSet(1, 2),
    leafCluster: makeLeafClusterTexture(),
    grassTuft: makeGrassTuftTexture(),
    canopyShadow: makeCanopyShadowTexture(),
    warmGlow: makeWarmGlowTexture(),
    warningSign: makeWarningSignTexture()
  };
}
