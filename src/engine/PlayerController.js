import * as THREE from 'three';
import { FBXLoader } from 'three/examples/jsm/loaders/FBXLoader.js';
import { BUILDING, PLAYER_CONFIG, SPAWN_POINT, ZONES } from '../config/constants.js';

const CHARACTER_MODEL_URL = '/models/character/source/Wolf3D_readyplayerme_male_01.fbx';
const CHARACTER_TEX_DIR = '/models/character/textures/';
const CHARACTER_DIFFUSE_URL = '/models/character/textures/Wolf3D_Avatar_DIFFUSE.jpeg';
const CHARACTER_NORMAL_URL = '/models/character/textures/Wolf3D_Avatar_NORMAL.jpeg';

/**
 * Kontroler Pemain 3rd-Person (Model 3D Karakter Wolf3D + Animasi Jalan)
 * - Kontrol WASD / Arrow Keys relatif terhadap arah kamera
 * - Terintegrasi dengan CollisionSystem (lantai terpisah & ramp tangga) + Hard Boundary Clamp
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

    this.group = new THREE.Group();
    this.group.position.set(SPAWN_POINT.x, SPAWN_POINT.y, SPAWN_POINT.z);
    this.group.rotation.y = SPAWN_POINT.yaw;
    this.scene.add(this.group);

    this.placeholderMesh = this.createPlaceholderMesh();
    this.group.add(this.placeholderMesh);

    this.characterModel = null;
    this.characterBaseY = 0;
    this.mixer = null;
    this.walkPhase = 0;
    this.walkBlend = 0;
    this.rig = null;

    this.loadCharacterModel();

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

  loadCharacterModel() {
    const fbxLoader = new FBXLoader();
    fbxLoader.setResourcePath(CHARACTER_TEX_DIR);

    const texLoader = new THREE.TextureLoader();
    const diffuseTex = texLoader.load(CHARACTER_DIFFUSE_URL);
    diffuseTex.colorSpace = THREE.SRGBColorSpace;
    const normalTex = texLoader.load(CHARACTER_NORMAL_URL);

    fbxLoader.load(
      CHARACTER_MODEL_URL,
      (fbx) => {
        // Hadap ke -Z lokal (sesuai arah hadap kontroler WASD & kamera 3rd-person)
        fbx.rotation.y = Math.PI;
        fbx.updateMatrixWorld(true);

        const rawBox = new THREE.Box3().setFromObject(fbx);
        const rawHeight = rawBox.max.y - rawBox.min.y;
        const targetHeight = Math.min(1.75, PLAYER_CONFIG.HEIGHT);
        if (rawHeight > 0.001) {
          fbx.scale.setScalar(targetHeight / rawHeight);
        }

        fbx.updateMatrixWorld(true);
        const scaledBox = new THREE.Box3().setFromObject(fbx);
        this.characterBaseY = -scaledBox.min.y;
        fbx.position.y = this.characterBaseY;

        fbx.traverse((child) => {
          if (!child.isMesh) return;
          child.visible = true;
          child.frustumCulled = false;
          child.castShadow = true;
          child.receiveShadow = true;

          const applyMat = (mat) => {
            if (!mat) return mat;
            mat.transparent = false;
            mat.opacity = 1;
            mat.side = THREE.DoubleSide;
            if (!mat.map) {
              mat.map = diffuseTex;
              if (mat.color) mat.color.setHex(0xffffff);
            } else {
              mat.map.colorSpace = THREE.SRGBColorSpace;
            }
            if (!mat.normalMap) {
              mat.normalMap = normalTex;
            }
            if (typeof mat.metalness === 'number') {
              mat.metalness = Math.min(mat.metalness, 0.1);
            }
            if (typeof mat.roughness === 'number') {
              mat.roughness = Math.max(mat.roughness, 0.65);
            }
            if (typeof mat.shininess === 'number') {
              mat.shininess = 15;
            }
            mat.needsUpdate = true;
            return mat;
          };

          if (Array.isArray(child.material)) {
            child.material = child.material.map((m) => applyMat(m));
          } else if (child.material) {
            child.material = applyMat(child.material);
          }
        });

        this.characterModel = fbx;
        this.group.add(fbx);

        if (this.placeholderMesh) {
          this.placeholderMesh.visible = false;
          this.group.remove(this.placeholderMesh);
        }

        const hasRealAnim =
          Array.isArray(fbx.animations) &&
          fbx.animations.some(
            (clip) => clip.duration > 0.3 && clip.tracks.length > 4 && /walk|run|idle/i.test(clip.name)
          );
        if (hasRealAnim) {
          this.mixer = new THREE.AnimationMixer(fbx);
          this.mixer.clipAction(fbx.animations[0]).play();
        } else {
          this.mixer = null;
          this.setupProceduralRig(fbx);
          this.updateCharacterAnimation(0.016, false);
        }
      },
      undefined,
      (err) => {
        console.error('[PlayerController] Gagal memuat model karakter FBX:', err);
      }
    );
  }

  /**
   * Mendeteksi tulang (bone) utama secara fleksibel dan menghitung rotasi quaternion
   * untuk menurunkan kedua lengan dari T-pose ke pose berdiri santai.
   * @param {THREE.Object3D} root
   */
  setupProceduralRig(root) {
    const boneMap = new Map();
    const detectedBones = [];
    root.traverse((obj) => {
      if (obj.isBone && obj.name) {
        detectedBones.push(obj.name);
        const key = obj.name
          .toLowerCase()
          .replace(/^mixamorig:?/i, '')
          .replace(/^wolf3d_?/i, '')
          .replace(/[^a-z0-9]/g, '');
        boneMap.set(key, obj);
      }
    });

    const findBone = (candidates, exclude = []) => {
      for (const c of candidates) {
        if (boneMap.has(c)) return boneMap.get(c);
      }
      for (const [k, v] of boneMap.entries()) {
        if (exclude.some((ex) => k.includes(ex))) continue;
        if (candidates.some((c) => k.endsWith(c) || k.includes(c))) return v;
      }
      return null;
    };

    const leftArm = findBone(['leftarm', 'upperarml', 'arml'], ['fore', 'shoulder', 'hand']);
    const rightArm = findBone(['rightarm', 'upperarmr', 'armr'], ['fore', 'shoulder', 'hand']);
    const leftForeArm = findBone(['leftforearm', 'lowerarml', 'forearml'], ['hand']);
    const rightForeArm = findBone(['rightforearm', 'lowerarmr', 'forearmr'], ['hand']);
    const leftUpLeg = findBone(['leftupleg', 'thighl', 'uplegl'], ['foot']);
    const rightUpLeg = findBone(['rightupleg', 'thighr', 'uplegr'], ['foot']);
    const leftLeg = findBone(['leftleg', 'calfl', 'legl'], ['up', 'foot']);
    const rightLeg = findBone(['rightleg', 'calfr', 'legr'], ['up', 'foot']);

    if (!leftArm && !rightArm && !leftUpLeg && !rightUpLeg) {
      this.rig = null;
      return;
    }

    root.updateMatrixWorld(true);
    this.group.updateMatrixWorld(true);

    const groupWorldQuat = new THREE.Quaternion();
    this.group.getWorldQuaternion(groupWorldQuat);
    const groupRightWorld = new THREE.Vector3(1, 0, 0).applyQuaternion(groupWorldQuat).normalize();

    const getParentRightAxis = (bone) => {
      if (!bone || !bone.parent) return new THREE.Vector3(1, 0, 0);
      const pWorldQuat = new THREE.Quaternion();
      bone.parent.getWorldQuaternion(pWorldQuat);
      return groupRightWorld.clone().applyQuaternion(pWorldQuat.invert()).normalize();
    };

    // Hitung quaternion pose santai untuk lengan atas (~75 derajat turun dari T-pose)
    const computeRelaxedArmIdleQuat = (arm, childBone) => {
      if (!arm) return null;
      const restQuat = arm.quaternion.clone();
      if (!childBone || !arm.parent) return restQuat;

      const armPos = arm.getWorldPosition(new THREE.Vector3());
      const childPos = childBone.getWorldPosition(new THREE.Vector3());
      const curWorldDir = childPos.sub(armPos);
      if (curWorldDir.lengthSq() < 1e-6) return restQuat;
      curWorldDir.normalize();

      // Ubah ke ruang lokal karakter (+X kanan, +Y atas, -Z depan)
      const invGroupQuat = groupWorldQuat.clone().invert();
      const curGroupDir = curWorldDir.clone().applyQuaternion(invGroupQuat);
      const outSign = curGroupDir.x >= 0 ? 1 : -1;

      // Target: ~75 derajat ke bawah (-Y), sedikit keluar (+-X) dan sedikit ke depan (-Z)
      const outAngle = THREE.MathUtils.degToRad(15);
      const targetGroupDir = new THREE.Vector3(
        outSign * Math.sin(outAngle),
        -Math.cos(outAngle),
        -0.06
      ).normalize();

      const targetWorldDir = targetGroupDir.applyQuaternion(groupWorldQuat).normalize();
      const deltaWorldQuat = new THREE.Quaternion().setFromUnitVectors(curWorldDir, targetWorldDir);

      const armWorldQuat = new THREE.Quaternion();
      arm.getWorldQuaternion(armWorldQuat);
      const targetWorldQuat = deltaWorldQuat.multiply(armWorldQuat);

      const parentWorldQuat = new THREE.Quaternion();
      arm.parent.getWorldQuaternion(parentWorldQuat);
      return parentWorldQuat.invert().multiply(targetWorldQuat);
    };

    const makeLimbEntry = (bone, idleQuat) => {
      if (!bone) return null;
      return {
        bone,
        restQuat: bone.quaternion.clone(),
        idleQuat: idleQuat || bone.quaternion.clone(),
        parentRightAxis: getParentRightAxis(bone)
      };
    };

    const leftArmIdle = computeRelaxedArmIdleQuat(leftArm, leftForeArm || leftArm?.children?.[0]);
    const rightArmIdle = computeRelaxedArmIdleQuat(rightArm, rightForeArm || rightArm?.children?.[0]);

    // Tekukan siku natural ~12 derajat ke depan pada pose berdiri
    const bendQuatL = leftForeArm
      ? new THREE.Quaternion().setFromAxisAngle(getParentRightAxis(leftForeArm), THREE.MathUtils.degToRad(12))
      : null;
    const bendQuatR = rightForeArm
      ? new THREE.Quaternion().setFromAxisAngle(getParentRightAxis(rightForeArm), THREE.MathUtils.degToRad(12))
      : null;

    this.rig = {
      detectedBones,
      leftArm: makeLimbEntry(leftArm, leftArmIdle),
      rightArm: makeLimbEntry(rightArm, rightArmIdle),
      leftForeArm: makeLimbEntry(
        leftForeArm,
        leftForeArm ? bendQuatL.multiply(leftForeArm.quaternion.clone()) : null
      ),
      rightForeArm: makeLimbEntry(
        rightForeArm,
        rightForeArm ? bendQuatR.multiply(rightForeArm.quaternion.clone()) : null
      ),
      leftUpLeg: makeLimbEntry(leftUpLeg),
      rightUpLeg: makeLimbEntry(rightUpLeg),
      leftLeg: makeLimbEntry(leftLeg),
      rightLeg: makeLimbEntry(rightLeg)
    };
  }

  updateCharacterAnimation(dt, isMoving) {
    if (this.mixer) {
      this.mixer.update(isMoving ? dt : dt * 0.25);
      return;
    }

    const targetBlend = isMoving ? 1 : 0;
    this.walkBlend += (targetBlend - this.walkBlend) * Math.min(1, dt * 10);
    if (this.walkBlend > 0.01) {
      this.walkPhase += dt * 8.5;
    }

    const swing = Math.sin(this.walkPhase) * this.walkBlend;

    if (this.rig) {
      const { leftArm, rightArm, leftForeArm, rightForeArm, leftUpLeg, rightUpLeg, leftLeg, rightLeg } = this.rig;
      const qSwing = new THREE.Quaternion();
      const qTarget = new THREE.Quaternion();
      const slerpAlpha = Math.min(1, dt * 14);

      const applySwing = (entry, angle) => {
        if (!entry) return;
        if (this.walkBlend > 0.01) {
          qSwing.setFromAxisAngle(entry.parentRightAxis, angle);
          qTarget.copy(qSwing).multiply(entry.idleQuat);
          entry.bone.quaternion.slerp(qTarget, slerpAlpha);
        } else {
          entry.bone.quaternion.slerp(entry.idleQuat, slerpAlpha);
        }
      };

      applySwing(leftArm, swing * 0.42);
      applySwing(rightArm, -swing * 0.42);
      applySwing(leftForeArm, Math.max(0, swing) * 0.22);
      applySwing(rightForeArm, Math.max(0, -swing) * 0.22);
      applySwing(leftUpLeg, -swing * 0.48);
      applySwing(rightUpLeg, swing * 0.48);
      applySwing(leftLeg, -Math.max(0, swing) * 0.42);
      applySwing(rightLeg, -Math.max(0, -swing) * 0.42);
    }

    if (this.characterModel) {
      const bobAmp = this.rig ? 0.03 : 0.055;
      this.characterModel.position.y = this.characterBaseY + Math.abs(Math.sin(this.walkPhase)) * bobAmp * this.walkBlend;
    }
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
    if (!this.enabled) {
      this.updateCharacterAnimation(dt, false);
      return;
    }
    const inputForward = (this.keys.forward ? 1 : 0) - (this.keys.backward ? 1 : 0);
    const inputRight = (this.keys.right ? 1 : 0) - (this.keys.left ? 1 : 0);
    const isMoving = inputForward !== 0 || inputRight !== 0;

    if (isMoving) {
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

      // Lapisan pengaman ke-2: Hard Boundary Clamp terhadap batas dalam gedung
      const r = PLAYER_CONFIG.RADIUS;
      const clampedX = Math.max(BUILDING.MIN_X + r, Math.min(BUILDING.MAX_X - r, resolved.x));
      const southWingMinX = ZONES.LEFT_END_X + BUILDING.WALL_THICKNESS + r;
      const southWingMaxX = ZONES.RIGHT_START_X - BUILDING.WALL_THICKNESS - r;
      const inSouthWingX = clampedX >= southWingMinX && clampedX <= southWingMaxX;
      const maxAllowedZ = inSouthWingX ? ZONES.FACILITY_MAX_Z - r : BUILDING.MAX_Z - r;

      let clampedZ = Math.max(BUILDING.MIN_Z + r, Math.min(maxAllowedZ, resolved.z));
      let finalX = clampedX;
      if (clampedZ > BUILDING.MAX_Z - r) {
        finalX = Math.max(southWingMinX, Math.min(southWingMaxX, clampedX));
      }

      this.group.position.x = finalX;
      this.group.position.z = clampedZ;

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

    this.updateCharacterAnimation(dt, isMoving);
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
