import * as THREE from 'three';
import { PLAYER_CONFIG, SPAWN_POINT } from '../config/constants.js';

/**
 * Kontroler Pemain 3rd-Person (Placeholder Kapsul + Visor Arah Hadap)
 * - Kontrol WASD / Arrow Keys relatif terhadap arah kamera
 * - Terintegrasi dengan CollisionSystem (lantai terpisah & ramp tangga)
 */
export class PlayerController {
  /**
   * @param {THREE.Scene} scene
   * @param {import('./CollisionSystem.js').CollisionSystem} collisionSystem
   */
  constructor(scene, collisionSystem) {
    this.scene = scene;
    this.collisionSystem = collisionSystem;
    this.enabled = true;

    this.keys = {
      forward: false,
      backward: false,
      left: false,
      right: false
    };

    this.group = this.createPlaceholderMesh();
    this.group.position.set(SPAWN_POINT.x, SPAWN_POINT.y, SPAWN_POINT.z);
    this.group.rotation.y = SPAWN_POINT.yaw;
    this.scene.add(this.group);

    this.onKeyDown = this.handleKeyDown.bind(this);
    this.onKeyUp = this.handleKeyUp.bind(this);
    window.addEventListener('keydown', this.onKeyDown);
    window.addEventListener('keyup', this.onKeyUp);
  }

  createPlaceholderMesh() {
    const root = new THREE.Group();

    // Badan kapsul
    const bodyMat = new THREE.MeshStandardMaterial({
      color: 0x2563eb,
      roughness: 0.45,
      metalness: 0.15
    });
    const body = new THREE.Mesh(new THREE.CapsuleGeometry(0.32, 0.72, 6, 12), bodyMat);
    body.position.y = 0.68;
    body.castShadow = true;
    root.add(body);

    // Kepala
    const headMat = new THREE.MeshStandardMaterial({
      color: 0xfde68a,
      roughness: 0.6
    });
    const head = new THREE.Mesh(new THREE.SphereGeometry(0.24, 14, 12), headMat);
    head.position.y = 1.48;
    head.castShadow = true;
    root.add(head);

    // Visor penanda arah hadap (-Z lokal)
    const visorMat = new THREE.MeshStandardMaterial({
      color: 0x38bdf8,
      emissive: 0x0284c7,
      emissiveIntensity: 0.4
    });
    const visor = new THREE.Mesh(new THREE.BoxGeometry(0.3, 0.12, 0.14), visorMat);
    visor.position.set(0, 1.5, -0.22);
    root.add(visor);

    return root;
  }

  setEnabled(enabled) {
    this.enabled = Boolean(enabled);
    if (!this.enabled) {
      this.keys.forward = false;
      this.keys.backward = false;
      this.keys.left = false;
      this.keys.right = false;
    }
  }

  handleKeyDown(e) {
    if (!this.enabled) return;
    switch (e.code) {
      case 'KeyW':
      case 'ArrowUp':
        this.keys.forward = true;
        break;
      case 'KeyS':
      case 'ArrowDown':
        this.keys.backward = true;
        break;
      case 'KeyA':
      case 'ArrowLeft':
        this.keys.left = true;
        break;
      case 'KeyD':
      case 'ArrowRight':
        this.keys.right = true;
        break;
    }
  }

  handleKeyUp(e) {
    switch (e.code) {
      case 'KeyW':
      case 'ArrowUp':
        this.keys.forward = false;
        break;
      case 'KeyS':
      case 'ArrowDown':
        this.keys.backward = false;
        break;
      case 'KeyA':
      case 'ArrowLeft':
        this.keys.left = false;
        break;
      case 'KeyD':
      case 'ArrowRight':
        this.keys.right = false;
        break;
    }
  }

  /**
   * Memperbarui posisi, rotasi, dan elevasi lantai pemain setiap frame.
   * @param {number} dt - Delta time (detik)
   * @param {number} cameraYaw - Sudut yaw kamera aktif (radian)
   */
  update(dt, cameraYaw) {
    if (!this.enabled) return;
    const inputForward = (this.keys.forward ? 1 : 0) - (this.keys.backward ? 1 : 0);
    const inputRight = (this.keys.right ? 1 : 0) - (this.keys.left ? 1 : 0);

    if (inputForward !== 0 || inputRight !== 0) {
      const len = Math.hypot(inputForward, inputRight);
      const nf = inputForward / len;
      const nr = inputRight / len;

      const forwardX = -Math.sin(cameraYaw);
      const forwardZ = -Math.cos(cameraYaw);
      const rightX = Math.cos(cameraYaw);
      const rightZ = -Math.sin(cameraYaw);

      const moveX = forwardX * nf + rightX * nr;
      const moveZ = forwardZ * nf + rightZ * nr;

      const step = PLAYER_CONFIG.MOVE_SPEED * dt;
      const nextX = this.group.position.x + moveX * step;
      const nextZ = this.group.position.z + moveZ * step;

      const resolved = this.collisionSystem.resolveHorizontal(
        nextX,
        nextZ,
        this.group.position.y,
        PLAYER_CONFIG.RADIUS
      );
      this.group.position.x = resolved.x;
      this.group.position.z = resolved.z;

      // Putar karakter menghadap arah gerak secara halus
      const targetYaw = Math.atan2(-moveX, -moveZ);
      let diff = targetYaw - this.group.rotation.y;
      while (diff > Math.PI) diff -= Math.PI * 2;
      while (diff < -Math.PI) diff += Math.PI * 2;
      this.group.rotation.y += diff * Math.min(1, PLAYER_CONFIG.TURN_SPEED * dt);
    }

    // Perbarui elevasi y mengikuti ramp tangga / lantai aktif
    this.group.position.y = this.collisionSystem.resolveVerticalRamp(
      this.group.position.x,
      this.group.position.z,
      this.group.position.y
    );
  }

  getActiveFloor() {
    return this.collisionSystem.getActiveFloor(this.group.position.y);
  }

  reset() {
    this.keys.forward = false;
    this.keys.backward = false;
    this.keys.left = false;
    this.keys.right = false;
    this.group.position.set(SPAWN_POINT.x, SPAWN_POINT.y, SPAWN_POINT.z);
    this.group.rotation.y = SPAWN_POINT.yaw;
  }

  dispose() {
    window.removeEventListener('keydown', this.onKeyDown);
    window.removeEventListener('keyup', this.onKeyUp);
  }
}
