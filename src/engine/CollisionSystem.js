import { PLAYER_CONFIG, STAIRS } from '../config/constants.js';

/**
 * Sistem Deteksi Tabrakan (CollisionSystem)
 * - Memisahkan collider ke collidersFloor1 dan collidersFloor2 (mencegah ghost collision)
 * - Menangani ramp tangga untuk transisi mulus elevasi y antara 0m dan 5m
 */
export class CollisionSystem {
  constructor() {
    /** @type {Array<{minX: number, maxX: number, minZ: number, maxZ: number, label?: string}>} */
    this.collidersFloor1 = [];
    /** @type {Array<{minX: number, maxX: number, minZ: number, maxZ: number, label?: string}>} */
    this.collidersFloor2 = [];
  }

  /**
   * Menambahkan collider AABB 2D pada lantai tertentu.
   * @param {1 | 2} floor
   * @param {number} minX
   * @param {number} maxX
   * @param {number} minZ
   * @param {number} maxZ
   * @param {string} [label]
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

  /**
   * Menambahkan collider berdasarkan posisi tengah & ukuran.
   * @param {1 | 2} floor
   * @param {number} centerX
   * @param {number} centerZ
   * @param {number} width
   * @param {number} depth
   * @param {string} [label]
   */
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
   * Menentukan lantai aktif berdasarkan elevasi y pemain.
   * @param {number} y
   * @returns {1 | 2}
   */
  getActiveFloor(y) {
    return y >= PLAYER_CONFIG.FLOOR_SWITCH_Y ? 2 : 1;
  }

  /**
   * Memeriksa apakah posisi (x, z) berada di dalam area ramp tangga utama.
   * @param {number} x
   * @param {number} z
   * @returns {boolean}
   */
  isOnStairRamp(x, z) {
    return (
      x >= STAIRS.MIN_X &&
      x <= STAIRS.MAX_X &&
      z <= STAIRS.START_Z &&
      z >= STAIRS.END_Z
    );
  }

  /**
   * Menghitung elevasi y pemain berdasarkan ramp tangga atau lantai aktif.
   * @param {number} x
   * @param {number} z
   * @param {number} currentY
   * @returns {number}
   */
  resolveVerticalRamp(x, z, currentY) {
    if (this.isOnStairRamp(x, z)) {
      const span = STAIRS.START_Z - STAIRS.END_Z;
      const t = Math.max(0, Math.min(1, (STAIRS.START_Z - z) / span));
      return STAIRS.START_Y + t * (STAIRS.END_Y - STAIRS.START_Y);
    }
    return this.getActiveFloor(currentY) === 2 ? STAIRS.END_Y : STAIRS.START_Y;
  }

  /**
   * Menyelesaikan tabrakan horizontal lingkaran pemain terhadap AABB lantai aktif.
   * @param {number} x
   * @param {number} z
   * @param {number} y
   * @param {number} [radius=PLAYER_CONFIG.RADIUS]
   * @returns {{ x: number, z: number }}
   */
  resolveHorizontal(x, z, y, radius = PLAYER_CONFIG.RADIUS) {
    const activeFloor = this.getActiveFloor(y);
    const colliders = activeFloor === 1 ? this.collidersFloor1 : this.collidersFloor2;

    let posX = x;
    let posZ = z;

    // 2 iterasi agar sudut antar dua dinding terselesaikan dengan halus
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
            // Pusat pemain tepat di dalam AABB: dorong keluar lewat sisi terdekat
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
