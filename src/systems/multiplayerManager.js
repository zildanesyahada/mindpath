import * as THREE from 'three';
import { FBXLoader } from 'three/examples/jsm/loaders/FBXLoader.js';
import * as SkeletonUtils from 'three/examples/jsm/utils/SkeletonUtils.js';
import {
  publishPlayerPresence,
  removePlayerPresence,
  subscribePlayersPresence
} from './firestoreClient.js';

const CHARACTER_MODEL_URL = '/models/character/source/Wolf3D_readyplayerme_male_01.fbx';
const CHARACTER_TEX_DIR = '/models/character/textures/';
const CHARACTER_DIFFUSE_URL = '/models/character/textures/Wolf3D_Avatar_DIFFUSE.jpeg';
const CHARACTER_NORMAL_URL = '/models/character/textures/Wolf3D_Avatar_NORMAL.jpeg';

let sharedAvatarTemplatePromise = null;

function getSharedAvatarTemplate() {
  if (!sharedAvatarTemplatePromise) {
    sharedAvatarTemplatePromise = new Promise((resolve) => {
      const fbxLoader = new FBXLoader();
      fbxLoader.setResourcePath(CHARACTER_TEX_DIR);

      const texLoader = new THREE.TextureLoader();
      const diffuseTex = texLoader.load(CHARACTER_DIFFUSE_URL);
      diffuseTex.colorSpace = THREE.SRGBColorSpace;
      const normalTex = texLoader.load(CHARACTER_NORMAL_URL);

      fbxLoader.load(
        CHARACTER_MODEL_URL,
        (fbx) => {
          fbx.rotation.y = Math.PI;
          fbx.updateMatrixWorld(true);

          const rawBox = new THREE.Box3().setFromObject(fbx);
          const rawHeight = rawBox.max.y - rawBox.min.y;
          if (rawHeight > 0.001) {
            fbx.scale.setScalar(1.75 / rawHeight);
          }

          fbx.updateMatrixWorld(true);
          const scaledBox = new THREE.Box3().setFromObject(fbx);
          const baseY = -scaledBox.min.y;
          fbx.position.y = baseY;

          fbx.traverse((child) => {
            if (!child.isMesh) return;
            child.visible = true;
            child.frustumCulled = true;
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

          resolve({ template: fbx, baseY });
        },
        undefined,
        () => resolve(null)
      );
    });
  }
  return sharedAvatarTemplatePromise;
}

function setupRemoteRig(model, rootGroup) {
  const boneMap = new Map();
  model.traverse((obj) => {
    if (obj.isBone && obj.name) {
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

  if (!leftArm && !rightArm && !leftUpLeg && !rightUpLeg) return null;

  model.updateMatrixWorld(true);
  rootGroup.updateMatrixWorld(true);

  const groupWorldQuat = new THREE.Quaternion();
  rootGroup.getWorldQuaternion(groupWorldQuat);
  const groupRightWorld = new THREE.Vector3(1, 0, 0).applyQuaternion(groupWorldQuat).normalize();

  const getParentRightAxis = (bone) => {
    if (!bone || !bone.parent) return new THREE.Vector3(1, 0, 0);
    const pWorldQuat = new THREE.Quaternion();
    bone.parent.getWorldQuaternion(pWorldQuat);
    return groupRightWorld.clone().applyQuaternion(pWorldQuat.invert()).normalize();
  };

  const computeRelaxedArmIdleQuat = (arm, childBone) => {
    if (!arm) return null;
    const restQuat = arm.quaternion.clone();
    if (!childBone || !arm.parent) return restQuat;

    const armPos = arm.getWorldPosition(new THREE.Vector3());
    const childPos = childBone.getWorldPosition(new THREE.Vector3());
    const curWorldDir = childPos.sub(armPos);
    if (curWorldDir.lengthSq() < 1e-6) return restQuat;
    curWorldDir.normalize();

    const invGroupQuat = groupWorldQuat.clone().invert();
    const curGroupDir = curWorldDir.clone().applyQuaternion(invGroupQuat);
    const outSign = curGroupDir.x >= 0 ? 1 : -1;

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

  const makeEntry = (bone, idleQuat) =>
    bone
      ? {
          bone,
          idleQuat: idleQuat || bone.quaternion.clone(),
          parentRightAxis: getParentRightAxis(bone)
        }
      : null;

  const leftArmIdle = computeRelaxedArmIdleQuat(leftArm, leftForeArm || leftArm?.children?.[0]);
  const rightArmIdle = computeRelaxedArmIdleQuat(rightArm, rightForeArm || rightArm?.children?.[0]);

  const bendL = leftForeArm
    ? new THREE.Quaternion().setFromAxisAngle(getParentRightAxis(leftForeArm), THREE.MathUtils.degToRad(12))
    : null;
  const bendR = rightForeArm
    ? new THREE.Quaternion().setFromAxisAngle(getParentRightAxis(rightForeArm), THREE.MathUtils.degToRad(12))
    : null;

  return {
    leftArm: makeEntry(leftArm, leftArmIdle),
    rightArm: makeEntry(rightArm, rightArmIdle),
    leftForeArm: makeEntry(leftForeArm, leftForeArm ? bendL.multiply(leftForeArm.quaternion.clone()) : null),
    rightForeArm: makeEntry(rightForeArm, rightForeArm ? bendR.multiply(rightForeArm.quaternion.clone()) : null),
    leftUpLeg: makeEntry(leftUpLeg),
    rightUpLeg: makeEntry(rightUpLeg),
    leftLeg: makeEntry(leftLeg),
    rightLeg: makeEntry(rightLeg)
  };
}

function lerpAngle(current, target, alpha) {
  let diff = ((target - current + Math.PI) % (Math.PI * 2)) - Math.PI;
  if (diff < -Math.PI) diff += Math.PI * 2;
  return current + diff * alpha;
}

function createNameplateSprite(name, school) {
  const canvas = document.createElement('canvas');
  canvas.width = 512;
  canvas.height = 128;
  const ctx = canvas.getContext('2d');

  ctx.clearRect(0, 0, canvas.width, canvas.height);

  const padX = 24;
  ctx.fillStyle = 'rgba(18, 27, 46, 0.86)';
  ctx.strokeStyle = 'rgba(212, 188, 140, 0.85)';
  ctx.lineWidth = 4;
  ctx.beginPath();
  ctx.roundRect(padX, 14, canvas.width - padX * 2, 100, 24);
  ctx.fill();
  ctx.stroke();

  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  ctx.fillStyle = '#FFFFFF';
  ctx.font = 'bold 34px "Segoe UI", system-ui, sans-serif';
  ctx.fillText(String(name || 'Pemain').slice(0, 24), canvas.width / 2, 50);

  ctx.fillStyle = '#F0DFB8';
  ctx.font = '600 22px "Segoe UI", system-ui, sans-serif';
  ctx.fillText(String(school || 'Umum').slice(0, 32), canvas.width / 2, 88);

  const tex = new THREE.CanvasTexture(canvas);
  tex.colorSpace = THREE.SRGBColorSpace;
  const mat = new THREE.SpriteMaterial({ map: tex, transparent: true, depthTest: false });
  const sprite = new THREE.Sprite(mat);
  sprite.scale.set(1.85, 0.46, 1);
  sprite.renderOrder = 20;
  return sprite;
}

function createChatBubbleSprite(text) {
  const canvas = document.createElement('canvas');
  canvas.width = 640;
  canvas.height = 192;
  const ctx = canvas.getContext('2d');

  ctx.clearRect(0, 0, canvas.width, canvas.height);

  ctx.font = '600 28px "Segoe UI", system-ui, sans-serif';
  const words = String(text || '').trim().split(/\s+/);
  const lines = [];
  let line = '';
  const maxWidth = 540;

  for (const word of words) {
    const test = line ? `${line} ${word}` : word;
    if (ctx.measureText(test).width > maxWidth && line) {
      lines.push(line);
      line = word;
      if (lines.length >= 2) break;
    } else {
      line = test;
    }
  }
  if (line && lines.length < 2) {
    lines.push(line);
  }
  if (lines.length === 0) lines.push('...');

  const bubbleH = lines.length > 1 ? 124 : 88;
  const bubbleY = 148 - bubbleH;

  ctx.fillStyle = 'rgba(255, 255, 255, 0.96)';
  ctx.strokeStyle = '#2563EB';
  ctx.lineWidth = 5;
  ctx.beginPath();
  ctx.roundRect(30, bubbleY, canvas.width - 60, bubbleH, 26);
  ctx.fill();
  ctx.stroke();

  ctx.beginPath();
  ctx.moveTo(canvas.width / 2 - 16, bubbleY + bubbleH - 2);
  ctx.lineTo(canvas.width / 2, bubbleY + bubbleH + 22);
  ctx.lineTo(canvas.width / 2 + 16, bubbleY + bubbleH - 2);
  ctx.closePath();
  ctx.fill();
  ctx.stroke();

  ctx.fillStyle = '#0F172A';
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  if (lines.length === 1) {
    ctx.fillText(lines[0], canvas.width / 2, bubbleY + bubbleH / 2);
  } else {
    ctx.fillText(lines[0], canvas.width / 2, bubbleY + bubbleH * 0.34);
    ctx.fillText(lines[1], canvas.width / 2, bubbleY + bubbleH * 0.68);
  }

  const tex = new THREE.CanvasTexture(canvas);
  tex.colorSpace = THREE.SRGBColorSpace;
  const mat = new THREE.SpriteMaterial({ map: tex, transparent: true, depthTest: false });
  const sprite = new THREE.Sprite(mat);
  sprite.scale.set(2.55, 0.76, 1);
  sprite.renderOrder = 25;
  return sprite;
}

function disposeSprite(sprite) {
  if (!sprite) return;
  if (sprite.parent) sprite.parent.remove(sprite);
  if (sprite.material?.map) sprite.material.map.dispose();
  if (sprite.material) sprite.material.dispose();
}

function createRemoteAvatarContainer(displayName, schoolOrigin) {
  const root = new THREE.Group();

  // Placeholder kapsul ringan selama model Wolf3D belum selesai di-clone
  const placeholder = new THREE.Group();
  const body = new THREE.Mesh(
    new THREE.CapsuleGeometry(0.26, 0.65, 6, 10),
    new THREE.MeshStandardMaterial({ color: 0x2563eb, roughness: 0.5 })
  );
  body.position.y = 0.7;
  placeholder.add(body);
  root.add(placeholder);

  const nameplate = createNameplateSprite(displayName, schoolOrigin);
  nameplate.position.set(0, 2.08, 0);
  root.add(nameplate);

  return { root, placeholder, nameplate, model: null, baseY: 0, rig: null };
}

/**
 * Mengelola sinkronisasi multiplayer real-time via Firestore (`players/{uid}`),
 * menggunakan model karakter yang sama (Wolf3D_readyplayerme_male_01.fbx) + animasi prosedural,
 * serta dioptimalkan agar bebas lag (throttling 300ms, shared template, reusable quaternions).
 */
export class MultiplayerManager {
  constructor(scene, playerController) {
    this.scene = scene;
    this.playerController = playerController;

    this.remoteGroup = new THREE.Group();
    this.remoteGroup.name = 'RemotePlayersGroup';
    this.scene.add(this.remoteGroup);

    /** @type {Map<string, object>} */
    this.remotePlayers = new Map();
    this.unsubPlayers = null;

    this.active = false;
    this.localUid = '';
    this.localName = '';
    this.localSchool = 'Umum';
    this.localChatText = '';
    this.localChatSeq = 0;
    this.localBubbleSprite = null;
    this.localBubbleTimer = 0;

    this.syncTimer = 0;
    this.heartbeatTimer = 0;
    this.lastSentX = null;
    this.lastSentZ = null;
    this.lastSentYaw = null;
    this.lastSentMoving = false;
    this.inFlightSync = false;

    // Reusable quaternions agar zero-allocation di animation loop
    this._qSwing = new THREE.Quaternion();
    this._qTarget = new THREE.Quaternion();

    this.onBeforeUnload = () => {
      if (this.localUid) {
        removePlayerPresence(this.localUid);
      }
    };
    window.addEventListener('beforeunload', this.onBeforeUnload);
  }

  start({ uid, displayName, schoolOrigin }) {
    if (!uid) return;
    this.stop();

    this.active = true;
    this.localUid = uid;
    this.localName = displayName || 'Siswa';
    this.localSchool = schoolOrigin || 'Umum';
    this.syncTimer = 0;
    this.heartbeatTimer = 0;
    this.lastSentX = null;

    // Pre-warm template model karakter agar langsung tersedia
    getSharedAvatarTemplate();

    this.unsubPlayers = subscribePlayersPresence((playersList) => {
      this.reconcileRemotePlayers(playersList);
    });

    this.pushLocalPresenceNow(false, false);
  }

  stop() {
    if (this.unsubPlayers) {
      this.unsubPlayers();
      this.unsubPlayers = null;
    }
    if (this.localUid) {
      removePlayerPresence(this.localUid);
    }
    this.active = false;
    this.localUid = '';
    this.clearLocalBubble();
    for (const entry of this.remotePlayers.values()) {
      this.disposeRemoteEntry(entry);
    }
    this.remotePlayers.clear();
  }

  getOnlineCount() {
    return (this.active ? 1 : 0) + this.remotePlayers.size;
  }

  showLocalChatBubble(text) {
    const clean = String(text || '').trim().slice(0, 160);
    if (!clean) return;

    this.clearLocalBubble();
    this.localBubbleSprite = createChatBubbleSprite(clean);
    this.localBubbleSprite.position.set(0, 2.38, 0);
    this.playerController.group.add(this.localBubbleSprite);
    this.localBubbleTimer = 6.5;

    this.localChatText = clean;
    this.localChatSeq += 1;
    if (this.active) {
      this.pushLocalPresenceNow(false, false);
    }
  }

  clearLocalBubble() {
    if (this.localBubbleSprite) {
      disposeSprite(this.localBubbleSprite);
      this.localBubbleSprite = null;
    }
    this.localBubbleTimer = 0;
  }

  setRemoteChatBubble(entry, text) {
    if (entry.chatBubble) {
      disposeSprite(entry.chatBubble);
      entry.chatBubble = null;
    }
    const clean = String(text || '').trim();
    if (!clean) return;
    entry.chatBubble = createChatBubbleSprite(clean);
    entry.chatBubble.position.set(0, 2.68, 0);
    entry.avatar.root.add(entry.chatBubble);
    entry.chatBubbleTimer = 6.5;
  }

  attachWolf3DToEntry(entry) {
    getSharedAvatarTemplate().then((res) => {
      if (!res || !this.remotePlayers.has(entry.uid)) return;
      const cloned = SkeletonUtils.clone(res.template);
      cloned.position.y = res.baseY;
      entry.avatar.root.add(cloned);
      entry.avatar.model = cloned;
      entry.avatar.baseY = res.baseY;
      entry.avatar.rig = setupRemoteRig(cloned, entry.avatar.root);

      if (entry.avatar.placeholder) {
        entry.avatar.placeholder.visible = false;
        entry.avatar.root.remove(entry.avatar.placeholder);
        entry.avatar.placeholder = null;
      }
    });
  }

  reconcileRemotePlayers(playersList) {
    const nowMs = Date.now();
    const seenUids = new Set();

    for (const p of playersList) {
      if (!p?.uid || p.uid === this.localUid) continue;

      const lastSeenMs = p.lastSeen?.toMillis ? p.lastSeen.toMillis() : nowMs;
      if (nowMs - lastSeenMs > 90000) continue;

      seenUids.add(p.uid);
      let entry = this.remotePlayers.get(p.uid);

      if (!entry) {
        const avatar = createRemoteAvatarContainer(p.displayName, p.schoolOrigin);
        avatar.root.position.set(p.x ?? -19, p.y ?? 0, p.z ?? 1.5);
        avatar.root.rotation.y = p.yaw ?? 0;
        this.remoteGroup.add(avatar.root);

        entry = {
          uid: p.uid,
          avatar,
          targetPos: new THREE.Vector3(p.x ?? -19, p.y ?? 0, p.z ?? 1.5),
          targetYaw: p.yaw ?? 0,
          isMoving: Boolean(p.isMoving),
          isSprinting: Boolean(p.isSprinting),
          walkPhase: Math.random() * Math.PI * 2,
          walkBlend: 0,
          lastChatSeq: Number(p.chatSeq || 0),
          chatBubble: null,
          chatBubbleTimer: 0
        };
        this.remotePlayers.set(p.uid, entry);
        this.attachWolf3DToEntry(entry);

        if (p.chatText && entry.lastChatSeq > 0) {
          this.setRemoteChatBubble(entry, p.chatText);
        }
      } else {
        entry.targetPos.set(p.x ?? entry.targetPos.x, p.y ?? entry.targetPos.y, p.z ?? entry.targetPos.z);
        entry.targetYaw = p.yaw ?? entry.targetYaw;
        entry.isMoving = Boolean(p.isMoving);
        entry.isSprinting = Boolean(p.isSprinting);

        const nextSeq = Number(p.chatSeq || 0);
        if (nextSeq > entry.lastChatSeq && p.chatText) {
          entry.lastChatSeq = nextSeq;
          this.setRemoteChatBubble(entry, p.chatText);
        }
      }
    }

    for (const [uid, entry] of this.remotePlayers.entries()) {
      if (!seenUids.has(uid)) {
        this.disposeRemoteEntry(entry);
        this.remotePlayers.delete(uid);
      }
    }
  }

  disposeRemoteEntry(entry) {
    if (entry.chatBubble) disposeSprite(entry.chatBubble);
    if (entry.avatar?.nameplate) disposeSprite(entry.avatar.nameplate);
    if (entry.avatar?.root) this.remoteGroup.remove(entry.avatar.root);
  }

  pushLocalPresenceNow(isMoving, isSprinting) {
    if (!this.active || !this.localUid || this.inFlightSync) return;
    const pos = this.playerController.group.position;
    const yaw = this.playerController.group.rotation.y;
    const floor = this.playerController.getActiveFloor();

    this.lastSentX = pos.x;
    this.lastSentZ = pos.z;
    this.lastSentYaw = yaw;
    this.lastSentMoving = isMoving;
    this.syncTimer = 0;
    this.heartbeatTimer = 0;
    this.inFlightSync = true;

    publishPlayerPresence({
      displayName: this.localName,
      schoolOrigin: this.localSchool,
      x: pos.x,
      y: pos.y,
      z: pos.z,
      yaw,
      floor,
      isMoving,
      isSprinting,
      chatText: this.localChatText,
      chatSeq: this.localChatSeq
    }).finally(() => {
      this.inFlightSync = false;
    });
  }

  animateRemoteRig(entry, dt) {
    const targetBlend = entry.isMoving ? 1 : 0;
    entry.walkBlend += (targetBlend - entry.walkBlend) * Math.min(1, dt * 10);

    const sprintMul = entry.isSprinting ? 1 : 0;
    const cadence = 7.6 + sprintMul * 5.0;
    if (entry.walkBlend > 0.02) {
      entry.walkPhase += dt * cadence;
    }

    const swing = Math.sin(entry.walkPhase) * entry.walkBlend;
    const rig = entry.avatar.rig;

    if (rig) {
      const slerpAlpha = Math.min(1, dt * 14);
      const applySwing = (limb, angle) => {
        if (!limb) return;
        if (entry.walkBlend > 0.02) {
          this._qSwing.setFromAxisAngle(limb.parentRightAxis, angle);
          this._qTarget.copy(this._qSwing).multiply(limb.idleQuat);
          limb.bone.quaternion.slerp(this._qTarget, slerpAlpha);
        } else {
          limb.bone.quaternion.slerp(limb.idleQuat, slerpAlpha);
        }
      };

      const armAmp = 0.45 + sprintMul * 0.35;
      const legAmp = 0.48 + sprintMul * 0.35;
      applySwing(rig.leftArm, swing * armAmp);
      applySwing(rig.rightArm, -swing * armAmp);
      applySwing(rig.leftForeArm, Math.max(0, swing) * 0.24);
      applySwing(rig.rightForeArm, Math.max(0, -swing) * 0.24);
      applySwing(rig.leftUpLeg, -swing * legAmp);
      applySwing(rig.rightUpLeg, swing * legAmp);
      applySwing(rig.leftLeg, -Math.max(0, swing) * 0.44);
      applySwing(rig.rightLeg, -Math.max(0, -swing) * 0.44);
    }

    if (entry.avatar.model) {
      entry.avatar.model.position.y =
        entry.avatar.baseY + Math.abs(Math.sin(entry.walkPhase)) * (0.028 + sprintMul * 0.03) * entry.walkBlend;
    }
  }

  update(dt, moveState = { isMoving: false, isSprinting: false }) {
    if (this.localBubbleSprite) {
      this.localBubbleTimer -= dt;
      if (this.localBubbleTimer <= 0) {
        this.clearLocalBubble();
      } else if (this.localBubbleTimer < 0.8) {
        this.localBubbleSprite.material.opacity = Math.max(0, this.localBubbleTimer / 0.8);
      }
    }

    for (const entry of this.remotePlayers.values()) {
      const root = entry.avatar.root;
      root.position.lerp(entry.targetPos, Math.min(1, dt * 8.5));
      root.rotation.y = lerpAngle(root.rotation.y, entry.targetYaw, Math.min(1, dt * 10));
      this.animateRemoteRig(entry, dt);

      if (entry.chatBubble) {
        entry.chatBubbleTimer -= dt;
        if (entry.chatBubbleTimer <= 0) {
          disposeSprite(entry.chatBubble);
          entry.chatBubble = null;
        } else if (entry.chatBubbleTimer < 0.8) {
          entry.chatBubble.material.opacity = Math.max(0, entry.chatBubbleTimer / 0.8);
        }
      }
    }

    if (!this.active) return;

    this.syncTimer += dt;
    this.heartbeatTimer += dt;

    const pos = this.playerController.group.position;
    const yaw = this.playerController.group.rotation.y;
    const stoppedNow = this.lastSentMoving && !moveState.isMoving;
    const movedEnough =
      this.lastSentX === null ||
      Math.hypot(pos.x - this.lastSentX, pos.z - this.lastSentZ) > 0.12 ||
      Math.abs(yaw - (this.lastSentYaw ?? 0)) > 0.16;

    // Throttle ke 300ms saat bergerak (atau segera saat berhenti) + 10s heartbeat agar ringan & anti-lag
    if (stoppedNow || (movedEnough && this.syncTimer >= 0.30) || this.heartbeatTimer >= 10.0) {
      this.pushLocalPresenceNow(moveState.isMoving, moveState.isSprinting);
    }
  }
}
