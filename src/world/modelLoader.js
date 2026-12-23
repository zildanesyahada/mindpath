import * as THREE from 'three';
import { FBXLoader } from 'three/examples/jsm/loaders/FBXLoader.js';
import { GLTFLoader } from 'three/examples/jsm/loaders/GLTFLoader.js';

const loader = new FBXLoader();
const gltfLoader = new GLTFLoader();
/** @type {Map<string, Promise<THREE.Group>>} */
const modelCache = new Map();
/** @type {Map<string, Promise<{template: THREE.Group, size: THREE.Vector3, scaleFactor: number}>>} */
const glbTemplateCache = new Map();
let diagnosticLogCount = 0;

/**
 * Memperbaiki material FBX agar selalu terlihat (anti-invisible), tidak terlalu gelap/mengilap,
 * dan mendukung polygonOffset untuk karpet agar bebas Z-fighting.
 * @param {THREE.Material | undefined} mat
 * @param {boolean} [isCarpet=false]
 */
function normalizeMaterial(mat, isCarpet = false) {
  if (!mat) return mat;
  mat.transparent = false;
  mat.opacity = 1;
  mat.side = THREE.DoubleSide;

  if (isCarpet) {
    mat.polygonOffset = true;
    mat.polygonOffsetFactor = -2;
    mat.polygonOffsetUnits = -2;
  }

  if (typeof mat.metalness === 'number') {
    mat.metalness = Math.min(mat.metalness, 0.1);
  }
  if (typeof mat.roughness === 'number') {
    mat.roughness = 0.75;
  }
  if (typeof mat.shininess === 'number') {
    mat.shininess = 15;
  }
  if (mat.color && !mat.map) {
    const lum = mat.color.r * 0.299 + mat.color.g * 0.587 + mat.color.b * 0.114;
    if (lum < 0.12) {
      mat.color.offsetHSL(0, 0, 0.22);
    }
  }

  mat.needsUpdate = true;
  return mat;
}

/**
 * Mengkloning hasil FBX beserta geometry & material, memastikan semua mesh visible & tidak ter-cull.
 * @param {THREE.Object3D} source
 * @param {boolean} [isCarpet=false]
 * @returns {THREE.Group}
 */
function cloneModelDeep(source, isCarpet = false) {
  source.updateMatrixWorld(true);
  const cloned = source.clone(true);

  cloned.traverse((child) => {
    if (!child.isMesh) return;
    child.visible = true;
    child.frustumCulled = true;
    child.castShadow = !isCarpet;
    child.receiveShadow = true;

    if (child.geometry && !child.geometry.boundingSphere) {
      child.geometry.computeBoundingBox();
      child.geometry.computeBoundingSphere();
    }

    if (Array.isArray(child.material)) {
      child.material.forEach((m) => normalizeMaterial(m, isCarpet));
    } else if (child.material) {
      normalizeMaterial(child.material, isCarpet);
    }
  });

  return cloned;
}

/**
 * Memuat file FBX sekali dan menyimpannya di cache.
 * @param {string} url
 * @returns {Promise<THREE.Group>}
 */
function loadTemplate(url) {
  if (!modelCache.has(url)) {
    const promise = new Promise((resolve, reject) => {
      loader.load(
        url,
        (fbx) => {
          fbx.updateMatrixWorld(true);
          resolve(fbx);
        },
        undefined,
        (err) => {
          console.error('[ModelLoader] GAGAL:', url, err);
          reject(err);
        }
      );
    });
    modelCache.set(url, promise);
  }
  return modelCache.get(url);
}

/**
 * Memuat model FBX ke dalam wrapper THREE.Group yang aman:
 * - Reset transform clone, auto-scale dengan multiplyScalar, hitung ulang Box3,
 *   pusatkan X/Z ke 0 dan napakkan min.y ke 0 di dalam wrapper.
 * - Atur position & rotationY pada wrapper luar.
 * @param {string} filename Nama file persis di public/models/ (case-sensitive)
 * @param {{
 *   targetHeight?: number,
 *   targetSize?: number,
 *   position?: { x?: number, y?: number, z?: number },
 *   rotationY?: number
 * }} [options]
 * @returns {Promise<THREE.Group>}
 */
