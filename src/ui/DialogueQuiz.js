import { playAnswer, playClick, playRoomComplete } from '../systems/soundEffects.js';

function shuffleArray(items) {
  const arr = [...items];
  for (let i = arr.length - 1; i > 0; i--) {
    const j = Math.floor(Math.random() * (i + 1));
    [arr[i], arr[j]] = [arr[j], arr[i]];
  }
  return arr;
}

export class DialogueQuiz {
  /**
   * @param {HTMLElement} root
   * @param {{
   *   onComplete?: (roomCode: string, answers: number[]) => boolean | void,
   *   onClose?: () => void,
   *   onOpenResult?: () => void
   * }} callbacks
   */
  constructor(root, { onComplete, onClose, onOpenResult } = {}) {
    this.root = root;
    this.onComplete = onComplete;
    this.onClose = onClose;
    this.onOpenResult = onOpenResult;

    this.roomData = null;
    this.phase = 'greet'; // 'greet' | 'quiz' | 'done'
    this.scenarioIndex = 0;
    this.answers = [];
    this.currentOptions = [];
    this.allRoomsDone = false;
    this.isTransitioning = false;
    this.advanceTimer = null;

    this.element = this.render();
    this.roomBadgeEl = this.element.querySelector('.quiz-room-badge');
    this.mentorNameEl = this.element.querySelector('.quiz-mentor-name');
    this.mentorRoleEl = this.element.querySelector('.quiz-mentor-role');
    this.bodyContainerEl = this.element.querySelector('.quiz-body-container');

    this.onKeyDown = this.handleKeyDown.bind(this);
    this.root.appendChild(this.element);
  }

  render() {
    const el = document.createElement('section');
    el.className = 'modal-overlay dialogue-overlay ui-hidden';
    el.setAttribute('aria-label', 'DialogueQuizModal');
    el.innerHTML = `
      <div class="dialogue-quiz-card" role="dialog" aria-modal="true" aria-labelledby="quiz-mentor-heading">
        <div class="quiz-top-bar">
          <div class="quiz-mentor-meta">
            <span class="quiz-room-badge">C1 • Realistic</span>
            <h2 id="quiz-mentor-heading" class="quiz-mentor-name">Mentor</h2>
            <p class="quiz-mentor-role">Peran</p>
          </div>
          <button type="button" class="btn-icon-close" data-action="close-quiz" aria-label="Tutup dialog">&times;</button>
        </div>

        <div class="quiz-body-container"></div>
      </div>
    `;

    el.querySelector('[data-action="close-quiz"]').addEventListener('click', () => {
      playClick();
      this.onClose?.();
    });

    return el;
  }

  /**
   * Membuka modal dialog & 4 skenario untuk ruangan tertentu.
   * @param {object} roomData
   * @param {{ isCompleted?: boolean, allRoomsDone?: boolean }} [options]
   */
  open(roomData, { isCompleted = false, allRoomsDone = false } = {}) {
    if (this.advanceTimer) {
      clearTimeout(this.advanceTimer);
      this.advanceTimer = null;
    }

    this.roomData = roomData;
    this.allRoomsDone = Boolean(allRoomsDone);
    this.scenarioIndex = 0;
    this.answers = [];
    this.currentOptions = [];
    this.isTransitioning = false;

    this.roomBadgeEl.textContent = `${roomData.id} • ${roomData.riasecName} (${roomData.riasecCode}) • ${roomData.roomName}`;
    this.mentorNameEl.textContent = roomData.mentorName;
    this.mentorRoleEl.textContent = roomData.mentorRole;

    this.phase = isCompleted ? 'done' : 'greet';
    this.renderPhase();

    this.element.classList.remove('ui-hidden');
    window.removeEventListener('keydown', this.onKeyDown);
    window.addEventListener('keydown', this.onKeyDown);
  }

