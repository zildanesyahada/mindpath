import * as THREE from 'three';
import { RoomEnvironment } from 'three/examples/jsm/environments/RoomEnvironment.js';
import { setPBRAnisotropy } from '../world/pbrTextures.js';

/**
 * SceneManager
 * Mengatur WebGLRenderer (ACESFilmic + PMREM RoomEnvironment), Scene, Camera,
 * pencahayaan indoor modern, resize handler, dan animation loop.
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
    this.scene.background = new THREE.Color(0xe2e8f0);

    const width = container.clientWidth || window.innerWidth;
    const height = container.clientHeight || window.innerHeight;

    this.camera = new THREE.PerspectiveCamera(60, width / height, 0.1, 150);

    this.renderer = new THREE.WebGLRenderer({ antialias: true });
    this.renderer.setSize(width, height);
    this.renderer.setPixelRatio(Math.min(window.devicePixelRatio, 2));
    this.renderer.toneMapping = THREE.ACESFilmicToneMapping;
    this.renderer.toneMappingExposure = 1.05;
    this.renderer.shadowMap.enabled = true;
    this.renderer.shadowMap.type = THREE.PCFSoftShadowMap;
    setPBRAnisotropy(this.renderer.capabilities.getMaxAnisotropy());
    this.container.appendChild(this.renderer.domElement);

    this.setupEnvironment();
    this.setupLighting();

    this.onResize = this.handleResize.bind(this);
    window.addEventListener('resize', this.onResize);
  }

  setupEnvironment() {
    const pmremGenerator = new THREE.PMREMGenerator(this.renderer);
    pmremGenerator.compileEquirectangularShader();
    const roomEnvironment = new RoomEnvironment();
    this.envRenderTarget = pmremGenerator.fromScene(roomEnvironment, 0.04);
    this.scene.environment = this.envRenderTarget.texture;
    roomEnvironment.dispose();
    pmremGenerator.dispose();
  }

  setupLighting() {
    // Ambient & Hemisphere diturunkan ~15-20% agar bayangan sudut & tekstur dinding terasa nyata
    const ambient = new THREE.AmbientLight(0xffffff, 0.25);
    this.scene.add(ambient);

    // Hemisphere terang bersih (langit #F8FAFC, lantai #CBD5E1)
    const hemi = new THREE.HemisphereLight(0xf8fafc, 0xcbd5e1, 0.70);
    hemi.position.set(0, 12, 0);
    this.scene.add(hemi);

    // Directional light miring dari arah jendela luar (+Z) menembus pola 2-kaca koridor
    const dirLight = new THREE.DirectionalLight(0xffffff, 0.95);
    dirLight.position.set(6, 15, 22);
    dirLight.castShadow = true;
    dirLight.shadow.mapSize.set(2048, 2048);
    dirLight.shadow.bias = -0.0004;
    dirLight.shadow.normalBias = 0.02;
    dirLight.shadow.camera.near = 1;
    dirLight.shadow.camera.far = 55;
    dirLight.shadow.camera.left = -26;
    dirLight.shadow.camera.right = 26;
    dirLight.shadow.camera.top = 16;
    dirLight.shadow.camera.bottom = -16;
    this.scene.add(dirLight);

    // Point light tambahan agar Foyer, Lounge, C1-C6, Fasilitas Selatan, dan Tangga terang merata
    const lightPositions = [
      [-19, 3.3, 1.5, 0.7],   // Foyer Lt 1
      [-10, 3.3, -5.0, 0.7],  // C1 Lt 1
      [0, 3.3, -5.0, 0.7],    // C2 Lt 1
      [10, 3.3, -5.0, 0.7],   // C3 Lt 1
      [-7.5, 3.3, 9.0, 0.65], // Kafe Kampus Lt 1
      [7.5, 3.3, 9.0, 0.65],  // Ruang Admin & Dosen Lt 1
      [-19, 7.3, 1.5, 0.7],   // Student Lounge Lt 2
      [-10, 7.3, -5.0, 0.7],  // C4 Lt 2
      [0, 7.3, -5.0, 0.7],    // C5 Lt 2
      [10, 7.3, -5.0, 0.7],   // C6 Lt 2
      [-7.5, 7.3, 9.0, 0.65], // Perpustakaan Mini Lt 2
      [7.5, 7.3, 9.0, 0.65],  // Ruang Rapat Lt 2
      [19, 5.5, 2.0, 0.7]     // Ruang Tangga U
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
    if (this.envRenderTarget) {
      this.envRenderTarget.dispose();
    }
    this.renderer.dispose();
  }
}
