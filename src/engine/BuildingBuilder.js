import * as THREE from 'three';
import {
  BUILDING,
  EXIT_DOOR,
  FACILITY_ROOMS,
  ROOM_LAYOUTS,
  STAIRS_U,
  ZONES
} from '../config/constants.js';
import {
  createChair,
  createEasel,
  createFilingCabinet,
  createLoungeSet,
  createOfficeDeskWithPC,
  createReceptionDesk,
  createStudentDesk,
  createWhiteboard,
  createWorkbench
} from '../world/furniture.js';
import {
  createHangingSign,
  createWallPlaque,
  updateSignStatus
} from '../world/signage.js';
import {
  createAcousticCeilingTexture,
  createWoodGrainTexture,
  createWoodSlatTexture,
  withRepeat
} from '../world/proceduralTextures.js';
import { createTiledPBRMaterial, createWallPBRMaterial } from '../world/pbrTextures.js';
import { loadAndFitModel, loadGLBTemplate } from '../world/modelLoader.js';

const DESKCHAIR_MODEL_URL = '/models/furniture/deskchair.glb';
const DESKCHAIR_TARGET_HEIGHT = 0.90;
const CAFE_DINING_SET_URL = '/models/furniture/sleek_modern_dining_table_set.glb';
const CAFE_DINING_TARGET_HEIGHT = 0.90;

const CLASSROOM_SEAT_CONFIG = Object.freeze({
  rows: 4,
  cols: 3,
  colSpacing: 2.35,
  rowSpacing: 1.38,
  aisleWidth: 1.3,
  frontClearance: 2.4,
  sideMargin: 0.8
});

const ROOM_SIGN_META = {
  C1: { title: 'Bengkel Teknik', riasecLabel: 'Realistic • Praktik & Alat' },
  C2: { title: 'Lab Sains & IT', riasecLabel: 'Investigative • Riset & IT' },
  C3: { title: 'Studio Kreatif', riasecLabel: 'Artistic • Desain & Kreatif' },
  C4: { title: 'Pusat Sosial', riasecLabel: 'Social • Konseling & Empati' },
  C5: { title: 'Kantor Bisnis', riasecLabel: 'Enterprising • Bisnis & Media' },
  C6: { title: 'Kantor Keuangan', riasecLabel: 'Conventional • Arsip & Keuangan' }
};

/**
 * Membangun gedung kampus Linear Campus Wing (2 Lantai):
 * - X: -20..+20 (40m), Z: -7..+5 (12m), Lt 1 Y=0..4, Lt 2 Y=4..8
 * - Zona Kiri (-20..-12): Foyer & Pintu KELUAR (Lt 1), Student Lounge (Lt 2)
 * - Zona Tengah (-12..+12): 3 Kelas Kontinu C1-C3 / C4-C6 (Z: -7..0) + Koridor Utama (Z: 0..5)
 * - Zona Kanan (+12..+20): Ruang Tangga Beton Bentuk U (Mid-landing Y=2)
 */
export class BuildingBuilder {
  /**
   * @param {THREE.Scene} scene
   * @param {import('./CollisionSystem.js').CollisionSystem} collisionSystem
   */
  constructor(scene, collisionSystem) {
    this.scene = scene;
    this.collisionSystem = collisionSystem;
    /** @type {THREE.Object3D[]} */
    this.cameraOccluders = [];
    /** @type {Map<string, { plaque?: THREE.Group }>} */
    this.roomSigns = new Map();
    this.group = new THREE.Group();
    this.scene.add(this.group);

    const acoustic = createAcousticCeilingTexture();
    const woodGrain = createWoodGrainTexture();
    const woodSlat = createWoodSlatTexture();

    this.baseTextures = { acoustic, woodGrain, woodSlat };
    this.wallMatCache = new Map();

    this.materials = {
      floor: createTiledPBRMaterial('tile', 46, 15),
      wallUpper: createWallPBRMaterial(10, 4),
      wallLower: new THREE.MeshStandardMaterial({ color: 0xcfd6e0, roughness: 0.78 }),
      wainscotCap: new THREE.MeshStandardMaterial({ color: 0x94a3b8, roughness: 0.6, metalness: 0.1 }),
      baseboard: new THREE.MeshStandardMaterial({ color: 0x475569, roughness: 0.55, metalness: 0.2 }),
      woodSlat: new THREE.MeshStandardMaterial({
        color: 0xffffff,
        map: withRepeat(woodSlat, 2.2, 1.2),
        roughness: 0.6,
        metalness: 0.04
      }),
      ceiling: new THREE.MeshStandardMaterial({
        color: 0xffffff,
        map: withRepeat(acoustic, 20, 8),
        roughness: 0.85,
        metalness: 0.01
      }),
      cobaltAccent: new THREE.MeshStandardMaterial({ color: 0x2563eb, roughness: 0.45, metalness: 0.15 }),
      darkMetal: new THREE.MeshStandardMaterial({ color: 0x334155, roughness: 0.45, metalness: 0.35 }),
      stainless: new THREE.MeshStandardMaterial({ color: 0x94a3b8, roughness: 0.25, metalness: 0.8 }),
      wood: new THREE.MeshStandardMaterial({
        color: 0xffffff,
        map: withRepeat(woodGrain, 2, 1.5),
        roughness: 0.5,
        metalness: 0.03
      }),
      stairConcrete: new THREE.MeshStandardMaterial({ color: 0xe2e8f0, roughness: 0.5 }),
      stairNosing: new THREE.MeshStandardMaterial({ color: 0x334155, roughness: 0.6, metalness: 0.2 }),
      glass: new THREE.MeshPhysicalMaterial({
        color: 0xe0f2fe,
        transparent: true,
        opacity: 0.25,
        roughness: 0.1,
        metalness: 0.05,
        side: THREE.DoubleSide
      }),
      ledPanel: new THREE.MeshStandardMaterial({
        color: 0xffffff,
        emissive: 0xffffff,
        emissiveIntensity: 1.2,
        roughness: 0.2
      }),
      exitGlow: new THREE.MeshStandardMaterial({
        color: 0x10b981,
        emissive: 0x059669,
        emissiveIntensity: 0.7,
        roughness: 0.3
      })
    };
  }

  build() {
    this.buildSlabsAndPerimeter();
    this.buildOuterCorridorFacade();
    this.buildSouthFacilityWing();
    this.buildFoyerAndLounge();
    this.buildUStairwell();
    this.buildCeilingLedPanels();

    for (const room of ROOM_LAYOUTS) {
      this.buildClassroom(room);
      this.buildRoomFurniture(room);
    }

    this.buildFbxDecorations();

    return { cameraOccluders: this.cameraOccluders };
  }

  /**
   * Membangun model Pintu Keluar Kampus modern 2 daun kaca berbingkai aluminium gelap,
   * gagang tarik stainless, garis pengaman frosted, lampu indikator status, dan keset foyer.
   */
  buildExitDoor() {
    const doorX = BUILDING.MIN_X - 0.02;
    const cz = EXIT_DOOR.z;
    const dw = EXIT_DOOR.width; // 2.4
    const dh = EXIT_DOOR.height; // 2.8
    const frameT = 0.09;
    const leafW = (dw - frameT * 3) / 2;

    const frameMat = this.materials.darkMetal;
    const handleMat = this.materials.stainless;
    const frostedMat = new THREE.MeshStandardMaterial({
      color: 0xe2e8f0,
      transparent: true,
      opacity: 0.55,
      roughness: 0.35,
      metalness: 0.05
    });
    const matCarpet = new THREE.MeshStandardMaterial({
      color: 0x1e293b,
      roughness: 0.92,
      metalness: 0.02
    });

    this.exitStatusMat = new THREE.MeshStandardMaterial({
      color: 0x38bdf8,
      emissive: 0x0284c7,
      emissiveIntensity: 0.85,
      roughness: 0.25
    });

    // 1. Kusen perimeter (kiri, kanan, atas, tengah) + collider portal keluar
    this.createBox({
      x: doorX,
      y: dh / 2,
      z: cz - dw / 2 + frameT / 2,
      w: 0.24,
      h: dh,
      d: frameT,
      material: frameMat,
      occluder: true
    });
    this.createBox({
      x: doorX,
      y: dh / 2,
      z: cz + dw / 2 - frameT / 2,
      w: 0.24,
      h: dh,
      d: frameT,
      material: frameMat,
      occluder: true
    });
    this.createBox({
      x: doorX,
      y: dh - frameT / 2,
      z: cz,
      w: 0.24,
      h: frameT,
      d: dw,
      material: frameMat,
      occluder: true
    });
    this.createBox({
      x: doorX,
      y: dh / 2,
      z: cz,
      w: 0.16,
      h: dh - frameT,
      d: frameT * 0.85,
      material: frameMat,
      occluder: true,
      colliderFloor: 1,
      label: 'exit-door-portal'
    });
    // Collider penuh selebar pintu agar pemain tidak keluar gedung
    this.collisionSystem.addCenteredCollider(1, doorX + 0.05, cz, 0.28, dw, 'exit-door-portal-full');

    // 2. Dua daun pintu kaca + rangka aluminium + garis frosted + gagang tarik stainless
    const leafCenters = [cz - (leafW / 2 + frameT * 0.5), cz + (leafW / 2 + frameT * 0.5)];
    leafCenters.forEach((lz, idx) => {
      // Kaca daun pintu (tembus cahaya)
      this.createBox({
        x: doorX,
        y: dh / 2,
        z: lz,
        w: 0.04,
        h: dh - 0.28,
        d: leafW - 0.06,
        material: this.materials.glass,
        occluder: false,
        castShadow: false
      });

      // Panel bawah kickplate aluminium
      this.createBox({
        x: doorX,
        y: 0.18,
        z: lz,
        w: 0.07,
        h: 0.36,
        d: leafW,
        material: frameMat,
        occluder: false
      });

      // Garis pengaman kaca (frosted stripe) di ketinggian mata
      this.createBox({
        x: doorX + 0.025,
        y: 1.38,
        z: lz,
        w: 0.015,
        h: 0.16,
        d: leafW - 0.08,
        material: frostedMat,
        occluder: false,
        castShadow: false
      });

      // Gagang tarik vertikal stainless di dekat celah tengah pintu
      const handleZ = idx === 0 ? lz + leafW * 0.34 : lz - leafW * 0.34;
      const handleMesh = new THREE.Mesh(new THREE.CylinderGeometry(0.018, 0.018, 0.68, 12), handleMat);
      handleMesh.position.set(doorX + 0.12, 1.15, handleZ);
      handleMesh.castShadow = true;
      this.group.add(handleMesh);

      // Bracket penyangga gagang
      for (const dy of [-0.26, 0.26]) {
        const bracket = new THREE.Mesh(new THREE.BoxGeometry(0.11, 0.028, 0.028), handleMat);
        bracket.position.set(doorX + 0.06, 1.15 + dy, handleZ);
        this.group.add(bracket);
      }
    });

    // 3. Lampu LED indikator status Pintu KELUAR tepat di atas ambang pintu
    this.createBox({
      x: doorX + 0.14,
      y: dh + 0.14,
      z: cz,
      w: 0.08,
      h: 0.12,
      d: dw - 0.3,
      material: this.exitStatusMat,
      occluder: false,
      castShadow: false
    });

    // 4. Keset lantai foyer elegan tepat di depan Pintu KELUAR
    const floorMat = new THREE.Mesh(new THREE.BoxGeometry(1.15, 0.02, dw + 0.15), matCarpet);
    floorMat.position.set(BUILDING.MIN_X + 0.68, 0.012, cz);
    floorMat.receiveShadow = true;
    this.group.add(floorMat);
  }

