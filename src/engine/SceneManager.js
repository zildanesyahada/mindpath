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

    this.renderer = new THREE.WebGLRenderer({
      antialias: true,
      powerPreference: 'high-performance'
    });
    this.renderer.setSize(width, height);
    this.renderer.setPixelRatio(Math.min(window.devicePixelRatio, 1.5));
    this.renderer.toneMapping = THREE.ACESFilmicToneMapping;
    this.renderer.toneMappingExposure = 1.12;
    this.renderer.shadowMap.enabled = true;
    this.renderer.shadowMap.type = THREE.PCFSoftShadowMap;
    this.renderer.shadowMap.autoUpdate = false;
    this.renderer.shadowMap.needsUpdate = true;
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
    // Batasi intensitas IBL agar pantulan tetap realistis tanpa menghapus kontras bayangan dinamis
    this.scene.environmentIntensity = 0.28;
    roomEnvironment.dispose();
    pmremGenerator.dispose();
  }

  setupLighting() {
    // Ambient & Hemisphere lembut agar kontras antara sinar jendela, lampu plafon, dan bayangan terasa nyata
    const ambient = new THREE.AmbientLight(0xf1f5f9, 0.14);
    this.scene.add(ambient);

    const hemi = new THREE.HemisphereLight(0xf8fafc, 0x64748b, 0.34);
    hemi.position.set(0, 12, 0);
    this.scene.add(hemi);

    // 1. Sinar matahari luar gedung bersudut rendah dari arah Selatan (+Z) sehingga HANYA masuk lewat jendela kaca
    const dirLight = new THREE.DirectionalLight(0xfff1d6, 2.4);
    dirLight.position.set(10, 10, 32);
    dirLight.target.position.set(0, 1.0, 0);
    dirLight.castShadow = true;
    dirLight.shadow.mapSize.set(2048, 2048);
    dirLight.shadow.radius = 2.0;
    dirLight.shadow.bias = -0.0004;
    dirLight.shadow.normalBias = 0.025;
    dirLight.shadow.camera.near = 4;
    dirLight.shadow.camera.far = 68;
    dirLight.shadow.camera.left = -25;
    dirLight.shadow.camera.right = 25;
    dirLight.shadow.camera.top = 14;
    dirLight.shadow.camera.bottom = -14;
    this.scene.add(dirLight);
    this.scene.add(dirLight.target);
    this.sunLight = dirLight;

    // Daftar posisi panel LED plafon per lantai (selaras dengan BuildingBuilder.buildCeilingLedPanels)
    this.ceilingLampCoords = {
      1: [
        { x: -19, y: 3.55, z: 2.5 },
        { x: -13, y: 3.55, z: 2.5 },
        { x: -7, y: 3.55, z: 2.5 },
        { x: -1, y: 3.55, z: 2.5 },
        { x: 5, y: 3.55, z: 2.5 },
        { x: 11, y: 3.55, z: 2.5 },
        { x: -10, y: 3.55, z: -5.0 },
        { x: 0, y: 3.55, z: -5.0 },
        { x: 10, y: 3.55, z: -5.0 },
        { x: -7.5, y: 3.55, z: 9.0 },
        { x: 7.5, y: 3.55, z: 9.0 }
      ],
      2: [
        { x: -19, y: 7.55, z: 2.5 },
        { x: -13, y: 7.55, z: 2.5 },
        { x: -7, y: 7.55, z: 2.5 },
        { x: -1, y: 7.55, z: 2.5 },
        { x: 5, y: 7.55, z: 2.5 },
        { x: 11, y: 7.55, z: 2.5 },
        { x: 19, y: 7.55, z: 2.2 },
        { x: -10, y: 7.55, z: -5.0 },
        { x: 0, y: 7.55, z: -5.0 },
        { x: 10, y: 7.55, z: -5.0 },
        { x: -7.5, y: 7.55, z: 9.0 },
        { x: 7.5, y: 7.55, z: 9.0 }
      ]
    };

    // 2. Dua SpotLight plafon berbayangan nyata yang menempel pada 2 panel LED terdekat dari pemain/kamera
    this.ceilingSpotLights = [];
    for (let i = 0; i < 2; i++) {
      const spot = new THREE.SpotLight(0xfffbeb, 24, 16, Math.PI * 0.44, 0.55, 1.55);
      spot.castShadow = true;
      spot.shadow.mapSize.set(1024, 1024);
      spot.shadow.bias = -0.0006;
      spot.shadow.normalBias = 0.025;
      spot.shadow.camera.near = 0.35;
      spot.shadow.camera.far = 16;
      this.scene.add(spot);
      this.scene.add(spot.target);
      this.ceilingSpotLights.push(spot);
    }

    // 3. 6 PointLight pantulan lembut (tanpa shadow) agar ruangan jauh tetap terlihat terang alami
    const fillPositions = [
      [-15, 3.4, 0.5, 3.5, 0xfffbeb],
      [0, 3.4, 1.0, 3.5, 0xf8fafc],
      [14, 3.4, 1.5, 3.2, 0xfffbeb],
      [-15, 7.4, 0.5, 3.5, 0xfffbeb],
      [0, 7.4, 1.0, 3.5, 0xf8fafc],
      [14, 7.4, 1.5, 3.2, 0xfffbeb]
    ];

    for (const [x, y, z, intensity, color] of fillPositions) {
      const point = new THREE.PointLight(color, intensity, 22, 1.6);
      point.position.set(x, y, z);
      this.scene.add(point);
    }

    this.updateIndoorLights(-2, 1.0, 1);
  }

  /**
   * Memasang 2 lampu plafon berbayangan pada 2 panel LED terdekat dari posisi fokus
   * sehingga bayangan indoor benar-benar berasal dari arah lampu plafon ruangan.
   * @param {number} x
   * @param {number} z
   * @param {1 | 2} activeFloor
   */
  updateIndoorLights(x, z, activeFloor = 1) {
    const lamps = this.ceilingLampCoords?.[activeFloor];
    if (!lamps || !this.ceilingSpotLights) return;

    const sorted = [...lamps].sort(
      (a, b) =>
        (a.x - x) * (a.x - x) +
        (a.z - z) * (a.z - z) -
        ((b.x - x) * (b.x - x) + (b.z - z) * (b.z - z))
    );

    const floorY = activeFloor === 2 ? 4.0 : 0.0;
    for (let i = 0; i < this.ceilingSpotLights.length; i++) {
      const lamp = sorted[i];
      const spot = this.ceilingSpotLights[i];
      if (!lamp || !spot) continue;
      spot.position.set(lamp.x, lamp.y, lamp.z);
      spot.target.position.set(lamp.x, floorY, lamp.z);
      spot.target.updateMatrixWorld();
    }
  }

  /**
   * Mengaktifkan pembaruan shadow map dinamis setiap frame saat bermain,
   * dan membekukannya saat di Menu/Pause agar GPU tetap ringan.
   * @param {boolean} enabled
   */
  setShadowDynamic(enabled) {
    this.renderer.shadowMap.autoUpdate = Boolean(enabled);
    if (!enabled) {
      this.renderer.shadowMap.needsUpdate = true;
    }
  }

  requestShadowUpdate() {
    this.renderer.shadowMap.needsUpdate = true;
  }

  /**
   * Mengatur preset kualitas grafik secara real-time ('low' | 'medium' | 'high').
   * @param {'low' | 'medium' | 'high'} quality
   */
  setGraphicsQuality(quality) {
    const dpr = typeof window !== 'undefined' ? window.devicePixelRatio || 1 : 1;
    const maxAniso = this.renderer.capabilities.getMaxAnisotropy();

    if (quality === 'low') {
      this.renderer.setPixelRatio(1);
      this.renderer.shadowMap.enabled = false;
      if (this.sunLight) this.sunLight.castShadow = false;
      if (this.ceilingSpotLights) {
        this.ceilingSpotLights.forEach((s) => {
          s.castShadow = false;
        });
      }
      this.scene.environmentIntensity = 0.4;
      setPBRAnisotropy(1);
    } else if (quality === 'medium') {
      this.renderer.setPixelRatio(Math.min(dpr, 1.25));
      this.renderer.shadowMap.enabled = true;
      if (this.sunLight) this.sunLight.castShadow = true;
      if (this.ceilingSpotLights) {
        this.ceilingSpotLights.forEach((s, idx) => {
          s.castShadow = idx === 0;
        });
      }
      this.scene.environmentIntensity = 0.3;
      setPBRAnisotropy(Math.min(2, maxAniso));
    } else {
      // 'high'
      this.renderer.setPixelRatio(Math.min(dpr, 1.5));
      this.renderer.shadowMap.enabled = true;
      if (this.sunLight) this.sunLight.castShadow = true;
      if (this.ceilingSpotLights) {
        this.ceilingSpotLights.forEach((s) => {
          s.castShadow = true;
        });
      }
      this.scene.environmentIntensity = 0.28;
      setPBRAnisotropy(Math.min(4, maxAniso));
    }

    this.handleResize();
    this.requestShadowUpdate();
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
