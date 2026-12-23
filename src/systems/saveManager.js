/**
 * Save Manager — Manajemen Simpan/Muat Progres ke localStorage
 * MindPath Academy 3D - Fase 1
 *
 * Seluruh operasi dibungkus try/catch agar aman di lingkungan offline,
 * mode private/incognito browser (SecurityError/QuotaExceededError),
 * maupun lingkungan non-browser (Node.js).
 */

export const DEFAULT_STORAGE_KEY = 'mindpath_academy_3d_progress_v1';
export const FEEDBACK_STORAGE_KEY = 'mindpath_academy_3d_records_v1';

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

/**
 * Memuat daftar riwayat sesi & umpan balik untuk ekspor CSV lokal.
 * @param {string} [storageKey=FEEDBACK_STORAGE_KEY]
 * @param {Storage} [customStorage]
 * @returns {Array<object>}
 */
export function loadSessionRecords(storageKey = FEEDBACK_STORAGE_KEY, customStorage) {
  try {
    const storage = resolveStorage(customStorage);
    if (!storage) return [];
    const raw = storage.getItem(storageKey);
    if (!raw) return [];
    const parsed = JSON.parse(raw);
    return Array.isArray(parsed) ? parsed : [];
  } catch {
    return [];
  }
}

/**
 * Menyimpan atau memperbarui (upsert berdasarkan sessionId) catatan hasil sesi & feedback.
 * @param {object} record
 * @param {string} [storageKey=FEEDBACK_STORAGE_KEY]
 * @param {Storage} [customStorage]
 * @returns {boolean}
 */
export function appendSessionRecord(record, storageKey = FEEDBACK_STORAGE_KEY, customStorage) {
  try {
    const storage = resolveStorage(customStorage);
    if (!storage || !record?.sessionId) return false;

    const existing = loadSessionRecords(storageKey, storage);
    const nextRecord = {
      ...record,
      updatedAt: new Date().toISOString()
    };

    const idx = existing.findIndex((item) => item?.sessionId === record.sessionId);
    if (idx >= 0) {
      existing[idx] = { ...existing[idx], ...nextRecord };
    } else {
      existing.push(nextRecord);
    }

    storage.setItem(storageKey, JSON.stringify(existing));
    return true;
  } catch {
    return false;
  }
}

function escapeCsvCell(value) {
  const str = String(value ?? '');
  if (/[",\r\n]/.test(str)) {
    return `"${str.replace(/"/g, '""')}"`;
  }
  return str;
}

/**
 * Membentuk string CSV berformat UTF-8 BOM dari daftar rekam sesi pameran.
 * @param {Array<object>} records
 * @returns {string}
 */
export function buildCSVContent(records = []) {
  const headers = [
    'Session ID',
    'Waktu',
    'Nama Pengunjung',
    'Asal',
    'C1 (R)',
    'C2 (I)',
    'C3 (A)',
    'C4 (S)',
    'C5 (E)',
    'C6 (C)',
    'Bidang Karier Utama',
    'Nilai Total (N)',
    'Rating',
    'Komentar'
  ];

  const rows = records.map((rec) => {
    const s = rec?.riasecScores || {};
    return [
      rec?.sessionId ?? '',
      rec?.updatedAt ?? rec?.createdAt ?? '',
      rec?.visitorName ?? '',
      rec?.visitorOrigin ?? 'Umum',
      s.C1 ?? '',
      s.C2 ?? '',
      s.C3 ?? '',
      s.C4 ?? '',
      s.C5 ?? '',
      s.C6 ?? '',
      rec?.primaryCareerName ? `${rec.primaryCareerCode} - ${rec.primaryCareerName}` : '',
      typeof rec?.topScore === 'number' ? rec.topScore.toFixed(2) : '',
      rec?.rating ?? '',
      rec?.comment ?? ''
    ]
      .map(escapeCsvCell)
      .join(',');
  });

  return `\uFEFF${headers.map(escapeCsvCell).join(',')}\r\n${rows.join('\r\n')}`;
}

/**
 * Mengunduh file CSV hasil rekam pameran langsung di browser (100% offline).
 * @param {Array<object>} records
 * @param {string} [filename]
 * @returns {boolean}
 */
export function downloadSessionsCSV(records = [], filename = 'mindpath-exhibition-records.csv') {
  try {
    if (typeof document === 'undefined' || typeof Blob === 'undefined') return false;
    const csv = buildCSVContent(records);
    const blob = new Blob([csv], { type: 'text/csv;charset=utf-8;' });
    const url = URL.createObjectURL(blob);
    const link = document.createElement('a');
    link.href = url;
    link.download = filename;
    link.style.display = 'none';
    document.body.appendChild(link);
    link.click();
    document.body.removeChild(link);
    setTimeout(() => URL.revokeObjectURL(url), 1000);
    return true;
  } catch {
    return false;
  }
}
