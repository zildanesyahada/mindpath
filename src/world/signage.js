import * as THREE from 'three';

const COLORS = {
  frame: '#1F2937',
  metalRod: '#94A3B8',
  white: '#FFFFFF',
  border: '#E5E7EB',
  textPrimary: '#1F2937',
  textSecondary: '#6B7280',
  accentDefault: '#2563EB',
  accentCompleted: '#22C55E',
  pendingPillBg: '#EFF6FF',
  pendingPillText: '#2563EB',
  completedPillBg: '#DCFCE7',
  completedPillText: '#16A34A'
};

/**
 * Menggambar persegi panjang sudut membulat pada Canvas 2D.
 */
function drawRoundedRect(ctx, x, y, width, height, radius) {
  const r = Math.min(radius, width / 2, height / 2);
  ctx.beginPath();
  ctx.moveTo(x + r, y);
  ctx.arcTo(x + width, y, x + width, y + height, r);
  ctx.arcTo(x + width, y + height, x, y + height, r);
  ctx.arcTo(x, y + height, x, y, r);
  ctx.arcTo(x, y, x + width, y, r);
  ctx.closePath();
}

/**
 * Merender tekstur Canvas 2D untuk Papan Gantung Plafon (1024x256).
 */
function renderHangingSignCanvas(ctx, config, isCompleted) {
  const W = 1024;
  const H = 256;
  const accent = isCompleted ? COLORS.accentCompleted : (config.accentColor || COLORS.accentDefault);
  const {
    code = 'C1',
    title = 'RUANGAN',
    arrow = '',
    subtitle = ''
  } = config;

  ctx.clearRect(0, 0, W, H);

  // Area kanan putih bersih
  ctx.fillStyle = COLORS.white;
  ctx.fillRect(0, 0, W, H);

  // Blok kiri berwarna Cobalt Blue / Hijau jika selesai
  const leftBlockW = 220;
  ctx.fillStyle = accent;
  ctx.fillRect(0, 0, leftBlockW, H);

  // Strip aksen tipis di sisi bawah papan
  ctx.fillStyle = accent;
  ctx.fillRect(0, H - 14, W, 14);

  // Border tipis keseluruhan
  ctx.strokeStyle = COLORS.border;
  ctx.lineWidth = 4;
  ctx.strokeRect(2, 2, W - 4, H - 4);

  // Teks kode besar putih bold di blok kiri
  ctx.fillStyle = COLORS.white;
  const codeFontSize = code.length > 3 ? 52 : 84;
  ctx.font = `800 ${codeFontSize}px "Plus Jakarta Sans", Inter, system-ui, sans-serif`;
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  ctx.fillText(code, leftBlockW / 2, H / 2);

  // Panah arah / status di sisi paling kanan
  let rightReserved = 40;
  const rightText = isCompleted ? 'SELESAI ✓' : arrow;
  if (rightText) {
    ctx.font = '700 32px "Plus Jakarta Sans", Inter, system-ui, sans-serif';
    const textWidth = ctx.measureText(rightText).width;
    const pillW = Math.max(120, textWidth + 44);
    const pillH = 64;
    const pillX = W - pillW - 36;
    const pillY = (H - 14 - pillH) / 2;

    drawRoundedRect(ctx, pillX, pillY, pillW, pillH, 12);
    ctx.fillStyle = isCompleted ? COLORS.completedPillBg : COLORS.pendingPillBg;
    ctx.fill();

    ctx.fillStyle = isCompleted ? COLORS.completedPillText : COLORS.pendingPillText;
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    ctx.fillText(rightText, pillX + pillW / 2, pillY + pillH / 2 + 1);
    rightReserved = pillW + 64;
  }

  // Nama ruangan bold gelap di area tengah-kanan
  const textX = leftBlockW + 40;
  const maxW = W - textX - rightReserved;
  ctx.textAlign = 'left';
  ctx.textBaseline = 'alphabetic';
  ctx.fillStyle = COLORS.textPrimary;
  ctx.font = '800 44px "Plus Jakarta Sans", Inter, system-ui, sans-serif';
  ctx.fillText(title.toUpperCase(), textX, subtitle ? 116 : 138, maxW);

  if (subtitle) {
    ctx.fillStyle = COLORS.textSecondary;
    ctx.font = '500 26px "Plus Jakarta Sans", Inter, system-ui, sans-serif';
    ctx.fillText(subtitle, textX, 166, maxW);
  }
}

/**
 * Merender tekstur Canvas 2D untuk Plakat Dinding Samping Pintu (512x768).
 */
