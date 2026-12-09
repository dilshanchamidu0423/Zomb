import * as THREE from 'three';
import * as BufferGeometryUtils from 'three/addons/utils/BufferGeometryUtils.js';

export const OPTIC_CENTER_Y = 0.095;
export const OPTIC_CENTER_Z = 0.02;
export const MUZZLE_TIP_Z = -0.69;

export const WEAPONS = [
  {
    id: 'vx1-carbine',
    name: 'VX-1 Tactical Carbine',
    category: 'ballistic',
    tier: 'Standard',
    tierRank: 'Tier I',
    price: 0,
    damage: 1,
    pellets: 1,
    spread: 0.002,
    magSize: 30,
    fireInterval: 0.14,
    reloadTime: 1.05,
    adsFov: 44,
    recoil: 0.055,
    muzzleZ: -0.69,
    tracerColor: 0xfff0a8,
    muzzleColor: 0xffb84d,
    accentHex: '#94a3b8',
    desc: 'Precision-machined suppressed carbine with contoured receiver, fluted barrel, and reflex optic.',
    stats: { damage: 28, fireRate: 70, capacity: 45, control: 80 }
  },
  {
    id: 'hellhound-sg',
    name: 'M890 Hellhound Trench',
    category: 'ballistic',
    tier: 'Tactical',
    tierRank: 'Tier II',
    price: 2500,
    damage: 1,
    pellets: 5,
    spread: 0.038,
    magSize: 8,
    fireInterval: 0.50,
    reloadTime: 1.2,
    adsFov: 50,
    recoil: 0.105,
    muzzleZ: -0.68,
    tracerColor: 0xffb74d,
    muzzleColor: 0xff7b00,
    accentHex: '#f59e0b',
    desc: 'Heavy pump-action trench shotgun with sculpted walnut stock, ribbed forend, side shell rack, and 5-pellet spread.',
    stats: { damage: 82, fireRate: 30, capacity: 25, control: 58 }
  },
  {
    id: 'vector-neon',
    name: 'Neon-X9 Hyper SMG',
    category: 'neon',
    tier: 'Neon',
    tierRank: 'Tier III',
    price: 7500,
    damage: 1.4,
    pellets: 1,
    spread: 0.011,
    magSize: 50,
    fireInterval: 0.065,
    reloadTime: 0.92,
    adsFov: 46,
    recoil: 0.03,
    muzzleZ: -0.47,
    tracerColor: 0xff2a85,
    muzzleColor: 0xff4da6,
    accentHex: '#ff2a85',
    desc: 'Aerodynamic bullpup SMG with dual-tone magenta/cyan neon contours and a high-RPM spinning turbine.',
    stats: { damage: 46, fireRate: 98, capacity: 72, control: 88 }
  },
  {
    id: 'titan-minigun',
    name: 'Vulcan-6 Rotary Shredder',
    category: 'heavy',
    tier: 'Heavy',
    tierRank: 'Tier IV',
    price: 18000,
    damage: 1.5,
    pellets: 1,
    spread: 0.018,
    magSize: 100,
    fireInterval: 0.072,
    reloadTime: 1.35,
    adsFov: 52,
    recoil: 0.036,
    muzzleZ: -0.77,
    tracerColor: 0xff8c24,
    muzzleColor: 0xff7a18,
    accentHex: '#fb923c',
    desc: 'Six-barrel rotary minigun with lathe-turned muzzle brakes, curved tubular carry frame, and 100-round drum.',
    stats: { damage: 64, fireRate: 94, capacity: 100, control: 72 }
  },
  {
    id: 'bio-venom',
    name: 'Blight-X Bio-Spore',
    category: 'bio',
    tier: 'Bio-Tech',
    tierRank: 'Tier V',
    price: 38000,
    damage: 4,
    pellets: 1,
    spread: 0.004,
    magSize: 35,
    fireInterval: 0.13,
    reloadTime: 1.0,
    adsFov: 40,
    recoil: 0.04,
    muzzleZ: -0.66,
    tracerColor: 0x39ff14,
    muzzleColor: 0x4ade80,
    accentHex: '#39ff14',
    desc: 'Symbiotic organic bio-carbine with sculpted chitin carapace, pulsing mutagen sac, and snapping horn mandibles.',
    stats: { damage: 84, fireRate: 74, capacity: 58, control: 86 }
  },
  {
    id: 'cyber-rail',
    name: 'Hyperion Neon Rail-Lance',
    category: 'neon',
    tier: 'Cyber',
    tierRank: 'Tier VI',
    price: 70000,
    damage: 6,
    pellets: 1,
    spread: 0,
    magSize: 20,
    fireInterval: 0.23,
    reloadTime: 1.05,
    adsFov: 34,
    recoil: 0.062,
    muzzleZ: -0.82,
    tracerColor: 0x00f5ff,
    muzzleColor: 0x38bdf8,
    accentHex: '#00f5ff',
    desc: 'Split-chassis electromagnetic rail-lance with tapered titanium aero-rails and sequential accelerating coils.',
    stats: { damage: 95, fireRate: 56, capacity: 42, control: 78 }
  },
  {
    id: 'inferno-hydra',
    name: 'Solaris-IX Plasma Cannon',
    category: 'neon',
    tier: 'Mythic',
    tierRank: 'Tier VII',
    price: 120000,
    damage: 5,
    pellets: 1,
    spread: 0.003,
    magSize: 45,
    fireInterval: 0.095,
    reloadTime: 0.9,
    adsFov: 38,
    recoil: 0.032,
    muzzleZ: -0.68,
    tracerColor: 0xe879f9,
    muzzleColor: 0xf472b6,
    accentHex: '#e879f9',
    desc: 'Dual-reactor plasma cannon with sculpted cowling, orbiting containment gimbals, and swept radiator wings.',
    stats: { damage: 92, fireRate: 86, capacity: 76, control: 92 }
  },
  {
    id: 'eternal-aether',
    name: 'Aetherion Eternal',
    category: 'eternal',
    tier: 'Eternal',
    tierRank: 'Tier VIII',
    price: 220000,
    damage: 8,
    pellets: 1,
    spread: 0,
    magSize: 65,
    fireInterval: 0.085,
    reloadTime: 0.8,
    adsFov: 35,
    recoil: 0.022,
    muzzleZ: -0.78,
    tracerColor: 0xfde047,
    muzzleColor: 0xfbbf24,
    accentHex: '#fbbf24',
    desc: 'Aurelian mythic carbine forged from sharp crystalline silver plates, blazing sun-singularity core, and floating gold energy scythe.',
    stats: { damage: 100, fireRate: 92, capacity: 96, control: 98 }
  },
  {
    id: 'eternal-draconis',
    name: 'Thunderstrike Eternal',
    category: 'eternal',
    tier: 'Eternal',
    tierRank: 'Tier IX',
    price: 350000,
    damage: 10,
    pellets: 1,
    spread: 0,
    magSize: 75,
    fireInterval: 0.078,
    reloadTime: 0.75,
    adsFov: 36,
    recoil: 0.020,
    muzzleZ: -0.82,
    tracerColor: 0x38e8ff,
    muzzleColor: 0x67e8f9,
    accentHex: '#38bdf8',
    desc: 'Celestial storm rifle sculpted in platinum-silver and champagne-gold armor around a crackling cyan tempest core and living lightning arcs.',
    stats: { damage: 100, fireRate: 96, capacity: 100, control: 99 }
  }
];

export function getWeaponDef(id) {
  return WEAPONS.find((w) => w.id === id) || WEAPONS[0];
}

function hash2(x, y) {
  let n = Math.imul(x, 374761393) + Math.imul(y, 668265263);
  n = (n ^ (n >>> 13)) >>> 0;
  return ((Math.imul(n, 1274126177) >>> 0) ^ (n >>> 16)) / 4294967295;
}

let cachedTex = null;
function getWeaponTextures(renderer) {
  if (cachedTex) return cachedTex;
  const maxAniso = Math.min(renderer.capabilities.getMaxAnisotropy(), 8);

  // Subtle fine brushed-metal satin grain (smooth, never blotchy)
  const size = 256;
  const colCanvas = document.createElement('canvas');
  colCanvas.width = colCanvas.height = size;
  const ctx = colCanvas.getContext('2d');
  const normData = new Uint8Array(size * size * 4);

  for (let y = 0; y < size; y++) {
    const streak = (hash2(0, y) - 0.5) * 6;
    const base = Math.round(218 + streak);
    ctx.fillStyle = `rgb(${base},${base + 2},${base + 4})`;
    ctx.fillRect(0, y, size, 1);

    for (let x = 0; x < size; x++) {
      const micro = (hash2(x, y) - 0.5) * 0.08;
      const dY = (hash2(0, y + 1) - hash2(0, y)) * 0.25;
      const inv = 1.0 / Math.sqrt(micro * micro + dY * dY + 1.0);
      const idx = (y * size + x) * 4;
      normData[idx] = Math.round((micro * inv * 0.5 + 0.5) * 255);
      normData[idx + 1] = Math.round((dY * inv * 0.5 + 0.5) * 255);
      normData[idx + 2] = Math.round((inv * 0.5 + 0.5) * 255);
      normData[idx + 3] = 255;
    }
  }

  const brushedMap = new THREE.CanvasTexture(colCanvas);
  brushedMap.colorSpace = THREE.SRGBColorSpace;
  brushedMap.wrapS = brushedMap.wrapT = THREE.RepeatWrapping;
  brushedMap.repeat.set(3, 3);
  brushedMap.anisotropy = maxAniso;

  const brushedNormal = new THREE.DataTexture(normData, size, size, THREE.RGBAFormat);
  brushedNormal.wrapS = brushedNormal.wrapT = THREE.RepeatWrapping;
  brushedNormal.repeat.set(3, 3);
  brushedNormal.anisotropy = maxAniso;
  brushedNormal.generateMipmaps = true;
  brushedNormal.minFilter = THREE.LinearMipmapLinearFilter;
  brushedNormal.needsUpdate = true;

  // Fine tactical knurl / stipple normal map
  const kSize = 128;
  const knurlData = new Uint8Array(kSize * kSize * 4);
  for (let y = 0; y < kSize; y++) {
    for (let x = 0; x < kSize; x++) {
      const u = (x / kSize) * Math.PI * 2 * 18;
      const v = (y / kSize) * Math.PI * 2 * 18;
      const dX = (Math.cos(u + v) + Math.cos(u - v)) * 0.22;
      const dY = (Math.cos(u + v) - Math.cos(u - v)) * 0.22;
      const inv = 1.0 / Math.sqrt(dX * dX + dY * dY + 1.0);
      const idx = (y * kSize + x) * 4;
      knurlData[idx] = Math.round((-dX * inv * 0.5 + 0.5) * 255);
      knurlData[idx + 1] = Math.round((-dY * inv * 0.5 + 0.5) * 255);
      knurlData[idx + 2] = Math.round((inv * 0.5 + 0.5) * 255);
      knurlData[idx + 3] = 255;
    }
  }
  const knurlNormal = new THREE.DataTexture(knurlData, kSize, kSize, THREE.RGBAFormat);
  knurlNormal.wrapS = knurlNormal.wrapT = THREE.RepeatWrapping;
  knurlNormal.repeat.set(4, 4);
  knurlNormal.anisotropy = maxAniso;
  knurlNormal.generateMipmaps = true;
  knurlNormal.minFilter = THREE.LinearMipmapLinearFilter;
  knurlNormal.needsUpdate = true;

  // Soft radial light-bloom sprite texture
  const gSize = 64;
  const gCanvas = document.createElement('canvas');
  gCanvas.width = gCanvas.height = gSize;
  const gCtx = gCanvas.getContext('2d');
  const grad = gCtx.createRadialGradient(gSize / 2, gSize / 2, 1, gSize / 2, gSize / 2, gSize / 2);
  grad.addColorStop(0, 'rgba(255,255,255,1)');
  grad.addColorStop(0.28, 'rgba(255,255,255,0.62)');
  grad.addColorStop(0.65, 'rgba(255,255,255,0.16)');
  grad.addColorStop(1, 'rgba(255,255,255,0)');
  gCtx.fillStyle = grad;
  gCtx.fillRect(0, 0, gSize, gSize);
  const glowTex = new THREE.CanvasTexture(gCanvas);
  glowTex.colorSpace = THREE.SRGBColorSpace;

  // Volumetric multi-lobe cloud wisp texture for GPU glowing smoke (cached once)
  const sSize = 128;
  const sCanvas = document.createElement('canvas');
  sCanvas.width = sCanvas.height = sSize;
  const sCtx = sCanvas.getContext('2d');
  const sImg = sCtx.createImageData(sSize, sSize);
  const lobes = [
    [0.50, 0.50, 0.42, 0.85],
    [0.37, 0.43, 0.30, 0.65],
    [0.64, 0.46, 0.28, 0.60],
    [0.48, 0.63, 0.31, 0.55],
    [0.56, 0.34, 0.24, 0.48]
  ];
  for (let y = 0; y < sSize; y++) {
    const ny = (y + 0.5) / sSize;
    for (let x = 0; x < sSize; x++) {
      const nx = (x + 0.5) / sSize;
      let density = 0;
      for (let l = 0; l < lobes.length; l++) {
        const dx = nx - lobes[l][0];
        const dy = ny - lobes[l][1];
        const dist = Math.sqrt(dx * dx + dy * dy) / lobes[l][2];
        if (dist < 1) {
          const w = 1 - dist;
          density += w * w * lobes[l][3];
        }
      }
      // Subtle organic turbulent breakup so rotating wisps look billowy, never circular
      const n1 = Math.sin(nx * 19.0 + Math.cos(ny * 13.0) * 1.4) * 0.5 + 0.5;
      const n2 = Math.cos(ny * 23.0 - Math.sin(nx * 17.0) * 1.3) * 0.5 + 0.5;
      const grain = 0.72 + (n1 * 0.55 + n2 * 0.45) * 0.28;
      const edgeDx = (nx - 0.5) * 2.0;
      const edgeDy = (ny - 0.5) * 2.0;
      const edgeMask = Math.max(0, 1 - Math.sqrt(edgeDx * edgeDx + edgeDy * edgeDy));
      const alpha = Math.min(1, density * grain * Math.pow(edgeMask, 0.65) * 0.78);
      const lum = Math.min(255, Math.round(215 + alpha * 40));
      const idx = (y * sSize + x) * 4;
      sImg.data[idx] = lum;
      sImg.data[idx + 1] = lum;
      sImg.data[idx + 2] = lum;
      sImg.data[idx + 3] = Math.round(alpha * 255);
    }
  }
  sCtx.putImageData(sImg, 0, 0);
  const smokeTex = new THREE.CanvasTexture(sCanvas);
  smokeTex.colorSpace = THREE.SRGBColorSpace;

  // Crisp glowing star-ember sprite texture for GPU particles (cached once)
  const pSize = 64;
  const pCanvas = document.createElement('canvas');
  pCanvas.width = pCanvas.height = pSize;
  const pCtx = pCanvas.getContext('2d');
  const pImg = pCtx.createImageData(pSize, pSize);
  for (let y = 0; y < pSize; y++) {
    const dy = ((y + 0.5) / pSize - 0.5) * 2.0;
    for (let x = 0; x < pSize; x++) {
      const dx = ((x + 0.5) / pSize - 0.5) * 2.0;
      const r = Math.sqrt(dx * dx + dy * dy);
      const core = Math.exp(-r * r * 14.0);
      const halo = Math.exp(-r * 4.2) * 0.55;
      const glint = (Math.exp(-Math.abs(dx) * 16.0) * Math.exp(-Math.abs(dy) * 3.8) +
        Math.exp(-Math.abs(dy) * 16.0) * Math.exp(-Math.abs(dx) * 3.8)) * 0.48;
      const edge = Math.max(0, 1 - r);
      const val = Math.min(1, (core + halo + glint) * Math.min(1, edge * 2.5));
      const idx = (y * pSize + x) * 4;
      pImg.data[idx] = 255;
      pImg.data[idx + 1] = 255;
      pImg.data[idx + 2] = 255;
      pImg.data[idx + 3] = Math.round(val * 255);
    }
  }
  pCtx.putImageData(pImg, 0, 0);
  const sparkTex = new THREE.CanvasTexture(pCanvas);
  sparkTex.colorSpace = THREE.SRGBColorSpace;

  // Procedural 256x256 Voronoi Dragonscale + Glowing Molten Magma PBR Set (baked once)
  const dSize = 256;
  const dColData = new Uint8Array(dSize * dSize * 4);
  const dEmData = new Uint8Array(dSize * dSize * 4);
  const dRoughData = new Uint8Array(dSize * dSize * 4);
  const dNormData = new Uint8Array(dSize * dSize * 4);
  const dHeight = new Float32Array(dSize * dSize);
  const dCols = 8;
  const dRows = 10;

  for (let y = 0; y < dSize; y++) {
    const ny = y / dSize;
    for (let x = 0; x < dSize; x++) {
      const nx = x / dSize;
      // Subtle organic scale flow warp
      const wx = (nx + Math.sin(ny * Math.PI * 4) * 0.018 + 1.0) % 1.0;
      const wy = (ny + Math.cos(nx * Math.PI * 2) * 0.014 + 1.0) % 1.0;

      const gx = wx * dCols;
      const gy = wy * dRows;
      const ci = Math.floor(gx);
      const ri = Math.floor(gy);

      let maxH = 0;
      let ridge = 0;
      for (let dr = -1; dr <= 1; dr++) {
        for (let dc = -1; dc <= 1; dc++) {
          const r = ri + dr;
          const rowShift = ((r % 2) + 2) % 2 === 1 ? 0.5 : 0.0;
          const c = ci + dc;
          const jx = (hash2(c + 17, r + 53) - 0.5) * 0.24;
          const jy = (hash2(c + 91, r + 23) - 0.5) * 0.22;
          const cx = c + rowShift + 0.5 + jx;
          const cy = r + 0.5 + jy;

          let dx = gx - cx;
          if (dx > dCols * 0.5) dx -= dCols;
          if (dx < -dCols * 0.5) dx += dCols;
          let dy = gy - cy;
          if (dy > dRows * 0.5) dy -= dRows;
          if (dy < -dRows * 0.5) dy += dRows;

          // Almond/shield dragon scale footprint with raised center keel
          const rad = Math.sqrt((dx * 1.08) * (dx * 1.08) + ((dy - 0.08) * 0.92) * ((dy - 0.08) * 0.92));
          if (rad < 0.78) {
            const k = 1.0 - rad / 0.78;
            const keel = Math.max(0, 1.0 - Math.abs(dx) * 3.2) * k * 0.22;
            const h = Math.pow(k, 0.58) * 0.85 + keel;
            if (h > maxH) {
              maxH = h;
              ridge = keel;
            }
          }
        }
      }
      dHeight[y * dSize + x] = maxH;

      const idx = (y * dSize + x) * 4;
      const seam = Math.max(0, 1.0 - maxH / 0.28);
      const veinNoise = Math.sin(nx * Math.PI * 10 + Math.cos(ny * Math.PI * 8) * 1.6) * 0.5 + 0.5;
      const magma = seam * seam * (0.45 + veinNoise * 0.55);

      // Rich ruby-crimson scales with dark charred borders + enamel ridge sheen
      const scaleLum = Math.min(1, maxH * 1.05);
      dColData[idx] = Math.round(28 + scaleLum * 185 + ridge * 95);
      dColData[idx + 1] = Math.round(7 + scaleLum * 20 + ridge * 35 + magma * 90);
      dColData[idx + 2] = Math.round(8 + scaleLum * 16 + ridge * 18);
      dColData[idx + 3] = 255;

      // Glowing molten lava inside deep crevices between scales
      dEmData[idx] = Math.round(Math.min(255, magma * 320));
      dEmData[idx + 1] = Math.round(Math.min(255, magma * magma * 235));
      dEmData[idx + 2] = Math.round(Math.min(255, Math.pow(magma, 3.0) * 110));
      dEmData[idx + 3] = 255;

      // Slick glossy scale crests vs matte volcanic ash seams
      const rVal = Math.round((0.76 - scaleLum * 0.54) * 255);
      dRoughData[idx] = rVal;
      dRoughData[idx + 1] = rVal;
      dRoughData[idx + 2] = rVal;
      dRoughData[idx + 3] = 255;
    }
  }
  for (let y = 0; y < dSize; y++) {
    const ym = (y - 1 + dSize) % dSize;
    const yp = (y + 1) % dSize;
    for (let x = 0; x < dSize; x++) {
      const xm = (x - 1 + dSize) % dSize;
      const xp = (x + 1) % dSize;
      const dX = (dHeight[y * dSize + xp] - dHeight[y * dSize + xm]) * 3.4;
      const dY = (dHeight[yp * dSize + x] - dHeight[ym * dSize + x]) * 3.4;
      const inv = 1.0 / Math.sqrt(dX * dX + dY * dY + 1.0);
      const idx = (y * dSize + x) * 4;
      dNormData[idx] = Math.round((-dX * inv * 0.5 + 0.5) * 255);
      dNormData[idx + 1] = Math.round((-dY * inv * 0.5 + 0.5) * 255);
      dNormData[idx + 2] = Math.round((inv * 0.5 + 0.5) * 255);
      dNormData[idx + 3] = 255;
    }
  }

  const mkTex = (data, w, h, srgb, rep) => {
    const t = new THREE.DataTexture(data, w, h, THREE.RGBAFormat);
    if (srgb) t.colorSpace = THREE.SRGBColorSpace;
    t.wrapS = t.wrapT = THREE.RepeatWrapping;
    t.repeat.set(rep, rep);
    t.anisotropy = maxAniso;
    t.generateMipmaps = true;
    t.minFilter = THREE.LinearMipmapLinearFilter;
    t.needsUpdate = true;
    return t;
  };

  const dragonCol = mkTex(dColData, dSize, dSize, true, 2.5);
  const dragonEmissive = mkTex(dEmData, dSize, dSize, true, 2.5);
  const dragonRough = mkTex(dRoughData, dSize, dSize, false, 2.5);
  const dragonNorm = mkTex(dNormData, dSize, dSize, false, 2.5);

  // Procedural 256x256 Aurelian Crystalline Alloy + Gold Rune Filigree PBR Set (baked once)
  const aColData = new Uint8Array(dSize * dSize * 4);
  const aEmData = new Uint8Array(dSize * dSize * 4);
  const aRoughData = new Uint8Array(dSize * dSize * 4);
  const aNormData = new Uint8Array(dSize * dSize * 4);
  const aHeight = new Float32Array(dSize * dSize);
  const cells = [];
  for (let i = 0; i < 20; i++) {
    cells.push([hash2(i + 5, 19), hash2(i + 41, 73), hash2(i + 83, 11)]);
  }

  for (let y = 0; y < dSize; y++) {
    const ny = y / dSize;
    for (let x = 0; x < dSize; x++) {
      const nx = x / dSize;
      let d1 = 9;
      let d2 = 9;
      let bestId = 0;
      for (let c = 0; c < cells.length; c++) {
        let dx = Math.abs(nx - cells[c][0]);
        if (dx > 0.5) dx = 1.0 - dx;
        let dy = Math.abs(ny - cells[c][1]);
        if (dy > 0.5) dy = 1.0 - dy;
        const dist = Math.sqrt(dx * dx + dy * dy);
        if (dist < d1) {
          d2 = d1;
          d1 = dist;
          bestId = c;
        } else if (dist < d2) {
          d2 = dist;
        }
      }
      const border = d2 - d1;
      const groove = Math.min(1.0, border / 0.042);
      const cellShade = cells[bestId][2];
      const streak = (hash2(x, y) - 0.5) * 0.04;
      const bevelH = 0.25 + groove * 0.70 + (cellShade - 0.5) * 0.14;
      aHeight[y * dSize + x] = bevelH;

      const isGoldFiligree = border > 0.030 && border < 0.056 && cellShade > 0.36;
      const isDarkSeam = border <= 0.030;
      const idx = (y * dSize + x) * 4;

      if (isDarkSeam) {
        aColData[idx] = 22;
        aColData[idx + 1] = 28;
        aColData[idx + 2] = 42;
        aEmData[idx] = 0;
        aEmData[idx + 1] = 0;
        aEmData[idx + 2] = 0;
        aRoughData[idx] = aRoughData[idx + 1] = aRoughData[idx + 2] = 155;
      } else if (isGoldFiligree) {
        aColData[idx] = 248;
        aColData[idx + 1] = 198;
        aColData[idx + 2] = 68;
        aEmData[idx] = 255;
        aEmData[idx + 1] = 185;
        aEmData[idx + 2] = 45;
        aRoughData[idx] = aRoughData[idx + 1] = aRoughData[idx + 2] = 42;
      } else {
        const base = Math.round(145 + cellShade * 85 + streak * 80);
        aColData[idx] = Math.min(255, base);
        aColData[idx + 1] = Math.min(255, base + 10);
        aColData[idx + 2] = Math.min(255, base + 24);
        aEmData[idx] = 0;
        aEmData[idx + 1] = 0;
        aEmData[idx + 2] = 0;
        const r = Math.round((0.15 + (1 - cellShade) * 0.22) * 255);
        aRoughData[idx] = aRoughData[idx + 1] = aRoughData[idx + 2] = r;
      }
      aColData[idx + 3] = aEmData[idx + 3] = aRoughData[idx + 3] = 255;
    }
  }
  for (let y = 0; y < dSize; y++) {
    const ym = (y - 1 + dSize) % dSize;
    const yp = (y + 1) % dSize;
    for (let x = 0; x < dSize; x++) {
      const xm = (x - 1 + dSize) % dSize;
      const xp = (x + 1) % dSize;
      const dX = (aHeight[y * dSize + xp] - aHeight[y * dSize + xm]) * 2.8;
      const dY = (aHeight[yp * dSize + x] - aHeight[ym * dSize + x]) * 2.8;
      const inv = 1.0 / Math.sqrt(dX * dX + dY * dY + 1.0);
      const idx = (y * dSize + x) * 4;
      aNormData[idx] = Math.round((-dX * inv * 0.5 + 0.5) * 255);
      aNormData[idx + 1] = Math.round((-dY * inv * 0.5 + 0.5) * 255);
      aNormData[idx + 2] = Math.round((inv * 0.5 + 0.5) * 255);
      aNormData[idx + 3] = 255;
    }
  }

  const aetherCol = mkTex(aColData, dSize, dSize, true, 2.2);
  const aetherEmissive = mkTex(aEmData, dSize, dSize, true, 2.2);
  const aetherRough = mkTex(aRoughData, dSize, dSize, false, 2.2);
  const aetherNorm = mkTex(aNormData, dSize, dSize, false, 2.2);

  // Procedural 256x256 Thunderstrike Platinum Alloy + Electric-Cyan Storm Filigree PBR Set (baked once)
  const tColData = new Uint8Array(dSize * dSize * 4);
  const tEmData = new Uint8Array(dSize * dSize * 4);
  const tRoughData = new Uint8Array(dSize * dSize * 4);
  const tNormData = new Uint8Array(dSize * dSize * 4);
  const tHeight = new Float32Array(dSize * dSize);
  const tCells = [];
  for (let i = 0; i < 18; i++) {
    tCells.push([hash2(i + 13, 37), hash2(i + 61, 89), hash2(i + 107, 29)]);
  }

  for (let y = 0; y < dSize; y++) {
    const ny = y / dSize;
    for (let x = 0; x < dSize; x++) {
      const nx = x / dSize;
      let d1 = 9;
      let d2 = 9;
      let bestId = 0;
      for (let c = 0; c < tCells.length; c++) {
        let dx = Math.abs(nx - tCells[c][0]);
        if (dx > 0.5) dx = 1.0 - dx;
        let dy = Math.abs(ny - tCells[c][1]);
        if (dy > 0.5) dy = 1.0 - dy;
        const dist = Math.sqrt(dx * dx + dy * dy);
        if (dist < d1) {
          d2 = d1;
          d1 = dist;
          bestId = c;
        } else if (dist < d2) {
          d2 = dist;
        }
      }
      const border = d2 - d1;
      const groove = Math.min(1.0, border / 0.036);
      const cellShade = tCells[bestId][2];
      const brush = (hash2(0, y) - 0.5) * 0.035 + (hash2(x, y) - 0.5) * 0.02;
      tHeight[y * dSize + x] = 0.28 + groove * 0.68 + (cellShade - 0.5) * 0.12;

      const isSeam = border <= 0.022;
      const isCyanVein = border > 0.022 && border < 0.042 && cellShade > 0.56;
      const idx = (y * dSize + x) * 4;

      if (isSeam) {
        tColData[idx] = 18;
        tColData[idx + 1] = 24;
        tColData[idx + 2] = 38;
        tEmData[idx] = 0;
        tEmData[idx + 1] = 0;
        tEmData[idx + 2] = 0;
        tRoughData[idx] = tRoughData[idx + 1] = tRoughData[idx + 2] = 148;
      } else if (isCyanVein) {
        tColData[idx] = 110;
        tColData[idx + 1] = 235;
        tColData[idx + 2] = 255;
        tEmData[idx] = 40;
        tEmData[idx + 1] = 215;
        tEmData[idx + 2] = 255;
        tRoughData[idx] = tRoughData[idx + 1] = tRoughData[idx + 2] = 40;
      } else {
        const plat = Math.round(186 + cellShade * 54 + brush * 90);
        tColData[idx] = Math.min(255, plat);
        tColData[idx + 1] = Math.min(255, plat + 6);
        tColData[idx + 2] = Math.min(255, plat + 16);
        tEmData[idx] = 0;
        tEmData[idx + 1] = 0;
        tEmData[idx + 2] = 0;
        const r = Math.round((0.14 + (1 - cellShade) * 0.18) * 255);
        tRoughData[idx] = tRoughData[idx + 1] = tRoughData[idx + 2] = r;
      }
      tColData[idx + 3] = tEmData[idx + 3] = tRoughData[idx + 3] = 255;
    }
  }
  for (let y = 0; y < dSize; y++) {
    const ym = (y - 1 + dSize) % dSize;
    const yp = (y + 1) % dSize;
    for (let x = 0; x < dSize; x++) {
      const xm = (x - 1 + dSize) % dSize;
      const xp = (x + 1) % dSize;
      const dX = (tHeight[y * dSize + xp] - tHeight[y * dSize + xm]) * 2.9;
      const dY = (tHeight[yp * dSize + x] - tHeight[ym * dSize + x]) * 2.9;
      const inv = 1.0 / Math.sqrt(dX * dX + dY * dY + 1.0);
      const idx = (y * dSize + x) * 4;
      tNormData[idx] = Math.round((-dX * inv * 0.5 + 0.5) * 255);
      tNormData[idx + 1] = Math.round((-dY * inv * 0.5 + 0.5) * 255);
      tNormData[idx + 2] = Math.round((inv * 0.5 + 0.5) * 255);
      tNormData[idx + 3] = 255;
    }
  }

  const thunderCol = mkTex(tColData, dSize, dSize, true, 2.2);
  const thunderEmissive = mkTex(tEmData, dSize, dSize, true, 2.2);
  const thunderRough = mkTex(tRoughData, dSize, dSize, false, 2.2);
  const thunderNorm = mkTex(tNormData, dSize, dSize, false, 2.2);

  // Procedural 128x128 Tactical Matte-Black Ballistic Glove PBR Set (micro-hex Kevlar weave + rubberized relief)
  const gPSize = 128;
  const gColData = new Uint8Array(gPSize * gPSize * 4);
  const gRoughData = new Uint8Array(gPSize * gPSize * 4);
  const gNormData = new Uint8Array(gPSize * gPSize * 4);
  const gHeight = new Float32Array(gPSize * gPSize);
  for (let y = 0; y < gPSize; y++) {
    for (let x = 0; x < gPSize; x++) {
      const u = (x / gPSize) * 16.0;
      const v = (y / gPSize) * 16.0;
      const row = Math.floor(v);
      const fu = (u + (row % 2) * 0.5) % 1.0 - 0.5;
      const fv = (v % 1.0) - 0.5;
      const hexDist = Math.sqrt(fu * fu + fv * fv);
      const bump = Math.max(0, 1.0 - hexDist * 2.1);
      const micro = (hash2(x, y) - 0.5) * 0.08;
      gHeight[y * gPSize + x] = bump * 0.75 + micro;

      const idx = (y * gPSize + x) * 4;
      const shade = Math.round(20 + bump * 18 + micro * 24);
      gColData[idx] = shade;
      gColData[idx + 1] = shade + 1;
      gColData[idx + 2] = shade + 4;
      gColData[idx + 3] = 255;

      const rg = Math.round((0.68 - bump * 0.24) * 255);
      gRoughData[idx] = gRoughData[idx + 1] = gRoughData[idx + 2] = rg;
      gRoughData[idx + 3] = 255;
    }
  }
  for (let y = 0; y < gPSize; y++) {
    const ym = (y - 1 + gPSize) % gPSize;
    const yp = (y + 1) % gPSize;
    for (let x = 0; x < gPSize; x++) {
      const xm = (x - 1 + gPSize) % gPSize;
      const xp = (x + 1) % gPSize;
      const dX = (gHeight[y * gPSize + xp] - gHeight[y * gPSize + xm]) * 2.6;
      const dY = (gHeight[yp * gPSize + x] - gHeight[ym * gPSize + x]) * 2.6;
      const inv = 1.0 / Math.sqrt(dX * dX + dY * dY + 1.0);
      const idx = (y * gPSize + x) * 4;
      gNormData[idx] = Math.round((-dX * inv * 0.5 + 0.5) * 255);
      gNormData[idx + 1] = Math.round((-dY * inv * 0.5 + 0.5) * 255);
      gNormData[idx + 2] = Math.round((inv * 0.5 + 0.5) * 255);
      gNormData[idx + 3] = 255;
    }
  }
  const gloveCol = mkTex(gColData, gPSize, gPSize, true, 3.0);
  const gloveRough = mkTex(gRoughData, gPSize, gPSize, false, 3.0);
  const gloveNorm = mkTex(gNormData, gPSize, gPSize, false, 3.0);

  // Procedural 128x128 Olive-Charcoal Ripstop Combat Jacket Sleeve Set
  const sColData = new Uint8Array(gPSize * gPSize * 4);
  const sNormData = new Uint8Array(gPSize * gPSize * 4);
  const sHeight = new Float32Array(gPSize * gPSize);
  for (let y = 0; y < gPSize; y++) {
    const ny = y / gPSize;
    for (let x = 0; x < gPSize; x++) {
      const nx = x / gPSize;
      const camo = Math.sin(nx * 12.5 + Math.cos(ny * 10.0) * 1.4) * Math.cos(ny * 9.0 + nx * 6.0);
      const fold = Math.sin(ny * Math.PI * 10.0 + Math.sin(nx * 6.28) * 0.8) * 0.5 + 0.5;
      const rip = ((x % 8 === 0 || y % 8 === 0) ? 0.14 : 0.0) + (hash2(x, y) - 0.5) * 0.06;
      sHeight[y * gPSize + x] = fold * 0.45 + rip;

      const idx = (y * gPSize + x) * 4;
      const patch = camo > 0.18 ? 1.15 : (camo < -0.22 ? 0.72 : 0.94);
      sColData[idx] = Math.min(255, Math.round((42 + fold * 10) * patch));
      sColData[idx + 1] = Math.min(255, Math.round((49 + fold * 11) * patch));
      sColData[idx + 2] = Math.min(255, Math.round((39 + fold * 9) * patch));
      sColData[idx + 3] = 255;
    }
  }
  for (let y = 0; y < gPSize; y++) {
    const ym = (y - 1 + gPSize) % gPSize;
    const yp = (y + 1) % gPSize;
    for (let x = 0; x < gPSize; x++) {
      const xm = (x - 1 + gPSize) % gPSize;
      const xp = (x + 1) % gPSize;
      const dX = (sHeight[y * gPSize + xp] - sHeight[y * gPSize + xm]) * 2.2;
      const dY = (sHeight[yp * gPSize + x] - sHeight[ym * gPSize + x]) * 2.2;
      const inv = 1.0 / Math.sqrt(dX * dX + dY * dY + 1.0);
      const idx = (y * gPSize + x) * 4;
      sNormData[idx] = Math.round((-dX * inv * 0.5 + 0.5) * 255);
      sNormData[idx + 1] = Math.round((-dY * inv * 0.5 + 0.5) * 255);
      sNormData[idx + 2] = Math.round((inv * 0.5 + 0.5) * 255);
      sNormData[idx + 3] = 255;
    }
  }
  const sleeveCol = mkTex(sColData, gPSize, gPSize, true, 2.0);
  const sleeveNorm = mkTex(sNormData, gPSize, gPSize, false, 2.0);

  cachedTex = {
    brushedMap,
    brushedNormal,
    knurlNormal,
    glowTex,
    smokeTex,
    sparkTex,
    dragonCol,
    dragonEmissive,
    dragonRough,
    dragonNorm,
    aetherCol,
    aetherEmissive,
    aetherRough,
    aetherNorm,
    thunderCol,
    thunderEmissive,
    thunderRough,
    thunderNorm,
    gloveCol,
    gloveRough,
    gloveNorm,
    sleeveCol,
    sleeveNorm
  };
  return cachedTex;
}

