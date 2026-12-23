import { GuideAgent } from './ai/GuideAgent.js';
import { Pathfinder2Layer } from './ai/Pathfinder2Layer.js';
import {
  BUILDING,
  EXIT_DOOR,
  ROOM_LAYOUTS
} from './config/constants.js';
import { ROOMS_DATA } from './data/roomsData.js';
import { BuildingBuilder } from './engine/BuildingBuilder.js';
import { CameraController } from './engine/CameraController.js';
import { CollisionSystem } from './engine/CollisionSystem.js';
import { NPCManager } from './engine/NPCManager.js';
import { PlayerController } from './engine/PlayerController.js';
import { SceneManager } from './engine/SceneManager.js';
import { AudioManager } from './systems/audioManager.js';
import {
  fetchUserAccountProfile,
  getCloudStatus,
  sendChatMessage,
  submitFeedbackToCloud,
  subscribeAuthState,
  subscribeChatMessages
} from './systems/firestoreClient.js';
import { MultiplayerManager } from './systems/multiplayerManager.js';
import {
  appendSessionRecord,
  downloadSessionsCSV,
  loadSessionRecords
} from './systems/saveManager.js';
import { loadSettings, saveSettings } from './systems/settingsManager.js';
import {
  playAssessmentComplete,
  playClick,
  playGuideActivate,
  playInteract,
  setSfxVolume
} from './systems/soundEffects.js';
import { setScreenWakeLock } from './systems/wakeLock.js';
import { CampusMapModal } from './ui/CampusMapModal.js';
import { ChatOverlay } from './ui/ChatOverlay.js';
import { DialogueQuiz } from './ui/DialogueQuiz.js';
import { MobileControls } from './ui/MobileControls.js';
import { ResultScreen } from './ui/ResultScreen.js';
import { SettingsModal } from './ui/SettingsModal.js';
import { GAME_STATES, UIManager } from './ui/UIManager.js';

const appEl = document.getElementById('app');
const uiRootEl = document.getElementById('ui-root');

const sceneManager = new SceneManager(appEl);
const collisionSystem = new CollisionSystem();
const buildingBuilder = new BuildingBuilder(sceneManager.scene, collisionSystem);

const { cameraOccluders } = buildingBuilder.build();
const npcManager = new NPCManager(sceneManager.scene, collisionSystem);
npcManager.loadAll();
const playerController = new PlayerController(sceneManager.scene, collisionSystem);
const cameraController = new CameraController(
  sceneManager.camera,
  sceneManager.renderer.domElement,
  cameraOccluders,
  {
    onCanvasClick: () => {
      if (uiManager.isPlaying() && !uiManager.hasActiveModal() && uiManager.isCursorFree()) {
        uiManager.setCursorFree(false);
      }
    }
  }
);

const pathfinder = new Pathfinder2Layer(collisionSystem);
const guideAgent = new GuideAgent(sceneManager.scene, pathfinder);
const multiplayerManager = new MultiplayerManager(sceneManager.scene, playerController);
let unsubChat = null;

let currentSettings = loadSettings();
const audioManager = new AudioManager(currentSettings);
setSfxVolume(currentSettings.sfxVolume);
sceneManager.setGraphicsQuality(currentSettings.graphicsQuality);

let showDebugPath = false;
let activeRoomPrompt = null;
let nearExitDoor = false;
let activeTalkingRoomCode = null;
let debugRefreshTimer = 0;
let chatOverlay = null;
let mobileControls = null;

// Fokus lampu plafon awal di area koridor menu, lalu refresh shadow map setelah aset asinkron dimuat
sceneManager.updateIndoorLights(-2, 1.5, 1);
setTimeout(() => sceneManager.requestShadowUpdate(), 1600);
setTimeout(() => sceneManager.requestShadowUpdate(), 3500);

function computeNextDestinationRoute() {
  const pos = playerController.group.position;
  const floor = playerController.getActiveFloor();
  return pathfinder.findNearestDestination(pos, floor, uiManager.session.completedRooms);
}

