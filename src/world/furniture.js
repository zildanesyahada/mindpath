import * as THREE from 'three';
import { createWoodGrainTexture, withRepeat } from './proceduralTextures.js';

const baseWoodGrain = createWoodGrainTexture();

const SHARED_MATERIALS = {
  woodLight: new THREE.MeshStandardMaterial({
    color: 0xffffff,
    map: withRepeat(baseWoodGrain, 1.2, 1.2),
    roughness: 0.5,
    metalness: 0.03
  }),
  woodWarm: new THREE.MeshStandardMaterial({
    color: 0xe6c8a2,
    map: withRepeat(baseWoodGrain, 1.5, 1.5),
    roughness: 0.5,
    metalness: 0.03
  }),
  whiteTop: new THREE.MeshStandardMaterial({ color: 0xf8fafc, roughness: 0.45, metalness: 0.05 }),
  metalFrame: new THREE.MeshStandardMaterial({ color: 0x334155, roughness: 0.35, metalness: 0.6 }),
  aluminum: new THREE.MeshStandardMaterial({ color: 0x94a3b8, roughness: 0.28, metalness: 0.75 }),
  cabinetBody: new THREE.MeshStandardMaterial({ color: 0x64748b, roughness: 0.4, metalness: 0.45 }),
  screenEmissive: new THREE.MeshStandardMaterial({
    color: 0xdbeafe,
    emissive: 0x93c5fd,
    emissiveIntensity: 0.55,
    roughness: 0.2
  }),
  whiteboardSurface: new THREE.MeshStandardMaterial({ color: 0xffffff, roughness: 0.25, metalness: 0.02 }),
  cobaltAccent: new THREE.MeshStandardMaterial({ color: 0x2563eb, roughness: 0.5 }),
  orangeProp: new THREE.MeshStandardMaterial({ color: 0xe86a33, roughness: 0.5 }),
  pinkProp: new THREE.MeshStandardMaterial({ color: 0xec4899, roughness: 0.55 }),
  goldProp: new THREE.MeshStandardMaterial({ color: 0xf7c948, roughness: 0.5 }),
  sofaFabric: new THREE.MeshStandardMaterial({ color: 0x2563eb, roughness: 0.8 }),
  cushionLight: new THREE.MeshStandardMaterial({ color: 0xe2e8f0, roughness: 0.8 })
};

const SHARED_GEOS = {
  pipeLeg: new THREE.CylinderGeometry(0.022, 0.022, 0.72, 8),
  chairLeg: new THREE.CylinderGeometry(0.016, 0.016, 0.44, 8),
  backRod: new THREE.CylinderGeometry(0.014, 0.014, 0.38, 8)
};

function addLeg(group, geo, x, y, z) {
  const leg = new THREE.Mesh(geo, SHARED_MATERIALS.metalFrame);
  leg.position.set(x, y, z);
  leg.castShadow = true;
  group.add(leg);
}

/**
 * Kursi kelas/kantor modern dengan dudukan tipis, 2 batang sandaran, dan 4 kaki metalik.
 * @param {string | number} [color=0x2563eb]
 * @returns {THREE.Group}
 */
export function createChair(color = 0x2563eb) {
  const group = new THREE.Group();
  group.name = 'Chair';

  const seatMat = color === 0x2563eb
    ? SHARED_MATERIALS.cobaltAccent
    : new THREE.MeshStandardMaterial({ color, roughness: 0.65 });

  // Dudukan tipis
  const seat = new THREE.Mesh(new THREE.BoxGeometry(0.44, 0.04, 0.44), seatMat);
  seat.position.set(0, 0.44, 0);
  seat.castShadow = true;
  seat.receiveShadow = true;
  group.add(seat);

  // 4 kaki metalik ramping
  for (const lx of [-0.18, 0.18]) {
    for (const lz of [-0.18, 0.18]) {
      addLeg(group, SHARED_GEOS.chairLeg, lx, 0.22, lz);
    }
  }

  // 2 batang penyangga sandaran + sandaran punggung
  for (const rx of [-0.14, 0.14]) {
    addLeg(group, SHARED_GEOS.backRod, rx, 0.64, -0.19);
  }
  const backrest = new THREE.Mesh(new THREE.BoxGeometry(0.42, 0.24, 0.035), seatMat);
  backrest.position.set(0, 0.74, -0.2);
  backrest.castShadow = true;
  group.add(backrest);

  return group;
}