// Animated 3D Double-Curved Energy / Dragonfire Veil Mesh (soft feathered edges, zero cardboard polygon look!)
function createEnergyVeilMesh(curvePointsA, curvePointsB, segsU = 26, segsV = 6, opts = {}) {
  const {
    colorCore = 0xfef08a,
    colorEdge = 0xff5a1f,
    speed = 3.8,
    opacity = 0.88,
    camber = 0.008
  } = opts;

  const cA = new THREE.CatmullRomCurve3(curvePointsA);
  const cB = new THREE.CatmullRomCurve3(curvePointsB);
  const positions = [];
  const uvs = [];
  const indices = [];
  const pA = new THREE.Vector3();
  const pB = new THREE.Vector3();
  const pPos = new THREE.Vector3();
  const rowPts = segsV + 1;

  for (let iu = 0; iu <= segsU; iu++) {
    const u = iu / segsU;
    cA.getPointAt(u, pA);
    cB.getPointAt(u, pB);
    for (let iv = 0; iv <= segsV; iv++) {
      const v = iv / segsV;
      pPos.copy(pA).lerp(pB, v);
      pPos.y += Math.sin(v * Math.PI) * camber;
      positions.push(pPos.x, pPos.y, pPos.z);
      uvs.push(u, v);
    }
  }
  for (let iu = 0; iu < segsU; iu++) {
    for (let iv = 0; iv < segsV; iv++) {
      const a = iu * rowPts + iv;
      const b = (iu + 1) * rowPts + iv;
      const c = (iu + 1) * rowPts + iv + 1;
      const d = iu * rowPts + iv + 1;
      indices.push(a, b, d, b, c, d);
    }
  }

  const geo = new THREE.BufferGeometry();
  geo.setAttribute('position', new THREE.Float32BufferAttribute(positions, 3));
  geo.setAttribute('uv', new THREE.Float32BufferAttribute(uvs, 2));
  geo.setIndex(indices);
  geo.computeVertexNormals();

  const mat = new THREE.ShaderMaterial({
    uniforms: {
      uTime: { value: 0 },
      uFire: { value: 0 },
      uColorCore: { value: new THREE.Color(colorCore) },
      uColorEdge: { value: new THREE.Color(colorEdge) },
      uSpeed: { value: speed },
      uOpacity: { value: opacity }
    },
    vertexShader: /* glsl */ `
      uniform float uTime;
      uniform float uFire;
      uniform float uSpeed;
      varying vec2 vUv;

      void main() {
        vUv = uv;
        float wave = sin(uv.x * 11.0 - uTime * (uSpeed + 1.8) + uv.y * 4.0);
        vec3 p = position + normal * wave * uv.y * (0.0045 + uFire * 0.011);
        gl_Position = projectionMatrix * modelViewMatrix * vec4(p, 1.0);
      }
    `,
    fragmentShader: /* glsl */ `
      uniform float uTime;
      uniform float uFire;
      uniform vec3 uColorCore;
      uniform vec3 uColorEdge;
      uniform float uSpeed;
      uniform float uOpacity;
      varying vec2 vUv;

      void main() {
        float u = vUv.x;
        float v = vUv.y;
        float flow = u * 6.5 - uTime * (uSpeed + uFire * 4.0);
        float n1 = sin(flow + sin(v * 9.0 + uTime * 2.4) * 1.5) * 0.5 + 0.5;
        float n2 = cos(flow * 1.85 - v * 12.0 + uTime * 3.1) * 0.5 + 0.5;
        float streaks = 0.42 + 0.58 * (n1 * 0.6 + n2 * 0.4);

        float spineFade = smoothstep(0.0, 0.14, v);
        float outerFade = 1.0 - smoothstep(0.22, 1.0, v + (1.0 - streaks) * 0.36);
        float endFade = smoothstep(0.0, 0.12, u) * (1.0 - smoothstep(0.72, 1.0, u));

        float alpha = clamp(spineFade * outerFade * endFade * streaks * (uOpacity + uFire * 0.45), 0.0, 1.0);
        if (alpha < 0.006) discard;

        vec3 col = mix(uColorCore, uColorEdge, smoothstep(0.06, 0.85, v));
        col *= (1.35 + streaks * 0.8 + uFire * 0.9);
        gl_FragColor = vec4(col, alpha);
      }
    `,
    transparent: true,
    depthWrite: false,
    blending: THREE.AdditiveBlending,
    side: THREE.DoubleSide
  });

  const mesh = new THREE.Mesh(geo, mat);
  return {
    mesh,
    update(elapsed, fireImpulse) {
      mat.uniforms.uTime.value = elapsed;
      mat.uniforms.uFire.value = fireImpulse;
    }
  };
}

// Single-Draw-Call Zero-GC 3D Cross-Ribbon Jagged Lightning Arcs (GPU snapped zig-zag bolts!)
function createLightningArcSystem(gunGroup, arcs) {
  const segs = 16;
  const positions = [];
  const uvs = [];
  const perpAs = [];
  const perpBs = [];
  const stripDirs = [];
  const halfWidths = [];
  const seeds = [];
  const colCores = [];
  const colGlows = [];
  const indices = [];

  const upY = new THREE.Vector3(0, 1, 0);
  const upX = new THREE.Vector3(1, 0, 0);
  const dir = new THREE.Vector3();
  const sideA = new THREE.Vector3();
  const sideB = new THREE.Vector3();
  const pt = new THREE.Vector3();
  const midSag = new THREE.Vector3();
  const cCore = new THREE.Color();
  const cGlow = new THREE.Color();

  let vertBase = 0;

  for (let aIdx = 0; aIdx < arcs.length; aIdx++) {
    const arc = arcs[aIdx];
    const width = arc.width ?? 0.0095;
    const amp = arc.amp ?? 0.024;
    const seedVal = arc.seed ?? (aIdx * 1.37 + 0.42);
    const flickerSpd = arc.flickerSpeed ?? (7.5 + (aIdx % 4) * 2.3);
    cCore.setHex(arc.colorCore ?? 0xffffff);
    cGlow.setHex(arc.colorGlow ?? 0x00e5ff);

    dir.copy(arc.end).sub(arc.start);
    if (dir.lengthSq() < 1e-6) continue;
    dir.normalize();
    const refUp = Math.abs(dir.y) < 0.88 ? upY : upX;
    sideA.crossVectors(dir, refUp).normalize();
    sideB.crossVectors(dir, sideA).normalize();

    midSag.set(arc.archX ?? 0, arc.archY ?? 0, arc.archZ ?? 0);

    // Two orthogonal ribbons per bolt so it has true 3D thickness from every camera angle
    for (let plane = 0; plane < 2; plane++) {
      const stripVec = plane === 0 ? sideA : sideB;
      for (let i = 0; i <= segs; i++) {
        const u = i / segs;
        pt.copy(arc.start).lerp(arc.end, u).addScaledVector(midSag, Math.sin(u * Math.PI));
        for (let side = 0; side < 2; side++) {
          const sign = side === 0 ? -1 : 1;
          positions.push(pt.x, pt.y, pt.z);
          uvs.push(u, side);
          perpAs.push(sideA.x, sideA.y, sideA.z);
          perpBs.push(sideB.x, sideB.y, sideB.z);
          stripDirs.push(stripVec.x, stripVec.y, stripVec.z);
          halfWidths.push(sign * width);
          seeds.push(aIdx, seedVal, amp, flickerSpd);
          colCores.push(cCore.r, cCore.g, cCore.b);
          colGlows.push(cGlow.r, cGlow.g, cGlow.b);
        }
      }
      for (let i = 0; i < segs; i++) {
        const r0 = vertBase + i * 2;
        const r1 = vertBase + (i + 1) * 2;
        indices.push(r0, r1, r0 + 1, r1, r1 + 1, r0 + 1);
      }
      vertBase += (segs + 1) * 2;
    }
  }

  const geo = new THREE.BufferGeometry();
  geo.setAttribute('position', new THREE.Float32BufferAttribute(positions, 3));
  geo.setAttribute('uv', new THREE.Float32BufferAttribute(uvs, 2));
  geo.setAttribute('aPerpA', new THREE.Float32BufferAttribute(perpAs, 3));
  geo.setAttribute('aPerpB', new THREE.Float32BufferAttribute(perpBs, 3));
  geo.setAttribute('aStripDir', new THREE.Float32BufferAttribute(stripDirs, 3));
  geo.setAttribute('aHalfWidth', new THREE.Float32BufferAttribute(halfWidths, 1));
  geo.setAttribute('aSeed', new THREE.Float32BufferAttribute(seeds, 4));
  geo.setAttribute('aColCore', new THREE.Float32BufferAttribute(colCores, 3));
  geo.setAttribute('aColGlow', new THREE.Float32BufferAttribute(colGlows, 3));
  geo.setIndex(indices);

  const mat = new THREE.ShaderMaterial({
    uniforms: {
      uTime: { value: 0 },
      uFire: { value: 0 }
    },
    vertexShader: /* glsl */ `
      attribute vec3 aPerpA;
      attribute vec3 aPerpB;
      attribute vec3 aStripDir;
      attribute float aHalfWidth;
      attribute vec4 aSeed;
      attribute vec3 aColCore;
      attribute vec3 aColGlow;

      uniform float uTime;
      uniform float uFire;

      varying vec2 vUv;
      varying vec4 vSeed;
      varying vec3 vColCore;
      varying vec3 vColGlow;

      void main() {
        vUv = uv;
        vSeed = aSeed;
        vColCore = aColCore;
        vColGlow = aColGlow;

        float tSnap = floor(uTime * 16.0 + aSeed.y * 13.0);
        float pin = sin(uv.x * 3.14159265);
        float h1 = fract(sin(dot(vec2(uv.x * 23.1, tSnap), vec2(12.9898, 78.233))) * 43758.5453) * 2.0 - 1.0;
        float h2 = fract(sin(dot(vec2(uv.x * 41.7, tSnap + 5.3), vec2(39.346, 11.135))) * 43758.5453) * 2.0 - 1.0;

        float amp = aSeed.z * pin * (1.0 + uFire * 0.85);
        vec3 spinePos = position + aPerpA * (h1 * amp) + aPerpB * (h2 * amp);
        vec3 finalPos = spinePos + aStripDir * (aHalfWidth * (1.0 + uFire * 0.40));
        gl_Position = projectionMatrix * modelViewMatrix * vec4(finalPos, 1.0);
      }
    `,
    fragmentShader: /* glsl */ `
      uniform float uTime;
      uniform float uFire;

      varying vec2 vUv;
      varying vec4 vSeed;
      varying vec3 vColCore;
      varying vec3 vColGlow;

      void main() {
        float dist = abs(vUv.y - 0.5) * 2.0;
        float core = exp(-dist * dist * 16.0);
        float halo = exp(-dist * 3.6) * 0.75;
        float wave = sin(uTime * vSeed.w + vSeed.y * 19.0) * 0.5 + 0.5;
        float pulse = smoothstep(0.10, 0.52, wave);
        float burst = max(pulse, min(1.0, uFire * 1.45));
        float endFade = smoothstep(0.0, 0.05, vUv.x) * (1.0 - smoothstep(0.95, 1.0, vUv.x));

        float alpha = clamp((core + halo) * burst * endFade, 0.0, 1.0);
        if (alpha < 0.008) discard;

        vec3 col = mix(vColGlow, vColCore, core) * (1.75 + uFire * 1.25);
        gl_FragColor = vec4(col, alpha);
      }
    `,
    transparent: true,
    depthWrite: false,
    blending: THREE.AdditiveBlending,
    side: THREE.DoubleSide
  });

  const mesh = new THREE.Mesh(geo, mat);
  mesh.frustumCulled = false;
  gunGroup.add(mesh);

  return (elapsed, fireImpulse) => {
    mat.uniforms.uTime.value = elapsed;
    mat.uniforms.uFire.value = fireImpulse;
  };
}

// ============================================================================
// ZERO-GC GPU GLOWING SMOKE & PARTICLE VFX SYSTEM (Single Draw-Call Per Layer)
// ============================================================================