function renderWallPlaqueCanvas(ctx, config, isCompleted) {
  const W = 512;
  const H = 768;
  const accent = isCompleted ? COLORS.accentCompleted : (config.accentColor || COLORS.accentDefault);
  const {
    code = 'C1',
    title = 'RUANGAN',
    riasecLabel = 'Realistic'
  } = config;

  ctx.clearRect(0, 0, W, H);

  // Latar putih bersih
  ctx.fillStyle = COLORS.white;
  ctx.fillRect(0, 0, W, H);

  // Blok aksen atas & bawah
  const bandH = 64;
  ctx.fillStyle = accent;
  ctx.fillRect(0, 0, W, bandH);
  ctx.fillRect(0, H - bandH, W, bandH);

  // Border tipis
  ctx.strokeStyle = COLORS.border;
  ctx.lineWidth = 6;
  ctx.strokeRect(3, 3, W - 6, H - 6);

  // Teks kecil di blok atas
  ctx.fillStyle = COLORS.white;
  ctx.font = '700 24px "Plus Jakarta Sans", Inter, system-ui, sans-serif';
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  ctx.fillText('MINDPATH ACADEMY', W / 2, bandH / 2);

  // Kode ruangan besar
  ctx.fillStyle = accent;
  ctx.font = '800 132px "Plus Jakarta Sans", Inter, system-ui, sans-serif';
  ctx.fillText(code, W / 2, 230);

  // Garis pemisah tipis
  ctx.fillStyle = COLORS.border;
  ctx.fillRect(72, 326, W - 144, 4);

  // Nama ruangan (wrap otomatis bila 2 baris)
  ctx.fillStyle = COLORS.textPrimary;
  ctx.font = '800 40px "Plus Jakarta Sans", Inter, system-ui, sans-serif';
  const words = title.toUpperCase().split(' ');
  if (words.length >= 2 && title.length > 13) {
    const mid = Math.ceil(words.length / 2);
    ctx.fillText(words.slice(0, mid).join(' '), W / 2, 404, W - 64);
    ctx.fillText(words.slice(mid).join(' '), W / 2, 456, W - 64);
  } else {
    ctx.fillText(title.toUpperCase(), W / 2, 426, W - 64);
  }

  // Sub-judul tipe RIASEC
  ctx.fillStyle = COLORS.textSecondary;
  ctx.font = '600 28px "Plus Jakarta Sans", Inter, system-ui, sans-serif';
  ctx.fillText(riasecLabel, W / 2, 524, W - 64);

  // Pill garis status
  const pillW = 310;
  const pillH = 68;
  const pillX = (W - pillW) / 2;
  const pillY = 588;

  drawRoundedRect(ctx, pillX, pillY, pillW, pillH, 14);
  ctx.fillStyle = isCompleted ? COLORS.completedPillBg : COLORS.pendingPillBg;
  ctx.fill();
  ctx.strokeStyle = accent;
  ctx.lineWidth = 3;
  ctx.stroke();

  ctx.fillStyle = isCompleted ? COLORS.completedPillText : COLORS.pendingPillText;
  ctx.font = '700 28px "Plus Jakarta Sans", Inter, system-ui, sans-serif';
  ctx.fillText(isCompleted ? 'SELESAI ✓' : 'BELUM SELESAI', W / 2, pillY + pillH / 2 + 2);
}

/**
 * Membuat Papan Gantung Plafon 2 sisi dengan 2 batang penggantung silinder metalik.
 * @param {object} config
 * @param {string} config.code Kode kiri (mis. "C1", "LT 2", "KELUAR")
 * @param {string} config.title Judul ruangan/arah
 * @param {string} [config.arrow] Teks panah arah di sisi kanan (mis. "LANTAI 2 →")
 * @param {string} [config.subtitle] Sub-judul opsional
 * @param {string} [config.accentColor='#2563EB'] Warna aksen default
 * @param {number} [config.width=2.6] Lebar papan dalam meter
 * @param {number} [config.height=0.65] Tinggi papan dalam meter
 * @param {number} [config.rodLength=0.85] Panjang batang penggantung ke plafon
 * @param {boolean} [config.isCompleted=false] Status awal
 * @returns {THREE.Group}
 */
