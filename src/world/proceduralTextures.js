import * as THREE from 'three';

const textureCache = new Map();

function configureTexture(canvas, isColor = true) {
  const tex = new THREE.CanvasTexture(canvas);
  tex.wrapS = THREE.RepeatWrapping;
  tex.wrapT = THREE.RepeatWrapping;
  tex.generateMipmaps = true;
  tex.minFilter = THREE.LinearMipmapLinearFilter;
  tex.magFilter = THREE.LinearFilter;
  tex.anisotropy = 8;
  if (isColor) {
    tex.colorSpace = THREE.SRGBColorSpace;
  }
  tex.needsUpdate = true;
  return tex;
}

/**
 * Mengkloning tekstur dari cache dengan skala repeat proporsional terhadap dimensi mesh.
 * @param {THREE.CanvasTexture} baseTex
 * @param {number} repeatX
 * @param {number} repeatY
 * @returns {THREE.CanvasTexture}
 */
export function withRepeat(baseTex, repeatX = 1, repeatY = 1) {
  const tex = baseTex.clone();
  tex.repeat.set(Math.max(0.25, repeatX), Math.max(0.25, repeatY));
  tex.needsUpdate = true;
  return tex;
}

/**
 * 1. Keramik Porselen Foyer & Koridor (#eef1f5 + nat #d0d5dd + bumpMap tipis).
 * @returns {{ map: THREE.CanvasTexture, bumpMap: THREE.CanvasTexture }}
 */
export function createPorcelainTileTexture() {
  if (textureCache.has('porcelain')) {
    return textureCache.get('porcelain');
  }

  const size = 512;
  const tiles = 4;
  const step = size / tiles;

  const colorCanvas = document.createElement('canvas');
  colorCanvas.width = size;
  colorCanvas.height = size;
  const ctx = colorCanvas.getContext('2d');

  const bumpCanvas = document.createElement('canvas');
  bumpCanvas.width = size;
  bumpCanvas.height = size;
  const bctx = bumpCanvas.getContext('2d');

  bctx.fillStyle = '#ffffff';
  bctx.fillRect(0, 0, size, size);

  for (let row = 0; row < tiles; row++) {
    for (let col = 0; col < tiles; col++) {
      const shade = 236 + ((row * 3 + col * 5) % 5) - 2; // variasi sangat halus sekitar #eef1f5
      ctx.fillStyle = `rgb(${shade}, ${shade + 3}, ${shade + 7})`;
      ctx.fillRect(col * step, row * step, step, step);
    }
  }

  // Garis nat tipis abu-abu lembut (#d0d5dd) & bump gelap di nat
  ctx.strokeStyle = '#d0d5dd';
  ctx.lineWidth = 3;
  bctx.strokeStyle = '#666666';
  bctx.lineWidth = 4;

  for (let i = 0; i <= tiles; i++) {
    const p = i * step;
    ctx.beginPath();
    ctx.moveTo(p, 0);
    ctx.lineTo(p, size);
    ctx.moveTo(0, p);
    ctx.lineTo(size, p);
    ctx.stroke();

    bctx.beginPath();
    bctx.moveTo(p, 0);
    bctx.lineTo(p, size);
    bctx.moveTo(0, p);
    bctx.lineTo(size, p);
    bctx.stroke();
  }

  const result = {
    map: configureTexture(colorCanvas, true),
    bumpMap: configureTexture(bumpCanvas, false)
  };
  textureCache.set('porcelain', result);
  return result;
}

/**
 * 2. Parket Kayu Light Oak (#cfa97e - #dcb990) tersusun staggered untuk lantai kelas & fasilitas.
 * @returns {THREE.CanvasTexture}
 */
export function createWoodParquetTexture() {
  if (textureCache.has('parquet')) {
    return textureCache.get('parquet');
  }

  const size = 512;
  const rows = 8;
  const rowH = size / rows;
  const plankW = size / 2;

  const canvas = document.createElement('canvas');
  canvas.width = size;
  canvas.height = size;
  const ctx = canvas.getContext('2d');

  const tones = ['#cfa97e', '#d4b086', '#d8b48b', '#dcb990'];

  for (let r = 0; r < rows; r++) {
    const offset = (r % 2) * (plankW / 2);
    for (let c = -1; c <= 2; c++) {
      const x = c * plankW + offset;
      const y = r * rowH;
      ctx.fillStyle = tones[(r * 3 + Math.abs(c) * 2) % tones.length];
      ctx.fillRect(x, y, plankW, rowH);

      // Serat kayu halus memanjang
      ctx.strokeStyle = 'rgba(138, 96, 52, 0.14)';
      ctx.lineWidth = 1;
      for (let g = 8; g < rowH; g += 10) {
        ctx.beginPath();
        ctx.moveTo(x, y + g);
        ctx.lineTo(x + plankW, y + g + ((c + r) % 2 === 0 ? 2 : -2));
        ctx.stroke();
      }

      // Garis sambungan tipis antar papan
      ctx.strokeStyle = 'rgba(110, 76, 40, 0.35)';
      ctx.lineWidth = 2;
      ctx.strokeRect(x, y, plankW, rowH);
    }
  }

  const tex = configureTexture(canvas, true);
  textureCache.set('parquet', tex);
  return tex;
}

/**
 * 3. Plafon Grid Akustik (#f4f6f8 + grid #d8dde4 + bintik halus).
 * @returns {THREE.CanvasTexture}
 */