function addWeaponSmokeVFX(gunGroup, smokeTex, opts) {
  const {
    count = 24,
    emitters = [],
    colorA = 0x22d3ee,
    colorB = 0xf472b6,
    baseSize = 0.085,
    sizeVar = 0.04,
    speed = 0.36,
    turbulence = 0.016,
    opacity = 0.24,
    fireOpacityBoost = 0.24,
    fireSpeedBoost = 1.65,
    fireSpreadBoost = 1.8
  } = opts;

  const positions = new Float32Array(count * 3);
  const dirs = new Float32Array(count * 3);
  const seeds = new Float32Array(count * 4);
  const sizes = new Float32Array(count);
  const colors = new Float32Array(count * 3);

  const cA = new THREE.Color(colorA);
  const cB = new THREE.Color(colorB);
  const tmpC = new THREE.Color();

  for (let i = 0; i < count; i++) {
    const em = emitters[i % emitters.length];
    const h1 = hash2(i + 11, 31);
    const h2 = hash2(i + 47, 73);
    const h3 = hash2(i + 89, 13);
    const h4 = hash2(i + 127, 59);

    const sp = em.spread || [0.01, 0.01, 0.01];
    positions[i * 3] = em.pos[0] + (h1 - 0.5) * sp[0];
    positions[i * 3 + 1] = em.pos[1] + (h2 - 0.5) * sp[1];
    positions[i * 3 + 2] = em.pos[2] + (h3 - 0.5) * sp[2];

    const d = em.dir || [0, 0.06, -0.04];
    dirs[i * 3] = d[0] + (h2 - 0.5) * 0.024;
    dirs[i * 3 + 1] = d[1] + (h3 - 0.5) * 0.022;
    dirs[i * 3 + 2] = d[2] + (h1 - 0.5) * 0.024;

    seeds[i * 4] = i / count + h4 * 0.07; // phase offset [0..1]
    seeds[i * 4 + 1] = (h1 - 0.5) * 3.2; // spin rad/s
    seeds[i * 4 + 2] = speed * (0.78 + h2 * 0.48); // cycle speed
    seeds[i * 4 + 3] = h3 * Math.PI * 2; // curl phase

    sizes[i] = baseSize + (h4 - 0.5) * sizeVar;

    if (em.color !== undefined) tmpC.setHex(em.color);
    else tmpC.copy(cA).lerp(cB, h1);
    colors[i * 3] = tmpC.r;
    colors[i * 3 + 1] = tmpC.g;
    colors[i * 3 + 2] = tmpC.b;
  }

  const geo = new THREE.BufferGeometry();
  geo.setAttribute('position', new THREE.BufferAttribute(positions, 3));
  geo.setAttribute('aDir', new THREE.BufferAttribute(dirs, 3));
  geo.setAttribute('aSeed', new THREE.BufferAttribute(seeds, 4));
  geo.setAttribute('aSize', new THREE.BufferAttribute(sizes, 1));
  geo.setAttribute('aColor', new THREE.BufferAttribute(colors, 3));

  const mat = new THREE.ShaderMaterial({
    uniforms: {
      uTime: { value: 0 },
      uFire: { value: 0 },
      uViewportHalfH: { value: 450 },
      uTex: { value: smokeTex },
      uTurbulence: { value: turbulence },
      uBaseOpacity: { value: opacity },
      uFireOpacityBoost: { value: fireOpacityBoost },
      uFireSpeedBoost: { value: fireSpeedBoost },
      uFireSpreadBoost: { value: fireSpreadBoost }
    },
    vertexShader: /* glsl */ `
      attribute vec3 aDir;
      attribute vec4 aSeed;
      attribute float aSize;
      attribute vec3 aColor;

      uniform float uTime;
      uniform float uFire;
      uniform float uViewportHalfH;
      uniform float uTurbulence;
      uniform float uBaseOpacity;
      uniform float uFireOpacityBoost;
      uniform float uFireSpeedBoost;
      uniform float uFireSpreadBoost;

      varying float vAlpha;
      varying float vRot;
      varying float vLife;
      varying vec3 vColor;

      void main() {
        float rate = aSeed.z * (1.0 + uFire * uFireSpeedBoost);
        float life = fract(aSeed.x + uTime * rate);
        vLife = life;

        float travel = life * (1.0 + uFire * uFireSpreadBoost);
        vec3 offset = aDir * travel;

        float swirlAng = uTime * 2.1 + aSeed.w + life * 4.2;
        offset.x += sin(swirlAng) * uTurbulence * (0.4 + life);
        offset.y += cos(swirlAng * 0.85) * uTurbulence * (0.3 + life * 0.8);
        offset.z += sin(swirlAng * 1.15 + 1.2) * uTurbulence * 0.5 * life;

        vec4 mvPosition = modelViewMatrix * vec4(position + offset, 1.0);
        gl_Position = projectionMatrix * mvPosition;

        float modelScale = length(modelViewMatrix[0].xyz);
        float growth = (0.45 + life * 1.15) * (1.0 + uFire * 0.42);
        gl_PointSize = clamp(
          aSize * growth * modelScale * projectionMatrix[1][1] * uViewportHalfH / max(0.18, -mvPosition.z),
          2.0,
          128.0
        );

        float fadeIn = smoothstep(0.0, 0.18, life);
        float fadeOut = 1.0 - smoothstep(0.40, 1.0, life);
        vAlpha = fadeIn * fadeOut * (uBaseOpacity + uFire * uFireOpacityBoost);
        vRot = aSeed.w + life * aSeed.y;
        vColor = aColor;
      }
    `,
    fragmentShader: /* glsl */ `
      uniform sampler2D uTex;
      varying float vAlpha;
      varying float vRot;
      varying float vLife;
      varying vec3 vColor;

      void main() {
        vec2 uv = gl_PointCoord - 0.5;
        float c = cos(vRot);
        float s = sin(vRot);
        vec2 ruv = vec2(c * uv.x - s * uv.y, s * uv.x + c * uv.y) + 0.5;
        vec4 tex = texture2D(uTex, ruv);
        float alpha = tex.a * vAlpha;
        if (alpha < 0.004) discard;
        vec3 tint = mix(vColor * 1.45 + vec3(0.16), vColor * 0.92, smoothstep(0.0, 0.72, vLife));
        gl_FragColor = vec4(tint * tex.rgb, alpha);
      }
    `,
    transparent: true,
    depthWrite: false,
    blending: THREE.AdditiveBlending
  });

  const points = new THREE.Points(geo, mat);
  points.frustumCulled = false;
  gunGroup.add(points);

  return (elapsed, fireImpulse, viewportHalfH) => {
    mat.uniforms.uTime.value = elapsed;
    mat.uniforms.uFire.value = fireImpulse;
    if (viewportHalfH) mat.uniforms.uViewportHalfH.value = viewportHalfH;
  };
}

// Multi-mode GPU particle emitter:
// mode 0 = hot rising/spraying embers, mode 1 = 3D orbital vortex,
// mode 2 = linear accelerator forward stream, mode 3 = organic floating spore drift
function addWeaponParticleVFX(gunGroup, sparkTex, opts) {
  const {
    count = 30,
    emitters = [],
    colorA = 0x22d3ee,
    colorB = 0xfde047,
    baseSize = 0.022,
    sizeVar = 0.012,
    speed = 0.65,
    opacity = 0.85,
    fireOpacityBoost = 0.35
  } = opts;

  const positions = new Float32Array(count * 3);
  const dirs = new Float32Array(count * 3); // dir or orbit axis/radius
  const seeds = new Float32Array(count * 4); // [phase, spin/orbitSpeed, cycleSpeed, mode]
  const sizes = new Float32Array(count);
  const colors = new Float32Array(count * 3);

  const cA = new THREE.Color(colorA);
  const cB = new THREE.Color(colorB);
  const tmpC = new THREE.Color();

  for (let i = 0; i < count; i++) {
    const em = emitters[i % emitters.length];
    const h1 = hash2(i + 19, 43);
    const h2 = hash2(i + 53, 97);
    const h3 = hash2(i + 101, 29);
    const h4 = hash2(i + 149, 67);

    const sp = em.spread || [0.012, 0.012, 0.012];
    positions[i * 3] = em.pos[0] + (h1 - 0.5) * sp[0];
    positions[i * 3 + 1] = em.pos[1] + (h2 - 0.5) * sp[1];
    positions[i * 3 + 2] = em.pos[2] + (h3 - 0.5) * sp[2];

    const mode = em.mode ?? 0;
    if (mode === 1) {
      // Orbital vortex: store [radius, tiltAngle, zScale] in aDir
      const rad = (em.radius || 0.045) * (0.65 + h1 * 0.72);
      const tilt = (h2 - 0.5) * 1.4;
      dirs[i * 3] = rad;
      dirs[i * 3 + 1] = tilt;
      dirs[i * 3 + 2] = em.zSpread || 0.02;
    } else {
      const d = em.dir || [0, 0.06, -0.06];
      dirs[i * 3] = d[0] + (h2 - 0.5) * 0.032;
      dirs[i * 3 + 1] = d[1] + (h3 - 0.5) * 0.028;
      dirs[i * 3 + 2] = d[2] + (h1 - 0.5) * 0.032;
    }

    seeds[i * 4] = i / count + h4 * 0.09;
    seeds[i * 4 + 1] = (h1 > 0.5 ? 1 : -1) * (1.8 + h2 * 2.6); // orbit / swirl rate
    seeds[i * 4 + 2] = (em.speed || speed) * (0.72 + h3 * 0.58);
    seeds[i * 4 + 3] = mode + h4 * 0.01; // integer part encodes mode

    sizes[i] = (em.size || baseSize) + (h4 - 0.5) * sizeVar;

    if (em.color !== undefined) tmpC.setHex(em.color);
    else tmpC.copy(cA).lerp(cB, h1);
    colors[i * 3] = tmpC.r;
    colors[i * 3 + 1] = tmpC.g;
    colors[i * 3 + 2] = tmpC.b;
  }

  const geo = new THREE.BufferGeometry();
  geo.setAttribute('position', new THREE.BufferAttribute(positions, 3));
  geo.setAttribute('aDir', new THREE.BufferAttribute(dirs, 3));
  geo.setAttribute('aSeed', new THREE.BufferAttribute(seeds, 4));
  geo.setAttribute('aSize', new THREE.BufferAttribute(sizes, 1));
  geo.setAttribute('aColor', new THREE.BufferAttribute(colors, 3));

  const mat = new THREE.ShaderMaterial({
    uniforms: {
      uTime: { value: 0 },
      uFire: { value: 0 },
      uViewportHalfH: { value: 450 },
      uTex: { value: sparkTex },
      uBaseOpacity: { value: opacity },
      uFireOpacityBoost: { value: fireOpacityBoost }
    },
    vertexShader: /* glsl */ `
      attribute vec3 aDir;
      attribute vec4 aSeed;
      attribute float aSize;
      attribute vec3 aColor;

      uniform float uTime;
      uniform float uFire;
      uniform float uViewportHalfH;
      uniform float uBaseOpacity;
      uniform float uFireOpacityBoost;

      varying float vAlpha;
      varying vec3 vColor;

      void main() {
        float mode = floor(aSeed.w + 0.001);
        float phase = aSeed.x;
        float speed = aSeed.z;
        vec3 offset = vec3(0.0);
        float alphaMul = 1.0;
        float sizeMul = 1.0;

        if (mode < 0.5) {
          // Mode 0: Hot sparks / cordite embers rising & bursting forward on fire
          float life = fract(phase + uTime * speed * (1.0 + uFire * 2.0));
          offset = aDir * life * (1.0 + uFire * 2.2);
          float jitter = uTime * 7.0 + phase * 31.0;
          offset.x += sin(jitter) * 0.012 * life;
          offset.y += cos(jitter * 1.3) * 0.010 * life;
          alphaMul = smoothstep(0.0, 0.14, life) * (1.0 - smoothstep(0.38, 1.0, life));
          sizeMul = (1.15 - life * 0.65) * (1.0 + uFire * 0.45);
        } else if (mode < 1.5) {
          // Mode 1: 3D Orbital vortex circling energy core
          float ang = phase * 6.283185 + uTime * aSeed.y * (1.0 + uFire * 2.6);
          float r = aDir.x * (1.0 + sin(uTime * 2.2 + phase * 18.0) * 0.14 + uFire * 0.42);
          float tilt = aDir.y;
          float ox = cos(ang) * r;
          float oy = sin(ang) * r;
          offset = vec3(
            ox,
            oy * cos(tilt) - sin(ang * 2.0) * 0.006,
            oy * sin(tilt) + cos(ang + phase * 6.0) * aDir.z
          );
          float twinkle = 0.62 + 0.38 * sin(uTime * 9.0 + phase * 40.0);
          alphaMul = twinkle;
          sizeMul = (0.78 + twinkle * 0.42) * (1.0 + uFire * 0.55);
        } else if (mode < 2.5) {
          // Mode 2: High-speed linear forward plasma / rail motes
          float life = fract(phase + uTime * speed * (1.0 + uFire * 2.5));
          offset = aDir * life;
          float spiral = life * 8.0 + phase * 25.0;
          offset.x += cos(spiral) * 0.0065 * (1.0 - life * 0.4);
          offset.y += sin(spiral) * 0.0065 * (1.0 - life * 0.4);
          alphaMul = smoothstep(0.0, 0.12, life) * (1.0 - smoothstep(0.62, 1.0, life));
          sizeMul = (0.8 + sin(life * 3.14159) * 0.5) * (1.0 + uFire * 0.75);
        } else {
          // Mode 3: Buoyant organic bio-spores drifting & flaring outward on shot
          float life = fract(phase + uTime * speed * (1.0 + uFire * 1.9));
          float bob = uTime * 2.6 + phase * 20.0;
          offset = aDir * life * (0.6 + uFire * 2.3);
          offset.x += sin(bob) * 0.015;
          offset.y += cos(bob * 1.25) * 0.013;
          offset.z += sin(bob * 0.8 + 1.5) * 0.014;
          alphaMul = smoothstep(0.0, 0.20, life) * (1.0 - smoothstep(0.45, 1.0, life));
          sizeMul = (0.75 + 0.45 * sin(bob * 2.0)) * (1.0 + uFire * 0.4);
        }

        vec4 mvPosition = modelViewMatrix * vec4(position + offset, 1.0);
        gl_Position = projectionMatrix * mvPosition;

        float modelScale = length(modelViewMatrix[0].xyz);
        gl_PointSize = clamp(
          aSize * sizeMul * modelScale * projectionMatrix[1][1] * uViewportHalfH / max(0.18, -mvPosition.z),
          1.5,
          64.0
        );

        vAlpha = alphaMul * (uBaseOpacity + uFire * uFireOpacityBoost);
        vColor = aColor * (1.0 + uFire * 0.45);
      }
    `,
    fragmentShader: /* glsl */ `
      uniform sampler2D uTex;
      varying float vAlpha;
      varying vec3 vColor;

      void main() {
        vec4 tex = texture2D(uTex, gl_PointCoord);
        float alpha = tex.a * vAlpha;
        if (alpha < 0.005) discard;
        gl_FragColor = vec4(vColor * tex.rgb, alpha);
      }
    `,
    transparent: true,
    depthWrite: false,
    blending: THREE.AdditiveBlending
  });

  const points = new THREE.Points(geo, mat);
  points.frustumCulled = false;
  gunGroup.add(points);

  return (elapsed, fireImpulse, viewportHalfH) => {
    mat.uniforms.uTime.value = elapsed;
    mat.uniforms.uFire.value = fireImpulse;
    if (viewportHalfH) mat.uniforms.uViewportHalfH.value = viewportHalfH;
  };
}

// ============================================================================
// SCULPTED PROCEDURAL GEOMETRY HELPERS (Zero Blocky Minecraft Boxes)
// ============================================================================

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

function mergeBucket(bucket, material) {
  if (bucket.length === 0) return null;
  const merged = BufferGeometryUtils.mergeGeometries(bucket, false);
  bucket.forEach((g) => g.dispose());
  const mesh = new THREE.Mesh(merged, material);
  mesh.castShadow = false;
  mesh.receiveShadow = false;
  return mesh;
}

// Smooth Rounded/Chamfered Block (eliminates sharp 90-deg Minecraft corners)
function chamferedBox(w, h, d, r = 0.004, bevelSegs = 3) {
  const rad = Math.min(r, w * 0.42, h * 0.42, d * 0.42);
  const iw = Math.max(0.001, w - rad * 2);
  const ih = Math.max(0.001, h - rad * 2);
  const id = Math.max(0.001, d - rad * 2);

  const shape = new THREE.Shape();
  const hw = iw / 2;
  const hh = ih / 2;
  shape.moveTo(-hw, -hh);
  shape.lineTo(hw, -hh);
  shape.lineTo(hw, hh);
  shape.lineTo(-hw, hh);
  shape.closePath();

  const geo = new THREE.ExtrudeGeometry(shape, {
    depth: id,
    bevelEnabled: true,
    bevelThickness: rad,
    bevelSize: rad,
    bevelSegments: bevelSegs,
    curveSegments: 6
  });
  geo.translate(0, 0, -id / 2);
  // Normalize UVs smoothly to local meter coordinates so grain never stretches
  const uv = geo.attributes.uv;
  for (let i = 0; i < uv.count; i++) {
    uv.setXY(i, uv.getX(i) * 4.0, uv.getY(i) * 4.0);
  }
  geo.computeVertexNormals();
  return geo;
}

// Extruded curved 2D side silhouette with generous bevels + normalized UVs
function extrudeSideProfile(shape, thickness, bevel = 0.005, bevelSegs = 4, curveSegs = 16) {
  const inner = Math.max(0.002, thickness - bevel * 2);
  const geo = new THREE.ExtrudeGeometry(shape, {
    depth: inner,
    bevelEnabled: bevel > 0,
    bevelThickness: bevel,
    bevelSize: bevel,
    bevelSegments: bevelSegs,
    curveSegments: curveSegs
  });
  geo.translate(0, 0, -inner / 2);
  geo.rotateY(Math.PI / 2);
  const uv = geo.attributes.uv;
  for (let i = 0; i < uv.count; i++) {
    uv.setXY(i, uv.getX(i) * 3.5, uv.getY(i) * 3.5);
  }
  geo.computeVertexNormals();
  return geo;
}

// Lathe-turned cylindrical component aligned along Z-axis (points: [[z, r], ...])
function lathePart(pointsZR, radialSegs = 28) {
  // Three.js LatheGeometry has outward normals & front-facing winding when Y (here Z) strictly increases
  const ordered = pointsZR[0][0] > pointsZR[pointsZR.length - 1][0]
    ? pointsZR.slice().reverse()
    : pointsZR;
  const pts = ordered.map(([z, r]) => new THREE.Vector2(Math.max(0, r), z));
  const geo = new THREE.LatheGeometry(pts, radialSegs);
  geo.rotateX(Math.PI / 2); // +Y lathe axis -> +Z (keeps exact Z coordinates & outward winding!)
  geo.computeVertexNormals();
  return geo;
}

// Sculpted Lofted Hull along Z using superellipse cross-sections:
// slices = [{ z, y, rx, ry, pow = 2.4, topPow, botPow }, ...]
// Produces smooth, contoured 3D bodies with zero flat slabs or boxy corners!
function loftedHull(slicesInput, radialSegs = 28) {
  // Outward side winding requires strictly increasing z
  const slices = slicesInput[slicesInput.length - 1].z < slicesInput[0].z
    ? slicesInput.slice().reverse()
    : slicesInput;
  const positions = [];
  const uvs = [];
  const indices = [];

  const ringPts = radialSegs + 1;
  const sgnPow = (v, p) => Math.sign(v) * Math.pow(Math.abs(v), p);

  for (let s = 0; s < slices.length; s++) {
    const sl = slices[s];
    const vCoord = s / Math.max(1, slices.length - 1);
    const pTop = sl.topPow ?? sl.pow ?? 2.2;
    const pBot = sl.botPow ?? sl.pow ?? 2.2;
    const pSide = sl.sidePow ?? sl.pow ?? 2.2;
    const expX = 2 / pSide;

    for (let j = 0; j < ringPts; j++) {
      const a = (j / radialSegs) * Math.PI * 2;
      const ca = Math.cos(a);
      const sa = Math.sin(a);
      const expY = 2 / (sa >= 0 ? pTop : pBot);

      const x = sgnPow(ca, expX) * sl.rx;
      const y = sl.y + sgnPow(sa, expY) * sl.ry;
      positions.push(x, y, sl.z);
      uvs.push((j / radialSegs) * 2.0, vCoord * 2.5);
    }
  }

  for (let s = 0; s < slices.length - 1; s++) {
    const r0 = s * ringPts;
    const r1 = (s + 1) * ringPts;
    for (let j = 0; j < radialSegs; j++) {
      const a = r0 + j;
      const b = r0 + j + 1;
      const c = r1 + j;
      const d = r1 + j + 1;
      indices.push(a, b, c, b, d, c);
    }
  }

  // Front & rear end-caps
  const firstCenterIdx = positions.length / 3;
  positions.push(0, slices[0].y, slices[0].z);
  uvs.push(0.5, 0);
  for (let j = 0; j < radialSegs; j++) {
    indices.push(firstCenterIdx, j + 1, j);
  }

  const last = slices[slices.length - 1];
  const lastRingStart = (slices.length - 1) * ringPts;
  const lastCenterIdx = positions.length / 3;
  positions.push(0, last.y, last.z);
  uvs.push(0.5, 1);
  for (let j = 0; j < radialSegs; j++) {
    indices.push(lastCenterIdx, lastRingStart + j, lastRingStart + j + 1);
  }

  const geo = new THREE.BufferGeometry();
  geo.setAttribute('position', new THREE.Float32BufferAttribute(positions, 3));
  geo.setAttribute('uv', new THREE.Float32BufferAttribute(uvs, 2));
  geo.setIndex(indices);
  geo.computeVertexNormals();
  return geo;
}

// Smooth tapered TubeGeometry along a 3D spline curve (for organic horns, grips, guards, arches)
function taperedCurveTube(points3, tubularSegs = 28, radialSegs = 14, radiusFn = () => 0.012) {
  const curve = new THREE.CatmullRomCurve3(points3);
  const frames = curve.computeFrenetFrames(tubularSegs, false);
  const positions = [];
  const uvs = [];
  const indices = [];
  const P = new THREE.Vector3();
  const N = new THREE.Vector3();
  const B = new THREE.Vector3();
  const vertex = new THREE.Vector3();

  const ringPts = radialSegs + 1;
  for (let i = 0; i <= tubularSegs; i++) {
    const t = i / tubularSegs;
    curve.getPointAt(t, P);
    N.copy(frames.normals[i]);
    B.copy(frames.binormals[i]);
    const r = typeof radiusFn === 'function' ? radiusFn(t) : radiusFn;
    const rx = Array.isArray(r) ? r[0] : r;
    const ry = Array.isArray(r) ? r[1] : r;

    for (let j = 0; j <= radialSegs; j++) {
      const v = (j / radialSegs) * Math.PI * 2;
      const sin = Math.sin(v);
      const cos = -Math.cos(v);
      vertex.copy(P)
        .addScaledVector(N, cos * rx)
        .addScaledVector(B, sin * ry);
      positions.push(vertex.x, vertex.y, vertex.z);
      uvs.push(j / radialSegs, t * 2.0);
    }
  }

  for (let i = 0; i < tubularSegs; i++) {
    const r0 = i * ringPts;
    const r1 = (i + 1) * ringPts;
    for (let j = 0; j < radialSegs; j++) {
      const a = r0 + j;
      const b = r1 + j;
      const c = r1 + j + 1;
      const d = r0 + j + 1;
      indices.push(a, b, d, b, c, d);
    }
  }

  // Cap both ends cleanly
  const startCenter = positions.length / 3;
  curve.getPointAt(0, P);
  positions.push(P.x, P.y, P.z);
  uvs.push(0.5, 0);
  for (let j = 0; j < radialSegs; j++) indices.push(startCenter, j, j + 1);

  const endCenter = positions.length / 3;
  curve.getPointAt(1, P);
  positions.push(P.x, P.y, P.z);
  uvs.push(0.5, 1);
  const lastStart = tubularSegs * ringPts;
  for (let j = 0; j < radialSegs; j++) indices.push(endCenter, lastStart + j + 1, lastStart + j);

  const geo = new THREE.BufferGeometry();
  geo.setAttribute('position', new THREE.Float32BufferAttribute(positions, 3));
  geo.setAttribute('uv', new THREE.Float32BufferAttribute(uvs, 2));
  geo.setIndex(indices);
  geo.computeVertexNormals();
  return geo;
}

// Ergonomic contoured pistol grip + curved trigger guard + curved trigger
function addErgonomicGrip(polyBucket, darkBucket, steelBucket, x = 0, topY = -0.02, topZ = 0.068, rakeZ = 0.046) {
  const gripGeo = loftedHull([
    { z: topZ, y: topY, rx: 0.015, ry: 0.018, pow: 2.2 },
    { z: topZ + rakeZ * 0.28, y: topY - 0.025, rx: 0.0165, ry: 0.021, pow: 2.1 },
    { z: topZ + rakeZ * 0.62, y: topY - 0.056, rx: 0.017, ry: 0.022, pow: 2.1 },
    { z: topZ + rakeZ * 0.92, y: topY - 0.088, rx: 0.018, ry: 0.024, pow: 2.3 },
    { z: topZ + rakeZ * 1.0, y: topY - 0.095, rx: 0.019, ry: 0.025, pow: 2.6 }
  ], 20);
  pushPart(polyBucket, gripGeo, x, 0, 0);
  gripGeo.dispose();

  // Curved trigger guard loop
  const guardGeo = taperedCurveTube([
    new THREE.Vector3(x, topY - 0.002, topZ - 0.056),
    new THREE.Vector3(x, topY - 0.030, topZ - 0.050),
    new THREE.Vector3(x, topY - 0.036, topZ - 0.026),
    new THREE.Vector3(x, topY - 0.024, topZ - 0.004)
  ], 18, 8, () => [0.0055, 0.0032]);
  pushPart(darkBucket, guardGeo);
  guardGeo.dispose();

  // Curved trigger blade
  const trigGeo = taperedCurveTube([
    new THREE.Vector3(x, topY - 0.003, topZ - 0.026),
    new THREE.Vector3(x, topY - 0.016, topZ - 0.029),
    new THREE.Vector3(x, topY - 0.025, topZ - 0.022)
  ], 10, 8, () => [0.0022, 0.0032]);
  pushPart(steelBucket, trigGeo);
  trigGeo.dispose();
}

