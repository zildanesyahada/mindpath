import { BUILDING, EXIT_DOOR, FACILITY_ROOMS, ROOM_LAYOUTS, STAIRS_U, ZONES } from '../config/constants.js';
import { ROOMS_DATA } from '../data/roomsData.js';
import { playClick, playHover, playMapClose, playMapOpen } from '../systems/soundEffects.js';

const MAP_W = 580;
const MAP_H = 310;
const MAP_PAD = 22;

export class CampusMapModal {
  /**
   * @param {HTMLElement} root
   * @param {{
   *   onClose?: () => void,
   *   onSelectRoomGuide?: (targetCode: string) => void
   * }} callbacks
   */
  constructor(root, { onClose, onSelectRoomGuide } = {}) {
    this.root = root;
    this.onClose = onClose;
    this.onSelectRoomGuide = onSelectRoomGuide;

    this.selectedFloor = 1;
    this.lastContext = null;

    this.minX = BUILDING.MIN_X;
    this.maxX = BUILDING.MAX_X;
    this.minZ = BUILDING.MIN_Z;
    this.maxZ = ZONES.FACILITY_MAX_Z;
    this.scale = Math.min(
      (MAP_W - MAP_PAD * 2) / (this.maxX - this.minX),
      (MAP_H - MAP_PAD * 2) / (this.maxZ - this.minZ)
    );
    this.offsetX = (MAP_W - (this.maxX - this.minX) * this.scale) / 2;
    this.offsetY = (MAP_H - (this.maxZ - this.minZ) * this.scale) / 2;

    this.element = this.render();
    this.canvas = this.element.querySelector('.campus-map-canvas');
    this.ctx = this.canvas.getContext('2d');
    this.floorTabs = Array.from(this.element.querySelectorAll('.map-floor-tab'));
    this.roomListEl = this.element.querySelector('.map-room-list');
    this.playerFloorChipEl = this.element.querySelector('.map-player-floor-chip');

    this.root.appendChild(this.element);
    this.bindEvents();
  }

  toX(wx) {
    return this.offsetX + (wx - this.minX) * this.scale;
  }

  toY(wz) {
    return this.offsetY + (wz - this.minZ) * this.scale;
  }

  render() {
    const el = document.createElement('section');
    el.className = 'modal-overlay campus-map-overlay ui-hidden';
    el.setAttribute('aria-label', 'CampusMapModal');
    el.innerHTML = `
      <div class="campus-map-card" role="dialog" aria-modal="true" aria-labelledby="campus-map-title">
        <div class="campus-map-header">
          <div>
            <span class="section-eyebrow">NAVIGASI KAMPUS 2 LANTAI</span>
            <h2 id="campus-map-title" class="modal-title">Peta Interaktif MindPath Academy</h2>
          </div>
          <div class="campus-map-header-actions">
            <span class="map-player-floor-chip">Posisi Anda: LT 1</span>
            <button type="button" class="btn-icon-close" data-action="close-map" aria-label="Tutup peta">&times;</button>
          </div>
        </div>

        <div class="map-floor-tabs" role="tablist">
          <button type="button" class="map-floor-tab map-floor-tab--active" data-floor="1">Lantai 1 (C1–C3 & Keluar)</button>
          <button type="button" class="map-floor-tab" data-floor="2">Lantai 2 (C4–C6)</button>
        </div>

        <div class="campus-map-body">
          <div class="campus-map-canvas-wrap">
            <canvas class="campus-map-canvas" width="${MAP_W}" height="${MAP_H}"></canvas>
            <p class="campus-map-legend">
              <span><i class="legend-dot legend-dot--todo"></i> Belum Selesai</span>
              <span><i class="legend-dot legend-dot--done"></i> Selesai</span>
              <span><i class="legend-dot legend-dot--player"></i> Posisi Anda</span>
              <span><i class="legend-dot legend-dot--route"></i> Rute Pemandu A*</span>
            </p>
          </div>

          <aside class="map-sidebar">
            <h3 class="result-panel-title">Arahkan Pemandu AI ke:</h3>
            <div class="map-room-list"></div>
          </aside>
        </div>

        <div class="campus-map-footer">
          <span class="menu-control-hint" style="margin:0;">Klik ruangan di daftar untuk menyalakan Pemandu AI • Tekan [M] atau [ESC] untuk menutup</span>
          <button type="button" class="btn btn-secondary" data-action="close-map">Tutup Peta<span class="kbd-only"> [M]</span></button>
        </div>
      </div>
    `;
    return el;
  }