/**
 * Meja siswa modern dengan daun meja tipis, panel bawah, dan 4 kaki pipa metalik.
 * @param {object} [options]
 * @returns {THREE.Group}
 */
export function createStudentDesk(options = {}) {
  const width = options.width ?? 1.2;
  const depth = options.depth ?? 0.65;
  const topMat = options.topColor === '#F8FAFC'
    ? SHARED_MATERIALS.whiteTop
    : SHARED_MATERIALS.woodLight;

  const group = new THREE.Group();
  group.name = 'StudentDesk';

  // Daun meja tipis
  const top = new THREE.Mesh(new THREE.BoxGeometry(width, 0.05, depth), topMat);
  top.position.set(0, 0.74, 0);
  top.castShadow = true;
  top.receiveShadow = true;
  group.add(top);

  // Laci / panel bawah tipis
  const drawer = new THREE.Mesh(
    new THREE.BoxGeometry(width - 0.14, 0.08, depth - 0.18),
    SHARED_MATERIALS.metalFrame
  );
  drawer.position.set(0, 0.66, 0);
  group.add(drawer);

  // 4 kaki pipa metalik
  const ox = width / 2 - 0.07;
  const oz = depth / 2 - 0.07;
  for (const lx of [-ox, ox]) {
    for (const lz of [-oz, oz]) {
      addLeg(group, SHARED_GEOS.pipeLeg, lx, 0.36, lz);
    }
  }

  return group;
}

/**
 * Meja kerja lebar (~1.5 x 0.75) dengan monitor tipis emissive, keyboard, dan kursi kerja.
 * @param {object} [options]
 * @returns {THREE.Group}
 */
export function createOfficeDeskWithPC(options = {}) {
  const group = new THREE.Group();
  group.name = 'OfficeDeskWithPC';

  const desk = createStudentDesk({
    width: options.width ?? 1.5,
    depth: options.depth ?? 0.75,
    topColor: '#F8FAFC'
  });
  group.add(desk);

  // Stand & monitor tipis
  const stand = new THREE.Mesh(new THREE.BoxGeometry(0.06, 0.18, 0.06), SHARED_MATERIALS.metalFrame);
  stand.position.set(0, 0.85, -0.2);
  group.add(stand);

  const base = new THREE.Mesh(new THREE.BoxGeometry(0.22, 0.02, 0.16), SHARED_MATERIALS.metalFrame);
  base.position.set(0, 0.77, -0.2);
  group.add(base);

  const bezel = new THREE.Mesh(new THREE.BoxGeometry(0.58, 0.34, 0.025), SHARED_MATERIALS.metalFrame);
  bezel.position.set(0, 1.03, -0.19);
  bezel.castShadow = true;
  group.add(bezel);

  const screen = new THREE.Mesh(new THREE.PlaneGeometry(0.54, 0.3), SHARED_MATERIALS.screenEmissive);
  screen.position.set(0, 1.03, -0.175);
  group.add(screen);

  // Keyboard tipis
  const keyboard = new THREE.Mesh(new THREE.BoxGeometry(0.36, 0.015, 0.13), SHARED_MATERIALS.aluminum);
  keyboard.position.set(-0.04, 0.775, 0.08);
  group.add(keyboard);

  // Kursi kerja masuk sedikit ke bawah meja
  const chair = createChair(options.chairColor ?? 0x2563eb);
  chair.position.set(0, 0, 0.44);
  chair.rotation.y = Math.PI;
  group.add(chair);

  return group;
}

/**
 * Meja bengkel kokoh dengan permukaan kayu tebal, rak bawah, dan properti teknik.
 * @returns {THREE.Group}
 */
