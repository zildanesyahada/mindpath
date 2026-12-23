import * as THREE from 'three';
import { GLTFLoader } from 'three/examples/jsm/loaders/GLTFLoader.js';
import * as SkeletonUtils from 'three/examples/jsm/utils/SkeletonUtils.js';
import { BUILDING } from '../config/constants.js';

export const MENTOR_STATES = Object.freeze({
  IDLE: 'Idle',
  GREET: 'Greet',
  TALKING: 'Talking',
  DONE: 'Done'
});

const STATE_BEACON_COLORS = Object.freeze({
  [MENTOR_STATES.IDLE]: 0x2563eb,
  [MENTOR_STATES.GREET]: 0xf59e0b,
  [MENTOR_STATES.TALKING]: 0x0ea5e9,
  [MENTOR_STATES.DONE]: 0x22c55e
});

const NPC_SPECS = [
  {
    id: 'npc-foyer',
    label: 'Resepsionis Foyer',
    url: '/models/npc/npc (4).glb',
    floor: 1,
    x: -17.2,
    y: 0,
    z: -5.6,
    rotY: 0.25,
    targetHeight: 1.72
  },
  {
    id: 'npc-cafe',
    label: 'Barista Kafe',
    url: '/models/npc/npc (1).glb',
    floor: 1,
    x: -10.5,
    y: 0.02,
    z: 12.35,
    rotY: Math.PI,
    targetHeight: 1.72
  },
  {
    id: 'npc-admin',
    label: 'Staf Ruang Admin',
    url: '/models/npc/npc (2).glb',
    floor: 1,
    x: 7.5,
    y: 0.02,
    z: 7.2,
    rotY: Math.PI,
    targetHeight: 1.72
  },
  {
    id: 'mentor-c1',
    roomCode: 'C1',
    label: 'Mentor C1 (Pak Hendra)',
    url: '/models/mentors/business_man_-_low_polygon_game_character.glb',
    floor: 1,
    x: -11.2,
    y: 0.02,
    z: -8.5,
    rotY: 0,
    targetHeight: 1.74
  },
  {
    id: 'mentor-c2',
    roomCode: 'C2',
    label: 'Mentor C2 (Bu Nadia)',
    url: '/models/mentors/office_lady_character.glb',
    floor: 1,
    x: -1.2,
    y: 0.02,
    z: -8.5,
    rotY: 0,
    targetHeight: 1.70
  },
  {
    id: 'mentor-c3',
    roomCode: 'C3',
    label: 'Mentor C3 (Kak Raka)',
    url: '/models/mentors/business_man_-_low_polygon_game_character.glb',
    floor: 1,
    x: 8.8,
    y: 0.02,
    z: -8.5,
    rotY: 0,
    targetHeight: 1.74
  },
  {
    id: 'mentor-c4',
    roomCode: 'C4',
    label: 'Mentor C4 (Ibu Sari)',
    url: '/models/mentors/office_lady_character.glb',
    floor: 2,
    x: -11.2,
    y: BUILDING.FLOOR_HEIGHT + 0.02,
    z: -8.5,
    rotY: 0,
    targetHeight: 1.70
  },
  {
    id: 'mentor-c5',
    roomCode: 'C5',
    label: 'Mentor C5 (Pak Dimas)',
    url: '/models/mentors/business_man_-_low_polygon_game_character.glb',
    floor: 2,
    x: -1.2,
    y: BUILDING.FLOOR_HEIGHT + 0.02,
    z: -8.5,
    rotY: 0,
    targetHeight: 1.74
  },
  {
    id: 'mentor-c6',
    roomCode: 'C6',
    label: 'Mentor C6 (Bu Dewi)',
    url: '/models/mentors/office_lady_character.glb',
    floor: 2,
    x: 8.8,
    y: BUILDING.FLOOR_HEIGHT + 0.02,
    z: -8.5,
    rotY: 0,
    targetHeight: 1.70
  },
  {
    id: 'npc-library',
    label: 'Pustakawan Perpustakaan',
    url: '/models/npc/npc (3).glb',
    floor: 2,
    x: -11.2,
    y: BUILDING.FLOOR_HEIGHT + 0.02,
    z: 7.4,
    rotY: Math.PI * 0.75,
    targetHeight: 1.72
  }
];

function lerpAngle(current, target, alpha) {
  let diff = ((target - current + Math.PI) % (Math.PI * 2)) - Math.PI;
  if (diff < -Math.PI) diff += Math.PI * 2;
  return current + diff * alpha;
}

/**
 * Mengelola pemuatan, penempatan, collider, animasi idle/anti-T-pose,
 * serta Finite State Machine (Idle -> Greet -> Talking -> Done) untuk 6 Mentor C1-C6.
 */
