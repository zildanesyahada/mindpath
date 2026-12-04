/**
 * Konstanta Dimensi Gedung, Pintu, Tangga, Atrium, dan Spawn
 * MindPath Academy 3D - Fase 2
 */

export const BUILDING = Object.freeze({
  MIN_X: -24,
  MAX_X: 24,
  MIN_Z: -24,
  MAX_Z: 22,
  FLOOR_HEIGHT: 5.0, // Tinggi plafon per lantai 5m (Lt 1: y=0, Lt 2: y=5)
  SLAB_THICKNESS: 0.4,
  WALL_THICKNESS: 0.4,
  DOOR_WIDTH: 3.5,
  DOOR_HEIGHT: 3.6
});

export const ATRIUM_VOID = Object.freeze({
  MIN_X: -9,
  MAX_X: 9,
  MIN_Z: -8,
  MAX_Z: 10
});

export const STAIRS = Object.freeze({
  MIN_X: -2.0,
  MAX_X: 2.0,
  START_Z: 2.0, // Dasar tangga di Lantai 1 (y = 0)
  END_Z: -8.0,  // Puncak tangga di Lantai 2 (y = 5)
  START_Y: 0.0,
  END_Y: 5.0,
  STEP_COUNT: 20
});

export const SPAWN_POINT = Object.freeze({
  x: 0,
  y: 0,
  z: 12,
  yaw: 0 // Menghadap ke -Z (Resepsionis & Tangga)
});

export const EXIT_DOOR = Object.freeze({
  x: 0,
  y: 0,
  z: 21.4,
  width: 3.5,
  height: 3.6
});

export const PLAYER_CONFIG = Object.freeze({
  RADIUS: 0.45,
  HEIGHT: 1.75,
  MOVE_SPEED: 6.5,
  TURN_SPEED: 10.0,
  FLOOR_SWITCH_Y: 2.5
});

export const CAMERA_CONFIG = Object.freeze({
  DISTANCE: 5.2,
  MIN_DISTANCE: 0.9,
  HEIGHT_OFFSET: 1.55,
  SENSITIVITY: 0.0028,
  MIN_PITCH: -0.35,
  MAX_PITCH: 0.95,
  WALL_MARGIN: 0.25
});

/**
 * Definisi geometri 6 ruangan tematik (C1-C3 Lt 1, C4-C6 Lt 2)
 */
export const ROOM_LAYOUTS = Object.freeze([
  {
    code: 'C1',
    name: 'Bengkel Teknik',
    floor: 1,
    color: 0xea580c, // Oranye teknik
    accentColor: 0xfb923c,
    bounds: { minX: -24, maxX: -14, minZ: -6, maxZ: 6 },
    door: { wall: 'east', x: -14, z: 0 },
    center: { x: -19, y: 0, z: 0 }
  },
  {
    code: 'C2',
    name: 'Lab Sains & IT',
    floor: 1,
    color: 0x0284c7, // Biru sains
    accentColor: 0x38bdf8,
    bounds: { minX: -7, maxX: 7, minZ: -24, maxZ: -14 },
    door: { wall: 'south', x: 0, z: -14 },
    center: { x: 0, y: 0, z: -19 }
  },
  {
    code: 'C3',
    name: 'Studio Seni & Desain',
    floor: 1,
    color: 0xdb2777, // Magenta seni
    accentColor: 0xf472b6,
    bounds: { minX: 14, maxX: 24, minZ: -6, maxZ: 6 },
    door: { wall: 'west', x: 14, z: 0 },
    center: { x: 19, y: 0, z: 0 }
  },
  {
    code: 'C4',
    name: 'Ruang Konseling & Sosial',
    floor: 2,
    color: 0x059669, // Hijau zamrud
    accentColor: 0x34d399,
    bounds: { minX: -24, maxX: -14, minZ: -6, maxZ: 6 },
    door: { wall: 'east', x: -14, z: 0 },
    center: { x: -19, y: 5, z: 0 }
  },
  {
    code: 'C5',
    name: 'Ruang Bisnis & Media',
    floor: 2,
    color: 0xd97706, // Emas bisnis
    accentColor: 0xfbbf24,
    bounds: { minX: -7, maxX: 7, minZ: -24, maxZ: -14 },
    door: { wall: 'south', x: 0, z: -14 },
    center: { x: 0, y: 5, z: -19 }
  },
  {
    code: 'C6',
    name: 'Ruang Arsip & Admin',
    floor: 2,
    color: 0x4f46e5, // Indigo arsip
    accentColor: 0x818cf8,
    bounds: { minX: 14, maxX: 24, minZ: -6, maxZ: 6 },
    door: { wall: 'west', x: 14, z: 0 },
    center: { x: 19, y: 5, z: 0 }
  }
]);
