/**
 * Save Manager — Manajemen Simpan/Muat Progres ke localStorage
 * MindPath Academy 3D - Fase 1
 *
 * Seluruh operasi dibungkus try/catch agar aman di lingkungan offline,
 * mode private/incognito browser (SecurityError/QuotaExceededError),
 * maupun lingkungan non-browser (Node.js).
 */

export const DEFAULT_STORAGE_KEY = 'mindpath_academy_3d_progress_v1';

/**
 * Mengambil referensi storage secara aman.
 * @param {Storage} [customStorage]
 * @returns {Storage | null}
 */
function resolveStorage(customStorage) {
  try {
    if (customStorage) {
      return customStorage;
    }
    if (typeof globalThis !== 'undefined' && globalThis.localStorage) {
      return globalThis.localStorage;
    }
    return null;
  } catch {
    return null;
  }
}

/**
 * Menyimpan progres permainan ke localStorage.
 * @param {object} progressData
 * @param {string} [storageKey=DEFAULT_STORAGE_KEY]
 * @param {Storage} [customStorage]
 * @returns {boolean} true jika berhasil disimpan, false jika gagal/diblokir
 */
export function saveProgress(
  progressData,
  storageKey = DEFAULT_STORAGE_KEY,
  customStorage
) {
  try {
    const storage = resolveStorage(customStorage);
    if (!storage) {
      return false;
    }
    const payload = {
      ...progressData,
      updatedAt: new Date().toISOString()
    };
    storage.setItem(storageKey, JSON.stringify(payload));
    return true;
  } catch {
    return false;
  }
}

/**
 * Memuat progres permainan dari localStorage.
 * @param {string} [storageKey=DEFAULT_STORAGE_KEY]
 * @param {Storage} [customStorage]
 * @returns {object | null} Data progres atau null jika kosong/rusak/tidak tersedia
 */
export function loadProgress(storageKey = DEFAULT_STORAGE_KEY, customStorage) {
  try {
    const storage = resolveStorage(customStorage);
    if (!storage) {
      return null;
    }
    const raw = storage.getItem(storageKey);
    if (!raw) {
      return null;
    }
    return JSON.parse(raw);
  } catch {
    return null;
  }
}

/**
 * Menghapus progres permainan dari localStorage.
 * @param {string} [storageKey=DEFAULT_STORAGE_KEY]
 * @param {Storage} [customStorage]
 * @returns {boolean}
 */
export function clearProgress(storageKey = DEFAULT_STORAGE_KEY, customStorage) {
  try {
    const storage = resolveStorage(customStorage);
    if (!storage) {
      return false;
    }
    storage.removeItem(storageKey);
    return true;
  } catch {
    return false;
  }
}

/**
 * Memeriksa apakah ada data progres tersimpan yang valid.
 * @param {string} [storageKey=DEFAULT_STORAGE_KEY]
 * @param {Storage} [customStorage]
 * @returns {boolean}
 */
export function hasSavedProgress(storageKey = DEFAULT_STORAGE_KEY, customStorage) {
  return loadProgress(storageKey, customStorage) !== null;
}
