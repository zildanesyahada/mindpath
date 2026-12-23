/**
 * Konstanta Dimensi Gedung Linear Campus Wing (2 Lantai, Ruang Kelas 10x10)
 * MindPath Academy 3D
 */

export const BUILDING = Object.freeze({
  MIN_X: -23,
  MAX_X: 23,
  MIN_Z: -10,
  MAX_Z: 5,
  FLOOR_HEIGHT: 4.0, // Lt 1: Y=0..4, Lt 2: Y=4..8
  SLAB_THICKNESS: 0.3,
  WALL_THICKNESS: 0.26,
  DOOR_WIDTH: 2.2,
  DOOR_HEIGHT: 2.8
});

export const ZONES = Object.freeze({
  LEFT_END_X: -15,    // X: -23..-15 (Foyer Lt 1 / Lounge Lt 2)
  RIGHT_START_X: 15,  // X: +15..+23 (U-Shaped Stairwell)
  FACILITY_MIN_Z: 5,  // Z: +5..+13 (Sayap Fasilitas Selatan)
  FACILITY_MAX_Z: 13
});

/**
 * 4 Ruangan Fasilitas di seberang koridor (X: -15..+15, Z: +5..+13)
 */
export const FACILITY_ROOMS = Object.freeze([
  {
    id: 'kafe-kampus',
    code: 'F1',
    name: 'Kafe Kampus',
    shortLabel: 'KAFE',
    subtitle: 'Area Santai & Minuman',
    floor: 1,
    enterable: true,
    bounds: { minX: -15, maxX: 0, minZ: 5, maxZ: 13 },
    door: { x: -7.5, width: 3.0 }
  },
  {
    id: 'ruang-admin',
    code: 'F2',
    name: 'Ruang Admin & Dosen',
    shortLabel: 'ADMIN',
    subtitle: 'Staf & Pengajar',
    floor: 1,
    enterable: false,
    bounds: { minX: 0, maxX: 15, minZ: 5, maxZ: 13 },
    door: { x: 7.5, width: 2.2 }
  },
  {
    id: 'perpustakaan-mini',
    code: 'F3',
    name: 'Perpustakaan Mini',
    shortLabel: 'PERPUS',
    subtitle: 'Koleksi Buku & Baca',
    floor: 2,
    enterable: true,
    bounds: { minX: -15, maxX: 0, minZ: 5, maxZ: 13 },
    door: { x: -7.5, width: 3.0 }
  },
  {
    id: 'ruang-rapat',
    code: 'F4',
    name: 'Ruang Rapat & Co-Work',
    shortLabel: 'RAPAT',
    subtitle: 'Diskusi & Kolaborasi',
    floor: 2,
    enterable: true,
    bounds: { minX: 0, maxX: 15, minZ: 5, maxZ: 13 },
    door: { x: 7.5, width: 2.6 }
  }
]);

export const STAIRS_U = Object.freeze({
  ENTRY_X: 15.6,
  LANDING_X: 20.4,
  WALL_EAST_X: 23.0,
  FLIGHT1_MIN_Z: 2.2,
  FLIGHT1_MAX_Z: 5.0,
  FLIGHT2_MIN_Z: -0.4,
  FLIGHT2_MAX_Z: 1.8,
  START_Y: 0.0,
  MID_Y: 2.0,
  END_Y: 4.0,
  STEPS_PER_FLIGHT: 8
});

export const SPAWN_POINT = Object.freeze({
  x: -19,
  y: 0,
  z: 1.5,
  yaw: -Math.PI / 2 // Menghadap ke arah koridor (+X)
});

export const EXIT_DOOR = Object.freeze({
  x: -23,
  y: 0,
  z: 1.5,
  width: 2.4,
  height: 2.8
});

export const PLAYER_CONFIG = Object.freeze({
  RADIUS: 0.4,
  HEIGHT: 1.75,
  WALK_SPEED: 4.2,
  RUN_SPEED: 7.4,
  MOVE_SPEED: 4.2,
  ACCELERATION: 14.0,
  DECELERATION: 12.0,
  TURN_SPEED: 11.5,
  FLOOR_SWITCH_Y: 2.5
});

export const CAMERA_CONFIG = Object.freeze({
  DISTANCE: 4.6,
  MIN_DISTANCE: 0.9,
  MIN_ZOOM_DISTANCE: 0.0,
  MAX_ZOOM_DISTANCE: 7.5,
  FIRST_PERSON_THRESHOLD: 0.55,
  FIRST_PERSON_EYE_HEIGHT: 1.60,
  BASE_FOV: 60,
  SPRINT_FOV: 65,
  HEIGHT_OFFSET: 1.55,
  SENSITIVITY: 0.0028,
  MIN_PITCH: -0.35,
  MAX_PITCH: 0.95,
  WALL_MARGIN: 0.25
});

/**
 * Definisi geometri 6 ruangan kelas kontinu 10x10 unit (C1-C3 Lt 1, C4-C6 Lt 2)
 * Masing-masing lebar 10 unit (X: -15..-5, -5..+5, +5..+15) dan kedalaman 10 unit (Z: -10..0).
 */
export const ROOM_LAYOUTS = Object.freeze([
  {
    code: 'C1',
    name: 'Bengkel Teknik',
    floor: 1,
    color: 0xea580c,
    accentColor: 0xfb923c,
    bounds: { minX: -15, maxX: -5, minZ: -10, maxZ: 0 },
    door: { wall: 'south', x: -13.0, z: 0 },
    center: { x: -10, y: 0, z: -5 }
  },
  {
    code: 'C2',
    name: 'Lab Sains & IT',
    floor: 1,
    color: 0x0284c7,
    accentColor: 0x38bdf8,
    bounds: { minX: -5, maxX: 5, minZ: -10, maxZ: 0 },
    door: { wall: 'south', x: -3.0, z: 0 },
    center: { x: 0, y: 0, z: -5 }
  },
  {
    code: 'C3',
    name: 'Studio Kreatif',
    floor: 1,
    color: 0xdb2777,
    accentColor: 0xf472b6,
    bounds: { minX: 5, maxX: 15, minZ: -10, maxZ: 0 },
    door: { wall: 'south', x: 7.0, z: 0 },
    center: { x: 10, y: 0, z: -5 }
  },
  {
    code: 'C4',
    name: 'Pusat Sosial',
    floor: 2,
    color: 0x059669,
    accentColor: 0x34d399,
    bounds: { minX: -15, maxX: -5, minZ: -10, maxZ: 0 },
    door: { wall: 'south', x: -13.0, z: 0 },
    center: { x: -10, y: 4, z: -5 }
  },
  {
    code: 'C5',
    name: 'Kantor Bisnis',
    floor: 2,
    color: 0xd97706,
    accentColor: 0xfbbf24,
    bounds: { minX: -5, maxX: 5, minZ: -10, maxZ: 0 },
    door: { wall: 'south', x: -3.0, z: 0 },
    center: { x: 0, y: 4, z: -5 }
  },
  {
    code: 'C6',
    name: 'Kantor Keuangan',
    floor: 2,
    color: 0x4f46e5,
    accentColor: 0x818cf8,
    bounds: { minX: 5, maxX: 15, minZ: -10, maxZ: 0 },
    door: { wall: 'south', x: 7.0, z: 0 },
    center: { x: 10, y: 4, z: -5 }
  }
]);