  /**
   * Mengubah warna lampu status di atas Pintu KELUAR menjadi hijau emerald saat 6/6 ruangan tuntas.
   * @param {boolean} isUnlocked
   */
  setExitUnlocked(isUnlocked) {
    if (!this.exitStatusMat) return;
    if (isUnlocked) {
      this.exitStatusMat.color.setHex(0x34d399);
      this.exitStatusMat.emissive.setHex(0x10b981);
      this.exitStatusMat.emissiveIntensity = 1.15;
    } else {
      this.exitStatusMat.color.setHex(0x38bdf8);
      this.exitStatusMat.emissive.setHex(0x0284c7);
      this.exitStatusMat.emissiveIntensity = 0.85;
    }
  }

  /**
   * Memperbarui status plakat dinding ruangan (Cobalt Blue -> Hijau + "SELESAI ✓").
   * @param {string} roomCode
   * @param {boolean} isCompleted
   */
  setRoomCompleted(roomCode, isCompleted) {
    const entry = this.roomSigns.get(roomCode);
    if (entry?.plaque) {
      updateSignStatus(entry.plaque, isCompleted);
    }
  }

  getWallMaterial(w, h, d) {
    const len = Number(Math.max(w, d).toFixed(2));
    const ht = Number(h.toFixed(2));
    const key = `${len}x${ht}`;
    if (!this.wallMatCache.has(key)) {
      this.wallMatCache.set(key, createWallPBRMaterial(len, ht));
    }
    return this.wallMatCache.get(key);
  }

  createBox({
    x,
    y,
    z,
    w,
    h,
    d,
    material,
    occluder = true,
    castShadow = true,
    colliderFloor = null,
    label = ''
  }) {
    const resolvedMaterial = material === this.materials.wallUpper
      ? this.getWallMaterial(w, h, d)
      : material;
    const mesh = new THREE.Mesh(new THREE.BoxGeometry(w, h, d), resolvedMaterial);
    mesh.position.set(x, y, z);
    const isGlass = resolvedMaterial === this.materials.glass;
    mesh.receiveShadow = !isGlass;
    mesh.castShadow = castShadow && !isGlass;
    this.group.add(mesh);

    if (occluder) {
      this.cameraOccluders.push(mesh);
    }
    if (colliderFloor === 1 || colliderFloor === 2) {
      this.collisionSystem.addCenteredCollider(colliderFloor, x, z, w, d, label);
    } else if (colliderFloor === 'both') {
      this.collisionSystem.addCenteredCollider(1, x, z, w, d, label);
      this.collisionSystem.addCenteredCollider(2, x, z, w, d, label);
    }
    return mesh;
  }

  addTwoToneTrim({ x, baseY, z, w, d }) {
    // Panel bawah wainscoting (tinggi 1.05 unit, warna #cfd6e0, offset 0.02 per sisi)
    this.createBox({
      x,
      y: baseY + 0.525,
      z,
      w: w + 0.04,
      h: 1.05,
      d: d + 0.04,
      material: this.materials.wallLower,
      occluder: false
    });
    // List pembatas tipis di atas wainscoting (offset 0.025 per sisi)
    this.createBox({
      x,
      y: baseY + 1.07,
      z,
      w: w + 0.05,
      h: 0.045,
      d: d + 0.05,
      material: this.materials.wainscotCap,
      occluder: false
    });
    // Plint lantai (baseboard #475569, tinggi 0.12, offset 0.025 per sisi)
    this.createBox({
      x,
      y: baseY + 0.06,
      z,
      w: w + 0.05,
      h: 0.12,
      d: d + 0.05,
      material: this.materials.baseboard,
      occluder: false
    });
  }

