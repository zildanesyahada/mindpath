import { playClick } from '../systems/soundEffects.js';

export function isTouchDevice() {
  if (typeof window === 'undefined') return false;
  const ua = typeof navigator !== 'undefined' ? navigator.userAgent || '' : '';
  const isMobileUA = /Android|iPhone|iPad|iPod|Mobile|Tablet/i.test(ua);
  const coarseNoHover =
    window.matchMedia?.('(pointer: coarse) and (hover: none)')?.matches || false;
  const hasFineMouse = window.matchMedia?.('(any-pointer: fine)')?.matches || false;

  if (hasFineMouse && !isMobileUA) {
    return false;
  }
  return isMobileUA || coarseNoHover;
}

export async function enterFullscreenLandscape() {
  try {
    const docEl = document.documentElement;
    if (!document.fullscreenElement) {
      if (docEl.requestFullscreen) {
        await docEl.requestFullscreen();
      } else if (docEl.webkitRequestFullscreen) {
        docEl.webkitRequestFullscreen();
      }
    }
    if (screen.orientation?.lock) {
      await screen.orientation.lock('landscape').catch(() => {});
    }
  } catch {
    // Abaikan jika browser menolak fullscreen/orientation lock
  }
}

export async function toggleFullscreen() {
  try {
    if (document.fullscreenElement || document.webkitFullscreenElement) {
      if (document.exitFullscreen) {
        await document.exitFullscreen();
      } else if (document.webkitExitFullscreen) {
        document.webkitExitFullscreen();
      }
    } else {
      await enterFullscreenLandscape();
    }
  } catch {
    // Abaikan
  }
}

/**
 * Kontrol Mobile (Analog Virtual Joystick, Mode Landscape Wajib, Tombol Fullscreen,
 * Tombol Interaksi, Lari, Kamera, dan Chat)
 */
export class MobileControls {
  /**
   * @param {HTMLElement} root
   * @param {{
   *   onAnalogChange?: (x: number, y: number, sprint: boolean) => void,
   *   onInteract?: () => void,
   *   onPause?: () => void
   * }} callbacks
   */
  constructor(root, { onAnalogChange, onInteract, onPause } = {}) {
    this.root = root;
    this.onAnalogChange = onAnalogChange;
    this.onInteract = onInteract;
    this.onPause = onPause;

    this.isMobile = isTouchDevice();
    this.visible = false;
    this.touchId = null;
    this.analogX = 0;
    this.analogY = 0;

    this.element = this.render();
    this.joyBaseEl = this.element.querySelector('.mobile-joystick-base');
    this.joyKnobEl = this.element.querySelector('.mobile-joystick-knob');
    this.interactBtn = this.element.querySelector('[data-mobile="interact"]');
    this.interactLabelEl = this.interactBtn.querySelector('.mobile-action-label');
    this.fullscreenBtn = this.element.querySelector('[data-mobile="fullscreen"]');
    this.pauseBtn = this.element.querySelector('[data-mobile="pause"]');

    this.rotateOverlay = this.renderRotateOverlay();

    this.root.appendChild(this.element);
    this.root.appendChild(this.rotateOverlay);

    if (this.isMobile) {
      document.body.classList.add('is-touch-device');
      this.checkOrientation();
      window.addEventListener('resize', () => this.checkOrientation());
      window.addEventListener('orientationchange', () => this.checkOrientation());
    }

    this.bindEvents();
  }

  render() {
    const el = document.createElement('div');
    el.className = 'mobile-controls-layer ui-hidden';
    el.setAttribute('aria-label', 'Kontrol Mobile');
    el.innerHTML = `
      <!-- Baris Tombol Atas Tengah Mobile: Pause & Fullscreen -->
      <div class="mobile-top-bar">
        <button type="button" class="mobile-top-btn" data-mobile="pause" title="Menu Jeda">
          <span class="mobile-fs-icon">⏸</span>
          <span class="mobile-fs-label">Jeda</span>
        </button>
        <button type="button" class="mobile-top-btn" data-mobile="fullscreen" title="Layar Penuh">
          <span class="mobile-fs-icon">⛶</span>
          <span class="mobile-fs-label">Full</span>
        </button>
      </div>

      <!-- Analog Virtual Joystick Kiri Bawah -->
      <div class="mobile-joystick-zone">
        <div class="mobile-joystick-base">
          <div class="mobile-joystick-ring"></div>
          <div class="mobile-joystick-knob"></div>
        </div>
      </div>

      <!-- Tombol Interaksi Kontekstual Kanan Bawah -->
      <div class="mobile-actions-cluster">
        <button type="button" class="mobile-action-btn mobile-action-btn--interact ui-hidden" data-mobile="interact">
          <span class="mobile-action-icon">💬</span>
          <span class="mobile-action-label">Interaksi</span>
        </button>
      </div>
    `;
    return el;
  }

