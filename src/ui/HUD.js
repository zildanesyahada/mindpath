import { playHover } from '../systems/soundEffects.js';
import { Minimap } from './Minimap.js';

export class HUD {
  /**
   * @param {HTMLElement} root
   * @param {{
   *   onTogglePath?: () => boolean | void,
   *   onCallGuideAI?: () => void,
   *   onOpenResult?: () => void,
   *   onOpenMap?: () => void
   * }} [callbacks]
   */
  constructor(root, { onTogglePath, onCallGuideAI, onOpenResult, onOpenMap } = {}) {
    this.root = root;
    this.onTogglePath = onTogglePath;
    this.onCallGuideAI = onCallGuideAI;
    this.onOpenResult = onOpenResult;
    this.onOpenMap = onOpenMap;

    this.element = this.render();
    this.floorBadgeEl = this.element.querySelector('.floor-badge');
    this.progressValueEl = this.element.querySelector('.progress-value');
    this.progressBarFillEl = this.element.querySelector('.hud-progress-fill');
    this.moveChipEl = this.element.querySelector('.hud-chip-move');
    this.camChipEl = this.element.querySelector('.hud-chip-cam');
    this.cursorChipEl = this.element.querySelector('.hud-chip-cursor');

    this.minimapCardEl = this.element.querySelector('.hud-minimap-card');
    this.minimapFloorTagEl = this.element.querySelector('.minimap-floor-tag');
    this.compassNeedleEl = this.element.querySelector('.minimap-compass');
    this.promptPillEl = this.element.querySelector('.interaction-prompt-pill');
    this.promptTextEl = this.element.querySelector('.prompt-text');
    this.debugPathBtn = this.element.querySelector('[data-action="toggle-path"]');
    this.guideAiBtn = this.element.querySelector('[data-action="call-guide"]');
    this.openResultBtn = this.element.querySelector('[data-action="open-result"]');
    this.openMapBtn = this.element.querySelector('[data-action="open-map"]');
    this.controlsCardEl = this.element.querySelector('.hud-controls-card');

    this.minimap = new Minimap(this.element.querySelector('.minimap-canvas'));

    this.root.appendChild(this.element);
    this.bindEvents();
  }

  render() {
    const el = document.createElement('section');
    el.className = 'hud-layer ui-hidden';
    el.setAttribute('aria-label', 'Screen02_InGameHUD');
    el.innerHTML = `
      <!-- Top-Left: Ornate Navy & Gold Mission Medallion + Ribbon -->
      <div class="hud-mission-wrap">
        <div class="hud-progress-card">
          <div class="floor-medallion">
            <span class="floor-medallion-ring" aria-hidden="true"></span>
            <span class="floor-badge">LT 1</span>
          </div>

          <div class="mission-ribbon">
            <div class="progress-info-group">
              <span class="progress-label">MISI ASESMEN</span>
              <span class="progress-value">0 / 6 Ruangan</span>
              <div class="hud-progress-track">
                <div class="hud-progress-fill" style="width:0%"></div>
              </div>
            </div>
            <div class="mission-emblem" aria-hidden="true">
              <span class="mission-emblem-core"></span>
            </div>
          </div>
        </div>

        <div class="hud-status-chips">
          <span class="hud-chip hud-chip-move">Santai</span>
          <span class="hud-chip hud-chip-cam">3rd Person</span>
          <span class="hud-chip hud-chip-cursor ui-hidden">Kursor Bebas [ALT]</span>
        </div>
      </div>

      <!-- Top-Right: Ornate Circular Compass Minimap -->
      <div class="hud-minimap-wrap">
        <div class="minimap-floor-ribbon">
          <span class="minimap-floor-tag">Lantai 1</span>
        </div>

        <button type="button" class="hud-minimap-card" data-action="open-map-card" title="Klik atau tekan [M] untuk buka peta kampus">
          <div class="minimap-ornate-ring">
            <span class="ring-star ring-star--top" aria-hidden="true"></span>
            <span class="ring-star ring-star--bottom" aria-hidden="true"></span>
            <span class="ring-star ring-star--left" aria-hidden="true"></span>
            <span class="ring-star ring-star--right" aria-hidden="true"></span>

            <div class="minimap-tilt-stage">
              <span class="minimap-compass" aria-hidden="true">N</span>
              <div class="minimap-tilt-plane">
                <canvas class="minimap-canvas" width="210" height="210"></canvas>
              </div>
            </div>

            <div class="minimap-gps-banner">Navigasi GPS</div>
          </div>
          <span class="minimap-open-hint"><span class="kbd-only">[M] </span>PETA</span>
        </button>
      </div>

      <!-- Bottom-Left: Ornate Keycap Control Dock -->
      <div class="hud-controls-card">
        <div class="keycap-group">
          <div class="keycap-row">
            <span class="key-badge">W</span>
            <span class="key-badge">A</span>
            <span class="key-badge">S</span>
            <span class="key-badge">D</span>
          </div>
          <span class="hint-label">Jalan</span>
        </div>
        <div class="keycap-group">
          <span class="key-badge key-badge--wide">Shift</span>
          <span class="hint-label">Lari</span>
        </div>
        <div class="keycap-group">
          <span class="key-badge key-badge--wide">Scroll</span>
          <span class="hint-label">Kamera/FPS</span>
        </div>
        <div class="keycap-group">
          <span class="key-badge">Alt</span>
          <span class="hint-label">Kursor</span>
        </div>
        <div class="keycap-group">
          <span class="key-badge">M</span>
          <span class="hint-label">Peta</span>
        </div>
        <div class="keycap-group">
          <span class="key-badge">C</span>
          <span class="hint-label">Chat</span>
        </div>
        <div class="keycap-group">
          <span class="key-badge key-badge--wide">Spasi</span>
          <span class="hint-label">Bicara</span>
        </div>
      </div>

      <!-- Bottom-Right: Ornate Gold-Trimmed Action Pills -->
      <div class="hud-guide-actions">
        <button type="button" class="btn-hud-success ui-hidden" data-action="open-result">Lihat Hasil SPK</button>
        <button type="button" class="btn-hud-secondary" data-action="open-map">Peta<span class="kbd-only"> [M]</span></button>
        <button type="button" class="btn-hud-secondary" data-action="toggle-path">Rute A*<span class="kbd-only"> [P]</span></button>
        <button type="button" class="btn-hud-primary" data-action="call-guide">Panggil Pemandu AI</button>
      </div>

      <!-- Bottom-Center: Ornate Interaction Prompt Pill -->
      <div class="interaction-prompt-pill ui-hidden" role="status" aria-live="polite">
        <span class="space-key-badge kbd-only">SPASI</span>
        <span class="prompt-text">Bicara dengan Mentor</span>
      </div>
    `;
    return el;
  }

