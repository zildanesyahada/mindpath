import { BUILDING, EXIT_DOOR, FACILITY_ROOMS, ROOM_LAYOUTS, STAIRS_U, ZONES } from '../config/constants.js';

const CANVAS_SIZE = 210;
const NAV_SCALE = 8.4; // px per meter (zoom navigasi GPS lokal)

export class Minimap {
  /**
   * @param {HTMLCanvasElement} canvas
   */
  constructor(canvas) {
    this.canvas = canvas;
    this.canvas.width = CANVAS_SIZE;
    this.canvas.height = CANVAS_SIZE;
    this.ctx = canvas.getContext('2d');
  }

  /**
   * Menggambar GPS Minimap berorientasi arah pandang (Heading-Up)
   * yang terpusat pada pemain dan dipadukan dengan Tilted Perspective CSS.
   * @param {{ x: number, z: number }} playerPos
   * @param {number} viewYaw
   * @param {number} activeFloor
   * @param {Set<string> | string[]} [completedRooms]
   * @param {Array<{x: number, z: number, floor: number}> | null} [guidePath]
   * @param {boolean} [allCompleted]
   */
  update(playerPos, viewYaw, activeFloor, completedRooms = [], guidePath = null, allCompleted = false) {
    const ctx = this.ctx;
    const completedSet = completedRooms instanceof Set ? completedRooms : new Set(completedRooms);
    const half = CANVAS_SIZE / 2;

    ctx.clearRect(0, 0, CANVAS_SIZE, CANVAS_SIZE);

    // Latar luar kampus lembut
    ctx.fillStyle = '#E2E8F0';
    ctx.fillRect(0, 0, CANVAS_SIZE, CANVAS_SIZE);

    ctx.save();
    ctx.translate(half, half);
    ctx.rotate(viewYaw);
    ctx.translate(-playerPos.x * NAV_SCALE, -playerPos.z * NAV_SCALE);

    const drawUprightText = (text, wx, wz, font, color) => {
      ctx.save();
      ctx.translate(wx * NAV_SCALE, wz * NAV_SCALE);
      ctx.rotate(-viewYaw);
      ctx.font = font;
      ctx.fillStyle = color;
      ctx.textAlign = 'center';
      ctx.textBaseline = 'middle';
      ctx.fillText(text, 0, 0);
      ctx.restore();
    };

    // Sayap utama kampus
    ctx.fillStyle = '#FFFFFF';
    ctx.strokeStyle = '#94A3B8';
    ctx.lineWidth = 2;
    ctx.fillRect(
      BUILDING.MIN_X * NAV_SCALE,
      BUILDING.MIN_Z * NAV_SCALE,
      (BUILDING.MAX_X - BUILDING.MIN_X) * NAV_SCALE,
      (BUILDING.MAX_Z - BUILDING.MIN_Z) * NAV_SCALE
    );
    ctx.strokeRect(
      BUILDING.MIN_X * NAV_SCALE,
      BUILDING.MIN_Z * NAV_SCALE,
      (BUILDING.MAX_X - BUILDING.MIN_X) * NAV_SCALE,
      (BUILDING.MAX_Z - BUILDING.MIN_Z) * NAV_SCALE
    );

    // Zona Foyer / Lounge
    ctx.fillStyle = '#F8FAFC';
    ctx.fillRect(
      BUILDING.MIN_X * NAV_SCALE,
      BUILDING.MIN_Z * NAV_SCALE,
      (ZONES.LEFT_END_X - BUILDING.MIN_X) * NAV_SCALE,
      (BUILDING.MAX_Z - BUILDING.MIN_Z) * NAV_SCALE
    );
    drawUprightText(
      activeFloor === 1 ? 'FOYER' : 'LOUNGE',
      (BUILDING.MIN_X + ZONES.LEFT_END_X) / 2,
      (BUILDING.MIN_Z + BUILDING.MAX_Z) / 2,
      'bold 9px "Segoe UI", system-ui, sans-serif',
      '#64748B'
    );

    // Koridor Utama
    ctx.fillStyle = '#EFF6FF';
    ctx.fillRect(
      ZONES.LEFT_END_X * NAV_SCALE,
      0,
      (ZONES.RIGHT_START_X - ZONES.LEFT_END_X) * NAV_SCALE,
      BUILDING.MAX_Z * NAV_SCALE
    );

    // 3 Ruangan Asesmen pada lantai aktif
    for (const room of ROOM_LAYOUTS) {
      if (room.floor !== activeFloor) continue;
      const { minX, maxX, minZ, maxZ } = room.bounds;
      const isDone = completedSet.has(room.code);

      ctx.fillStyle = isDone ? '#DCFCE7' : '#DBEAFE';
      ctx.strokeStyle = isDone ? '#16A34A' : '#2563EB';
      ctx.lineWidth = 2;
      ctx.fillRect(
        minX * NAV_SCALE,
        minZ * NAV_SCALE,
        (maxX - minX) * NAV_SCALE,
        (maxZ - minZ) * NAV_SCALE
      );
      ctx.strokeRect(
        minX * NAV_SCALE,
        minZ * NAV_SCALE,
        (maxX - minX) * NAV_SCALE,
        (maxZ - minZ) * NAV_SCALE
      );

      drawUprightText(
        isDone ? `${room.code} ✓` : room.code,
        (minX + maxX) / 2,
        (minZ + maxZ) / 2,
        'bold 11px "Segoe UI", system-ui, sans-serif',
        isDone ? '#15803D' : '#1E40AF'
      );
    }

    // 4 Ruangan Fasilitas Selatan pada lantai aktif
    for (const fac of FACILITY_ROOMS) {
      if (fac.floor !== activeFloor) continue;
      const { minX, maxX, minZ, maxZ } = fac.bounds;
      ctx.fillStyle = '#F1F5F9';
      ctx.strokeStyle = '#94A3B8';
      ctx.lineWidth = 1.5;
      ctx.fillRect(
        minX * NAV_SCALE,
        minZ * NAV_SCALE,
        (maxX - minX) * NAV_SCALE,
        (maxZ - minZ) * NAV_SCALE
      );
      ctx.strokeRect(
        minX * NAV_SCALE,
        minZ * NAV_SCALE,
        (maxX - minX) * NAV_SCALE,
        (maxZ - minZ) * NAV_SCALE
      );
      drawUprightText(
        fac.shortLabel,
        (minX + maxX) / 2,
        (minZ + maxZ) / 2,
        '600 9px "Segoe UI", system-ui, sans-serif',
        '#475569'
      );
    }

    // Ruang Tangga U
    ctx.fillStyle = '#E0F2FE';
    ctx.strokeStyle = '#0284C7';
    ctx.lineWidth = 1.5;
    ctx.fillRect(
      ZONES.RIGHT_START_X * NAV_SCALE,
      STAIRS_U.FLIGHT2_MIN_Z * NAV_SCALE,
      (BUILDING.MAX_X - ZONES.RIGHT_START_X) * NAV_SCALE,
      (STAIRS_U.FLIGHT1_MAX_Z - STAIRS_U.FLIGHT2_MIN_Z) * NAV_SCALE
    );
    ctx.strokeRect(
      ZONES.RIGHT_START_X * NAV_SCALE,
      STAIRS_U.FLIGHT2_MIN_Z * NAV_SCALE,
      (BUILDING.MAX_X - ZONES.RIGHT_START_X) * NAV_SCALE,
      (STAIRS_U.FLIGHT1_MAX_Z - STAIRS_U.FLIGHT2_MIN_Z) * NAV_SCALE
    );
    drawUprightText(
      'TANGGA',
      (ZONES.RIGHT_START_X + BUILDING.MAX_X) / 2,
      (STAIRS_U.FLIGHT2_MIN_Z + STAIRS_U.FLIGHT1_MAX_Z) / 2,
      'bold 8.5px "Segoe UI", system-ui, sans-serif',
      '#0369A1'
    );

    // Pintu KELUAR (Lantai 1)
    if (activeFloor === 1) {
      const ex = EXIT_DOOR.x * NAV_SCALE;
      const ez = EXIT_DOOR.z * NAV_SCALE;
      ctx.fillStyle = allCompleted ? '#16A34A' : '#475569';
      ctx.fillRect(ex - 4, ez - 12, 8, 24);
      drawUprightText(
        'KELUAR',
        EXIT_DOOR.x + 2.2,
        EXIT_DOOR.z,
        'bold 8px "Segoe UI", system-ui, sans-serif',
        allCompleted ? '#15803D' : '#475569'
      );
    }

    // Rute Navigasi A*
    if (Array.isArray(guidePath) && guidePath.length >= 2) {
      ctx.save();
      ctx.strokeStyle = allCompleted ? '#16A34A' : '#0284C7';
      ctx.lineWidth = 4;
      ctx.lineCap = 'round';
      ctx.lineJoin = 'round';
      ctx.beginPath();
      let started = false;
      let lastPt = null;
      for (const wp of guidePath) {
        if (wp.floor !== activeFloor) {
          started = false;
          continue;
        }
        const gx = wp.x * NAV_SCALE;
        const gz = wp.z * NAV_SCALE;
        if (!started) {
          ctx.moveTo(gx, gz);
          started = true;
        } else {
          ctx.lineTo(gx, gz);
        }
        lastPt = { gx, gz };
      }
      ctx.stroke();

      if (lastPt) {
        ctx.beginPath();
        ctx.arc(lastPt.gx, lastPt.gz, 5.5, 0, Math.PI * 2);
        ctx.fillStyle = allCompleted ? '#22C55E' : '#38BDF8';
        ctx.fill();
        ctx.lineWidth = 2;
        ctx.strokeStyle = '#FFFFFF';
        ctx.stroke();
      }
      ctx.restore();
    }

    ctx.restore();

    // Kerucut arah pandang (FOV cone) & Ikon Chevron GPS di tengah peta
    ctx.save();
    ctx.translate(half, half);

    const coneGrad = ctx.createRadialGradient(0, 0, 4, 0, -28, 42);
    coneGrad.addColorStop(0, 'rgba(37, 99, 235, 0.32)');
    coneGrad.addColorStop(1, 'rgba(37, 99, 235, 0.0)');
    ctx.fillStyle = coneGrad;
    ctx.beginPath();
    ctx.moveTo(0, 0);
    ctx.lineTo(-24, -44);
    ctx.arc(0, 0, 50, -Math.PI / 2 - 0.48, -Math.PI / 2 + 0.48);
    ctx.closePath();
    ctx.fill();

    // Lingkaran dasar + Chevron GPS modern
    ctx.beginPath();
    ctx.arc(0, 0, 11, 0, Math.PI * 2);
    ctx.fillStyle = 'rgba(255, 255, 255, 0.92)';
    ctx.fill();

    ctx.beginPath();
    ctx.moveTo(0, -8.5);
    ctx.lineTo(7, 6.5);
    ctx.lineTo(0, 3);
    ctx.lineTo(-7, 6.5);
    ctx.closePath();
    ctx.fillStyle = '#2563EB';
    ctx.fill();
    ctx.lineWidth = 1.6;
    ctx.strokeStyle = '#FFFFFF';
    ctx.stroke();

    ctx.restore();
  }
}