// Sculpted High-Detail Tactical Gloved FPS Hands & Combat Sleeves (Zero Low-Poly Boxes!)
function createFirstPersonHands(gunGroup, tex, cfg = {}) {
  const {
    supportPos = [-0.028, -0.016, -0.29],
    supportRot = [0, 0, 0],
    gripPos = [0, -0.052, 0.095],
    magGrabPos = [-0.016, -0.115, -0.092],
    boltPos = [-0.036, 0.022, -0.03],
    reloadMode = 'mag',
    magAxis = [0, -1, 0.16]
  } = cfg;

  const gloveMat = new THREE.MeshStandardMaterial({
    color: 0xffffff,
    map: tex.gloveCol,
    normalMap: tex.gloveNorm,
    normalScale: new THREE.Vector2(0.95, 0.95),
    roughnessMap: tex.gloveRough,
    roughness: 0.92,
    metalness: 0.14
  });

  const knuckleArmorMat = new THREE.MeshStandardMaterial({
    color: 0x161a22,
    normalMap: tex.knurlNormal,
    normalScale: new THREE.Vector2(0.6, 0.6),
    roughness: 0.34,
    metalness: 0.42
  });

  const strapMat = new THREE.MeshStandardMaterial({
    color: 0x0b0d12,
    roughness: 0.72,
    metalness: 0.12
  });

  const sleeveMat = new THREE.MeshStandardMaterial({
    color: 0xffffff,
    map: tex.sleeveCol,
    normalMap: tex.sleeveNorm,
    normalScale: new THREE.Vector2(0.85, 0.85),
    roughness: 0.88,
    metalness: 0.04
  });

  // --- LEFT SUPPORT HAND (Armored Tactical Black Glove cupping Forend) ---
  const leftHandPivot = new THREE.Group();
  leftHandPivot.position.set(supportPos[0], supportPos[1], supportPos[2]);
  leftHandPivot.rotation.set(supportRot[0], supportRot[1], supportRot[2]);

  const lGloveParts = [];
  const lArmorParts = [];
  const lStrapParts = [];

  // Contoured anatomical palm & back-of-hand wrapping left side of handguard
  const lPalmGeo = loftedHull([
    { z: 0.072, y: -0.005, rx: 0.016, ry: 0.022, pow: 2.0 },
    { z: 0.036, y: -0.003, rx: 0.017, ry: 0.026, pow: 2.1 },
    { z: 0.002, y: -0.002, rx: 0.016, ry: 0.027, pow: 2.2 },
    { z: -0.024, y: -0.004, rx: 0.013, ry: 0.023, pow: 2.2 }
  ], 22);
  pushPart(lGloveParts, lPalmGeo, -0.010, 0, 0, 0, 0, -0.22);
  lPalmGeo.dispose();

  // Molded carbon-fiber dorsal knuckle armor shell across outer left hand
  const lKnucklePlate = loftedHull([
    { z: 0.012, y: 0.006, rx: 0.007, ry: 0.022, pow: 2.4 },
    { z: -0.010, y: 0.004, rx: 0.0085, ry: 0.025, pow: 2.4 },
    { z: -0.026, y: -0.001, rx: 0.007, ry: 0.021, pow: 2.2 }
  ], 18);
  pushPart(lArmorParts, lKnucklePlate, -0.022, 0.003, 0, 0, 0, -0.24);
  lKnucklePlate.dispose();

  // Heavy padded wrist cuff + tactical Velcro wrist strap
  const lCuffGeo = loftedHull([
    { z: 0.062, y: -0.006, rx: 0.019, ry: 0.024, pow: 2.1 },
    { z: 0.090, y: -0.008, rx: 0.022, ry: 0.027, pow: 2.1 },
    { z: 0.114, y: -0.010, rx: 0.024, ry: 0.029, pow: 2.0 }
  ], 22);
  pushPart(lGloveParts, lCuffGeo, -0.012, 0, 0, 0, 0, -0.18);
  lCuffGeo.dispose();

  const lStrapGeo = new THREE.TorusGeometry(0.023, 0.0045, 10, 22);
  pushPart(lStrapParts, lStrapGeo, -0.012, -0.008, 0.085, 0, 0, 0, 0.85, 1.15, 1.0);
  lStrapGeo.dispose();

  const lBuckle = chamferedBox(0.008, 0.018, 0.016, 0.002, 2);
  pushPart(lArmorParts, lBuckle, -0.032, -0.004, 0.085);
  lBuckle.dispose();

  // Articulated 3D Thumb riding along upper-left rail edge (iconic FPS hand silhouette!)
  const lThumbGeo = taperedCurveTube([
    new THREE.Vector3(-0.008, 0.004, 0.036),
    new THREE.Vector3(-0.008, 0.022, 0.006),
    new THREE.Vector3(-0.003, 0.029, -0.028),
    new THREE.Vector3(0.003, 0.024, -0.056)
  ], 18, 12, (t) => 0.0102 * (1.0 - t * 0.24));
  pushPart(lGloveParts, lThumbGeo);
  lThumbGeo.dispose();

  const lThumbPad = chamferedBox(0.011, 0.011, 0.020, 0.0035, 3);
  pushPart(lArmorParts, lThumbPad, -0.008, 0.026, -0.006, 0.25);
  lThumbPad.dispose();

  // 4 Sculpted Articulated Gloved Fingers wrapping underneath handguard/forend
  for (let f = 0; f < 4; f++) {
    const zF = -0.024 + f * 0.0175;
    const scaleF = 1.0 - Math.abs(f - 1.2) * 0.07;
    const fingerGeo = taperedCurveTube([
      new THREE.Vector3(-0.016, -0.006, zF),
      new THREE.Vector3(-0.015, -0.024, zF - 0.002),
      new THREE.Vector3(0.006, -0.033 * scaleF, zF - 0.003),
      new THREE.Vector3(0.028, -0.024 * scaleF, zF - 0.002)
    ], 16, 10, (t) => (0.0086 - t * 0.0018) * scaleF);
    pushPart(lGloveParts, fingerGeo);
    fingerGeo.dispose();

    // Knuckle guard bumper on dorsal bend of each finger
    const kPad = chamferedBox(0.007, 0.011, 0.011, 0.0025, 2);
    pushPart(lArmorParts, kPad, -0.018, -0.014, zF - 0.001, 0, 0, -0.2);
    kPad.dispose();
  }

  const mLGlove = mergeBucket(lGloveParts, gloveMat);
  const mLArmor = mergeBucket(lArmorParts, knuckleArmorMat);
  const mLStrap = mergeBucket(lStrapParts, strapMat);
  if (mLGlove) leftHandPivot.add(mLGlove);
  if (mLArmor) leftHandPivot.add(mLArmor);
  if (mLStrap) leftHandPivot.add(mLStrap);
  gunGroup.add(leftHandPivot);

  // Dynamic Articulated Left Combat Sleeve Forearm (tracks wrist-to-elbow seamlessly during reload!)
  const leftForearmGroup = new THREE.Group();
  const lSleeveGeo = loftedHull([
    { z: -0.01, y: 0, rx: 0.024, ry: 0.027, pow: 2.1 },
    { z: 0.03, y: 0, rx: 0.031, ry: 0.035, pow: 2.1 }, // rolled tactical jacket cuff lip
    { z: 0.14, y: 0, rx: 0.036, ry: 0.041, pow: 2.2 },
    { z: 0.30, y: 0, rx: 0.044, ry: 0.049, pow: 2.2 },
    { z: 0.48, y: 0, rx: 0.052, ry: 0.056, pow: 2.2 }
  ], 22);
  leftForearmGroup.add(new THREE.Mesh(lSleeveGeo, sleeveMat));
  gunGroup.add(leftForearmGroup);

  // --- RIGHT TRIGGER HAND & COMBAT SLEEVE (Sculpted Matte-Black Armored Glove on Pistol Grip) ---
  const rightHandGroup = new THREE.Group();
  rightHandGroup.position.set(gripPos[0], gripPos[1], gripPos[2]);

  const rGloveParts = [];
  const rArmorParts = [];
  const rSleeveParts = [];

  // Right palm cupping right/back of pistol grip
  const rPalmGeo = loftedHull([
    { z: 0.058, y: 0.004, rx: 0.016, ry: 0.022, pow: 2.0 },
    { z: 0.026, y: 0.002, rx: 0.018, ry: 0.026, pow: 2.1 },
    { z: -0.006, y: -0.002, rx: 0.016, ry: 0.025, pow: 2.1 }
  ], 20);
  pushPart(rGloveParts, rPalmGeo, 0.012, 0, 0, -0.25, 0, 0.18);
  rPalmGeo.dispose();

  const rKnuckle = loftedHull([
    { z: 0.020, y: 0.006, rx: 0.007, ry: 0.022, pow: 2.2 },
    { z: -0.005, y: 0.0, rx: 0.008, ry: 0.023, pow: 2.2 }
  ], 16);
  pushPart(rArmorParts, rKnuckle, 0.025, 0.002, 0, -0.25, 0, 0.18);
  rKnuckle.dispose();

  // Trigger finger angled forward cleanly into trigger guard
  const rTrigFinger = taperedCurveTube([
    new THREE.Vector3(0.018, 0.014, -0.004),
    new THREE.Vector3(0.017, 0.018, -0.032),
    new THREE.Vector3(0.004, 0.018, -0.056)
  ], 14, 8, (t) => 0.0075 * (1.0 - t * 0.2));
  pushPart(rGloveParts, rTrigFinger);
  rTrigFinger.dispose();

  // 3 curled fingers wrapping front of grip + thumb over left tang
  for (let f = 0; f < 3; f++) {
    const yF = -0.004 - f * 0.016;
    const fGeo = taperedCurveTube([
      new THREE.Vector3(0.018, yF, 0.004),
      new THREE.Vector3(0.014, yF - 0.003, -0.020),
      new THREE.Vector3(-0.008, yF - 0.004, -0.024),
      new THREE.Vector3(-0.020, yF - 0.002, -0.008)
    ], 14, 8, () => 0.0078);
    pushPart(rGloveParts, fGeo);
    fGeo.dispose();
  }
  const rThumb = taperedCurveTube([
    new THREE.Vector3(0.008, 0.022, 0.024),
    new THREE.Vector3(-0.010, 0.026, 0.008),
    new THREE.Vector3(-0.020, 0.018, -0.012)
  ], 12, 8, (t) => 0.009 * (1.0 - t * 0.2));
  pushPart(rGloveParts, rThumb);
  rThumb.dispose();

  const rWrist = loftedHull([
    { z: 0.055, y: 0.004, rx: 0.019, ry: 0.024, pow: 2.0 },
    { z: 0.095, y: -0.006, rx: 0.023, ry: 0.027, pow: 2.0 }
  ], 18);
  pushPart(rGloveParts, rWrist, 0.016, 0, 0, -0.15, 0.12);
  rWrist.dispose();

  const rSleeve = taperedCurveTube([
    new THREE.Vector3(0.022, -0.008, 0.088),
    new THREE.Vector3(0.068, -0.055, 0.21),
    new THREE.Vector3(0.135, -0.115, 0.38)
  ], 18, 16, (t) => 0.032 + t * 0.020);
  pushPart(rSleeveParts, rSleeve);
  rSleeve.dispose();

  const mRGlove = mergeBucket(rGloveParts, gloveMat);
  const mRArmor = mergeBucket(rArmorParts, knuckleArmorMat);
  const mRSleeve = mergeBucket(rSleeveParts, sleeveMat);
  if (mRGlove) rightHandGroup.add(mRGlove);
  if (mRArmor) rightHandGroup.add(mRArmor);
  if (mRSleeve) rightHandGroup.add(mRSleeve);
  gunGroup.add(rightHandGroup);

  // Pre-allocated vectors for zero-GC forearm aiming every frame
  const _restPos = new THREE.Vector3(supportPos[0], supportPos[1], supportPos[2]);
  const _restRot = new THREE.Euler(supportRot[0], supportRot[1], supportRot[2]);
  const _magGrab = new THREE.Vector3(magGrabPos[0], magGrabPos[1], magGrabPos[2]);
  const _beltPos = new THREE.Vector3(-0.09, -0.29, -0.04);
  const _boltPos = new THREE.Vector3(boltPos[0], boltPos[1], boltPos[2]);
  const _elbowAnchor = new THREE.Vector3(-0.24, -0.22, 0.16);
  const _wristOffset = new THREE.Vector3(-0.012, -0.008, 0.098);
  const _wristPos = new THREE.Vector3();
  const _handPos = new THREE.Vector3();
  const _forearmDir = new THREE.Vector3();
  const _plusZ = new THREE.Vector3(0, 0, 1);
  const _tmpQuat = new THREE.Quaternion();
  const _magDir = new THREE.Vector3(magAxis[0], magAxis[1], magAxis[2]).normalize();

  const smooth = (edge0, edge1, x) => {
    const t = Math.max(0, Math.min(1, (x - edge0) / (edge1 - edge0)));
    return t * t * (3 - 2 * t);
  };

  function updateArmPose() {
    _wristPos.copy(_wristOffset).applyEuler(leftHandPivot.rotation).add(leftHandPivot.position);
    _forearmDir.copy(_elbowAnchor).sub(_wristPos);
    if (_forearmDir.lengthSq() > 1e-6) {
      _forearmDir.normalize();
      leftForearmGroup.position.copy(_wristPos);
      _tmpQuat.setFromUnitVectors(_plusZ, _forearmDir);
      leftForearmGroup.quaternion.copy(_tmpQuat);
    }
  }
  updateArmPose();

  return {
    reloadMode,
    magDir: _magDir,
    update(reloadProg, pumpDelta = 0, magPivot = null, boltMesh = null, boltRestZ = 0) {
      if (reloadProg <= 0) {
        leftHandPivot.position.copy(_restPos);
        if (pumpDelta !== 0 && reloadMode === 'pump_shells') {
          leftHandPivot.position.z += pumpDelta;
        }
        leftHandPivot.rotation.copy(_restRot);
        if (magPivot) {
          magPivot.position.set(0, 0, 0);
          magPivot.rotation.set(0, 0, 0);
          magPivot.visible = true;
        }
        updateArmPose();
        return;
      }

      const p = reloadProg;
      // Smooth multi-stage Tactical Reload choreography (0.0 -> 1.0)
      const tiltIn = smooth(0.0, 0.20, p) * (1.0 - smooth(0.82, 1.0, p));
      const rackPhase = smooth(0.62, 0.72, p) * (1.0 - smooth(0.80, 0.90, p));
      const rackPull = smooth(0.69, 0.76, p) * (1.0 - smooth(0.76, 0.84, p));

      if (reloadMode === 'pump_shells') {
        // Shotgun: drop to belt, feed shells into bottom port, rack walnut pump back & forward!
        const reachBelt = smooth(0.06, 0.24, p) * (1.0 - smooth(0.28, 0.44, p));
        const feedPort = smooth(0.24, 0.42, p) * (1.0 - smooth(0.56, 0.68, p));
        const pumpRack = smooth(0.64, 0.73, p) * (1.0 - smooth(0.80, 0.90, p));
        _handPos.copy(_restPos);
        if (p < 0.62) {
          _handPos.lerp(_beltPos, reachBelt);
          _handPos.lerp(_magGrab, feedPort);
          leftHandPivot.rotation.set(
            _restRot.x - 0.35 * (reachBelt + feedPort),
            _restRot.y + 0.40 * (reachBelt + feedPort),
            _restRot.z + 0.55 * (reachBelt + feedPort)
          );
        } else {
          _handPos.z += pumpRack * 0.095;
          leftHandPivot.rotation.copy(_restRot);
        }
        leftHandPivot.position.copy(_handPos);
        updateArmPose();
        return { rackAmount: pumpRack, insertBump: smooth(0.46, 0.52, p) * (1 - smooth(0.52, 0.58, p)) };
      }

      // Magazine-fed Tactical Reload:
      // 0.00-0.20: reach magwell, 0.20-0.42: pull empty mag down to belt, 0.42-0.60: slam fresh mag in,
      // 0.60-0.84: reach up to rack bolt / cycle core, 0.84-1.00: re-grip forend!
      if (p < 0.22) {
        const t = smooth(0.0, 0.20, p);
        _handPos.copy(_restPos).lerp(_magGrab, t);
        leftHandPivot.rotation.set(
          _restRot.x - 0.22 * t,
          _restRot.y + 0.34 * t,
          _restRot.z + 0.45 * t
        );
      } else if (p < 0.42) {
        const t = smooth(0.22, 0.39, p);
        _handPos.copy(_magGrab).lerp(_beltPos, t);
        leftHandPivot.rotation.set(
          _restRot.x - 0.22 - 0.28 * t,
          _restRot.y + 0.34,
          _restRot.z + 0.45 + 0.25 * t
        );
        if (magPivot) {
          magPivot.position.copy(_magDir).multiplyScalar(t * 0.22);
          magPivot.rotation.x = t * 0.18;
          magPivot.visible = t < 0.92;
        }
      } else if (p < 0.61) {
        const t = smooth(0.42, 0.57, p);
        _handPos.copy(_beltPos).lerp(_magGrab, t);
        leftHandPivot.rotation.set(
          _restRot.x - 0.50 + 0.28 * t,
          _restRot.y + 0.34,
          _restRot.z + 0.70 - 0.25 * t
        );
        if (magPivot) {
          magPivot.visible = t > 0.08;
          magPivot.position.copy(_magDir).multiplyScalar((1.0 - t) * 0.22);
          magPivot.rotation.x = (1.0 - t) * 0.14;
        }
      } else if (p < 0.85) {
        const goBolt = smooth(0.61, 0.70, p);
        const goRest = smooth(0.79, 0.85, p);
        _handPos.copy(_magGrab).lerp(_boltPos, goBolt).lerp(_restPos, goRest);
        _handPos.z += rackPull * 0.068;
        leftHandPivot.rotation.set(
          _restRot.x - 0.22 * (1 - goRest),
          _restRot.y + 0.34 * (1 - goRest) - 0.22 * rackPhase,
          _restRot.z + 0.45 * (1 - goRest) - 0.25 * rackPhase
        );
        if (magPivot) {
          magPivot.position.set(0, 0, 0);
          magPivot.rotation.set(0, 0, 0);
          magPivot.visible = true;
        }
      } else {
        const t = smooth(0.85, 1.0, p);
        _handPos.copy(_restPos);
        leftHandPivot.rotation.set(
          _restRot.x * t,
          _restRot.y * t,
          _restRot.z * t
        );
        if (magPivot) {
          magPivot.position.set(0, 0, 0);
          magPivot.rotation.set(0, 0, 0);
          magPivot.visible = true;
        }
      }

      if (boltMesh) {
        boltMesh.position.z = boltRestZ + rackPull * 0.065;
      }

      leftHandPivot.position.copy(_handPos);
      updateArmPose();
      return {
        tiltIn,
        rackAmount: rackPull,
        insertBump: smooth(0.54, 0.58, p) * (1.0 - smooth(0.58, 0.64, p))
      };
    }
  };
}

function addGlowHalo(parent, glowTex, colorHex, x, y, z, scale = 0.14, opacity = 0.72) {
  const mat = new THREE.SpriteMaterial({
    map: glowTex,
    color: colorHex,
    transparent: true,
    opacity,
    blending: THREE.AdditiveBlending,
    depthWrite: false
  });
  const s = new THREE.Sprite(mat);
  s.position.set(x, y, z);
  s.scale.set(scale, scale, 1);
  parent.add(s);
  return s;
}

function addNeonEmissiveMat(colorHex, emissiveHex, intensity = 2.8) {
  return new THREE.MeshStandardMaterial({
    color: colorHex,
    emissive: emissiveHex,
    emissiveIntensity: intensity,
    roughness: 0.15,
    metalness: 0.2
  });
}

// Precision Wide-Window Reflex Optic aligned around (0, OPTIC_CENTER_Y, OPTIC_CENTER_Z)
function addReflexOptic(gunGroup, frameBucket, darkBucket, accentBucket, reticleColor = 0x38bdf8, style = 'standard', glowTex = null) {
  const cz = OPTIC_CENTER_Z;
  const cy = OPTIC_CENTER_Y;

  // Low-profile riser base sitting cleanly below the wide panoramic glass window
  const base1 = chamferedBox(0.028, 0.008, 0.072, 0.0025);
  const base2 = chamferedBox(0.032, 0.008, 0.064, 0.0025);
  pushPart(darkBucket, base1, 0, 0.048, cz);
  pushPart(frameBucket, base2, 0, 0.056, cz);
  base1.dispose();
  base2.dispose();

  if (style === 'cyber' || style === 'eternal') {
    const pillarGeo = taperedCurveTube([
      new THREE.Vector3(-0.026, cy - 0.032, cz),
      new THREE.Vector3(-0.029, cy + 0.004, cz),
      new THREE.Vector3(-0.014, cy + 0.030, cz),
      new THREE.Vector3(0.014, cy + 0.030, cz),
      new THREE.Vector3(0.029, cy + 0.004, cz),
      new THREE.Vector3(0.026, cy - 0.032, cz)
    ], 26, 8, () => [0.0019, 0.0055]);
    pushPart(frameBucket, pillarGeo);
    pillarGeo.dispose();

    const cap = chamferedBox(0.022, 0.003, 0.012, 0.001);
    pushPart(accentBucket, cap, 0, cy + 0.031, cz);
    cap.dispose();
  } else {
    // Whisper-thin arched open reflex frame
    const hoodGeo = taperedCurveTube([
      new THREE.Vector3(-0.025, cy - 0.030, cz),
      new THREE.Vector3(-0.029, cy + 0.005, cz),
      new THREE.Vector3(-0.018, cy + 0.027, cz),
      new THREE.Vector3(0.0, cy + 0.031, cz),
      new THREE.Vector3(0.018, cy + 0.027, cz),
      new THREE.Vector3(0.029, cy + 0.005, cz),
      new THREE.Vector3(0.025, cy - 0.030, cz)
    ], 26, 8, () => [0.0018, 0.013]);
    pushPart(frameBucket, hoodGeo);
    hoodGeo.dispose();
  }

  // Razor-sharp micro pinpoint aiming dot (never obscures distant zombie heads)
  const dot = new THREE.Mesh(
    new THREE.SphereGeometry(0.00050, 8, 8),
    new THREE.MeshBasicMaterial({ color: reticleColor })
  );
  dot.position.set(0, cy, cz - 0.004);
  gunGroup.add(dot);

  // Ultra-fine outer reticle ring giving clear peripheral sight picture
  const retRing = new THREE.Mesh(
    new THREE.RingGeometry(0.0092, 0.00975, 32),
    new THREE.MeshBasicMaterial({ color: reticleColor, side: THREE.DoubleSide, transparent: true, opacity: 0.52 })
  );
  retRing.position.set(0, cy, cz - 0.004);
  gunGroup.add(retRing);

  let outerHolo = null;
  if (style === 'eternal') {
    outerHolo = new THREE.Mesh(
      new THREE.RingGeometry(0.0185, 0.0191, 6),
      new THREE.MeshBasicMaterial({ color: 0xfde047, side: THREE.DoubleSide, transparent: true, opacity: 0.45 })
    );
    outerHolo.position.set(0, cy, cz - 0.005);
    gunGroup.add(outerHolo);
  }

  const glass = new THREE.Mesh(
    new THREE.CircleGeometry(0.026, 28),
    new THREE.MeshBasicMaterial({ color: reticleColor, transparent: true, opacity: 0.035, side: THREE.DoubleSide, depthWrite: false })
  );
  glass.position.set(0, cy, cz);
  gunGroup.add(glass);

  return { outerHolo };
}

