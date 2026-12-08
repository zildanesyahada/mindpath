import { PLAYER_CONFIG, STAIRS_U } from '../config/constants.js';

/**
 * Sistem Deteksi Tabrakan (CollisionSystem)
 * - Memisahkan collider Lantai 1, Lantai 2, dan Ruang Tangga Bentuk U
 * - Menangani elevasi ramp 2 flight + bordes tengah (Y = 0 -> 2 -> 4)
 */
export class CollisionSystem {
  constructor() {
    /** @type {Array<{minX: number, maxX: number, minZ: number, maxZ: number, label?: string}>} */
    this.collidersFloor1 = [];
    /** @type {Array<{minX: number, maxX: number, minZ: number, maxZ: number, label?: string}>} */
    this.collidersFloor2 = [];
    /** @type {Array<{minX: number, maxX: number, minZ: number, maxZ: number, label?: string}>} */
    this.stairwellColliders = [];
  }

  /**
   * Menambahkan collider AABB 2D pada lantai tertentu.
   * @param {1 | 2} floor
   */
  addBoxCollider(floor, minX, maxX, minZ, maxZ, label = '') {
    const box = {
      minX: Math.min(minX, maxX),
      maxX: Math.max(minX, maxX),
      minZ: Math.min(minZ, maxZ),
      maxZ: Math.max(minZ, maxZ),
      label
    };
    if (floor === 1) {
      this.collidersFloor1.push(box);
    } else if (floor === 2) {
      this.collidersFloor2.push(box);
    }
  }

  addCenteredCollider(floor, centerX, centerZ, width, depth, label = '') {
    this.addBoxCollider(
      floor,
      centerX - width / 2,
      centerX + width / 2,
      centerZ - depth / 2,
      centerZ + depth / 2,
      label
    );
  }

  /**
   * Menambahkan collider dinding pemisah di dalam ruang tangga bentuk U (aktif di seluruh elevasi tangga).
   */
  addStairwellCollider(centerX, centerZ, width, depth, label = '') {
    this.stairwellColliders.push({
      minX: centerX - width / 2,
      maxX: centerX + width / 2,
      minZ: centerZ - depth / 2,
      maxZ: centerZ + depth / 2,
      label
    });
  }

  /**
   * Menentukan lantai aktif berdasarkan elevasi y pemain.
   * @param {number} y
   * @returns {1 | 2}
   */
  getActiveFloor(y) {
    return y >= PLAYER_CONFIG.FLOOR_SWITCH_Y ? 2 : 1;
  }

  /**
   * Memeriksa apakah pemain berada di area Ruang Tangga Bentuk U.
   * @param {number} x
   * @param {number} z
   * @returns {boolean}
   */
  isOnStairRamp(x, z) {
    return (
      x >= STAIRS_U.ENTRY_X &&
      x <= STAIRS_U.WALL_EAST_X &&
      z >= STAIRS_U.FLIGHT2_MIN_Z &&
      z <= STAIRS_U.FLIGHT1_MAX_Z
    );
  }

  /**
   * Menghitung target elevasi y pada Flight 1, Bordes (Y=2), atau Flight 2.
   * Mengembalikan null jika posisi tidak berada di segmen tangga aktif.
   * @param {number} x
   * @param {number} z
   * @param {number} currentY
   * @returns {number | null}
   */
  getStairTargetY(x, z, currentY) {
    const run = STAIRS_U.LANDING_X - STAIRS_U.ENTRY_X; // 4.8m
    const tolerance = 0.75;

    // 1. Bordes tengah (X: 17.4..19.7, Z: -0.4..4.4, Y = 2.0)
    if (
      x >= STAIRS_U.LANDING_X &&
      x <= STAIRS_U.WALL_EAST_X &&
      z >= STAIRS_U.FLIGHT2_MIN_Z &&
      z <= STAIRS_U.FLIGHT1_MAX_Z
    ) {
      if (Math.abs(currentY - STAIRS_U.MID_Y) <= tolerance) {
        return STAIRS_U.MID_Y;
      }
      return null;
    }

    // 2. Flight 1 (Z: 2.2..4.4, naik +X dari Y=0 ke Y=2)
    if (
      x >= STAIRS_U.ENTRY_X &&
      x <= STAIRS_U.LANDING_X &&
      z >= STAIRS_U.FLIGHT1_MIN_Z &&
      z <= STAIRS_U.FLIGHT1_MAX_Z
    ) {
      const t = Math.max(0, Math.min(1, (x - STAIRS_U.ENTRY_X) / run));
      const rampY = STAIRS_U.START_Y + t * (STAIRS_U.MID_Y - STAIRS_U.START_Y);
      if (Math.abs(currentY - rampY) <= tolerance) {
        return rampY;
      }
      return null;
    }

    // 3. Flight 2 (Z: -0.4..1.8, naik -X dari Y=2 ke Y=4)
    if (
      x >= STAIRS_U.ENTRY_X &&
      x <= STAIRS_U.LANDING_X &&
      z >= STAIRS_U.FLIGHT2_MIN_Z &&
      z <= STAIRS_U.FLIGHT2_MAX_Z
    ) {
      const t = Math.max(0, Math.min(1, (STAIRS_U.LANDING_X - x) / run));
      const rampY = STAIRS_U.MID_Y + t * (STAIRS_U.END_Y - STAIRS_U.MID_Y);
      if (Math.abs(currentY - rampY) <= tolerance) {
        return rampY;
      }
      return null;
    }

    return null;
  }

  /**
   * Menghitung elevasi y pemain berdasarkan tangga U atau lantai aktif.
   */
  resolveVerticalRamp(x, z, currentY) {
    const stairY = this.getStairTargetY(x, z, currentY);
    if (stairY !== null) {
      return stairY;
    }
    return this.getActiveFloor(currentY) === 2 ? STAIRS_U.END_Y : STAIRS_U.START_Y;
  }

  /**
   * Menyelesaikan tabrakan horizontal lingkaran pemain terhadap AABB lantai aktif + ruang tangga.
   */
  resolveHorizontal(x, z, y, radius = PLAYER_CONFIG.RADIUS) {
    const activeFloor = this.getActiveFloor(y);
    const baseColliders = activeFloor === 1 ? this.collidersFloor1 : this.collidersFloor2;
    const colliders = [...baseColliders, ...this.stairwellColliders];

    let posX = x;
    let posZ = z;

    for (let pass = 0; pass < 2; pass++) {
      for (const box of colliders) {
        const closestX = Math.max(box.minX, Math.min(posX, box.maxX));
        const closestZ = Math.max(box.minZ, Math.min(posZ, box.maxZ));

        const dx = posX - closestX;
        const dz = posZ - closestZ;
        const distSq = dx * dx + dz * dz;

        if (distSq < radius * radius) {
          const dist = Math.sqrt(distSq);
          if (dist > 1e-6) {
            const overlap = radius - dist;
            posX += (dx / dist) * overlap;
            posZ += (dz / dist) * overlap;
          } else {
            const leftPen = posX - box.minX;
            const rightPen = box.maxX - posX;
            const topPen = posZ - box.minZ;
            const bottomPen = box.maxZ - posZ;
            const minPen = Math.min(leftPen, rightPen, topPen, bottomPen);

            if (minPen === leftPen) posX = box.minX - radius;
            else if (minPen === rightPen) posX = box.maxX + radius;
            else if (minPen === topPen) posZ = box.minZ - radius;
            else posZ = box.maxZ + radius;
          }
        }
      }
    }

    return { x: posX, z: posZ };
  }
}
