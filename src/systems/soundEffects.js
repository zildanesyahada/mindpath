/**
 * Efek Suara Prosedural Offline (Web Audio API)
 * MindPath Academy 3D
 *
 * 100% berjalan lokal tanpa dependensi file audio eksternal dan aman jika AudioContext diblokir.
 */

let audioCtx = null;
let noiseBuffer = null;
let sfxMasterVolume = 0.8;
let audioHardwarePrimed = false;

export function setSfxVolume(vol) {
  const n = Number(vol);
  if (Number.isFinite(n)) {
    sfxMasterVolume = Math.max(0, Math.min(1, n));
  }
}

export function getSfxVolume() {
  return sfxMasterVolume;
}

function getAudioContext() {
  try {
    if (typeof window === 'undefined') return null;
    const Ctx = window.AudioContext || window.webkitAudioContext;
    if (!Ctx) return null;
    if (!audioCtx) {
      audioCtx = new Ctx();
    }
    if (audioCtx.state === 'suspended') {
      audioCtx.resume().catch(() => {});
    }
    return audioCtx;
  } catch {
    return null;
  }
}

export function unlockAudioContext() {
  try {
    const ctx = getAudioContext();
    if (!ctx) return null;
    if (ctx.state === 'suspended') {
      ctx.resume().catch(() => {});
    }
    if (!audioHardwarePrimed) {
      const buf = ctx.createBuffer(1, 1, 22050);
      const src = ctx.createBufferSource();
      src.buffer = buf;
      src.connect(ctx.destination);
      src.start(0);
      audioHardwarePrimed = true;
    }
    return ctx;
  } catch {
    return null;
  }
}

if (typeof window !== 'undefined') {
  const wakeEvents = ['touchstart', 'touchend', 'click', 'pointerdown', 'keydown'];
  const onWake = () => {
    const ctx = unlockAudioContext();
    if (ctx && ctx.state === 'running') {
      wakeEvents.forEach((ev) => window.removeEventListener(ev, onWake, true));
    }
  };
  wakeEvents.forEach((ev) => window.addEventListener(ev, onWake, { capture: true, passive: true }));
}

function getNoiseBuffer(ctx) {
  if (noiseBuffer && noiseBuffer.sampleRate === ctx.sampleRate) {
    return noiseBuffer;
  }
  const length = Math.floor(ctx.sampleRate * 0.2);
  const buffer = ctx.createBuffer(1, length, ctx.sampleRate);
  const data = buffer.getChannelData(0);
  for (let i = 0; i < length; i++) {
    data[i] = (Math.random() * 2 - 1) * Math.exp(-i / (ctx.sampleRate * 0.04));
  }
  noiseBuffer = buffer;
  return buffer;
}

function playTone(freq, duration = 0.08, type = 'sine', gainPeak = 0.06, delay = 0, endFreq = null) {
  if (sfxMasterVolume <= 0.001) return;
  try {
    const ctx = getAudioContext();
    if (!ctx) return;

    const scaledGain = Math.max(0.0002, gainPeak * sfxMasterVolume);
    const now = ctx.currentTime + delay;
    const osc = ctx.createOscillator();
    const gain = ctx.createGain();

    osc.type = type;
    osc.frequency.setValueAtTime(freq, now);
    if (endFreq !== null) {
      osc.frequency.exponentialRampToValueAtTime(Math.max(40, endFreq), now + duration);
    }

    gain.gain.setValueAtTime(0.0001, now);
    gain.gain.exponentialRampToValueAtTime(scaledGain, now + 0.01);
    gain.gain.exponentialRampToValueAtTime(0.0001, now + duration);

    osc.connect(gain);
    gain.connect(ctx.destination);

    osc.start(now);
    osc.stop(now + duration + 0.02);
  } catch {
    // Abaikan jika browser memblokir autoplay audio
  }
}

function playFilteredNoise(filterFreq, duration = 0.07, gainPeak = 0.04, q = 1.4, delay = 0) {
  if (sfxMasterVolume <= 0.001) return;
  try {
    const ctx = getAudioContext();
    if (!ctx) return;

    const scaledGain = Math.max(0.0002, gainPeak * sfxMasterVolume);
    const now = ctx.currentTime + delay;
    const src = ctx.createBufferSource();
    src.buffer = getNoiseBuffer(ctx);

    const filter = ctx.createBiquadFilter();
    filter.type = 'bandpass';
    filter.frequency.setValueAtTime(filterFreq, now);
    filter.Q.setValueAtTime(q, now);

    const gain = ctx.createGain();
    gain.gain.setValueAtTime(0.0001, now);
    gain.gain.exponentialRampToValueAtTime(scaledGain, now + 0.008);
    gain.gain.exponentialRampToValueAtTime(0.0001, now + duration);

    src.connect(filter);
    filter.connect(gain);
    gain.connect(ctx.destination);

    src.start(now);
    src.stop(now + duration + 0.02);
  } catch {
    // Abaikan jika audio diblokir
  }
}