export function createWeaponRig(weaponId, renderer, muzzleTex, options = {}) {
  const { includeHands = false } = options;
  const def = getWeaponDef(weaponId);
  const tex = getWeaponTextures(renderer);
  const {
    brushedMap,
    brushedNormal,
    knurlNormal,
    glowTex,
    smokeTex,
    sparkTex,
    dragonCol,
    dragonEmissive,
    dragonRough,
    dragonNorm,
    aetherCol,
    aetherEmissive,
    aetherRough,
    aetherNorm,
    thunderCol,
    thunderEmissive,
    thunderRough,
    thunderNorm
  } = tex;

  const gunGroup = new THREE.Group();
  const mainParts = [];
  const darkParts = [];
  const polyParts = [];
  const steelParts = [];
  const accentParts = [];
  const animHooks = [];
  let magPivot = null;
  let boltRef = null;
  let boltRestZ = 0;
  let shotgunPumpRef = null;
  let lastPumpDelta = 0;
  let lastReloadRack = 0;
  let handCfg = {};

  let mainColor = 0x323946;
  let mainMetal = 0.86;
  let mainRough = 0.26;
  let accentColor = 0xd97706;
  let accentMetal = 0.84;
  let accentRough = 0.24;
  let polyColor = 0x1a1e26;

  if (def.id === 'hellhound-sg') {
    mainColor = 0x262b34;
    polyColor = 0x6b3e22; // rich sculpted walnut
    accentColor = 0xc88a32;
  } else if (def.id === 'vector-neon') {
    mainColor = 0x1a1e2b;
    polyColor = 0x121520;
    accentColor = 0x06b6d4;
  } else if (def.id === 'titan-minigun') {
    mainColor = 0x2b313c;
    polyColor = 0x181b22;
    accentColor = 0xf59e0b;
  } else if (def.id === 'bio-venom') {
    mainColor = 0x182a20; // organic chitin carapace
    mainMetal = 0.28;
    mainRough = 0.36;
    polyColor = 0x0f1a14;
    accentColor = 0x22c55e;
  } else if (def.id === 'cyber-rail') {
    mainColor = 0xe2ecff; // satin ceramic-titanium
    mainMetal = 0.58;
    mainRough = 0.22;
    polyColor = 0x0f172a;
    accentColor = 0x0ea5e9;
  } else if (def.id === 'inferno-hydra') {
    mainColor = 0x211830;
    mainMetal = 0.82;
    mainRough = 0.22;
    polyColor = 0x120d1e;
    accentColor = 0xc026d3;
  } else if (def.id === 'eternal-aether') {
    mainColor = 0xffffff;
    mainMetal = 0.88;
    mainRough = 1.0;
    polyColor = 0x0b1120;
    accentColor = 0xf59e0b;
  } else if (def.id === 'eternal-draconis') {
    mainColor = 0xffffff;
    mainMetal = 0.90;
    mainRough = 1.0;
    polyColor = 0x0b111e;
    accentColor = 0xf6cf68;
    accentMetal = 0.92;
    accentRough = 0.20;
  }

  let mainMat;
  if (def.id === 'eternal-aether') {
    mainMat = new THREE.MeshStandardMaterial({
      color: mainColor,
      map: aetherCol,
      normalMap: aetherNorm,
      normalScale: new THREE.Vector2(0.85, 0.85),
      roughnessMap: aetherRough,
      emissive: new THREE.Color(0xffffff),
      emissiveMap: aetherEmissive,
      emissiveIntensity: 1.45,
      metalness: mainMetal,
      roughness: mainRough
    });
  } else if (def.id === 'eternal-draconis') {
    mainMat = new THREE.MeshStandardMaterial({
      color: mainColor,
      map: thunderCol,
      normalMap: thunderNorm,
      normalScale: new THREE.Vector2(0.82, 0.82),
      roughnessMap: thunderRough,
      emissive: new THREE.Color(0xffffff),
      emissiveMap: thunderEmissive,
      emissiveIntensity: 1.55,
      metalness: mainMetal,
      roughness: mainRough
    });
  } else {
    mainMat = new THREE.MeshStandardMaterial({
      color: mainColor,
      map: def.id === 'bio-venom' ? null : brushedMap,
      normalMap: brushedNormal,
      normalScale: new THREE.Vector2(0.32, 0.32),
      metalness: mainMetal,
      roughness: mainRough
    });
  }
  const darkMat = new THREE.MeshStandardMaterial({
    color: 0x13171f,
    normalMap: brushedNormal,
    normalScale: new THREE.Vector2(0.28, 0.28),
    metalness: 0.76,
    roughness: 0.32
  });
  const polyMat = new THREE.MeshStandardMaterial({
    color: polyColor,
    normalMap: knurlNormal,
    normalScale: new THREE.Vector2(0.45, 0.45),
    metalness: 0.08,
    roughness: def.id === 'hellhound-sg' ? 0.46 : 0.68
  });
  const steelMat = new THREE.MeshStandardMaterial({
    color: 0xd8dee6,
    metalness: 0.95,
    roughness: 0.15
  });
  const accentMat = new THREE.MeshStandardMaterial({
    color: accentColor,
    metalness: accentMetal,
    roughness: accentRough
  });

  // =========================================================================
  // 1. VX-1 TACTICAL CARBINE (Sculpted Contoured Receiver + Fluted Barrel + Lathe Suppressor)
  // =========================================================================
  if (def.id === 'vx1-carbine') {
    // Lofted sculpted upper/lower receiver (rounded bevel shoulder, tapered nose, flared magwell)
    const recGeo = loftedHull([
      { z: 0.145, y: 0.008, rx: 0.018, ry: 0.026, topPow: 3.4, botPow: 2.2, sidePow: 3.0 },
      { z: 0.08, y: 0.006, rx: 0.024, ry: 0.032, topPow: 3.8, botPow: 2.8, sidePow: 3.4 },
      { z: -0.04, y: 0.005, rx: 0.024, ry: 0.033, topPow: 4.0, botPow: 3.0, sidePow: 3.6 },
      { z: -0.14, y: 0.006, rx: 0.022, ry: 0.029, topPow: 3.8, botPow: 2.6, sidePow: 3.2 }
    ], 24);
    pushPart(mainParts, recGeo);
    recGeo.dispose();

    // Beveled magwell skirt
    const magwell = chamferedBox(0.038, 0.028, 0.072, 0.005, 3);
    pushPart(mainParts, magwell, 0, -0.026, -0.068);
    magwell.dispose();

    // Sculpted Octagonal M-LOK Handguard + Stepped Vents
    const handguard = loftedHull([
      { z: -0.14, y: 0.008, rx: 0.023, ry: 0.025, pow: 3.6 },
      { z: -0.26, y: 0.008, rx: 0.022, ry: 0.024, pow: 3.6 },
      { z: -0.39, y: 0.008, rx: 0.020, ry: 0.022, pow: 3.2 },
      { z: -0.405, y: 0.008, rx: 0.017, ry: 0.018, pow: 2.4 }
    ], 24);
    pushPart(darkParts, handguard);
    handguard.dispose();

    // Chamfered top Picatinny rail spine + notched rail teeth
    const railBase = chamferedBox(0.022, 0.010, 0.46, 0.0025, 2);
    pushPart(darkParts, railBase, 0, 0.039, -0.11);
    railBase.dispose();
    const toothGeo = chamferedBox(0.024, 0.005, 0.009, 0.0012, 2);
    for (let z = 0.08; z >= -0.34; z -= 0.022) {
      pushPart(darkParts, toothGeo, 0, 0.044, z);
    }
    toothGeo.dispose();

    // Lathe-turned fluted stainless barrel
    const barrelGeo = lathePart([
      [-0.36, 0.013],
      [-0.38, 0.011],
      [-0.41, 0.014], // gas block collar
      [-0.425, 0.014],
      [-0.43, 0.010],
      [-0.50, 0.010]
    ], 24);
    pushPart(steelParts, barrelGeo, 0, 0.008, 0);
    barrelGeo.dispose();

    // Lathe-turned Baffled Suppressor with knurled locking ring & chamfered crown
    const suppGeo = lathePart([
      [-0.495, 0.012],
      [-0.505, 0.019],
      [-0.525, 0.021],
      [-0.530, 0.018],
      [-0.538, 0.020],
      [-0.665, 0.020],
      [-0.680, 0.016],
      [-0.685, 0.008]
    ], 28);
    pushPart(darkParts, suppGeo, 0, 0.008, 0);
    suppGeo.dispose();
    const lockCollar = lathePart([
      [-0.505, 0.0215],
      [-0.524, 0.0215]
    ], 24);
    pushPart(accentParts, lockCollar, 0, 0.008, 0);
    lockCollar.dispose();

    // Curved ergonomic polymer PMAG separated into magPivot for multi-stage tactical reload
    magPivot = new THREE.Group();
    const magCurve = taperedCurveTube([
      new THREE.Vector3(0, -0.025, -0.068),
      new THREE.Vector3(0, -0.080, -0.072),
      new THREE.Vector3(0, -0.142, -0.088)
    ], 16, 14, () => [0.012, 0.029]);
    const magPad = chamferedBox(0.028, 0.014, 0.064, 0.003, 2);
    const magPadMesh = new THREE.Mesh(magPad, polyMat);
    magPadMesh.position.set(0, -0.148, -0.090);
    magPadMesh.rotation.x = -0.24;
    magPivot.add(new THREE.Mesh(magCurve, darkMat), magPadMesh);
    gunGroup.add(magPivot);

    // Buffer tube + Sculpted Angled Tactical Stock with Cheek Weld & Curved Buttpad
    const bufTube = lathePart([[0.13, 0.017], [0.28, 0.016]], 20);
    pushPart(darkParts, bufTube, 0, 0.012, 0);
    bufTube.dispose();

    // Note: extrudeSideProfile rotates +PI/2 around Y, so negative X maps to +Z (rearward stock)
    const stockShape = new THREE.Shape();
    stockShape.moveTo(-0.14, 0.024);
    stockShape.lineTo(-0.32, 0.028);
    stockShape.quadraticCurveTo(-0.35, 0.026, -0.35, -0.068);
    stockShape.quadraticCurveTo(-0.34, -0.078, -0.31, -0.072);
    stockShape.quadraticCurveTo(-0.24, -0.032, -0.16, -0.008);
    stockShape.closePath();
    const stHole = new THREE.Path();
    stHole.moveTo(-0.22, -0.006);
    stHole.lineTo(-0.30, -0.004);
    stHole.lineTo(-0.30, -0.044);
    stHole.lineTo(-0.22, -0.020);
    stHole.closePath();
    stockShape.holes.push(stHole);
    const stGeo = extrudeSideProfile(stockShape, 0.036, 0.005, 4, 16);
    pushPart(polyParts, stGeo);
    stGeo.dispose();

    addErgonomicGrip(polyParts, darkParts, steelParts, 0, -0.018, 0.072, 0.045);

    const boltGeo = chamferedBox(0.010, 0.014, 0.068, 0.003, 2);
    const boltMesh = new THREE.Mesh(boltGeo, steelMat);
    boltMesh.position.set(0.024, 0.014, 0.01);
    gunGroup.add(boltMesh);
    boltRef = boltMesh;
    boltRestZ = 0.01;

    handCfg = {
      supportPos: [-0.026, -0.012, -0.28],
      gripPos: [0, -0.044, 0.092],
      magGrabPos: [-0.016, -0.105, -0.082],
      boltPos: [-0.036, 0.020, -0.01],
      reloadMode: 'mag',
      magAxis: [0, -0.96, -0.26]
    };

    addReflexOptic(gunGroup, mainParts, darkParts, accentParts, 0xff3b3b, 'standard', glowTex);

    animHooks.push((_el, _dt, fireImpulse) => {
      boltMesh.position.z = 0.01 + fireImpulse * 0.045;
    });
  }

  // =========================================================================
  // 2. M890 HELLHOUND TRENCH SHOTGUN (Sculpted Monte-Carlo Walnut Stock + Ribbed Pump)
  // =========================================================================
  else if (def.id === 'hellhound-sg') {
    // Contoured rounded-shoulder steel shotgun receiver
    const recGeo = loftedHull([
      { z: 0.125, y: 0.006, rx: 0.021, ry: 0.030, topPow: 2.2, botPow: 3.4 },
      { z: 0.04, y: 0.008, rx: 0.026, ry: 0.035, topPow: 2.2, botPow: 3.6 },
      { z: -0.06, y: 0.008, rx: 0.026, ry: 0.035, topPow: 2.2, botPow: 3.6 },
      { z: -0.145, y: 0.006, rx: 0.023, ry: 0.032, topPow: 2.2, botPow: 3.2 }
    ], 26);
    pushPart(mainParts, recGeo);
    recGeo.dispose();

    // Sculpted curved Monte-Carlo walnut rifle stock (flows smoothly from receiver wrist to buttpad!)
    const stockGeo = loftedHull([
      { z: 0.12, y: 0.004, rx: 0.019, ry: 0.026, pow: 2.1 },
      { z: 0.18, y: -0.016, rx: 0.017, ry: 0.023, pow: 2.0 }, // slim ergonomic wrist
      { z: 0.25, y: -0.028, rx: 0.019, ry: 0.034, pow: 2.1 },
      { z: 0.34, y: -0.042, rx: 0.021, ry: 0.048, pow: 2.2 },
      { z: 0.41, y: -0.052, rx: 0.022, ry: 0.058, pow: 2.4 }
    ], 24);
    pushPart(polyParts, stockGeo);
    stockGeo.dispose();

    const buttPlate = chamferedBox(0.042, 0.112, 0.018, 0.005, 3);
    pushPart(darkParts, buttPlate, 0, -0.052, 0.416);
    buttPlate.dispose();

    // Curved trigger guard & brass trigger
    const guardGeo = taperedCurveTube([
      new THREE.Vector3(0, -0.022, 0.025),
      new THREE.Vector3(0, -0.048, 0.032),
      new THREE.Vector3(0, -0.054, 0.058),
      new THREE.Vector3(0, -0.034, 0.088)
    ], 18, 8, () => [0.005, 0.003]);
    pushPart(darkParts, guardGeo);
    guardGeo.dispose();

    // Lathe-turned Heavy Stepped Shotgun Barrel + Choke Crown
    const barrelGeo = lathePart([
      [-0.14, 0.019],
      [-0.18, 0.017],
      [-0.63, 0.0155],
      [-0.65, 0.018],
      [-0.68, 0.018],
      [-0.685, 0.012]
    ], 24);
    pushPart(darkParts, barrelGeo, 0, 0.018, 0);
    barrelGeo.dispose();

    // Lathe-turned Underbarrel Tube Magazine + Brass End-Cap
    const tubeGeo = lathePart([
      [-0.14, 0.014],
      [-0.59, 0.014],
      [-0.60, 0.016],
      [-0.62, 0.015],
      [-0.625, 0.006]
    ], 22);
    pushPart(steelParts, tubeGeo, 0, -0.016, 0);
    tubeGeo.dispose();

    // Chamfered barrel clamp + brass accents
    const clamp = chamferedBox(0.038, 0.056, 0.024, 0.005, 3);
    pushPart(accentParts, clamp, 0, 0.002, -0.57);
    clamp.dispose();

    // Curved barrel heat-shield shroud wrapping over the top of the barrel
    const shieldShape = new THREE.Shape();
    shieldShape.absarc(0, 0, 0.022, -0.2, Math.PI + 0.2, false);
    shieldShape.absarc(0, 0, 0.018, Math.PI + 0.2, -0.2, true);
    shieldShape.closePath();
    const shieldGeo = new THREE.ExtrudeGeometry(shieldShape, { depth: 0.38, bevelEnabled: false, curveSegments: 14 });
    shieldGeo.translate(0, 0, -0.19);
    pushPart(darkParts, shieldGeo, 0, 0.019, -0.34);
    shieldGeo.dispose();

    // Side saddle shell rack (5 smooth vertical rounded brass-and-crimson 12-gauge shells)
    const shellRedMat = new THREE.MeshStandardMaterial({ color: 0xb91c1c, roughness: 0.35, metalness: 0.12 });
    const shellBodyGeo = new THREE.LatheGeometry([
      new THREE.Vector2(0.0, 0.0),
      new THREE.Vector2(0.0062, 0.0),
      new THREE.Vector2(0.0062, 0.036),
      new THREE.Vector2(0.0045, 0.039),
      new THREE.Vector2(0.0, 0.039)
    ], 14);
    shellBodyGeo.computeVertexNormals();
    const brassGeo = new THREE.LatheGeometry([
      new THREE.Vector2(0.0, -0.012),
      new THREE.Vector2(0.002, -0.012),
      new THREE.Vector2(0.0065, -0.011),
      new THREE.Vector2(0.0065, 0.0),
      new THREE.Vector2(0.0, 0.0)
    ], 14);
    brassGeo.computeVertexNormals();
    for (let s = 0; s < 5; s++) {
      const sh = new THREE.Mesh(shellBodyGeo, shellRedMat);
      sh.position.set(-0.027, 0.002, 0.055 - s * 0.022);
      gunGroup.add(sh);
      pushPart(accentParts, brassGeo, -0.027, 0.002, 0.055 - s * 0.022);
    }
    brassGeo.dispose();

    // Animated Lathe-Turned Ribbed Walnut Pump Forend!
    const pumpPts = [[-0.095, 0.018], [-0.088, 0.025]];
    for (let r = 0; r < 6; r++) {
      const z0 = -0.078 + r * 0.027;
      pumpPts.push([z0, 0.028], [z0 + 0.012, 0.028], [z0 + 0.016, 0.023], [z0 + 0.022, 0.023]);
    }
    pumpPts.push([0.090, 0.025], [0.096, 0.018]);
    const pumpGeo = lathePart(pumpPts, 24);
    const pumpMesh = new THREE.Mesh(pumpGeo, polyMat);
    pumpMesh.position.set(0, -0.016, -0.30);
    gunGroup.add(pumpMesh);

    // Precision wide Ghost-Ring sight + slim glowing fiber-optic bead aligned to OPTIC_CENTER_Y
    const rearBase = chamferedBox(0.026, 0.014, 0.026, 0.003, 3);
    pushPart(darkParts, rearBase, 0, 0.056, OPTIC_CENTER_Z);
    rearBase.dispose();
    const ghostRing = new THREE.Mesh(new THREE.TorusGeometry(0.022, 0.0013, 10, 32), darkMat);
    ghostRing.position.set(0, OPTIC_CENTER_Y, OPTIC_CENTER_Z);
    gunGroup.add(ghostRing);

    const postGeo = taperedCurveTube([
      new THREE.Vector3(0, 0.032, -0.635),
      new THREE.Vector3(0, OPTIC_CENTER_Y - 0.002, -0.635)
    ], 8, 8, () => [0.0014, 0.0028]);
    const frontPost = new THREE.Mesh(postGeo, mainMat);
    gunGroup.add(frontPost);
    const fiberMat = addNeonEmissiveMat(0xff6b00, 0xff5500, 2.8);
    const fiberBead = new THREE.Mesh(new THREE.SphereGeometry(0.00135, 10, 10), fiberMat);
    fiberBead.position.set(0, OPTIC_CENTER_Y, -0.635);
    gunGroup.add(fiberBead);

    shotgunPumpRef = pumpMesh;
    handCfg = {
      supportPos: [-0.028, -0.022, -0.30],
      gripPos: [0, -0.044, 0.092],
      magGrabPos: [-0.014, -0.045, -0.03],
      boltPos: [-0.028, -0.022, -0.30],
      reloadMode: 'pump_shells'
    };

    animHooks.push((_el, _dt, fireImpulse) => {
      const cycle = Math.sin(Math.min(1, fireImpulse * 1.4) * Math.PI);
      lastPumpDelta = cycle * 0.085;
      pumpMesh.position.z = -0.30 + lastPumpDelta;
    });
  }

  // =========================================================================
  // 3. NEON-X9 HYPER SMG (Sculpted Aero-Bullpup + Swept Neon Contours + Turbine)
  // =========================================================================
  else if (def.id === 'vector-neon') {
    const neonPink = addNeonEmissiveMat(0xff4da6, 0xff1e7a, 3.2);
    const neonCyan = addNeonEmissiveMat(0x67e8f9, 0x06b6d4, 3.0);

    // Sculpted aerodynamic Vector-style chassis (smooth rounded upper cowl + swept belly)
    const hullGeo = loftedHull([
      { z: 0.17, y: 0.022, rx: 0.020, ry: 0.026, topPow: 3.0, botPow: 2.2 },
      { z: 0.08, y: 0.024, rx: 0.027, ry: 0.036, topPow: 3.4, botPow: 2.4 },
      { z: -0.10, y: 0.024, rx: 0.027, ry: 0.038, topPow: 3.4, botPow: 2.8 },
      { z: -0.23, y: 0.016, rx: 0.024, ry: 0.030, topPow: 3.0, botPow: 2.4 },
      { z: -0.27, y: 0.012, rx: 0.018, ry: 0.022, topPow: 2.6, botPow: 2.2 }
    ], 26);
    pushPart(mainParts, hullGeo);
    hullGeo.dispose();

    // Angled contoured forward magwell & detachable glowing beveled stick magazine
    const magwell = chamferedBox(0.044, 0.13, 0.058, 0.008, 3);
    pushPart(polyParts, magwell, 0, -0.055, -0.135, -0.36);
    magwell.dispose();

    magPivot = new THREE.Group();
    const stickMag = chamferedBox(0.032, 0.18, 0.042, 0.006, 3);
    const stickMagMesh = new THREE.Mesh(stickMag, darkMat);
    stickMagMesh.position.set(0, -0.112, -0.165);
    stickMagMesh.rotation.x = -0.36;

    const magNeon = new THREE.Mesh(chamferedBox(0.036, 0.11, 0.010, 0.003, 2), neonPink);
    magNeon.position.set(0, -0.122, -0.182);
    magNeon.rotation.x = -0.36;
    magPivot.add(stickMagMesh, magNeon);
    gunGroup.add(magPivot);

    // Curved ergonomic grip & sculpted tubular folding PDW brace
    addErgonomicGrip(polyParts, darkParts, steelParts, 0, -0.008, 0.092, 0.042);

    const stockArmTop = taperedCurveTube([
      new THREE.Vector3(0, 0.022, 0.15),
      new THREE.Vector3(0, 0.018, 0.25),
      new THREE.Vector3(0, 0.008, 0.34)
    ], 16, 10, () => 0.0085);
    const stockArmBot = taperedCurveTube([
      new THREE.Vector3(0, -0.002, 0.16),
      new THREE.Vector3(0, -0.032, 0.26),
      new THREE.Vector3(0, -0.048, 0.34)
    ], 16, 10, () => 0.0075);
    pushPart(darkParts, stockArmTop);
    pushPart(darkParts, stockArmBot);
    stockArmTop.dispose();
    stockArmBot.dispose();

    const butt = chamferedBox(0.032, 0.095, 0.024, 0.006, 3);
    pushPart(polyParts, butt, 0, -0.022, 0.348);
    butt.dispose();

    // Sculpted Chamfered Osprey Suppressor Shroud + Glowing Cyan Muzzle Halo Ring
    const shroud = loftedHull([
      { z: -0.26, y: 0.012, rx: 0.023, ry: 0.026, pow: 3.4 },
      { z: -0.44, y: 0.012, rx: 0.022, ry: 0.024, pow: 3.4 },
      { z: -0.46, y: 0.012, rx: 0.017, ry: 0.018, pow: 2.6 }
    ], 24);
    pushPart(darkParts, shroud);
    shroud.dispose();

    const muzzleRing = new THREE.Mesh(new THREE.TorusGeometry(0.019, 0.0034, 12, 28), neonCyan);
    muzzleRing.position.set(0, 0.012, -0.462);
    gunGroup.add(muzzleRing);

    // Swept Curved Neon Piping along both flanks!
    for (const side of [-1, 1]) {
      const strip1Geo = taperedCurveTube([
        new THREE.Vector3(side * 0.026, 0.044, 0.08),
        new THREE.Vector3(side * 0.028, 0.048, -0.08),
        new THREE.Vector3(side * 0.025, 0.034, -0.25)
      ], 18, 8, () => 0.0032);
      const strip2Geo = taperedCurveTube([
        new THREE.Vector3(side * 0.027, 0.010, -0.10),
        new THREE.Vector3(side * 0.026, 0.012, -0.26),
        new THREE.Vector3(side * 0.024, 0.012, -0.42)
      ], 16, 8, () => 0.0028);
      gunGroup.add(new THREE.Mesh(strip1Geo, neonPink), new THREE.Mesh(strip2Geo, neonCyan));
    }

    // Spinning Sculpted Turbine Rotor inside circular shrouded cowling
    const rotorGroup = new THREE.Group();
    rotorGroup.position.set(0, 0.018, -0.05);
    const bladeShape = new THREE.Shape();
    bladeShape.moveTo(-0.006, -0.028);
    bladeShape.quadraticCurveTo(0.010, 0, -0.006, 0.028);
    bladeShape.quadraticCurveTo(-0.014, 0, -0.006, -0.028);
    const bladeGeo = extrudeSideProfile(bladeShape, 0.058, 0.002, 2, 10);
    for (let b = 0; b < 4; b++) {
      const blade = new THREE.Mesh(bladeGeo, neonCyan);
      blade.rotation.x = (b / 4) * Math.PI;
      rotorGroup.add(blade);
    }
    const coreRod = new THREE.Mesh(new THREE.CylinderGeometry(0.014, 0.014, 0.064, 18), neonPink);
    coreRod.rotation.z = Math.PI / 2;
    rotorGroup.add(coreRod);
    gunGroup.add(rotorGroup);

    const neonBoltGeo = chamferedBox(0.009, 0.011, 0.044, 0.0025, 2);
    const neonBolt = new THREE.Mesh(neonBoltGeo, steelMat);
    neonBolt.position.set(0.027, 0.026, -0.02);
    gunGroup.add(neonBolt);
    boltRef = neonBolt;
    boltRestZ = -0.02;

    handCfg = {
      supportPos: [-0.027, -0.010, -0.25],
      gripPos: [0, -0.038, 0.110],
      magGrabPos: [-0.018, -0.108, -0.162],
      boltPos: [-0.036, 0.028, -0.02],
      reloadMode: 'mag',
      magAxis: [0, -Math.cos(0.36), -Math.sin(0.36)]
    };

    addGlowHalo(gunGroup, glowTex, 0xff2a85, 0, 0.018, -0.05, 0.16, 0.65);
    addGlowHalo(gunGroup, glowTex, 0x06b6d4, 0, 0.012, -0.45, 0.13, 0.55);

    const updateNeonSmoke = addWeaponSmokeVFX(gunGroup, smokeTex, {
      count: 22,
      emitters: [
        { pos: [-0.036, 0.012, -0.05], spread: [0.008, 0.012, 0.025], dir: [-0.055, -0.010, 0.02], color: 0x22d3ee },
        { pos: [0.036, 0.012, -0.05], spread: [0.008, 0.012, 0.025], dir: [0.055, -0.010, 0.02], color: 0xff2a85 },
        { pos: [0, 0.010, -0.465], spread: [0.010, 0.010, 0.008], dir: [0, 0.024, -0.09], color: 0x67e8f9 }
      ],
      baseSize: 0.068,
      sizeVar: 0.032,
      speed: 0.42,
      turbulence: 0.012,
      opacity: 0.19,
      fireOpacityBoost: 0.24,
      fireSpeedBoost: 1.8
    });

    const updateNeonSparks = addWeaponParticleVFX(gunGroup, sparkTex, {
      count: 26,
      emitters: [
        { pos: [-0.032, 0.018, -0.05], spread: [0.006, 0.006, 0.02], mode: 1, radius: 0.034, zSpread: 0.024, color: 0x67e8f9, size: 0.020 },
        { pos: [0.032, 0.018, -0.05], spread: [0.006, 0.006, 0.02], mode: 1, radius: 0.034, zSpread: 0.024, color: 0xff4da6, size: 0.020 },
        { pos: [0, 0.012, -0.465], spread: [0.014, 0.014, 0.008], mode: 0, dir: [0, 0.012, -0.11], color: 0x38bdf8, size: 0.017 }
      ],
      speed: 0.9,
      opacity: 0.78,
      fireOpacityBoost: 0.45
    });

    addReflexOptic(gunGroup, mainParts, darkParts, accentParts, 0xff2a85, 'cyber', glowTex);

    animHooks.push((elapsed, _dt, fireImpulse, viewportHalfH) => {
      const speed = 4.5 + fireImpulse * 28.0;
      rotorGroup.rotation.x += 0.03 * speed;
      neonBolt.position.z = -0.02 + fireImpulse * 0.038;
      neonPink.emissiveIntensity = 2.6 + Math.sin(elapsed * 7) * 0.4 + fireImpulse * 2.5;
      neonCyan.emissiveIntensity = 2.4 + Math.cos(elapsed * 6) * 0.4 + fireImpulse * 2.5;
      updateNeonSmoke(elapsed, fireImpulse, viewportHalfH);
      updateNeonSparks(elapsed, fireImpulse, viewportHalfH);
    });
  }

  // =========================================================================
  // 4. VULCAN-6 ROTARY SHREDDER (Turned Motor Dome + 6 Lathe Barrels + Curved Carry Hoop)
  // =========================================================================
  else if (def.id === 'titan-minigun') {
    const heatMat = addNeonEmissiveMat(0xff8c24, 0xff4500, 1.8);

    // Solid closed Lathe-turned sculpted rotary motor housing & domed rear turbine cap
    const motorGeo = lathePart([
      [-0.165, 0.0],
      [-0.16, 0.058],
      [-0.14, 0.074],
      [-0.08, 0.076],
      [0.08, 0.072],
      [0.16, 0.066],
      [0.20, 0.048],
      [0.214, 0.022],
      [0.216, 0.0]
    ], 28);
    pushPart(mainParts, motorGeo, 0, -0.01, 0);
    motorGeo.dispose();

    // Solid rear armored turbine bulkhead & drive hub so back side has crisp mechanical detail
    const rearCap = lathePart([
      [0.190, 0.0],
      [0.192, 0.044],
      [0.216, 0.038],
      [0.222, 0.018],
      [0.224, 0.0]
    ], 24);
    pushPart(darkParts, rearCap, 0, -0.01, 0);
    rearCap.dispose();
    const rearHub = chamferedBox(0.046, 0.046, 0.020, 0.004, 3);
    pushPart(accentParts, rearHub, 0, -0.01, 0.212, 0, 0, Math.PI / 4);
    rearHub.dispose();

    // Cooling ribs around motor housing
    for (let z = 0.08; z >= -0.08; z -= 0.032) {
      const rib = new THREE.TorusGeometry(0.075, 0.0045, 10, 28);
      pushPart(darkParts, rib, 0, -0.01, z);
      rib.dispose();
    }

    // Side-slung chainsaw carry-bar sweeping AROUND the left side below sightline (100% clear optic view!)
    const handleBar = taperedCurveTube([
      new THREE.Vector3(-0.072, 0.006, -0.04),
      new THREE.Vector3(-0.098, 0.018, -0.14),
      new THREE.Vector3(-0.102, 0.012, -0.26),
      new THREE.Vector3(-0.082, -0.022, -0.32),
      new THREE.Vector3(-0.050, -0.030, -0.30)
    ], 28, 12, () => 0.009);
    pushPart(darkParts, handleBar);
    handleBar.dispose();

    const gripWrap = lathePart([[-0.046, 0.0], [-0.045, 0.0125], [0.045, 0.0125], [0.046, 0.0]], 16);
    pushPart(accentParts, gripWrap, -0.100, 0.015, -0.20);
    gripWrap.dispose();

    // Contoured rear spade grip tucked cleanly beneath motor housing
    addErgonomicGrip(polyParts, darkParts, steelParts, 0, -0.062, 0.125, 0.042);

    // Solid closed Rounded 100-round Helical Ammo Drum (detachable in magPivot) + curved feed chute
    const drumGeo = lathePart([
      [-0.068, 0.0],
      [-0.065, 0.052],
      [-0.062, 0.076],
      [-0.045, 0.082],
      [0.045, 0.082],
      [0.062, 0.076],
      [0.065, 0.052],
      [0.068, 0.0]
    ], 28);
    drumGeo.rotateY(Math.PI / 2);
    magPivot = new THREE.Group();
    const drumMesh = new THREE.Mesh(drumGeo, polyMat);
    drumMesh.position.set(0.02, -0.125, -0.03);
    magPivot.add(drumMesh);
    gunGroup.add(magPivot);

    handCfg = {
      supportPos: [-0.098, 0.016, -0.20],
      supportRot: [0, 0, -0.32],
      gripPos: [0, -0.088, 0.145],
      magGrabPos: [-0.015, -0.135, -0.03],
      boltPos: [-0.075, -0.015, -0.02],
      reloadMode: 'mag',
      magAxis: [0, -1, 0]
    };

    const chuteGeo = taperedCurveTube([
      new THREE.Vector3(0.04, -0.09, -0.03),
      new THREE.Vector3(0.062, -0.055, -0.03),
      new THREE.Vector3(0.048, -0.025, -0.03)
    ], 12, 10, () => [0.020, 0.028]);
    pushPart(accentParts, chuteGeo);
    chuteGeo.dispose();

    // Rotating 6-Barrel Cluster with Lathe-Turned Stepped Muzzle Brakes!
    const barrelCluster = new THREE.Group();
    barrelCluster.position.set(0, -0.01, -0.16);
    gunGroup.add(barrelCluster);

    const singleBarrelGeo = lathePart([
      [0, 0.012],
      [-0.06, 0.012],
      [-0.07, 0.0095],
      [-0.55, 0.0095],
      [-0.56, 0.011]
    ], 14);
    const tipGeo = lathePart([
      [-0.555, 0.0115],
      [-0.580, 0.0125],
      [-0.605, 0.0115],
      [-0.615, 0.0125],
      [-0.625, 0.008]
    ], 14);

    const radius = 0.038;
    for (let b = 0; b < 6; b++) {
      const ang = (b / 6) * Math.PI * 2;
      const bx = Math.cos(ang) * radius;
      const by = Math.sin(ang) * radius;
      const bMesh = new THREE.Mesh(singleBarrelGeo, steelMat);
      bMesh.position.set(bx, by, 0);
      const tMesh = new THREE.Mesh(tipGeo, heatMat);
      tMesh.position.set(bx, by, 0);
      barrelCluster.add(bMesh, tMesh);
    }

    // 3 Chamfered Torus Barrel Clamp Collars
    for (const cz of [-0.14, -0.36, -0.54]) {
      const clampOuter = new THREE.Mesh(new THREE.TorusGeometry(0.044, 0.011, 12, 28), darkMat);
      clampOuter.position.set(0, 0, cz);
      const clampCore = new THREE.Mesh(new THREE.CylinderGeometry(0.022, 0.022, 0.024, 16), mainMat);
      clampCore.rotation.x = Math.PI / 2;
      clampCore.position.set(0, 0, cz);
      barrelCluster.add(clampOuter, clampCore);
    }

    addGlowHalo(gunGroup, glowTex, 0xff7a18, 0, -0.01, -0.75, 0.16, 0.45);

    const updateVulcanSmoke = addWeaponSmokeVFX(gunGroup, smokeTex, {
      count: 26,
      emitters: [
        { pos: [0, -0.01, -0.76], spread: [0.055, 0.055, 0.02], dir: [0, 0.055, -0.10], color: 0xfb923c },
        { pos: [-0.078, -0.01, -0.04], spread: [0.01, 0.02, 0.08], dir: [-0.05, 0.02, 0.01], color: 0xffb347 },
        { pos: [0.078, -0.01, -0.04], spread: [0.01, 0.02, 0.08], dir: [0.05, 0.02, 0.01], color: 0xf97316 }
      ],
      baseSize: 0.095,
      sizeVar: 0.045,
      speed: 0.38,
      turbulence: 0.018,
      opacity: 0.21,
      fireOpacityBoost: 0.30,
      fireSpeedBoost: 1.9,
      fireSpreadBoost: 2.2
    });

    const updateVulcanSparks = addWeaponParticleVFX(gunGroup, sparkTex, {
      count: 30,
      emitters: [
        { pos: [0, -0.01, -0.77], spread: [0.06, 0.06, 0.02], mode: 0, dir: [0, 0.045, -0.14], color: 0xffb74d, size: 0.022 },
        { pos: [0, -0.01, -0.77], spread: [0.06, 0.06, 0.02], mode: 0, dir: [0, 0.025, -0.18], color: 0xff5722, size: 0.018 }
      ],
      speed: 0.95,
      opacity: 0.72,
      fireOpacityBoost: 0.55
    });

    addReflexOptic(gunGroup, mainParts, darkParts, accentParts, 0xfb923c, 'standard', glowTex);

    let spinSpeed = 1.2;
    let barrelHeat = 0;
    animHooks.push((elapsed, dt, fireImpulse, viewportHalfH) => {
      const targetSpeed = 1.2 + fireImpulse * 24.0;
      spinSpeed = THREE.MathUtils.lerp(spinSpeed, targetSpeed, Math.min(1, dt * 8));
      barrelCluster.rotation.z += dt * spinSpeed;
      barrelHeat = THREE.MathUtils.damp(barrelHeat, fireImpulse, 3.5, dt);
      barrelCluster.position.x = Math.sin(elapsed * 58) * 0.0014 * barrelHeat;
      barrelCluster.position.y = -0.01 + Math.cos(elapsed * 64) * 0.0012 * barrelHeat;
      heatMat.emissiveIntensity = 0.9 + barrelHeat * 4.5;
      updateVulcanSmoke(elapsed, Math.max(fireImpulse, barrelHeat * 0.75), viewportHalfH);
      updateVulcanSparks(elapsed, Math.max(fireImpulse, barrelHeat * 0.7), viewportHalfH);
    });
  }

  // =========================================================================
  // 5. BLIGHT-X BIO-SPORE (True Sculpted Organic Chitin + Sinew Curves + Curved Horn Jaws!)
  // =========================================================================
  else if (def.id === 'bio-venom') {
    const bioGreen = addNeonEmissiveMat(0x86efac, 0x22ff11, 3.4);
    const bioFluidMat = new THREE.MeshStandardMaterial({
      color: 0x39ff14,
      emissive: 0x16a34a,
      emissiveIntensity: 2.2,
      transparent: true,
      opacity: 0.72,
      roughness: 0.08,
      metalness: 0.08
    });
    const sporeOrbMat = addNeonEmissiveMat(0xd9f99d, 0x4ade80, 4.0);

    // Organic sculpted chitin carapace (Lofted curved profile — zero flat side slabs!)
    const carapaceGeo = loftedHull([
      { z: 0.36, y: -0.034, rx: 0.014, ry: 0.044, pow: 2.0 },
      { z: 0.24, y: -0.012, rx: 0.018, ry: 0.028, pow: 1.9 },
      { z: 0.12, y: 0.008, rx: 0.028, ry: 0.036, pow: 2.0 },
      { z: 0.00, y: 0.014, rx: 0.033, ry: 0.040, pow: 2.0 },
      { z: -0.10, y: 0.015, rx: 0.036, ry: 0.042, pow: 2.0 },
      { z: -0.15, y: 0.012, rx: 0.026, ry: 0.032, pow: 2.0 }
    ], 28);
    pushPart(mainParts, carapaceGeo);
    carapaceGeo.dispose();

    // Front flared organic head cradle forward of the mutagen sac
    const noseCowl = loftedHull([
      { z: -0.31, y: 0.008, rx: 0.024, ry: 0.028, pow: 2.0 },
      { z: -0.37, y: 0.008, rx: 0.034, ry: 0.038, pow: 2.0 },
      { z: -0.44, y: 0.008, rx: 0.028, ry: 0.031, pow: 2.0 }
    ], 26);
    pushPart(mainParts, noseCowl);
    noseCowl.dispose();

    // Curved Sinuous Organic Bio-Grip (Tapered curved horn/tendon instead of cylinder stick!)
    const bioGrip = taperedCurveTube([
      new THREE.Vector3(0, -0.015, 0.068),
      new THREE.Vector3(0, -0.055, 0.095),
      new THREE.Vector3(0, -0.095, 0.115),
      new THREE.Vector3(0, -0.122, 0.105)
    ], 20, 14, (t) => 0.018 - Math.sin(t * Math.PI) * 0.003);
    pushPart(polyParts, bioGrip);
    bioGrip.dispose();

    // Flowing organic lower bone-tendon strut connecting grip heel up into shoulder stock
    const tendonStrut = taperedCurveTube([
      new THREE.Vector3(0, -0.112, 0.110),
      new THREE.Vector3(0, -0.088, 0.215),
      new THREE.Vector3(0, -0.046, 0.345)
    ], 20, 12, (t) => 0.012 + Math.sin(t * Math.PI) * 0.004);
    pushPart(polyParts, tendonStrut);
    tendonStrut.dispose();

    // Sculpted dorsal chitin ridge plates along spine
    for (let k = 0; k < 5; k++) {
      const ridge = taperedCurveTube([
        new THREE.Vector3(0, 0.040, 0.18 - k * 0.065),
        new THREE.Vector3(0, 0.056, 0.16 - k * 0.065),
        new THREE.Vector3(0, 0.038, 0.135 - k * 0.065)
      ], 10, 10, (t) => (1 - t * 0.4) * 0.007);
      pushPart(polyParts, ridge);
      ridge.dispose();
    }

    // Lathe-turned Organic Mutagen Sac Ampoule nested inside magPivot for tactical extraction!
    magPivot = new THREE.Group();
    const sacGeo = lathePart([
      [-0.12, 0.012],
      [-0.14, 0.030],
      [-0.18, 0.036],
      [-0.23, 0.038],
      [-0.28, 0.035],
      [-0.32, 0.026],
      [-0.34, 0.012]
    ], 24);
    const tankGlass = new THREE.Mesh(sacGeo, bioFluidMat);
    tankGlass.position.set(0, 0.008, 0);
    magPivot.add(tankGlass);
    gunGroup.add(magPivot);

    handCfg = {
      supportPos: [-0.034, -0.016, -0.25],
      gripPos: [0, -0.056, 0.092],
      magGrabPos: [-0.022, -0.026, -0.23],
      boltPos: [-0.038, 0.016, -0.08],
      reloadMode: 'mag',
      magAxis: [0, -1, 0]
    };

    // 4 Organic Ribcage Bone-Arches curving around the glowing fluid ampoule
    const ribs = [];
    for (let r = 0; r < 4; r++) {
      const zR = -0.15 - r * 0.048;
      const ribGeo = taperedCurveTube([
        new THREE.Vector3(-0.026, -0.028, zR),
        new THREE.Vector3(-0.042, 0.008, zR - 0.008),
        new THREE.Vector3(0.0, 0.046, zR - 0.012),
        new THREE.Vector3(0.042, 0.008, zR - 0.008),
        new THREE.Vector3(0.026, -0.028, zR)
      ], 20, 10, (t) => 0.0045 + Math.sin(t * Math.PI) * 0.003);
      const rib = new THREE.Mesh(ribGeo, mainMat);
      gunGroup.add(rib);
      ribs.push(rib);
    }

    // 6 Floating Glowing Spore Orbs inside the Bio-Sac
    const spores = [];
    for (let s = 0; s < 6; s++) {
      const orb = new THREE.Mesh(new THREE.SphereGeometry(0.0075 + (s % 3) * 0.0028, 12, 12), sporeOrbMat);
      const sz = -0.16 - (s / 5) * 0.14;
      orb.position.set(Math.sin(s * 2.1) * 0.015, 0.008 + Math.cos(s * 1.7) * 0.014, sz);
      gunGroup.add(orb);
      spores.push({ orb, baseZ: sz, phase: s * 1.15 });
    }

    // Sinuous Glowing Bioluminescent Vein Conduits wrapping along flanks
    for (const side of [-1, 1]) {
      const veinGeo = taperedCurveTube([
        new THREE.Vector3(side * 0.026, 0.005, 0.06),
        new THREE.Vector3(side * 0.036, 0.020, -0.06),
        new THREE.Vector3(side * 0.030, 0.026, -0.22),
        new THREE.Vector3(side * 0.033, 0.012, -0.36)
      ], 24, 8, (t) => 0.0032 - t * 0.0012);
      gunGroup.add(new THREE.Mesh(veinGeo, bioGreen));
    }

    // 3 Curved Swept Alien Horn Mandible Jaws around muzzle (curved TubeGeometry fangs!)
    const curvedFangGeo = taperedCurveTube([
      new THREE.Vector3(0, 0, 0),
      new THREE.Vector3(0, 0.018, -0.075),
      new THREE.Vector3(0, 0.011, -0.155),
      new THREE.Vector3(0, -0.010, -0.215)
    ], 20, 12, (t) => Math.max(0.0022, (1 - t) * 0.0135));

    // 3 Curved Horn Mandibles at 60°, 180°, 300° so the top sightline stays 100% clear even when flaring!
    const jaws = [Math.PI / 3, Math.PI, -Math.PI / 3].map((roll) => {
      const rx = -Math.sin(roll);
      const ry = Math.cos(roll);
      const pivot = new THREE.Group();
      pivot.position.set(rx * 0.024, 0.008 + ry * 0.024, -0.42);
      pivot.rotation.z = roll;
      const fangWrap = new THREE.Group();
      const fang = new THREE.Mesh(curvedFangGeo, mainMat);
      const tipGlow = new THREE.Mesh(new THREE.SphereGeometry(0.005, 10, 10), bioGreen);
      tipGlow.position.set(0, -0.010, -0.215);
      fangWrap.add(fang, tipGlow);
      pivot.add(fangWrap);
      gunGroup.add(pivot);
      return { fangWrap };
    });

    // Wide-window Bio-Eye Sight with razor-sharp emerald micro-dot at OPTIC_CENTER_Y
    const eyePedestal = loftedHull([
      { z: OPTIC_CENTER_Z + 0.024, y: 0.054, rx: 0.014, ry: 0.008, pow: 2.0 },
      { z: OPTIC_CENTER_Z, y: 0.058, rx: 0.020, ry: 0.010, pow: 2.0 },
      { z: OPTIC_CENTER_Z - 0.024, y: 0.054, rx: 0.014, ry: 0.008, pow: 2.0 }
    ], 20);
    pushPart(mainParts, eyePedestal);
    eyePedestal.dispose();
    const eyeRing = new THREE.Mesh(new THREE.TorusGeometry(0.027, 0.0018, 10, 32), mainMat);
    eyeRing.position.set(0, OPTIC_CENTER_Y, OPTIC_CENTER_Z);
    const bioPupil = new THREE.Mesh(new THREE.SphereGeometry(0.00052, 8, 8), bioGreen);
    bioPupil.position.set(0, OPTIC_CENTER_Y, OPTIC_CENTER_Z - 0.004);
    const bioRetRing = new THREE.Mesh(
      new THREE.RingGeometry(0.0092, 0.00975, 32),
      new THREE.MeshBasicMaterial({ color: 0x4ade80, side: THREE.DoubleSide, transparent: true, opacity: 0.5 })
    );
    bioRetRing.position.set(0, OPTIC_CENTER_Y, OPTIC_CENTER_Z - 0.004);
    gunGroup.add(eyeRing, bioPupil, bioRetRing);

    addGlowHalo(gunGroup, glowTex, 0x39ff14, 0, 0.008, -0.22, 0.16, 0.55);
    addGlowHalo(gunGroup, glowTex, 0x4ade80, 0, 0.008, -0.58, 0.14, 0.50);

    const updateBioSmoke = addWeaponSmokeVFX(gunGroup, smokeTex, {
      count: 26,
      emitters: [
        { pos: [-0.036, -0.010, -0.22], spread: [0.01, 0.016, 0.11], dir: [-0.036, -0.022, 0.0], color: 0x39ff14 },
        { pos: [0.036, -0.010, -0.22], spread: [0.01, 0.016, 0.11], dir: [0.036, -0.022, 0.0], color: 0x4ade80 },
        { pos: [0, -0.010, -0.54], spread: [0.028, 0.022, 0.06], dir: [0, -0.018, -0.065], color: 0xa3e635 }
      ],
      baseSize: 0.088,
      sizeVar: 0.038,
      speed: 0.30,
      turbulence: 0.018,
      opacity: 0.22,
      fireOpacityBoost: 0.28,
      fireSpeedBoost: 1.5
    });

    const updateBioSpores = addWeaponParticleVFX(gunGroup, sparkTex, {
      count: 32,
      emitters: [
        { pos: [0, -0.004, -0.23], spread: [0.055, 0.032, 0.14], mode: 3, dir: [0, 0.018, -0.02], color: 0x4ade80, size: 0.021 },
        { pos: [0, 0.002, -0.54], spread: [0.045, 0.036, 0.07], mode: 3, dir: [0, -0.01, -0.09], color: 0xd9f99d, size: 0.023 }
      ],
      speed: 0.42,
      opacity: 0.82,
      fireOpacityBoost: 0.40
    });

    animHooks.push((elapsed, _dt, fireImpulse, viewportHalfH) => {
      const breath = Math.sin(elapsed * 3.4);
      for (let i = 0; i < ribs.length; i++) {
        ribs[i].scale.setScalar(1.0 + Math.sin(elapsed * 3.4 - i * 0.55) * 0.045 + fireImpulse * 0.12);
      }
      tankGlass.scale.set(
        1.0 + Math.sin(elapsed * 4.2) * 0.04 + fireImpulse * 0.09,
        1.0 + Math.cos(elapsed * 4.2) * 0.04 + fireImpulse * 0.09,
        1.0
      );
      for (const sp of spores) {
        sp.orb.position.y = 0.008 + Math.sin(elapsed * 3.8 + sp.phase) * 0.017;
        sp.orb.position.x = Math.cos(elapsed * 2.9 + sp.phase) * 0.015;
      }
      const flare = 0.07 + breath * 0.04 + fireImpulse * 0.38;
      for (const j of jaws) {
        j.fangWrap.rotation.x = flare;
      }
      bioPupil.scale.setScalar(1.0 + fireImpulse * 0.9);
      bioGreen.emissiveIntensity = 2.6 + breath * 0.5 + fireImpulse * 4.0;
      bioFluidMat.emissiveIntensity = 1.9 + breath * 0.4 + fireImpulse * 3.2;
      updateBioSmoke(elapsed, fireImpulse, viewportHalfH);
      updateBioSpores(elapsed, fireImpulse, viewportHalfH);
    });
  }

  // =========================================================================
  // 6. HYPERION NEON RAIL-LANCE (Tapered White-Titanium Aero-Rails + Traveling Plasma Coils!)
  // =========================================================================
  else if (def.id === 'cyber-rail') {
    const railBlue = addNeonEmissiveMat(0x7dd3fc, 0x00f5ff, 3.4);
    const railIndigo = addNeonEmissiveMat(0xa5b4fc, 0x6366f1, 2.8);

    // Sculpted white-titanium rear aero-chassis
    const chGeo = loftedHull([
      { z: 0.15, y: 0.010, rx: 0.018, ry: 0.026, topPow: 3.6, botPow: 2.6 },
      { z: 0.06, y: 0.010, rx: 0.025, ry: 0.036, topPow: 3.8, botPow: 3.0 },
      { z: -0.10, y: 0.010, rx: 0.025, ry: 0.036, topPow: 3.8, botPow: 3.0 },
      { z: -0.16, y: 0.008, rx: 0.021, ry: 0.032, topPow: 3.4, botPow: 2.6 }
    ], 24);
    pushPart(mainParts, chGeo);
    chGeo.dispose();

    addErgonomicGrip(polyParts, darkParts, steelParts, 0, -0.018, 0.085, 0.042);

    // Beveled angled energy capacitor magazine inside magPivot
    magPivot = new THREE.Group();
    const capMag = chamferedBox(0.030, 0.115, 0.056, 0.006, 3);
    const capMagMesh = new THREE.Mesh(capMag, darkMat);
    capMagMesh.position.set(0, -0.078, -0.075);
    capMagMesh.rotation.x = -0.24;
    magPivot.add(capMagMesh);
    gunGroup.add(magPivot);

    handCfg = {
      supportPos: [-0.026, -0.016, -0.29],
      gripPos: [0, -0.044, 0.105],
      magGrabPos: [-0.016, -0.088, -0.082],
      boltPos: [-0.034, 0.022, -0.06],
      reloadMode: 'mag',
      magAxis: [0, -Math.cos(0.24), -Math.sin(0.24)]
    };

    // Swept open skeleton cyber stock
    const stTop = taperedCurveTube([
      new THREE.Vector3(0, 0.022, 0.14),
      new THREE.Vector3(0, 0.024, 0.25),
      new THREE.Vector3(0, 0.018, 0.36)
    ], 16, 10, () => [0.015, 0.011]);
    const stBot = taperedCurveTube([
      new THREE.Vector3(0, -0.010, 0.14),
      new THREE.Vector3(0, -0.042, 0.25),
      new THREE.Vector3(0, -0.065, 0.36)
    ], 16, 10, () => [0.012, 0.009]);
    pushPart(mainParts, stTop);
    pushPart(darkParts, stBot);
    stTop.dispose();
    stBot.dispose();

    const butt = chamferedBox(0.036, 0.105, 0.022, 0.006, 3);
    pushPart(polyParts, butt, 0, -0.024, 0.368);
    butt.dispose();

    // Tapered Sculpted Upper & Lower Accelerator Rail Blades (unmerged so they split-recoil electromagnetically on shot!)
    const upperRail = loftedHull([
      { z: -0.15, y: 0.036, rx: 0.021, ry: 0.010, pow: 3.4 },
      { z: -0.45, y: 0.035, rx: 0.019, ry: 0.009, pow: 3.2 },
      { z: -0.78, y: 0.033, rx: 0.013, ry: 0.007, pow: 2.8 }
    ], 22);
    const lowerRail = loftedHull([
      { z: -0.15, y: -0.022, rx: 0.021, ry: 0.011, pow: 3.4 },
      { z: -0.45, y: -0.021, rx: 0.018, ry: 0.010, pow: 3.2 },
      { z: -0.76, y: -0.019, rx: 0.012, ry: 0.008, pow: 2.8 }
    ], 22);
    const upperRailMesh = new THREE.Mesh(upperRail, mainMat);
    const lowerRailMesh = new THREE.Mesh(lowerRail, darkMat);
    gunGroup.add(upperRailMesh, lowerRailMesh);

    // Swept Neon Side Light Strips attached to upper blade so they recoil together
    for (const side of [-1, 1]) {
      const stripGeo = taperedCurveTube([
        new THREE.Vector3(side * 0.021, 0.036, -0.16),
        new THREE.Vector3(side * 0.019, 0.035, -0.45),
        new THREE.Vector3(side * 0.013, 0.033, -0.76)
      ], 18, 8, () => 0.0028);
      upperRailMesh.add(new THREE.Mesh(stripGeo, railBlue));
    }

    // Lathe-turned Plasma Arc Core Rod
    const arcGeo = lathePart([
      [-0.16, 0.009],
      [-0.18, 0.006],
      [-0.76, 0.0055],
      [-0.78, 0.008],
      [-0.80, 0.003]
    ], 16);
    const arcRod = new THREE.Mesh(arcGeo, railBlue);
    arcRod.position.set(0, 0.007, 0);
    gunGroup.add(arcRod);

    // 5 Sculpted Accelerator Ring Coils
    const ringCoils = [];
    for (let k = 0; k < 5; k++) {
      const coilMat = railIndigo.clone();
      const ring = new THREE.Mesh(new THREE.TorusGeometry(0.025, 0.0040, 12, 28), coilMat);
      ring.position.set(0, 0.007, -0.22 - k * 0.125);
      gunGroup.add(ring);
      ringCoils.push({ ring, mat: coilMat, idx: k });
    }

    addGlowHalo(gunGroup, glowTex, 0x00f5ff, 0, 0.007, -0.46, 0.22, 0.58);
    addGlowHalo(gunGroup, glowTex, 0x00f5ff, 0, 0.007, -0.78, 0.16, 0.68);

    const updateRailSmoke = addWeaponSmokeVFX(gunGroup, smokeTex, {
      count: 24,
      emitters: [
        { pos: [0, 0.007, -0.38], spread: [0.018, 0.014, 0.22], dir: [0.025, 0.012, -0.07], color: 0x00f5ff },
        { pos: [0, 0.007, -0.62], spread: [0.018, 0.014, 0.18], dir: [-0.025, 0.012, -0.08], color: 0x818cf8 },
        { pos: [0, 0.007, -0.79], spread: [0.016, 0.016, 0.02], dir: [0, 0.016, -0.14], color: 0x38bdf8 }
      ],
      baseSize: 0.078,
      sizeVar: 0.036,
      speed: 0.48,
      turbulence: 0.013,
      opacity: 0.20,
      fireOpacityBoost: 0.30,
      fireSpeedBoost: 2.1
    });

    const updateRailStream = addWeaponParticleVFX(gunGroup, sparkTex, {
      count: 34,
      emitters: [
        { pos: [0, 0.007, -0.19], spread: [0.026, 0.020, 0.04], mode: 2, dir: [0, 0, -0.63], color: 0x38bdf8, size: 0.021 },
        { pos: [0, 0.007, -0.19], spread: [0.022, 0.018, 0.04], mode: 2, dir: [0, 0, -0.64], color: 0xa5b4fc, size: 0.018 }
      ],
      speed: 1.35,
      opacity: 0.88,
      fireOpacityBoost: 0.45
    });

    addReflexOptic(gunGroup, mainParts, darkParts, accentParts, 0x00f5ff, 'cyber', glowTex);

    animHooks.push((elapsed, _dt, fireImpulse, viewportHalfH) => {
      for (const c of ringCoils) {
        const wave = Math.sin(elapsed * 9.0 - c.idx * 1.15) * 0.5 + 0.5;
        c.mat.emissiveIntensity = 1.2 + wave * 2.6 + fireImpulse * 4.5;
        c.ring.scale.setScalar(1.0 + wave * 0.08 + fireImpulse * 0.18);
      }
      upperRailMesh.position.y = fireImpulse * 0.0055;
      lowerRailMesh.position.y = -fireImpulse * 0.0055;
      arcRod.scale.set(1.0 + fireImpulse * 0.45, 1.0 + fireImpulse * 0.45, 1.0);
      railBlue.emissiveIntensity = 2.6 + Math.sin(elapsed * 8) * 0.4 + fireImpulse * 4.2;
      updateRailSmoke(elapsed, fireImpulse, viewportHalfH);
      updateRailStream(elapsed, fireImpulse, viewportHalfH);
    });
  }

  // =========================================================================
  // 7. SOLARIS-IX PLASMA CANNON (Sculpted Aero-Cowl + Star Core + Swept Airfoil Wings!)
  // =========================================================================
  else if (def.id === 'inferno-hydra') {
    const plasmaMag = addNeonEmissiveMat(0xf5d0fe, 0xd946ef, 3.4);
    const plasmaOrange = addNeonEmissiveMat(0xfdba74, 0xf97316, 3.0);

    // Sculpted wide dual-reactor curved hull transitioning cleanly into rear thumbhole stock!
    const hullGeo = loftedHull([
      { z: 0.36, y: -0.032, rx: 0.018, ry: 0.048, pow: 2.4 },
      { z: 0.24, y: -0.012, rx: 0.022, ry: 0.032, pow: 2.4 },
      { z: 0.14, y: 0.012, rx: 0.030, ry: 0.036, topPow: 3.0, botPow: 2.6 },
      { z: 0.00, y: 0.014, rx: 0.036, ry: 0.042, topPow: 3.2, botPow: 2.8 },
      { z: -0.16, y: 0.012, rx: 0.038, ry: 0.044, topPow: 3.0, botPow: 2.6 },
      { z: -0.24, y: 0.008, rx: 0.028, ry: 0.032, pow: 2.4 }
    ], 28);
    pushPart(mainParts, hullGeo);
    hullGeo.dispose();

    addErgonomicGrip(polyParts, darkParts, steelParts, 0, -0.022, 0.085, 0.044);

    // Curved thumbhole strut & rounded fusion battery cell
    const strut = taperedCurveTube([
      new THREE.Vector3(0, -0.105, 0.125),
      new THREE.Vector3(0, -0.095, 0.24),
      new THREE.Vector3(0, -0.068, 0.355)
    ], 16, 10, () => [0.011, 0.012]);
    pushPart(darkParts, strut);
    strut.dispose();

    magPivot = new THREE.Group();
    const cellMag = chamferedBox(0.036, 0.11, 0.064, 0.008, 3);
    const cellMagMesh = new THREE.Mesh(cellMag, darkMat);
    cellMagMesh.position.set(0, -0.075, -0.095);
    cellMagMesh.rotation.x = -0.18;
    magPivot.add(cellMagMesh);
    gunGroup.add(magPivot);

    handCfg = {
      supportPos: [-0.032, -0.022, -0.28],
      gripPos: [0, -0.050, 0.105],
      magGrabPos: [-0.018, -0.085, -0.10],
      boltPos: [-0.040, 0.016, -0.12],
      reloadMode: 'mag',
      magAxis: [0, -Math.cos(0.18), -Math.sin(0.18)]
    };

    // Sculpted lower plasma cradle
    const cradle = loftedHull([
      { z: -0.24, y: -0.028, rx: 0.028, ry: 0.012, pow: 3.0 },
      { z: -0.45, y: -0.028, rx: 0.026, ry: 0.011, pow: 2.8 },
      { z: -0.62, y: -0.024, rx: 0.016, ry: 0.008, pow: 2.4 }
    ], 22);
    pushPart(darkParts, cradle);
    cradle.dispose();

    // Glowing micro-star plasma core & lathe-turned stepped emitter nozzle
    const plasmaCore = new THREE.Mesh(new THREE.SphereGeometry(0.025, 22, 18), plasmaMag);
    plasmaCore.position.set(0, 0.006, -0.34);
    gunGroup.add(plasmaCore);

    const beamGeo = lathePart([
      [-0.34, 0.018],
      [-0.38, 0.013],
      [-0.63, 0.011],
      [-0.65, 0.015],
      [-0.67, 0.008]
    ], 20);
    const beamTube = new THREE.Mesh(beamGeo, plasmaOrange);
    beamTube.position.set(0, 0.006, 0);
    gunGroup.add(beamTube);

    // Dual Counter-Rotating Orbital Gimbal Rings
    const orb1 = new THREE.Mesh(new THREE.TorusGeometry(0.043, 0.0042, 12, 32), plasmaMag);
    const orb2 = new THREE.Mesh(new THREE.TorusGeometry(0.053, 0.0038, 12, 32), plasmaOrange);
    orb1.position.set(0, 0.006, -0.34);
    orb2.position.set(0, 0.006, -0.34);
    gunGroup.add(orb1, orb2);

    // 4 Swept Curved Aerodynamic Radiator Wings (extruded scimitar airfoils, NOT rectangular boxes!)
    const wingShape = new THREE.Shape();
    wingShape.moveTo(0.28, -0.010);
    wingShape.quadraticCurveTo(0.45, -0.016, 0.62, -0.006);
    wingShape.lineTo(0.65, 0.006);
    wingShape.quadraticCurveTo(0.46, 0.022, 0.29, 0.016);
    wingShape.closePath();
    const sharedWingGeo = extrudeSideProfile(wingShape, 0.011, 0.003, 3, 14);

    const wings = [
      { dirX: -1, dirY: 0.45, baseX: -0.038, baseY: 0.020, roll: 0.35 },
      { dirX: 1, dirY: 0.45, baseX: 0.038, baseY: 0.020, roll: -0.35 },
      { dirX: -1, dirY: -0.65, baseX: -0.036, baseY: -0.016, roll: -0.45 },
      { dirX: 1, dirY: -0.65, baseX: 0.036, baseY: -0.016, roll: 0.45 }
    ].map((w) => {
      const mesh = new THREE.Mesh(sharedWingGeo, mainMat);
      const neonEdgeGeo = taperedCurveTube([
        new THREE.Vector3(0, 0.014, -0.29),
        new THREE.Vector3(0, 0.019, -0.46),
        new THREE.Vector3(0, 0.006, -0.63)
      ], 14, 8, () => 0.0026);
      mesh.add(new THREE.Mesh(neonEdgeGeo, plasmaOrange));
      mesh.position.set(w.baseX, w.baseY, 0);
      mesh.rotation.z = w.roll;
      gunGroup.add(mesh);
      return { mesh, ...w };
    });

    addGlowHalo(gunGroup, glowTex, 0xe879f9, 0, 0.006, -0.34, 0.24, 0.82);
    addGlowHalo(gunGroup, glowTex, 0xf97316, 0, 0.006, -0.65, 0.18, 0.7);

    const updateHydraSmoke = addWeaponSmokeVFX(gunGroup, smokeTex, {
      count: 28,
      emitters: [
        { pos: [0, 0.006, -0.34], spread: [0.036, 0.030, 0.05], dir: [0, 0.022, -0.06], color: 0xe879f9 },
        { pos: [-0.048, 0.006, -0.45], spread: [0.012, 0.016, 0.10], dir: [-0.055, 0.010, -0.05], color: 0xf97316 },
        { pos: [0.048, 0.006, -0.45], spread: [0.012, 0.016, 0.10], dir: [0.055, 0.010, -0.05], color: 0xf43f5e }
      ],
      baseSize: 0.095,
      sizeVar: 0.042,
      speed: 0.40,
      turbulence: 0.018,
      opacity: 0.23,
      fireOpacityBoost: 0.30,
      fireSpeedBoost: 1.85
    });

    const updateHydraFlares = addWeaponParticleVFX(gunGroup, sparkTex, {
      count: 36,
      emitters: [
        { pos: [0, 0.006, -0.34], spread: [0.01, 0.01, 0.01], mode: 1, radius: 0.052, zSpread: 0.030, color: 0xf472b6, size: 0.024 },
        { pos: [0, 0.006, -0.34], spread: [0.01, 0.01, 0.01], mode: 1, radius: 0.062, zSpread: 0.032, color: 0xfb923c, size: 0.021 },
        { pos: [0, 0.006, -0.35], spread: [0.018, 0.018, 0.02], mode: 2, dir: [0, 0, -0.34], color: 0xfde047, size: 0.019 }
      ],
      speed: 1.05,
      opacity: 0.86,
      fireOpacityBoost: 0.45
    });

    addReflexOptic(gunGroup, mainParts, darkParts, accentParts, 0xe879f9, 'cyber', glowTex);

    animHooks.push((elapsed, _dt, fireImpulse, viewportHalfH) => {
      const boost = 1 + fireImpulse * 5.0;
      orb1.rotation.set(elapsed * 2.5 * boost, elapsed * 1.8, 0.4);
      orb2.rotation.set(-elapsed * 1.9, elapsed * 2.9 * boost, -0.5);
      plasmaCore.scale.setScalar(1.0 + Math.sin(elapsed * 6) * 0.12 + fireImpulse * 0.38);
      for (let i = 0; i < wings.length; i++) {
        const w = wings[i];
        const idleBreath = Math.sin(elapsed * 3.4 + i * 0.7) * 0.025;
        w.mesh.position.x = w.baseX + w.dirX * (fireImpulse * 0.022 + idleBreath * 0.06);
        w.mesh.position.y = w.baseY + w.dirY * (fireImpulse * 0.016 + idleBreath * 0.05);
        w.mesh.rotation.z = w.roll + w.dirX * (-fireImpulse * 0.28 - idleBreath * 0.6);
      }
      plasmaMag.emissiveIntensity = 2.8 + Math.sin(elapsed * 5) * 0.4 + fireImpulse * 4.0;
      plasmaOrange.emissiveIntensity = 2.4 + Math.cos(elapsed * 7) * 0.4 + fireImpulse * 3.8;
      updateHydraSmoke(elapsed, fireImpulse, viewportHalfH);
      updateHydraFlares(elapsed, fireImpulse, viewportHalfH);
    });
  }

  // =========================================================================
  // 8. AETHERION ETERNAL (3D Sculpted Crystalline Armor + Aurelian Filigree + Sun-Orb + Flame Scythe!)
  // =========================================================================
  else if (def.id === 'eternal-aether') {
    const aurGold = addNeonEmissiveMat(0xfef08a, 0xf59e0b, 3.6);
    const aurSun = addNeonEmissiveMat(0xffffff, 0xfbbf24, 4.4);
    const aurCyan = addNeonEmissiveMat(0xa5f3fc, 0x06b6d4, 2.8);

    // Sculpted obsidian mechanical inner receiver & rail chassis
    const innerCore = loftedHull([
      { z: 0.17, y: 0.006, rx: 0.017, ry: 0.024, pow: 2.4 },
      { z: 0.03, y: 0.008, rx: 0.023, ry: 0.030, pow: 2.8 },
      { z: -0.15, y: 0.008, rx: 0.022, ry: 0.028, pow: 2.8 },
      { z: -0.45, y: 0.006, rx: 0.016, ry: 0.020, pow: 2.4 },
      { z: -0.68, y: 0.006, rx: 0.010, ry: 0.013, pow: 2.2 }
    ], 24);
    pushPart(darkParts, innerCore);
    innerCore.dispose();

    // Sculpted 3D Angular Crystalline Armor Shrouds wrapping chassis (true 3D faceted loft, zero flat cardboard!)
    const armorBody = loftedHull([
      { z: 0.16, y: 0.014, rx: 0.022, ry: 0.020, pow: 1.35 },
      { z: 0.04, y: 0.016, rx: 0.030, ry: 0.028, pow: 1.45 },
      { z: -0.10, y: 0.014, rx: 0.032, ry: 0.027, pow: 1.4 },
      { z: -0.26, y: 0.012, rx: 0.027, ry: 0.022, pow: 1.35 },
      { z: -0.50, y: 0.010, rx: 0.021, ry: 0.017, pow: 1.3 }
    ], 24);
    pushPart(mainParts, armorBody);
    armorBody.dispose();

    // Swept 3D Angled Side Armor Wing-Fins (sculpted 3D tapered ribs hugging body!)
    for (const side of [-1, 1]) {
      const upperRib = taperedCurveTube([
        new THREE.Vector3(side * 0.028, 0.020, 0.12),
        new THREE.Vector3(side * 0.036, 0.024, -0.08),
        new THREE.Vector3(side * 0.032, 0.016, -0.34),
        new THREE.Vector3(side * 0.020, 0.008, -0.64)
      ], 22, 8, (t) => [0.0065 * (1.1 - t * 0.65), 0.013 * (1.1 - t * 0.6)]);
      const lowerRib = taperedCurveTube([
        new THREE.Vector3(side * 0.022, -0.006, 0.05),
        new THREE.Vector3(side * 0.031, -0.014, -0.18),
        new THREE.Vector3(side * 0.024, -0.010, -0.46)
      ], 18, 8, (t) => [0.0055 * (1.0 - t * 0.6), 0.010 * (1.0 - t * 0.5)]);
      pushPart(mainParts, upperRib);
      pushPart(darkParts, lowerRib);
      upperRib.dispose();
      lowerRib.dispose();

      // Recessed molten gold light strip along flank
      const goldTrim = taperedCurveTube([
        new THREE.Vector3(side * 0.033, 0.014, 0.04),
        new THREE.Vector3(side * 0.030, 0.010, -0.26),
        new THREE.Vector3(side * 0.022, 0.006, -0.58)
      ], 18, 8, (t) => 0.0024 * (1.0 - t * 0.35));
      gunGroup.add(new THREE.Mesh(goldTrim, aurGold));
    }

    // 6 Sculpted 3D Tapered Crystal Dorsal Spires (true 3D curved blades, kept <= y=0.048 ahead of optic!)
    for (let k = 0; k < 6; k++) {
      const bz = -0.25 - k * 0.068;
      const sc = 1.0 - k * 0.085;
      const spireGeo = taperedCurveTube([
        new THREE.Vector3(0, 0.022, bz - 0.015 * sc),
        new THREE.Vector3(0, 0.036 + 0.008 * sc, bz + 0.016 * sc),
        new THREE.Vector3(0, 0.045 + 0.009 * sc, bz + 0.042 * sc)
      ], 10, 6, (t) => [0.0055 * (1.0 - t * 0.85) * sc, 0.009 * (1.0 - t * 0.8) * sc]);
      pushPart(k % 2 === 0 ? mainParts : accentParts, spireGeo);
      spireGeo.dispose();
    }

    addErgonomicGrip(polyParts, darkParts, steelParts, 0, -0.018, 0.086, 0.044);

    // Sculpted 3D Curved Faceted Energy Magazine with glowing gold core conduits inside magPivot
    magPivot = new THREE.Group();
    const etMagGeo = taperedCurveTube([
      new THREE.Vector3(0, -0.018, -0.075),
      new THREE.Vector3(0, -0.095, -0.094),
      new THREE.Vector3(0, -0.175, -0.128)
    ], 16, 10, (t) => [0.0135 * (1.0 - t * 0.12), 0.028 * (1.0 - t * 0.15)]);
    const magClaw = taperedCurveTube([
      new THREE.Vector3(0, -0.160, -0.122),
      new THREE.Vector3(0, -0.192, -0.145),
      new THREE.Vector3(0, -0.178, -0.105)
    ], 10, 8, (t) => [0.016 * (1.0 - t * 0.45), 0.012]);
    magPivot.add(new THREE.Mesh(etMagGeo, darkMat), new THREE.Mesh(magClaw, mainMat));
    for (const side of [-1, 1]) {
      const magVein = taperedCurveTube([
        new THREE.Vector3(side * 0.013, -0.036, -0.080),
        new THREE.Vector3(side * 0.013, -0.102, -0.098),
        new THREE.Vector3(side * 0.012, -0.156, -0.120)
      ], 12, 6, () => 0.0022);
      magPivot.add(new THREE.Mesh(magVein, aurGold));
    }
    gunGroup.add(magPivot);

    handCfg = {
      supportPos: [-0.032, -0.008, -0.26],
      gripPos: [0, -0.046, 0.106],
      magGrabPos: [-0.016, -0.112, -0.105],
      boltPos: [-0.038, 0.020, -0.13],
      reloadMode: 'mag',
      magAxis: [0, -0.94, -0.34]
    };

    // 3D Sculpted Multi-Arc Skeletal Aurelian Stock (true 3D curved struts, zero flat plank cutout!)
    const stTopArc = taperedCurveTube([
      new THREE.Vector3(0, 0.022, 0.15),
      new THREE.Vector3(0, 0.032, 0.27),
      new THREE.Vector3(0, 0.056, 0.41)
    ], 18, 10, (t) => [0.011 * (1.0 - t * 0.65), 0.014 * (1.0 - t * 0.55)]);
    const stMidArc = taperedCurveTube([
      new THREE.Vector3(0, 0.004, 0.15),
      new THREE.Vector3(0, -0.018, 0.28),
      new THREE.Vector3(0, -0.038, 0.37)
    ], 16, 10, (t) => [0.010, 0.012 * (1.0 - t * 0.4)]);
    const stLowClaw = taperedCurveTube([
      new THREE.Vector3(0, -0.028, 0.13),
      new THREE.Vector3(0, -0.082, 0.24),
      new THREE.Vector3(0, -0.132, 0.41)
    ], 18, 10, (t) => [0.009 * (1.0 - t * 0.68), 0.012 * (1.0 - t * 0.6)]);
    const stButtSpine = taperedCurveTube([
      new THREE.Vector3(0, 0.048, 0.39),
      new THREE.Vector3(0, -0.024, 0.365),
      new THREE.Vector3(0, -0.118, 0.395)
    ], 16, 10, () => [0.013, 0.011]);
    pushPart(mainParts, stTopArc);
    pushPart(darkParts, stMidArc);
    pushPart(darkParts, stLowClaw);
    pushPart(mainParts, stButtSpine);
    stTopArc.dispose();
    stMidArc.dispose();
    stLowClaw.dispose();
    stButtSpine.dispose();

    const stGoldCore = taperedCurveTube([
      new THREE.Vector3(0, 0.028, 0.37),
      new THREE.Vector3(0, -0.024, 0.35),
      new THREE.Vector3(0, -0.095, 0.38)
    ], 14, 6, () => 0.0028);
    gunGroup.add(new THREE.Mesh(stGoldCore, aurGold));

    // Blazing Sun-Singularity Reactor Core near mid-receiver (z = -0.15)
    const reactorZ = -0.15;
    const blackHole = new THREE.Mesh(
      new THREE.SphereGeometry(0.022, 24, 20),
      new THREE.MeshBasicMaterial({ color: 0x020617 })
    );
    blackHole.position.set(0, 0.010, reactorZ);
    gunGroup.add(blackHole);

    const haloMat = aurGold.clone();
    haloMat.transparent = true;
    haloMat.opacity = 0.65;
    const coreHalo = new THREE.Mesh(new THREE.SphereGeometry(0.031, 24, 20), haloMat);
    coreHalo.position.set(0, 0.010, reactorZ);
    gunGroup.add(coreHalo);

    // 8 Sharp 3D Golden Sunburst Spikes + Dual Counter-Rotating Gyro Rings around Reactor
    const sunRingGroup = new THREE.Group();
    sunRingGroup.position.set(0, 0.010, reactorZ);
    const sunSpikeGeo = new THREE.ConeGeometry(0.0045, 0.022, 4);
    for (let p = 0; p < 8; p++) {
      const ang = (p / 8) * Math.PI * 2;
      const pm = new THREE.Mesh(sunSpikeGeo, aurSun);
      pm.position.set(Math.cos(ang) * 0.036, Math.sin(ang) * 0.036, 0);
      pm.rotation.z = ang - Math.PI / 2;
      sunRingGroup.add(pm);
    }
    gunGroup.add(sunRingGroup);

    const gyroRings = [];
    for (let g = 0; g < 2; g++) {
      const rMesh = new THREE.Mesh(
        new THREE.TorusGeometry(0.044 + g * 0.009, 0.0028, 10, 36),
        g === 0 ? aurGold : aurCyan
      );
      rMesh.position.set(0, 0.010, reactorZ);
      gunGroup.add(rMesh);
      gyroRings.push(rMesh);
    }

    // Exposed Blazing Molten-Gold Energy Lance Barrel (z = -0.18 .. -0.78)
    const lanceGeo = lathePart([
      [-0.78, 0.0],
      [-0.76, 0.004],
      [-0.70, 0.010],
      [-0.64, 0.007],
      [-0.20, 0.009],
      [-0.18, 0.012],
      [-0.17, 0.0]
    ], 18);
    const beam = new THREE.Mesh(lanceGeo, aurSun);
    beam.position.set(0, 0.006, 0);
    gunGroup.add(beam);

    // Split Articulated 3D Metallic Barrel Shroud Blades (flare magnetically on fire!)
    const barrelProngs = [-1, 1].map((side) => {
      const pWrap = new THREE.Group();
      const bladeGeo = loftedHull([
        { z: -0.24, y: 0.008, rx: 0.006, ry: 0.016, pow: 1.5 },
        { z: -0.48, y: 0.008, rx: 0.008, ry: 0.014, pow: 1.4 },
        { z: -0.68, y: 0.007, rx: 0.005, ry: 0.009, pow: 1.3 },
        { z: -0.76, y: 0.006, rx: 0.001, ry: 0.002, pow: 1.2 }
      ], 16);
      const bladeMesh = new THREE.Mesh(bladeGeo, mainMat);
      const stripGeo = taperedCurveTube([
        new THREE.Vector3(side * 0.005, 0.012, -0.26),
        new THREE.Vector3(side * 0.007, 0.010, -0.52),
        new THREE.Vector3(side * 0.002, 0.006, -0.73)
      ], 14, 6, () => 0.0022);
      pWrap.add(bladeMesh, new THREE.Mesh(stripGeo, aurGold));
      pWrap.position.set(side * 0.025, 0, 0);
      gunGroup.add(pWrap);
      return { mesh: pWrap, dirX: side };
    });

    // SIGNATURE FLOATING 3D UNDER-BARREL GOLDEN SCYTHE + ANIMATED PLASMA BLADE VEIL!
    const scytheGroup = new THREE.Group();
    const scytheSpine = taperedCurveTube([
      new THREE.Vector3(0, -0.052, -0.21),
      new THREE.Vector3(0, -0.072, -0.44),
      new THREE.Vector3(0, -0.088, -0.66),
      new THREE.Vector3(0, -0.068, -0.87)
    ], 24, 10, (t) => [0.0075 * (1.0 - t * 0.65), 0.011 * (1.0 - t * 0.55)]);
    const scytheClaw = taperedCurveTube([
      new THREE.Vector3(0, -0.064, -0.35),
      new THREE.Vector3(0, -0.098, -0.42),
      new THREE.Vector3(0, -0.088, -0.55)
    ], 12, 8, (t) => [0.0055, 0.009 * (1.0 - t * 0.5)]);
    scytheGroup.add(new THREE.Mesh(scytheSpine, darkMat), new THREE.Mesh(scytheClaw, mainMat));

    const scytheVeil = createEnergyVeilMesh(
      [
        new THREE.Vector3(0, -0.068, -0.36),
        new THREE.Vector3(0, -0.086, -0.56),
        new THREE.Vector3(0, -0.072, -0.84)
      ],
      [
        new THREE.Vector3(0, -0.105, -0.40),
        new THREE.Vector3(0, -0.132, -0.62),
        new THREE.Vector3(0, -0.082, -0.89)
      ],
      24,
      6,
      { colorCore: 0xffffff, colorEdge: 0xf59e0b, speed: 4.5, opacity: 0.92, camber: 0.0 }
    );
    scytheGroup.add(scytheVeil.mesh);
    gunGroup.add(scytheGroup);

    // Hexagonal Celestial Gold Muzzle Crown
    const crownRing = new THREE.Mesh(new THREE.TorusGeometry(0.036, 0.0026, 10, 6), aurGold);
    crownRing.position.set(0, 0.006, -0.68);
    gunGroup.add(crownRing);

    addGlowHalo(gunGroup, glowTex, 0xfbbf24, 0, 0.010, reactorZ, 0.25, 0.85);
    addGlowHalo(gunGroup, glowTex, 0xfde047, 0, -0.095, -0.64, 0.22, 0.55);
    addGlowHalo(gunGroup, glowTex, 0x22d3ee, 0, 0.006, -0.74, 0.16, 0.52);

    const updateAetherMist = addWeaponSmokeVFX(gunGroup, smokeTex, {
      count: 32,
      emitters: [
        { pos: [0, 0.010, reactorZ], spread: [0.032, 0.026, 0.04], dir: [0, 0.018, 0.06], color: 0xfbbf24 },
        { pos: [0, -0.092, -0.64], spread: [0.022, 0.018, 0.20], dir: [0, -0.012, 0.12], color: 0xf97316 },
        { pos: [0, 0.006, -0.72], spread: [0.028, 0.024, 0.03], dir: [0, 0.012, -0.08], color: 0x38bdf8 }
      ],
      baseSize: 0.095,
      sizeVar: 0.044,
      speed: 0.42,
      turbulence: 0.018,
      opacity: 0.24,
      fireOpacityBoost: 0.30,
      fireSpeedBoost: 1.85
    });

    const updateAetherStardust = addWeaponParticleVFX(gunGroup, sparkTex, {
      count: 46,
      emitters: [
        { pos: [0, 0.010, reactorZ], spread: [0.008, 0.008, 0.008], mode: 1, radius: 0.056, zSpread: 0.028, color: 0xfef08a, size: 0.025 },
        { pos: [0, 0.010, reactorZ], spread: [0.008, 0.008, 0.008], mode: 1, radius: 0.068, zSpread: 0.034, color: 0x67e8f9, size: 0.021 },
        { pos: [0, 0.006, -0.22], spread: [0.018, 0.016, 0.02], mode: 2, dir: [0, 0, -0.56], color: 0xfbbf24, size: 0.020 },
        { pos: [0, -0.092, -0.78], spread: [0.014, 0.016, 0.10], mode: 0, dir: [0, 0.018, 0.18], color: 0xfde047, size: 0.019 }
      ],
      speed: 0.98,
      opacity: 0.92,
      fireOpacityBoost: 0.45
    });

    const opticRes = addReflexOptic(gunGroup, mainParts, darkParts, accentParts, 0xfbbf24, 'eternal', glowTex);

    animHooks.push((elapsed, _dt, fireImpulse, viewportHalfH) => {
      const hover = Math.sin(elapsed * 3.0) * 0.004;
      scytheGroup.position.y = hover - fireImpulse * 0.006;
      scytheGroup.position.z = -fireImpulse * 0.035;
      scytheVeil.update(elapsed, fireImpulse);

      for (const p of barrelProngs) {
        p.mesh.position.x = p.dirX * (0.025 + hover * 0.4 + fireImpulse * 0.016);
      }

      const boost = 1 + fireImpulse * 5.2;
      sunRingGroup.rotation.z = elapsed * 1.4 * boost;
      sunRingGroup.rotation.y = Math.sin(elapsed * 1.6) * 0.25;
      gyroRings[0].rotation.set(elapsed * 2.4 * boost, elapsed * 1.5, 0.4);
      gyroRings[1].rotation.set(-elapsed * 1.8, elapsed * 2.9 * boost, -0.5);

      crownRing.position.z = -0.68 + Math.sin(elapsed * 2.8) * 0.005 - fireImpulse * 0.015;
      crownRing.rotation.z = -elapsed * (2.0 + fireImpulse * 6.5);
      crownRing.scale.setScalar(1.0 + fireImpulse * 0.30);

      blackHole.scale.setScalar(1.0 + Math.sin(elapsed * 4.2) * 0.07 + fireImpulse * 0.25);
      coreHalo.scale.setScalar(1.0 + Math.sin(elapsed * 5.5) * 0.14 + fireImpulse * 0.45);
      mainMat.emissiveIntensity = 1.35 + Math.sin(elapsed * 4.0) * 0.2 + fireImpulse * 1.4;
      aurGold.emissiveIntensity = 2.8 + Math.sin(elapsed * 6.5) * 0.5 + fireImpulse * 4.2;
      aurSun.emissiveIntensity = 3.6 + Math.cos(elapsed * 7.5) * 0.6 + fireImpulse * 4.8;
      aurCyan.emissiveIntensity = 2.2 + Math.sin(elapsed * 5.0) * 0.4 + fireImpulse * 3.2;

      if (opticRes.outerHolo) {
        opticRes.outerHolo.rotation.z = elapsed * 0.95;
      }
      updateAetherMist(elapsed, fireImpulse, viewportHalfH);
      updateAetherStardust(elapsed, fireImpulse, viewportHalfH);
    });
  }

  // =========================================================================
  // 9. THUNDERSTRIKE ETERNAL (Celestial Storm Rifle: Platinum-Gold Armor, Split V-Stock, Plasma Core & 3D Lightning!)
  // =========================================================================
  else if (def.id === 'eternal-draconis') {
    const stormCyan = addNeonEmissiveMat(0xe0f7ff, 0x00e5ff, 4.0);
    const stormWhite = addNeonEmissiveMat(0xffffff, 0x7dd3fc, 4.8);
    const stormGold = addNeonEmissiveMat(0xfef08a, 0xf59e0b, 3.2);

    // 1. Deep Obsidian Mechanical Core Chassis (high-contrast foundation under platinum & gold plates)
    const coreChassis = loftedHull([
      { z: 0.17, y: 0.006, rx: 0.017, ry: 0.025, pow: 2.2 },
      { z: 0.04, y: 0.008, rx: 0.024, ry: 0.033, pow: 2.6 },
      { z: -0.14, y: 0.008, rx: 0.023, ry: 0.031, pow: 2.6 },
      { z: -0.38, y: 0.007, rx: 0.017, ry: 0.022, pow: 2.2 },
      { z: -0.72, y: 0.006, rx: 0.010, ry: 0.014, pow: 2.0 }
    ], 24);
    pushPart(darkParts, coreChassis);
    coreChassis.dispose();

    // 2. Sculpted Platinum-Silver Sleek Aero Upper Canopy & Spearhead Shroud (z = 0.15 .. -0.80)
    const platinumBody = loftedHull([
      { z: 0.16, y: 0.018, rx: 0.020, ry: 0.016, pow: 1.45 },
      { z: 0.02, y: 0.022, rx: 0.026, ry: 0.019, pow: 1.45 },
      { z: -0.16, y: 0.021, rx: 0.028, ry: 0.020, pow: 1.40 },
      { z: -0.34, y: 0.016, rx: 0.026, ry: 0.018, pow: 1.35 },
      { z: -0.58, y: 0.012, rx: 0.020, ry: 0.014, pow: 1.35 },
      { z: -0.74, y: 0.008, rx: 0.011, ry: 0.009, pow: 1.25 },
      { z: -0.82, y: 0.006, rx: 0.002, ry: 0.003, pow: 1.2 }
    ], 22);
    pushPart(mainParts, platinumBody);
    platinumBody.dispose();

    // 3. Overlapping Sculpted Champagne-Gold Diamond Armor Plates wrapping central storm receiver
    const goldReceiver = loftedHull([
      { z: 0.08, y: 0.006, rx: 0.025, ry: 0.026, pow: 1.35 },
      { z: -0.02, y: 0.004, rx: 0.036, ry: 0.032, pow: 1.32 },
      { z: -0.12, y: 0.004, rx: 0.035, ry: 0.030, pow: 1.32 },
      { z: -0.22, y: 0.005, rx: 0.022, ry: 0.020, pow: 1.35 }
    ], 20);
    pushPart(accentParts, goldReceiver);
    goldReceiver.dispose();

    // Sharp Flared Gold & Platinum Shoulder Chevrons + Swept Storm Crown Fins (clear of central optic sightline!)
    for (const side of [-1, 1]) {
      // Swept gold shoulder chevron wing
      const goldFin = taperedCurveTube([
        new THREE.Vector3(side * 0.028, -0.010, -0.18),
        new THREE.Vector3(side * 0.044, 0.012, -0.06),
        new THREE.Vector3(side * 0.040, 0.044, 0.06),
        new THREE.Vector3(side * 0.026, 0.064, 0.14)
      ], 18, 8, (t) => [0.0055 * (1.1 - t * 0.65), 0.014 * (1.0 - t * 0.65)]);
      pushPart(accentParts, goldFin);
      goldFin.dispose();

      // Swept platinum outer armor blade hugging forend
      const platFlank = taperedCurveTube([
        new THREE.Vector3(side * 0.032, 0.014, 0.02),
        new THREE.Vector3(side * 0.036, 0.010, -0.22),
        new THREE.Vector3(side * 0.028, 0.006, -0.48),
        new THREE.Vector3(side * 0.015, 0.006, -0.74)
      ], 22, 8, (t) => [0.005 * (1.1 - t * 0.65), 0.012 * (1.1 - t * 0.65)]);
      pushPart(mainParts, platFlank);
      platFlank.dispose();

      // Swept high silver-gold storm-crest wing tips beside/behind optic (|x| >= 0.028 keeps ADS crystal clear)
      const crestSpike = taperedCurveTube([
        new THREE.Vector3(side * 0.029, 0.036, -0.05),
        new THREE.Vector3(side * 0.034, 0.068, 0.00),
        new THREE.Vector3(side * 0.030, 0.088, 0.07)
      ], 12, 6, (t) => [0.004 * (1.0 - t * 0.78), 0.010 * (1.0 - t * 0.78)]);
      pushPart(mainParts, crestSpike);
      crestSpike.dispose();

      // Swept upper plasma energy conduit arch curving gracefully down to forward spearhead
      const conduitArch = taperedCurveTube([
        new THREE.Vector3(side * 0.022, 0.032, -0.14),
        new THREE.Vector3(side * 0.027, 0.044, -0.34),
        new THREE.Vector3(side * 0.022, 0.024, -0.56),
        new THREE.Vector3(side * 0.012, 0.008, -0.72)
      ], 20, 8, (t) => 0.0038 * (1.0 - t * 0.35));
      pushPart(mainParts, conduitArch);
      conduitArch.dispose();

      // Electric cyan glow seam tracing the barrel flank
      const cyanTrim = taperedCurveTube([
        new THREE.Vector3(side * 0.028, 0.008, -0.14),
        new THREE.Vector3(side * 0.025, 0.007, -0.44),
        new THREE.Vector3(side * 0.013, 0.006, -0.75)
      ], 18, 6, (t) => 0.0024 * (1.0 - t * 0.35));
      gunGroup.add(new THREE.Mesh(cyanTrim, stormCyan));
    }

    // 4. Blazing Cyan Storm Core Orb + Swirling Halo Wing-Plumes (center receiver z = -0.08)
    const stormCoreZ = -0.08;
    const stormOrb = new THREE.Mesh(new THREE.SphereGeometry(0.025, 22, 18), stormWhite);
    stormOrb.position.set(0, 0.010, stormCoreZ);
    gunGroup.add(stormOrb);

    const stormRingA = new THREE.Mesh(new THREE.TorusGeometry(0.039, 0.0026, 10, 32), stormCyan);
    const stormRingB = new THREE.Mesh(new THREE.TorusGeometry(0.048, 0.0022, 10, 32), stormGold);
    stormRingA.position.set(0, 0.010, stormCoreZ);
    stormRingB.position.set(0, 0.010, stormCoreZ);
    gunGroup.add(stormRingA, stormRingB);

    // Sweeping translucent glowing cyan plasma wing-plumes streaming diagonally back from storm core
    const plumeVeils = [-1, 1].map((side) => {
      const pv = createEnergyVeilMesh(
        [
          new THREE.Vector3(side * 0.022, 0.018, -0.14),
          new THREE.Vector3(side * 0.034, 0.036, 0.02),
          new THREE.Vector3(side * 0.026, 0.048, 0.22)
        ],
        [
          new THREE.Vector3(side * 0.032, 0.012, -0.08),
          new THREE.Vector3(side * 0.056, 0.062, 0.10),
          new THREE.Vector3(side * 0.040, 0.082, 0.32)
        ],
        22,
        6,
        { colorCore: 0xffffff, colorEdge: 0x00d8ff, speed: 4.8, opacity: 0.78, camber: 0.006 }
      );
      gunGroup.add(pv.mesh);
      return pv;
    });

    // 5. Twin Angled Ventral Grip + Forward-Canted Gold & Obsidian Storm-Cell Magazine (Signature V-Stance!)
    addErgonomicGrip(polyParts, accentParts, steelParts, 0, -0.022, 0.095, 0.044);

    // Forward-canted sculpted storm-cell magazine inside magPivot
    magPivot = new THREE.Group();
    const stormMag = taperedCurveTube([
      new THREE.Vector3(0, -0.020, -0.045),
      new THREE.Vector3(0, -0.088, -0.082),
      new THREE.Vector3(0, -0.155, -0.125)
    ], 14, 10, (t) => [0.0135 * (1.0 - t * 0.14), 0.026 * (1.0 - t * 0.16)]);
    const magGoldFrame = taperedCurveTube([
      new THREE.Vector3(0, -0.028, -0.068),
      new THREE.Vector3(0, -0.148, -0.142),
      new THREE.Vector3(0, -0.165, -0.112)
    ], 12, 8, (t) => [0.0155 * (1.0 - t * 0.25), 0.010]);
    magPivot.add(new THREE.Mesh(stormMag, darkMat), new THREE.Mesh(magGoldFrame, accentMat));
    for (const side of [-1, 1]) {
      const magVein = taperedCurveTube([
        new THREE.Vector3(side * 0.013, -0.036, -0.054),
        new THREE.Vector3(side * 0.012, -0.132, -0.116)
      ], 10, 6, () => 0.0022);
      magPivot.add(new THREE.Mesh(magVein, stormCyan));
    }
    gunGroup.add(magPivot);

    handCfg = {
      supportPos: [-0.032, -0.008, -0.28],
      gripPos: [0, -0.050, 0.114],
      magGrabPos: [-0.016, -0.105, -0.095],
      boltPos: [-0.038, 0.024, -0.08],
      reloadMode: 'mag',
      magAxis: [0, -0.86, -0.51]
    };

    // 6. Signature Split Swallowtail V-Pronged Platinum Stock + Crackling Storm Matrix Core!
    const stockTopProng = taperedCurveTube([
      new THREE.Vector3(0, 0.024, 0.15),
      new THREE.Vector3(0, 0.032, 0.30),
      new THREE.Vector3(0, 0.056, 0.47)
    ], 18, 10, (t) => [0.014 * (1.0 - t * 0.65), 0.016 * (1.0 - t * 0.55)]);
    const stockBotProng = taperedCurveTube([
      new THREE.Vector3(0, -0.012, 0.15),
      new THREE.Vector3(0, -0.026, 0.30),
      new THREE.Vector3(0, -0.052, 0.46)
    ], 18, 10, (t) => [0.013 * (1.0 - t * 0.60), 0.015 * (1.0 - t * 0.50)]);
    const stockInnerBrace = taperedCurveTube([
      new THREE.Vector3(0, 0.022, 0.19),
      new THREE.Vector3(0, 0.002, 0.27),
      new THREE.Vector3(0, -0.018, 0.19)
    ], 12, 8, () => [0.011, 0.008]);
    pushPart(mainParts, stockTopProng);
    pushPart(mainParts, stockBotProng);
    pushPart(accentParts, stockInnerBrace);
    stockTopProng.dispose();
    stockBotProng.dispose();
    stockInnerBrace.dispose();

    // Glowing electric cyan plasma energy veil suspended inside the open swallowtail stock gap
    const stockEnergyVeil = createEnergyVeilMesh(
      [
        new THREE.Vector3(0, 0.012, 0.22),
        new THREE.Vector3(0, 0.026, 0.33),
        new THREE.Vector3(0, 0.044, 0.44)
      ],
      [
        new THREE.Vector3(0, -0.006, 0.22),
        new THREE.Vector3(0, -0.020, 0.33),
        new THREE.Vector3(0, -0.040, 0.43)
      ],
      20,
      6,
      { colorCore: 0xffffff, colorEdge: 0x00e5ff, speed: 5.5, opacity: 0.90, camber: 0.0 }
    );
    gunGroup.add(stockEnergyVeil.mesh);

    // 7. Exposed Central Plasma Accelerator Rod + Floating Champagne-Gold Under-Barrel Lance Blade!
    const plasmaRodGeo = lathePart([
      [-0.80, 0.0],
      [-0.78, 0.0045],
      [-0.70, 0.0085],
      [-0.22, 0.0085],
      [-0.18, 0.0]
    ], 16);
    const plasmaRod = new THREE.Mesh(plasmaRodGeo, stormWhite);
    plasmaRod.position.set(0, 0.006, 0);
    gunGroup.add(plasmaRod);

    // Floating Champagne-Gold Under-Barrel Spear-Lance (open charged air gap underneath silver nose!)
    const lanceGroup = new THREE.Group();
    const goldLanceBlade = loftedHull([
      { z: -0.26, y: -0.036, rx: 0.018, ry: 0.011, pow: 1.4 },
      { z: -0.46, y: -0.042, rx: 0.015, ry: 0.010, pow: 1.35 },
      { z: -0.66, y: -0.036, rx: 0.010, ry: 0.008, pow: 1.3 },
      { z: -0.78, y: -0.022, rx: 0.002, ry: 0.003, pow: 1.2 }
    ], 16);
    const lanceGoldMesh = new THREE.Mesh(goldLanceBlade, accentMat);
    const lanceStrut = taperedCurveTube([
      new THREE.Vector3(0, -0.012, -0.28),
      new THREE.Vector3(0, -0.036, -0.35),
      new THREE.Vector3(0, -0.034, -0.58)
    ], 14, 8, (t) => [0.006, 0.010 * (1.0 - t * 0.45)]);
    lanceGroup.add(lanceGoldMesh, new THREE.Mesh(lanceStrut, darkMat));

    // Crackling plasma energy veil suspended in the split gap between silver barrel & gold under-lance
    const barrelVeil = createEnergyVeilMesh(
      [
        new THREE.Vector3(0, -0.004, -0.34),
        new THREE.Vector3(0, -0.006, -0.56),
        new THREE.Vector3(0, 0.002, -0.77)
      ],
      [
        new THREE.Vector3(0, -0.034, -0.36),
        new THREE.Vector3(0, -0.036, -0.58),
        new THREE.Vector3(0, -0.018, -0.77)
      ],
      22,
      6,
      { colorCore: 0xffffff, colorEdge: 0x38bdf8, speed: 6.0, opacity: 0.88, camber: 0.0 }
    );
    lanceGroup.add(barrelVeil.mesh);
    gunGroup.add(lanceGroup);

    // 8. Real Animated 3D Jagged Lightning Arcs (Electric Cyan + Golden Amber Crown Arcs in 1 Draw Call!)
    const updateLightningArcs = createLightningArcSystem(gunGroup, [
      // Signature high-voltage golden-amber lightning arc arching over rear stock to crown
      {
        start: new THREE.Vector3(0.012, 0.048, 0.42),
        end: new THREE.Vector3(-0.018, 0.054, 0.08),
        archY: 0.072,
        archX: 0.025,
        amp: 0.032,
        width: 0.0075,
        colorCore: 0xffffff,
        colorGlow: 0xfbbf24,
        flickerSpeed: 6.4
      },
      // Secondary cyan arc across the split swallowtail stock gap
      {
        start: new THREE.Vector3(0, 0.042, 0.43),
        end: new THREE.Vector3(0, -0.038, 0.41),
        archZ: -0.05,
        amp: 0.022,
        width: 0.0085,
        colorCore: 0xffffff,
        colorGlow: 0x00e5ff,
        flickerSpeed: 9.2
      },
      {
        start: new THREE.Vector3(0, 0.022, 0.26),
        end: new THREE.Vector3(0, -0.024, 0.40),
        amp: 0.018,
        width: 0.007,
        colorCore: 0xe0f7ff,
        colorGlow: 0x38bdf8,
        flickerSpeed: 11.4
      },
      // Left & right side lightning arcs crackling from storm core out to barrel crown
      {
        start: new THREE.Vector3(-0.036, 0.022, -0.04),
        end: new THREE.Vector3(-0.024, 0.018, -0.44),
        archX: -0.028,
        archY: 0.026,
        amp: 0.024,
        width: 0.008,
        colorCore: 0xffffff,
        colorGlow: 0x00e5ff,
        flickerSpeed: 8.8
      },
      {
        start: new THREE.Vector3(0.036, 0.022, -0.04),
        end: new THREE.Vector3(0.024, 0.018, -0.44),
        archX: 0.028,
        archY: 0.026,
        amp: 0.024,
        width: 0.008,
        colorCore: 0xffffff,
        colorGlow: 0x00e5ff,
        flickerSpeed: 10.1
      },
      // Forward muzzle spearhead lightning crackling between silver tip and gold under-lance
      {
        start: new THREE.Vector3(0.012, 0.012, -0.46),
        end: new THREE.Vector3(-0.010, 0.008, -0.78),
        archY: 0.022,
        amp: 0.020,
        width: 0.008,
        colorCore: 0xffffff,
        colorGlow: 0x38bdf8,
        flickerSpeed: 12.6
      },
      {
        start: new THREE.Vector3(0, -0.034, -0.48),
        end: new THREE.Vector3(0, 0.006, -0.80),
        archY: -0.014,
        amp: 0.018,
        width: 0.0075,
        colorCore: 0xffffff,
        colorGlow: 0x00f5ff,
        flickerSpeed: 13.8
      }
    ]);

    addGlowHalo(gunGroup, glowTex, 0x00e5ff, 0, 0.012, stormCoreZ, 0.28, 0.90);
    addGlowHalo(gunGroup, glowTex, 0x38bdf8, 0, 0.006, 0.34, 0.22, 0.72);
    addGlowHalo(gunGroup, glowTex, 0x7dd3fc, 0, 0.006, -0.76, 0.20, 0.72);

    const updateThunderSmoke = addWeaponSmokeVFX(gunGroup, smokeTex, {
      count: 32,
      emitters: [
        { pos: [0, 0.010, stormCoreZ], spread: [0.038, 0.028, 0.06], dir: [0, 0.022, 0.10], color: 0x00e5ff },
        { pos: [0, 0.004, 0.34], spread: [0.022, 0.034, 0.08], dir: [0, 0.016, 0.12], color: 0x38bdf8 },
        { pos: [0, 0.006, -0.74], spread: [0.026, 0.022, 0.04], dir: [0, 0.014, -0.10], color: 0x7dd3fc }
      ],
      baseSize: 0.095,
      sizeVar: 0.042,
      speed: 0.44,
      turbulence: 0.018,
      opacity: 0.22,
      fireOpacityBoost: 0.30,
      fireSpeedBoost: 1.9
    });

    const updateThunderSparks = addWeaponParticleVFX(gunGroup, sparkTex, {
      count: 48,
      emitters: [
        { pos: [0, 0.010, stormCoreZ], spread: [0.01, 0.01, 0.01], mode: 1, radius: 0.056, zSpread: 0.032, color: 0x7dd3fc, size: 0.024 },
        { pos: [0, 0.010, stormCoreZ], spread: [0.01, 0.01, 0.01], mode: 1, radius: 0.068, zSpread: 0.038, color: 0xfef08a, size: 0.020 },
        { pos: [0, 0.006, -0.20], spread: [0.022, 0.018, 0.03], mode: 2, dir: [0, 0, -0.58], color: 0x38e8ff, size: 0.021 },
        { pos: [0, 0.004, 0.32], spread: [0.020, 0.032, 0.08], mode: 3, dir: [0, 0.018, 0.08], color: 0xe0f7ff, size: 0.019 }
      ],
      speed: 1.12,
      opacity: 0.92,
      fireOpacityBoost: 0.45
    });

    const opticRes = addReflexOptic(gunGroup, mainParts, darkParts, accentParts, 0x38e8ff, 'eternal', glowTex);

    animHooks.push((elapsed, _dt, fireImpulse, viewportHalfH) => {
      const boost = 1 + fireImpulse * 5.2;
      stormOrb.scale.setScalar(1.0 + Math.sin(elapsed * 7.5) * 0.13 + fireImpulse * 0.42);
      stormRingA.rotation.set(elapsed * 2.6 * boost, elapsed * 1.9, 0.35);
      stormRingB.rotation.set(-elapsed * 2.1, elapsed * 3.1 * boost, -0.45);

      lanceGroup.position.y = Math.sin(elapsed * 3.4) * 0.0025 - fireImpulse * 0.005;
      lanceGroup.position.z = -fireImpulse * 0.028;

      for (const pv of plumeVeils) pv.update(elapsed, fireImpulse);
      stockEnergyVeil.update(elapsed, fireImpulse);
      barrelVeil.update(elapsed, fireImpulse);
      updateLightningArcs(elapsed, fireImpulse);

      mainMat.emissiveIntensity = 1.35 + Math.sin(elapsed * 5.0) * 0.25 + fireImpulse * 1.6;
      stormCyan.emissiveIntensity = 3.2 + Math.sin(elapsed * 9.0) * 0.65 + fireImpulse * 4.5;
      stormWhite.emissiveIntensity = 3.8 + Math.cos(elapsed * 11.0) * 0.7 + fireImpulse * 5.0;
      stormGold.emissiveIntensity = 2.6 + Math.sin(elapsed * 6.5) * 0.4 + fireImpulse * 3.5;

      if (opticRes.outerHolo) {
        opticRes.outerHolo.rotation.z = elapsed * 1.15;
      }
      updateThunderSmoke(elapsed, fireImpulse, viewportHalfH);
      updateThunderSparks(elapsed, fireImpulse, viewportHalfH);
    });
  }

  // Merge static buckets cleanly for peak FPS
  const mMain = mergeBucket(mainParts, mainMat);
  const mDark = mergeBucket(darkParts, darkMat);
  const mPoly = mergeBucket(polyParts, polyMat);
  const mSteel = mergeBucket(steelParts, steelMat);
  const mAccent = mergeBucket(accentParts, accentMat);
  if (mMain) gunGroup.add(mMain);
  if (mDark) gunGroup.add(mDark);
  if (mPoly) gunGroup.add(mPoly);
  if (mSteel) gunGroup.add(mSteel);
  if (mAccent) gunGroup.add(mAccent);

  // First-person sculpted tactical armored gloves + sleeves (gameplay view only, never in Armory!)
  const handsRig = includeHands ? createFirstPersonHands(gunGroup, tex, handCfg) : null;

  let muzzleSprite = null;
  let muzzleLight = null;
  if (muzzleTex) {
    muzzleSprite = new THREE.Sprite(
      new THREE.SpriteMaterial({
        map: muzzleTex,
        color: def.muzzleColor,
        blending: THREE.AdditiveBlending,
        transparent: true,
        depthWrite: false
      })
    );
    muzzleSprite.scale.set(0.32, 0.32, 1);
    muzzleSprite.position.set(0, 0.006, def.muzzleZ || MUZZLE_TIP_Z);
    muzzleSprite.visible = false;

    muzzleLight = new THREE.PointLight(def.muzzleColor, 0, 11);
    muzzleLight.position.set(0, 0.01, def.muzzleZ || MUZZLE_TIP_Z);
    gunGroup.add(muzzleSprite, muzzleLight);
  }

  return {
    id: def.id,
    def,
    gunGroup,
    muzzleSprite,
    muzzleLight,
    animate(elapsed, delta, fireImpulse, viewportHalfH, reloadProgress = 0) {
      for (const fn of animHooks) fn(elapsed, delta, fireImpulse, viewportHalfH);
      let handRes = null;
      if (handsRig) {
        handRes = handsRig.update(reloadProgress, lastPumpDelta, magPivot, boltRef, boltRestZ);
        lastReloadRack = handRes && reloadProgress > 0 ? (handRes.rackAmount || 0) : 0;
        if (shotgunPumpRef && reloadProgress > 0) {
          shotgunPumpRef.position.z = -0.30 + lastPumpDelta + lastReloadRack * 0.095;
        }
      }
      return handRes;
    }
  };
}