const uiManager = new UIManager(uiRootEl, {
  playerController,
  cameraController,
  onStateChange: (nextState) => {
    const playing = nextState === GAME_STATES.PLAYING;
    sceneManager.setShadowDynamic(playing);
    audioManager.setGameState(nextState);
    setScreenWakeLock(playing || nextState === GAME_STATES.PAUSED);
    if (playing) {
      if (mobileControls?.isMobile) {
        chatOverlay?.setCollapsed(true);
      }
      chatOverlay?.show();
      mobileControls?.show();
    } else {
      chatOverlay?.hide();
      mobileControls?.hide();
    }
  },
  onAccountReady: (session) => {
    multiplayerManager.start({
      uid: session.uid,
      displayName: session.visitorName,
      schoolOrigin: session.visitorOrigin
    });
    if (unsubChat) unsubChat();
    unsubChat = subscribeChatMessages((messages) => {
      chatOverlay?.renderMessages(messages, session.uid);
    });
  },
  onAccountLogout: () => {
    multiplayerManager.stop();
    if (unsubChat) {
      unsubChat();
      unsubChat = null;
    }
    chatOverlay?.renderMessages([], '');
  },
  onRestoreSession: (session) => {
    activeRoomPrompt = null;
    nearExitDoor = false;
    activeTalkingRoomCode = null;
    showDebugPath = false;
    guideAgent.setDebugVisible(false);
    guideAgent.stopGuide();
    for (const room of ROOM_LAYOUTS) {
      const done = session.completedRooms.has(room.code);
      buildingBuilder.setRoomCompleted(room.code, done);
      npcManager.setMentorCompleted(room.code, done);
    }
    buildingBuilder.setExitUnlocked(session.completedRooms.size >= ROOM_LAYOUTS.length);
  },
  onResetSession: () => {
    activeRoomPrompt = null;
    nearExitDoor = false;
    activeTalkingRoomCode = null;
    showDebugPath = false;
    guideAgent.setDebugVisible(false);
    guideAgent.stopGuide();
    uiManager.hud.debugPathBtn.classList.remove('btn-hud-secondary--active');
    for (const room of ROOM_LAYOUTS) {
      buildingBuilder.setRoomCompleted(room.code, false);
    }
    buildingBuilder.setExitUnlocked(false);
    npcManager.resetAllMentors();
  },
  onTogglePath: () => {
    showDebugPath = !showDebugPath;
    guideAgent.setDebugVisible(showDebugPath);
    if (showDebugPath) {
      const dest = computeNextDestinationRoute();
      if (dest) {
        guideAgent.updateRouteVisual(dest.path, dest.target);
      }
    }
    return showDebugPath;
  },
  onCallGuideAI: () => {
    if (guideAgent.isGuiding()) {
      guideAgent.stopGuide();
      uiManager.hud.hidePrompt();
      return;
    }
    const dest = computeNextDestinationRoute();
    if (dest) {
      playGuideActivate();
      guideAgent.startGuide(dest.path, dest.target);
      uiManager.hud.showPrompt(`Pemandu AI menuntun ke ${dest.target.name} (Lt ${dest.target.floor})`);
    }
  },
  onOpenMap: () => {
    openCampusMap();
  },
  onOpenSettings: () => {
    openSettingsModal();
  },
  onOpenResult: () => {
    if (uiManager.session.completedRooms.size >= ROOM_LAYOUTS.length) {
      openResultModal();
    }
  }
});

uiManager.setGuideVisible(currentSettings.showUiGuide);

function applySettings(next) {
  currentSettings = saveSettings(next);
  sceneManager.setGraphicsQuality(currentSettings.graphicsQuality);
  audioManager.setMusicEnabled(currentSettings.musicEnabled);
  audioManager.setAmbientVolume(currentSettings.ambientVolume);
  setSfxVolume(currentSettings.sfxVolume);
  uiManager.setGuideVisible(currentSettings.showUiGuide);
}

const settingsModal = new SettingsModal(uiRootEl, {
  onChange: (next) => applySettings(next),
  onClose: () => uiManager.closeActiveModal(false)
});

function openSettingsModal() {
  uiManager.openModal(settingsModal);
  settingsModal.open(currentSettings);
}

