import * as THREE from 'three';

THREE.Cache.enabled = true;
const loader = new THREE.TextureLoader();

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
  }
});

/**
 * Memuat tekstur dengan RepeatWrapping, anisotropy = 4, dan repeat proporsional.
 * @param {string} url
 * @param {number} repeatU
 * @param {number} repeatV
 * @param {boolean} isColor
 * @returns {THREE.Texture}
 */
function loadRepeatedTexture(url, repeatU, repeatV, isColor = false) {
  const tex = loader.load(
    url,
    (loaded) => {
      loaded.needsUpdate = true;
    },
    undefined,
    (err) => {
      console.error('[PBRTexture] GAGAL memuat:', url, err);
    }
  );
  tex.wrapS = THREE.RepeatWrapping;
  tex.wrapT = THREE.RepeatWrapping;
  tex.repeat.set(Math.max(0.5, repeatU), Math.max(0.5, repeatV));
  tex.anisotropy = 4;
  if (isColor) {
    tex.colorSpace = THREE.SRGBColorSpace;
  }
  return tex;
}

/**
 * Membuat MeshStandardMaterial PBR (`tile` atau `wood_floor`) dengan skala repeat otomatis
 * berdasarkan dimensi (width, depth) mesh lantai.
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

  const map = loadRepeatedTexture(cfg.color, repeatU, repeatV, true);
  const normalMap = loadRepeatedTexture(cfg.normal, repeatU, repeatV, false);
  const roughnessMap = loadRepeatedTexture(cfg.roughness, repeatU, repeatV, false);

  const mat = new THREE.MeshStandardMaterial({
    color: 0xffffff,
    map,
    normalMap,
    normalScale: new THREE.Vector2(cfg.normalScale, cfg.normalScale),
    roughnessMap,
    roughness: type === 'tile' ? 0.75 : 0.85,
    metalness: type === 'tile' ? 0.04 : 0.02
  });

  if (options.polygonOffset) {
    mat.polygonOffset = true;
    mat.polygonOffsetFactor = -1;
    mat.polygonOffsetUnits = -1;
  }

  return mat;
}
