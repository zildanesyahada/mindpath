export class RegistrationModal {
  /**
   * @param {HTMLElement} root
   * @param {{ onBack?: () => void, onSubmit?: (visitor: { visitorName: string, visitorOrigin: string }) => void }} callbacks
   */
  constructor(root, { onBack, onSubmit } = {}) {
    this.root = root;
    this.onBack = onBack;
    this.onSubmit = onSubmit;

    this.element = this.render();
    this.form = this.element.querySelector('.registration-form');
    this.nameInput = this.element.querySelector('#visitor-name-input');
    this.originInput = this.element.querySelector('#visitor-origin-input');
    this.errorEl = this.element.querySelector('.form-error');
    this.backBtn = this.element.querySelector('[data-action="back"]');

    this.root.appendChild(this.element);
    this.bindEvents();
  }

  render() {
    const el = document.createElement('section');
    el.className = 'modal-overlay ui-hidden';
    el.setAttribute('aria-label', 'Screen01_RegistrationModal');
    el.innerHTML = `
      <div class="registration-card" role="dialog" aria-modal="true" aria-labelledby="reg-modal-title">
        <div class="modal-header">
          <span class="section-eyebrow">REGISTRASI PENGUNJUNG</span>
          <h2 id="reg-modal-title" class="modal-title">Mulai Perjalananmu</h2>
          <p class="modal-description">
            Masukkan identitas singkat untuk mencatat progres eksplorasi dan hasil profil minatmu.
          </p>
        </div>

        <form class="registration-form" novalidate>
          <div class="form-field">
            <label class="form-label" for="visitor-name-input">Nama / Inisial</label>
            <input
              id="visitor-name-input"
              class="form-input"
              type="text"
              maxlength="40"
              placeholder="Contoh: Budi Santoso"
              required
            />
          </div>

          <div class="form-field">
            <label class="form-label" for="visitor-origin-input">Asal Sekolah / Instansi</label>
            <input
              id="visitor-origin-input"
              class="form-input"
              type="text"
              maxlength="60"
              value="Umum"
              placeholder="Contoh: SMAN 1 Jakarta / Umum"
              required
            />
          </div>

          <div class="form-error" aria-live="polite"></div>

          <div class="action-btn-group">
            <button type="button" class="btn btn-secondary" data-action="back">Kembali</button>
            <button type="submit" class="btn btn-primary">Masuk Kampus</button>
          </div>
        </form>
      </div>
    `;
    return el;
  }

  bindEvents() {
    this.backBtn.addEventListener('click', () => {
      this.errorEl.textContent = '';
      this.onBack?.();
    });

    this.form.addEventListener('submit', (e) => {
      e.preventDefault();
      const visitorName = this.nameInput.value.trim();
      const visitorOrigin = this.originInput.value.trim() || 'Umum';

      if (!visitorName) {
        this.errorEl.textContent = 'Mohon isi Nama / Inisial terlebih dahulu.';
        this.nameInput.focus();
        return;
      }

      this.errorEl.textContent = '';
      this.onSubmit?.({ visitorName, visitorOrigin });
    });
  }

  show() {
    this.errorEl.textContent = '';
    this.element.classList.remove('ui-hidden');
    requestAnimationFrame(() => this.nameInput.focus());
  }

  hide() {
    this.element.classList.add('ui-hidden');
  }
}
