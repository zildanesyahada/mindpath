import { CRITERIA_CODES } from '../systems/profileMatching.js';
import { playClick } from '../systems/soundEffects.js';

const RIASEC_AXIS_LABELS = [
  { code: 'C1', short: 'R', name: 'Realistic' },
  { code: 'C2', short: 'I', name: 'Investigative' },
  { code: 'C3', short: 'A', name: 'Artistic' },
  { code: 'C4', short: 'S', name: 'Social' },
  { code: 'C5', short: 'E', name: 'Enterprising' },
  { code: 'C6', short: 'C', name: 'Conventional' }
];

const CLOUD_BADGE_TEXT = {
  online: 'Cloud Firestore Tersinkron',
  'auth-disabled': 'Offline Lokal (Auth Anonim Belum Aktif)',
  offline: 'Mode Offline (LocalStorage)',
  idle: 'Mode Lokal'
};

export class ResultScreen {
  /**
   * @param {HTMLElement} root
   * @param {{
   *   onClose?: () => void,
   *   onResetSession?: () => void,
   *   onSubmitFeedback?: (payload: { rating: number, comment: string, spkResult: object }) => Promise<{ synced: boolean, status: string }> | void,
   *   onExportCSV?: () => void
   * }} callbacks
   */
  constructor(root, { onClose, onResetSession, onSubmitFeedback, onExportCSV } = {}) {
    this.root = root;
    this.onClose = onClose;
    this.onResetSession = onResetSession;
    this.onSubmitFeedback = onSubmitFeedback;
    this.onExportCSV = onExportCSV;

    this.selectedRating = 5;
    this.currentSpkResult = null;
    this.feedbackLocked = false;

    this.element = this.render();
    this.visitorMetaEl = this.element.querySelector('.result-visitor-meta');
    this.cloudPillEl = this.element.querySelector('.cloud-status-pill');
    this.radarCanvas = this.element.querySelector('.radar-chart-canvas');
    this.riasecBarsEl = this.element.querySelector('.riasec-bars-list');
    this.primaryCareerWrapEl = this.element.querySelector('.career-primary-wrap');
    this.altCareersListEl = this.element.querySelector('.career-alt-list');
    this.starButtons = Array.from(this.element.querySelectorAll('.feedback-star-btn'));
    this.commentInput = this.element.querySelector('#feedback-comment-input');
    this.submitFeedbackBtn = this.element.querySelector('[data-action="submit-feedback"]');
    this.feedbackStatusEl = this.element.querySelector('.feedback-status-msg');

    this.root.appendChild(this.element);
    this.bindEvents();
  }

