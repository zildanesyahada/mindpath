import { ROOM_LAYOUTS } from './config/constants.js';
import { BuildingBuilder } from './engine/BuildingBuilder.js';
import { CameraController } from './engine/CameraController.js';
import { CollisionSystem } from './engine/CollisionSystem.js';
import { NPCManager } from './engine/NPCManager.js';
import { PlayerController } from './engine/PlayerController.js';
import { SceneManager } from './engine/SceneManager.js';
import { UIManager } from './ui/UIManager.js';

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
  cameraOccluders
);

let showDebugPath = false;
let activeRoomPrompt = null;

const uiManager = new UIManager(uiRootEl, {
  playerController,
  cameraController,
  onResetSession: () => {
    activeRoomPrompt = null;
    showDebugPath = false;
    for (const room of ROOM_LAYOUTS) {
      buildingBuilder.setRoomCompleted(room.code, false);
    }
  },
  onTogglePath: () => {
    showDebugPath = !showDebugPath;
    return showDebugPath;
  },
  onCallGuideAI: () => {
    uiManager.hud.showPrompt('Pemandu AI siap memandu ke ruangan berikutnya (Tahap 4)');
  }
});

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

window.addEventListener('keydown', (e) => {
  if (!uiManager.isPlaying()) return;

  if (e.code === 'Space') {
    e.preventDefault();
    // Siap disambungkan ke dialog mentor pada Tahap 3B Bagian 2
    if (activeRoomPrompt) {
      uiManager.hud.showPrompt(`Membuka sesi Mentor ${activeRoomPrompt.name}...`);
    }
  } else if (e.code === 'KeyP') {
    const active = uiManager.hud.onTogglePath?.();
    if (typeof active === 'boolean') {
      uiManager.hud.debugPathBtn.classList.toggle('btn-hud-secondary--active', active);
    }
  }
});

sceneManager.start((dt) => {
  npcManager.update(dt);
  if (uiManager.isPlaying()) {
    playerController.update(dt, cameraController.yaw);
    cameraController.update(playerController.group.position, dt);

    const pos = playerController.group.position;
    const activeFloor = playerController.getActiveFloor();
    uiManager.updateHUD(pos, playerController.group.rotation.y, activeFloor);

    const nearbyRoom = detectNearestRoom(pos, activeFloor);
    if (nearbyRoom) {
      if (activeRoomPrompt?.code !== nearbyRoom.code) {
        activeRoomPrompt = nearbyRoom;
        uiManager.hud.showPrompt(`Bicara dengan Mentor ${nearbyRoom.name}`);
      }
    } else if (activeRoomPrompt) {
      activeRoomPrompt = null;
      uiManager.hud.hidePrompt();
    }
  } else if (uiManager.isMenuState()) {
    cameraController.updateCinematicOrbit(dt);
  }
});
