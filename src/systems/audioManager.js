/**
 * AudioManager — Backsound (/backsound.mp3) & Ambient Kelas (/class.mp3)
 * - Backsound: 90% di Main Menu, otomatis mengecil ke 10% saat gameplay
 * - Ambient Kelas (/class.mp3): lembut & proporsional sebagai suara latar (maks 24% gain)
 */

import { unlockAudioContext } from './soundEffects.js';

const MAX_AMBIENT_VOLUME = 0.24;
const UNLOCK_EVENTS = ['click', 'touchend', 'touchstart', 'pointerdown', 'keydown'];

export class AudioManager {
  /**
   * @param {{ musicEnabled?: boolean, ambientVolume?: number }} [initialSettings]
   */
  constructor(initialSettings = {}) {
    this.musicEnabled = initialSettings.musicEnabled !== false;
    this.ambientVolume = typeof initialSettings.ambientVolume === 'number' ? initialSettings.ambientVolume : 0.45;
    this.gameState = 'TITLE';
    this.inClassroom = false;
    this.unlocked = false;
    this.ambientPrimed = false;

    this.currentMusicGain = 0;
    this.currentAmbientGain = 0;

    // 1. Backsound MP3 lokal (public/backsound.mp3)
    this.bgm = null;
    // 2. Ambient suara kelas MP3 lokal (public/class.mp3)
    this.ambientAudio = null;

    if (typeof Audio !== 'undefined') {
      this.bgm = new Audio('/backsound.mp3');
      this.bgm.loop = true;
      this.bgm.preload = 'auto';
      this.bgm.playsInline = true;
      this.bgm.setAttribute?.('playsinline', '');
      this.bgm.volume = 0;

      this.ambientAudio = new Audio('/class.mp3');
      this.ambientAudio.loop = true;
      this.ambientAudio.preload = 'auto';
      this.ambientAudio.playsInline = true;
      this.ambientAudio.setAttribute?.('playsinline', '');
      this.ambientAudio.volume = 0;
    }

    this.onUserGesture = this.handleUserGesture.bind(this);
    this.onVisibilityChange = this.handleVisibilityChange.bind(this);
    if (typeof window !== 'undefined') {
      UNLOCK_EVENTS.forEach((ev) => {
        window.addEventListener(ev, this.onUserGesture, { capture: true, passive: true });
      });
      document.addEventListener('visibilitychange', this.onVisibilityChange);
    }
  }

  handleUserGesture() {
    unlockAudioContext();

    // 1. Unlock & putar Backsound (langsung set volume target agar mobile browser tidak menolak volume=0)
    if (this.bgm) {
      if (this.musicEnabled && this.bgm.paused) {
        const targetLevel =
          this.gameState === 'PLAYING' || this.gameState === 'PAUSED' ? 0.10 : 0.90;
        if (this.currentMusicGain < 0.05) {
          this.currentMusicGain = targetLevel;
          this.bgm.volume = targetLevel;
        }
        const p = this.bgm.play();
        if (p && typeof p.then === 'function') {
          p.then(() => {
            this.unlocked = true;
            this.maybeCleanupListeners();
          }).catch(() => {});
        } else {
          this.unlocked = true;
        }
      } else if (!this.musicEnabled) {
        this.unlocked = true;
      }
    } else {
      this.unlocked = true;
    }

    // 2. Prime Ambient Kelas di dalam gesture agar tidak diblokir saat masuk gameplay
    if (this.ambientAudio && !this.ambientPrimed) {
      if (this.gameState === 'PLAYING' && this.ambientVolume > 0.001) {
        const p = this.ambientAudio.play();
        if (p && typeof p.then === 'function') {
          p.then(() => {
            this.ambientPrimed = true;
            this.maybeCleanupListeners();
          }).catch(() => {});
        } else {
          this.ambientPrimed = true;
        }
      } else {
        this.ambientAudio.volume = 0;
        const p = this.ambientAudio.play();
        if (p && typeof p.then === 'function') {
          p.then(() => {
            this.ambientPrimed = true;
            if (this.gameState !== 'PLAYING') {
              this.ambientAudio.pause();
            }
            this.maybeCleanupListeners();
          }).catch(() => {});
        } else {
          this.ambientPrimed = true;
          this.ambientAudio.pause();
        }
      }
    }

    this.maybeCleanupListeners();
  }