export class NPCManager {
  /**
   * @param {THREE.Scene} scene
   * @param {import('./CollisionSystem.js').CollisionSystem} collisionSystem
   */
  constructor(scene, collisionSystem) {
    this.scene = scene;
    this.collisionSystem = collisionSystem;
    this.loader = new GLTFLoader();
    /** @type {Map<string, Promise<import('three/examples/jsm/loaders/GLTFLoader.js').GLTF>>} */
    this.gltfCache = new Map();
    this.group = new THREE.Group();
    this.group.name = 'NPCGroup';
    this.scene.add(this.group);

    /** @type {THREE.AnimationMixer[]} */
    this.mixers = [];
    /** @type {Array<{roomCode?: string, wrapper: THREE.Group, model: THREE.Object3D, baseY: number, phase: number, spineBone: THREE.Object3D | null, spineIdle: THREE.Quaternion | null, spineAxis: THREE.Vector3 | null}>} */
    this.idleAgents = [];

    /** @type {Map<string, {spec: object, state: string, completed: boolean, wrapper: THREE.Group | null, beacon: THREE.Mesh | null, beaconMat: THREE.MeshStandardMaterial | null, phase: number}>} */
    this.mentors = new Map();
    for (const spec of NPC_SPECS) {
      if (spec.roomCode) {
        this.mentors.set(spec.roomCode, {
          spec,
          state: MENTOR_STATES.IDLE,
          completed: false,
          wrapper: null,
          beacon: null,
          beaconMat: null,
          phase: Math.random() * Math.PI * 2
        });
      }
    }
  }

  loadAll() {
    for (const spec of NPC_SPECS) {
      this.collisionSystem.addCenteredCollider(spec.floor, spec.x, spec.z, 0.65, 0.65, spec.id);
      this.loadSingleNPC(spec);
    }
  }

  /**
   * Menetapkan status selesai pada Mentor (mengunci FSM ke Done atau kembali ke Idle).
   * @param {string} roomCode
   * @param {boolean} isCompleted
   */
  setMentorCompleted(roomCode, isCompleted) {
    const entry = this.mentors.get(roomCode);
    if (!entry) return;
    entry.completed = Boolean(isCompleted);
    this.applyMentorStateVisual(entry, entry.completed ? MENTOR_STATES.DONE : MENTOR_STATES.IDLE);
  }

  /**
   * Mengembalikan seluruh Mentor C1-C6 ke state Idle.
   */
  resetAllMentors() {
    for (const entry of this.mentors.values()) {
      entry.completed = false;
      this.applyMentorStateVisual(entry, MENTOR_STATES.IDLE);
    }
  }

  /**
   * Mengambil state FSM Mentor saat ini.
   * @param {string} roomCode
   * @returns {string}
   */
  getMentorState(roomCode) {
    return this.mentors.get(roomCode)?.state ?? MENTOR_STATES.IDLE;
  }

  applyMentorStateVisual(entry, nextState) {
    entry.state = nextState;
    if (entry.beaconMat) {
      const colorHex = STATE_BEACON_COLORS[nextState] ?? STATE_BEACON_COLORS[MENTOR_STATES.IDLE];
      entry.beaconMat.color.setHex(colorHex);
      entry.beaconMat.emissive.setHex(colorHex);
    }
  }

  getCachedGLTF(encodedUrl) {
    if (!this.gltfCache.has(encodedUrl)) {
      const promise = new Promise((resolve, reject) => {
        this.loader.load(encodedUrl, resolve, undefined, reject);
      });
      this.gltfCache.set(encodedUrl, promise);
    }
    return this.gltfCache.get(encodedUrl);
  }