chatOverlay = new ChatOverlay(uiRootEl, {
  onSend: async (text) => {
    multiplayerManager.showLocalChatBubble(text);
    await sendChatMessage({
      displayName: uiManager.session.visitorName || 'Siswa',
      schoolOrigin: uiManager.session.visitorOrigin || 'Umum',
      text
    });
  },
  onFocusChange: (typing) => {
    if (!uiManager.isPlaying()) return;
    playerController.setEnabled(!typing);
    cameraController.setLookEnabled(!typing && !uiManager.isCursorFree());
    if (typing) {
      uiManager.setCursorFree(true);
    }
  }
});

mobileControls = new MobileControls(uiRootEl, {
  onAnalogChange: (x, y, sprint) => {
    playerController.setAnalogInput(x, y, sprint);
  },
  onInteract: () => {
    triggerPrimaryInteraction();
  },
  onPause: () => {
    uiManager.pauseGame();
  }
});

// Sinkronkan status login akun Firebase secara otomatis saat halaman dibuka
subscribeAuthState(async (user) => {
  if (user && !uiManager.authUser) {
    const profile = await fetchUserAccountProfile(user);
    if (profile) {
      uiManager.handleAuthenticated(user, profile, false);
    }
  }
});

const campusMapModal = new CampusMapModal(uiRootEl, {
  onClose: () => {
    uiManager.closeActiveModal(true);
  },
  onSelectRoomGuide: (targetCode) => {
    const pos = playerController.group.position;
    const activeFloor = playerController.getActiveFloor();
    let targetInfo = null;
    let targetPos = null;
    let targetFloor = 1;

    if (targetCode === 'EXIT') {
      targetPos = { x: EXIT_DOOR.x + 1.6, y: 0, z: EXIT_DOOR.z };
      targetFloor = 1;
      targetInfo = {
        type: 'exit',
        code: 'EXIT',
        name: 'Pintu KELUAR (Hasil SPK)',
        floor: 1,
        pos: targetPos
      };
    } else {
      const room = ROOM_LAYOUTS.find((r) => r.code === targetCode);
      if (room) {
        targetPos = {
          x: room.door.x,
          y: room.floor === 2 ? BUILDING.FLOOR_HEIGHT : 0,
          z: -1.6
        };
        targetFloor = room.floor;
        targetInfo = {
          type: 'room',
          code: room.code,
          name: `${room.code} • ${room.name}`,
          floor: room.floor,
          pos: targetPos
        };
      }
    }

    if (targetPos && targetInfo) {
      const path = pathfinder.findPath(pos, activeFloor, targetPos, targetFloor);
      if (path?.waypoints?.length) {
        playGuideActivate();
        guideAgent.startGuide(path, targetInfo);
        uiManager.hud.showPrompt(`Pemandu AI menuntun ke ${targetInfo.name} (Lt ${targetInfo.floor})`);
      }
    }

    uiManager.closeActiveModal(true);
  }
});

function openCampusMap() {
  if (!uiManager.isPlaying()) return;
  if (uiManager.activeModal === campusMapModal) {
    uiManager.closeActiveModal(true);
    return;
  }
  uiManager.openModal(campusMapModal);
  campusMapModal.open({
    playerPos: playerController.group.position,
    playerYaw: cameraController.yaw,
    activeFloor: playerController.getActiveFloor(),
    completedRooms: uiManager.session.completedRooms,
    guidePath: guideAgent.getActivePath()
  });
}

const dialogueQuiz = new DialogueQuiz(uiRootEl, {
  onComplete: (roomCode, answers) => {
    const allDone = uiManager.completeRoom(roomCode, answers);
    buildingBuilder.setRoomCompleted(roomCode, true);
    npcManager.setMentorCompleted(roomCode, true);

    if (guideAgent.isGuiding() || showDebugPath) {
      const dest = computeNextDestinationRoute();
      if (dest) {
        if (guideAgent.isGuiding()) {
          guideAgent.startGuide(dest.path, dest.target);
        } else {
          guideAgent.updateRouteVisual(dest.path, dest.target);
        }
      }
    }

    if (allDone) {
      buildingBuilder.setExitUnlocked(true);
      playAssessmentComplete();
    }
    return allDone;
  },
  onClose: () => {
    activeTalkingRoomCode = null;
    uiManager.closeActiveModal(true);
  },
  onOpenResult: () => {
    openResultModal();
  }
});