export function createWorkbench() {
  const group = new THREE.Group();
  group.name = 'Workbench';

  // Permukaan kayu tebal
  const top = new THREE.Mesh(new THREE.BoxGeometry(1.8, 0.08, 0.85), SHARED_MATERIALS.woodWarm);
  top.position.set(0, 0.84, 0);
  top.castShadow = true;
  top.receiveShadow = true;
  group.add(top);

  // Rak bawah
  const shelf = new THREE.Mesh(new THREE.BoxGeometry(1.66, 0.04, 0.72), SHARED_MATERIALS.woodLight);
  shelf.position.set(0, 0.24, 0);
  shelf.receiveShadow = true;
  group.add(shelf);

  // 4 kaki baja kokoh
  const legGeo = new THREE.BoxGeometry(0.07, 0.8, 0.07);
  for (const lx of [-0.82, 0.82]) {
    for (const lz of [-0.35, 0.35]) {
      addLeg(group, legGeo, lx, 0.4, lz);
    }
  }

  // Properti teknik: kotak alat oranye & unit komponen metalik di atas meja
  const toolbox = new THREE.Mesh(new THREE.BoxGeometry(0.38, 0.18, 0.22), SHARED_MATERIALS.orangeProp);
  toolbox.position.set(-0.48, 0.97, -0.14);
  toolbox.castShadow = true;
  group.add(toolbox);

  const motorUnit = new THREE.Mesh(new THREE.CylinderGeometry(0.11, 0.11, 0.24, 12), SHARED_MATERIALS.aluminum);
  motorUnit.rotation.z = Math.PI / 2;
  motorUnit.position.set(0.32, 0.99, 0.05);
  motorUnit.castShadow = true;
  group.add(motorUnit);

  return group;
}

/**
 * Penyangga kanvas berkaki 3 dengan bingkai kanvas warna-warni untuk Studio Kreatif.
 * @returns {THREE.Group}
 */
export function createEasel() {
  const group = new THREE.Group();
  group.name = 'Easel';

  const legGeo = new THREE.CylinderGeometry(0.02, 0.02, 1.55, 8);
  const legL = new THREE.Mesh(legGeo, SHARED_MATERIALS.woodWarm);
  legL.position.set(-0.24, 0.74, 0.08);
  legL.rotation.z = -0.14;
  legL.rotation.x = 0.12;
  group.add(legL);

  const legR = new THREE.Mesh(legGeo, SHARED_MATERIALS.woodWarm);
  legR.position.set(0.24, 0.74, 0.08);
  legR.rotation.z = 0.14;
  legR.rotation.x = 0.12;
  group.add(legR);

  const legBack = new THREE.Mesh(legGeo, SHARED_MATERIALS.woodWarm);
  legBack.position.set(0, 0.72, -0.28);
  legBack.rotation.x = -0.32;
  group.add(legBack);

  // Kanvas miring + aksen warna-warni
  const canvasBoard = new THREE.Mesh(new THREE.BoxGeometry(0.76, 0.62, 0.03), SHARED_MATERIALS.whiteboardSurface);
  canvasBoard.position.set(0, 1.06, 0.06);
  canvasBoard.rotation.x = -0.14;
  canvasBoard.castShadow = true;
  group.add(canvasBoard);

  const art1 = new THREE.Mesh(new THREE.BoxGeometry(0.26, 0.24, 0.01), SHARED_MATERIALS.pinkProp);
  art1.position.set(-0.14, 1.12, 0.08);
  art1.rotation.x = -0.14;
  group.add(art1);

  const art2 = new THREE.Mesh(new THREE.BoxGeometry(0.24, 0.28, 0.01), SHARED_MATERIALS.cobaltAccent);
  art2.position.set(0.14, 1.02, 0.085);
  art2.rotation.x = -0.14;
  group.add(art2);

  return group;
}

/**
 * Papan tulis putih modern berbingkai aluminium + rak spidol tipis.
 * @param {number} [width=2.6]
 * @returns {THREE.Group}
 */
export function createWhiteboard(width = 2.6) {
  const height = 1.2;
  const group = new THREE.Group();
  group.name = 'Whiteboard';

  const frame = new THREE.Mesh(new THREE.BoxGeometry(width, height, 0.04), SHARED_MATERIALS.aluminum);
  frame.castShadow = true;
  group.add(frame);

  const board = new THREE.Mesh(
    new THREE.BoxGeometry(width - 0.08, height - 0.08, 0.02),
    SHARED_MATERIALS.whiteboardSurface
  );
  board.position.z = 0.015;
  group.add(board);

  // Rak spidol tipis
  const tray = new THREE.Mesh(new THREE.BoxGeometry(width * 0.45, 0.03, 0.08), SHARED_MATERIALS.aluminum);
  tray.position.set(0, -height / 2 + 0.02, 0.05);
  group.add(tray);

  const marker = new THREE.Mesh(new THREE.CylinderGeometry(0.012, 0.012, 0.12, 8), SHARED_MATERIALS.cobaltAccent);
  marker.rotation.z = Math.PI / 2;
  marker.position.set(-0.15, -height / 2 + 0.045, 0.06);
  group.add(marker);

  return group;
}

/**
 * Lemari arsip metalik 3 laci dengan handle tipis.
 * @returns {THREE.Group}
 */
