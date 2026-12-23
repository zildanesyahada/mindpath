import { DEFAULT_SETTINGS } from '../systems/settingsManager.js';
import { playClick, playHover } from '../systems/soundEffects.js';

const GRAPHICS_DESC = {
  low: 'Ringan — Tanpa bayangan dinamis, resolusi 1x (optimal untuk laptop hemat daya).',
  medium: 'Seimbang — Bayangan matahari & 1 lampu plafon, resolusi 1.25x.',
  high: 'Tinggi — Bayangan matahari + 2 lampu plafon dinamis, tekstur tajam 1.5x.'
};

export class SettingsModal {
  /**
   * @param {HTMLElement} root
   * @param {{
   *   onChange?: (settings: object) => void,
   *   onClose?: () => void
   * }} callbacks
   */
  constructor(root, { onChange, onClose } = {}) {
    this.root = root;
    this.onChange = onChange;
    this.onClose = onClose;

    this.settings = { ...DEFAULT_SETTINGS };

    this.element = this.render();
    this.qualityBtns = Array.from(this.element.querySelectorAll('[data-quality]'));
    this.qualityDescEl = this.element.querySelector('.settings-quality-desc');

    this.musicToggleBtn = this.element.querySelector('[data-action="toggle-music"]');

    this.sfxSlider = this.element.querySelector('#settings-sfx-slider');
    this.sfxValEl = this.element.querySelector('[data-val="sfx"]');

    this.ambientSlider = this.element.querySelector('#settings-ambient-slider');
    this.ambientValEl = this.element.querySelector('[data-val="ambient"]');

    this.guideToggleBtn = this.element.querySelector('[data-action="toggle-ui-guide"]');

    this.root.appendChild(this.element);
    this.bindEvents();
  }

  render() {
    const el = document.createElement('section');
    el.className = 'modal-overlay settings-overlay ui-hidden';
    el.setAttribute('aria-label', 'SettingsModal');
    el.innerHTML = `
      <div class="settings-card" role="dialog" aria-modal="true" aria-labelledby="settings-modal-title">
        <div class="settings-header">
          <div>
            <span class="section-eyebrow">KONFIGURASI SISTEM</span>
            <h2 id="settings-modal-title" class="modal-title">Pengaturan</h2>
          </div>
          <button type="button" class="btn-icon-close" data-action="close-settings" aria-label="Tutup pengaturan">&times;</button>
        </div>

        <div class="settings-body">
          <!-- Kualitas Grafik -->
          <div class="settings-group">
            <label class="settings-label">Kualitas Grafik</label>
            <div class="settings-segmented" role="group" aria-label="Pilih kualitas grafik">
              <button type="button" class="settings-seg-btn" data-quality="low">Rendah</button>
              <button type="button" class="settings-seg-btn" data-quality="medium">Sedang</button>
              <button type="button" class="settings-seg-btn" data-quality="high">Tinggi</button>
            </div>
            <p class="settings-quality-desc"></p>
          </div>

          <!-- Musik (Backsound) On/Off -->
          <div class="settings-toggle-row">
            <div>
              <span class="settings-label">Musik Latar (Backsound)</span>
              <p class="settings-hint">90% di Main Menu, otomatis mengecil ke 10% saat di gameplay.</p>
            </div>
            <button type="button" class="settings-switch" data-action="toggle-music" aria-pressed="true">
              <span class="settings-switch-thumb"></span>
              <span class="settings-switch-text">Aktif</span>
            </button>
          </div>

          <!-- Volume SFX -->
          <div class="settings-group">
            <div class="settings-slider-header">
              <label class="settings-label" for="settings-sfx-slider">Volume SFX & Langkah Kaki</label>
              <span class="settings-val-pill" data-val="sfx">80%</span>
            </div>
            <input id="settings-sfx-slider" class="settings-range" type="range" min="0" max="100" step="1" value="80" />
          </div>

          <!-- Volume Ambient Kelas -->
          <div class="settings-group">
            <div class="settings-slider-header">
              <label class="settings-label" for="settings-ambient-slider">Volume Ambient Suasana Kelas</label>
              <span class="settings-val-pill" data-val="ambient">45%</span>
            </div>
            <input id="settings-ambient-slider" class="settings-range" type="range" min="0" max="100" step="1" value="45" />
          </div>

          <!-- Opsi Hide UI Guide -->
          <div class="settings-toggle-row kbd-only-row">
            <div>
              <span class="settings-label">Panduan Kontrol UI (HUD Kiri Bawah)</span>
              <p class="settings-hint">Sembunyikan dock tombol WASD/Shift/Scroll agar layar lebih lega.</p>
            </div>
            <button type="button" class="settings-switch" data-action="toggle-ui-guide" aria-pressed="true">
              <span class="settings-switch-thumb"></span>
              <span class="settings-switch-text">Tampil</span>
            </button>
          </div>
        </div>

        <div class="settings-footer">
          <button type="button" class="btn btn-secondary" data-action="reset-settings">Reset Default</button>
          <button type="button" class="btn btn-primary" data-action="close-settings">Selesai</button>
        </div>
      </div>
    `;
    return el;
  }