  bindEvents() {
    this.element.querySelectorAll('[data-action="close-map"]').forEach((btn) => {
      btn.addEventListener('click', () => {
        playClick();
        this.onClose?.();
      });
    });

    this.element.addEventListener('click', (e) => {
      if (e.target === this.element) {
        this.onClose?.();
      }
    });

    this.floorTabs.forEach((tab) => {
      tab.addEventListener('mouseenter', () => playHover());
      tab.addEventListener('click', () => {
        const floor = Number(tab.dataset.floor);
        if (floor === 1 || floor === 2) {
          playClick();
          this.selectedFloor = floor;
          this.syncFloorTabs();
          this.drawMap();
          this.renderRoomSidebar();
        }
      });
    });
  }

  syncFloorTabs() {
    this.floorTabs.forEach((tab) => {
      const active = Number(tab.dataset.floor) === this.selectedFloor;
      tab.classList.toggle('map-floor-tab--active', active);
    });
  }

  open(context) {
    this.lastContext = context;
    this.selectedFloor = context?.activeFloor || 1;
    this.playerFloorChipEl.textContent = `Posisi Anda: Lantai ${this.selectedFloor}`;
    this.syncFloorTabs();
    this.drawMap();
    this.renderRoomSidebar();
    this.element.classList.remove('ui-hidden');
    playMapOpen();
  }