  buildSlabsAndPerimeter() {
    const width = BUILDING.MAX_X - BUILDING.MIN_X; // 40
    const depth = BUILDING.MAX_Z - BUILDING.MIN_Z; // 12
    const centerX = (BUILDING.MIN_X + BUILDING.MAX_X) / 2; // 0
    const centerZ = (BUILDING.MIN_Z + BUILDING.MAX_Z) / 2; // -1
    const t = BUILDING.SLAB_THICKNESS;
    const wt = BUILDING.WALL_THICKNESS;
    const h = BUILDING.FLOOR_HEIGHT; // 4.0
    const hTotal = h * 2; // 8.0

    // Pelat Lantai 1 (y = 0)
    this.createBox({
      x: centerX,
      y: -t / 2,
      z: centerZ,
      w: width,
      h: t,
      d: depth,
      material: this.materials.floor,
      castShadow: false
    });

    // Pelat Lantai 2 (y = 4) dengan bukaan void Tangga U (X: 15.6..23.0, Z: -0.4..5.0)
    // Dipotong tepat di sisi koridor dinding tangga (X = 14.87, berjarak 0.26 dari permukaan dalam tangga X = 15.13)
    const y2Slab = h - t / 2;
    const inset = 0.06;
    const stairWallOuterX = ZONES.RIGHT_START_X - wt / 2; // 14.87 (0.26 unit dari X=15.13)
    const mainLt2MinX = BUILDING.MIN_X + inset;
    const mainLt2MaxX = stairWallOuterX;
    const mainLt2MinZ = BUILDING.MIN_Z + inset;
    const mainLt2MaxZ = BUILDING.MAX_Z;
    const mainLt2W = mainLt2MaxX - mainLt2MinX;
    const mainLt2D = mainLt2MaxZ - mainLt2MinZ;
    this.createBox({
      x: (mainLt2MinX + mainLt2MaxX) / 2,
      y: y2Slab,
      z: (mainLt2MinZ + mainLt2MaxZ) / 2,
      w: mainLt2W,
      h: t,
      d: mainLt2D,
      material: createTiledPBRMaterial('tile', mainLt2W, mainLt2D),
      castShadow: true
    });
    // Jembatan lantai di ambang pintu keluar Flight 2 Tangga U (X: 14.87..15.6, Z: -0.38..1.78)
    const stairBridgeW = STAIRS_U.ENTRY_X - mainLt2MaxX;
    const stairBridgeMinZ = STAIRS_U.FLIGHT2_MIN_Z + 0.02;
    const stairBridgeMaxZ = STAIRS_U.FLIGHT2_MAX_Z - 0.02;
    const stairBridgeD = stairBridgeMaxZ - stairBridgeMinZ;
    this.createBox({
      x: (mainLt2MaxX + STAIRS_U.ENTRY_X) / 2,
      y: y2Slab,
      z: (stairBridgeMinZ + stairBridgeMaxZ) / 2,
      w: stairBridgeW,
      h: t,
      d: stairBridgeD,
      material: createTiledPBRMaterial('tile', stairBridgeW, stairBridgeD),
      castShadow: true
    });
    // Bagian utara di belakang tangga X: 15.6..22.94, Z: -9.94..-0.60 (berjarak 0.20 dari Z=-0.40)
    const backLt2MaxX = BUILDING.MAX_X - inset;
    const backLt2MaxZ = STAIRS_U.FLIGHT2_MIN_Z - 0.20;
    const backLt2W = backLt2MaxX - STAIRS_U.ENTRY_X;
    const backLt2D = backLt2MaxZ - mainLt2MinZ;
    this.createBox({
      x: (STAIRS_U.ENTRY_X + backLt2MaxX) / 2,
      y: y2Slab,
      z: (mainLt2MinZ + backLt2MaxZ) / 2,
      w: backLt2W,
      h: t,
      d: backLt2D,
      material: createTiledPBRMaterial('tile', backLt2W, backLt2D),
      castShadow: true
    });

    // Atap gedung (y = 8..8.3), inset 0.06 dari dinding luar Utara, Barat, Timur
    const roofW = width - inset * 2;
    const roofD = depth - inset;
    this.createBox({
      x: centerX,
      y: hTotal + t / 2,
      z: (mainLt2MinZ + BUILDING.MAX_Z) / 2,
      w: roofW,
      h: t,
      d: roofD,
      material: this.materials.ceiling,
      castShadow: true
    });

    // Dinding Utara belakang kelas (Z = -7, Lt 1 & Lt 2)
    this.createBox({
      x: centerX,
      y: hTotal / 2,
      z: BUILDING.MIN_Z - wt / 2,
      w: width,
      h: hTotal,
      d: wt,
      material: this.materials.wallUpper,
      colliderFloor: 'both',
      label: 'outer-north'
    });

    // Dinding Timur ujung Ruang Tangga (X = +20, Lt 1 & Lt 2)
    this.createBox({
      x: BUILDING.MAX_X + wt / 2,
      y: hTotal / 2,
      z: centerZ,
      w: wt,
      h: hTotal,
      d: depth,
      material: this.materials.wallUpper,
      colliderFloor: 'both',
      label: 'outer-east'
    });

    for (const baseY of [0, h]) {
      this.addTwoToneTrim({ x: centerX, baseY, z: BUILDING.MIN_Z - wt / 2, w: width, d: wt });
      this.addTwoToneTrim({ x: BUILDING.MAX_X + wt / 2, baseY, z: centerZ, w: wt, d: depth });
    }

    // Dinding Barat ujung Foyer / Lounge (X = -20)
    const wallX = BUILDING.MIN_X - wt / 2;
    // Lt 1: celah Pintu KELUAR di Z = 1.5 (width 2.4 -> Z in [0.3, 2.7])
    const exitMinZ = EXIT_DOOR.z - EXIT_DOOR.width / 2;
    const exitMaxZ = EXIT_DOOR.z + EXIT_DOOR.width / 2;
    const southSegD = BUILDING.MAX_Z - exitMaxZ;
    const northSegD = exitMinZ - BUILDING.MIN_Z;

    this.createBox({
      x: wallX,
      y: h / 2,
      z: BUILDING.MIN_Z + northSegD / 2,
      w: wt,
      h,
      d: northSegD,
      material: this.materials.wallUpper,
      colliderFloor: 1,
      label: 'west-foyer-n'
    });
    this.addTwoToneTrim({ x: wallX, baseY: 0, z: BUILDING.MIN_Z + northSegD / 2, w: wt, d: northSegD });

    this.createBox({
      x: wallX,
      y: h / 2,
      z: BUILDING.MAX_Z - southSegD / 2,
      w: wt,
      h,
      d: southSegD,
      material: this.materials.wallUpper,
      colliderFloor: 1,
      label: 'west-foyer-s'
    });
    this.addTwoToneTrim({ x: wallX, baseY: 0, z: BUILDING.MAX_Z - southSegD / 2, w: wt, d: southSegD });

    // Ambang atas Pintu KELUAR
    this.createBox({
      x: wallX,
      y: EXIT_DOOR.height + (h - EXIT_DOOR.height) / 2,
      z: EXIT_DOOR.z,
      w: wt,
      h: h - EXIT_DOOR.height,
      d: EXIT_DOOR.width,
      material: this.materials.wallUpper
    });
    this.buildExitDoor();

    // Papan Gantung Plafon di atas Pintu KELUAR (Foyer Lt 1)
    const exitSign = createHangingSign({
      code: 'KELUAR',
      title: 'PINTU KELUAR',
      arrow: '←',
      accentColor: '#16A34A',
      width: 2.3,
      height: 0.58,
      rodLength: 0.45
    });
    exitSign.position.set(BUILDING.MIN_X + 0.85, 3.15, EXIT_DOOR.z);
    exitSign.rotation.y = Math.PI / 2;
    this.group.add(exitSign);

    // Lt 2 Dinding Barat (Student Lounge berjendela besar Z: -5.5..+2.5)
    this.createBox({
      x: wallX,
      y: h + h / 2,
      z: (BUILDING.MIN_Z + -5.5) / 2,
      w: wt,
      h,
      d: -5.5 - BUILDING.MIN_Z,
      material: this.materials.wallUpper,
      colliderFloor: 2,
      label: 'west-lounge-n'
    });
    this.createBox({
      x: wallX,
      y: h + h / 2,
      z: (2.5 + BUILDING.MAX_Z) / 2,
      w: wt,
      h,
      d: BUILDING.MAX_Z - 2.5,
      material: this.materials.wallUpper,
      colliderFloor: 2,
      label: 'west-lounge-s'
    });
    // Parapet bawah & atas jendela Lounge
    this.createBox({
      x: wallX,
      y: h + 0.55,
      z: -1.5,
      w: wt,
      h: 1.1,
      d: 8.0,
      material: this.materials.wallLower,
      colliderFloor: 2,
      label: 'west-lounge-sill'
    });
    this.createBox({
      x: wallX,
      y: h + 3.6,
      z: -1.5,
      w: wt,
      h: 0.8,
      d: 8.0,
      material: this.materials.wallUpper
    });
    this.createBox({
      x: wallX,
      y: h + 2.15,
      z: -1.5,
      w: 0.04,
      h: 2.1,
      d: 7.9,
      material: this.materials.glass,
      occluder: true
    });
  }

  /**
   * Membangun dinding luar koridor Selatan (Z = +5) untuk Zona Kiri (Foyer/Lounge: X -23..-15)
   * dan Zona Kanan (Tangga U: X +15..+23) dengan pola jendela ganda.
   * Area tengah (X: -15..+15) terbuka menuju Sayap Fasilitas Selatan (Z: +5..+13).
   */
  buildOuterCorridorFacade() {
    const wt = BUILDING.WALL_THICKNESS;
    const h = BUILDING.FLOOR_HEIGHT;
    const wallZ = BUILDING.MAX_Z + wt / 2;

    const clusterCenters = [-19, 19];
    const clusterW = 3.2;
    const panelW = 1.48;
    const winH = 2.05;
    const sillH = 1.1;

    const solidSegments = [
      { minX: -23, maxX: -20.6 },
      { minX: -17.4, maxX: -15 },
      { minX: 15, maxX: 17.4 },
      { minX: 20.6, maxX: 23 }
    ];

    const glassMatrices = [];
    const mullionMatrices = [];
    const dummy = new THREE.Object3D();

    for (const floor of [1, 2]) {
      const baseY = (floor - 1) * h;

      for (const seg of solidSegments) {
        const segW = seg.maxX - seg.minX;
        const segX = (seg.minX + seg.maxX) / 2;
        this.createBox({
          x: segX,
          y: baseY + h / 2,
          z: wallZ,
          w: segW,
          h,
          d: wt,
          material: this.materials.wallUpper,
          colliderFloor: floor,
          label: `south-solid-${floor}-${segX}`
        });
        this.addTwoToneTrim({ x: segX, baseY, z: wallZ, w: segW, d: wt });
      }

      for (const cx of clusterCenters) {
        this.createBox({
          x: cx,
          y: baseY + sillH / 2,
          z: wallZ,
          w: clusterW,
          h: sillH,
          d: wt,
          material: this.materials.wallLower,
          colliderFloor: floor,
          label: `south-sill-${floor}-${cx}`
        });
        this.createBox({
          x: cx,
          y: baseY + 0.05,
          z: wallZ,
          w: clusterW + 0.02,
          h: 0.1,
          d: wt + 0.02,
          material: this.materials.baseboard,
          occluder: false
        });
        this.createBox({
          x: cx,
          y: baseY + sillH + winH + (h - sillH - winH) / 2,
          z: wallZ,
          w: clusterW,
          h: h - sillH - winH,
          d: wt,
          material: this.materials.wallUpper
        });

        for (const offset of [-0.8, 0.8]) {
          dummy.position.set(cx + offset, baseY + sillH + winH / 2, wallZ);
          dummy.rotation.set(0, 0, 0);
          dummy.updateMatrix();
          glassMatrices.push(dummy.matrix.clone());
        }
        for (const mx of [-1.56, 0, 1.56]) {
          dummy.position.set(cx + mx, baseY + sillH + winH / 2, wallZ);
          dummy.rotation.set(0, 0, 0);
          dummy.updateMatrix();
          mullionMatrices.push(dummy.matrix.clone());
        }
      }
    }

    const glassInst = new THREE.InstancedMesh(
      new THREE.BoxGeometry(panelW, winH, 0.04),
      this.materials.glass,
      glassMatrices.length
    );
    glassMatrices.forEach((m, i) => glassInst.setMatrixAt(i, m));
    glassInst.instanceMatrix.needsUpdate = true;
    this.group.add(glassInst);
    this.cameraOccluders.push(glassInst);

    const mullionInst = new THREE.InstancedMesh(
      new THREE.BoxGeometry(0.1, winH, wt + 0.04),
      this.materials.darkMetal,
      mullionMatrices.length
    );
    mullionMatrices.forEach((m, i) => mullionInst.setMatrixAt(i, m));
    mullionInst.instanceMatrix.needsUpdate = true;
    this.group.add(mullionInst);
    this.cameraOccluders.push(mullionInst);
  }

