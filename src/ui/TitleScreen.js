import { loadProgress } from '../systems/saveManager.js';
import { playHover, playMenuClose, playMenuOpen, playMenuSelect } from '../systems/soundEffects.js';
import { isTouchDevice } from './MobileControls.js';

const DESKTOP_GUIDE_HTML = `
      <ul class="controls-guide-list">
        <li><span class="key-badge">WASD / Panah</span><span>Jalan di koridor & ruang kelas</span></li>
        <li><span class="key-badge">Mouse</span><span>Putar kamera 3D</span></li>
        <li><span class="key-badge">Spasi</span><span>Interaksi dengan Mentor ruangan</span></li>
        <li><span class="key-badge">P</span><span>Tampilkan Rute Pemandu A*</span></li>
        <li><span class="key-badge">ESC</span><span>Buka Menu Jeda / Tutup modal</span></li>
      </ul>
    `;

const MOBILE_GUIDE_HTML = `
      <ul class="controls-guide-list">
        <li><span class="key-badge">Analog Kiri</span><span>Geser untuk jalan, dorong penuh ke tepi untuk lari</span></li>
        <li><span class="key-badge">Geser Layar</span><span>Putar arah kamera 3D</span></li>
        <li><span class="key-badge">Cubit 2 Jari</span><span>Zoom kamera hingga mode First-Person & keluar</span></li>
        <li><span class="key-badge">Tombol Interaksi</span><span>Ketuk saat dekat Mentor atau Pintu Keluar</span></li>
        <li><span class="key-badge">Minimap / Jeda</span><span>Ketuk Minimap untuk peta, ketuk Jeda di atas</span></li>
      </ul>
    `;

const INFO_CONTENT = {
  panduan: {
    title: 'Panduan Kontrol & Eksplorasi',
    getHtml: () => (isTouchDevice() ? MOBILE_GUIDE_HTML : DESKTOP_GUIDE_HTML)
  },
  tentang: {
    title: 'Tentang MindPath Academy 3D',
    html: `
      <p>Game edukasi eksplorasi minat karier 3D berbasis teori <strong>Holland RIASEC</strong> dan metode Sistem Pendukung Keputusan <strong>Profile Matching (Kusrini, 2007)</strong>.</p>
      <p style="margin-top:8px;">Dirancang untuk siswa SLTA dan pengunjung pameran edukasi agar dapat mengenal 6 bidang karier melalui ruang kelas tematik interaktif.</p>
    `
  }
};

function escapeHtml(str) {
  return String(str ?? '')
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;');
}

export class TitleScreen {
  /**
   * @param {HTMLElement} root
   * @param {{
   *   onStart?: () => void,
   *   onResume?: () => void,
   *   onOpenSettings?: () => void,
   *   onLogout?: () => void,
   *   isBlocked?: () => boolean
   * }} callbacks
   */
  constructor(root, { onStart, onResume, onOpenSettings, onLogout, isBlocked } = {}) {
    this.root = root;
    this.onStart = onStart;
    this.onResume = onResume;
    this.onOpenSettings = onOpenSettings;
    this.onLogout = onLogout;
    this.isBlocked = isBlocked || (() => false);
    this.selectedIndex = 0;
    this.isVisible = false;
    this.accountProfile = null;

    this.element = this.render();
    this.accountBarEl = this.element.querySelector('.title-account-bar');
    this.accountNameEl = this.element.querySelector('.title-account-name');
    this.logoutBtn = this.element.querySelector('[data-action="logout-account"]');
    this.startBtnLabelEl = this.element.querySelector('[data-action="start"] .menu-btn-label');
    this.resumeBtn = this.element.querySelector('[data-action="resume"]');
    this.allMenuButtons = Array.from(this.element.querySelectorAll('.menu-item-btn'));
    this.menuButtons = [...this.allMenuButtons];
    this.infoModal = this.element.querySelector('.info-modal-backdrop');
    this.infoTitle = this.element.querySelector('.info-modal-title');
    this.infoBody = this.element.querySelector('.info-modal-body');

    this.onKeyDown = this.handleKeyDown.bind(this);

    this.root.appendChild(this.element);
    this.bindEvents();
    this.setSelectedIndex(0);
  }