  maybeCleanupListeners() {
    if (this.unlocked && this.ambientPrimed && typeof window !== 'undefined') {
      UNLOCK_EVENTS.forEach((ev) => {
        window.removeEventListener(ev, this.onUserGesture, true);
      });
    }
  }

  handleVisibilityChange() {
    if (typeof document === 'undefined') return;
    if (document.hidden) {
      if (this.bgm && !this.bgm.paused) this.bgm.pause();
      if (this.ambientAudio && !this.ambientAudio.paused) this.ambientAudio.pause();
    } else if (this.unlocked) {
      if (this.musicEnabled && this.bgm && this.bgm.paused) {
        this.bgm.play().catch(() => {});
      }
      if (this.gameState === 'PLAYING' && this.ambientVolume > 0.001 && this.ambientAudio && this.ambientAudio.paused) {
        this.ambientAudio.play().catch(() => {});
      }
    }
  }

  startBgm() {
    if (!this.bgm || !this.musicEnabled) return;
    if (this.bgm.paused) {
      this.bgm.play().catch(() => {});
    }
  }

  startAmbient() {
    if (!this.ambientAudio || this.ambientVolume <= 0.001) return;
    if (this.ambientAudio.paused) {
      this.ambientAudio.play().catch(() => {});
    }
  }

  setMusicEnabled(enabled) {
    this.musicEnabled = Boolean(enabled);
    if (this.bgm) {
      if (this.musicEnabled && this.unlocked && this.bgm.paused) {
        this.bgm.play().catch(() => {});
      } else if (!this.musicEnabled && !this.bgm.paused) {
        this.bgm.pause();
      }
    }
  }

  setAmbientVolume(vol) {
    this.ambientVolume = Math.max(0, Math.min(1, Number(vol) || 0));
  }

  setGameState(state) {
    this.gameState = state;
  }

  setInClassroom(isInRoom) {
    this.inClassroom = Boolean(isInRoom);
  }

  /**
   * Memperbarui volume Backsound (90% di Main Menu, 10% saat gameplay)
   * dan Ambient Kelas (/class.mp3) secara halus.
   * @param {number} dt
   */
  update(dt) {
    // 1. Backsound: 90% di Main Menu/Login, 10% saat gameplay/jeda
    const targetLevel =
      this.gameState === 'PLAYING' || this.gameState === 'PAUSED' ? 0.10 : 0.90;
    const targetMusic = this.unlocked && this.musicEnabled ? targetLevel : 0;
    this.currentMusicGain += (targetMusic - this.currentMusicGain) * Math.min(1, dt * 3.5);

    if (this.bgm) {
      this.bgm.volume = Math.max(0, Math.min(1, this.currentMusicGain));
      if (this.unlocked && this.musicEnabled && this.bgm.paused) {
        this.bgm.play().catch(() => {});
      }
    }

    // 2. Ambient Kelas (/class.mp3): lembut (~11% di dalam kelas, ~5% di koridor pada slider default 45%)
    const roomFactor = this.inClassroom ? 1.0 : 0.45;
    const targetAmb =
      this.unlocked && this.gameState === 'PLAYING'
        ? this.ambientVolume * MAX_AMBIENT_VOLUME * roomFactor
        : 0;
    this.currentAmbientGain += (targetAmb - this.currentAmbientGain) * Math.min(1, dt * 2.5);

    if (this.ambientAudio) {
      this.ambientAudio.volume = Math.max(0, Math.min(1, this.currentAmbientGain));
      if (this.unlocked && this.gameState === 'PLAYING' && this.ambientVolume > 0.001 && this.ambientAudio.paused) {
        this.ambientAudio.play().catch(() => {});
      }
    }
  }
}