  renderRotateOverlay() {
    const el = document.createElement('div');
    el.className = 'mobile-rotate-overlay ui-hidden';
    el.setAttribute('role', 'alertdialog');
    el.innerHTML = `
      <div class="mobile-rotate-card">
        <div class="mobile-rotate-icon">📱↻</div>
        <h2 class="mobile-rotate-title">Putar ke Mode Landscape</h2>
        <p class="mobile-rotate-desc">
          MindPath Academy 3D dirancang untuk dimainkan secara horizontal (Landscape) di perangkat mobile.
        </p>
        <button type="button" class="btn btn-primary" data-mobile="force-landscape">
          Layar Penuh & Landscape
        </button>
      </div>
    `;
    return el;
  }

  checkOrientation() {
    if (!this.isMobile) return;
    // Portrait diizinkan di Main Menu / Login; hanya wajib Landscape saat Gameplay (visible === true)
    if (!this.visible) {
      this.rotateOverlay.classList.add('ui-hidden');
      return;
    }
    const isPortrait = window.innerHeight > window.innerWidth;
    this.rotateOverlay.classList.toggle('ui-hidden', !isPortrait);
    if (isPortrait) {
      this.resetStickState();
    }
  }

  resetStickState() {
    this.touchId = null;
    this.analogX = 0;
    this.analogY = 0;
    this.joyKnobEl.style.transform = 'translate(0px, 0px)';
    this.onAnalogChange?.(0, 0, false);
  }

  bindEvents() {
    const maxRadius = 36;

    const updateStick = (clientX, clientY) => {
      const rect = this.joyBaseEl.getBoundingClientRect();
      const cx = rect.left + rect.width / 2;
      const cy = rect.top + rect.height / 2;
      let dx = clientX - cx;
      let dy = clientY - cy;
      const dist = Math.hypot(dx, dy);
      if (dist > maxRadius) {
        dx = (dx / dist) * maxRadius;
        dy = (dy / dist) * maxRadius;
      }

      this.joyKnobEl.style.transform = `translate(${dx.toFixed(1)}px, ${dy.toFixed(1)}px)`;
      this.analogX = dx / maxRadius;
      this.analogY = -dy / maxRadius;
      const autoSprint = dist / maxRadius > 0.85;
      this.onAnalogChange?.(this.analogX, this.analogY, autoSprint);
    };

    this.joyBaseEl.addEventListener(
      'touchstart',
      (e) => {
        e.preventDefault();
        e.stopPropagation();
        if (this.touchId !== null) return;
        const touch = e.changedTouches[0];
        this.touchId = touch.identifier;
        updateStick(touch.clientX, touch.clientY);
      },
      { passive: false }
    );

    window.addEventListener(
      'touchmove',
      (e) => {
        if (this.touchId === null) return;
        for (const touch of e.changedTouches) {
          if (touch.identifier === this.touchId) {
            e.preventDefault();
            updateStick(touch.clientX, touch.clientY);
            break;
          }
        }
      },
      { passive: false }
    );

    const handleEnd = (e) => {
      if (this.touchId === null) return;
      for (const touch of e.changedTouches) {
        if (touch.identifier === this.touchId) {
          this.resetStickState();
          break;
        }
      }
    };
    window.addEventListener('touchend', handleEnd, { passive: true });
    window.addEventListener('touchcancel', handleEnd, { passive: true });

    this.interactBtn.addEventListener('click', (e) => {
      e.stopPropagation();
      playClick();
      this.onInteract?.();
    });

    this.pauseBtn.addEventListener('click', (e) => {
      e.stopPropagation();
      playClick();
      this.onPause?.();
    });

    this.fullscreenBtn.addEventListener('click', (e) => {
      e.stopPropagation();
      playClick();
      toggleFullscreen();
    });

    const syncFsLabel = () => {
      const isFs = Boolean(document.fullscreenElement || document.webkitFullscreenElement);
      this.fullscreenBtn.classList.toggle('mobile-top-btn--active', isFs);
      this.fullscreenBtn.querySelector('.mobile-fs-label').textContent = isFs ? 'Keluar' : 'Full';
    };
    document.addEventListener('fullscreenchange', syncFsLabel);
    document.addEventListener('webkitfullscreenchange', syncFsLabel);

    this.rotateOverlay
      .querySelector('[data-mobile="force-landscape"]')
      .addEventListener('click', () => {
        playClick();
        enterFullscreenLandscape();
      });
  }

  setInteractPrompt(label) {
    if (label) {
      this.interactLabelEl.textContent = label;
      this.interactBtn.classList.remove('ui-hidden');
    } else {
      this.interactBtn.classList.add('ui-hidden');
    }
  }

  show() {
    if (!this.isMobile) return;
    this.visible = true;
    this.element.classList.remove('ui-hidden');
    this.checkOrientation();
  }

  hide() {
    this.visible = false;
    this.resetStickState();
    this.rotateOverlay.classList.add('ui-hidden');
    this.element.classList.add('ui-hidden');
  }
}
