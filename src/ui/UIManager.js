import { logoutAccount, syncSessionToCloud } from '../systems/firestoreClient.js';
import { calculateProfileMatching, calculateRiasecScores } from '../systems/profileMatching.js';
import { appendSessionRecord, clearProgress, loadProgress, saveProgress } from '../systems/saveManager.js';
import { playCursorToggle, playMenuClose, playMenuOpen } from '../systems/soundEffects.js';
import { AuthModal } from './AuthModal.js';
import { HUD } from './HUD.js';
import { enterFullscreenLandscape, isTouchDevice } from './MobileControls.js';
import { PauseMenu } from './PauseMenu.js';
import { TitleScreen } from './TitleScreen.js';

export const GAME_STATES = Object.freeze({
  TITLE: 'TITLE',
  REGISTER: 'REGISTER',
  PLAYING: 'PLAYING',
  PAUSED: 'PAUSED'
});

function createSessionId() {
  return `mindpath_${Date.now()}_${Math.random().toString(36).slice(2, 8)}`;
}

export class UIManager {
  /**
   * @param {HTMLElement} root
   * @param {{
   *   playerController: import('../engine/PlayerController.js').PlayerController,
   *   cameraController: import('../engine/CameraController.js').CameraController,
   *   onStateChange?: (state: string) => void,
   *   onEnterCampus?: (visitor: { visitorName: string, visitorOrigin: string }) => void,
   *   onRestoreSession?: (session: object) => void,
   *   onResetSession?: () => void,
   *   onTogglePath?: () => boolean | void,
   *   onCallGuideAI?: () => void,
   *   onOpenResult?: () => void,
   *   onOpenMap?: () => void,
   *   onOpenSettings?: () => void,
   *   onAccountReady?: (session: object) => void,
   *   onAccountLogout?: () => void
   * }} options
   */
  constructor(root, options) {
    this.root = root;
    this.playerController = options.playerController;
    this.cameraController = options.cameraController;
    this.onStateChange = options.onStateChange;
    this.onEnterCampus = options.onEnterCampus;
    this.onRestoreSession = options.onRestoreSession;
    this.onResetSession = options.onResetSession;
    this.onAccountReady = options.onAccountReady;
    this.onAccountLogout = options.onAccountLogout;

    this.state = GAME_STATES.TITLE;
    this.activeModal = null;
    this.hadPointerLock = false;
    this.cursorFree = false;
    this.authUser = null;

    this.session = {
      sessionId: createSessionId(),
      uid: '',
      email: '',
      visitorName: '',
      visitorOrigin: 'Umum',
      completedRooms: new Set(),
      answersByRoom: {},
      lastResult: null,
      feedbackSubmitted: false
    };

    this.titleScreen = new TitleScreen(this.root, {
      onStart: () => {
        if (this.authUser && this.session.visitorName) {
          this.enterCampusAsLoggedInUser();
        } else {
          this.setState(GAME_STATES.REGISTER);
        }
      },
      onResume: () => this.resumeSavedSession(),
      onOpenSettings: options.onOpenSettings,
      onLogout: () => this.handleLogout(),
      isBlocked: () => this.hasActiveModal()
    });

    this.registrationModal = new AuthModal(this.root, {
      onBack: () => this.setState(GAME_STATES.TITLE),
      onAuthenticated: ({ user, profile }) => this.handleAuthenticated(user, profile, true)
    });

    this.hud = new HUD(this.root, {
      onTogglePath: options.onTogglePath,
      onCallGuideAI: options.onCallGuideAI,
      onOpenResult: options.onOpenResult,
      onOpenMap: options.onOpenMap
    });

    this.pauseMenu = new PauseMenu(this.root, {
      onResume: () => this.resumeGame(),
      onOpenSettings: options.onOpenSettings,
      onResetSession: () => this.resetSession(),
      onMainMenu: () => this.returnToMainMenu(),
      isBlocked: () => this.hasActiveModal()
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

    // Jika mode Alt kursor bebas sedang aktif atau modal terbuka, jangan buka PauseMenu
    if (this.cursorFree) {
      this.hadPointerLock = false;
      return;
    }

    if (this.hadPointerLock && this.state === GAME_STATES.PLAYING && !this.activeModal) {
      this.hadPointerLock = false;
      this.pauseGame();
    }
  }

  handleGlobalKeyDown(e) {
    if (e.code === 'AltLeft' || e.code === 'AltRight') {
      if (this.state === GAME_STATES.PLAYING && !this.activeModal) {
        e.preventDefault();
        if (!e.repeat) {
          this.toggleCursorFree();
        }
      }
      return;
    }

    if (e.code !== 'Escape') return;

    if (this.activeModal) {
      e.preventDefault();
      this.closeActiveModal(false);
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

  isCursorFree() {
    return this.cursorFree;
  }

  setCursorFree(free) {
    const next = Boolean(free);
    if (this.cursorFree === next) return;
    this.cursorFree = next;
    if (next) {
      this.hadPointerLock = false;
      this.cameraController.setLookEnabled(false);
      if (document.pointerLockElement === this.cameraController.domElement && document.exitPointerLock) {
        document.exitPointerLock();
      }
      playCursorToggle(true);
    } else {
      this.cameraController.setLookEnabled(true);
      if (this.state === GAME_STATES.PLAYING && !this.activeModal) {
        this.cameraController.requestLock();
      }
      playCursorToggle(false);
    }
  }

  toggleCursorFree() {
    this.setCursorFree(!this.cursorFree);
  }

  hasActiveModal() {
    return Boolean(this.activeModal);
  }

  /**
   * Membuka modal overlay (DialogueQuiz / ResultScreen / CampusMapModal)
   * sambil menonaktifkan kontrol 3D tanpa memicu PauseMenu.
   * @param {object} modalInstance
   */
  openModal(modalInstance) {
    if (this.activeModal && this.activeModal !== modalInstance) {
      this.activeModal.hide?.(true);
    }
    this.activeModal = modalInstance;
    this.hadPointerLock = false;
    this.cursorFree = false;
    this.cameraController.setLookEnabled(true);
    this.playerController.setEnabled(false);
    this.cameraController.setEnabled(false);
    playMenuOpen();
  }

  /**
   * Menutup modal aktif dan mengembalikan kontrol eksplorasi jika berada di state PLAYING.
   * @param {boolean} [requestPointerLock=false]
   */
  closeActiveModal(requestPointerLock = false) {
    if (this.activeModal) {
      this.activeModal.hide?.();
      this.activeModal = null;
      playMenuClose();
    }
    this.hadPointerLock = false;
    if (this.state === GAME_STATES.PLAYING) {
      this.playerController.setEnabled(true);
      this.cameraController.setEnabled(true);
      this.cameraController.setLookEnabled(!this.cursorFree);
      if (requestPointerLock && !this.cursorFree) {
        this.cameraController.requestLock();
      }
    }
  }

  persistSession(isResume = false) {
    const completedList = Array.from(this.session.completedRooms);
    const spk = this.session.lastResult;

    saveProgress({
      sessionId: this.session.sessionId,
      visitorName: this.session.visitorName,
      visitorOrigin: this.session.visitorOrigin,
      completedRooms: completedList,
      answersByRoom: this.session.answersByRoom,
      lastResult: spk,
      feedbackSubmitted: this.session.feedbackSubmitted
    });

    if (spk?.primaryCareer) {
      appendSessionRecord({
        sessionId: this.session.sessionId,
        visitorName: this.session.visitorName,
        visitorOrigin: this.session.visitorOrigin,
        riasecScores: spk.playerScores,
        primaryCareerCode: spk.primaryCareer.careerCode,
        primaryCareerName: spk.primaryCareer.careerName,
        topScore: spk.primaryCareer.totalScore
      });
    }

    if (this.session.visitorName) {
      syncSessionToCloud({
        sessionId: this.session.sessionId,
        visitorName: this.session.visitorName,
        visitorOrigin: this.session.visitorOrigin,
        status: completedList.length >= 6 ? 'completed' : 'in_progress',
        completedRooms: completedList,
        answersByRoom: this.session.answersByRoom,
        riasecScores: spk?.playerScores ?? null,
        primaryCareerCode: spk?.primaryCareer?.careerCode ?? '',
        primaryCareerName: spk?.primaryCareer?.careerName ?? '',
        topScore: spk?.primaryCareer?.totalScore ?? 0,
        feedbackSubmitted: this.session.feedbackSubmitted,
        isResume
      }).catch(() => {});
    }
  }

  /**
   * Menerapkan profil akun Firebase Auth + Firestore (`users/{uid}`) ke sesi aktif.
   */
  handleAuthenticated(user, profile, enterImmediately = false) {
    this.authUser = user;
    const completedList = Array.isArray(profile?.completedRooms) ? profile.completedRooms : [];
    const answers =
      profile?.answersByRoom && typeof profile.answersByRoom === 'object'
        ? { ...profile.answersByRoom }
        : {};

    let lastResult = null;
    if (completedList.length >= 6) {
      try {
        const scores = calculateRiasecScores(answers);
        lastResult = calculateProfileMatching(scores);
      } catch {
        lastResult = null;
      }
    }

    this.session = {
      sessionId: user.uid,
      uid: user.uid,
      email: profile?.email || user.email || '',
      visitorName: profile?.displayName || user.displayName || 'Siswa',
      visitorOrigin: profile?.schoolOrigin || 'Umum',
      completedRooms: new Set(completedList),
      answersByRoom: answers,
      lastResult,
      feedbackSubmitted: Boolean(profile?.feedbackSubmitted)
    };

    this.titleScreen.setAccountProfile({
      displayName: this.session.visitorName,
      schoolOrigin: this.session.visitorOrigin
    });

    saveProgress({
      sessionId: this.session.sessionId,
      visitorName: this.session.visitorName,
      visitorOrigin: this.session.visitorOrigin,
      completedRooms: completedList,
      answersByRoom: answers,
      lastResult,
      feedbackSubmitted: this.session.feedbackSubmitted
    });

    this.onRestoreSession?.(this.session);
    this.onAccountReady?.(this.session);

    if (enterImmediately) {
      this.enterCampusAsLoggedInUser();
    }
  }

  enterCampusAsLoggedInUser() {
    if (isTouchDevice()) {
      enterFullscreenLandscape();
    }
    this.cameraController.beginTransitionFromCinematic();
    this.setState(GAME_STATES.PLAYING);
    this.onEnterCampus?.({
      visitorName: this.session.visitorName,
      visitorOrigin: this.session.visitorOrigin
    });
  }

  async handleLogout() {
    this.closeActiveModal(false);
    this.hadPointerLock = false;
    this.cursorFree = false;
    await logoutAccount();
    this.authUser = null;
    clearProgress();
    this.session = {
      sessionId: createSessionId(),
      uid: '',
      email: '',
      visitorName: '',
      visitorOrigin: 'Umum',
      completedRooms: new Set(),
      answersByRoom: {},
      lastResult: null,
      feedbackSubmitted: false
    };
    this.titleScreen.setAccountProfile(null);
    this.playerController.reset();
    this.cameraController.reset();
    this.onResetSession?.();
    this.onAccountLogout?.();
    this.setState(GAME_STATES.TITLE);
  }

  handleRegisterSubmit(visitor) {
    if (isTouchDevice()) {
      enterFullscreenLandscape();
    }
    this.session = {
      sessionId: createSessionId(),
      visitorName: visitor.visitorName,
      visitorOrigin: visitor.visitorOrigin,
      completedRooms: new Set(),
      answersByRoom: {},
      lastResult: null,
      feedbackSubmitted: false
    };

    this.playerController.reset();
    this.cameraController.reset();
    this.onResetSession?.();

    this.persistSession(false);

    this.cameraController.beginTransitionFromCinematic();
    this.setState(GAME_STATES.PLAYING);
    this.onEnterCampus?.(visitor);
  }

  resumeSavedSession() {
    if (isTouchDevice()) {
      enterFullscreenLandscape();
    }
    const saved = loadProgress();
    if (!saved?.visitorName) {
      this.setState(GAME_STATES.REGISTER);
      return;
    }

    this.session = {
      sessionId: saved.sessionId || createSessionId(),
      visitorName: saved.visitorName,
      visitorOrigin: saved.visitorOrigin || 'Umum',
      completedRooms: new Set(Array.isArray(saved.completedRooms) ? saved.completedRooms : []),
      answersByRoom:
        saved.answersByRoom && typeof saved.answersByRoom === 'object' ? { ...saved.answersByRoom } : {},
      lastResult: saved.lastResult ?? null,
      feedbackSubmitted: Boolean(saved.feedbackSubmitted)
    };

    if (this.session.completedRooms.size >= 6 && !this.session.lastResult) {
      const scores = calculateRiasecScores(this.session.answersByRoom);
      this.session.lastResult = calculateProfileMatching(scores);
    }

    this.playerController.reset();
    this.cameraController.reset();
    this.onRestoreSession?.(this.session);
    this.persistSession(true);

    this.cameraController.beginTransitionFromCinematic();
    this.setState(GAME_STATES.PLAYING);
  }

  /**
   * Mencatat penyelesaian 1 ruangan (4 skenario), menghitung SPK jika genap 6/6,
   * lalu menyinkronkan ke localStorage dan Cloud Firestore.
   * @param {string} roomCode
   * @param {number[]} answersArray
   * @returns {boolean} true jika seluruh 6 ruangan kini selesai
   */
  completeRoom(roomCode, answersArray) {
    this.session.answersByRoom[roomCode] = Array.isArray(answersArray) ? [...answersArray] : [0, 0, 0, 0];
    this.session.completedRooms.add(roomCode);

    const allDone = this.session.completedRooms.size >= 6;
    if (allDone) {
      const riasecScores = calculateRiasecScores(this.session.answersByRoom);
      this.session.lastResult = calculateProfileMatching(riasecScores);
    }

    this.persistSession(false);
    return allDone;
  }

  getOrComputeResult() {
    if (!this.session.lastResult) {
      const scores = calculateRiasecScores(this.session.answersByRoom);
      this.session.lastResult = calculateProfileMatching(scores);
    }
    return this.session.lastResult;
  }

  markFeedbackSubmitted() {
    this.session.feedbackSubmitted = true;
    this.persistSession(false);
  }

  pauseGame() {
    if (this.state !== GAME_STATES.PLAYING) return;
    this.cursorFree = false;
    this.cameraController.setLookEnabled(true);
    playMenuOpen();
    this.setState(GAME_STATES.PAUSED);
  }

  resumeGame() {
    if (this.state !== GAME_STATES.PAUSED) return;
    playMenuClose();
    this.setState(GAME_STATES.PLAYING);
    this.cameraController.requestLock();
  }

  returnToMainMenu() {
    this.closeActiveModal(false);
    this.hadPointerLock = false;
    this.setState(GAME_STATES.TITLE);
  }

  resetSession() {
    this.closeActiveModal(false);
    this.hadPointerLock = false;
    this.cursorFree = false;
    if (this.authUser) {
      this.session.completedRooms.clear();
      this.session.answersByRoom = {};
      this.session.lastResult = null;
      this.session.feedbackSubmitted = false;
      this.persistSession(false);
    } else {
      clearProgress();
      this.session = {
        sessionId: createSessionId(),
        uid: '',
        email: '',
        visitorName: '',
        visitorOrigin: 'Umum',
        completedRooms: new Set(),
        answersByRoom: {},
        lastResult: null,
        feedbackSubmitted: false
      };
    }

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

  setGuideVisible(visible) {
    this.hud.setGuideVisible(visible);
  }

  updateHUD(extra) {
    if (!this.isPlaying()) return;
    this.hud.update({
      ...extra,
      completedRooms: this.session.completedRooms,
      cursorFree: this.cursorFree
    });
  }
}