export async function loadAndFitModel(filename, options = {}) {
  const {
    targetHeight = 1.0,
    targetSize = 0,
    position = { x: 0, y: 0, z: 0 },
    rotationY = 0
  } = options;

  const url = `/models/${filename}`;
  const isCarpet = /carpet/i.test(filename);

  try {
    const template = await loadTemplate(url);
    const clone = cloneModelDeep(template, isCarpet);

    const wrapper = new THREE.Group();
    wrapper.name = `FBX_${filename.replace(/\.fbx$/i, '')}`;
    wrapper.add(clone);

    // Reset transform dasar clone sebelum pengukuran Box3 awal
    clone.position.set(0, 0, 0);
    clone.rotation.set(0, 0, 0);
    clone.updateMatrixWorld(true);

    const box1 = new THREE.Box3().setFromObject(clone);
    const size = box1.getSize(new THREE.Vector3());

    let scaleFactor = 1;
    if (targetSize > 0) {
      const maxXZ = Math.max(size.x, size.z);
      if (maxXZ > 0.0001) {
        scaleFactor = targetSize / maxXZ;
      }
    } else if (targetHeight > 0 && size.y > 0.0001) {
      scaleFactor = targetHeight / size.y;
    }

    if (Number.isFinite(scaleFactor) && scaleFactor > 0) {
      clone.scale.multiplyScalar(scaleFactor);
    }

    // WAJIB hitung ulang Box3 SETELAH scaling
    clone.updateMatrixWorld(true);
    const box2 = new THREE.Box3().setFromObject(clone);
    const center = box2.getCenter(new THREE.Vector3());

    clone.position.x -= center.x;
    clone.position.z -= center.z;
    clone.position.y -= box2.min.y;
    clone.updateMatrixWorld(true);

    // Atur posisi & rotasi pada wrapper luar
    wrapper.position.set(position.x ?? 0, position.y ?? 0, position.z ?? 0);
    wrapper.rotation.y = rotationY || 0;
    wrapper.updateMatrixWorld(true);

    if (diagnosticLogCount < 2) {
      diagnosticLogCount += 1;
      const finalBox = new THREE.Box3().setFromObject(wrapper);
      const finalSize = finalBox.getSize(new THREE.Vector3());
      console.log('[ModelLoader] DIAG:', url, {
        finalSize: {
          x: Number(finalSize.x.toFixed(2)),
          y: Number(finalSize.y.toFixed(2)),
          z: Number(finalSize.z.toFixed(2))
        },
        worldPos: {
          x: wrapper.position.x,
          y: wrapper.position.y,
          z: wrapper.position.z
        }
      });
    }

    return wrapper;
  } catch (err) {
    console.error('[ModelLoader] GAGAL:', url, err);
    throw err;
  }
}

/**
 * Memuat file GLB sekali saja sebagai template terskala & menapak lantai (y = 0).
 * Kloning menggunakan `.clone(true)` berbagi geometry & material yang sama untuk performa optimal.
 * @param {string} url
 * @param {{ targetHeight?: number }} [options]
 * @returns {Promise<{template: THREE.Group, size: THREE.Vector3, scaleFactor: number}>}
 */
export function loadGLBTemplate(url, { targetHeight = 0.9 } = {}) {
  const cacheKey = `${url}|${targetHeight}`;
  if (!glbTemplateCache.has(cacheKey)) {
    const promise = new Promise((resolve, reject) => {
      gltfLoader.load(
        url,
        (gltf) => {
          const root = gltf.scene || gltf.scenes?.[0];
          if (!root) {
            reject(new Error(`GLB tidak memiliki scene: ${url}`));
            return;
          }

          root.traverse((child) => {
            if (!child.isMesh) return;
            child.visible = true;
            child.frustumCulled = true;
            child.castShadow = true;
            child.receiveShadow = true;
            if (child.geometry) {
              child.geometry.computeBoundingBox();
              child.geometry.computeBoundingSphere();
            }
          });

          root.updateMatrixWorld(true);
          const rawBox = new THREE.Box3().setFromObject(root);
          const rawSize = rawBox.getSize(new THREE.Vector3());
          let scaleFactor = 1;
          if (targetHeight > 0 && rawSize.y > 0.0001) {
            scaleFactor = targetHeight / rawSize.y;
            root.scale.multiplyScalar(scaleFactor);
          }

          root.updateMatrixWorld(true);
          const scaledBox = new THREE.Box3().setFromObject(root);
          const center = scaledBox.getCenter(new THREE.Vector3());
          root.position.x -= center.x;
          root.position.z -= center.z;
          root.position.y -= scaledBox.min.y;
          root.updateMatrixWorld(true);

          const template = new THREE.Group();
          template.add(root);
          template.updateMatrixWorld(true);

          const finalBox = new THREE.Box3().setFromObject(template);
          const size = finalBox.getSize(new THREE.Vector3());
          resolve({ template, size, scaleFactor });
        },
        undefined,
        (err) => {
          console.error('[ModelLoader] GAGAL GLB:', url, err);
          reject(err);
        }
      );
    });
    glbTemplateCache.set(cacheKey, promise);
  }
  return glbTemplateCache.get(cacheKey);
}
