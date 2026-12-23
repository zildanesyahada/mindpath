import * as THREE from 'three';
import { BUILDING, CAMERA_CONFIG, SPAWN_POINT, ZONES } from '../config/constants.js';
import { playZoomTick } from '../systems/soundEffects.js';

/**
 * Kontroler Kamera 3rd-Person <-> First-Person dengan Scroll Zoom & Anti-Tembus
 * - Mendukung Pointer Lock (klik canvas), Drag Mouse, dan Alt bebas-kursor
 * - Scroll mouse mengatur jarak kamera hingga mode First-Person
 */
export class CameraController {
  /**
   * @param {THREE.PerspectiveCamera} camera
   * @param {HTMLElement} domElement
   * @param {THREE.Object3D[]} occluders
   * @param {{ onCanvasClick?: () => void }} [options]
   */
  constructor(camera, domElement, occluders = [], options = {}) {
    this.camera = camera;
    this.domElement = domElement;
    this.occluders = occluders;
    this.onCanvasClick = options.onCanvasClick || null;

    this.yaw = SPAWN_POINT.yaw;
    this.pitch = 0.28;
    this.enabled = true;
    this.lookEnabled = true;
    this.orbitAngle = 0.35;
    this.transitionAlpha = 1;
    this.isDragging = false;
    this.lastMouseX = 0;
    this.lastMouseY = 0;

    this.targetDistance = CAMERA_CONFIG.DISTANCE;
    this.currentDistance = CAMERA_CONFIG.DISTANCE;
    this.isSprinting = false;

    this.raycaster = new THREE.Raycaster();
    this.focusPoint = new THREE.Vector3();
    this.idealOffset = new THREE.Vector3();
    this.rayDir = new THREE.Vector3();

    this.onMouseDown = this.handleMouseDown.bind(this);
    this.onMouseMove = this.handleMouseMove.bind(this);
    this.onMouseUp = this.handleMouseUp.bind(this);
    this.onClick = this.handleClick.bind(this);
    this.onWheel = this.handleWheel.bind(this);
    this.onTouchStart = this.handleTouchStart.bind(this);
    this.onTouchMove = this.handleTouchMove.bind(this);
    this.onTouchEnd = this.handleTouchEnd.bind(this);

    this.lookTouchId = null;
    this.lastTouchX = 0;
    this.lastTouchY = 0;
    this.lastPinchDist = null;

    this.domElement.addEventListener('mousedown', this.onMouseDown);
    window.addEventListener('mousemove', this.onMouseMove);
    window.addEventListener('mouseup', this.onMouseUp);
    this.domElement.addEventListener('click', this.onClick);
    this.domElement.addEventListener('wheel', this.onWheel, { passive: false });
    this.domElement.addEventListener('touchstart', this.onTouchStart, { passive: false });
    this.domElement.addEventListener('touchmove', this.onTouchMove, { passive: false });
    this.domElement.addEventListener('touchend', this.onTouchEnd, { passive: true });
    this.domElement.addEventListener('touchcancel', this.onTouchEnd, { passive: true });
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

  setLookEnabled(enabled) {
    this.lookEnabled = Boolean(enabled);
    if (!this.lookEnabled) {
      this.isDragging = false;
    }
  }

  setSprinting(sprinting) {
    this.isSprinting = Boolean(sprinting);
  }

  isFirstPerson() {
    return this.currentDistance < CAMERA_CONFIG.FIRST_PERSON_THRESHOLD;
  }

  toggleFirstPerson() {
    if (this.targetDistance < CAMERA_CONFIG.FIRST_PERSON_THRESHOLD) {
      this.targetDistance = CAMERA_CONFIG.DISTANCE;
      playZoomTick(false);
    } else {
      this.targetDistance = 0;
      playZoomTick(true);
    }
  }

  handleTouchStart(e) {
    if (!this.enabled || !this.lookEnabled) return;
    if (e.touches.length === 1 && this.lookTouchId === null) {
      const t = e.changedTouches[0];
      this.lookTouchId = t.identifier;
      this.lastTouchX = t.clientX;
      this.lastTouchY = t.clientY;
    } else if (e.touches.length === 2) {
      const dx = e.touches[0].clientX - e.touches[1].clientX;
      const dy = e.touches[0].clientY - e.touches[1].clientY;
      this.lastPinchDist = Math.hypot(dx, dy);
    }
  }

  handleTouchMove(e) {
    if (!this.enabled || !this.lookEnabled) return;
    if (e.touches.length === 2 && this.lastPinchDist !== null) {
      e.preventDefault();
      const dx = e.touches[0].clientX - e.touches[1].clientX;
      const dy = e.touches[0].clientY - e.touches[1].clientY;
      const dist = Math.hypot(dx, dy);
      const delta = (this.lastPinchDist - dist) * 0.025;
      this.lastPinchDist = dist;

      if (delta > 0.01) {
        // Zoom OUT (cubit ke dalam): langsung keluar dari First-Person jika sedang di 0
        if (this.targetDistance < CAMERA_CONFIG.FIRST_PERSON_THRESHOLD) {
          this.targetDistance = Math.min(CAMERA_CONFIG.MAX_ZOOM_DISTANCE, 1.2 + delta);
        } else {
          this.targetDistance = Math.min(
            CAMERA_CONFIG.MAX_ZOOM_DISTANCE,
            this.targetDistance + delta
          );
        }
      } else if (delta < -0.01) {
        // Zoom IN (lebarkan 2 jari): masuk ke First-Person saat melewati ambang batas
        const next = this.targetDistance + delta;
        this.targetDistance = next < CAMERA_CONFIG.FIRST_PERSON_THRESHOLD ? 0 : next;
      }
      return;
    }

    if (this.lookTouchId !== null) {
      for (const t of e.changedTouches) {
        if (t.identifier === this.lookTouchId) {
          e.preventDefault();
          const dx = t.clientX - this.lastTouchX;
          const dy = t.clientY - this.lastTouchY;
          this.lastTouchX = t.clientX;
          this.lastTouchY = t.clientY;

          const minPitch = this.isFirstPerson() ? -0.95 : CAMERA_CONFIG.MIN_PITCH;
          const maxPitch = this.isFirstPerson() ? 1.05 : CAMERA_CONFIG.MAX_PITCH;
          this.yaw -= dx * CAMERA_CONFIG.SENSITIVITY * 1.45;
          this.pitch = Math.max(
            minPitch,
            Math.min(maxPitch, this.pitch + dy * CAMERA_CONFIG.SENSITIVITY * 1.3)
          );
          break;
        }
      }
    }
  }

  handleTouchEnd(e) {
    if (e.touches.length < 2) {
      this.lastPinchDist = null;
    }
    if (this.lookTouchId !== null) {
      for (const t of e.changedTouches) {
        if (t.identifier === this.lookTouchId) {
          this.lookTouchId = null;
          break;
        }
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
    this.lookEnabled = true;
    this.transitionAlpha = 1;
    this.targetDistance = CAMERA_CONFIG.DISTANCE;
    this.currentDistance = CAMERA_CONFIG.DISTANCE;
    this.isSprinting = false;
    if (this.camera.fov !== CAMERA_CONFIG.BASE_FOV) {
      this.camera.fov = CAMERA_CONFIG.BASE_FOV;
      this.camera.updateProjectionMatrix();
    }
  }

  handleWheel(e) {
    if (!this.enabled || !this.lookEnabled) return;
    e.preventDefault();

    const zoomIn = e.deltaY < 0;
    const step = 0.65;

    if (zoomIn) {
      const next = this.targetDistance - step;
      this.targetDistance = next < CAMERA_CONFIG.FIRST_PERSON_THRESHOLD ? 0 : next;
    } else {
      if (this.targetDistance < CAMERA_CONFIG.FIRST_PERSON_THRESHOLD) {
        this.targetDistance = 1.25;
      } else {
        this.targetDistance = Math.min(CAMERA_CONFIG.MAX_ZOOM_DISTANCE, this.targetDistance + step);
      }
    }

    playZoomTick(zoomIn);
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
    this.onCanvasClick?.();
    if (!this.lookEnabled) return;
    this.requestLock();
  }

  handleMouseDown(e) {
    if (!this.enabled || !this.lookEnabled) return;
    this.isDragging = true;
    this.lastMouseX = e.clientX;
    this.lastMouseY = e.clientY;
  }

  handleMouseUp() {
    this.isDragging = false;
  }

  handleMouseMove(e) {
    if (!this.enabled || !this.lookEnabled) return;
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

    const minPitch = this.isFirstPerson() ? -0.95 : CAMERA_CONFIG.MIN_PITCH;
    const maxPitch = this.isFirstPerson() ? 1.05 : CAMERA_CONFIG.MAX_PITCH;

    this.yaw -= dx * CAMERA_CONFIG.SENSITIVITY;
    this.pitch = Math.max(minPitch, Math.min(maxPitch, this.pitch + dy * CAMERA_CONFIG.SENSITIVITY));
  }

  /**
   * Memperbarui posisi kamera (First-Person atau 3rd-Person anti-tembus) serta FOV dinamis saat berlari.
   * @param {THREE.Vector3} targetPosition
   * @param {number} [dt=0.016]
   */
  update(targetPosition, dt = 0.016) {
    this.currentDistance += (this.targetDistance - this.currentDistance) * Math.min(1, dt * 12);

    const targetFov = this.isSprinting ? CAMERA_CONFIG.SPRINT_FOV : CAMERA_CONFIG.BASE_FOV;
    if (Math.abs(this.camera.fov - targetFov) > 0.05) {
      this.camera.fov += (targetFov - this.camera.fov) * Math.min(1, dt * 8);
      this.camera.updateProjectionMatrix();
    }

    if (this.isFirstPerson()) {
      const eyeY = targetPosition.y + CAMERA_CONFIG.FIRST_PERSON_EYE_HEIGHT;
      this.camera.position.set(targetPosition.x, eyeY, targetPosition.z);

      const cosPitch = Math.cos(this.pitch);
      const lookX = targetPosition.x - Math.sin(this.yaw) * cosPitch;
      const lookY = eyeY - Math.sin(this.pitch);
      const lookZ = targetPosition.z - Math.cos(this.yaw) * cosPitch;
      this.camera.lookAt(lookX, lookY, lookZ);
      return;
    }

    this.focusPoint.set(
      targetPosition.x,
      targetPosition.y + CAMERA_CONFIG.HEIGHT_OFFSET,
      targetPosition.z
    );

    const cosPitch = Math.cos(this.pitch);
    const sinPitch = Math.sin(this.pitch);
    const sinYaw = Math.sin(this.yaw);
    const cosYaw = Math.cos(this.yaw);

    const activeDist = Math.max(CAMERA_CONFIG.MIN_DISTANCE, this.currentDistance);
    this.idealOffset.set(
      activeDist * cosPitch * sinYaw,
      activeDist * sinPitch,
      activeDist * cosPitch * cosYaw
    );

    let finalDistance = activeDist;
    this.rayDir.copy(this.idealOffset).normalize();

    if (this.occluders.length > 0) {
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
      this.raycaster.far = activeDist;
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
    this.domElement.removeEventListener('wheel', this.onWheel);
  }
}
