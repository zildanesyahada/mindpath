import * as THREE from 'three';
import { GLTFLoader } from 'three/examples/jsm/loaders/GLTFLoader.js';
import { BUILDING } from '../config/constants.js';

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
    id: 'mentor-c5',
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

/**
 * Mengelola pemuatan, penempatan, collider, dan animasi idle/anti-T-pose
 * untuk seluruh NPC dan Mentor 3D di Lantai 1 & Lantai 2.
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
    this.group = new THREE.Group();
    this.group.name = 'NPCGroup';
    this.scene.add(this.group);

    /** @type {THREE.AnimationMixer[]} */
    this.mixers = [];
    /** @type {Array<{wrapper: THREE.Group, model: THREE.Object3D, baseY: number, phase: number, spineBone: THREE.Object3D | null, spineIdle: THREE.Quaternion | null, spineAxis: THREE.Vector3 | null}>} */
    this.idleAgents = [];
  }

  loadAll() {
    for (const spec of NPC_SPECS) {
      // Daftarkan collider langsung agar konsisten sejak awal permainan
      this.collisionSystem.addCenteredCollider(spec.floor, spec.x, spec.z, 0.65, 0.65, spec.id);
      this.loadSingleNPC(spec);
    }
  }

  loadSingleNPC(spec) {
    const encodedUrl = encodeURI(spec.url);
    this.loader.load(
      encodedUrl,
      (gltf) => {
        const model = gltf.scene || gltf.scenes?.[0];
        if (!model) return;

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
            wrapper,
            model,
            baseY: model.position.y,
            phase: Math.random() * Math.PI * 2,
            ...idleRig
          });
        }
      },
      undefined,
      (err) => {
        console.error('[NPCManager] Gagal memuat:', encodedUrl, err);
      }
    );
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
    const spineBone = findBone(['spine1', 'spine'], []);

    wrapper.updateMatrixWorld(true);
    const wrapperWorldQuat = new THREE.Quaternion();
    wrapper.getWorldQuaternion(wrapperWorldQuat);
    const invWrapperQuat = wrapperWorldQuat.clone().invert();
    const wrapperRightWorld = new THREE.Vector3(1, 0, 0).applyQuaternion(wrapperWorldQuat).normalize();

    const lowerArm = (arm, childBone) => {
      if (!arm || !childBone || !arm.parent) return;
      const armPos = arm.getWorldPosition(new THREE.Vector3());
      const childPos = childBone.getWorldPosition(new THREE.Vector3());
      const curWorldDir = childPos.sub(armPos);
      if (curWorldDir.lengthSq() < 1e-6) return;
      curWorldDir.normalize();

      const curLocalDir = curWorldDir.clone().applyQuaternion(invWrapperQuat);
      const outSign = curLocalDir.x >= 0 ? 1 : -1;
      const outAngle = THREE.MathUtils.degToRad(15);
      const targetLocalDir = new THREE.Vector3(
        outSign * Math.sin(outAngle),
        -Math.cos(outAngle),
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

  update(dt) {
    for (const mixer of this.mixers) {
      mixer.update(dt);
    }

    const qBreath = new THREE.Quaternion();
    for (const agent of this.idleAgents) {
      agent.phase += dt * 1.8;
      const breath = Math.sin(agent.phase);
      if (agent.spineBone && agent.spineIdle && agent.spineAxis) {
        qBreath.setFromAxisAngle(agent.spineAxis, breath * 0.025);
        agent.spineBone.quaternion.copy(qBreath).multiply(agent.spineIdle);
      } else {
        agent.model.position.y = agent.baseY + breath * 0.012;
      }
    }
  }
}
