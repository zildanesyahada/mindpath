import { Minimap } from './Minimap.js';

export class HUD {
  /**
   * @param {HTMLElement} root
   * @param {{ onTogglePath?: () => boolean | void, onCallGuideAI?: () => void }} [callbacks]
   */
  constructor(root, { onTogglePath, onCallGuideAI } = {}) {
    this.root = root;
    this.onTogglePath = onTogglePath;
    this.onCallGuideAI = onCallGuideAI;

    this.element = this.render();
    this.floorBadgeEl = this.element.querySelector('.floor-badge');
    this.progressValueEl = this.element.querySelector('.progress-value');
    this.minimapFloorTagEl = this.element.querySelector('.minimap-floor-tag');
    this.promptPillEl = this.element.querySelector('.interaction-prompt-pill');
    this.promptTextEl = this.element.querySelector('.prompt-text');
    this.debugPathBtn = this.element.querySelector('[data-action="toggle-path"]');
    this.guideAiBtn = this.element.querySelector('[data-action="call-guide"]');

    this.minimap = new Minimap(this.element.querySelector('.minimap-canvas'));

    this.root.appendChild(this.element);
    this.bindEvents();
  }

  render() {
    const el = document.createElement('section');
    el.className = 'hud-layer ui-hidden';
    el.setAttribute('aria-label', 'Screen02_InGameHUD');
    el.innerHTML = `
      <div class="hud-card hud-progress-card">
        <span class="floor-badge">LT 1</span>
        <div class="progress-info-group">
          <span class="progress-label">PROGRES ASESMEN</span>
          <span class="progress-value">0 / 6 Ruangan Selesai</span>
        </div>
      </div>

      <div class="hud-card hud-minimap-card">
        <div class="minimap-header">
          <span class="minimap-title">Denah Kampus</span>
          <span class="minimap-floor-tag">Lantai 1</span>
        </div>
        <canvas class="minimap-canvas" width="192" height="192"></canvas>
      </div>

      <div class="hud-card hud-controls-card">
        <div class="hint-group">
          <span class="key-badge">WASD</span>
          <span class="hint-label">Jalan</span>
        </div>
        <div class="hint-group">
          <span class="key-badge">Mouse</span>
          <span class="hint-label">Kamera</span>
        </div>
        <div class="hint-group">
          <span class="key-badge">Spasi</span>
          <span class="hint-label">Interaksi</span>
        </div>
      </div>

      <div class="hud-guide-actions">
        <button type="button" class="btn-hud-secondary" data-action="toggle-path">Rute A* [P]</button>
        <button type="button" class="btn-hud-primary" data-action="call-guide">Panggil Pemandu AI</button>
      </div>

      <div class="interaction-prompt-pill ui-hidden" role="status" aria-live="polite">
        <span class="space-key-badge">SPASI</span>
        <span class="prompt-text">Bicara dengan Mentor</span>
      </div>
    `;
    return el;
  }

  bindEvents() {
    this.debugPathBtn.addEventListener('click', () => {
      const active = this.onTogglePath?.();
      if (typeof active === 'boolean') {
        this.debugPathBtn.classList.toggle('btn-hud-secondary--active', active);
      }
    });

    this.guideAiBtn.addEventListener('click', () => {
      this.onCallGuideAI?.();
    });
  }

  /**
   * Memperbarui HUD lantai, progres ruangan, dan canvas minimap.
   */
  update({ playerPos, playerYaw, activeFloor, completedRooms = [] }) {
    const count = completedRooms instanceof Set ? completedRooms.size : completedRooms.length;
    this.floorBadgeEl.textContent = `LT ${activeFloor}`;
    this.minimapFloorTagEl.textContent = `Lantai ${activeFloor}`;
    this.progressValueEl.textContent = `${count} / 6 Ruangan Selesai`;
    this.minimap.update(playerPos, playerYaw, activeFloor, completedRooms);
  }

  /**
   * Menampilkan pill prompt interaksi di bawah tengah layar.
   * @param {string} text
   */
  showPrompt(text) {
    this.promptTextEl.textContent = text;
    this.promptPillEl.classList.remove('ui-hidden');
  }

  /**
   * Menyembunyikan pill prompt interaksi.
   */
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