const resultScreen = new ResultScreen(uiRootEl, {
  onClose: () => {
    uiManager.closeActiveModal(true);
  },
  onResetSession: () => {
    uiManager.resetSession();
  },
  onExportCSV: () => {
    downloadSessionsCSV(loadSessionRecords());
  },
  onSubmitFeedback: async ({ rating, comment, spkResult }) => {
    const session = uiManager.session;
    const primary = spkResult?.primaryCareer;

    appendSessionRecord({
      sessionId: session.sessionId,
      visitorName: session.visitorName,
      visitorOrigin: session.visitorOrigin,
      riasecScores: spkResult?.playerScores ?? null,
      primaryCareerCode: primary?.careerCode ?? '',
      primaryCareerName: primary?.careerName ?? '',
      topScore: primary?.totalScore ?? 0,
      rating,
      comment
    });

    const cloudRes = await submitFeedbackToCloud({
      feedbackId: `${session.sessionId}_fb`,
      sessionId: session.sessionId,
      visitorName: session.visitorName,
      visitorOrigin: session.visitorOrigin,
      rating,
      comment,
      primaryCareerCode: primary?.careerCode ?? ''
    });

    uiManager.markFeedbackSubmitted();
    return cloudRes;
  }
});

function openResultModal() {
  activeTalkingRoomCode = null;
  const spkResult = uiManager.getOrComputeResult();
  playAssessmentComplete();
  uiManager.openModal(resultScreen);
  resultScreen.open({
    session: uiManager.session,
    spkResult,
    cloudStatus: getCloudStatus()
  });
}

function detectNearestRoom(pos, activeFloor) {
  for (const room of ROOM_LAYOUTS) {
    if (room.floor !== activeFloor) continue;
    const { minX, maxX, minZ, maxZ } = room.bounds;
    if (pos.x >= minX && pos.x <= maxX && pos.z >= minZ && pos.z <= maxZ) {
      return room;
    }
  }
  return null;
}

function triggerPrimaryInteraction() {
  if (!uiManager.isPlaying() || uiManager.hasActiveModal()) return;
  if (nearExitDoor) {
    if (uiManager.session.completedRooms.size >= ROOM_LAYOUTS.length) {
      openResultModal();
    } else {
      const remaining = ROOM_LAYOUTS.length - uiManager.session.completedRooms.size;
      uiManager.hud.showPrompt(`Selesaikan ${remaining} ruangan lagi sebelum melihat hasil di Pintu KELUAR`);
    }
    return;
  }

  if (activeRoomPrompt) {
    const roomData = ROOMS_DATA.find((r) => r.id === activeRoomPrompt.code);
    if (!roomData) return;

    playInteract();
    activeTalkingRoomCode = roomData.id;
    const isCompleted = uiManager.session.completedRooms.has(roomData.id);
    const allRoomsDone = uiManager.session.completedRooms.size >= ROOM_LAYOUTS.length;

    uiManager.openModal(dialogueQuiz);
    dialogueQuiz.open(roomData, { isCompleted, allRoomsDone });
  }
}

window.addEventListener('keydown', (e) => {
  if (!uiManager.isPlaying()) return;
  if (chatOverlay.isTyping) return;

  if ((e.code === 'KeyT' || e.code === 'Enter') && !e.repeat && !uiManager.hasActiveModal()) {
    e.preventDefault();
    chatOverlay.toggleOpenForTyping();
    return;
  }

  if (e.code === 'KeyC' && !e.repeat && !uiManager.hasActiveModal()) {
    e.preventDefault();
    playClick();
    chatOverlay.toggleCollapsed();
    return;
  }

  if (e.code === 'KeyM' && !e.repeat) {
    if (!uiManager.hasActiveModal() || uiManager.activeModal === campusMapModal) {
      e.preventDefault();
      openCampusMap();
      return;
    }
  }

  if (uiManager.hasActiveModal()) return;

  if (e.code === 'Space') {
    e.preventDefault();
    triggerPrimaryInteraction();
  } else if (e.code === 'KeyP') {
    const active = uiManager.hud.onTogglePath?.();
    if (typeof active === 'boolean') {
      uiManager.hud.debugPathBtn.classList.toggle('btn-hud-secondary--active', active);
    }
  }
});