export function createAcousticCeilingTexture() {
  if (textureCache.has('ceiling')) {
    return textureCache.get('ceiling');
  }

  const size = 512;
  const cells = 4;
  const step = size / cells;

  const canvas = document.createElement('canvas');
  canvas.width = size;
  canvas.height = size;
  const ctx = canvas.getContext('2d');

  ctx.fillStyle = '#f4f6f8';
  ctx.fillRect(0, 0, size, size);

  // Bintik halus akustik deterministik
  ctx.fillStyle = 'rgba(148, 163, 184, 0.22)';
  for (let i = 0; i < 650; i++) {
    const sx = (i * 73) % size;
    const sy = (i * 137) % size;
    ctx.fillRect(sx, sy, 2, 2);
  }

  // Garis grid abu-abu tipis
  ctx.strokeStyle = '#d8dde4';
  ctx.lineWidth = 4;
  for (let i = 0; i <= cells; i++) {
    const p = i * step;
    ctx.beginPath();
    ctx.moveTo(p, 0);
    ctx.lineTo(p, size);
    ctx.moveTo(0, p);
    ctx.lineTo(size, p);
    ctx.stroke();
  }

  const tex = configureTexture(canvas, true);
  textureCache.set('ceiling', tex);
  return tex;
}

/**
 * 4. Dinding Plester Matte (#e2e5ea warm light gray + bumpMap bertekstur halus).
 * @returns {{ map: THREE.CanvasTexture, bumpMap: THREE.CanvasTexture }}
 */
export function createPlasterWallTexture() {
  if (textureCache.has('plaster')) {
    return textureCache.get('plaster');
  }

  const size = 256;
  const colorCanvas = document.createElement('canvas');
  colorCanvas.width = size;
  colorCanvas.height = size;
  const ctx = colorCanvas.getContext('2d');

  const bumpCanvas = document.createElement('canvas');
  bumpCanvas.width = size;
  bumpCanvas.height = size;
  const bctx = bumpCanvas.getContext('2d');

  ctx.fillStyle = '#e2e5ea';
  ctx.fillRect(0, 0, size, size);

  bctx.fillStyle = '#808080';
  bctx.fillRect(0, 0, size, size);

  for (let i = 0; i < 2400; i++) {
    const x = (i * 53 + Math.floor(i / 17) * 19) % size;
    const y = (i * 97 + Math.floor(i / 23) * 11) % size;
    const w = (i % 3) + 1;
    const isDark = i % 2 === 0;
    ctx.fillStyle = isDark ? 'rgba(100, 116, 139, 0.14)' : 'rgba(255, 255, 255, 0.22)';
    ctx.fillRect(x, y, w, w);

    bctx.fillStyle = isDark ? '#585858' : '#b2b2b2';
    bctx.fillRect(x, y, w, w);
  }

  const result = {
    map: configureTexture(colorCanvas, true),
    bumpMap: configureTexture(bumpCanvas, false)
  };
  textureCache.set('plaster', result);
  return result;
}

/**
 * 6. Dinding Aksen Bilah Kayu Vertikal (Wood Slat) warna oak hangat dengan celah bayangan gelap.
 * @returns {THREE.CanvasTexture}
 */
export function createWoodSlatTexture() {
  if (textureCache.has('woodSlat')) {
    return textureCache.get('woodSlat');
  }

  const size = 512;
  const slatCount = 16;
  const pitch = size / slatCount;
  const slatW = pitch * 0.72;

  const canvas = document.createElement('canvas');
  canvas.width = size;
  canvas.height = size;
  const ctx = canvas.getContext('2d');

  // Celah bayangan gelap di antara bilah kayu
  ctx.fillStyle = '#261e16';
  ctx.fillRect(0, 0, size, size);

  const tones = ['#cfa474', '#d6ae80', '#dfb88a', '#c99c6b'];
  for (let i = 0; i < slatCount; i++) {
    const x = i * pitch;
    ctx.fillStyle = tones[i % tones.length];
    ctx.fillRect(x, 0, slatW, size);

    // Highlight tepi kiri & bayangan tepi kanan bilah
    ctx.fillStyle = 'rgba(255, 245, 230, 0.18)';
    ctx.fillRect(x, 0, 2, size);
    ctx.fillStyle = 'rgba(60, 40, 20, 0.22)';
    ctx.fillRect(x + slatW - 2, 0, 2, size);

    // Serat vertikal halus
    ctx.strokeStyle = 'rgba(110, 74, 38, 0.15)';
    ctx.lineWidth = 1;
    for (let g = 4; g < slatW - 4; g += 6) {
      ctx.beginPath();
      ctx.moveTo(x + g, 0);
      ctx.lineTo(x + g + ((i % 2 === 0) ? 1 : -1), size);
      ctx.stroke();
    }
  }

  const tex = configureTexture(canvas, true);
  textureCache.set('woodSlat', tex);
  return tex;
}

/**
 * 5. Serat Kayu Furnitur rapat untuk meja resepsionis, meja belajar, meja kafe, dan rak buku.
 * @returns {THREE.CanvasTexture}
 */
export function createWoodGrainTexture() {
  if (textureCache.has('woodGrain')) {
    return textureCache.get('woodGrain');
  }

  const size = 256;
  const canvas = document.createElement('canvas');
  canvas.width = size;
  canvas.height = size;
  const ctx = canvas.getContext('2d');

  ctx.fillStyle = '#d6b489';
  ctx.fillRect(0, 0, size, size);

  for (let y = 0; y < size; y += 4) {
    ctx.strokeStyle = y % 12 === 0 ? 'rgba(146, 98, 48, 0.18)' : 'rgba(176, 128, 76, 0.10)';
    ctx.lineWidth = 1.5;
    ctx.beginPath();
    ctx.moveTo(0, y);
    ctx.lineTo(size, y + ((y % 8) - 4) * 0.4);
    ctx.stroke();
  }

  const tex = configureTexture(canvas, true);
  textureCache.set('woodGrain', tex);
  return tex;
}