export function createHangingSign(config = {}) {
  const width = config.width ?? 2.6;
  const height = config.height ?? 0.65;
  const depth = 0.08;
  const rodLength = config.rodLength ?? 0.85;
  const isCompleted = Boolean(config.isCompleted);

  const group = new THREE.Group();
  group.name = `HangingSign_${config.code || 'Wayfinding'}`;

  // Badan papan tipis persegi panjang
  const bodyMesh = new THREE.Mesh(
    new THREE.BoxGeometry(width, height, depth),
    new THREE.MeshStandardMaterial({ color: COLORS.frame, metalness: 0.45, roughness: 0.35 })
  );
  bodyMesh.castShadow = true;
  group.add(bodyMesh);

  // CanvasTexture 1024x256
  const canvas = document.createElement('canvas');
  canvas.width = 1024;
  canvas.height = 256;
  const ctx = canvas.getContext('2d');
  renderHangingSignCanvas(ctx, config, isCompleted);

  const texture = new THREE.CanvasTexture(canvas);
  texture.colorSpace = THREE.SRGBColorSpace;
  texture.minFilter = THREE.LinearFilter;
  texture.magFilter = THREE.LinearFilter;
  texture.anisotropy = 8;
  texture.needsUpdate = true;

  const faceGeo = new THREE.PlaneGeometry(width - 0.06, height - 0.06);
  const faceMat = new THREE.MeshStandardMaterial({ map: texture, roughness: 0.35, metalness: 0.05 });

  // Sisi depan & sisi belakang
  const frontFace = new THREE.Mesh(faceGeo, faceMat);
  frontFace.position.z = depth / 2 + 0.002;
  group.add(frontFace);

  const backFace = new THREE.Mesh(faceGeo, faceMat);
  backFace.position.z = -depth / 2 - 0.002;
  backFace.rotation.y = Math.PI;
  group.add(backFace);

  // 2 batang penggantung silinder metalik ke plafon
  if (rodLength > 0) {
    const rodGeo = new THREE.CylinderGeometry(0.022, 0.022, rodLength, 8);
    const rodMat = new THREE.MeshStandardMaterial({ color: COLORS.metalRod, metalness: 0.8, roughness: 0.25 });
    const rodOffsetX = width * 0.36;
    const rodY = height / 2 + rodLength / 2;

    for (const rx of [-rodOffsetX, rodOffsetX]) {
      const rod = new THREE.Mesh(rodGeo, rodMat);
      rod.position.set(rx, rodY, 0);
      group.add(rod);
    }
  }

  group.userData.signState = {
    type: 'hanging',
    config: { ...config },
    isCompleted,
    canvas,
    ctx,
    texture
  };

  return group;
}

/**
 * Membuat Plakat Dinding vertikal modern di samping pintu ruangan.
 * @param {object} config
 * @param {string} config.code Kode ruangan (mis. "C1")
 * @param {string} config.title Nama ruangan (mis. "Bengkel Teknik")
 * @param {string} [config.riasecLabel] Label tipe RIASEC (mis. "Realistic • Praktik")
 * @param {string} [config.accentColor='#2563EB'] Warna aksen default
 * @param {boolean} [config.isCompleted=false] Status awal
 * @returns {THREE.Group}
 */
export function createWallPlaque(config = {}) {
  const width = 0.72;
  const height = 1.08;
  const depth = 0.04;
  const isCompleted = Boolean(config.isCompleted);

  const group = new THREE.Group();
  group.name = `WallPlaque_${config.code || 'Room'}`;

  const frameMesh = new THREE.Mesh(
    new THREE.BoxGeometry(width, height, depth),
    new THREE.MeshStandardMaterial({ color: COLORS.frame, metalness: 0.4, roughness: 0.4 })
  );
  frameMesh.castShadow = true;
  group.add(frameMesh);

  // CanvasTexture 512x768
  const canvas = document.createElement('canvas');
  canvas.width = 512;
  canvas.height = 768;
  const ctx = canvas.getContext('2d');
  renderWallPlaqueCanvas(ctx, config, isCompleted);

  const texture = new THREE.CanvasTexture(canvas);
  texture.colorSpace = THREE.SRGBColorSpace;
  texture.minFilter = THREE.LinearFilter;
  texture.magFilter = THREE.LinearFilter;
  texture.anisotropy = 8;
  texture.needsUpdate = true;

  const faceMesh = new THREE.Mesh(
    new THREE.PlaneGeometry(width - 0.04, height - 0.04),
    new THREE.MeshStandardMaterial({ map: texture, roughness: 0.35, metalness: 0.05 })
  );
  faceMesh.position.z = depth / 2 + 0.002;
  group.add(faceMesh);

  group.userData.signState = {
    type: 'plaque',
    config: { ...config },
    isCompleted,
    canvas,
    ctx,
    texture
  };

  return group;
}

/**
 * Mengubah status papan/plakat secara dinamis (Cobalt Blue -> Hijau #22C55E + "SELESAI ✓").
 * @param {THREE.Group} signGroup
 * @param {boolean} isCompleted
 */
export function updateSignStatus(signGroup, isCompleted) {
  const state = signGroup?.userData?.signState;
  if (!state) return;

  const completed = Boolean(isCompleted);
  state.isCompleted = completed;

  if (state.type === 'hanging') {
    renderHangingSignCanvas(state.ctx, state.config, completed);
  } else {
    renderWallPlaqueCanvas(state.ctx, state.config, completed);
  }

  state.texture.needsUpdate = true;
}