  /**
   * Membangun Sayap Fasilitas Selatan (X: -15..+15, Z: +5..+13, Lantai 1 & Lantai 2):
   * Lt 1: Kafe Kampus (bisa dimasuki) & Ruang Admin & Dosen (kaca lebar, pintu tertutup)
   * Lt 2: Perpustakaan Mini (bisa dimasuki) & Ruang Rapat / Co-Working (bisa dimasuki)
   */
  buildSouthFacilityWing() {
    const t = BUILDING.SLAB_THICKNESS;
    const wt = BUILDING.WALL_THICKNESS;
    const h = BUILDING.FLOOR_HEIGHT;
    const hTotal = h * 2;
    const minX = ZONES.LEFT_END_X; // -15
    const maxX = ZONES.RIGHT_START_X; // +15
    const minZ = ZONES.FACILITY_MIN_Z; // +5
    const maxZ = ZONES.FACILITY_MAX_Z; // +13
    const wingW = maxX - minX; // 30
    const wingD = maxZ - minZ; // 8
    const centerZ = (minZ + maxZ) / 2; // 9

    // 1. Pelat Lantai 1, Lantai 2, dan Atap untuk Sayap Fasilitas Selatan
    // Pelat Lantai 2 & Atap di-inset 0.22 dari Barat/Timur (berjarak >= 0.22 dari permukaan bata tangga X = +15) dan 0.06 dari Selatan
    const insetX = 0.22;
    const insetZ = 0.06;
    const facTileMat = createTiledPBRMaterial('tile', wingW, wingD);
    this.createBox({ x: 0, y: -t / 2, z: centerZ, w: wingW, h: t, d: wingD, material: facTileMat, castShadow: false });
    this.createBox({
      x: 0,
      y: h - t / 2,
      z: (minZ + (maxZ - insetZ)) / 2,
      w: wingW - insetX * 2,
      h: t,
      d: wingD - insetZ,
      material: createTiledPBRMaterial('tile', wingW - insetX * 2, wingD - insetZ),
      castShadow: true
    });
    this.createBox({
      x: 0,
      y: hTotal + t / 2,
      z: (minZ + (maxZ - insetZ)) / 2,
      w: wingW - insetX * 2,
      h: t,
      d: wingD - insetZ,
      material: this.materials.ceiling,
      castShadow: true
    });

    // 2. Dinding Luar Barat (X = -15), Sekat Tengah (X = 0), dan Timur (berhenti rapat di X = +15.0)
    for (const wx of [minX + wt / 2, 0, maxX - wt / 2]) {
      this.createBox({
        x: wx,
        y: hTotal / 2,
        z: centerZ,
        w: wt,
        h: hTotal,
        d: wingD,
        material: this.materials.wallUpper,
        colliderFloor: 'both',
        label: `fac-wall-x-${wx}`
      });
      for (const baseY of [0, h]) {
        if (wx === 0) {
          this.addTwoToneTrim({ x: wx, baseY, z: centerZ, w: wt, d: wingD });
        } else {
          // Trim hanya di sisi dalam ruangan agar tidak menembus keluar ke Ruang Tangga (X=+15)
          const innerTrimX = wx < 0 ? minX + wt + 0.005 : maxX - wt - 0.005;
          this.addTwoToneTrim({ x: innerTrimX, baseY, z: centerZ, w: 0.01, d: wingD });
        }
      }
    }

    // Dinding Selatan luar (Z = +13) dengan jendela lebar berpasangan tanpa overlap box
    const southZ = maxZ + wt / 2;
    for (const floor of [1, 2]) {
      const baseY = (floor - 1) * h;
      for (const wx of [-10.5, -4.5, 4.5, 10.5]) {
        this.createBox({
          x: wx,
          y: baseY + 0.55,
          z: southZ,
          w: 3.4,
          h: 1.1,
          d: wt,
          material: this.materials.wallLower,
          colliderFloor: floor,
          label: `fac-south-sill-${floor}-${wx}`
        });
        this.createBox({
          x: wx,
          y: baseY + 3.55,
          z: southZ,
          w: 3.4,
          h: 0.9,
          d: wt,
          material: this.materials.wallUpper
        });
        this.createBox({
          x: wx,
          y: baseY + 2.1,
          z: southZ,
          w: 3.4,
          h: 2.0,
          d: 0.04,
          material: this.materials.glass,
          occluder: true
        });
      }
      for (const [px, pw] of [[-13.6, 2.8], [-7.5, 2.6], [0, 5.6], [7.5, 2.6], [13.6, 2.8]]) {
        this.createBox({
          x: px,
          y: baseY + h / 2,
          z: southZ,
          w: pw,
          h,
          d: wt,
          material: this.materials.wallUpper,
          colliderFloor: floor,
          label: `fac-south-pillar-${floor}-${px}`
        });
      }
      // Collider wajib penuh sepanjang dinding selatan terluar (Z = +13..+14, X: -15..+15) agar anti-tunnel
      this.collisionSystem.addCenteredCollider(floor, 0, maxZ + 0.5, wingW, 1.0, `fac-outer-south-full-${floor}`);
    }

    // 3. Fasad Kaca Koridor (Z = +5) + Plakat Abu-Abu Netral + Interior 4 Ruangan Fasilitas
    const doorH = BUILDING.DOOR_HEIGHT;
    const facadeZ = minZ;

    for (const fac of FACILITY_ROOMS) {
      const baseY = fac.floor === 1 ? 0 : h;
      const { minX: rx1, maxX: rx2 } = fac.bounds;
      const dMinX = fac.door.x - fac.door.width / 2;
      const dMaxX = fac.door.x + fac.door.width / 2;

      // Segmen partisi kaca kiri & kanan pintu (sill 0.9m + kaca + header atas)
      for (const [sMin, sMax, tag] of [[rx1, dMinX, 'l'], [dMaxX, rx2, 'r']]) {
        const sw = sMax - sMin;
        const sx = (sMin + sMax) / 2;
        this.createBox({
          x: sx,
          y: baseY + 0.45,
          z: facadeZ,
          w: sw,
          h: 0.9,
          d: wt,
          material: this.materials.wallLower,
          colliderFloor: fac.floor,
          label: `${fac.id}-sill-${tag}`
        });
        this.createBox({
          x: sx,
          y: baseY + 3.4,
          z: facadeZ,
          w: sw,
          h: 1.2,
          d: wt,
          material: this.materials.wallUpper
        });
        this.createBox({
          x: sx,
          y: baseY + 1.85,
          z: facadeZ,
          w: sw - 0.16,
          h: 1.9,
          d: 0.04,
          material: this.materials.glass,
          occluder: false
        });
      }

      // Ambang atas & kusen pintu
      this.createBox({
        x: fac.door.x,
        y: baseY + doorH + (h - doorH) / 2,
        z: facadeZ,
        w: fac.door.width,
        h: h - doorH,
        d: wt,
        material: this.materials.wallUpper
      });
      for (const jx of [dMinX + 0.05, dMaxX - 0.05]) {
        this.createBox({
          x: jx,
          y: baseY + doorH / 2,
          z: facadeZ,
          w: 0.1,
          h: doorH,
          d: wt + 0.06,
          material: this.materials.darkMetal,
          occluder: false
        });
      }

      // Jika pintu tertutup/dekoratif (Ruang Admin & Dosen), tutup dengan panel kaca + collider
      if (!fac.enterable) {
        this.createBox({
          x: fac.door.x,
          y: baseY + doorH / 2,
          z: facadeZ,
          w: fac.door.width - 0.16,
          h: doorH - 0.08,
          d: 0.06,
          material: this.materials.glass,
          occluder: false,
          colliderFloor: fac.floor,
          label: `${fac.id}-closed-door`
        });
      }

      // Plakat dinding fasilitas warna abu-abu netral (#64748B) menghadap koridor (-Z)
      const plaque = createWallPlaque({
        code: fac.code,
        title: fac.name,
        riasecLabel: fac.subtitle,
        accentColor: '#64748B'
      });
      plaque.position.set(dMaxX + 0.75, baseY + 1.6, facadeZ - wt / 2 - 0.04);
      plaque.rotation.y = Math.PI;
      this.group.add(plaque);

      this.buildFacilityInterior(fac, baseY);

      // Lantai PBR wood_floor untuk Kafe Kampus, Ruang Administrasi, Perpustakaan Mini, dan Ruang Rapat
      const fw = rx2 - rx1 - 0.3;
      const fd = ZONES.FACILITY_MAX_Z - ZONES.FACILITY_MIN_Z - 0.3;
      const facWoodMat = createTiledPBRMaterial('wood_floor', fw, fd, { polygonOffset: true });
      this.createBox({
        x: (rx1 + rx2) / 2,
        y: baseY + 0.016,
        z: centerZ,
        w: fw,
        h: 0.012,
        d: fd,
        material: facWoodMat,
        occluder: false
      });
    }
  }