export function createFilingCabinet() {
  const group = new THREE.Group();
  group.name = 'FilingCabinet';

  const body = new THREE.Mesh(new THREE.BoxGeometry(0.54, 1.14, 0.58), SHARED_MATERIALS.cabinetBody);
  body.position.y = 0.57;
  body.castShadow = true;
  body.receiveShadow = true;
  group.add(body);

  const drawerGeo = new THREE.BoxGeometry(0.48, 0.31, 0.02);
  const handleGeo = new THREE.BoxGeometry(0.16, 0.025, 0.03);
  for (let i = 0; i < 3; i++) {
    const dy = 0.22 + i * 0.35;
    const drawer = new THREE.Mesh(drawerGeo, SHARED_MATERIALS.aluminum);
    drawer.position.set(0, dy, 0.295);
    group.add(drawer);

    const handle = new THREE.Mesh(handleGeo, SHARED_MATERIALS.metalFrame);
    handle.position.set(0, dy + 0.04, 0.31);
    group.add(handle);
  }

  return group;
}

/**
 * Set Student Lounge modern (sofa minimalis + meja kopi pendek).
 * @returns {THREE.Group}
 */
export function createLoungeSet() {
  const group = new THREE.Group();
  group.name = 'LoungeSet';

  // Sofa 2-seater
  const base = new THREE.Mesh(new THREE.BoxGeometry(1.8, 0.22, 0.78), SHARED_MATERIALS.sofaFabric);
  base.position.set(0, 0.26, -0.45);
  base.castShadow = true;
  group.add(base);

  const back = new THREE.Mesh(new THREE.BoxGeometry(1.8, 0.44, 0.16), SHARED_MATERIALS.sofaFabric);
  back.position.set(0, 0.54, -0.76);
  back.castShadow = true;
  group.add(back);

  const legGeo = new THREE.CylinderGeometry(0.025, 0.02, 0.16, 8);
  for (const lx of [-0.8, 0.8]) {
    for (const lz of [-0.76, -0.14]) {
      addLeg(group, legGeo, lx, 0.08, lz);
    }
  }

  // Meja kopi pendek
  const coffeeTop = new THREE.Mesh(new THREE.BoxGeometry(1.1, 0.05, 0.62), SHARED_MATERIALS.woodLight);
  coffeeTop.position.set(0, 0.4, 0.45);
  coffeeTop.castShadow = true;
  coffeeTop.receiveShadow = true;
  group.add(coffeeTop);

  const coffeeLegGeo = new THREE.CylinderGeometry(0.018, 0.018, 0.38, 8);
  for (const lx of [-0.46, 0.46]) {
    for (const lz of [0.2, 0.7]) {
      addLeg(group, coffeeLegGeo, lx, 0.19, lz);
    }
  }

  return group;
}

/**
 * Meja resepsionis modern untuk Foyer Lantai 1.
 * @returns {THREE.Group}
 */
export function createReceptionDesk() {
  const group = new THREE.Group();
  group.name = 'ReceptionDesk';

  // Bodi utama putih bersih
  const body = new THREE.Mesh(new THREE.BoxGeometry(2.8, 1.0, 0.78), SHARED_MATERIALS.whiteTop);
  body.position.set(0, 0.5, 0);
  body.castShadow = true;
  body.receiveShadow = true;
  group.add(body);

  // Strip aksen Cobalt Blue di depan
  const accent = new THREE.Mesh(new THREE.BoxGeometry(2.82, 0.12, 0.04), SHARED_MATERIALS.cobaltAccent);
  accent.position.set(0, 0.72, 0.39);
  group.add(accent);

  // Counter top kayu terang
  const counter = new THREE.Mesh(new THREE.BoxGeometry(2.9, 0.06, 0.86), SHARED_MATERIALS.woodLight);
  counter.position.set(0, 1.03, 0);
  counter.castShadow = true;
  group.add(counter);

  // Monitor resepsionis
  const monitor = new THREE.Mesh(new THREE.BoxGeometry(0.52, 0.32, 0.03), SHARED_MATERIALS.metalFrame);
  monitor.position.set(0.4, 1.26, -0.05);
  group.add(monitor);

  const screen = new THREE.Mesh(new THREE.PlaneGeometry(0.48, 0.28), SHARED_MATERIALS.screenEmissive);
  screen.position.set(0.4, 1.26, -0.068);
  screen.rotation.y = Math.PI;
  group.add(screen);

  return group;
}