  render() {
    const el = document.createElement('section');
    el.className = 'modal-overlay result-overlay ui-hidden';
    el.setAttribute('aria-label', 'ResultScreenModal');
    el.innerHTML = `
      <div class="result-screen-card" role="dialog" aria-modal="true" aria-labelledby="result-screen-title">
        <div class="result-header">
          <div>
            <span class="section-eyebrow">HASIL ASESMEN RIASEC • PROFILE MATCHING</span>
            <h2 id="result-screen-title" class="modal-title">Rekomendasi Bidang Karier</h2>
            <p class="result-visitor-meta"></p>
          </div>
          <div class="result-header-right">
            <span class="cloud-status-pill">Mode Lokal</span>
            <button type="button" class="btn-icon-close" data-action="close-result" aria-label="Tutup hasil">&times;</button>
          </div>
        </div>

        <div class="result-grid">
          <div class="result-panel result-panel--chart">
            <h3 class="result-panel-title">Grafik Profil RIASEC (Skala 1–5)</h3>
            <canvas class="radar-chart-canvas" width="280" height="250"></canvas>
            <div class="riasec-bars-list"></div>
          </div>

          <div class="result-panel result-panel--careers">
            <h3 class="result-panel-title">Bidang Karier Utama</h3>
            <div class="career-primary-wrap"></div>

            <h3 class="result-panel-title" style="margin-top:16px;">Peringkat Bidang Alternatif</h3>
            <div class="career-alt-list"></div>
          </div>
        </div>

        <div class="result-feedback-box">
          <div class="feedback-header-row">
            <div>
              <h3 class="result-panel-title">Umpan Balik Pengunjung Pameran</h3>
              <p class="feedback-sub">Bantu kami meningkatkan pengalaman MindPath Academy 3D.</p>
            </div>
            <div class="feedback-stars" role="group" aria-label="Rating bintang">
              <button type="button" class="feedback-star-btn" data-rating="1">★</button>
              <button type="button" class="feedback-star-btn" data-rating="2">★</button>
              <button type="button" class="feedback-star-btn" data-rating="3">★</button>
              <button type="button" class="feedback-star-btn" data-rating="4">★</button>
              <button type="button" class="feedback-star-btn" data-rating="5">★</button>
            </div>
          </div>

          <div class="feedback-form-row">
            <textarea
              id="feedback-comment-input"
              class="form-input feedback-textarea"
              rows="2"
              maxlength="500"
              placeholder="Tulis kesan atau saran singkat Anda (opsional)..."
            ></textarea>
            <button type="button" class="btn btn-primary" data-action="submit-feedback">Kirim Feedback</button>
          </div>
          <p class="feedback-status-msg" aria-live="polite"></p>
        </div>

        <div class="result-footer-actions">
          <button type="button" class="btn btn-secondary" data-action="export-csv">Ekspor CSV</button>
          <div class="result-footer-right">
            <button type="button" class="btn btn-secondary" data-action="back-explore">Kembali Eksplorasi</button>
            <button type="button" class="btn btn-primary" data-action="new-session">Sesi Baru</button>
          </div>
        </div>
      </div>
    `;
    return el;
  }

  bindEvents() {
    this.element.querySelector('[data-action="close-result"]').addEventListener('click', () => {
      playClick();
      this.onClose?.();
    });
    this.element.querySelector('[data-action="back-explore"]').addEventListener('click', () => {
      playClick();
      this.onClose?.();
    });
    this.element.querySelector('[data-action="new-session"]').addEventListener('click', () => {
      playClick();
      this.onResetSession?.();
    });
    this.element.querySelector('[data-action="export-csv"]').addEventListener('click', () => {
      playClick();
      this.onExportCSV?.();
    });

    this.starButtons.forEach((btn) => {
      btn.addEventListener('click', () => {
        if (this.feedbackLocked) return;
        playClick();
        this.setRating(Number(btn.dataset.rating));
      });
    });

    this.submitFeedbackBtn.addEventListener('click', async () => {
      if (this.feedbackLocked || !this.currentSpkResult) return;
      playClick();
      this.submitFeedbackBtn.disabled = true;
      this.feedbackStatusEl.textContent = 'Menyimpan umpan balik...';

      const comment = this.commentInput.value.trim();
      const res = await this.onSubmitFeedback?.({
        rating: this.selectedRating,
        comment,
        spkResult: this.currentSpkResult
      });

      this.feedbackLocked = true;
      this.commentInput.disabled = true;
      if (res?.synced) {
        this.cloudPillEl.textContent = CLOUD_BADGE_TEXT.online;
        this.cloudPillEl.classList.add('cloud-status-pill--online');
        this.feedbackStatusEl.textContent = 'Terima kasih! Umpan balik tersimpan di Cloud Firestore & lokal.';
      } else {
        this.feedbackStatusEl.textContent =
          'Terima kasih! Umpan balik tersimpan secara lokal (siap diekspor ke CSV).';
      }
    });
  }

  setRating(val) {
    this.selectedRating = Math.max(1, Math.min(5, Math.round(val || 5)));
    this.starButtons.forEach((btn) => {
      const r = Number(btn.dataset.rating);
      btn.classList.toggle('feedback-star-btn--active', r <= this.selectedRating);
    });
  }

