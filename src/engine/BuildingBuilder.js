import * as THREE from 'three';
import {
  ATRIUM_VOID,
  BUILDING,
  EXIT_DOOR,
  ROOM_LAYOUTS,
  STAIRS
} from '../config/constants.js';

/**
 * Membangun gedung kampus indoor modern 2 lantai menggunakan placeholder geometry.
 * Menyediakan:
 * - Lantai 1 (y=0): Atrium Utama, Resepsionis, Bangku, Pintu KELUAR, Tangga Utama, C1-C3
 * - Lantai 2 (y=5): Balkon Mezanin berpagar kaca menghadap atrium, C4-C6
 * - Registrasi collider terpisah per lantai ke CollisionSystem
 * - Daftar mesh penghalang kamera (cameraOccluders) untuk raycast anti-tembus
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
    this.group = new THREE.Group();
    this.scene.add(this.group);

    this.materials = {
      floor1: new THREE.MeshStandardMaterial({ color: 0xe2e8f0, roughness: 0.85 }),
      floor2: new THREE.MeshStandardMaterial({ color: 0xcbd5e1, roughness: 0.8 }),
      wall: new THREE.MeshStandardMaterial({ color: 0xf8fafc, roughness: 0.9 }),
      outerWall: new THREE.MeshStandardMaterial({ color: 0xdbeafe, roughness: 0.85 }),
      ceiling: new THREE.MeshStandardMaterial({ color: 0xf1f5f9, roughness: 0.9 }),
      wood: new THREE.MeshStandardMaterial({ color: 0x92400e, roughness: 0.7 }),
      darkMetal: new THREE.MeshStandardMaterial({ color: 0x334155, roughness: 0.5, metalness: 0.3 }),
      stairStep: new THREE.MeshStandardMaterial({ color: 0x64748b, roughness: 0.7 }),
      glass: new THREE.MeshStandardMaterial({
        color: 0x7dd3fc,
        transparent: true,
        opacity: 0.35,
        roughness: 0.15,
        metalness: 0.1,
        side: THREE.DoubleSide
      }),
      exitGlow: new THREE.MeshStandardMaterial({
        color: 0x10b981,
        emissive: 0x059669,
        emissiveIntensity: 0.6,
        roughness: 0.3
      })
    };
  }

  /**
   * Membangun seluruh gedung dan mengembalikan daftar mesh untuk raycast kamera.
   * @returns {{ cameraOccluders: THREE.Object3D[] }}
   */
  build() {
    this.buildSlabsAndOuterWalls();
    this.buildAtriumFurniture();
    this.buildMainStaircase();
    this.buildMezzanineRailings();

    for (const room of ROOM_LAYOUTS) {
      this.buildRoom(room);
      this.buildRoomFurniture(room);
    }

    return { cameraOccluders: this.cameraOccluders };
  }

  /**
   * Helper membuat box mesh + mendaftarkan occluder & collider secara opsional.
   */
  createBox({
    x,
    y,
    z,
    w,
    h,
    d,
    material,
    occluder = true,
    colliderFloor = null,
    label = ''
  }) {
    const mesh = new THREE.Mesh(new THREE.BoxGeometry(w, h, d), material);
    mesh.position.set(x, y, z);
    mesh.receiveShadow = true;
    mesh.castShadow = true;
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

  /**
   * Membuat papan teks penanda ruangan / pintu menggunakan CanvasTexture lokal.
   */
  createSignPlate(text, bgColor, textColor, width = 3.2, height = 0.7) {
    const canvas = document.createElement('canvas');
    canvas.width = 512;
    canvas.height = 128;
    const ctx = canvas.getContext('2d');

    ctx.fillStyle = bgColor;
    ctx.fillRect(0, 0, canvas.width, canvas.height);
    ctx.strokeStyle = '#ffffff';
    ctx.lineWidth = 6;
    ctx.strokeRect(6, 6, canvas.width - 12, canvas.height - 12);

    ctx.fillStyle = textColor;
    ctx.font = 'bold 34px system-ui, sans-serif';
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    ctx.fillText(text, canvas.width / 2, canvas.height / 2);

    const texture = new THREE.CanvasTexture(canvas);
    const mat = new THREE.MeshBasicMaterial({ map: texture, side: THREE.DoubleSide });
    return new THREE.Mesh(new THREE.PlaneGeometry(width, height), mat);
  }

  buildSlabsAndOuterWalls() {
    const width = BUILDING.MAX_X - BUILDING.MIN_X; // 48
    const depth = BUILDING.MAX_Z - BUILDING.MIN_Z; // 46
    const centerX = (BUILDING.MIN_X + BUILDING.MAX_X) / 2; // 0
    const centerZ = (BUILDING.MIN_Z + BUILDING.MAX_Z) / 2; // -1
    const t = BUILDING.SLAB_THICKNESS;
    const wt = BUILDING.WALL_THICKNESS;
    const hTotal = BUILDING.FLOOR_HEIGHT * 2; // 10m

    // Lantai 1 (top surface y = 0)
    this.createBox({
      x: centerX,
      y: -t / 2,
      z: centerZ,
      w: width,
      h: t,
      d: depth,
      material: this.materials.floor1,
      occluder: true
    });

    // Lantai 2 / Mezanin (top surface y = 5, mengelilingi void atrium)
    const y2Slab = BUILDING.FLOOR_HEIGHT - t / 2;
    // Utara: Z in [-24, -8]
    this.createBox({
      x: 0,
      y: y2Slab,
      z: (-24 + ATRIUM_VOID.MIN_Z) / 2,
      w: width,
      h: t,
      d: ATRIUM_VOID.MIN_Z - BUILDING.MIN_Z,
      material: this.materials.floor2
    });
    // Selatan: Z in [10, 22]
    this.createBox({
      x: 0,
      y: y2Slab,
      z: (ATRIUM_VOID.MAX_Z + BUILDING.MAX_Z) / 2,
      w: width,
      h: t,
      d: BUILDING.MAX_Z - ATRIUM_VOID.MAX_Z,
      material: this.materials.floor2
    });
    // Barat: X in [-24, -9], Z in [-8, 10]
    this.createBox({
      x: (BUILDING.MIN_X + ATRIUM_VOID.MIN_X) / 2,
      y: y2Slab,
      z: (ATRIUM_VOID.MIN_Z + ATRIUM_VOID.MAX_Z) / 2,
      w: ATRIUM_VOID.MIN_X - BUILDING.MIN_X,
      h: t,
      d: ATRIUM_VOID.MAX_Z - ATRIUM_VOID.MIN_Z,
      material: this.materials.floor2
    });
    // Timur: X in [9, 24], Z in [-8, 10]
    this.createBox({
      x: (ATRIUM_VOID.MAX_X + BUILDING.MAX_X) / 2,
      y: y2Slab,
      z: (ATRIUM_VOID.MIN_Z + ATRIUM_VOID.MAX_Z) / 2,
      w: BUILDING.MAX_X - ATRIUM_VOID.MAX_X,
      h: t,
      d: ATRIUM_VOID.MAX_Z - ATRIUM_VOID.MIN_Z,
      material: this.materials.floor2
    });

    // Atap gedung (y = 10..10.4)
    this.createBox({
      x: centerX,
      y: hTotal + t / 2,
      z: centerZ,
      w: width,
      h: t,
      d: depth,
      material: this.materials.ceiling
    });

    // Dinding luar Barat, Timur, Utara (setinggi 10m untuk Lt 1 & Lt 2)
    this.createBox({
      x: BUILDING.MIN_X - wt / 2,
      y: hTotal / 2,
      z: centerZ,
      w: wt,
      h: hTotal,
      d: depth,
      material: this.materials.outerWall,
      colliderFloor: 'both',
      label: 'outer-west'
    });
    this.createBox({
      x: BUILDING.MAX_X + wt / 2,
      y: hTotal / 2,
      z: centerZ,
      w: wt,
      h: hTotal,
      d: depth,
      material: this.materials.outerWall,
      colliderFloor: 'both',
      label: 'outer-east'
    });
    this.createBox({
      x: centerX,
      y: hTotal / 2,
      z: BUILDING.MIN_Z - wt / 2,
      w: width,
      h: hTotal,
      d: wt,
      material: this.materials.outerWall,
      colliderFloor: 'both',
      label: 'outer-north'
    });

    // Dinding Selatan (Lt 1 punya celah Pintu KELUAR, Lt 2 penuh)
    const halfExit = EXIT_DOOR.width / 2;
    const southSideW = BUILDING.MAX_X - halfExit;
    this.createBox({
      x: -halfExit - southSideW / 2,
      y: BUILDING.FLOOR_HEIGHT / 2,
      z: BUILDING.MAX_Z + wt / 2,
      w: southSideW,
      h: BUILDING.FLOOR_HEIGHT,
      d: wt,
      material: this.materials.outerWall,
      colliderFloor: 1,
      label: 'outer-south-left'
    });
    this.createBox({
      x: halfExit + southSideW / 2,
      y: BUILDING.FLOOR_HEIGHT / 2,
      z: BUILDING.MAX_Z + wt / 2,
      w: southSideW,
      h: BUILDING.FLOOR_HEIGHT,
      d: wt,
      material: this.materials.outerWall,
      colliderFloor: 1,
      label: 'outer-south-right'
    });
    // Ambang atas pintu keluar & dinding Selatan Lt 2
    this.createBox({
      x: 0,
      y: BUILDING.FLOOR_HEIGHT * 1.5,
      z: BUILDING.MAX_Z + wt / 2,
      w: width,
      h: BUILDING.FLOOR_HEIGHT,
      d: wt,
      material: this.materials.outerWall,
      colliderFloor: 2,
      label: 'outer-south-floor2'
    });
    this.createBox({
      x: 0,
      y: (EXIT_DOOR.height + BUILDING.FLOOR_HEIGHT) / 2,
      z: BUILDING.MAX_Z + wt / 2,
      w: EXIT_DOOR.width,
      h: BUILDING.FLOOR_HEIGHT - EXIT_DOOR.height,
      d: wt,
      material: this.materials.outerWall
    });

    // Penanda Pintu KELUAR (Lantai 1)
    this.createBox({
      x: EXIT_DOOR.x,
      y: EXIT_DOOR.height / 2,
      z: BUILDING.MAX_Z - 0.05,
      w: EXIT_DOOR.width - 0.3,
      h: EXIT_DOOR.height,
      d: 0.12,
      material: this.materials.exitGlow,
      occluder: false,
      colliderFloor: 1,
      label: 'exit-door-portal'
    });
    const exitSign = this.createSignPlate('PINTU KELUAR', '#065f46', '#ecfdf5', 3.2, 0.75);
    exitSign.position.set(0, EXIT_DOOR.height + 0.55, BUILDING.MAX_Z - 0.25);
    exitSign.rotation.y = Math.PI;
    this.group.add(exitSign);
  }

  buildAtriumFurniture() {
    // Meja Resepsionis di Atrium Utama (Lt 1)
    this.createBox({
      x: 0,
      y: 0.55,
      z: 5.5,
      w: 4.4,
      h: 1.1,
      d: 1.2,
      material: this.materials.wood,
      occluder: false,
      colliderFloor: 1,
      label: 'reception-desk'
    });
    const infoSign = this.createSignPlate('RESEPSIONIS', '#1e293b', '#38bdf8', 2.6, 0.55);
    infoSign.position.set(0, 1.45, 6.12);
    this.group.add(infoSign);

    // 2 Bangku Indoor di Atrium
    for (const bx of [-6, 6]) {
      this.createBox({
        x: bx,
        y: 0.25,
        z: 9.0,
        w: 2.6,
        h: 0.5,
        d: 0.9,
        material: this.materials.darkMetal,
        occluder: false,
        colliderFloor: 1,
        label: `bench-${bx}`
      });
    }
  }

  buildMainStaircase() {
    const stepCount = STAIRS.STEP_COUNT;
    const stairWidth = STAIRS.MAX_X - STAIRS.MIN_X;
    const totalRun = STAIRS.START_Z - STAIRS.END_Z; // 10m
    const totalRise = STAIRS.END_Y - STAIRS.START_Y; // 5m
    const stepDepth = totalRun / stepCount;
    const stepHeight = totalRise / stepCount;

    // Visual anak tangga bertingkat
    for (let i = 0; i < stepCount; i++) {
      const y = (i + 0.5) * stepHeight;
      const z = STAIRS.START_Z - (i + 0.5) * stepDepth;
      this.createBox({
        x: 0,
        y,
        z,
        w: stairWidth,
        h: stepHeight,
        d: stepDepth + 0.04,
        material: this.materials.stairStep,
        occluder: false
      });
    }

    // Dinding pengaman samping tangga (collider di Lt 1 & Lt 2 agar pemain tetap di jalur ramp)
    const midZ = (STAIRS.START_Z + STAIRS.END_Z) / 2;
    for (const sideX of [STAIRS.MIN_X - 0.15, STAIRS.MAX_X + 0.15]) {
      this.createBox({
        x: sideX,
        y: 3.1,
        z: midZ,
        w: 0.25,
        h: 6.2,
        d: totalRun,
        material: this.materials.glass,
        occluder: false,
        colliderFloor: 'both',
        label: `stair-rail-${sideX}`
      });
    }

    // Penghalang bagian belakang bawah tangga khusus Lantai 1
    this.collisionSystem.addCenteredCollider(
      1,
      0,
      STAIRS.END_Z - 0.2,
      stairWidth,
      0.4,
      'stair-under-blocker-f1'
    );
  }

  buildMezzanineRailings() {
    const railH = 1.1;
    const railY = BUILDING.FLOOR_HEIGHT + railH / 2;
    const thick = 0.15;

    // Pagar kaca Barat (X = -9, Z in [-8, 10])
    this.createBox({
      x: ATRIUM_VOID.MIN_X,
      y: railY,
      z: (ATRIUM_VOID.MIN_Z + ATRIUM_VOID.MAX_Z) / 2,
      w: thick,
      h: railH,
      d: ATRIUM_VOID.MAX_Z - ATRIUM_VOID.MIN_Z,
      material: this.materials.glass,
      occluder: false,
      colliderFloor: 2,
      label: 'mezz-rail-west'
    });

    // Pagar kaca Timur (X = 9, Z in [-8, 10])
    this.createBox({
      x: ATRIUM_VOID.MAX_X,
      y: railY,
      z: (ATRIUM_VOID.MIN_Z + ATRIUM_VOID.MAX_Z) / 2,
      w: thick,
      h: railH,
      d: ATRIUM_VOID.MAX_Z - ATRIUM_VOID.MIN_Z,
      material: this.materials.glass,
      occluder: false,
      colliderFloor: 2,
      label: 'mezz-rail-east'
    });

    // Pagar kaca Selatan (Z = 10, X in [-9, 9])
    this.createBox({
      x: 0,
      y: railY,
      z: ATRIUM_VOID.MAX_Z,
      w: ATRIUM_VOID.MAX_X - ATRIUM_VOID.MIN_X,
      h: railH,
      d: thick,
      material: this.materials.glass,
      occluder: false,
      colliderFloor: 2,
      label: 'mezz-rail-south'
    });

    // Pagar kaca Utara (Z = -8), terbagi kiri & kanan agar celah tangga [-2, 2] terbuka
    const northSegW = STAIRS.MIN_X - ATRIUM_VOID.MIN_X; // 7m
    this.createBox({
      x: (ATRIUM_VOID.MIN_X + STAIRS.MIN_X) / 2,
      y: railY,
      z: ATRIUM_VOID.MIN_Z,
      w: northSegW,
      h: railH,
      d: thick,
      material: this.materials.glass,
      occluder: false,
      colliderFloor: 2,
      label: 'mezz-rail-north-left'
    });
    this.createBox({
      x: (STAIRS.MAX_X + ATRIUM_VOID.MAX_X) / 2,
      y: railY,
      z: ATRIUM_VOID.MIN_Z,
      w: northSegW,
      h: railH,
      d: thick,
      material: this.materials.glass,
      occluder: false,
      colliderFloor: 2,
      label: 'mezz-rail-north-right'
    });
  }

  /**
   * Membangun dinding partisi ruangan, karpet lantai berwarna, dan pintu lebar 3.5m.
   */
  buildRoom(room) {
    const { minX, maxX, minZ, maxZ } = room.bounds;
    const baseY = room.floor === 1 ? 0 : BUILDING.FLOOR_HEIGHT;
    const h = BUILDING.FLOOR_HEIGHT;
    const wt = BUILDING.WALL_THICKNESS;
    const doorW = BUILDING.DOOR_WIDTH;
    const doorH = BUILDING.DOOR_HEIGHT;

    const roomFloorMat = new THREE.MeshStandardMaterial({
      color: room.color,
      roughness: 0.75
    });
    const roomAccentMat = new THREE.MeshStandardMaterial({
      color: room.accentColor,
      roughness: 0.65
    });

    // Karpet lantai pembeda warna ruangan
    this.createBox({
      x: (minX + maxX) / 2,
      y: baseY + 0.02,
      z: (minZ + maxZ) / 2,
      w: maxX - minX - 0.6,
      h: 0.04,
      d: maxZ - minZ - 0.6,
      material: roomFloorMat,
      occluder: false
    });

    const cx = (minX + maxX) / 2;
    const cz = (minZ + maxZ) / 2;
    const w = maxX - minX;
    const d = maxZ - minZ;

    // Dinding samping & belakang ruangan (selain sisi pintu)
    if (room.door.wall !== 'north') {
      this.createBox({
        x: cx,
        y: baseY + h / 2,
        z: minZ,
        w,
        h,
        d: wt,
        material: this.materials.wall,
        colliderFloor: room.floor,
        label: `${room.code}-north`
      });
    }
    if (room.door.wall !== 'south') {
      this.createBox({
        x: cx,
        y: baseY + h / 2,
        z: maxZ,
        w,
        h,
        d: wt,
        material: this.materials.wall,
        colliderFloor: room.floor,
        label: `${room.code}-south`
      });
    }
    if (room.door.wall !== 'west') {
      this.createBox({
        x: minX,
        y: baseY + h / 2,
        z: cz,
        w: wt,
        h,
        d,
        material: this.materials.wall,
        colliderFloor: room.floor,
        label: `${room.code}-west`
      });
    }
    if (room.door.wall !== 'east') {
      this.createBox({
        x: maxX,
        y: baseY + h / 2,
        z: cz,
        w: wt,
        h,
        d,
        material: this.materials.wall,
        colliderFloor: room.floor,
        label: `${room.code}-east`
      });
    }

    // Dinding depan dengan celah pintu 3.5m
    const sign = this.createSignPlate(
      `${room.code}: ${room.name}`,
      '#0f172a',
      '#f8fafc',
      3.4,
      0.7
    );

    if (room.door.wall === 'east' || room.door.wall === 'west') {
      const wallX = room.door.x;
      const segD = (d - doorW) / 2;
      // Segmen Utara
      this.createBox({
        x: wallX,
        y: baseY + h / 2,
        z: minZ + segD / 2,
        w: wt,
        h,
        d: segD,
        material: roomAccentMat,
        colliderFloor: room.floor,
        label: `${room.code}-door-n`
      });
      // Segmen Selatan
      this.createBox({
        x: wallX,
        y: baseY + h / 2,
        z: maxZ - segD / 2,
        w: wt,
        h,
        d: segD,
        material: roomAccentMat,
        colliderFloor: room.floor,
        label: `${room.code}-door-s`
      });
      // Lintel di atas pintu
      this.createBox({
        x: wallX,
        y: baseY + doorH + (h - doorH) / 2,
        z: room.door.z,
        w: wt,
        h: h - doorH,
        d: doorW,
        material: roomAccentMat
      });

      const offsetSign = room.door.wall === 'east' ? 0.28 : -0.28;
      sign.position.set(wallX + offsetSign, baseY + doorH + 0.55, room.door.z);
      sign.rotation.y = room.door.wall === 'east' ? Math.PI / 2 : -Math.PI / 2;
    } else {
      // Pintu di sisi selatan (C2, C5)
      const wallZ = room.door.z;
      const segW = (w - doorW) / 2;
      this.createBox({
        x: minX + segW / 2,
        y: baseY + h / 2,
        z: wallZ,
        w: segW,
        h,
        d: wt,
        material: roomAccentMat,
        colliderFloor: room.floor,
        label: `${room.code}-door-w`
      });
      this.createBox({
        x: maxX - segW / 2,
        y: baseY + h / 2,
        z: wallZ,
        w: segW,
        h,
        d: wt,
        material: roomAccentMat,
        colliderFloor: room.floor,
        label: `${room.code}-door-e`
      });
      this.createBox({
        x: room.door.x,
        y: baseY + doorH + (h - doorH) / 2,
        z: wallZ,
        w: doorW,
        h: h - doorH,
        d: wt,
        material: roomAccentMat
      });

      sign.position.set(room.door.x, baseY + doorH + 0.55, wallZ + 0.28);
    }

    this.group.add(sign);
  }

  /**
   * Mengisi perabotan placeholder unik di setiap ruangan dengan collider lantai aktif.
   */
  buildRoomFurniture(room) {
    const baseY = room.floor === 1 ? 0 : BUILDING.FLOOR_HEIGHT;
    const { x: cx, z: cz } = room.center;

    if (room.code === 'C1') {
      // Bengkel Teknik: meja kerja & unit robotika
      this.createBox({
        x: cx - 2.2,
        y: baseY + 0.5,
        z: cz - 3.2,
        w: 3.0,
        h: 1.0,
        d: 1.4,
        material: this.materials.wood,
        occluder: false,
        colliderFloor: 1,
        label: 'c1-bench1'
      });
      this.createBox({
        x: cx - 2.2,
        y: baseY + 0.5,
        z: cz + 3.2,
        w: 3.0,
        h: 1.0,
        d: 1.4,
        material: this.materials.darkMetal,
        occluder: false,
        colliderFloor: 1,
        label: 'c1-bench2'
      });
    } else if (room.code === 'C2') {
      // Lab Sains & IT: meja lab & rak server
      this.createBox({
        x: cx - 3.4,
        y: baseY + 0.45,
        z: cz - 2.5,
        w: 2.6,
        h: 0.9,
        d: 1.4,
        material: this.materials.darkMetal,
        occluder: false,
        colliderFloor: 1,
        label: 'c2-lab1'
      });
      this.createBox({
        x: cx + 3.4,
        y: baseY + 0.45,
        z: cz - 2.5,
        w: 2.6,
        h: 0.9,
        d: 1.4,
        material: this.materials.darkMetal,
        occluder: false,
        colliderFloor: 1,
        label: 'c2-lab2'
      });
    } else if (room.code === 'C3') {
      // Studio Seni & Desain: meja gambar & pedestal karya
      this.createBox({
        x: cx + 2.0,
        y: baseY + 0.55,
        z: cz - 3.0,
        w: 2.4,
        h: 1.1,
        d: 1.4,
        material: this.materials.wood,
        occluder: false,
        colliderFloor: 1,
        label: 'c3-desk'
      });
      this.createBox({
        x: cx + 2.0,
        y: baseY + 0.7,
        z: cz + 3.0,
        w: 1.4,
        h: 1.4,
        d: 1.4,
        material: this.materials.wall,
        occluder: false,
        colliderFloor: 1,
        label: 'c3-pedestal'
      });
    } else if (room.code === 'C4') {
      // Ruang Konseling & Sosial: meja bundar & sofa
      this.createBox({
        x: cx - 2.2,
        y: baseY + 0.4,
        z: cz - 3.0,
        w: 2.4,
        h: 0.8,
        d: 1.2,
        material: this.materials.wood,
        occluder: false,
        colliderFloor: 2,
        label: 'c4-sofa'
      });
      this.createBox({
        x: cx - 2.2,
        y: baseY + 0.38,
        z: cz + 3.0,
        w: 2.0,
        h: 0.76,
        d: 1.6,
        material: this.materials.darkMetal,
        occluder: false,
        colliderFloor: 2,
        label: 'c4-table'
      });
    } else if (room.code === 'C5') {
      // Ruang Bisnis & Media: meja rapat & podium presentasi
      this.createBox({
        x: cx,
        y: baseY + 0.42,
        z: cz - 2.8,
        w: 4.4,
        h: 0.84,
        d: 1.8,
        material: this.materials.wood,
        occluder: false,
        colliderFloor: 2,
        label: 'c5-conference'
      });
    } else if (room.code === 'C6') {
      // Ruang Arsip & Admin: lemari arsip & meja admin
      this.createBox({
        x: cx + 2.4,
        y: baseY + 1.0,
        z: cz - 3.2,
        w: 2.8,
        h: 2.0,
        d: 1.0,
        material: this.materials.darkMetal,
        occluder: false,
        colliderFloor: 2,
        label: 'c6-cabinet'
      });
      this.createBox({
        x: cx + 2.0,
        y: baseY + 0.45,
        z: cz + 3.0,
        w: 2.6,
        h: 0.9,
        d: 1.3,
        material: this.materials.wood,
        occluder: false,
        colliderFloor: 2,
        label: 'c6-desk'
      });
    }
  }
}
