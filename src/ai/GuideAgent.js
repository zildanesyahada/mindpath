import * as THREE from 'three';

/**
 * Pengelola Visual Rute A* (Mode Debug Dosen [P]) & NPC Pemandu AI (Orb Pemandu)
 * MindPath Academy 3D
 */
export class GuideAgent {
  /**
   * @param {THREE.Scene} scene
   * @param {import('./Pathfinder2Layer.js').Pathfinder2Layer} pathfinder
   */
  constructor(scene, pathfinder) {
    this.scene = scene;
    this.pathfinder = pathfinder;

    this.debugVisible = false;
    this.guiding = false;
    this.waypoints = [];
    this.targetInfo = null;
    this.waypointIndex = 0;
    this.elapsed = 0;
    this.lastDebugFloor = null;

    this.rootGroup = new THREE.Group();
    this.rootGroup.name = 'GuideAgentVisuals';
    this.scene.add(this.rootGroup);

    this.routeGroup = new THREE.Group();
    this.debugGridGroup = new THREE.Group();
    this.rootGroup.add(this.routeGroup);
    this.rootGroup.add(this.debugGridGroup);

    this.orbGroup = this.createGuideOrb();
    this.orbGroup.visible = false;
    this.rootGroup.add(this.orbGroup);
  }

  createGuideOrb() {
    const g = new THREE.Group();

    const coreMat = new THREE.MeshStandardMaterial({
      color: 0x38bdf8,
      emissive: 0x0284c7,
      emissiveIntensity: 0.9,
      roughness: 0.2,
      metalness: 0.1
    });
    const core = new THREE.Mesh(new THREE.SphereGeometry(0.24, 20, 20), coreMat);
    g.add(core);
    this.orbCoreMat = coreMat;

    const ringMat = new THREE.MeshStandardMaterial({
      color: 0x93c5fd,
      emissive: 0x2563eb,
      emissiveIntensity: 0.65,
      roughness: 0.3
    });
    const ring = new THREE.Mesh(new THREE.TorusGeometry(0.36, 0.035, 10, 28), ringMat);
    ring.rotation.x = Math.PI / 2.6;
    g.add(ring);
    this.orbRing = ring;

    const light = new THREE.PointLight(0x38bdf8, 1.4, 5.5);
    g.add(light);

    return g;
  }

  isGuiding() {
    return this.guiding;
  }

  getActivePath() {
    if (!this.debugVisible && !this.guiding) return null;
    return this.waypoints;
  }

  setDebugVisible(enabled) {
    this.debugVisible = Boolean(enabled);
    if (!this.debugVisible) {
      this.clearGroup(this.debugGridGroup);
      this.lastDebugFloor = null;
      if (!this.guiding) {
        this.clearGroup(this.routeGroup);
        this.waypoints = [];
        this.targetInfo = null;
      }
    }
  }

  clearGroup(group) {
    while (group.children.length > 0) {
      const child = group.children.pop();
      if (child.geometry) child.geometry.dispose();
      if (child.material) {
        if (Array.isArray(child.material)) child.material.forEach((m) => m.dispose());
        else child.material.dispose();
      }
    }
  }

  updateRouteVisual(pathResult, targetInfo = null) {
    this.clearGroup(this.routeGroup);
    this.waypoints = pathResult?.waypoints ? [...pathResult.waypoints] : [];
    this.targetInfo = targetInfo;

    if (this.waypoints.length < 2) return;

    const lineColor = targetInfo?.type === 'exit' ? 0x16a34a : 0x2563eb;
    const points = this.waypoints.map((wp) => new THREE.Vector3(wp.x, wp.y + 0.16, wp.z));

    const lineGeo = new THREE.BufferGeometry().setFromPoints(points);
    const lineMat = new THREE.LineBasicMaterial({ color: lineColor });
    const line = new THREE.Line(lineGeo, lineMat);
    this.routeGroup.add(line);

    const nodeGeo = new THREE.SphereGeometry(0.09, 10, 10);
    const nodeMat = new THREE.MeshBasicMaterial({ color: lineColor });
    for (let i = 1; i < points.length - 1; i += 2) {
      const dot = new THREE.Mesh(nodeGeo, nodeMat);
      dot.position.copy(points[i]);
      this.routeGroup.add(dot);
    }

    const lastPt = points[points.length - 1];
    const ringGeo = new THREE.RingGeometry(0.35, 0.55, 24);
    const ringMat = new THREE.MeshBasicMaterial({
      color: lineColor,
      side: THREE.DoubleSide
    });
    const ring = new THREE.Mesh(ringGeo, ringMat);
    ring.rotation.x = -Math.PI / 2;
    ring.position.set(lastPt.x, lastPt.y - 0.1, lastPt.z);
    this.routeGroup.add(ring);
  }

