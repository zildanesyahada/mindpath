import { loadProgress } from '../systems/saveManager.js';

const INFO_CONTENT = {
  panduan: {
    title: 'Panduan Kontrol & Eksplorasi',
    html: `
      <ul class="controls-guide-list">
        <li><span class="key-badge">WASD / Panah</span><span>Jalan di koridor & ruang kelas</span></li>
        <li><span class="key-badge">Mouse</span><span>Putar kamera 3D</span></li>
        <li><span class="key-badge">Spasi</span><span>Interaksi dengan Mentor ruangan</span></li>
        <li><span class="key-badge">P</span><span>Tampilkan Rute Pemandu A*</span></li>
        <li><span class="key-badge">ESC</span><span>Buka Menu Jeda / Tutup modal</span></li>
      </ul>
    `
  },
  tentang: {
    title: 'Tentang MindPath Academy 3D',
    html: `
      <p>Game edukasi eksplorasi minat karier 3D berbasis teori <strong>Holland RIASEC</strong> dan metode Sistem Pendukung Keputusan <strong>Profile Matching (Kusrini, 2007)</strong>.</p>
      <p style="margin-top:8px;">Dirancang 100% offline untuk siswa SLTA dan pengunjung pameran edukasi agar dapat mengenal 6 bidang karier melalui ruang kelas tematik interaktif.</p>
    `
  }
};

export class TitleScreen {
  /**
   * @param {HTMLElement} root
   * @param {{ onStart?: () => void }} callbacks
   */
  constructor(root, { onStart } = {}) {
    this.root = root;
    this.onStart = onStart;
    this.selectedIndex = 0;
    this.isVisible = false;

    this.element = this.render();
    this.menuButtons = Array.from(this.element.querySelectorAll('.menu-item-btn'));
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
      <div class="title-hero-group">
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
        <button type="button" class="menu-item-btn menu-item-btn--active" data-action="start">
          <span class="menu-arrow">&gt;</span>
          <span>MULAI EKSPLORASI</span>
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
        <button type="button" class="menu-item-btn" data-action="about">
          <span class="menu-arrow">&gt;</span>
          <span>TENTANG</span>
          <span class="menu-arrow">&lt;</span>
        </button>
      </nav>

      <p class="menu-control-hint">Gunakan ↑/↓ atau Arahkan Mouse • Tekan [ENTER] untuk Memilih</p>

      <div class="title-footer-left">
        <div class="riasec-badge-row">
          <span class="riasec-mini-badge">R</span>
          <span class="riasec-mini-badge">I</span>
          <span class="riasec-mini-badge">A</span>
          <span class="riasec-mini-badge">S</span>
          <span class="riasec-mini-badge">E</span>
          <span class="riasec-mini-badge">C</span>
        </div>
        <span class="version-label">v1.0.0 • OFFLINE EDITION</span>
      </div>

      <div class="title-footer-right">
        <span class="creator-logo-box">MP</span>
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
    // Mouseenter mengarahkan sorotan aktif; klik dan Enter sama-sama dapat memilih menu
    this.menuButtons.forEach((btn, index) => {
      btn.addEventListener('mouseenter', () => {
        if (!this.isVisible || this.isInfoOpen()) return;
        this.setSelectedIndex(index);
      });
      btn.addEventListener('click', (e) => {
        e.preventDefault();
        if (!this.isVisible || this.isInfoOpen()) return;
        this.setSelectedIndex(index);
        this.executeSelectedAction();
      });
    });

    // Penutupan sub-modal via tombol Tutup atau klik backdrop
    this.infoModal.addEventListener('click', (e) => {
      if (e.target === this.infoModal || e.target.closest('[data-action="close-info"]')) {
        this.hideInfo();
      }
    });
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

    const action = activeBtn.dataset.action;
    if (action === 'start') {
      this.onStart?.();
    } else if (action === 'guide') {
      this.showInfo(INFO_CONTENT.panduan.title, INFO_CONTENT.panduan.html, true);
    } else if (action === 'about') {
      this.showInfo(INFO_CONTENT.tentang.title, INFO_CONTENT.tentang.html, true);
    } else if (action === 'achievements') {
      const saved = loadProgress();
      const completed = Array.isArray(saved?.completedRooms) ? saved.completedRooms : [];
      const visitor = saved?.visitorName
        ? `<strong>${saved.visitorName}</strong> (${saved.visitorOrigin || 'Umum'})`
        : 'Belum ada sesi tersimpan';
      const riasecBadges = ['C1', 'C2', 'C3', 'C4', 'C5', 'C6']
        .map((code) => {
          const done = completed.includes(code);
          return `<span class="riasec-mini-badge" style="${done ? 'background:#DCFCE7;border-color:#22C55E;color:#16A34A;' : ''}">${code}</span>`;
        })
        .join('');
      this.showInfo(
        'Pencapaian & Progres RIASEC',
        `
          <p>Pengunjung terakhir: ${visitor}</p>
          <p style="margin-top:8px;">Ruangan selesai: <strong>${completed.length} / 6</strong></p>
          <div class="riasec-badge-row" style="justify-content:center;margin-top:12px;">${riasecBadges}</div>
        `,
        true
      );
    }
  }

  handleKeyDown(e) {
    if (!this.isVisible) return;

    if (this.isInfoOpen()) {
      if (e.code === 'Escape') {
        e.preventDefault();
        this.hideInfo();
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
  }

  hideInfo() {
    this.infoModal.classList.add('ui-hidden');
  }

  show() {
    this.isVisible = true;
    this.hideInfo();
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