  render() {
    const el = document.createElement('section');
    el.className = 'title-screen';
    el.setAttribute('aria-label', 'Screen00_TitleScreen');
    el.innerHTML = `
      <div class="title-account-bar ui-hidden">
        <span class="title-account-dot"></span>
        <span class="title-account-name">Akun</span>
        <button type="button" class="title-logout-btn" data-action="logout-account">Keluar</button>
      </div>

      <div class="title-hero-group">
        <img src="/logo.jpg" alt="MindPath Academy Logo" class="title-hero-logo" />
        <div class="ornament-row" aria-hidden="true">
          <span class="ornament-line ornament-line--sm"></span>
          <span class="ornament-diamond"></span>
          <span class="ornament-line ornament-line--sm"></span>
        </div>

        <div class="title-text-stack">
          <h1 class="game-title">MINDPATH ACADEMY</h1>
          <p class="game-subtitle">3D INTERACTIVE CAREER ASSESSMENT</p>
        </div>

        <div class="ornament-row" aria-hidden="true">
          <span class="ornament-line ornament-line--lg"></span>
          <span class="ornament-dots">
            <span class="ornament-dot"></span>
            <span class="ornament-dot ornament-dot--center"></span>
            <span class="ornament-dot"></span>
          </span>
          <span class="ornament-line ornament-line--lg"></span>
        </div>
      </div>

      <nav class="main-menu-nav" aria-label="Menu Utama">
        <button type="button" class="menu-item-btn ui-hidden" data-action="resume">
          <span class="menu-arrow">&gt;</span>
          <span>LANJUTKAN EKSPLORASI</span>
          <span class="menu-arrow">&lt;</span>
        </button>
        <button type="button" class="menu-item-btn menu-item-btn--active" data-action="start">
          <span class="menu-arrow">&gt;</span>
          <span class="menu-btn-label">MASUK / DAFTAR AKUN</span>
          <span class="menu-arrow">&lt;</span>
        </button>
        <button type="button" class="menu-item-btn" data-action="guide">
          <span class="menu-arrow">&gt;</span>
          <span>PANDUAN</span>
          <span class="menu-arrow">&lt;</span>
        </button>
        <button type="button" class="menu-item-btn" data-action="achievements">
          <span class="menu-arrow">&gt;</span>
          <span>PENCAPAIAN</span>
          <span class="menu-arrow">&lt;</span>
        </button>
        <button type="button" class="menu-item-btn" data-action="settings">
          <span class="menu-arrow">&gt;</span>
          <span>PENGATURAN</span>
          <span class="menu-arrow">&lt;</span>
        </button>
        <button type="button" class="menu-item-btn" data-action="about">
          <span class="menu-arrow">&gt;</span>
          <span>TENTANG</span>
          <span class="menu-arrow">&lt;</span>
        </button>
      </nav>

      <p class="menu-control-hint">Gunakan ↑/↓ atau Arahkan Mouse • Tekan [ENTER] untuk Memilih</p>

      <div class="title-footer-left">
        <span class="version-label">v2.0 • ONLINE MULTIPLAYER</span>
      </div>

      <div class="title-footer-right">
        <img src="/logo.jpg" alt="MindPath Studio" class="creator-logo-img" />
        <span class="creator-studio-label">MINDPATH STUDIO</span>
      </div>

      <div class="info-modal-backdrop ui-hidden" role="dialog" aria-modal="true">
        <div class="info-modal-card">
          <h2 class="info-modal-title"></h2>
          <p class="info-modal-body"></p>
          <button type="button" class="btn btn-primary" data-action="close-info">Tutup</button>
        </div>
      </div>
    `;
    return el;
  }

  bindEvents() {
    // Mouseenter mengarahkan sorotan aktif + SFX hover; klik dan Enter memicu SFX pilih menu
    this.allMenuButtons.forEach((btn) => {
      btn.addEventListener('mouseenter', () => {
        if (!this.isVisible || this.isInfoOpen() || this.isBlocked()) return;
        const visibleIdx = this.menuButtons.indexOf(btn);
        if (visibleIdx >= 0 && visibleIdx !== this.selectedIndex) {
          playHover();
          this.setSelectedIndex(visibleIdx);
        }
      });
      btn.addEventListener('click', (e) => {
        e.preventDefault();
        if (!this.isVisible || this.isInfoOpen() || this.isBlocked()) return;
        const visibleIdx = this.menuButtons.indexOf(btn);
        if (visibleIdx >= 0) {
          this.setSelectedIndex(visibleIdx);
          this.executeSelectedAction();
        }
      });
    });

    // Penutupan sub-modal via tombol Tutup atau klik backdrop
    this.infoModal.addEventListener('click', (e) => {
      if (e.target === this.infoModal || e.target.closest('[data-action="close-info"]')) {
        this.hideInfo();
      }
    });

    this.logoutBtn.addEventListener('click', () => {
      playMenuSelect();
      this.onLogout?.();
    });
  }

  setAccountProfile(profile) {
    this.accountProfile = profile || null;
    if (this.accountProfile?.displayName) {
      this.accountNameEl.textContent = `${this.accountProfile.displayName} • ${this.accountProfile.schoolOrigin || 'Umum'}`;
      this.accountBarEl.classList.remove('ui-hidden');
      this.startBtnLabelEl.textContent = 'MASUK KAMPUS ONLINE';
    } else {
      this.accountBarEl.classList.add('ui-hidden');
      this.startBtnLabelEl.textContent = 'MASUK / DAFTAR AKUN';
    }
    this.refreshResumeOption();
  }

  isInfoOpen() {
    return !this.infoModal.classList.contains('ui-hidden');
  }

  setSelectedIndex(index) {
    const count = this.menuButtons.length;
    if (count === 0) return;

    this.selectedIndex = ((index % count) + count) % count;
    this.menuButtons.forEach((btn, idx) => {
      btn.classList.toggle('menu-item-btn--active', idx === this.selectedIndex);
    });
  }

