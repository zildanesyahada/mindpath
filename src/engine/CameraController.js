import * as THREE from 'three';
import { BUILDING, CAMERA_CONFIG, SPAWN_POINT, ZONES } from '../config/constants.js';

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
    this.enabled = true;
    this.orbitAngle = 0.35;
    this.transitionAlpha = 1;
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

  setEnabled(enabled) {
    this.enabled = Boolean(enabled);
    if (!this.enabled) {
      this.isDragging = false;
      if (document.pointerLockElement === this.domElement && document.exitPointerLock) {
        document.exitPointerLock();
      }
    }
  }

  beginTransitionFromCinematic() {
    this.transitionAlpha = 0;
  }

  requestLock() {
    if (document.pointerLockElement !== this.domElement && this.domElement.requestPointerLock) {
      const lockPromise = this.domElement.requestPointerLock();
      if (lockPromise && typeof lockPromise.catch === 'function') {
        lockPromise.catch(() => {});
      }
    }
  }

  reset() {
    this.yaw = SPAWN_POINT.yaw;
    this.pitch = 0.28;
    this.isDragging = false;
    this.transitionAlpha = 1;
  }

  updateCinematicOrbit(dt) {
    this.orbitAngle += dt * 0.16;
    const camX = -4.0 + Math.sin(this.orbitAngle) * 7.5;
    const camZ = 3.3 + Math.cos(this.orbitAngle * 0.8) * 0.8;
    const camY = 2.4 + Math.sin(this.orbitAngle * 0.6) * 0.25;
    this.camera.position.set(camX, camY, camZ);
    this.camera.lookAt(2.0, 1.7, -1.2);
  }

  handleClick() {
    if (!this.enabled) return;
    if (document.pointerLockElement !== this.domElement && this.domElement.requestPointerLock) {
      const lockPromise = this.domElement.requestPointerLock();
      if (lockPromise && typeof lockPromise.catch === 'function') {
        lockPromise.catch(() => {});
      }
    }
  }

  handleMouseDown(e) {
    if (!this.enabled) return;
    this.isDragging = true;
    this.lastMouseX = e.clientX;
    this.lastMouseY = e.clientY;
  }

  handleMouseUp() {
    this.isDragging = false;
  }

  handleMouseMove(e) {
    if (!this.enabled) return;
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
   * @param {number} [dt=0.016]
   */
  update(targetPosition, dt = 0.016) {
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
      // Multi-raycast (pusat + 4 offset lateral) agar kamera tidak menembus sudut/tembok ruangan
      const right = new THREE.Vector3().crossVectors(this.rayDir, new THREE.Vector3(0, 1, 0)).normalize();
      const up = new THREE.Vector3().crossVectors(right, this.rayDir).normalize();
      const offsets = [
        new THREE.Vector3(0, 0, 0),
        right.clone().multiplyScalar(0.22),
        right.clone().multiplyScalar(-0.22),
        up.clone().multiplyScalar(0.18),
        up.clone().multiplyScalar(-0.18)
      ];

      this.raycaster.near = 0.05;
      this.raycaster.far = CAMERA_CONFIG.DISTANCE;
      const origin = new THREE.Vector3();

      for (const off of offsets) {
        origin.copy(this.focusPoint).add(off);
        this.raycaster.set(origin, this.rayDir);
        const hits = this.raycaster.intersectObjects(this.occluders, false);
        if (hits.length > 0) {
          const hitDist = Math.max(
            CAMERA_CONFIG.MIN_DISTANCE,
            hits[0].distance - CAMERA_CONFIG.WALL_MARGIN
          );
          if (hitDist < finalDistance) {
            finalDistance = hitDist;
          }
        }
      }
    }

    const desiredPos = new THREE.Vector3()
      .copy(this.focusPoint)
      .addScaledVector(this.rayDir, finalDistance);

    // Pastikan posisi kamera selalu berada di dalam batas dinding luar bangunan
    const margin = Math.max(0.25, CAMERA_CONFIG.WALL_MARGIN);
    const inSouthWingX =
      desiredPos.x >= ZONES.LEFT_END_X + margin &&
      desiredPos.x <= ZONES.RIGHT_START_X - margin;
    const maxZ = inSouthWingX ? ZONES.FACILITY_MAX_Z - margin : BUILDING.MAX_Z - margin;
    desiredPos.x = Math.max(BUILDING.MIN_X + margin, Math.min(BUILDING.MAX_X - margin, desiredPos.x));
    desiredPos.z = Math.max(BUILDING.MIN_Z + margin, Math.min(maxZ, desiredPos.z));
    if (desiredPos.z > BUILDING.MAX_Z - margin) {
      desiredPos.x = Math.max(
        ZONES.LEFT_END_X + margin,
        Math.min(ZONES.RIGHT_START_X - margin, desiredPos.x)
      );
    }
    desiredPos.y = Math.max(0.3, Math.min(BUILDING.FLOOR_HEIGHT * 2 - margin, desiredPos.y));

    if (this.transitionAlpha < 1) {
      this.transitionAlpha = Math.min(1, this.transitionAlpha + dt * 2.4);
      const ease = 1 - Math.pow(1 - this.transitionAlpha, 3);
      this.camera.position.lerp(desiredPos, Math.max(0.12, ease));
    } else {
      this.camera.position.copy(desiredPos);
    }

    this.camera.lookAt(this.focusPoint);
  }

  dispose() {
    this.domElement.removeEventListener('mousedown', this.onMouseDown);
    window.removeEventListener('mousemove', this.onMouseMove);
    window.removeEventListener('mouseup', this.onMouseUp);
    this.domElement.removeEventListener('click', this.onClick);
  }
}
