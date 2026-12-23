import { initializeApp, getApps } from 'firebase/app';
import {
  createUserWithEmailAndPassword,
  getAuth,
  onAuthStateChanged,
  signInWithEmailAndPassword,
  signOut,
  updateProfile
} from 'firebase/auth';
import {
  addDoc,
  collection,
  deleteDoc,
  doc,
  getDoc,
  getFirestore,
  limit,
  onSnapshot,
  orderBy,
  query,
  serverTimestamp,
  setDoc,
  updateDoc
} from 'firebase/firestore';
import { FIREBASE_CONFIG } from '../config/firebaseConfig.js';
import { CRITERIA_CODES } from './profileMatching.js';

let appInstance = null;
let authInstance = null;
let dbInstance = null;

/** @type {'idle' | 'online' | 'auth-disabled' | 'offline'} */
let cloudStatus = 'idle';

function ensureInitialized() {
  if (!appInstance) {
    appInstance = getApps().length > 0 ? getApps()[0] : initializeApp(FIREBASE_CONFIG);
    authInstance = getAuth(appInstance);
    dbInstance = getFirestore(appInstance);
  }
  return { app: appInstance, auth: authInstance, db: dbInstance };
}

export function getCloudStatus() {
  return cloudStatus;
}

export function getCurrentAuthUser() {
  try {
    const { auth } = ensureInitialized();
    return auth.currentUser;
  } catch {
    return null;
  }
}

export function subscribeAuthState(callback) {
  try {
    const { auth } = ensureInitialized();
    return onAuthStateChanged(auth, (user) => {
      if (user) cloudStatus = 'online';
      callback(user);
    });
  } catch {
    callback(null);
    return () => {};
  }
}

function mapAuthError(err) {
  const code = err?.code || '';
  if (code === 'auth/email-already-in-use') return 'Email sudah terdaftar. Silakan masuk (Login).';
  if (code === 'auth/invalid-email') return 'Format email tidak valid.';
  if (code === 'auth/weak-password') return 'Kata sandi minimal 6 karakter.';
  if (code === 'auth/invalid-credential' || code === 'auth/wrong-password' || code === 'auth/user-not-found') {
    return 'Email atau kata sandi salah.';
  }
  if (code === 'auth/operation-not-allowed') {
    return 'Login Email/Password belum diaktifkan di Firebase Console (Authentication → Sign-in method).';
  }
  if (code === 'auth/network-request-failed') {
    return 'Koneksi internet bermasalah. Periksa jaringan Anda.';
  }
  return err?.message || 'Gagal autentikasi akun. Coba lagi.';
}

function sanitizeAnswersByRoom(answersByRoom) {
  const clean = {};
  if (!answersByRoom || typeof answersByRoom !== 'object') return clean;
  for (const code of CRITERIA_CODES) {
    const arr = answersByRoom[code];
    if (Array.isArray(arr) && arr.length === 4) {
      clean[code] = arr.map((v) => (v === 1 ? 1 : 0));
    }
  }
  return clean;
}

function sanitizeRiasecScores(riasecScores) {
  if (!riasecScores || typeof riasecScores !== 'object') return null;
  const clean = {};
  for (const code of CRITERIA_CODES) {
    const val = Number(riasecScores[code]);
    if (!Number.isInteger(val) || val < 1 || val > 5) return null;
    clean[code] = val;
  }
  return clean;
}

function sanitizeCompletedRooms(completedRooms) {
  const list = completedRooms instanceof Set ? Array.from(completedRooms) : completedRooms;
  if (!Array.isArray(list)) return [];
  const valid = [];
  for (const code of list) {
    if (CRITERIA_CODES.includes(code) && !valid.includes(code)) {
      valid.push(code);
    }
  }
  return valid.slice(0, 6);
}

/**
 * Mendaftarkan akun baru (Email + Password + Nama + Asal Sekolah) dan menyimpan profil awal di `users/{uid}`.
 */
export async function registerAccount({ displayName, schoolOrigin, email, password }) {
  try {
    const { auth, db } = ensureInitialized();
    const cred = await createUserWithEmailAndPassword(auth, email.trim(), password);
    const user = cred.user;
    const cleanName = String(displayName || 'Siswa').trim().slice(0, 60) || 'Siswa';
    const cleanSchool = String(schoolOrigin || 'Umum').trim().slice(0, 80) || 'Umum';
    const cleanEmail = String(user.email || email).trim().slice(0, 120);

    await updateProfile(user, { displayName: cleanName }).catch(() => {});

    const profileData = {
      uid: user.uid,
      displayName: cleanName,
      schoolOrigin: cleanSchool,
      email: cleanEmail,
      completedRooms: [],
      answersByRoom: {},
      riasecScores: null,
      primaryCareerCode: '',
      primaryCareerName: '',
      topScore: 0,
      feedbackSubmitted: false
    };

    try {
      await setDoc(doc(db, 'users', user.uid), {
        ...profileData,
        createdAt: serverTimestamp(),
        updatedAt: serverTimestamp()
      });
      cloudStatus = 'online';
    } catch {
      cloudStatus = 'offline';
    }

    return { ok: true, user, profile: profileData };
  } catch (err) {
    return { ok: false, error: mapAuthError(err) };
  }
}