  executeSelectedAction() {
    const activeBtn = this.menuButtons[this.selectedIndex];
    if (!activeBtn) return;

    playMenuSelect();
    const action = activeBtn.dataset.action;
    if (action === 'resume') {
      this.onResume?.();
    } else if (action === 'start') {
      this.onStart?.();
    } else if (action === 'settings') {
      this.onOpenSettings?.();
    } else if (action === 'guide') {
      this.showInfo(INFO_CONTENT.panduan.title, INFO_CONTENT.panduan.getHtml(), true);
    } else if (action === 'about') {
      this.showInfo(INFO_CONTENT.tentang.title, INFO_CONTENT.tentang.html, true);
    } else if (action === 'achievements') {
      const saved = loadProgress();
      const completed = Array.isArray(saved?.completedRooms) ? saved.completedRooms : [];
      const visitor = saved?.visitorName
        ? `<strong>${escapeHtml(saved.visitorName)}</strong> (${escapeHtml(saved.visitorOrigin || 'Umum')})`
        : 'Belum ada sesi tersimpan';
      const riasecBadges = ['C1', 'C2', 'C3', 'C4', 'C5', 'C6']
        .map((code) => {
          const done = completed.includes(code);
          return `<span class="riasec-mini-badge" style="${done ? 'background:#DCFCE7;border-color:#22C55E;color:#16A34A;' : ''}">${code}</span>`;
        })
        .join('');
      const fl1Done = ['C1', 'C2', 'C3'].every((c) => completed.includes(c));
      const fl2Done = ['C4', 'C5', 'C6'].every((c) => completed.includes(c));
      const allDone = completed.length >= 6;
      const topCareer = saved?.lastResult?.primaryCareer?.careerName;
      const careerHtml = topCareer
        ? `<p style="margin-top:8px;font-size:13px;color:#1E40AF;">Rekomendasi Utama: <strong>${escapeHtml(topCareer)}</strong></p>`
        : '';

      this.showInfo(
        'Pencapaian & Progres RIASEC',
        `
          <p>Pengunjung terakhir: ${visitor}</p>
          <p style="margin-top:8px;">Ruangan selesai: <strong>${completed.length} / 6</strong></p>
          <div class="riasec-badge-row" style="justify-content:center;margin-top:12px;">${riasecBadges}</div>
          <div class="achievement-badges-row" style="margin-top:12px;display:flex;flex-wrap:wrap;gap:6px;justify-content:center;">
            <span class="achievement-chip ${fl1Done ? 'achievement-chip--earned' : ''}">Penjelajah Lt. 1</span>
            <span class="achievement-chip ${fl2Done ? 'achievement-chip--earned' : ''}">Penjelajah Lt. 2</span>
            <span class="achievement-chip ${allDone ? 'achievement-chip--earned' : ''}">6/6 Ruangan Tuntas</span>
          </div>
          ${careerHtml}
        `,
        true
      );
    }
  }

  handleKeyDown(e) {
    if (!this.isVisible || this.isBlocked()) return;

    if (this.isInfoOpen()) {
      if (e.code === 'Escape') {
        e.preventDefault();
        this.hideInfo();
      }
      return;
    }

    if (e.code === 'ArrowUp' || e.code === 'KeyW') {
      e.preventDefault();
      playHover();
      this.setSelectedIndex(this.selectedIndex - 1);
    } else if (e.code === 'ArrowDown' || e.code === 'KeyS') {
      e.preventDefault();
      playHover();
      this.setSelectedIndex(this.selectedIndex + 1);
    } else if (e.code === 'Enter') {
      e.preventDefault();
      this.executeSelectedAction();
    }
  }

  showInfo(title, content, isHtml = false) {
    this.infoTitle.textContent = title;
    if (isHtml) {
      this.infoBody.innerHTML = content;
    } else {
      this.infoBody.textContent = content;
    }
    this.infoModal.classList.remove('ui-hidden');
    playMenuOpen();
  }

  hideInfo() {
    if (!this.infoModal.classList.contains('ui-hidden')) {
      playMenuClose();
    }
    this.infoModal.classList.add('ui-hidden');
  }

  refreshResumeOption() {
    const hasAccount = Boolean(this.accountProfile?.displayName);
    const saved = loadProgress();
    const canResume = !hasAccount && Boolean(saved?.visitorName);
    this.resumeBtn.classList.toggle('ui-hidden', !canResume);
    this.menuButtons = this.allMenuButtons.filter((b) => !b.classList.contains('ui-hidden'));
    this.setSelectedIndex(0);
  }

  show() {
    this.isVisible = true;
    this.hideInfo();
    this.refreshResumeOption();
    this.element.classList.remove('ui-hidden');
    window.removeEventListener('keydown', this.onKeyDown);
    window.addEventListener('keydown', this.onKeyDown);
  }

  hide() {
    this.isVisible = false;
    this.hideInfo();
    this.element.classList.add('ui-hidden');
    window.removeEventListener('keydown', this.onKeyDown);
  }
}