  renderPhase() {
    if (!this.roomData) return;

    if (this.phase === 'greet') {
      this.bodyContainerEl.innerHTML = `
        <div class="quiz-speech-bubble">
          <p class="quiz-speech-text"></p>
        </div>
        <p class="quiz-room-desc"></p>
        <div class="action-btn-group">
          <button type="button" class="btn btn-secondary" data-action="cancel-greet">Nanti Saja</button>
          <button type="button" class="btn btn-primary" data-action="start-quiz">Mulai 4 Skenario<span class="kbd-only"> [ENTER]</span></button>
        </div>
      `;
      this.bodyContainerEl.querySelector('.quiz-speech-text').textContent = `"${this.roomData.dialogues.Greet}"`;
      this.bodyContainerEl.querySelector('.quiz-room-desc').textContent = this.roomData.description;

      this.bodyContainerEl.querySelector('[data-action="cancel-greet"]').addEventListener('click', () => {
        playClick();
        this.onClose?.();
      });
      this.bodyContainerEl.querySelector('[data-action="start-quiz"]').addEventListener('click', () => {
        playClick();
        this.phase = 'quiz';
        this.renderPhase();
      });
      return;
    }

    if (this.phase === 'quiz') {
      const scenarios = this.roomData.scenarios || [];
      const current = scenarios[this.scenarioIndex];
      if (!current) return;

      this.currentOptions = shuffleArray(current.options);
      const pct = Math.round(((this.scenarioIndex + 1) / scenarios.length) * 100);

      this.bodyContainerEl.innerHTML = `
        <div class="quiz-progress-row">
          <span class="quiz-progress-text">Skenario ${this.scenarioIndex + 1} dari ${scenarios.length}</span>
          <span class="quiz-talking-cue"></span>
        </div>
        <div class="quiz-progress-track">
          <div class="quiz-progress-fill" style="width:${pct}%"></div>
        </div>
        <div class="quiz-narrative-box">
          <p class="quiz-narrative-text"></p>
        </div>
        <div class="quiz-options-list"></div>
        <p class="quiz-key-hint">Klik pilihan atau tekan tombol angka [1]–[4]</p>
      `;

      this.bodyContainerEl.querySelector('.quiz-talking-cue').textContent = this.roomData.dialogues.Talking;
      this.bodyContainerEl.querySelector('.quiz-narrative-text').textContent = current.narrative;

      const listEl = this.bodyContainerEl.querySelector('.quiz-options-list');
      this.currentOptions.forEach((opt, idx) => {
        const btn = document.createElement('button');
        btn.type = 'button';
        btn.className = 'quiz-option-btn';
        btn.dataset.optIndex = String(idx);

        const badge = document.createElement('span');
        badge.className = 'quiz-option-num';
        badge.textContent = String(idx + 1);

        const label = document.createElement('span');
        label.className = 'quiz-option-text';
        label.textContent = opt.text;

        btn.appendChild(badge);
        btn.appendChild(label);
        btn.addEventListener('click', () => this.selectOption(idx));
        listEl.appendChild(btn);
      });
      return;
    }

    // phase === 'done'
    this.bodyContainerEl.innerHTML = `
      <div class="quiz-done-banner">
        <span class="quiz-done-pill">RUANGAN SELESAI ✓</span>
        <p class="quiz-speech-text"></p>
      </div>
      <div class="action-btn-group">
        <button type="button" class="btn btn-secondary" data-action="continue-explore">Lanjutkan Eksplorasi</button>
        ${
          this.allRoomsDone
            ? '<button type="button" class="btn btn-primary" data-action="view-result">Lihat Hasil Profil Karier</button>'
            : ''
        }
      </div>
    `;
    this.bodyContainerEl.querySelector('.quiz-speech-text').textContent = `"${this.roomData.dialogues.Done}"`;

    this.bodyContainerEl.querySelector('[data-action="continue-explore"]').addEventListener('click', () => {
      playClick();
      this.onClose?.();
    });
    const resBtn = this.bodyContainerEl.querySelector('[data-action="view-result"]');
    if (resBtn) {
      resBtn.addEventListener('click', () => {
        playClick();
        this.onOpenResult?.();
      });
    }
  }

  selectOption(idx) {
    if (this.phase !== 'quiz' || this.isTransitioning) return;
    const chosen = this.currentOptions[idx];
    if (!chosen) return;

    this.isTransitioning = true;
    playAnswer();

    const buttons = this.bodyContainerEl.querySelectorAll('.quiz-option-btn');
    buttons.forEach((b, i) => {
      b.disabled = true;
      if (i === idx) {
        b.classList.add('quiz-option-btn--selected');
      }
    });

    this.answers.push(chosen.score === 1 ? 1 : 0);

    this.advanceTimer = setTimeout(() => {
      this.advanceTimer = null;
      this.isTransitioning = false;
      const total = this.roomData?.scenarios?.length ?? 4;

      if (this.scenarioIndex + 1 < total) {
        this.scenarioIndex++;
        this.renderPhase();
      } else {
        const resultFlag = this.onComplete?.(this.roomData.id, [...this.answers]);
        if (typeof resultFlag === 'boolean') {
          this.allRoomsDone = resultFlag;
        }
        playRoomComplete();
        this.phase = 'done';
        this.renderPhase();
      }
    }, 220);
  }

  handleKeyDown(e) {
    if (this.element.classList.contains('ui-hidden')) return;

    if (this.phase === 'greet' && (e.code === 'Enter' || e.code === 'Space')) {
      e.preventDefault();
      playClick();
      this.phase = 'quiz';
      this.renderPhase();
      return;
    }

    if (this.phase === 'quiz') {
      const digitMap = {
        Digit1: 0,
        Numpad1: 0,
        Digit2: 1,
        Numpad2: 1,
        Digit3: 2,
        Numpad3: 2,
        Digit4: 3,
        Numpad4: 3
      };
      if (e.code in digitMap) {
        e.preventDefault();
        this.selectOption(digitMap[e.code]);
      }
      return;
    }

    if (this.phase === 'done' && e.code === 'Enter') {
      e.preventDefault();
      playClick();
      if (this.allRoomsDone && this.onOpenResult) {
        this.onOpenResult();
      } else {
        this.onClose?.();
      }
    }
  }

  hide() {
    if (this.advanceTimer) {
      clearTimeout(this.advanceTimer);
      this.advanceTimer = null;
    }
    this.isTransitioning = false;
    this.element.classList.add('ui-hidden');
    window.removeEventListener('keydown', this.onKeyDown);
  }
}