  loadSingleNPC(spec) {
    const encodedUrl = encodeURI(spec.url);
    this.getCachedGLTF(encodedUrl)
      .then((gltf) => {
        const sourceScene = gltf.scene || gltf.scenes?.[0];
        if (!sourceScene) return;
        const model = SkeletonUtils.clone(sourceScene);

        model.traverse((child) => {
          if (!child.isMesh) return;
          child.visible = true;
          child.frustumCulled = false;
          child.castShadow = true;
          child.receiveShadow = true;
        });

        model.updateMatrixWorld(true);
        const rawBox = new THREE.Box3().setFromObject(model);
        const rawHeight = rawBox.max.y - rawBox.min.y;
        const scaleFactor = rawHeight > 0.001 ? spec.targetHeight / rawHeight : 1;
        model.scale.setScalar(scaleFactor);

        model.updateMatrixWorld(true);
        const scaledBox = new THREE.Box3().setFromObject(model);
        const center = scaledBox.getCenter(new THREE.Vector3());
        model.position.x -= center.x;
        model.position.z -= center.z;
        model.position.y -= scaledBox.min.y;

        const wrapper = new THREE.Group();
        wrapper.name = spec.id;
        wrapper.position.set(spec.x, spec.y, spec.z);
        wrapper.rotation.y = spec.rotY;
        wrapper.add(model);

        if (spec.roomCode) {
          const mentorEntry = this.mentors.get(spec.roomCode);
          if (mentorEntry) {
            const colorHex =
              STATE_BEACON_COLORS[mentorEntry.state] ?? STATE_BEACON_COLORS[MENTOR_STATES.IDLE];
            const beaconMat = new THREE.MeshStandardMaterial({
              color: colorHex,
              emissive: colorHex,
              emissiveIntensity: 0.7,
              roughness: 0.25,
              metalness: 0.2
            });
            const beacon = new THREE.Mesh(new THREE.OctahedronGeometry(0.14, 0), beaconMat);
            beacon.position.set(0, spec.targetHeight + 0.35, 0);
            wrapper.add(beacon);

            mentorEntry.wrapper = wrapper;
            mentorEntry.beacon = beacon;
            mentorEntry.beaconMat = beaconMat;
            this.applyMentorStateVisual(
              mentorEntry,
              mentorEntry.completed ? MENTOR_STATES.DONE : mentorEntry.state
            );
          }
        }

        this.group.add(wrapper);

        const anims = gltf.animations || [];
        const hasAnim = anims.some((c) => c.duration > 0.2 && c.tracks.length > 0);
        if (hasAnim) {
          const idleClip = anims.find((c) => /idle/i.test(c.name)) || anims[0];
          const mixer = new THREE.AnimationMixer(model);
          mixer.clipAction(idleClip).play();
          this.mixers.push(mixer);
        } else {
          const idleRig = this.applyAntiTPoseIdle(model, wrapper);
          this.idleAgents.push({
            roomCode: spec.roomCode,
            wrapper,
            model,
            baseY: model.position.y,
            phase: Math.random() * Math.PI * 2,
            ...idleRig
          });
        }
      })
      .catch((err) => {
        console.error('[NPCManager] Gagal memuat:', encodedUrl, err);
      });
  }

  /**
   * Menurunkan lengan atas dari T-Pose (~75 derajat) dan menekuk siku (~12 derajat)
   * menggunakan transformasi quaternion berbasis ruang lokal wrapper.
   */
  applyAntiTPoseIdle(root, wrapper) {
    const boneMap = new Map();
    root.traverse((obj) => {
      if (obj.isBone && obj.name) {
        const key = obj.name
          .toLowerCase()
          .replace(/^mixamorig[:_.]?/i, '')
          .replace(/[^a-z0-9]/g, '');
        if (!boneMap.has(key)) {
          boneMap.set(key, obj);
        }
      }
    });

    const findBone = (names) => {
      for (const n of names) {
        const direct = boneMap.get(n);
        if (direct) return direct;
      }
      for (const [k, v] of boneMap.entries()) {
        if (names.some((n) => k.includes(n))) return v;
      }
      return null;
    };

    const leftArm = findBone(['leftarm', 'upperarml', 'lupperarm', 'arm_l']);
    const rightArm = findBone(['rightarm', 'upperarmr', 'rupperarm', 'arm_r']);
    const leftForeArm = findBone(['leftforearm', 'lowerarml', 'forearml']);
    const rightForeArm = findBone(['rightforearm', 'lowerarmr', 'forearmr']);
    const spineBone = findBone(['spine2', 'spine1', 'spine']);

    wrapper.updateMatrixWorld(true);
    const wrapperWorldQuat = new THREE.Quaternion();
    wrapper.getWorldQuaternion(wrapperWorldQuat);
    const wrapperRightWorld = new THREE.Vector3(1, 0, 0).applyQuaternion(wrapperWorldQuat).normalize();

    const lowerArm = (arm, childHint) => {
      if (!arm || !arm.parent) return;
      const child = childHint || arm.children?.[0];
      if (!child) return;

      const armWorldPos = new THREE.Vector3();
      const childWorldPos = new THREE.Vector3();
      arm.getWorldPosition(armWorldPos);
      child.getWorldPosition(childWorldPos);

      const curWorldDir = childWorldPos.sub(armWorldPos);
      if (curWorldDir.lengthSq() < 1e-6) return;
      curWorldDir.normalize();

      const localPos = armWorldPos.clone();
      wrapper.worldToLocal(localPos);
      const sideSign = localPos.x >= 0 ? 1 : -1;

      const targetLocalDir = new THREE.Vector3(
        sideSign * Math.sin(THREE.MathUtils.degToRad(14)),
        -Math.cos(THREE.MathUtils.degToRad(14)),
        0.05
      ).normalize();

      const targetWorldDir = targetLocalDir.applyQuaternion(wrapperWorldQuat).normalize();
      const deltaWorldQuat = new THREE.Quaternion().setFromUnitVectors(curWorldDir, targetWorldDir);

      const armWorldQuat = new THREE.Quaternion();
      arm.getWorldQuaternion(armWorldQuat);
      const targetWorldQuat = deltaWorldQuat.multiply(armWorldQuat);

      const parentWorldQuat = new THREE.Quaternion();
      arm.parent.getWorldQuaternion(parentWorldQuat);
      arm.quaternion.copy(parentWorldQuat.invert().multiply(targetWorldQuat));
    };

    const bendForeArm = (foreArm) => {
      if (!foreArm || !foreArm.parent) return;
      const pWorldQuat = new THREE.Quaternion();
      foreArm.parent.getWorldQuaternion(pWorldQuat);
      const axis = wrapperRightWorld.clone().applyQuaternion(pWorldQuat.invert()).normalize();
      const q = new THREE.Quaternion().setFromAxisAngle(axis, THREE.MathUtils.degToRad(-12));
      foreArm.quaternion.premultiply(q);
    };

    lowerArm(leftArm, leftForeArm || leftArm?.children?.[0]);
    lowerArm(rightArm, rightForeArm || rightArm?.children?.[0]);
    bendForeArm(leftForeArm);
    bendForeArm(rightForeArm);

    let spineIdle = null;
    let spineAxis = null;
    if (spineBone && spineBone.parent) {
      spineIdle = spineBone.quaternion.clone();
      const pWorldQuat = new THREE.Quaternion();
      spineBone.parent.getWorldQuaternion(pWorldQuat);
      spineAxis = wrapperRightWorld.clone().applyQuaternion(pWorldQuat.invert()).normalize();
    }

    return { spineBone, spineIdle, spineAxis };
  }