  /**
   * Membangun interior prosedural bergaya Modern Academic untuk 4 ruangan fasilitas.
   */
  buildFacilityInterior(fac, baseY) {
    const bookColors = [0x2563eb, 0x0f766e, 0xd97706, 0x64748b, 0xbe123c];

    if (fac.id === 'kafe-kampus') {
      // Counter/Bar Kafe di belakang-kiri
      this.createBox({
        x: -11.2,
        y: baseY + 0.52,
        z: 11.4,
        w: 4.4,
        h: 1.04,
        d: 0.9,
        material: this.materials.wallUpper,
        occluder: false,
        colliderFloor: 1,
        label: 'cafe-counter'
      });
      this.createBox({
        x: -11.2,
        y: baseY + 1.07,
        z: 11.4,
        w: 4.5,
        h: 0.06,
        d: 0.96,
        material: this.materials.wood,
        occluder: false
      });
      // Mesin kopi minimalis di atas counter
      this.createBox({
        x: -12.2,
        y: baseY + 1.32,
        z: 11.4,
        w: 0.6,
        h: 0.44,
        d: 0.42,
        material: this.materials.darkMetal,
        occluder: false
      });

      // 4 set meja-kursi kafe modern (sleek_modern_dining_table_set.glb, 1 template di-clone 4x)
      const cafeDiningCoords = [
        [-11.6, 7.6],
        [-3.2, 7.4],
        [-6.8, 10.6],
        [-3.2, 10.6]
      ];
      loadGLBTemplate(CAFE_DINING_SET_URL, { targetHeight: CAFE_DINING_TARGET_HEIGHT })
        .then(({ template, size }) => {
          cafeDiningCoords.forEach(([tx, tz], idx) => {
            const instance = template.clone(true);
            instance.position.set(tx, baseY + 0.02, tz);
            this.group.add(instance);

            this.collisionSystem.addCenteredCollider(
              1,
              tx,
              tz,
              size.x,
              size.z,
              `cafe-dining-set-${idx + 1}`
            );
          });
        })
        .catch(() => {});
    } else if (fac.id === 'ruang-admin') {
      // 4 Meja kerja dosen/staf + 3 lemari arsip
      const adminDesks = [
        [4.0, 8.0],
        [10.5, 8.0],
        [4.0, 10.8],
        [10.5, 10.8]
      ];
      adminDesks.forEach(([dx, dz], idx) => {
        this.addFurniture(createOfficeDeskWithPC({ chairColor: 0x475569 }), {
          x: dx,
          y: baseY,
          z: dz,
          colliderFloor: 1,
          colliderW: 1.5,
          colliderD: 0.85,
          label: `admin-desk-${idx + 1}`
        });
      });
      for (const [cz, idx] of [[7.4, 1], [8.8, 2], [10.2, 3]]) {
        this.addFurniture(createFilingCabinet(), {
          x: 14.2,
          y: baseY,
          z: cz,
          rotY: -Math.PI / 2,
          colliderFloor: 1,
          colliderW: 0.6,
          colliderD: 0.6,
          label: `admin-cab-${idx}`
        });
      }
    } else if (fac.id === 'perpustakaan-mini') {
      // Rak-rak buku menempel dinding Barat, Selatan, dan Timur
      const buildBookshelf = (bx, bz, rotY, label) => {
        const rotated = Math.abs(Math.sin(rotY)) > 0.7;
        const shelfW = 2.0;
        const shelfD = 0.45;
        this.createBox({
          x: bx,
          y: baseY + 1.0,
          z: bz,
          w: rotated ? shelfD : shelfW,
          h: 2.0,
          d: rotated ? shelfW : shelfD,
          material: this.materials.wood,
          occluder: false,
          colliderFloor: 2,
          label
        });
        // Baris blok buku dekoratif di 3 tingkat rak
        for (let row = 0; row < 3; row++) {
          const mat = new THREE.MeshStandardMaterial({
            color: bookColors[(row + Math.abs(Math.round(bx + bz))) % bookColors.length],
            roughness: 0.7
          });
          this.createBox({
            x: bx + (rotated ? (bx < -7 ? 0.16 : -0.16) : 0),
            y: baseY + 0.5 + row * 0.55,
            z: bz + (rotated ? 0 : -0.16),
            w: rotated ? 0.16 : shelfW - 0.25,
            h: 0.28,
            d: rotated ? shelfW - 0.25 : 0.16,
            material: mat,
            occluder: false
          });
        }
      };

      buildBookshelf(-14.5, 7.2, Math.PI / 2, 'lib-shelf-w1');
      buildBookshelf(-14.5, 9.6, Math.PI / 2, 'lib-shelf-w2');
      buildBookshelf(-11.5, 12.5, 0, 'lib-shelf-s1');
      buildBookshelf(-7.5, 12.5, 0, 'lib-shelf-s2');
      buildBookshelf(-3.5, 12.5, 0, 'lib-shelf-s3');
      buildBookshelf(-0.5, 8.8, -Math.PI / 2, 'lib-shelf-e1');

      // 2 meja baca panjang beserta kursi
      for (const [tz, idx] of [[8.2, 1], [10.4, 2]]) {
        this.addFurniture(createStudentDesk({ width: 3.2, depth: 1.05, topColor: '#D6B892' }), {
          x: -7.5,
          y: baseY,
          z: tz,
          colliderFloor: 2,
          colliderW: 3.2,
          colliderD: 1.05,
          label: `lib-table-${idx}`
        });
        for (const cx of [-8.4, -6.6]) {
          this.addFurniture(createChair(0x475569), { x: cx, y: baseY, z: tz - 0.65, rotY: 0 });
          this.addFurniture(createChair(0x475569), { x: cx, y: baseY, z: tz + 0.65, rotY: Math.PI });
        }
      }
    } else if (fac.id === 'ruang-rapat') {
      // 1 meja rapat besar di tengah + 8 kursi mengelilinginya + papan tulis presentasi
      this.addFurniture(createStudentDesk({ width: 4.8, depth: 1.6, topColor: '#F8FAFC' }), {
        x: 7.5,
        y: baseY,
        z: 9.2,
        colliderFloor: 2,
        colliderW: 4.8,
        colliderD: 1.6,
        label: 'meeting-main-table'
      });
      for (const cx of [5.9, 7.5, 9.1]) {
        this.addFurniture(createChair(0x334155), { x: cx, y: baseY, z: 9.2 - 0.95, rotY: 0 });
        this.addFurniture(createChair(0x334155), { x: cx, y: baseY, z: 9.2 + 0.95, rotY: Math.PI });
      }
      this.addFurniture(createChair(0x334155), { x: 4.85, y: baseY, z: 9.2, rotY: Math.PI / 2 });
      this.addFurniture(createChair(0x334155), { x: 10.15, y: baseY, z: 9.2, rotY: -Math.PI / 2 });

      this.addFurniture(createWhiteboard(3.4), {
        x: 14.68,
        y: baseY + 1.85,
        z: 9.2,
        rotY: -Math.PI / 2
      });
    }
  }

  addFurniture(mesh, { x, y = 0, z, rotY = 0, colliderFloor = null, colliderW = 0, colliderD = 0, label = '' }) {
    mesh.position.set(x, y, z);
    mesh.rotation.y = rotY;
    this.group.add(mesh);
    if (colliderFloor && colliderW > 0 && colliderD > 0) {
      this.collisionSystem.addCenteredCollider(colliderFloor, x, z, colliderW, colliderD, label);
    }
    return mesh;
  }

  buildFoyerAndLounge() {
    // Lt 1 Foyer: Meja Resepsionis modern di sisi utara + aksen dinding Wood Slat di belakangnya
    this.addFurniture(createReceptionDesk(), {
      x: -18.5,
      y: 0,
      z: -7.2,
      colliderFloor: 1,
      colliderW: 2.8,
      colliderD: 0.85,
      label: 'foyer-reception'
    });
    this.createBox({
      x: -18.5,
      y: 2.0,
      z: -9.88,
      w: 4.4,
      h: 3.7,
      d: 0.06,
      material: this.materials.woodSlat,
      occluder: false
    });

    // Lt 2 Lounge: aksen dinding Wood Slat di belakang Set Sofa Utama
    this.createBox({
      x: -19.0,
      y: BUILDING.FLOOR_HEIGHT + 2.0,
      z: -9.88,
      w: 4.4,
      h: 3.7,
      d: 0.06,
      material: this.materials.woodSlat,
      occluder: false
    });
  }

