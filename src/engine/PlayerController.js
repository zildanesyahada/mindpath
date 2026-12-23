import * as THREE from 'three';
import { FBXLoader } from 'three/examples/jsm/loaders/FBXLoader.js';
import { BUILDING, PLAYER_CONFIG, SPAWN_POINT, ZONES } from '../config/constants.js';
import { playFootstep } from '../systems/soundEffects.js';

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
      right: false,
      sprint: false
    };
    this.analog = { x: 0, y: 0, sprint: false };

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
    this.idlePhase = 0;
    this.walkBlend = 0;
    this.sprintBlend = 0;
    this.velX = 0;
    this.velZ = 0;
    this.turnBank = 0;
    this.lastFootstepSign = 0;
    this.surface = 'tile';
    this.isFirstPerson = false;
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
        this.characterModel.visible = !this.isFirstPerson;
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
          this.updateCharacterAnimation(0.016, 0, 0, 0);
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
    const hips = findBone(['hips', 'pelvis'], []);
    const spine = findBone(['spine', 'spine1'], ['2', 'neck', 'head']);
    const chest = findBone(['spine2', 'chest', 'upperchest'], []);
    const head = findBone(['head'], ['top', 'end']);

    if (!leftArm && !rightArm && !leftUpLeg && !rightUpLeg) {
      this.rig = null;
      return;
    }

    root.updateMatrixWorld(true);
    this.group.updateMatrixWorld(true);

    const groupWorldQuat = new THREE.Quaternion();
    this.group.getWorldQuaternion(groupWorldQuat);
    const groupRightWorld = new THREE.Vector3(1, 0, 0).applyQuaternion(groupWorldQuat).normalize();
    const groupUpWorld = new THREE.Vector3(0, 1, 0).applyQuaternion(groupWorldQuat).normalize();
    const groupForwardWorld = new THREE.Vector3(0, 0, -1).applyQuaternion(groupWorldQuat).normalize();

    const getParentAxis = (bone, worldAxis, fallback) => {
      if (!bone || !bone.parent) return fallback.clone();
      const pWorldQuat = new THREE.Quaternion();
      bone.parent.getWorldQuaternion(pWorldQuat);
      return worldAxis.clone().applyQuaternion(pWorldQuat.invert()).normalize();
    };
    const getParentRightAxis = (bone) => getParentAxis(bone, groupRightWorld, new THREE.Vector3(1, 0, 0));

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
        parentRightAxis: getParentRightAxis(bone),
        parentUpAxis: getParentAxis(bone, groupUpWorld, new THREE.Vector3(0, 1, 0)),
        parentForwardAxis: getParentAxis(bone, groupForwardWorld, new THREE.Vector3(0, 0, -1))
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
      hips: makeLimbEntry(hips),
      spine: makeLimbEntry(spine),
      chest: makeLimbEntry(chest),
      head: makeLimbEntry(head),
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

  updateCharacterAnimation(dt, speedRatio = 0, sprintBlend = 0, turnDelta = 0) {
    if (this.mixer) {
      const rate = speedRatio > 0.05 ? 0.9 + sprintBlend * 0.75 : 0.28;
      this.mixer.update(dt * rate);
      return;
    }

    const clampedRatio = Math.max(0, Math.min(1, speedRatio));
    this.walkBlend += (clampedRatio - this.walkBlend) * Math.min(1, dt * 11);
    const idleBlend = Math.max(0, 1 - this.walkBlend);

    this.idlePhase += dt * 1.9;

    const cadence = 7.6 + sprintBlend * 5.2;
    if (this.walkBlend > 0.02) {
      this.walkPhase += dt * cadence * Math.max(0.45, this.walkBlend);
    }

    // Trigger SFX langkah kaki pada tiap ayunan kaki saat bergerak (hanya jika tidak diam)
    if (clampedRatio > 0.25) {
      const stepWave = Math.sin(this.walkPhase);
      const stepSign = stepWave >= 0 ? 1 : -1;
      if (this.lastFootstepSign !== 0 && stepSign !== this.lastFootstepSign) {
        playFootstep(sprintBlend > 0.5, this.surface);
      }
      this.lastFootstepSign = stepSign;
    } else {
      this.lastFootstepSign = 0;
    }

    const targetBank = Math.max(-0.22, Math.min(0.22, turnDelta * 0.35)) * (0.4 + 0.6 * sprintBlend);
    this.turnBank += (targetBank - this.turnBank) * Math.min(1, dt * 8);

    const swing = Math.sin(this.walkPhase) * this.walkBlend;
    const armAmp = 0.46 + sprintBlend * 0.38;
    const legAmp = 0.50 + sprintBlend * 0.38;
    const kneeAmp = 0.44 + sprintBlend * 0.48;
    const foreArmBase = sprintBlend * 0.62;

    const breath = Math.sin(this.idlePhase);
    const weightShift = Math.sin(this.idlePhase * 0.55);
    const lookDrift = Math.sin(this.idlePhase * 0.42);

    if (this.rig) {
      const {
        hips,
        spine,
        chest,
        head,
        leftArm,
        rightArm,
        leftForeArm,
        rightForeArm,
        leftUpLeg,
        rightUpLeg,
        leftLeg,
        rightLeg
      } = this.rig;
      const q1 = new THREE.Quaternion();
      const q2 = new THREE.Quaternion();
      const q3 = new THREE.Quaternion();
      const qTarget = new THREE.Quaternion();
      const slerpAlpha = Math.min(1, dt * 15);

      const applyBoneAngles = (entry, pitch = 0, yaw = 0, roll = 0) => {
        if (!entry) return;
        qTarget.copy(entry.idleQuat);
        if (Math.abs(pitch) > 1e-4) {
          q1.setFromAxisAngle(entry.parentRightAxis, pitch);
          qTarget.premultiply(q1);
        }
        if (Math.abs(yaw) > 1e-4) {
          q2.setFromAxisAngle(entry.parentUpAxis, yaw);
          qTarget.premultiply(q2);
        }
        if (Math.abs(roll) > 1e-4) {
          q3.setFromAxisAngle(entry.parentForwardAxis, roll);
          qTarget.premultiply(q3);
        }
        entry.bone.quaternion.slerp(qTarget, slerpAlpha);
      };

      // Torso: condong ke depan saat berlari + counter-twist + pernapasan hidup saat idle
      const forwardLean = -(0.04 + sprintBlend * 0.19) * this.walkBlend;
      const torsoBreath = breath * 0.028 * idleBlend;
      const counterTwist = -swing * (0.09 + sprintBlend * 0.07);

      applyBoneAngles(
        hips,
        0,
        weightShift * 0.035 * idleBlend + swing * 0.05,
        weightShift * 0.02 * idleBlend + this.turnBank * 0.45
      );
      applyBoneAngles(
        spine,
        forwardLean * 0.6 + torsoBreath,
        counterTwist * 0.5,
        this.turnBank * 0.55
      );
      applyBoneAngles(
        chest,
        forwardLean * 0.4 + torsoBreath * 0.8,
        counterTwist * 0.5,
        0
      );
      applyBoneAngles(
        head,
        -forwardLean * 0.55 + breath * 0.018 * idleBlend,
        lookDrift * 0.09 * idleBlend - counterTwist * 0.35,
        0
      );

      // Lengan & siku (ayunan dinamis + idle sway lembut)
      const idleArmSway = breath * 0.035 * idleBlend;
      applyBoneAngles(leftArm, swing * armAmp + idleArmSway, 0, -0.03 * idleBlend);
      applyBoneAngles(rightArm, -swing * armAmp - idleArmSway, 0, 0.03 * idleBlend);
      applyBoneAngles(leftForeArm, foreArmBase * this.walkBlend + Math.max(0, swing) * (0.24 + sprintBlend * 0.36), 0, 0);
      applyBoneAngles(rightForeArm, foreArmBase * this.walkBlend + Math.max(0, -swing) * (0.24 + sprintBlend * 0.36), 0, 0);

      // Paha & lutut
      applyBoneAngles(leftUpLeg, -swing * legAmp, 0, 0);
      applyBoneAngles(rightUpLeg, swing * legAmp, 0, 0);
      applyBoneAngles(leftLeg, -Math.max(0, swing) * kneeAmp, 0, 0);
      applyBoneAngles(rightLeg, -Math.max(0, -swing) * kneeAmp, 0, 0);
    }

    if (this.characterModel) {
      const walkBob = Math.abs(Math.sin(this.walkPhase)) * (0.028 + sprintBlend * 0.034) * this.walkBlend;
      const idleRise = (breath * 0.5 + 0.5) * 0.008 * idleBlend;
      this.characterModel.position.y = this.characterBaseY + walkBob + idleRise;
    }
  }

  setAnalogInput(rightX, forwardY, sprint = false) {
    this.analog.x = Math.max(-1, Math.min(1, Number(rightX) || 0));
    this.analog.y = Math.max(-1, Math.min(1, Number(forwardY) || 0));
    this.analog.sprint = Boolean(sprint);
  }

  setSurface(surface) {
    this.surface = surface === 'wood' ? 'wood' : 'tile';
  }

  setFirstPersonMode(isFP) {
    const next = Boolean(isFP);
    if (this.isFirstPerson === next) return;
    this.isFirstPerson = next;
    if (this.characterModel) {
      this.characterModel.visible = !next;
    }
    if (this.placeholderMesh && !this.characterModel) {
      this.placeholderMesh.visible = !next;
    }
  }

  getMovementState() {
    const speed = Math.hypot(this.velX, this.velZ);
    const isMoving = speed > 0.15;
    const isSprinting = isMoving && this.keys.sprint && speed > PLAYER_CONFIG.WALK_SPEED + 0.6;
    const speedRatio = Math.min(1, speed / PLAYER_CONFIG.RUN_SPEED);
    return { isMoving, isSprinting, speedRatio };
  }

  setEnabled(enabled) {
    this.enabled = Boolean(enabled);
    if (!this.enabled) {
      this.keys.forward = false;
      this.keys.backward = false;
      this.keys.left = false;
      this.keys.right = false;
      this.keys.sprint = false;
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
      case 'ShiftLeft':
      case 'ShiftRight':
        this.keys.sprint = true;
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
      case 'ShiftLeft':
      case 'ShiftRight':
        this.keys.sprint = false;
        break;
    }
  }

  /**
   * Memperbarui posisi, momentum berjalan/berlari (Shift), rotasi, dan elevasi lantai pemain setiap frame.
   * @param {number} dt - Delta time (detik)
   * @param {number} cameraYaw - Sudut yaw kamera aktif (radian)
   */
  update(dt, cameraYaw) {
    let targetVelX = 0;
    let targetVelZ = 0;

    if (this.enabled) {
      const keyForward = (this.keys.forward ? 1 : 0) - (this.keys.backward ? 1 : 0);
      const keyRight = (this.keys.right ? 1 : 0) - (this.keys.left ? 1 : 0);
      const useAnalog = Math.hypot(this.analog.x, this.analog.y) > 0.08;
      const inputForward = useAnalog ? this.analog.y : keyForward;
      const inputRight = useAnalog ? this.analog.x : keyRight;
      const hasInput = Math.hypot(inputForward, inputRight) > 0.05;

      if (hasInput) {
        const len = Math.hypot(inputForward, inputRight);
        const mag = Math.min(1, len);
        const nf = inputForward / len;
        const nr = inputRight / len;

        const forwardX = -Math.sin(cameraYaw);
        const forwardZ = -Math.cos(cameraYaw);
        const rightX = Math.cos(cameraYaw);
        const rightZ = -Math.sin(cameraYaw);

        const moveX = forwardX * nf + rightX * nr;
        const moveZ = forwardZ * nf + rightZ * nr;

        const isSprintActive = this.keys.sprint || (useAnalog && this.analog.sprint);
        const targetSpeed = (isSprintActive ? PLAYER_CONFIG.RUN_SPEED : PLAYER_CONFIG.WALK_SPEED) * mag;
        targetVelX = moveX * targetSpeed;
        targetVelZ = moveZ * targetSpeed;
      }
    }

    const hasTargetVel = targetVelX !== 0 || targetVelZ !== 0;
    const accelRate = hasTargetVel ? PLAYER_CONFIG.ACCELERATION : PLAYER_CONFIG.DECELERATION;
    const blend = Math.min(1, accelRate * dt);
    this.velX += (targetVelX - this.velX) * blend;
    this.velZ += (targetVelZ - this.velZ) * blend;

    const currentSpeed = Math.hypot(this.velX, this.velZ);
    if (currentSpeed < 0.03 && !hasTargetVel) {
      this.velX = 0;
      this.velZ = 0;
    }

    const isSprintInput = this.keys.sprint || (Math.hypot(this.analog.x, this.analog.y) > 0.08 && this.analog.sprint);
    const targetSprint = hasTargetVel && isSprintInput ? 1 : 0;
    this.sprintBlend += (targetSprint - this.sprintBlend) * Math.min(1, dt * 8);

    let turnDelta = 0;
    if (currentSpeed > 0.08) {
      const prevX = this.group.position.x;
      const prevZ = this.group.position.z;
      const nextX = prevX + this.velX * dt;
      const nextZ = prevZ + this.velZ * dt;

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

      const clampedZ = Math.max(BUILDING.MIN_Z + r, Math.min(maxAllowedZ, resolved.z));
      let finalX = clampedX;
      if (clampedZ > BUILDING.MAX_Z - r) {
        finalX = Math.max(southWingMinX, Math.min(southWingMaxX, clampedX));
      }

      this.group.position.x = finalX;
      this.group.position.z = clampedZ;

      const targetYaw = this.isFirstPerson ? cameraYaw : Math.atan2(-this.velX, -this.velZ);
      let diff = targetYaw - this.group.rotation.y;
      while (diff > Math.PI) diff -= Math.PI * 2;
      while (diff < -Math.PI) diff += Math.PI * 2;
      turnDelta = diff;
      this.group.rotation.y += diff * Math.min(1, PLAYER_CONFIG.TURN_SPEED * dt);
    } else if (this.isFirstPerson && this.enabled) {
      let diff = cameraYaw - this.group.rotation.y;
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

    const walkRatio = Math.min(1, currentSpeed / PLAYER_CONFIG.WALK_SPEED);
    this.updateCharacterAnimation(dt, walkRatio, this.sprintBlend, turnDelta);
  }

  getActiveFloor() {
    return this.collisionSystem.getActiveFloor(this.group.position.y);
  }

  reset() {
    this.keys.forward = false;
    this.keys.backward = false;
    this.keys.left = false;
    this.keys.right = false;
    this.keys.sprint = false;
    this.velX = 0;
    this.velZ = 0;
    this.sprintBlend = 0;
    this.walkBlend = 0;
    this.turnBank = 0;
    this.lastFootstepSign = 0;
    this.group.position.set(SPAWN_POINT.x, SPAWN_POINT.y, SPAWN_POINT.z);
    this.group.rotation.y = SPAWN_POINT.yaw;
  }

  dispose() {
    window.removeEventListener('keydown', this.onKeyDown);
    window.removeEventListener('keyup', this.onKeyUp);
  }
}