  /**
   * Memperbarui animasi idle/pernapasan dan FSM 6 Mentor (Idle / Greet / Talking / Done).
   * @param {number} dt
   * @param {{ playerPos?: THREE.Vector3, activeFloor?: number, nearbyRoomCode?: string | null, talkingRoomCode?: string | null }} [context]
   */
  update(dt, context = {}) {
    for (const mixer of this.mixers) {
      mixer.update(dt);
    }

    const { playerPos = null, nearbyRoomCode = null, talkingRoomCode = null } = context;

    for (const entry of this.mentors.values()) {
      let nextState = MENTOR_STATES.IDLE;
      if (entry.completed) {
        nextState = MENTOR_STATES.DONE;
      } else if (talkingRoomCode === entry.spec.roomCode) {
        nextState = MENTOR_STATES.TALKING;
      } else if (nearbyRoomCode === entry.spec.roomCode) {
        nextState = MENTOR_STATES.GREET;
      }

      if (nextState !== entry.state) {
        this.applyMentorStateVisual(entry, nextState);
      }

      if (entry.wrapper) {
        let targetRotY = entry.spec.rotY;
        if (
          playerPos &&
          (entry.state === MENTOR_STATES.GREET || entry.state === MENTOR_STATES.TALKING)
        ) {
          const dx = playerPos.x - entry.spec.x;
          const dz = playerPos.z - entry.spec.z;
          if (dx * dx + dz * dz > 0.05) {
            targetRotY = Math.atan2(dx, dz);
          }
        }
        entry.wrapper.rotation.y = lerpAngle(
          entry.wrapper.rotation.y,
          targetRotY,
          Math.min(1, dt * 6.0)
        );
      }

      if (entry.beacon) {
        entry.phase += dt * (entry.state === MENTOR_STATES.TALKING ? 3.8 : 2.2);
        entry.beacon.rotation.y += dt * (entry.state === MENTOR_STATES.TALKING ? 2.8 : 1.4);
        entry.beacon.position.y =
          entry.spec.targetHeight + 0.35 + Math.sin(entry.phase) * 0.06;
      }
    }

    const qBreath = new THREE.Quaternion();
    for (const agent of this.idleAgents) {
      const mentorState = agent.roomCode ? this.getMentorState(agent.roomCode) : MENTOR_STATES.IDLE;
      const speedMul = mentorState === MENTOR_STATES.TALKING ? 2.6 : 1.0;
      const ampMul = mentorState === MENTOR_STATES.TALKING ? 1.8 : 1.0;

      agent.phase += dt * 1.8 * speedMul;
      const breath = Math.sin(agent.phase);
      if (agent.spineBone && agent.spineIdle && agent.spineAxis) {
        qBreath.setFromAxisAngle(agent.spineAxis, breath * 0.025 * ampMul);
        agent.spineBone.quaternion.copy(qBreath).multiply(agent.spineIdle);
      } else {
        agent.model.position.y = agent.baseY + breath * 0.012 * ampMul;
      }
    }
  }
}
