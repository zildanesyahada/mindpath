import { clearProgress, saveProgress } from '../systems/saveManager.js';
import { HUD } from './HUD.js';
import { PauseMenu } from './PauseMenu.js';
import { RegistrationModal } from './RegistrationModal.js';
import { TitleScreen } from './TitleScreen.js';

export const GAME_STATES = Object.freeze({
  TITLE: 'TITLE',
  REGISTER: 'REGISTER',
  PLAYING: 'PLAYING',
  PAUSED: 'PAUSED'
});

export class UIManager {
  /**
   * @param {HTMLElement} root
   * @param {{
   *   playerController: import('../engine/PlayerController.js').PlayerController,
   *   cameraController: import('../engine/CameraController.js').CameraController,
   *   onStateChange?: (state: string) => void,
   *   onEnterCampus?: (visitor: { visitorName: string, visitorOrigin: string }) => void,
   *   onResetSession?: () => void,
   *   onTogglePath?: () => boolean | void,
   *   onCallGuideAI?: () => void
   * }} options
   */
  constructor(root, options) {
    this.root = root;
    this.playerController = options.playerController;
    this.cameraController = options.cameraController;
    this.onStateChange = options.onStateChange;
    this.onEnterCampus = options.onEnterCampus;
    this.onResetSession = options.onResetSession;

    this.state = GAME_STATES.TITLE;
    this.activeModal = null; // Hook untuk DialogueQuiz / ResultScreen di tahap berikutnya
    this.hadPointerLock = false;

    this.session = {
      visitorName: '',
      visitorOrigin: 'Umum',
      completedRooms: new Set()
    };

    this.titleScreen = new TitleScreen(this.root, {
      onStart: () => this.setState(GAME_STATES.REGISTER)
    });

    this.registrationModal = new RegistrationModal(this.root, {
      onBack: () => this.setState(GAME_STATES.TITLE),
      onSubmit: (visitor) => this.handleRegisterSubmit(visitor)
    });

    this.hud = new HUD(this.root, {
      onTogglePath: options.onTogglePath,
      onCallGuideAI: options.onCallGuideAI
    });

    this.pauseMenu = new PauseMenu(this.root, {
      onResume: () => this.resumeGame(),
      onResetSession: () => this.resetSession(),
      onMainMenu: () => this.returnToMainMenu()
    });

    this.onPointerLockChange = this.handlePointerLockChange.bind(this);
    this.onGlobalKeyDown = this.handleGlobalKeyDown.bind(this);
    document.addEventListener('pointerlockchange', this.onPointerLockChange);
    window.addEventListener('keydown', this.onGlobalKeyDown);

    this.setState(GAME_STATES.TITLE);
  }

  handlePointerLockChange() {
    const isLocked = document.pointerLockElement === this.cameraController.domElement;
    if (isLocked) {
      this.hadPointerLock = true;
      return;
    }

    // Jika Pointer Lock dilepas saat eksplorasi normal (bukan saat modal lain aktif), buka PauseMenu
    if (this.hadPointerLock && this.state === GAME_STATES.PLAYING && !this.activeModal) {
      this.hadPointerLock = false;
      this.pauseGame();
    }
  }

  handleGlobalKeyDown(e) {
    if (e.code !== 'Escape') return;

    if (this.activeModal) {
      // Tutup modal aktif (mis. DialogueQuiz / ResultScreen) dulu sebelum Pause
      e.preventDefault();
      this.activeModal.hide?.();
      this.activeModal = null;
      return;
    }

    if (this.state === GAME_STATES.PLAYING) {
      e.preventDefault();
      this.pauseGame();
    } else if (this.state === GAME_STATES.REGISTER) {
      e.preventDefault();
      this.setState(GAME_STATES.TITLE);
    }
  }

  handleRegisterSubmit(visitor) {
    this.session.visitorName = visitor.visitorName;
    this.session.visitorOrigin = visitor.visitorOrigin;

    saveProgress({
      visitorName: visitor.visitorName,
      visitorOrigin: visitor.visitorOrigin,
      completedRooms: Array.from(this.session.completedRooms)
    });

    this.cameraController.beginTransitionFromCinematic();
    this.setState(GAME_STATES.PLAYING);
    this.onEnterCampus?.(visitor);
  }

  pauseGame() {
    if (this.state !== GAME_STATES.PLAYING) return;
    this.setState(GAME_STATES.PAUSED);
  }

  resumeGame() {
    if (this.state !== GAME_STATES.PAUSED) return;
    this.setState(GAME_STATES.PLAYING);
    this.cameraController.requestLock();
  }

  returnToMainMenu() {
    this.hadPointerLock = false;
    this.setState(GAME_STATES.TITLE);
  }

  resetSession() {
    this.hadPointerLock = false;
    clearProgress();
    this.session.visitorName = '';
    this.session.visitorOrigin = 'Umum';
    this.session.completedRooms.clear();

    this.playerController.reset();
    this.cameraController.reset();
    this.onResetSession?.();

    this.setState(GAME_STATES.TITLE);
  }

  /**
   * Mengatur perpindahan state utama UI & kontroler 3D.
   * @param {'TITLE' | 'REGISTER' | 'PLAYING' | 'PAUSED'} nextState
   */
  setState(nextState) {
    this.state = nextState;

    const isPlaying = nextState === GAME_STATES.PLAYING;
    this.playerController.setEnabled(isPlaying);
    this.cameraController.setEnabled(isPlaying);

    if (nextState === GAME_STATES.TITLE) {
      this.titleScreen.show();
      this.registrationModal.hide();
      this.hud.hide();
      this.pauseMenu.hide();
    } else if (nextState === GAME_STATES.REGISTER) {
      this.titleScreen.hide();
      this.registrationModal.show();
      this.hud.hide();
      this.pauseMenu.hide();
    } else if (nextState === GAME_STATES.PLAYING) {
      this.titleScreen.hide();
      this.registrationModal.hide();
      this.hud.show();
      this.pauseMenu.hide();
    } else if (nextState === GAME_STATES.PAUSED) {
      this.titleScreen.hide();
      this.registrationModal.hide();
      this.hud.show();
      this.pauseMenu.show();
    }

    this.onStateChange?.(nextState);
  }

  isPlaying() {
    return this.state === GAME_STATES.PLAYING;
  }

  isMenuState() {
    return this.state === GAME_STATES.TITLE || this.state === GAME_STATES.REGISTER;
  }

  updateHUD(playerPos, playerYaw, activeFloor) {
    if (!this.isPlaying()) return;
    this.hud.update({
      playerPos,
      playerYaw,
      activeFloor,
      completedRooms: this.session.completedRooms
    });
  }
}