  /**
   * Membangun Ruang Tangga Beton Bentuk U (X: +12..+20):
   * - Flight 1: X 12.6->17.4, Z 2.2..4.4, naik Y 0->2
   * - Bordes: X 17.4..19.7, Z -0.4..4.4, Y = 2
   * - Flight 2: X 17.4->12.6, Z -0.4..1.8, naik Y 2->4
   */
  buildUStairwell() {
    const wt = BUILDING.WALL_THICKNESS;
    const h = BUILDING.FLOOR_HEIGHT;
    const hTotal = h * 2;
    const {
      ENTRY_X,
      LANDING_X,
      WALL_EAST_X,
      FLIGHT1_MIN_Z,
      FLIGHT1_MAX_Z,
      FLIGHT2_MIN_Z,
      FLIGHT2_MAX_Z,
      STEPS_PER_FLIGHT
    } = STAIRS_U;

    // Dinding belakang ruang tangga (Z = -0.53, X: 15..23)
    this.createBox({
      x: 19.0,
      y: hTotal / 2,
      z: FLIGHT2_MIN_Z - wt / 2,
      w: 8.0,
      h: hTotal,
      d: wt,
      material: this.materials.wallUpper
    });
    this.collisionSystem.addStairwellCollider(19.0, FLIGHT2_MIN_Z - wt / 2, 8.0, wt, 'stairwell-north');

    // Dinding pemisah di X = 15 (Lt 1 terbuka di Z 2.2..5.0; Lt 2 terbuka di Z -0.4..1.8)
    // Lt 1 bagian ambang bawah tangga (Z: -0.53..1.8, tinggi 3.70 agar tepat di bawah pelat jembatan Lt 2)
    this.createBox({
      x: ZONES.RIGHT_START_X,
      y: (h - BUILDING.SLAB_THICKNESS) / 2,
      z: (-0.53 + FLIGHT2_MAX_Z) / 2,
      w: wt,
      h: h - BUILDING.SLAB_THICKNESS,
      d: FLIGHT2_MAX_Z - (-0.53),
      material: this.materials.wallUpper,
      colliderFloor: 1,
      label: 'stairwell-entry-block-lt1-a'
    });
    // Lt 1 bagian antara Z 1.8..2.2 (tinggi penuh 4.0)
    this.createBox({
      x: ZONES.RIGHT_START_X,
      y: h / 2,
      z: (FLIGHT2_MAX_Z + FLIGHT1_MIN_Z) / 2,
      w: wt,
      h,
      d: FLIGHT1_MIN_Z - FLIGHT2_MAX_Z,
      material: this.materials.wallUpper,
      colliderFloor: 1,
      label: 'stairwell-entry-block-lt1-b'
    });
    // Lt 2 bagian selatan (Z: 1.8..5.13)
    this.createBox({
      x: ZONES.RIGHT_START_X,
      y: h + h / 2,
      z: (FLIGHT2_MAX_Z + 5.13) / 2,
      w: wt,
      h,
      d: 5.13 - FLIGHT2_MAX_Z,
      material: this.materials.wallUpper,
      colliderFloor: 2,
      label: 'stairwell-exit-block-lt2'
    });

    // Papan Gantung Plafon di pintu masuk Ruang Tangga Lt 1
    const stairSign = createHangingSign({
      code: 'LT 2',
      title: 'C4 • C5 • C6',
      arrow: 'NAIK LT 2 →',
      width: 2.5,
      height: 0.6,
      rodLength: 0.5
    });
    stairSign.position.set(14.3, 3.2, 3.6);
    stairSign.rotation.y = -Math.PI / 2;
    this.group.add(stairSign);

    // Dinding parapet pemisah tengah miring menggunakan ExtrudeGeometry (Z: 1.8..2.2, X: 12.0..17.55)
    // Profil atas mengikuti sudut Flight 2 (Y=2+1.05 di bordes -> Y=4+1.05 di Lt 2) dan menyatu penuh ke Y=0
    const run = LANDING_X - ENTRY_X; // 4.8m
    const dividerW = FLIGHT1_MIN_Z - FLIGHT2_MAX_Z; // 0.40m
    const dividerZ = (FLIGHT1_MIN_Z + FLIGHT2_MAX_Z) / 2; // 2.0
    const parapetH = 1.05;
    const parapetStartX = ZONES.RIGHT_START_X; // 12.0
    const parapetEndX = LANDING_X + 0.15; // 17.55

    const parapetShape = new THREE.Shape();
    parapetShape.moveTo(parapetStartX, 0);
    parapetShape.lineTo(parapetEndX, 0);
    parapetShape.lineTo(parapetEndX, STAIRS_U.MID_Y + parapetH);
    parapetShape.lineTo(LANDING_X, STAIRS_U.MID_Y + parapetH);
    parapetShape.lineTo(ENTRY_X, STAIRS_U.END_Y + parapetH);
    parapetShape.lineTo(parapetStartX, STAIRS_U.END_Y + parapetH);
    parapetShape.closePath();

    const parapetGeo = new THREE.ExtrudeGeometry(parapetShape, {
      depth: dividerW,
      bevelEnabled: false
    });
    const parapetMesh = new THREE.Mesh(parapetGeo, this.materials.wallUpper);
    parapetMesh.position.set(0, 0, FLIGHT2_MAX_Z);
    parapetMesh.castShadow = true;
    parapetMesh.receiveShadow = true;
    this.group.add(parapetMesh);

    this.collisionSystem.addStairwellCollider(
      (parapetStartX + parapetEndX) / 2,
      dividerZ,
      parapetEndX - parapetStartX,
      dividerW,
      'stairwell-center-divider'
    );

    // Bordes tengah datar di Y = 2.0 (rapat X: 17.4..20.0, Z: -0.4..5.0)
    this.createBox({
      x: (LANDING_X + WALL_EAST_X) / 2,
      y: STAIRS_U.MID_Y - 0.15,
      z: (FLIGHT2_MIN_Z + FLIGHT1_MAX_Z) / 2,
      w: WALL_EAST_X - LANDING_X,
      h: 0.3,
      d: FLIGHT1_MAX_Z - FLIGHT2_MIN_Z,
      material: this.materials.stairConcrete,
      occluder: false
    });

    // Flight 1 (Y: 0 -> 2, X: 12.6 -> 17.4, Z: 2.2..5.0) + Flight 2 (Y: 2 -> 4, X: 17.4 -> 12.6, Z: -0.4..1.8)
    const stepW = run / STEPS_PER_FLIGHT; // 0.6m
    const stepH = 2.0 / STEPS_PER_FLIGHT; // 0.25m
    const flight1W = FLIGHT1_MAX_Z - FLIGHT1_MIN_Z; // 2.8m
    const flight1Z = (FLIGHT1_MIN_Z + FLIGHT1_MAX_Z) / 2; // 3.6
    const flight2W = FLIGHT2_MAX_Z - FLIGHT2_MIN_Z; // 2.2m
    const flight2Z = (FLIGHT2_MIN_Z + FLIGHT2_MAX_Z) / 2; // 0.7

    // Pelat bawah miring (soffit) Flight 1 & Flight 2 menyesuaikan lebar penuh masing-masing
    const slopeLen = Math.hypot(run, 2.0);
    const slopeAngle = Math.atan2(2.0, run);
    const soffit1 = new THREE.Mesh(
      new THREE.BoxGeometry(slopeLen, 0.22, flight1W),
      this.materials.wallLower
    );
    soffit1.position.set((ENTRY_X + LANDING_X) / 2, 1.0 - 0.18, flight1Z);
    soffit1.rotation.z = slopeAngle;
    this.group.add(soffit1);

    const soffit2 = new THREE.Mesh(
      new THREE.BoxGeometry(slopeLen, 0.22, flight2W),
      this.materials.wallLower
    );
    soffit2.position.set((ENTRY_X + LANDING_X) / 2, 3.0 - 0.18, flight2Z);
    soffit2.rotation.z = -slopeAngle;
    this.group.add(soffit2);

    const nosingGeo1 = new THREE.BoxGeometry(0.05, 0.016, flight1W);
    const nosingGeo2 = new THREE.BoxGeometry(0.05, 0.016, flight2W);
    const nosingInst1 = new THREE.InstancedMesh(nosingGeo1, this.materials.stairNosing, STEPS_PER_FLIGHT);
    const nosingInst2 = new THREE.InstancedMesh(nosingGeo2, this.materials.stairNosing, STEPS_PER_FLIGHT);
    const dummy = new THREE.Object3D();

    for (let i = 0; i < STEPS_PER_FLIGHT; i++) {
      // Flight 1 step
      const x1 = ENTRY_X + (i + 0.5) * stepW;
      const y1 = (i + 0.5) * stepH;
      this.createBox({
        x: x1,
        y: y1,
        z: flight1Z,
        w: stepW + 0.02,
        h: stepH,
        d: flight1W,
        material: this.materials.stairConcrete,
        occluder: false
      });
      dummy.position.set(ENTRY_X + i * stepW + 0.03, (i + 1) * stepH + 0.008, flight1Z);
      dummy.rotation.set(0, 0, 0);
      dummy.updateMatrix();
      nosingInst1.setMatrixAt(i, dummy.matrix);

      // Flight 2 step
      const x2 = LANDING_X - (i + 0.5) * stepW;
      const y2 = STAIRS_U.MID_Y + (i + 0.5) * stepH;
      this.createBox({
        x: x2,
        y: y2,
        z: flight2Z,
        w: stepW + 0.02,
        h: stepH,
        d: flight2W,
        material: this.materials.stairConcrete,
        occluder: false
      });
      dummy.position.set(LANDING_X - i * stepW - 0.03, STAIRS_U.MID_Y + (i + 1) * stepH + 0.008, flight2Z);
      dummy.rotation.set(0, 0, 0);
      dummy.updateMatrix();
      nosingInst2.setMatrixAt(i, dummy.matrix);
    }

    nosingInst1.instanceMatrix.needsUpdate = true;
    nosingInst2.instanceMatrix.needsUpdate = true;
    this.group.add(nosingInst1);
    this.group.add(nosingInst2);

    // Handrail stainless miring menempel rapat di sisi dalam dinding parapet (jarak bracket 0.06 unit, ujung tepat di ENTRY_X..LANDING_X)
    const railGeo = new THREE.CylinderGeometry(0.032, 0.032, slopeLen, 10);
    const bracketGeo = new THREE.CylinderGeometry(0.015, 0.015, 0.06, 8);
    const bracketOffset = 0.06;
    const railHeight = 0.92;

    // Handrail Flight 1 (sisi Selatan parapet, Z = 2.2 + 0.06)
    const rail1 = new THREE.Mesh(railGeo, this.materials.stainless);
    rail1.position.set((ENTRY_X + LANDING_X) / 2, 1.0 + railHeight, FLIGHT1_MIN_Z + bracketOffset);
    rail1.rotation.z = Math.PI / 2 + slopeAngle;
    this.group.add(rail1);

    // Handrail Flight 2 (sisi Utara parapet, Z = 1.8 - 0.06)
    const rail2 = new THREE.Mesh(railGeo, this.materials.stainless);
    rail2.position.set((ENTRY_X + LANDING_X) / 2, 3.0 + railHeight, FLIGHT2_MAX_Z - bracketOffset);
    rail2.rotation.z = Math.PI / 2 - slopeAngle;
    this.group.add(rail2);

    // Bracket penghubung handrail ke dinding parapet
    for (const t of [0.1, 0.5, 0.9]) {
      const bx = ENTRY_X + t * run;
      const b1 = new THREE.Mesh(bracketGeo, this.materials.stainless);
      b1.rotation.x = Math.PI / 2;
      b1.position.set(bx, STAIRS_U.START_Y + t * 2.0 + railHeight, FLIGHT1_MIN_Z + bracketOffset / 2);
      this.group.add(b1);

      const b2 = new THREE.Mesh(bracketGeo, this.materials.stainless);
      b2.rotation.x = Math.PI / 2;
      b2.position.set(bx, STAIRS_U.END_Y - t * 2.0 + railHeight, FLIGHT2_MAX_Z - bracketOffset / 2);
      this.group.add(b2);
    }
  }

