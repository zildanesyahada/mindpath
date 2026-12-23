import { loginAccount, registerAccount } from '../systems/firestoreClient.js';
import { playClick, playHover } from '../systems/soundEffects.js';

export class AuthModal {
  /**
   * @param {HTMLElement} root
   * @param {{
   *   onBack?: () => void,
   *   onAuthenticated?: (payload: { user: object, profile: object }) => void
   * }} callbacks
   */
  constructor(root, { onBack, onAuthenticated } = {}) {
    this.root = root;
    this.onBack = onBack;
    this.onAuthenticated = onAuthenticated;

    this.mode = 'register'; // 'login' | 'register'
    this.submitting = false;

    this.element = this.render();
    this.tabBtns = Array.from(this.element.querySelectorAll('[data-auth-tab]'));
    this.registerFieldsEl = this.element.querySelector('.auth-register-fields');
    this.form = this.element.querySelector('.registration-form');
    this.nameInput = this.element.querySelector('#auth-name-input');
    this.schoolInput = this.element.querySelector('#auth-school-input');
    this.emailInput = this.element.querySelector('#auth-email-input');
    this.passwordInput = this.element.querySelector('#auth-password-input');
    this.errorEl = this.element.querySelector('.form-error');
    this.submitBtn = this.element.querySelector('[data-action="submit-auth"]');
    this.backBtn = this.element.querySelector('[data-action="back"]');
    this.subtitleEl = this.element.querySelector('.modal-description');

    this.root.appendChild(this.element);
    this.bindEvents();
    this.setMode('register');
  }

  render() {
    const el = document.createElement('section');
    el.className = 'modal-overlay ui-hidden';
    el.setAttribute('aria-label', 'AuthModal');
    el.innerHTML = `
      <div class="registration-card auth-card" role="dialog" aria-modal="true" aria-labelledby="auth-modal-title">
        <div class="modal-header">
          <span class="section-eyebrow">AKUN ONLINE MULTIPLAYER</span>
          <h2 id="auth-modal-title" class="modal-title">Masuk ke MindPath Academy</h2>
          <p class="modal-description">
            Buat akun untuk menyimpan progres & hasil akhir asesmen secara permanen dan bertemu pemain lain.
          </p>
        </div>

        <div class="auth-tabs" role="tablist">
          <button type="button" class="auth-tab-btn auth-tab-btn--active" data-auth-tab="register">Daftar Akun Baru</button>
          <button type="button" class="auth-tab-btn" data-auth-tab="login">Masuk (Login)</button>
        </div>

        <form class="registration-form" novalidate>
          <div class="auth-register-fields">
            <div class="form-field">
              <label class="form-label" for="auth-name-input">Nama Lengkap / Panggilan</label>
              <input
                id="auth-name-input"
                class="form-input"
                type="text"
                maxlength="60"
                placeholder="Contoh: Budi Santoso"
                autocomplete="name"
              />
            </div>

            <div class="form-field">
              <label class="form-label" for="auth-school-input">Asal Sekolah / Instansi</label>
              <input
                id="auth-school-input"
                class="form-input"
                type="text"
                maxlength="80"
                placeholder="Contoh: SMAN 1 Jakarta / SMK Telkom"
                autocomplete="organization"
              />
            </div>
          </div>

          <div class="form-field">
            <label class="form-label" for="auth-email-input">Email</label>
            <input
              id="auth-email-input"
              class="form-input"
              type="email"
              maxlength="120"
              placeholder="nama@email.com"
              autocomplete="email"
              required
            />
          </div>

          <div class="form-field">
            <label class="form-label" for="auth-password-input">Kata Sandi</label>
            <input
              id="auth-password-input"
              class="form-input"
              type="password"
              minlength="6"
              maxlength="64"
              placeholder="Minimal 6 karakter"
              autocomplete="current-password"
              required
            />
          </div>

          <div class="form-error" aria-live="polite"></div>

          <div class="action-btn-group">
            <button type="button" class="btn btn-secondary" data-action="back">Kembali</button>
            <button type="submit" class="btn btn-primary" data-action="submit-auth">Buat Akun & Masuk</button>
          </div>
        </form>
      </div>
    `;
    return el;
  }

