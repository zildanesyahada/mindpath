# MindPath Academy 3D

**MindPath Academy 3D** adalah game edukasi eksplorasi kampus indoor 3D dan asesmen minat karier interaktif berbasis **RIASEC** dengan metode **Profile Matching (Kusrini, 2007)**, dibangun menggunakan **Vite + Three.js** (100% offline-ready).

## Fitur Saat Ini
- **Fase 1 (Fondasi & SPK):**
  - 6 ruangan/mentor RIASEC (`C1`–`C3` di Lantai 1, `C4`–`C6` di Lantai 2) dengan 24 skenario dan 72 opsi pengecoh kontekstual unik (`src/data/roomsData.js`).
  - Mesin SPK Profile Matching Kusrini (`src/systems/profileMatching.js`) dengan bobot gap `-4` s.d. `+4`, 2 Core Factor (`60%`), 4 Secondary Factor (`40%`), dan competition ranking dengan toleransi `1e-9`.
  - Manajemen progres `localStorage` aman untuk mode offline & private browser (`src/systems/saveManager.js`).
- **Fase 2 (Engine 3D Placeholder):**
  - Gedung kampus indoor 2 lantai dengan atrium terbuka, mezanin berpagar kaca, tangga ramp, dan 6 ruangan berwarna placeholder (`src/engine/BuildingBuilder.js`).
  - Pemisahan collider per lantai (`collidersFloor1` & `collidersFloor2`) dan deteksi ramp tangga (`src/engine/CollisionSystem.js`).
  - Kontrol 3rd-person `WASD`/Arrow Keys (`src/engine/PlayerController.js`) dan kamera dengan raycast anti-tembus dinding/plafon (`src/engine/CameraController.js`).

## Instalasi
```bash
npm install
```

## Menjalankan Aplikasi (Development)
```bash
npm run dev
```
Buka URL lokal yang ditampilkan Vite (default: `http://localhost:5173/`).

## Menjalankan Pengujian SPK
```bash
npm run test:spk
```