  /**
   * Membangun fasad kelas (Z = 0), pintu + transom, jendela koridor lebar,
   * kolom aksen Cobalt Blue (#2563EB), dan Plakat Dinding C1-C6.
   */
  buildClassroom(room) {
    const { minX, maxX, minZ, maxZ } = room.bounds;
    const baseY = room.floor === 1 ? 0 : BUILDING.FLOOR_HEIGHT;
    const h = BUILDING.FLOOR_HEIGHT;
    const wt = BUILDING.WALL_THICKNESS;
    const doorW = BUILDING.DOOR_WIDTH; // 2.2m
    const doorH = BUILDING.DOOR_HEIGHT; // 2.8m

    // Lantai PBR wood_floor di dalam kelas C1-C6 (tegas tanpa Z-fighting)
    const rw = maxX - minX - 0.28;
    const rd = maxZ - minZ - 0.28;
    const roomFloorMat = createTiledPBRMaterial('wood_floor', rw, rd, { polygonOffset: true });

    this.createBox({
      x: (minX + maxX) / 2,
      y: baseY + 0.016,
      z: (minZ + maxZ) / 2,
      w: rw,
      h: 0.012,
      d: rd,
      material: roomFloorMat,
      occluder: false
    });

    // Dinding partisi Barat & Timur antar kelas (Z: -10..0) + wainscoting & plint lantai
    for (const wx of [minX, maxX]) {
      this.createBox({
        x: wx,
        y: baseY + h / 2,
        z: (minZ + maxZ) / 2,
        w: wt,
        h,
        d: maxZ - minZ,
        material: this.materials.wallUpper,
        colliderFloor: room.floor,
        label: `${room.code}-wall-${wx}`
      });
      this.addTwoToneTrim({ x: wx, baseY, z: (minZ + maxZ) / 2, w: wt, d: maxZ - minZ });
    }

    // Kolom pemisah aksen Cobalt Blue (#2563EB) di fasad koridor (Z = 0)
    for (const colX of [minX, maxX]) {
      this.createBox({
        x: colX,
        y: baseY + h / 2,
        z: maxZ + 0.06,
        w: 0.24,
        h,
        d: wt + 0.12,
        material: this.materials.cobaltAccent,
        occluder: false
      });
    }

    // Fasad Kelas (Z = 0): Pintu di X = minX + 2.0 (celah [minX+0.9, minX+3.1]), Jendela lebar di kanan
    const doorMinX = room.door.x - doorW / 2;
    const doorMaxX = room.door.x + doorW / 2;

    // Segmen kiri pintu
    const leftSegW = doorMinX - minX;
    this.createBox({
      x: minX + leftSegW / 2,
      y: baseY + h / 2,
      z: maxZ,
      w: leftSegW,
      h,
      d: wt,
      material: this.materials.wallUpper,
      colliderFloor: room.floor,
      label: `${room.code}-facade-l`
    });
    this.addTwoToneTrim({ x: minX + leftSegW / 2, baseY, z: maxZ, w: leftSegW, d: wt });

    // Ambang atas pintu + kusen + kaca transom
    this.createBox({
      x: room.door.x,
      y: baseY + doorH + (h - doorH) / 2,
      z: maxZ,
      w: doorW,
      h: h - doorH,
      d: wt,
      material: this.materials.wallUpper
    });
    this.createBox({
      x: doorMinX + 0.05,
      y: baseY + doorH / 2,
      z: maxZ,
      w: 0.1,
      h: doorH,
      d: wt + 0.06,
      material: this.materials.darkMetal,
      occluder: false
    });
    this.createBox({
      x: doorMaxX - 0.05,
      y: baseY + doorH / 2,
      z: maxZ,
      w: 0.1,
      h: doorH,
      d: wt + 0.06,
      material: this.materials.darkMetal,
      occluder: false
    });
    this.createBox({
      x: room.door.x,
      y: baseY + doorH - 0.04,
      z: maxZ,
      w: doorW,
      h: 0.08,
      d: wt + 0.06,
      material: this.materials.darkMetal,
      occluder: false
    });
    // Transom window di atas pintu
    this.createBox({
      x: room.door.x,
      y: baseY + doorH - 0.5,
      z: maxZ,
      w: doorW,
      h: 0.06,
      d: wt + 0.06,
      material: this.materials.darkMetal,
      occluder: false
    });
    this.createBox({
      x: room.door.x,
      y: baseY + doorH - 0.27,
      z: maxZ,
      w: doorW - 0.18,
      h: 0.38,
      d: 0.04,
      material: this.materials.glass,
      occluder: false
    });

    // Jendela koridor lebar di sebelah kanan pintu (agar interior meja terlihat jelas)
    const winMinX = doorMaxX + 0.9;
    const winMaxX = maxX - 0.4;
    const winW = winMaxX - winMinX;
    const winCenterX = (winMinX + winMaxX) / 2;

    // Pilar antara pintu & jendela (tempat Plakat Dinding)
    const pillarW = winMinX - doorMaxX;
    this.createBox({
      x: doorMaxX + pillarW / 2,
      y: baseY + h / 2,
      z: maxZ,
      w: pillarW,
      h,
      d: wt,
      material: this.materials.wallUpper,
      colliderFloor: room.floor,
      label: `${room.code}-plaque-pillar`
    });
    this.addTwoToneTrim({ x: doorMaxX + pillarW / 2, baseY, z: maxZ, w: pillarW, d: wt });

    // Tembok kecil di kanan jendela
    this.createBox({
      x: maxX - 0.2,
      y: baseY + h / 2,
      z: maxZ,
      w: 0.4,
      h,
      d: wt,
      material: this.materials.wallUpper,
      colliderFloor: room.floor,
      label: `${room.code}-facade-r`
    });

    // Sill bawah & header atas jendela koridor kelas
    this.createBox({
      x: winCenterX,
      y: baseY + 0.55,
      z: maxZ,
      w: winW,
      h: 1.1,
      d: wt,
      material: this.materials.wallLower,
      colliderFloor: room.floor,
      label: `${room.code}-win-sill`
    });
    this.createBox({
      x: winCenterX,
      y: baseY + 3.45,
      z: maxZ,
      w: winW,
      h: 1.1,
      d: wt,
      material: this.materials.wallUpper
    });
    this.createBox({
      x: winCenterX,
      y: baseY + 2.0,
      z: maxZ,
      w: winW,
      h: 1.8,
      d: 0.04,
      material: this.materials.glass,
      occluder: false
    });

    // Plakat Dinding Cobalt Blue di samping pintu
    const meta = ROOM_SIGN_META[room.code] || { title: room.name, riasecLabel: room.code };
    const plaque = createWallPlaque({
      code: room.code,
      title: meta.title,
      riasecLabel: meta.riasecLabel
    });
    plaque.position.set(doorMaxX + pillarW / 2, baseY + 1.6, maxZ + wt / 2 + 0.04);
    this.group.add(plaque);
    this.roomSigns.set(room.code, { plaque });
  }

  /**
   * Mengisi interior ruang kelas C1-C6 (10x10 unit) dengan papan tulis, meja mentor di depan,
   * dan formasi terstruktur 3x4 set bangku siswa (deskchair.glb) menghadap papan tulis.
   */
  buildRoomFurniture(room) {
    const baseY = room.floor === 1 ? 0 : BUILDING.FLOOR_HEIGHT;
    const { minX, maxX, minZ } = room.bounds;
    const wallNorthZ = minZ + 0.16;

    // Papan tulis di dinding depan (Utara, -Z) untuk seluruh kelas C1-C6
    this.addFurniture(createWhiteboard(3.2), {
      x: (minX + maxX) / 2,
      y: baseY + 1.85,
      z: wallNorthZ
    });

    // Meja Mentor di area depan kelas dekat papan tulis, menghadap ke arah siswa (+Z)
    this.addFurniture(createOfficeDeskWithPC({ chairColor: room.color }), {
      x: minX + 2.2,
      y: baseY,
      z: minZ + 1.25,
      rotY: Math.PI,
      colliderFloor: room.floor,
      colliderW: 1.5,
      colliderD: 1.05,
      label: `${room.code.toLowerCase()}-mentor-desk`
    });

    this.placeClassroomDeskChairs(room);
  }

  /**
   * Menempatkan 12 set meja-kursi (4 baris x 3 kolom simetris) dari template deskchair.glb
   * yang di-load sekali dan di-clone untuk setiap kelas C1-C6.
   */
  placeClassroomDeskChairs(room) {
    const baseY = room.floor === 1 ? 0 : BUILDING.FLOOR_HEIGHT;
    const { minX, maxX, minZ } = room.bounds;
    const roomCenterX = (minX + maxX) / 2;
    const rotY = -Math.PI / 2; // Menghadap -Z (ke arah papan tulis di dinding Utara)

    loadGLBTemplate(DESKCHAIR_MODEL_URL, { targetHeight: DESKCHAIR_TARGET_HEIGHT })
      .then(({ template, size }) => {
        // Setelah rotY = -PI/2, lebar sepanjang X adalah size.z dan kedalaman sepanjang Z adalah size.x
        const seatW = size.z;
        const seatD = size.x;
        const { rows, cols, colSpacing, rowSpacing, aisleWidth, frontClearance, sideMargin } =
          CLASSROOM_SEAT_CONFIG;

        const usableHalfW = (maxX - minX) / 2 - sideMargin;
        const maxColStep = usableHalfW - seatW / 2;
        const stepX = Math.min(maxColStep, Math.max(colSpacing, seatW + aisleWidth * 0.8));

        const colXs = [];
        const halfCols = (cols - 1) / 2;
        for (let c = 0; c < cols; c++) {
          colXs.push(roomCenterX + (c - halfCols) * stepX);
        }

        const startZ = minZ + frontClearance + seatD / 2;

        for (let r = 0; r < rows; r++) {
          const z = startZ + r * rowSpacing;
          for (let c = 0; c < colXs.length; c++) {
            const x = colXs[c];
            const instance = template.clone(true);
            instance.position.set(x, baseY + 0.02, z);
            instance.rotation.y = rotY;
            this.group.add(instance);

            this.collisionSystem.addCenteredCollider(
              room.floor,
              x,
              z,
              seatW,
              seatD,
              `${room.code}-desk-${r}-${c}`
            );
          }
        }
      })
      .catch(() => {});
  }