  refreshDebugGrid(activeFloor) {
    if (!this.debugVisible) return;
    if (this.lastDebugFloor === activeFloor && this.debugGridGroup.children.length > 0) return;

    this.clearGroup(this.debugGridGroup);
    this.lastDebugFloor = activeFloor;

    const { walkable, blocked } = this.pathfinder.getDebugSamples(activeFloor);
    const dotGeo = new THREE.BoxGeometry(0.12, 0.03, 0.12);

    if (walkable.length > 0) {
      const walkMat = new THREE.MeshBasicMaterial({ color: 0x22c55e });
      const walkMesh = new THREE.InstancedMesh(dotGeo, walkMat, walkable.length);
      const m = new THREE.Matrix4();
      walkable.forEach((pt, idx) => {
        m.makeTranslation(pt.x, pt.y, pt.z);
        walkMesh.setMatrixAt(idx, m);
      });
      this.debugGridGroup.add(walkMesh);
    }

    if (blocked.length > 0) {
      const blockMat = new THREE.MeshBasicMaterial({ color: 0xef4444 });
      const blockMesh = new THREE.InstancedMesh(dotGeo, blockMat, blocked.length);
      const m = new THREE.Matrix4();
      blocked.forEach((pt, idx) => {
        m.makeTranslation(pt.x, pt.y, pt.z);
        blockMesh.setMatrixAt(idx, m);
      });
      this.debugGridGroup.add(blockMesh);
    }
  }

  /**
   * Memulai Pemandu AI Orb untuk menuntun pemain ke target via rute A*.
   */
  startGuide(pathResult, targetInfo) {
    if (!pathResult?.waypoints?.length) return false;
    this.guiding = true;
    this.waypointIndex = 0;
    this.updateRouteVisual(pathResult, targetInfo);

    const startWp = this.waypoints[0];
    this.orbGroup.position.set(startWp.x, startWp.y + 1.45, startWp.z);
    this.orbGroup.visible = true;
    this.orbCoreMat.color.setHex(0x38bdf8);
    this.orbCoreMat.emissive.setHex(0x0284c7);
    return true;
  }

  stopGuide() {
    this.guiding = false;
    this.orbGroup.visible = false;
    this.waypointIndex = 0;
    if (!this.debugVisible) {
      this.clearGroup(this.routeGroup);
      this.waypoints = [];
      this.targetInfo = null;
    }
  }

  update(dt, playerPos, activeFloor) {
    this.elapsed += dt;
    if (this.debugVisible) {
      this.refreshDebugGrid(activeFloor);
    }

    if (!this.guiding || this.waypoints.length === 0) return;

    const lastWp = this.waypoints[this.waypoints.length - 1];
    const distPlayerToGoal = Math.hypot(
      playerPos.x - lastWp.x,
      playerPos.y - lastWp.y,
      playerPos.z - lastWp.z
    );

    // Jika pemain sudah sampai dekat tujuan, berhenti menuntun setelah memberi sinyal hijau
    if (distPlayerToGoal < 1.8) {
      this.orbCoreMat.color.setHex(0x22c55e);
      this.orbCoreMat.emissive.setHex(0x16a34a);
      this.orbGroup.position.y = lastWp.y + 1.55 + Math.sin(this.elapsed * 4.0) * 0.1;
      this.orbRing.rotation.z += dt * 3.0;
      return;
    }

    // Tunggu jika Orb terlalu jauh di depan pemain (> 5.0m) agar nyaman diikuti
    const distOrbToPlayer = Math.hypot(
      this.orbGroup.position.x - playerPos.x,
      this.orbGroup.position.y - 1.45 - playerPos.y,
      this.orbGroup.position.z - playerPos.z
    );

    if (distOrbToPlayer <= 5.0 && this.waypointIndex < this.waypoints.length) {
      const wp = this.waypoints[this.waypointIndex];
      const targetPos = new THREE.Vector3(wp.x, wp.y + 1.45, wp.z);
      const toWp = targetPos.clone().sub(this.orbGroup.position);
      const dist = toWp.length();
      const step = 5.2 * dt;

      if (dist <= step) {
        this.orbGroup.position.copy(targetPos);
        if (this.waypointIndex < this.waypoints.length - 1) {
          this.waypointIndex++;
        }
      } else {
        this.orbGroup.position.addScaledVector(toWp.normalize(), step);
      }
    }

    this.orbGroup.position.y += Math.sin(this.elapsed * 3.2) * 0.004;
    this.orbRing.rotation.z += dt * 2.2;
  }
}