  drawMap() {
    if (!this.lastContext) return;
    const { playerPos, playerYaw, activeFloor, completedRooms, guidePath } = this.lastContext;
    const completedSet = completedRooms instanceof Set ? completedRooms : new Set(completedRooms);
    const floor = this.selectedFloor;
    const ctx = this.ctx;

    ctx.clearRect(0, 0, MAP_W, MAP_H);
    ctx.fillStyle = '#F8FAFC';
    ctx.fillRect(0, 0, MAP_W, MAP_H);

    // Gedung utama
    const bx = this.toX(BUILDING.MIN_X);
    const by = this.toY(BUILDING.MIN_Z);
    const bw = (BUILDING.MAX_X - BUILDING.MIN_X) * this.scale;
    const bh = (BUILDING.MAX_Z - BUILDING.MIN_Z) * this.scale;
    ctx.fillStyle = '#FFFFFF';
    ctx.strokeStyle = '#94A3B8';
    ctx.lineWidth = 2;
    ctx.fillRect(bx, by, bw, bh);
    ctx.strokeRect(bx, by, bw, bh);

    // Foyer / Lounge
    const fx = this.toX(BUILDING.MIN_X);
    const fy = this.toY(BUILDING.MIN_Z);
    const fw = (ZONES.LEFT_END_X - BUILDING.MIN_X) * this.scale;
    const fh = (BUILDING.MAX_Z - BUILDING.MIN_Z) * this.scale;
    ctx.fillStyle = '#F1F5F9';
    ctx.fillRect(fx, fy, fw, fh);
    ctx.strokeStyle = '#CBD5E1';
    ctx.lineWidth = 1;
    ctx.strokeRect(fx, fy, fw, fh);

    ctx.fillStyle = '#64748B';
    ctx.font = 'bold 11px "Segoe UI", system-ui, sans-serif';
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    ctx.fillText(floor === 1 ? 'FOYER' : 'LOUNGE', fx + fw / 2, fy + fh / 2);

    // Koridor
    ctx.fillStyle = '#F8FAFC';
    ctx.fillRect(
      this.toX(ZONES.LEFT_END_X),
      this.toY(0),
      (ZONES.RIGHT_START_X - ZONES.LEFT_END_X) * this.scale,
      BUILDING.MAX_Z * this.scale
    );
    ctx.fillStyle = '#94A3B8';
    ctx.font = '600 10px "Segoe UI", system-ui, sans-serif';
    ctx.fillText('KORIDOR UTAMA', this.toX(0), this.toY(2.5));

    // Ruangan kelas C1-C6
    for (const room of ROOM_LAYOUTS) {
      if (room.floor !== floor) continue;
      const { minX, maxX, minZ, maxZ } = room.bounds;
      const rx = this.toX(minX);
      const ry = this.toY(minZ);
      const rw = (maxX - minX) * this.scale;
      const rh = (maxZ - minZ) * this.scale;
      const done = completedSet.has(room.code);

      ctx.fillStyle = done ? '#DCFCE7' : '#DBEAFE';
      ctx.strokeStyle = done ? '#16A34A' : '#2563EB';
      ctx.lineWidth = 2;
      ctx.fillRect(rx, ry, rw, rh);
      ctx.strokeRect(rx, ry, rw, rh);

      ctx.fillStyle = done ? '#15803D' : '#1E40AF';
      ctx.font = 'bold 14px "Segoe UI", system-ui, sans-serif';
      ctx.fillText(done ? `${room.code} ✓` : room.code, rx + rw / 2, ry + rh / 2 - 9);
      ctx.font = '600 10px "Segoe UI", system-ui, sans-serif';
      ctx.fillText(room.name, rx + rw / 2, ry + rh / 2 + 10);
    }

    // Fasilitas Selatan
    for (const fac of FACILITY_ROOMS) {
      if (fac.floor !== floor) continue;
      const { minX, maxX, minZ, maxZ } = fac.bounds;
      const rx = this.toX(minX);
      const ry = this.toY(minZ);
      const rw = (maxX - minX) * this.scale;
      const rh = (maxZ - minZ) * this.scale;

      ctx.fillStyle = '#F1F5F9';
      ctx.strokeStyle = '#94A3B8';
      ctx.lineWidth = 1.5;
      ctx.fillRect(rx, ry, rw, rh);
      ctx.strokeRect(rx, ry, rw, rh);

      ctx.fillStyle = '#475569';
      ctx.font = 'bold 11px "Segoe UI", system-ui, sans-serif';
      ctx.fillText(fac.name, rx + rw / 2, ry + rh / 2);
    }

    // Tangga U
    const sx = this.toX(ZONES.RIGHT_START_X);
    const sy = this.toY(STAIRS_U.FLIGHT2_MIN_Z);
    const sw = (BUILDING.MAX_X - ZONES.RIGHT_START_X) * this.scale;
    const sh = (STAIRS_U.FLIGHT1_MAX_Z - STAIRS_U.FLIGHT2_MIN_Z) * this.scale;
    ctx.fillStyle = '#E0F2FE';
    ctx.strokeStyle = '#0284C7';
    ctx.lineWidth = 1.5;
    ctx.fillRect(sx, sy, sw, sh);
    ctx.strokeRect(sx, sy, sw, sh);
    ctx.fillStyle = '#0369A1';
    ctx.font = 'bold 10px "Segoe UI", system-ui, sans-serif';
    ctx.fillText('TANGGA U', sx + sw / 2, sy + sh / 2);

    // Pintu KELUAR pada Lantai 1
    if (floor === 1) {
      const ex = this.toX(EXIT_DOOR.x);
      const ey = this.toY(EXIT_DOOR.z);
      const allDone = completedSet.size >= 6;
      ctx.fillStyle = allDone ? '#16A34A' : '#475569';
      ctx.fillRect(ex - 4, ey - 14, 8, 28);
      ctx.font = 'bold 9.5px "Segoe UI", system-ui, sans-serif';
      ctx.fillText('KELUAR', ex + 26, ey);
    }

    // Rute A* pada lantai terpilih
    if (Array.isArray(guidePath) && guidePath.length >= 2) {
      ctx.save();
      ctx.strokeStyle = '#0284C7';
      ctx.lineWidth = 3.5;
      ctx.setLineDash([7, 5]);
      ctx.beginPath();
      let started = false;
      let lastPt = null;
      for (const wp of guidePath) {
        if (wp.floor !== floor) {
          started = false;
          continue;
        }
        const px = this.toX(wp.x);
        const py = this.toY(wp.z);
        if (!started) {
          ctx.moveTo(px, py);
          started = true;
        } else {
          ctx.lineTo(px, py);
        }
        lastPt = { px, py };
      }
      ctx.stroke();
      ctx.setLineDash([]);
      if (lastPt) {
        ctx.beginPath();
        ctx.arc(lastPt.px, lastPt.py, 5.5, 0, Math.PI * 2);
        ctx.fillStyle = '#0284C7';
        ctx.fill();
        ctx.lineWidth = 2;
        ctx.strokeStyle = '#FFFFFF';
        ctx.stroke();
      }
      ctx.restore();
    }

    // Marker pemain jika sedang berada di lantai yang dipilih
    if (activeFloor === floor && playerPos) {
      const px = this.toX(playerPos.x);
      const py = this.toY(playerPos.z);
      ctx.save();
      ctx.translate(px, py);
      ctx.rotate(-playerYaw);

      ctx.beginPath();
      ctx.arc(0, 0, 12, 0, Math.PI * 2);
      ctx.fillStyle = 'rgba(37, 99, 235, 0.22)';
      ctx.fill();

      ctx.beginPath();
      ctx.moveTo(0, -9);
      ctx.lineTo(7, 7);
      ctx.lineTo(0, 3.5);
      ctx.lineTo(-7, 7);
      ctx.closePath();
      ctx.fillStyle = '#2563EB';
      ctx.fill();
      ctx.lineWidth = 2;
      ctx.strokeStyle = '#FFFFFF';
      ctx.stroke();
      ctx.restore();
    }
  }