  /**
   * Menyusun 1 set Formasi Sofa 1-1-1 di dalam satu THREE.Group:
   * 1 Carpet_Round + 1 sofadouble di tengah belakang + 2 sofasingle menyerong di kiri-kanan.
   */
  placeSofaUSet({ centerX, centerZ, floorY, rotationY = 0, carpetSize = 2.8 }) {
    const floor = floorY >= BUILDING.FLOOR_HEIGHT ? 2 : 1;
    const setGroup = new THREE.Group();
    setGroup.name = `SofaUSet_F${floor}`;
    setGroup.position.set(centerX, floorY, centerZ);
    setGroup.rotation.y = rotationY;
    this.group.add(setGroup);
    setGroup.updateMatrixWorld(true);

    const items = [
      { file: 'Carpet_Round.fbx', targetSize: carpetSize, pos: { x: 0, y: 0.02, z: 0 }, rotY: 0, hasCollider: false },
      { file: 'sofadouble.fbx', targetHeight: 0.85, pos: { x: 0, y: 0, z: -1.55 }, rotY: 0, hasCollider: true },
      { file: 'sofasingle.fbx', targetHeight: 0.85, pos: { x: -1.65, y: 0, z: -0.15 }, rotY: Math.PI / 2.6, hasCollider: true },
      { file: 'sofasingle.fbx', targetHeight: 0.85, pos: { x: 1.65, y: 0, z: -0.15 }, rotY: -Math.PI / 2.6, hasCollider: true }
    ];

    for (const item of items) {
      loadAndFitModel(item.file, {
        targetHeight: item.targetHeight,
        targetSize: item.targetSize,
        position: item.pos,
        rotationY: item.rotY
      })
        .then((model) => {
          setGroup.add(model);
          setGroup.updateMatrixWorld(true);
          if (item.hasCollider) {
            const box = new THREE.Box3().setFromObject(model);
            this.collisionSystem.addBoxCollider(
              floor,
              box.min.x,
              box.max.x,
              box.min.z,
              box.max.z,
              `sofa-u-${item.file}`
            );
          }
        })
        .catch(() => {
          // Error sudah dicatat oleh modelLoader dengan [ModelLoader] GAGAL
        });
    }
  }

  /**
   * Formasi Sofa 1-1-1 di Foyer Lt 1 & Lounge Lt 2, ditambah tempat sampah & tanaman pot FBX.
   */
  buildFbxDecorations() {
    // 1. Foyer Lantai 1 (Y = 0): 1 set menghadap -X (sofadouble membelakangi dinding sekat C1)
    this.placeSofaUSet({
      centerX: -17.3,
      centerZ: -3.0,
      floorY: 0,
      rotationY: -Math.PI / 2,
      carpetSize: 2.8
    });

    // 2. Lounge Lantai 2 (Y = 4): 1 set di tengah-belakang Lounge menghadap +Z (ke koridor)
    this.placeSofaUSet({
      centerX: -19.0,
      centerZ: -5.5,
      floorY: BUILDING.FLOOR_HEIGHT,
      rotationY: 0,
      carpetSize: 2.8
    });

    const props = [];

    // 3. Tempat Sampah Besar (Trashcan_Green.fbx, targetHeight 0.85) — HANYA 2 unit (dekat Tangga U Lt 1 & Lt 2)
    props.push({ file: 'Trashcan_Green.fbx', targetHeight: 0.85, x: 14.2, y: 0, z: 4.2, rotY: 0 });
    props.push({ file: 'Trashcan_Green.fbx', targetHeight: 0.85, x: 14.2, y: BUILDING.FLOOR_HEIGHT, z: 4.2, rotY: 0 });

    // 4. Tempat Sampah Kecil (Trashcan_Cylindric.fbx, targetHeight 0.70) — 8 unit total
    // 6 unit di dalam C1-C6 (Z = -0.8, tergeser +1.8 dari tengah pintu)
    for (const room of ROOM_LAYOUTS) {
      const baseY = room.floor === 1 ? 0 : BUILDING.FLOOR_HEIGHT;
      props.push({
        file: 'Trashcan_Cylindric.fbx',
        targetHeight: 0.70,
        x: room.door.x + 1.8,
        y: baseY,
        z: -0.8,
        rotY: 0
      });
    }
    // 1 unit di Kafe Kampus (Lt 1) samping meja counter & 1 unit di Perpustakaan Mini (Lt 2) dekat pintu masuk
    props.push({ file: 'Trashcan_Cylindric.fbx', targetHeight: 0.70, x: -8.5, y: 0, z: 11.4, rotY: 0 });
    props.push({ file: 'Trashcan_Cylindric.fbx', targetHeight: 0.70, x: -5.5, y: BUILDING.FLOOR_HEIGHT, z: 5.7, rotY: 0 });

    // 5. Tanaman Pot (Houseplant_1: 1.25, Houseplant_7: 1.15, Houseplant_8: 1.30) — jauh dari tempat sampah
    // Foyer Lt 1 (2 pot) & Lounge Lt 2 (2 pot)
    props.push({ file: 'Houseplant_1.fbx', targetHeight: 1.25, x: -21.8, y: 0, z: -8.8, rotY: 0.3 });
    props.push({ file: 'Houseplant_7.fbx', targetHeight: 1.15, x: -15.9, y: 0, z: -8.8, rotY: 1.1 });
    props.push({ file: 'Houseplant_1.fbx', targetHeight: 1.25, x: -21.8, y: BUILDING.FLOOR_HEIGHT, z: -8.8, rotY: 0.4 });
    props.push({ file: 'Houseplant_8.fbx', targetHeight: 1.30, x: -15.9, y: BUILDING.FLOOR_HEIGHT, z: -8.8, rotY: 1.5 });

    // Ruang Kelas C1-C6 (masing-masing 1 pot di pojok belakang Z = -9.2)
    const roomPlantMap = {
      C1: { file: 'Houseplant_8.fbx', targetHeight: 1.30 },
      C2: { file: 'Houseplant_1.fbx', targetHeight: 1.25 },
      C3: { file: 'Houseplant_7.fbx', targetHeight: 1.15 },
      C4: { file: 'Houseplant_7.fbx', targetHeight: 1.15 },
      C5: { file: 'Houseplant_8.fbx', targetHeight: 1.30 },
      C6: { file: 'Houseplant_1.fbx', targetHeight: 1.25 }
    };
    ROOM_LAYOUTS.forEach((room, idx) => {
      const baseY = room.floor === 1 ? 0 : BUILDING.FLOOR_HEIGHT;
      const cfg = roomPlantMap[room.code];
      if (!cfg) return;
      props.push({
        file: cfg.file,
        targetHeight: cfg.targetHeight,
        x: room.bounds.maxX - 0.85,
        y: baseY,
        z: -9.2,
        rotY: idx * 0.6
      });
    });

    // Kafe Kampus Lt 1 (1 pot dekat jendela) & Ruang Rapat Lt 2 (1 pot di sudut)
    props.push({ file: 'Houseplant_7.fbx', targetHeight: 1.15, x: -1.0, y: 0, z: 12.1, rotY: 0.8 });
    props.push({ file: 'Houseplant_8.fbx', targetHeight: 1.30, x: 1.1, y: BUILDING.FLOOR_HEIGHT, z: 12.1, rotY: 0.5 });

    for (const p of props) {
      loadAndFitModel(p.file, {
        targetHeight: p.targetHeight,
        position: { x: p.x, y: p.y, z: p.z },
        rotationY: p.rotY
      })
        .then((model) => {
          this.group.add(model);
        })
        .catch(() => {});
    }
  }

  buildCeilingLedPanels() {
    const panels = [];
    const yLt1 = BUILDING.FLOOR_HEIGHT - BUILDING.SLAB_THICKNESS - 0.02;
    const yLt2 = BUILDING.FLOOR_HEIGHT * 2 - 0.02;

    // Lantai 1: HANYA sampai X <= 11 (berhenti sebelum lubang Tangga U di X >= 15)
    for (const x of [-19, -13, -7, -1, 5, 11]) {
      panels.push({ x, y: yLt1, z: 2.5 });
    }
    // Lantai 2 (plafon atap Y = 8): sepanjang koridor + 1 lampu di atas Ruang Tangga U
    for (const x of [-19, -13, -7, -1, 5, 11]) {
      panels.push({ x, y: yLt2, z: 2.5 });
    }
    panels.push({ x: 19, y: yLt2, z: 2.2 });

    for (const y of [yLt1, yLt2]) {
      // Di dalam setiap kelas 10x10 (Z = -5.0)
      for (const x of [-10, 0, 10]) {
        panels.push({ x, y, z: -5.0 });
      }
      // Di dalam 4 ruangan fasilitas selatan (Z = +9.0, X strictly within -15..+15)
      for (const x of [-10, -5, 5, 10]) {
        panels.push({ x, y, z: 9.0 });
      }
    }

    const ledInst = new THREE.InstancedMesh(
      new THREE.BoxGeometry(1.8, 0.04, 0.6),
      this.materials.ledPanel,
      panels.length
    );
    const dummy = new THREE.Object3D();
    panels.forEach((p, i) => {
      dummy.position.set(p.x, p.y, p.z);
      dummy.rotation.set(0, 0, 0);
      dummy.updateMatrix();
      ledInst.setMatrixAt(i, dummy.matrix);
    });
    ledInst.instanceMatrix.needsUpdate = true;
    this.group.add(ledInst);
  }
}