sceneManager.start((dt) => {
  if (!uiManager.hasActiveModal()) {
    activeTalkingRoomCode = null;
  }

  const isPlaying = uiManager.isPlaying();
  const pos = playerController.group.position;
  const activeFloor = playerController.getActiveFloor();

  audioManager.setInClassroom(isPlaying && Boolean(activeRoomPrompt));
  audioManager.update(dt);

  npcManager.update(dt, {
    playerPos: isPlaying ? pos : null,
    activeFloor,
    nearbyRoomCode: isPlaying ? activeRoomPrompt?.code ?? null : null,
    talkingRoomCode: activeTalkingRoomCode
  });

  if (isPlaying) {
    playerController.setFirstPersonMode(cameraController.isFirstPerson());
    playerController.setSurface(activeRoomPrompt ? 'wood' : 'tile');
    playerController.update(dt, cameraController.yaw);
    const moveState = playerController.getMovementState();
    cameraController.setSprinting(moveState.isSprinting);

    multiplayerManager.update(dt, moveState);
    chatOverlay.setOnlineCount(multiplayerManager.getOnlineCount());

    sceneManager.updateIndoorLights(pos.x, pos.z, activeFloor);
    cameraController.update(pos, dt);
    guideAgent.update(dt, pos, activeFloor);

    if (showDebugPath && !guideAgent.isGuiding()) {
      debugRefreshTimer += dt;
      if (debugRefreshTimer >= 0.45) {
        debugRefreshTimer = 0;
        const dest = computeNextDestinationRoute();
        if (dest) {
          guideAgent.updateRouteVisual(dest.path, dest.target);
        }
      }
    }

    uiManager.updateHUD({
      playerPos: pos,
      viewYaw: cameraController.yaw,
      activeFloor,
      guidePath: guideAgent.getActivePath(),
      isGuiding: guideAgent.isGuiding(),
      moveState,
      isFirstPerson: cameraController.isFirstPerson()
    });

    const distToExit = Math.hypot(pos.x - EXIT_DOOR.x, pos.z - EXIT_DOOR.z);
    const isNearExit = activeFloor === 1 && distToExit < 2.8;
    const nearbyRoom = detectNearestRoom(pos, activeFloor);

    if (isNearExit) {
      if (!nearExitDoor) {
        nearExitDoor = true;
        activeRoomPrompt = null;
        if (uiManager.session.completedRooms.size >= ROOM_LAYOUTS.length) {
          uiManager.hud.showPrompt('Lihat Hasil Profil Karier (Pintu KELUAR)');
          mobileControls.setInteractPrompt('Lihat Hasil');
        } else {
          const rem = ROOM_LAYOUTS.length - uiManager.session.completedRooms.size;
          uiManager.hud.showPrompt(`Pintu KELUAR (Tersisa ${rem} ruangan lagi)`);
          mobileControls.setInteractPrompt(`Keluar (${rem} lagi)`);
        }
      }
    } else if (nearbyRoom) {
      nearExitDoor = false;
      if (activeRoomPrompt?.code !== nearbyRoom.code) {
        activeRoomPrompt = nearbyRoom;
        const roomData = ROOMS_DATA.find((r) => r.id === nearbyRoom.code);
        const mentorLabel = roomData ? `${roomData.mentorName} • ${nearbyRoom.name}` : nearbyRoom.name;
        const doneSuffix = uiManager.session.completedRooms.has(nearbyRoom.code) ? ' (Selesai ✓)' : '';
        uiManager.hud.showPrompt(`Bicara dengan ${mentorLabel}${doneSuffix}`);
        mobileControls.setInteractPrompt(`Bicara ${roomData ? roomData.mentorName : nearbyRoom.code}`);
      }
    } else if (activeRoomPrompt || nearExitDoor) {
      activeRoomPrompt = null;
      nearExitDoor = false;
      mobileControls.setInteractPrompt(null);
      if (!guideAgent.isGuiding()) {
        uiManager.hud.hidePrompt();
      }
    }
  } else if (uiManager.isMenuState()) {
    cameraController.updateCinematicOrbit(dt);
  }
});
