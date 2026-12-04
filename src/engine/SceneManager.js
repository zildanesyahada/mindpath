import * as THREE from 'three';

/**
 * SceneManager
 * Mengatur WebGLRenderer, Scene, Camera, pencahayaan indoor merata,
 * resize handler, dan animation loop.
 */
export class SceneManager {
  /**
   * @param {HTMLElement} container
   */
  constructor(container) {
    this.container = container;
    this.clock = new THREE.Clock();
    this.animationFrameId = null;
    this.updateCallback = null;

    this.scene = new THREE.Scene();
    this.scene.background = new THREE.Color(0x0f172a);

    const width = container.clientWidth || window.innerWidth;
    const height = container.clientHeight || window.innerHeight;

    this.camera = new THREE.PerspectiveCamera(60, width / height, 0.1, 150);

    this.renderer = new THREE.WebGLRenderer({ antialias: true });
    this.renderer.setSize(width, height);
    this.renderer.setPixelRatio(Math.min(window.devicePixelRatio, 2));
    this.renderer.shadowMap.enabled = true;
    this.renderer.shadowMap.type = THREE.PCFSoftShadowMap;
    this.container.appendChild(this.renderer.domElement);

    this.setupLighting();

    this.onResize = this.handleResize.bind(this);
    window.addEventListener('resize', this.onResize);
  }

  setupLighting() {
    // Ambient & Hemisphere untuk pencahayaan indoor dasar yang merata
    const ambient = new THREE.AmbientLight(0xffffff, 0.6);
    this.scene.add(ambient);

    const hemi = new THREE.HemisphereLight(0xf8fafc, 0x475569, 0.75);
    hemi.position.set(0, 12, 0);
    this.scene.add(hemi);

    // Directional light utama dari atas atrium
    const dirLight = new THREE.DirectionalLight(0xffffff, 0.75);
    dirLight.position.set(12, 20, 14);
    dirLight.castShadow = true;
    dirLight.shadow.mapSize.set(1024, 1024);
    dirLight.shadow.camera.near = 1;
    dirLight.shadow.camera.far = 60;
    dirLight.shadow.camera.left = -28;
    dirLight.shadow.camera.right = 28;
    dirLight.shadow.camera.top = 28;
    dirLight.shadow.camera.bottom = -28;
    this.scene.add(dirLight);

    // Point light tambahan agar seluruh ruangan Lt 1 & Lt 2 terang merata
    const lightPositions = [
      [0, 8.8, 2, 1.1],     // Atrium tengah atas
      [-19, 4.2, 0, 0.85],  // C1 Lt 1
      [0, 4.2, -19, 0.85],  // C2 Lt 1
      [19, 4.2, 0, 0.85],   // C3 Lt 1
      [-19, 9.2, 0, 0.85],  // C4 Lt 2
      [0, 9.2, -19, 0.85],  // C5 Lt 2
      [19, 9.2, 0, 0.85]    // C6 Lt 2
    ];

    for (const [x, y, z, intensity] of lightPositions) {
      const point = new THREE.PointLight(0xffffff, intensity, 28, 1.2);
      point.position.set(x, y, z);
      this.scene.add(point);
    }
  }

  handleResize() {
    const width = this.container.clientWidth || window.innerWidth;
    const height = this.container.clientHeight || window.innerHeight;
    this.camera.aspect = width / height;
    this.camera.updateProjectionMatrix();
    this.renderer.setSize(width, height);
  }

  /**
   * Memulai animation loop.
   * @param {(dt: number) => void} callback
   */
  start(callback) {
    this.updateCallback = callback;
    const animate = () => {
      this.animationFrameId = requestAnimationFrame(animate);
      const dt = Math.min(this.clock.getDelta(), 0.05);
      if (this.updateCallback) {
        this.updateCallback(dt);
      }
      this.renderer.render(this.scene, this.camera);
    };
    animate();
  }

  dispose() {
    if (this.animationFrameId !== null) {
      cancelAnimationFrame(this.animationFrameId);
    }
    window.removeEventListener('resize', this.onResize);
    this.renderer.dispose();
  }
}
