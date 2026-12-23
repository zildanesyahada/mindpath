/**
 * Manajemen Pengaturan Lokal (Grafik, Audio, UI Guide)
 * MindPath Academy 3D
 */

export const SETTINGS_STORAGE_KEY = 'mindpath_academy_3d_settings_v1';

export const DEFAULT_SETTINGS = Object.freeze({
  graphicsQuality: 'high', // 'low' | 'medium' | 'high'
  musicEnabled: true,
  sfxVolume: 0.8,
  ambientVolume: 0.45,
  showUiGuide: true
});

function clamp01(val, fallback) {
  const n = Number(val);
  if (!Number.isFinite(n)) return fallback;
  return Math.max(0, Math.min(1, n));
}

export function normalizeSettings(raw) {
  const src = raw && typeof raw === 'object' ? raw : {};
  const validQualities = ['low', 'medium', 'high'];
  const musicEnabled =
    typeof src.musicEnabled === 'boolean'
      ? src.musicEnabled
      : typeof src.musicVolume === 'number'
        ? src.musicVolume > 0
        : DEFAULT_SETTINGS.musicEnabled;

  return {
    graphicsQuality: validQualities.includes(src.graphicsQuality)
      ? src.graphicsQuality
      : DEFAULT_SETTINGS.graphicsQuality,
    musicEnabled,
    sfxVolume: clamp01(src.sfxVolume, DEFAULT_SETTINGS.sfxVolume),
    ambientVolume: clamp01(src.ambientVolume, DEFAULT_SETTINGS.ambientVolume),
    showUiGuide: typeof src.showUiGuide === 'boolean' ? src.showUiGuide : DEFAULT_SETTINGS.showUiGuide
  };
}

export function loadSettings() {
  try {
    if (typeof globalThis === 'undefined' || !globalThis.localStorage) {
      return { ...DEFAULT_SETTINGS };
    }
    const raw = globalThis.localStorage.getItem(SETTINGS_STORAGE_KEY);
    if (!raw) return { ...DEFAULT_SETTINGS };
    return normalizeSettings(JSON.parse(raw));
  } catch {
    return { ...DEFAULT_SETTINGS };
  }
}

export function saveSettings(partial) {
  const merged = normalizeSettings({ ...loadSettings(), ...partial });
  try {
    if (typeof globalThis !== 'undefined' && globalThis.localStorage) {
      globalThis.localStorage.setItem(SETTINGS_STORAGE_KEY, JSON.stringify(merged));
    }
  } catch {
    // Abaikan di mode private / non-browser
  }
  return merged;
}
