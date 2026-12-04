import { ROOM_LAYOUTS } from './config/constants.js';
import { BuildingBuilder } from './engine/BuildingBuilder.js';
import { CameraController } from './engine/CameraController.js';
import { CollisionSystem } from './engine/CollisionSystem.js';
import { PlayerController } from './engine/PlayerController.js';
import { SceneManager } from './engine/SceneManager.js';

const appEl = document.getElementById('app');
const hudFloorEl = document.getElementById('hud-floor');
const hudCoordsEl = document.getElementById('hud-coords');
const hudZoneEl = document.getElementById('hud-zone');

const sceneManager = new SceneManager(appEl);
const collisionSystem = new CollisionSystem();
const buildingBuilder = new BuildingBuilder(sceneManager.scene, collisionSystem);

const { cameraOccluders } = buildingBuilder.build();
const playerController = new PlayerController(sceneManager.scene, collisionSystem);
const cameraController = new CameraController(
  sceneManager.camera,
  sceneManager.renderer.domElement,
  cameraOccluders
);

function detectZone(pos, activeFloor) {
  if (collisionSystem.isOnStairRamp(pos.x, pos.z)) {
    return 'Tangga Utama';
  }
  for (const room of ROOM_LAYOUTS) {
    if (room.floor !== activeFloor) continue;
    const { minX, maxX, minZ, maxZ } = room.bounds;
    if (pos.x >= minX && pos.x <= maxX && pos.z >= minZ && pos.z <= maxZ) {
      return `${room.code}: ${room.name}`;
    }
  }
  return activeFloor === 1 ? 'Atrium Utama' : 'Koridor Mezanin Lt 2';
}

sceneManager.start((dt) => {
  playerController.update(dt, cameraController.yaw);
  cameraController.update(playerController.group.position);

  const pos = playerController.group.position;
  const activeFloor = playerController.getActiveFloor();

  if (hudFloorEl) hudFloorEl.textContent = `Lantai Aktif: LT ${activeFloor}`;
  if (hudCoordsEl) {
    hudCoordsEl.textContent = `Posisi: X: ${pos.x.toFixed(2)} | Y: ${pos.y.toFixed(2)} | Z: ${pos.z.toFixed(2)}`;
  }
  if (hudZoneEl) {
    hudZoneEl.textContent = `Zona: ${detectZone(pos, activeFloor)}`;
  }
});