/**
 * Login akun yang sudah terdaftar dan memuat progres & hasil akhir dari `users/{uid}`.
 */
export async function loginAccount({ email, password }) {
  try {
    const { auth } = ensureInitialized();
    const cred = await signInWithEmailAndPassword(auth, email.trim(), password);
    const user = cred.user;
    const profile = await fetchUserAccountProfile(user);
    cloudStatus = 'online';
    return { ok: true, user, profile };
  } catch (err) {
    return { ok: false, error: mapAuthError(err) };
  }
}

/**
 * Logout akun & hapus presence multiplayer dari `players/{uid}`.
 */
export async function logoutAccount() {
  try {
    const { auth } = ensureInitialized();
    const uid = auth.currentUser?.uid;
    if (uid) {
      await removePlayerPresence(uid);
    }
    await signOut(auth);
    return true;
  } catch {
    return false;
  }
}

/**
 * Mengambil dokumen akun `users/{uid}` dari Firestore (membuat default bila belum ada).
 */
export async function fetchUserAccountProfile(user) {
  if (!user?.uid) return null;
  try {
    const { db } = ensureInitialized();
    const ref = doc(db, 'users', user.uid);
    const snap = await getDoc(ref);
    if (snap.exists()) {
      cloudStatus = 'online';
      return snap.data();
    }
    const fallbackProfile = {
      uid: user.uid,
      displayName: String(user.displayName || user.email?.split('@')[0] || 'Siswa').slice(0, 60),
      schoolOrigin: 'Umum',
      email: String(user.email || 'user@mindpath.local').slice(0, 120),
      completedRooms: [],
      answersByRoom: {},
      riasecScores: null,
      primaryCareerCode: '',
      primaryCareerName: '',
      topScore: 0,
      feedbackSubmitted: false
    };
    await setDoc(ref, {
      ...fallbackProfile,
      createdAt: serverTimestamp(),
      updatedAt: serverTimestamp()
    }).catch(() => {});
    return fallbackProfile;
  } catch {
    cloudStatus = 'offline';
    return {
      uid: user.uid,
      displayName: String(user.displayName || user.email?.split('@')[0] || 'Siswa').slice(0, 60),
      schoolOrigin: 'Umum',
      email: String(user.email || '').slice(0, 120),
      completedRooms: [],
      answersByRoom: {},
      riasecScores: null,
      primaryCareerCode: '',
      primaryCareerName: '',
      topScore: 0,
      feedbackSubmitted: false
    };
  }
}

/**
 * Menyimpan progres ruangan & hasil akhir SPK ke akun pengguna (`users/{uid}`).
 */
export async function saveUserAccountProgress(sessionData) {
  const user = getCurrentAuthUser();
  if (!user?.uid) return { synced: false, status: 'offline' };

  try {
    const { db } = ensureInitialized();
    const ref = doc(db, 'users', user.uid);

    const payload = {
      displayName: String(sessionData.visitorName || user.displayName || 'Siswa').trim().slice(0, 60) || 'Siswa',
      schoolOrigin: String(sessionData.visitorOrigin || 'Umum').trim().slice(0, 80) || 'Umum',
      completedRooms: sanitizeCompletedRooms(sessionData.completedRooms),
      answersByRoom: sanitizeAnswersByRoom(sessionData.answersByRoom),
      riasecScores: sanitizeRiasecScores(sessionData.riasecScores),
      primaryCareerCode: String(sessionData.primaryCareerCode || '').slice(0, 10),
      primaryCareerName: String(sessionData.primaryCareerName || '').slice(0, 120),
      topScore: Number.isFinite(Number(sessionData.topScore))
        ? Math.max(0, Math.min(5, Number(sessionData.topScore)))
        : 0,
      feedbackSubmitted: Boolean(sessionData.feedbackSubmitted),
      updatedAt: serverTimestamp()
    };

    try {
      await updateDoc(ref, payload);
    } catch (err) {
      if (err?.code === 'not-found') {
        await setDoc(ref, {
          uid: user.uid,
          email: String(user.email || 'user@mindpath.local').slice(0, 120),
          ...payload,
          createdAt: serverTimestamp()
        });
      } else {
        throw err;
      }
    }

    cloudStatus = 'online';
    return { synced: true, status: 'online' };
  } catch {
    cloudStatus = 'offline';
    return { synced: false, status: 'offline' };
  }
}

/**
 * Alias kompatibel untuk menyinkronkan sesi ke akun pengguna.
 */