  /**
   * Membuka layar hasil SPK lengkap dengan Radar Chart RIASEC dan form feedback.
   */
  open({ session, spkResult, cloudStatus = 'idle' }) {
    this.currentSpkResult = spkResult;
    this.visitorMetaEl.textContent = `Pengunjung: ${session.visitorName} (${session.visitorOrigin})`;

    this.cloudPillEl.textContent = CLOUD_BADGE_TEXT[cloudStatus] || CLOUD_BADGE_TEXT.idle;
    this.cloudPillEl.classList.toggle('cloud-status-pill--online', cloudStatus === 'online');

    this.drawRadarChart(spkResult.playerScores);
    this.renderRiasecBars(spkResult.playerScores);
    this.renderCareers(spkResult);

    this.feedbackLocked = Boolean(session.feedbackSubmitted);
    this.commentInput.disabled = this.feedbackLocked;
    this.submitFeedbackBtn.disabled = this.feedbackLocked;
    if (this.feedbackLocked) {
      this.feedbackStatusEl.textContent = 'Umpan balik untuk sesi ini sudah tersimpan.';
    } else {
      this.commentInput.value = '';
      this.setRating(5);
      this.feedbackStatusEl.textContent = '';
    }

    this.element.classList.remove('ui-hidden');
  }

  drawRadarChart(scores) {
    const canvas = this.radarCanvas;
    const ctx = canvas.getContext('2d');
    const w = canvas.width;
    const h = canvas.height;
    const cx = w / 2;
    const cy = h / 2 + 4;
    const maxRadius = Math.min(w, h) * 0.34;
    const levels = 5;

    ctx.clearRect(0, 0, w, h);

    // Grid poligon 5 tingkat
    for (let lvl = 1; lvl <= levels; lvl++) {
      const r = (maxRadius * lvl) / levels;
      ctx.beginPath();
      for (let i = 0; i < 6; i++) {
        const angle = -Math.PI / 2 + (i * Math.PI * 2) / 6;
        const x = cx + Math.cos(angle) * r;
        const y = cy + Math.sin(angle) * r;
        if (i === 0) ctx.moveTo(x, y);
        else ctx.lineTo(x, y);
      }
      ctx.closePath();
      ctx.strokeStyle = lvl === levels ? '#CBD5E1' : '#E2E8F0';
      ctx.lineWidth = lvl === levels ? 1.5 : 1;
      ctx.stroke();
    }

    // Garis sumbu + label dimensi
    ctx.font = 'bold 11px "Segoe UI", system-ui, sans-serif';
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';

    RIASEC_AXIS_LABELS.forEach((axis, i) => {
      const angle = -Math.PI / 2 + (i * Math.PI * 2) / 6;
      const ax = cx + Math.cos(angle) * maxRadius;
      const ay = cy + Math.sin(angle) * maxRadius;

      ctx.beginPath();
      ctx.moveTo(cx, cy);
      ctx.lineTo(ax, ay);
      ctx.strokeStyle = '#E2E8F0';
      ctx.lineWidth = 1;
      ctx.stroke();

      const lx = cx + Math.cos(angle) * (maxRadius + 22);
      const ly = cy + Math.sin(angle) * (maxRadius + 18);
      ctx.fillStyle = '#1E293B';
      ctx.fillText(`${axis.short} (${scores[axis.code]})`, lx, ly);
    });

    // Poligon skor pemain
    ctx.beginPath();
    RIASEC_AXIS_LABELS.forEach((axis, i) => {
      const val = scores[axis.code] ?? 1;
      const r = (maxRadius * val) / levels;
      const angle = -Math.PI / 2 + (i * Math.PI * 2) / 6;
      const px = cx + Math.cos(angle) * r;
      const py = cy + Math.sin(angle) * r;
      if (i === 0) ctx.moveTo(px, py);
      else ctx.lineTo(px, py);
    });
    ctx.closePath();
    ctx.fillStyle = 'rgba(37, 99, 235, 0.22)';
    ctx.fill();
    ctx.strokeStyle = '#2563EB';
    ctx.lineWidth = 2.2;
    ctx.stroke();

    // Titik simpul
    RIASEC_AXIS_LABELS.forEach((axis, i) => {
      const val = scores[axis.code] ?? 1;
      const r = (maxRadius * val) / levels;
      const angle = -Math.PI / 2 + (i * Math.PI * 2) / 6;
      const px = cx + Math.cos(angle) * r;
      const py = cy + Math.sin(angle) * r;

      ctx.beginPath();
      ctx.arc(px, py, 4, 0, Math.PI * 2);
      ctx.fillStyle = '#2563EB';
      ctx.fill();
      ctx.lineWidth = 1.5;
      ctx.strokeStyle = '#FFFFFF';
      ctx.stroke();
    });
  }

