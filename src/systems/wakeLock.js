/**
 * Screen Wake Lock Manager — Mencegah layar perangkat mati saat bermain
 * Menggunakan Screen Wake Lock API dengan fallback aman untuk browser yang belum mendukung.
 */

let wakeLockSentinel = null;
let keepAwakeEnabled = false;
let listenerBound = false;

async function acquireWakeLock() {
  if (!keepAwakeEnabled) return;
  try {
    if (typeof navigator === 'undefined' || !('wakeLock' in navigator)) return;
    if (document.visibilityState !== 'visible') return;
    if (wakeLockSentinel && !wakeLockSentinel.released) return;
    wakeLockSentinel = await navigator.wakeLock.request('screen');
  } catch {
    // Abaikan jika browser/baterai menolak Wake Lock
  }
}

function handleVisibilityChange() {
  if (document.visibilityState === 'visible' && keepAwakeEnabled) {
    acquireWakeLock();
  }
}

export function setScreenWakeLock(enabled) {
  keepAwakeEnabled = Boolean(enabled);

  if (typeof document !== 'undefined' && !listenerBound) {
    listenerBound = true;
    document.addEventListener('visibilitychange', handleVisibilityChange);
  }

  if (keepAwakeEnabled) {
    acquireWakeLock();
  } else if (wakeLockSentinel) {
    try {
      wakeLockSentinel.release().catch(() => {});
    } catch {
      // Abaikan
    }
    wakeLockSentinel = null;
  }
}