  renderRoomSidebar() {
    if (!this.lastContext) return;
    const completedSet =
      this.lastContext.completedRooms instanceof Set
        ? this.lastContext.completedRooms
        : new Set(this.lastContext.completedRooms);

    this.roomListEl.innerHTML = '';
    const roomsOnFloor = ROOM_LAYOUTS.filter((r) => r.floor === this.selectedFloor);

    for (const room of roomsOnFloor) {
      const meta = ROOMS_DATA.find((d) => d.id === room.code);
      const done = completedSet.has(room.code);
      const btn = document.createElement('button');
      btn.type = 'button';
      btn.className = `map-room-btn ${done ? 'map-room-btn--done' : ''}`;
      btn.innerHTML = `
        <div class="map-room-btn-top">
          <span class="map-room-code">${room.code} • ${meta?.riasecName || ''}</span>
          <span class="map-room-status">${done ? 'Selesai ✓' : 'Pandu ke sini →'}</span>
        </div>
        <div class="map-room-name">${room.name}</div>
        <div class="map-room-mentor">${meta?.mentorName || ''}</div>
      `;
      btn.addEventListener('mouseenter', () => playHover());
      btn.addEventListener('click', () => {
        playClick();
        this.onSelectRoomGuide?.(room.code);
      });
      this.roomListEl.appendChild(btn);
    }

    if (this.selectedFloor === 1) {
      const allDone = completedSet.size >= 6;
      const exitBtn = document.createElement('button');
      exitBtn.type = 'button';
      exitBtn.className = `map-room-btn ${allDone ? 'map-room-btn--exit' : ''}`;
      exitBtn.innerHTML = `
        <div class="map-room-btn-top">
          <span class="map-room-code">PINTU KELUAR</span>
          <span class="map-room-status">${allDone ? 'Siap Hasil SPK →' : 'Pandu ke sini →'}</span>
        </div>
        <div class="map-room-name">Lobi Foyer & Hasil Akhir</div>
      `;
      exitBtn.addEventListener('mouseenter', () => playHover());
      exitBtn.addEventListener('click', () => {
        playClick();
        this.onSelectRoomGuide?.('EXIT');
      });
      this.roomListEl.appendChild(exitBtn);
    }
  }

  hide(silent = false) {
    if (!this.element.classList.contains('ui-hidden') && !silent) {
      playMapClose();
    }
    this.element.classList.add('ui-hidden');
  }
}