export function playClick() {
  playTone(540, 0.055, 'triangle', 0.05, 0, 680);
}

export function playMenuSelect() {
  playTone(523.25, 0.075, 'triangle', 0.06, 0, 659.25);
  playTone(783.99, 0.12, 'sine', 0.065, 0.045, 1046.5);
}

export function playHover() {
  playTone(740, 0.032, 'sine', 0.03, 0, 820);
}

export function playInteract() {
  playTone(523.25, 0.08, 'sine', 0.05, 0);
  playTone(659.25, 0.1, 'sine', 0.05, 0.06);
}

export function playAnswer() {
  playTone(587.33, 0.07, 'triangle', 0.045, 0);
  playTone(783.99, 0.09, 'triangle', 0.045, 0.05);
}

export function playRoomComplete() {
  playTone(523.25, 0.1, 'sine', 0.055, 0);
  playTone(659.25, 0.1, 'sine', 0.055, 0.08);
  playTone(783.99, 0.14, 'sine', 0.06, 0.16);
  playTone(1046.5, 0.22, 'sine', 0.06, 0.25);
}

export function playAssessmentComplete() {
  const notes = [523.25, 659.25, 783.99, 1046.5, 1318.51];
  notes.forEach((n, idx) => {
    playTone(n, idx === notes.length - 1 ? 0.35 : 0.12, 'triangle', 0.06, idx * 0.085);
  });
}

export function playFootstep(isSprint = false, surface = 'tile') {
  const pitchShift = 0.9 + Math.random() * 0.2;
  const isWood = surface === 'wood';
  const thudFreq = (isWood ? (isSprint ? 155 : 130) : (isSprint ? 115 : 92)) * pitchShift;
  const tapFreq = (isWood ? 920 : 1450) * pitchShift;
  const scuffFreq = (isWood ? 1600 : 2100) * pitchShift;

  // Hentakan tumit (low thud) + sentuhan sol di keramik/kayu
  playTone(thudFreq, isSprint ? 0.07 : 0.06, 'sine', isSprint ? 0.065 : 0.042, 0, 48);
  playFilteredNoise(tapFreq, isSprint ? 0.055 : 0.045, isSprint ? 0.055 : 0.036, 1.8, 0);
  playFilteredNoise(scuffFreq, isSprint ? 0.045 : 0.038, isSprint ? 0.032 : 0.02, 2.2, 0.012);
}

export function playMenuOpen() {
  playTone(440, 0.07, 'triangle', 0.04, 0, 587.33);
  playTone(659.25, 0.09, 'sine', 0.045, 0.045, 880);
}

export function playMenuClose() {
  playTone(620, 0.07, 'triangle', 0.038, 0, 420);
  playTone(420, 0.08, 'sine', 0.032, 0.04, 320);
}

export function playMapOpen() {
  playFilteredNoise(1400, 0.09, 0.032, 0.9, 0);
  playTone(493.88, 0.07, 'sine', 0.04, 0.02);
  playTone(739.99, 0.11, 'sine', 0.045, 0.07);
}

export function playMapClose() {
  playFilteredNoise(950, 0.08, 0.028, 1.1, 0);
  playTone(587.33, 0.08, 'sine', 0.035, 0.02, 392);
}

export function playZoomTick(zoomIn = true) {
  playTone(zoomIn ? 760 : 520, 0.032, 'sine', 0.022, 0, zoomIn ? 860 : 440);
}

export function playCursorToggle(isFree = true) {
  if (isFree) {
    playTone(587.33, 0.06, 'sine', 0.04, 0);
    playTone(880, 0.08, 'sine', 0.04, 0.05);
  } else {
    playTone(783.99, 0.06, 'sine', 0.04, 0);
    playTone(523.25, 0.08, 'sine', 0.04, 0.05);
  }
}

export function playGuideActivate() {
  const notes = [523.25, 659.25, 783.99];
  notes.forEach((n, idx) => {
    playTone(n, 0.1, 'sine', 0.045, idx * 0.055);
  });
}