  bindEvents() {
    [this.debugPathBtn, this.guideAiBtn, this.openResultBtn, this.openMapBtn, this.minimapCardEl].forEach(
      (btn) => {
        btn.addEventListener('mouseenter', () => playHover());
      }
    );

    this.debugPathBtn.addEventListener('click', () => {
      const active = this.onTogglePath?.();
      if (typeof active === 'boolean') {
        this.debugPathBtn.classList.toggle('btn-hud-secondary--active', active);
      }
    });

    this.guideAiBtn.addEventListener('click', () => {
      this.onCallGuideAI?.();
    });

    this.openResultBtn.addEventListener('click', () => {
      this.onOpenResult?.();
    });

    this.openMapBtn.addEventListener('click', () => {
      this.onOpenMap?.();
    });

    this.minimapCardEl.addEventListener('click', () => {
      this.onOpenMap?.();
    });
  }

  /**
   * Memperbarui HUD lantai, progres ruangan, status gerak/kamera/kursor, dan minimap GPS.
   */
  update({
    playerPos,
    viewYaw,
    activeFloor,
    completedRooms = [],
    guidePath = null,
    isGuiding = false,
    moveState = { isMoving: false, isSprinting: false },
    isFirstPerson = false,
    cursorFree = false
  }) {
    const count = completedRooms instanceof Set ? completedRooms.size : completedRooms.length;
    const pct = Math.round((Math.min(6, count) / 6) * 100);

    this.floorBadgeEl.textContent = `LT ${activeFloor}`;
    this.minimapFloorTagEl.textContent = `Lantai ${activeFloor}`;
    this.progressValueEl.textContent = `${count} / 6 Ruangan`;
    this.progressBarFillEl.style.width = `${pct}%`;

    if (moveState.isSprinting) {
      this.moveChipEl.textContent = 'Berlari';
      this.moveChipEl.classList.add('hud-chip--active');
    } else if (moveState.isMoving) {
      this.moveChipEl.textContent = 'Berjalan';
      this.moveChipEl.classList.remove('hud-chip--active');
    } else {
      this.moveChipEl.textContent = 'Santai';
      this.moveChipEl.classList.remove('hud-chip--active');
    }

    this.camChipEl.textContent = isFirstPerson ? '1st Person' : '3rd Person';
    this.camChipEl.classList.toggle('hud-chip--fps', isFirstPerson);
    this.cursorChipEl.classList.toggle('ui-hidden', !cursorFree);

    const deg = (viewYaw * 180) / Math.PI;
    this.compassNeedleEl.style.transform = `translateX(-50%) rotate(${deg.toFixed(1)}deg)`;

    this.openResultBtn.classList.toggle('ui-hidden', count < 6);
    this.guideAiBtn.textContent = isGuiding ? 'Hentikan Pemandu' : 'Panggil Pemandu AI';
    this.minimap.update(playerPos, viewYaw, activeFloor, completedRooms, guidePath, count >= 6);
  }

  setGuideVisible(visible) {
    if (this.controlsCardEl) {
      this.controlsCardEl.classList.toggle('ui-hidden', !visible);
    }
  }

  showPrompt(text) {
    this.promptTextEl.textContent = text;
    this.promptPillEl.classList.remove('ui-hidden');
  }

  hidePrompt() {
    this.promptPillEl.classList.add('ui-hidden');
  }

  show() {
    this.element.classList.remove('ui-hidden');
  }

  hide() {
    this.hidePrompt();
    this.element.classList.add('ui-hidden');
  }
}
