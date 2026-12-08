import { BUILDING, FACILITY_ROOMS, ROOM_LAYOUTS, STAIRS_U, ZONES } from '../config/constants.js';

const CANVAS_SIZE = 192;
const PADDING = 10;

export class Minimap {
  /**
   * @param {HTMLCanvasElement} canvas
   */
  constructor(canvas) {
    this.canvas = canvas;
    this.canvas.width = CANVAS_SIZE;
    this.canvas.height = CANVAS_SIZE;
    this.ctx = canvas.getContext('2d');

    this.minX = BUILDING.MIN_X;
    this.maxX = BUILDING.MAX_X;
    this.minZ = BUILDING.MIN_Z;
    this.maxZ = ZONES.FACILITY_MAX_Z; // +13

    this.worldW = this.maxX - this.minX; // 46
    this.worldD = this.maxZ - this.minZ; // 23
    this.scale = Math.min(
      (CANVAS_SIZE - PADDING * 2) / this.worldW,
      (CANVAS_SIZE - PADDING * 2) / this.worldD
    );
    this.offsetX = (CANVAS_SIZE - this.worldW * this.scale) / 2;
    this.offsetY = (CANVAS_SIZE - this.worldD * this.scale) / 2;
  }

  toCanvasX(worldX) {
    return this.offsetX + (worldX - this.minX) * this.scale;
  }

  toCanvasY(worldZ) {
    return this.offsetY + (worldZ - this.minZ) * this.scale;
  }