  renderRiasecBars(scores) {
    this.riasecBarsEl.innerHTML = '';
    for (const axis of RIASEC_AXIS_LABELS) {
      const val = scores[axis.code] ?? 1;
      const pct = Math.round((val / 5) * 100);
      const row = document.createElement('div');
      row.className = 'riasec-bar-row';
      row.innerHTML = `
        <span class="riasec-bar-label">${axis.code} • ${axis.name}</span>
        <div class="riasec-bar-track"><div class="riasec-bar-fill" style="width:${pct}%"></div></div>
        <span class="riasec-bar-val">${val}/5</span>
      `;
      this.riasecBarsEl.appendChild(row);
    }
  }

  renderCareers(spkResult) {
    this.primaryCareerWrapEl.innerHTML = '';
    const primaries = spkResult.primaryCareers || [];
    for (const career of primaries) {
      const card = document.createElement('div');
      card.className = 'career-primary-card';

      const topRow = document.createElement('div');
      topRow.className = 'career-card-top';

      const codeBadge = document.createElement('span');
      codeBadge.className = 'career-code-badge';
      codeBadge.textContent = `${career.careerCode} • Peringkat #${career.rank}`;

      const scoreBadge = document.createElement('span');
      scoreBadge.className = 'career-score-badge';
      scoreBadge.textContent = `Nilai N: ${career.totalScore.toFixed(2)}`;

      topRow.appendChild(codeBadge);
      topRow.appendChild(scoreBadge);

      const title = document.createElement('h4');
      title.className = 'career-card-title';
      title.textContent = career.careerName;

      const desc = document.createElement('p');
      desc.className = 'career-card-desc';
      desc.textContent = career.description;

      const factors = document.createElement('p');
      factors.className = 'career-card-factors';
      factors.textContent = `NCF (60%): ${career.ncf.toFixed(2)}  •  NSF (40%): ${career.nsf.toFixed(2)}`;

      card.appendChild(topRow);
      card.appendChild(title);
      card.appendChild(desc);
      card.appendChild(factors);
      this.primaryCareerWrapEl.appendChild(card);
    }

    this.altCareersListEl.innerHTML = '';
    for (const alt of spkResult.alternativeCareers || []) {
      const item = document.createElement('div');
      item.className = 'career-alt-item';

      const rankSpan = document.createElement('span');
      rankSpan.className = 'career-alt-rank';
      rankSpan.textContent = `#${alt.rank}`;

      const nameSpan = document.createElement('span');
      nameSpan.className = 'career-alt-name';
      nameSpan.textContent = `${alt.careerCode} — ${alt.careerName}`;

      const scoreSpan = document.createElement('span');
      scoreSpan.className = 'career-alt-score';
      scoreSpan.textContent = alt.totalScore.toFixed(2);

      item.appendChild(rankSpan);
      item.appendChild(nameSpan);
      item.appendChild(scoreSpan);
      this.altCareersListEl.appendChild(item);
    }
  }

  hide() {
    this.element.classList.add('ui-hidden');
  }
}
