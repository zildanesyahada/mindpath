import * as THREE from 'three';
import { EXRLoader } from 'three/examples/jsm/loaders/EXRLoader.js';

THREE.Cache.enabled = true;
const loader = new THREE.TextureLoader();
const exrLoader = new EXRLoader();

const texturePromiseCache = new Map();
const exrPromiseCache = new Map();

let maxAnisotropy = 8;

/**
 * Mengatur nilai anisotropy maksimal dari WebGLRenderer (maks 16).
 * @param {number} rendererMax
 */
export function setPBRAnisotropy(rendererMax) {
  if (typeof rendererMax === 'number' && rendererMax > 0) {
    maxAnisotropy = Math.min(16, Math.max(8, rendererMax));
  }
}

export const PBR_SETS = Object.freeze({
  tile: {
    color: '/texture/tile/Tiles043_1K-JPG_Color.jpg',
    normal: '/texture/tile/Tiles043_1K-JPG_NormalGL.jpg',
    roughness: '/texture/tile/Tiles043_1K-JPG_Roughness.jpg',
    unitPerRepeat: 2.6,
    normalScale: 0.8
  },
  wood_floor: {
    color: '/texture/wood_floor/WoodFloor051_1K-JPG_Color.jpg',
    normal: '/texture/wood_floor/WoodFloor051_1K-JPG_NormalGL.jpg',
    roughness: '/texture/wood_floor/WoodFloor051_1K-JPG_Roughness.jpg',
    unitPerRepeat: 2.0,
    normalScale: 0.7
  },
  brick_wall: {
    color: '/texture/brick/textures/plaster_brick_pattern_diff_1k.jpg',
    normal: '/texture/brick/textures/plaster_brick_pattern_nor_gl_1k.exr',
    roughness: '/texture/brick/textures/plaster_brick_pattern_rough_1k.exr',
    unitPerRepeat: 2.8,
    normalScale: 0.7
  }
});

function configureMipmapsAndRepeat(tex, repeatU, repeatV, isColor = false) {
  tex.wrapS = THREE.RepeatWrapping;
  tex.wrapT = THREE.RepeatWrapping;
  tex.repeat.set(Math.max(0.25, repeatU), Math.max(0.25, repeatV));
  tex.generateMipmaps = true;
  tex.minFilter = THREE.LinearMipmapLinearFilter;
  tex.magFilter = THREE.LinearFilter;
  tex.anisotropy = maxAnisotropy;
  if (isColor) {
    tex.colorSpace = THREE.SRGBColorSpace;
  }
  tex.needsUpdate = true;
  return tex;
}

function loadCachedTexture(url) {
  if (!texturePromiseCache.has(url)) {
    const promise = loader.loadAsync(url).catch((err) => {
      console.error('[PBRTexture] GAGAL memuat:', url, err);
      return null;
    });
    texturePromiseCache.set(url, promise);
  }
  return texturePromiseCache.get(url);
}

function loadCachedEXR(url) {
  if (!exrPromiseCache.has(url)) {
    const promise = exrLoader.loadAsync(url).catch((err) => {
      console.error('[PBRTexture] GAGAL memuat EXR:', url, err);
      return null;
    });
    exrPromiseCache.set(url, promise);
  }
  return exrPromiseCache.get(url);
}

function bindClonedMap(promise, mat, prop, repeatU, repeatV, isColor = false) {
  promise.then((baseTex) => {
    if (!baseTex) return;
    const cloned = baseTex.clone();
    configureMipmapsAndRepeat(cloned, repeatU, repeatV, isColor);
    mat[prop] = cloned;
    mat.needsUpdate = true;
  });
}

/**
 * Membuat MeshStandardMaterial PBR (`tile` atau `wood_floor`) dengan clone tekstur & repeat otomatis.
 * @param {'tile' | 'wood_floor'} type
 * @param {number} width
 * @param {number} depth
 * @param {{ polygonOffset?: boolean }} [options]
 * @returns {THREE.MeshStandardMaterial}
 */
export function createTiledPBRMaterial(type, width, depth, options = {}) {
  const cfg = PBR_SETS[type];
  if (!cfg) {
    throw new Error(`Tipe tekstur PBR tidak dikenal: ${type}`);
  }

  const repeatU = width / cfg.unitPerRepeat;
  const repeatV = depth / cfg.unitPerRepeat;

  const mat = new THREE.MeshStandardMaterial({
    color: 0xffffff,
    normalScale: new THREE.Vector2(cfg.normalScale, cfg.normalScale),
    roughness: type === 'tile' ? 0.75 : 0.85,
    metalness: type === 'tile' ? 0.04 : 0.02
  });

  if (options.polygonOffset) {
    mat.polygonOffset = true;
    mat.polygonOffsetFactor = -2;
    mat.polygonOffsetUnits = -2;
  }

  bindClonedMap(loadCachedTexture(cfg.color), mat, 'map', repeatU, repeatV, true);
  bindClonedMap(loadCachedTexture(cfg.normal), mat, 'normalMap', repeatU, repeatV, false);
  bindClonedMap(loadCachedTexture(cfg.roughness), mat, 'roughnessMap', repeatU, repeatV, false);

  return mat;
}

/**
 * Membuat MeshStandardMaterial PBR dinding (`plaster_brick_pattern`) dengan clone tekstur & repeat proporsional.
 * @param {number} wallLength
 * @param {number} wallHeight
 * @returns {THREE.MeshStandardMaterial}
 */
export function createWallPBRMaterial(wallLength, wallHeight) {
  const cfg = PBR_SETS.brick_wall;
  const repeatU = Math.max(0.25, wallLength / cfg.unitPerRepeat);
  const repeatV = Math.max(0.25, wallHeight / cfg.unitPerRepeat);

  const mat = new THREE.MeshStandardMaterial({
    color: 0xf8fafc,
    normalScale: new THREE.Vector2(cfg.normalScale, cfg.normalScale),
    roughness: 0.9,
    metalness: 0.02
  });

  bindClonedMap(loadCachedTexture(cfg.color), mat, 'map', repeatU, repeatV, true);
  bindClonedMap(loadCachedEXR(cfg.normal), mat, 'normalMap', repeatU, repeatV, false);
  bindClonedMap(loadCachedEXR(cfg.roughness), mat, 'roughnessMap', repeatU, repeatV, false);

  return mat;
}