  bindEvents() {
    this.element.querySelectorAll('[data-action="close-settings"]').forEach((btn) => {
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

    this.qualityBtns.forEach((btn) => {
      btn.addEventListener('mouseenter', () => playHover());
      btn.addEventListener('click', () => {
        playClick();
        this.updateField('graphicsQuality', btn.dataset.quality);
      });
    });

    this.musicToggleBtn.addEventListener('click', () => {
      playClick();
      this.updateField('musicEnabled', !this.settings.musicEnabled);
    });

    this.sfxSlider.addEventListener('input', () => {
      this.updateField('sfxVolume', Number(this.sfxSlider.value) / 100);
    });
    this.sfxSlider.addEventListener('change', () => {
      playClick();
    });

    this.ambientSlider.addEventListener('input', () => {
      this.updateField('ambientVolume', Number(this.ambientSlider.value) / 100);
    });

    this.guideToggleBtn.addEventListener('click', () => {
      playClick();
      this.updateField('showUiGuide', !this.settings.showUiGuide);
    });

    this.element.querySelector('[data-action="reset-settings"]').addEventListener('click', () => {
      playClick();
      this.settings = { ...DEFAULT_SETTINGS };
      this.syncUI();
      this.onChange?.({ ...this.settings });
    });
  }

  updateField(key, value) {
    this.settings = { ...this.settings, [key]: value };
    this.syncUI();
    this.onChange?.({ ...this.settings });
  }

  syncUI() {
    this.qualityBtns.forEach((btn) => {
      btn.classList.toggle('settings-seg-btn--active', btn.dataset.quality === this.settings.graphicsQuality);
    });
    this.qualityDescEl.textContent =
      GRAPHICS_DESC[this.settings.graphicsQuality] || GRAPHICS_DESC.high;

    const musicOn = Boolean(this.settings.musicEnabled);
    this.musicToggleBtn.classList.toggle('settings-switch--on', musicOn);
    this.musicToggleBtn.setAttribute('aria-pressed', String(musicOn));
    this.musicToggleBtn.querySelector('.settings-switch-text').textContent = musicOn ? 'Aktif' : 'Mati';

    const sfxPct = Math.round(this.settings.sfxVolume * 100);
    this.sfxSlider.value = String(sfxPct);
    this.sfxValEl.textContent = `${sfxPct}%`;

    const ambPct = Math.round(this.settings.ambientVolume * 100);
    this.ambientSlider.value = String(ambPct);
    this.ambientValEl.textContent = `${ambPct}%`;

    const show = Boolean(this.settings.showUiGuide);
    this.guideToggleBtn.classList.toggle('settings-switch--on', show);
    this.guideToggleBtn.setAttribute('aria-pressed', String(show));
    this.guideToggleBtn.querySelector('.settings-switch-text').textContent = show ? 'Tampil' : 'Sembunyi';
  }

  open(currentSettings) {
    this.settings = { ...DEFAULT_SETTINGS, ...(currentSettings || {}) };
    this.syncUI();
    this.element.classList.remove('ui-hidden');
  }

  hide() {
    this.element.classList.add('ui-hidden');
  }
}