  /**
   * Menggambar ulang denah Linear Campus Wing + Sayap Fasilitas Selatan sesuai lantai aktif.
   * @param {{ x: number, z: number }} playerPos
   * @param {number} playerYaw
   * @param {number} activeFloor
   * @param {Set<string> | string[]} [completedRooms]
   */
  update(playerPos, playerYaw, activeFloor, completedRooms = []) {
    const ctx = this.ctx;
    const completedSet = completedRooms instanceof Set ? completedRooms : new Set(completedRooms);

    ctx.clearRect(0, 0, CANVAS_SIZE, CANVAS_SIZE);
    ctx.fillStyle = '#F9FAFB';
    ctx.fillRect(0, 0, CANVAS_SIZE, CANVAS_SIZE);

    // Latar sayap utama (X: -23..+23, Z: -10..+5)
    const bX = this.toCanvasX(BUILDING.MIN_X);
    const bY = this.toCanvasY(BUILDING.MIN_Z);
    const bW = (BUILDING.MAX_X - BUILDING.MIN_X) * this.scale;
    const bH = (BUILDING.MAX_Z - BUILDING.MIN_Z) * this.scale;

    ctx.fillStyle = '#FFFFFF';
    ctx.strokeStyle = '#CBD5E1';
    ctx.lineWidth = 1.5;
    ctx.fillRect(bX, bY, bW, bH);
    ctx.strokeRect(bX, bY, bW, bH);

    // Zona Kiri: Foyer (Lt 1) / Lounge (Lt 2)
    const fX = this.toCanvasX(BUILDING.MIN_X);
    const fY = this.toCanvasY(BUILDING.MIN_Z);
    const fW = (ZONES.LEFT_END_X - BUILDING.MIN_X) * this.scale;
    const fH = (BUILDING.MAX_Z - BUILDING.MIN_Z) * this.scale;
    ctx.fillStyle = '#F8FAFC';
    ctx.fillRect(fX, fY, fW, fH);
    ctx.strokeStyle = '#E2E8F0';
    ctx.lineWidth = 1;
    ctx.strokeRect(fX, fY, fW, fH);

    ctx.fillStyle = '#64748B';
    ctx.font = '600 7px "Segoe UI", system-ui, sans-serif';
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    ctx.fillText(activeFloor === 1 ? 'FOYER' : 'LOUNGE', fX + fW / 2, fY + fH / 2);

    // Koridor Utama (X: -15..+15, Z: 0..+5)
    const cX = this.toCanvasX(ZONES.LEFT_END_X);
    const cY = this.toCanvasY(0);
    const cW = (ZONES.RIGHT_START_X - ZONES.LEFT_END_X) * this.scale;
    const cH = (BUILDING.MAX_Z - 0) * this.scale;
    ctx.fillStyle = '#F1F5F9';
    ctx.fillRect(cX, cY, cW, cH);

    ctx.fillStyle = '#94A3B8';
    ctx.font = '600 6.5px "Segoe UI", system-ui, sans-serif';
    ctx.fillText('KORIDOR UTAMA', cX + cW / 2, cY + cH / 2);

    // 3 Kelas Asesmen (C1-C3 atau C4-C6) berwarna biru kobalt / hijau jika selesai
    for (const room of ROOM_LAYOUTS) {
      if (room.floor !== activeFloor) continue;
      const { minX, maxX, minZ, maxZ } = room.bounds;
      const rx = this.toCanvasX(minX);
      const ry = this.toCanvasY(minZ);
      const rw = (maxX - minX) * this.scale;
      const rh = (maxZ - minZ) * this.scale;
      const isDone = completedSet.has(room.code);

      ctx.fillStyle = isDone ? '#DCFCE7' : '#EFF6FF';
      ctx.strokeStyle = isDone ? '#22C55E' : '#2563EB';
      ctx.lineWidth = 1.25;
      ctx.fillRect(rx, ry, rw, rh);
      ctx.strokeRect(rx, ry, rw, rh);

      ctx.fillStyle = isDone ? '#16A34A' : '#1E40AF';
      ctx.font = 'bold 9px "Segoe UI", system-ui, sans-serif';
      ctx.fillText(room.code, rx + rw / 2, ry + rh / 2);
    }

    // 4 Ruangan Fasilitas Selatan (Z: +5..+13) dengan warna abu-abu lembut
    for (const fac of FACILITY_ROOMS) {
      if (fac.floor !== activeFloor) continue;
      const { minX, maxX, minZ, maxZ } = fac.bounds;
      const rx = this.toCanvasX(minX);
      const ry = this.toCanvasY(minZ);
      const rw = (maxX - minX) * this.scale;
      const rh = (maxZ - minZ) * this.scale;

      ctx.fillStyle = '#F1F5F9';
      ctx.strokeStyle = '#94A3B8';
      ctx.lineWidth = 1;
      ctx.fillRect(rx, ry, rw, rh);
      ctx.strokeRect(rx, ry, rw, rh);

      ctx.fillStyle = '#475569';
      ctx.font = '600 7.5px "Segoe UI", system-ui, sans-serif';
      ctx.fillText(fac.shortLabel, rx + rw / 2, ry + rh / 2);
    }

    // Zona Kanan: Ruang Tangga Bentuk U
    const sX = this.toCanvasX(ZONES.RIGHT_START_X);
    const sY = this.toCanvasY(STAIRS_U.FLIGHT2_MIN_Z);
    const sW = (BUILDING.MAX_X - ZONES.RIGHT_START_X) * this.scale;
    const sH = (STAIRS_U.FLIGHT1_MAX_Z - STAIRS_U.FLIGHT2_MIN_Z) * this.scale;
    ctx.fillStyle = '#E0F2FE';
    ctx.strokeStyle = '#60A5FA';
    ctx.lineWidth = 1;
    ctx.fillRect(sX, sY, sW, sH);
    ctx.strokeRect(sX, sY, sW, sH);

    ctx.fillStyle = '#1D4ED8';
    ctx.font = 'bold 6.5px "Segoe UI", system-ui, sans-serif';
    ctx.fillText('TANGGA U', sX + sW / 2, sY + sH / 2);

    // Penanda posisi & arah hadap pemain
    const px = this.toCanvasX(playerPos.x);
    const py = this.toCanvasY(playerPos.z);

    ctx.save();
    ctx.translate(px, py);
    ctx.rotate(-playerYaw);

    ctx.beginPath();
    ctx.moveTo(0, -6.5);
    ctx.lineTo(4.5, 5);
    ctx.lineTo(0, 2.8);
    ctx.lineTo(-4.5, 5);
    ctx.closePath();
    ctx.fillStyle = '#2563EB';
    ctx.fill();
    ctx.lineWidth = 1.5;
    ctx.strokeStyle = '#FFFFFF';
    ctx.stroke();

    ctx.restore();
  }
}