export async function syncSessionToCloud(sessionData) {
  return saveUserAccountProgress(sessionData);
}

/**
 * Menyimpan umpan balik pengunjung ke koleksi `visitor_feedback/{feedbackId}`.
 */
export async function submitFeedbackToCloud(feedbackData) {
  const user = getCurrentAuthUser();
  if (!user?.uid) return { synced: false, status: cloudStatus };

  try {
    const { db } = ensureInitialized();
    const feedbackId = String(feedbackData.feedbackId || `${user.uid}_${Date.now()}`).slice(0, 100);
    const ratingNum = Math.round(Number(feedbackData.rating));
    const rating = Number.isInteger(ratingNum) ? Math.max(1, Math.min(5, ratingNum)) : 5;

    await setDoc(doc(db, 'visitor_feedback', feedbackId), {
      ownerUid: user.uid,
      sessionId: String(feedbackData.sessionId || user.uid).slice(0, 100),
      visitorName: String(feedbackData.visitorName || 'Siswa').trim().slice(0, 60) || 'Siswa',
      visitorOrigin: String(feedbackData.visitorOrigin || 'Umum').trim().slice(0, 80) || 'Umum',
      rating,
      comment: String(feedbackData.comment || '').trim().slice(0, 500),
      primaryCareerCode: String(feedbackData.primaryCareerCode || '').slice(0, 10),
      createdAt: serverTimestamp()
    });

    cloudStatus = 'online';
    return { synced: true, status: 'online' };
  } catch {
    cloudStatus = 'offline';
    return { synced: false, status: 'offline' };
  }
}

// ============================================================================
// Multiplayer Presence (`players/{uid}`) & Campus Chat (`chat_messages`)
// ============================================================================

export async function publishPlayerPresence(data) {
  const user = getCurrentAuthUser();
  if (!user?.uid) return false;

  try {
    const { db } = ensureInitialized();
    const ref = doc(db, 'players', user.uid);
    const clamp = (v, min, max) => Math.max(min, Math.min(max, Number(v) || 0));

    await setDoc(ref, {
      uid: user.uid,
      displayName: String(data.displayName || 'Siswa').trim().slice(0, 60) || 'Siswa',
      schoolOrigin: String(data.schoolOrigin || 'Umum').trim().slice(0, 80) || 'Umum',
      x: clamp(data.x, -30, 30),
      y: clamp(data.y, -2, 12),
      z: clamp(data.z, -20, 20),
      yaw: clamp(data.yaw, -10, 10),
      floor: data.floor === 2 ? 2 : 1,
      isMoving: Boolean(data.isMoving),
      isSprinting: Boolean(data.isSprinting),
      chatText: String(data.chatText || '').slice(0, 160),
      chatSeq: Math.max(0, Math.floor(Number(data.chatSeq) || 0)),
      lastSeen: serverTimestamp()
    });
    cloudStatus = 'online';
    return true;
  } catch {
    return false;
  }
}

export async function removePlayerPresence(uid) {
  if (!uid) return;
  try {
    const { db } = ensureInitialized();
    await deleteDoc(doc(db, 'players', uid));
  } catch {
    // Abaikan jika sudah terhapus / offline
  }
}

export function subscribePlayersPresence(onUpdate) {
  try {
    const { db } = ensureInitialized();
    return onSnapshot(
      collection(db, 'players'),
      (snap) => {
        const list = [];
        snap.forEach((docSnap) => {
          list.push(docSnap.data());
        });
        onUpdate(list);
      },
      () => {}
    );
  } catch {
    return () => {};
  }
}

export async function sendChatMessage({ displayName, schoolOrigin, text }) {
  const user = getCurrentAuthUser();
  const cleanText = String(text || '').trim().slice(0, 160);
  if (!user?.uid || !cleanText) return { ok: false };

  try {
    const { db } = ensureInitialized();
    await addDoc(collection(db, 'chat_messages'), {
      uid: user.uid,
      displayName: String(displayName || 'Siswa').trim().slice(0, 60) || 'Siswa',
      schoolOrigin: String(schoolOrigin || 'Umum').trim().slice(0, 80) || 'Umum',
      text: cleanText,
      createdAt: serverTimestamp()
    });
    cloudStatus = 'online';
    return { ok: true, text: cleanText };
  } catch {
    return { ok: false, text: cleanText };
  }
}

export function subscribeChatMessages(onMessages) {
  try {
    const { db } = ensureInitialized();
    const q = query(collection(db, 'chat_messages'), orderBy('createdAt', 'desc'), limit(25));
    return onSnapshot(
      q,
      (snap) => {
        const msgs = [];
        snap.forEach((docSnap) => {
          msgs.push({ id: docSnap.id, ...docSnap.data() });
        });
        msgs.reverse();
        onMessages(msgs);
      },
      () => {}
    );
  } catch {
    return () => {};
  }
}
