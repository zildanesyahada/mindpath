import * as THREE from 'three';
import { CAMERA_CONFIG, SPAWN_POINT } from '../config/constants.js';

/**
 * Kontroler Kamera 3rd-Person Anti-Tembus
 * - Mendukung Pointer Lock (klik canvas) dan Drag Mouse
 * - Raycast dari titik fokus karakter ke posisi ideal kamera untuk mencegah tembus dinding/plafon
 */
export class CameraController {
  /**
   * @param {THREE.PerspectiveCamera} camera
   * @param {HTMLElement} domElement
   * @param {THREE.Object3D[]} occluders
   */
  constructor(camera, domElement, occluders = []) {
    this.camera = camera;
    this.domElement = domElement;
    this.occluders = occluders;

    this.yaw = SPAWN_POINT.yaw;
    this.pitch = 0.28;
    this.isDragging = false;
    this.lastMouseX = 0;
    this.lastMouseY = 0;

    this.raycaster = new THREE.Raycaster();
    this.focusPoint = new THREE.Vector3();
    this.idealOffset = new THREE.Vector3();
    this.rayDir = new THREE.Vector3();

    this.onMouseDown = this.handleMouseDown.bind(this);
    this.onMouseMove = this.handleMouseMove.bind(this);
    this.onMouseUp = this.handleMouseUp.bind(this);
    this.onClick = this.handleClick.bind(this);

    this.domElement.addEventListener('mousedown', this.onMouseDown);
    window.addEventListener('mousemove', this.onMouseMove);
    window.addEventListener('mouseup', this.onMouseUp);
    this.domElement.addEventListener('click', this.onClick);
  }

  handleClick() {
    if (document.pointerLockElement !== this.domElement && this.domElement.requestPointerLock) {
      this.domElement.requestPointerLock();
    }
  }

  handleMouseDown(e) {
    this.isDragging = true;
    this.lastMouseX = e.clientX;
    this.lastMouseY = e.clientY;
  }

  handleMouseUp() {
    this.isDragging = false;
  }

  handleMouseMove(e) {
    let dx = 0;
    let dy = 0;

    if (document.pointerLockElement === this.domElement) {
      dx = e.movementX;
      dy = e.movementY;
    } else if (this.isDragging) {
      dx = e.clientX - this.lastMouseX;
      dy = e.clientY - this.lastMouseY;
      this.lastMouseX = e.clientX;
      this.lastMouseY = e.clientY;
    } else {
      return;
    }

    this.yaw -= dx * CAMERA_CONFIG.SENSITIVITY;
    this.pitch = Math.max(
      CAMERA_CONFIG.MIN_PITCH,
      Math.min(CAMERA_CONFIG.MAX_PITCH, this.pitch + dy * CAMERA_CONFIG.SENSITIVITY)
    );
  }

  /**
   * Memperbarui posisi kamera mengikuti target dengan raycast anti-tembus.
   * @param {THREE.Vector3} targetPosition
   */
  update(targetPosition) {
    this.focusPoint.set(
      targetPosition.x,
      targetPosition.y + CAMERA_CONFIG.HEIGHT_OFFSET,
      targetPosition.z
    );

    const cosPitch = Math.cos(this.pitch);
    const sinPitch = Math.sin(this.pitch);
    const sinYaw = Math.sin(this.yaw);
    const cosYaw = Math.cos(this.yaw);

    this.idealOffset.set(
      CAMERA_CONFIG.DISTANCE * cosPitch * sinYaw,
      CAMERA_CONFIG.DISTANCE * sinPitch,
      CAMERA_CONFIG.DISTANCE * cosPitch * cosYaw
    );

    let finalDistance = CAMERA_CONFIG.DISTANCE;
    this.rayDir.copy(this.idealOffset).normalize();

    if (this.occluders.length > 0) {
      this.raycaster.set(this.focusPoint, this.rayDir);
      this.raycaster.near = 0.05;
      this.raycaster.far = CAMERA_CONFIG.DISTANCE;

      const hits = this.raycaster.intersectObjects(this.occluders, false);
      if (hits.length > 0) {
        finalDistance = Math.max(
          CAMERA_CONFIG.MIN_DISTANCE,
          hits[0].distance - CAMERA_CONFIG.WALL_MARGIN
        );
      }
    }

    this.camera.position
      .copy(this.focusPoint)
      .addScaledVector(this.rayDir, finalDistance);
    this.camera.lookAt(this.focusPoint);
  }

  dispose() {
    this.domElement.removeEventListener('mousedown', this.onMouseDown);
    window.removeEventListener('mousemove', this.onMouseMove);
    window.removeEventListener('mouseup', this.onMouseUp);
    this.domElement.removeEventListener('click', this.onClick);
  }
}