  setMode(mode) {
    this.mode = mode === 'login' ? 'login' : 'register';
    const isReg = this.mode === 'register';

    this.tabBtns.forEach((btn) => {
      btn.classList.toggle('auth-tab-btn--active', btn.dataset.authTab === this.mode);
    });
    this.registerFieldsEl.classList.toggle('ui-hidden', !isReg);
    this.submitBtn.textContent = isReg ? 'Buat Akun & Masuk' : 'Masuk Kampus';
    this.subtitleEl.textContent = isReg
      ? 'Buat akun untuk menyimpan progres & hasil akhir asesmen secara permanen dan bertemu pemain lain.'
      : 'Masuk dengan akun Anda untuk melanjutkan progres dan melihat hasil asesmen tersimpan.';
    this.errorEl.textContent = '';
  }

  bindEvents() {
    this.tabBtns.forEach((btn) => {
      btn.addEventListener('mouseenter', () => playHover());
      btn.addEventListener('click', () => {
        if (this.submitting) return;
        playClick();
        this.setMode(btn.dataset.authTab);
      });
    });

    this.backBtn.addEventListener('click', () => {
      if (this.submitting) return;
      playClick();
      this.errorEl.textContent = '';
      this.onBack?.();
    });

    this.form.addEventListener('submit', async (e) => {
      e.preventDefault();
      if (this.submitting) return;

      const email = this.emailInput.value.trim();
      const password = this.passwordInput.value;

      if (this.mode === 'register') {
        const displayName = this.nameInput.value.trim();
        const schoolOrigin = this.schoolInput.value.trim();
        if (!displayName) {
          this.errorEl.textContent = 'Mohon isi Nama terlebih dahulu.';
          this.nameInput.focus();
          return;
        }
        if (!schoolOrigin) {
          this.errorEl.textContent = 'Mohon isi Asal Sekolah / Instansi terlebih dahulu.';
          this.schoolInput.focus();
          return;
        }
        if (!email || !email.includes('@')) {
          this.errorEl.textContent = 'Mohon masukkan alamat email yang valid.';
          this.emailInput.focus();
          return;
        }
        if (password.length < 6) {
          this.errorEl.textContent = 'Kata sandi minimal 6 karakter.';
          this.passwordInput.focus();
          return;
        }

        this.setLoading(true, 'Mendaftarkan akun...');
        const res = await registerAccount({ displayName, schoolOrigin, email, password });
        this.setLoading(false);

        if (!res.ok) {
          this.errorEl.textContent = res.error;
          return;
        }
        this.onAuthenticated?.({ user: res.user, profile: res.profile });
      } else {
        if (!email || !email.includes('@')) {
          this.errorEl.textContent = 'Mohon masukkan email akun Anda.';
          this.emailInput.focus();
          return;
        }
        if (!password) {
          this.errorEl.textContent = 'Mohon masukkan kata sandi.';
          this.passwordInput.focus();
          return;
        }

        this.setLoading(true, 'Memeriksa akun...');
        const res = await loginAccount({ email, password });
        this.setLoading(false);

        if (!res.ok) {
          this.errorEl.textContent = res.error;
          return;
        }
        this.onAuthenticated?.({ user: res.user, profile: res.profile });
      }
    });
  }

  setLoading(loading, label = '') {
    this.submitting = loading;
    this.submitBtn.disabled = loading;
    this.backBtn.disabled = loading;
    if (loading) {
      this.errorEl.textContent = '';
      this.submitBtn.textContent = label || 'Memproses...';
    } else {
      this.submitBtn.textContent =
        this.mode === 'register' ? 'Buat Akun & Masuk' : 'Masuk Kampus';
    }
  }

  show(initialMode = 'register') {
    this.setMode(initialMode);
    this.element.classList.remove('ui-hidden');
    requestAnimationFrame(() => {
      if (this.mode === 'register') {
        this.nameInput.focus();
      } else {
        this.emailInput.focus();
      }
    });
  }

  hide() {
    this.element.classList.add('ui-hidden');
  }
}
