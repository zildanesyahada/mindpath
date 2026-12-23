import { playClick, playHover } from '../systems/soundEffects.js';
import { isTouchDevice } from './MobileControls.js';

export class PauseMenu {
  /**
   * @param {HTMLElement} root
   * @param {{
   *   onResume?: () => void,
   *   onOpenSettings?: () => void,
   *   onResetSession?: () => void,
   *   onMainMenu?: () => void,
   *   isBlocked?: () => boolean
   * }} callbacks
   */
  constructor(root, { onResume, onOpenSettings, onResetSession, onMainMenu, isBlocked } = {}) {
    this.root = root;
    this.onResume = onResume;
    this.onOpenSettings = onOpenSettings;
    this.onResetSession = onResetSession;
    this.onMainMenu = onMainMenu;
    this.isBlocked = isBlocked || (() => false);

    this.selectedIndex = 0;
    this.isVisible = false;
    this.controlsOpen = false;

    this.element = this.render();
    this.menuView = this.element.querySelector('.pause-menu-view');
    this.controlsView = this.element.querySelector('.pause-controls-view');
    this.buttons = Array.from(this.element.querySelectorAll('.pause-action-btn'));
    this.backFromControlsBtn = this.element.querySelector('[data-action="close-controls"]');

    this.onKeyDown = this.handleKeyDown.bind(this);

    this.root.appendChild(this.element);
    this.bindEvents();
    this.setSelectedIndex(0);
  }

  render() {
    const el = document.createElement('section');
    el.className = 'modal-overlay pause-overlay ui-hidden';
    el.setAttribute('aria-label', 'PauseMenu');
    el.innerHTML = `
      <div class="pause-card" role="dialog" aria-modal="true" aria-labelledby="pause-title">
        <div class="pause-menu-view">
          <div class="modal-header pause-header">
            <span class="section-eyebrow">PERMAINAN DIJEDA</span>
            <h2 id="pause-title" class="modal-title pause-title">Menu Jeda</h2>
            <p class="modal-description pause-desc">
              Eksplorasi dijeda sementara. Pilih aksi untuk melanjutkan atau mengatur ulang sesi.
            </p>
          </div>

          <div class="pause-btn-stack">
            <button type="button" class="pause-action-btn pause-action-btn--primary" data-action="resume">
              Lanjutkan Eksplorasi
            </button>
            <button type="button" class="pause-action-btn" data-action="settings">
              Pengaturan (Grafik & Audio)
            </button>
            <button type="button" class="pause-action-btn" data-action="controls">
              Panduan Kontrol
            </button>
            <button type="button" class="pause-action-btn" data-action="reset">
              Sesi Baru / Reset
            </button>
            <button type="button" class="pause-action-btn pause-action-btn--subtle" data-action="menu">
              Kembali ke Menu Utama
            </button>
          </div>

          <p class="menu-control-hint pause-hint">Gunakan ↑/↓ atau Klik • [ENTER] Pilih • [ESC] Lanjutkan</p>
        </div>

        <div class="pause-controls-view ui-hidden">
          <div class="modal-header pause-header">
            <span class="section-eyebrow">PANDUAN KONTROL</span>
            <h2 class="modal-title pause-title">Kontrol Eksplorasi</h2>
          </div>

          <ul class="controls-guide-list">
            ${
              isTouchDevice()
                ? `
            <li><span class="key-badge">Analog Kiri</span><span>Geser untuk jalan, dorong penuh ke tepi untuk lari</span></li>
            <li><span class="key-badge">Geser Layar</span><span>Arahkan pandangan kamera 3D</span></li>
            <li><span class="key-badge">Cubit 2 Jari</span><span>Zoom in/out kamera hingga First-Person</span></li>
            <li><span class="key-badge">Tombol Interaksi</span><span>Ketuk saat dekat Mentor atau Pintu Keluar</span></li>
            <li><span class="key-badge">Minimap / Jeda</span><span>Ketuk Minimap untuk peta, ketuk Jeda di atas</span></li>
                `
                : `
            <li><span class="key-badge">WASD / Panah</span><span>Jalan mengelilingi koridor & ruangan</span></li>
            <li><span class="key-badge">Mouse</span><span>Arahkan pandangan kamera 3D</span></li>
            <li><span class="key-badge">Spasi</span><span>Interaksi dengan Mentor ruangan</span></li>
            <li><span class="key-badge">P</span><span>Tampilkan / sembunyikan Rute Pemandu A*</span></li>
            <li><span class="key-badge">ESC</span><span>Buka Menu Jeda / Tutup jendela</span></li>
                `
            }
          </ul>

          <button type="button" class="btn btn-primary" data-action="close-controls">Kembali ke Menu Jeda</button>
        </div>
      </div>
    `;
    return el;
  }

  bindEvents() {
    this.buttons.forEach((btn, idx) => {
      btn.addEventListener('mouseenter', () => {
        if (!this.isVisible || this.controlsOpen) return;
        if (this.selectedIndex !== idx) playHover();
        this.setSelectedIndex(idx);
      });
      btn.addEventListener('click', () => {
        if (!this.isVisible || this.controlsOpen) return;
        playClick();
        this.setSelectedIndex(idx);
        this.executeSelected();
      });
    });

    this.backFromControlsBtn.addEventListener('click', () => {
      playClick();
      this.closeControls();
    });
  }

  setSelectedIndex(index) {
    const count = this.buttons.length;
    if (count === 0) return;
    this.selectedIndex = ((index % count) + count) % count;
    this.buttons.forEach((btn, idx) => {
      btn.classList.toggle('pause-action-btn--focused', idx === this.selectedIndex);
    });
  }

  executeSelected() {
    const btn = this.buttons[this.selectedIndex];
    if (!btn) return;
    const action = btn.dataset.action;

    if (action === 'resume') {
      this.onResume?.();
    } else if (action === 'settings') {
      this.onOpenSettings?.();
    } else if (action === 'controls') {
      this.openControls();
    } else if (action === 'reset') {
      this.onResetSession?.();
    } else if (action === 'menu') {
      this.onMainMenu?.();
    }
  }

  openControls() {
    this.controlsOpen = true;
    this.menuView.classList.add('ui-hidden');
    this.controlsView.classList.remove('ui-hidden');
  }

  closeControls() {
    this.controlsOpen = false;
    this.controlsView.classList.add('ui-hidden');
    this.menuView.classList.remove('ui-hidden');
  }

  handleKeyDown(e) {
    if (!this.isVisible || this.isBlocked()) return;

    if (this.controlsOpen) {
      if (e.code === 'Escape' || e.code === 'Enter') {
        e.preventDefault();
        this.closeControls();
      }
      return;
    }

    if (e.code === 'ArrowUp' || e.code === 'KeyW') {
      e.preventDefault();
      this.setSelectedIndex(this.selectedIndex - 1);
    } else if (e.code === 'ArrowDown' || e.code === 'KeyS') {
      e.preventDefault();
      this.setSelectedIndex(this.selectedIndex + 1);
    } else if (e.code === 'Enter') {
      e.preventDefault();
      this.executeSelected();
    } else if (e.code === 'Escape') {
      e.preventDefault();
      this.onResume?.();
    }
  }

  show() {
    this.isVisible = true;
    this.closeControls();
    this.setSelectedIndex(0);
    this.element.classList.remove('ui-hidden');
    window.removeEventListener('keydown', this.onKeyDown);
    window.addEventListener('keydown', this.onKeyDown);
  }

  hide() {
    this.isVisible = false;
    this.closeControls();
    this.element.classList.add('ui-hidden');
    window.removeEventListener('keydown', this.onKeyDown);
  }
}
