import assert from 'node:assert/strict';
import { ROOMS_DATA } from '../src/data/roomsData.js';
import {
  CAREER_PROFILES,
  TIE_EPSILON,
  calculateRiasecScores,
  getGapWeight,
  rankResultsWithTies,
  calculateProfileMatching
} from '../src/systems/profileMatching.js';
import {
  saveProgress,
  loadProgress,
  clearProgress,
  hasSavedProgress
} from '../src/systems/saveManager.js';

function assertAlmostEqual(actual, expected, message, epsilon = 1e-9) {
  assert.ok(
    Math.abs(actual - expected) < epsilon,
    `${message}: diharapkan ${expected}, diterima ${actual}`
  );
}

console.log('=== Verifikasi Fase 1: SPK Profile Matching & Integritas Data ===\n');

// ---------------------------------------------------------------------------
// a) Validasi Integritas roomsData.js
// ---------------------------------------------------------------------------
console.log('1. Menguji integritas src/data/roomsData.js...');

assert.equal(ROOMS_DATA.length, 6, 'Harus terdapat tepat 6 ruangan (C1-C6)');

const expectedFloors = {
  C1: 1,
  C2: 1,
  C3: 1,
  C4: 2,
  C5: 2,
  C6: 2
};

let totalScenarios = 0;
const distractorSet = new Set();
const allOptionsSet = new Set();

for (const room of ROOMS_DATA) {
  assert.ok(room.id in expectedFloors, `Kode ruangan tidak dikenal: ${room.id}`);
  assert.equal(
    room.floor,
    expectedFloors[room.id],
    `Properti floor untuk ${room.id} harus ${expectedFloors[room.id]}`
  );
  assert.equal(
    room.scenarios.length,
    4,
    `Ruangan ${room.id} harus memiliki tepat 4 skenario`
  );

  for (const scenario of room.scenarios) {
    totalScenarios += 1;
    assert.equal(
      scenario.options.length,
      4,
      `Skenario ${scenario.id} harus memiliki tepat 4 opsi`
    );

    const targets = scenario.options.filter((opt) => opt.isTarget === true);
    const distractors = scenario.options.filter((opt) => opt.isTarget === false);

    assert.equal(targets.length, 1, `Skenario ${scenario.id} harus punya 1 opsi target`);
    assert.equal(targets[0].score, 1, `Opsi target ${scenario.id} harus bernilai 1`);
    assert.equal(
      distractors.length,
      3,
      `Skenario ${scenario.id} harus punya 3 opsi pengecoh`
    );

    for (const opt of scenario.options) {
      const normalized = opt.text.trim().toLowerCase();
      assert.ok(normalized.length > 10, `Teks opsi terlalu pendek pada ${opt.id}`);
      assert.ok(
        !allOptionsSet.has(normalized),
        `Ditemukan teks opsi duplikat: "${opt.text}"`
      );
      allOptionsSet.add(normalized);
    }

    for (const dist of distractors) {
      assert.equal(dist.score, 0, `Opsi pengecoh ${dist.id} harus bernilai 0`);
      const normalized = dist.text.trim().toLowerCase();
      assert.ok(
        !distractorSet.has(normalized),
        `Ditemukan kalimat pengecoh duplikat: "${dist.text}"`
      );
      distractorSet.add(normalized);
    }
  }
}

assert.equal(totalScenarios, 24, 'Total skenario harus tepat 24');
assert.equal(distractorSet.size, 72, 'Total opsi pengecoh unik harus tepat 72');
assert.equal(allOptionsSet.size, 96, 'Total seluruh opsi unik harus tepat 96');

console.log('   [OK] 6 ruangan, floor 1 & 2 valid, 24 skenario, 72 pengecoh unik terverifikasi.\n');

// ---------------------------------------------------------------------------
// b) Kasus Uji Budi (Perhitungan Manual Gap, NCF, NSF, N, dan Peringkat)
// ---------------------------------------------------------------------------
console.log('2. Menguji Kasus Uji Budi pada Profile Matching (Kusrini, 2007)...');

// Verifikasi tabel bobot gap
assert.equal(getGapWeight(0), 5.0);
assert.equal(getGapWeight(1), 4.5);
assert.equal(getGapWeight(-1), 4.0);
assert.equal(getGapWeight(2), 3.5);
assert.equal(getGapWeight(-2), 3.0);
assert.equal(getGapWeight(3), 2.5);
assert.equal(getGapWeight(-3), 2.0);
assert.equal(getGapWeight(4), 1.5);
assert.equal(getGapWeight(-4), 1.0);

const budiAnswers = {
  C1: [1, 0, 1, 0], // S1 = 1 + 2 = 3
  C2: [1, 1, 1, 1], // S2 = 1 + 4 = 5
  C3: [0, 1, 0, 0], // S3 = 1 + 1 = 2
  C4: [0, 0, 0, 0], // S4 = 1 + 0 = 1
  C5: [1, 0, 0, 0], // S5 = 1 + 1 = 2
  C6: [1, 1, 1, 0]  // S6 = 1 + 3 = 4
};

const budiScores = calculateRiasecScores(budiAnswers);
assert.deepEqual(budiScores, { C1: 3, C2: 5, C3: 2, C4: 1, C5: 2, C6: 4 });

const budiResult = calculateProfileMatching(budiScores, CAREER_PROFILES);

const expectedBudi = {
  A2: { rank: 1, ncf: 5.0, nsf: 4.25, totalScore: 4.7 },
  A1: { rank: 2, ncf: 3.75, nsf: 4.375, totalScore: 4.0 },
  A6: { rank: 3, ncf: 3.5, nsf: 4.0, totalScore: 3.7 },
  A4: { rank: 4, ncf: 2.75, nsf: 4.25, totalScore: 3.35 },
  A3: { rank: 5, ncf: 2.5, nsf: 3.75, totalScore: 3.0 },
  A5: { rank: 6, ncf: 2.0, nsf: 4.125, totalScore: 2.85 }
};

assert.equal(budiResult.results.length, 6, 'Harus ada 6 hasil bidang karier');
assert.equal(budiResult.primaryCareer.careerCode, 'A2', 'Bidang Utama Budi harus A2');
assert.equal(budiResult.primaryCareers.length, 1, 'Tidak ada nilai seri pada peringkat 1 Budi');
assert.equal(
  budiResult.alternativeCareers[0].careerCode,
  'A1',
  'Bidang Alternatif teratas Budi harus A1'
);

for (const item of budiResult.results) {
  const exp = expectedBudi[item.careerCode];
  assert.equal(item.rank, exp.rank, `Peringkat ${item.careerCode} harus ${exp.rank}`);
  assertAlmostEqual(item.ncf, exp.ncf, `NCF ${item.careerCode}`);
  assertAlmostEqual(item.nsf, exp.nsf, `NSF ${item.careerCode}`);
  assertAlmostEqual(item.totalScore, exp.totalScore, `Nilai Total N ${item.careerCode}`);
}

// Verifikasi detail gap spesifik pada A2 (Bidang Utama Budi)
assert.equal(budiResult.primaryCareer.criteriaDetails.C2.gap, 0);
assert.equal(budiResult.primaryCareer.criteriaDetails.C2.weight, 5.0);
assert.equal(budiResult.primaryCareer.criteriaDetails.C2.factorType, 'CF');
assert.equal(budiResult.primaryCareer.criteriaDetails.C3.gap, -1);
assert.equal(budiResult.primaryCareer.criteriaDetails.C3.weight, 4.0);
assert.equal(budiResult.primaryCareer.criteriaDetails.C3.factorType, 'SF');

console.log('   [OK] Kasus Uji Budi (Gap, NCF, NSF, N, dan Ranking A2 > A1 > A6 > A4 > A3 > A5) lolos 100%.\n');

// ---------------------------------------------------------------------------
// c) Uji Kasus Nilai Seri (Tie) dengan Toleransi 1e-9
// ---------------------------------------------------------------------------
console.log('3. Menguji Competition Ranking pada kasus nilai seri (tie) epsilon = 1e-9...');

const tieItems = [
  { careerCode: 'X1', totalScore: 4.2 },
  { careerCode: 'X2', totalScore: 4.5 },
  { careerCode: 'X3', totalScore: 4.5 - 5e-10 }, // Selisih < 1e-9 -> harus seri peringkat 1
  { careerCode: 'X4', totalScore: 4.5 - 2e-9 }  // Selisih >= 1e-9 -> harus peringkat 3
];

const rankedTie = rankResultsWithTies(tieItems, TIE_EPSILON);
assert.equal(rankedTie[0].rank, 1);
assert.equal(rankedTie[1].rank, 1);
assert.equal(rankedTie[2].rank, 3, 'Setelah dua peringkat 1, peringkat berikutnya harus melompat ke 3');
assert.equal(rankedTie[3].rank, 4);

// Uji end-to-end calculateProfileMatching dengan dua profil yang menghasilkan nilai N identik
const symmetricProfiles = [
  {
    code: 'T1',
    name: 'Bidang Simetris 1',
    description: 'Uji seri 1',
    coreFactors: ['C1', 'C2'],
    secondaryFactors: ['C3', 'C4', 'C5', 'C6'],
    idealScores: { C1: 5, C2: 4, C3: 3, C4: 3, C5: 3, C6: 3 }
  },
  {
    code: 'T2',
    name: 'Bidang Simetris 2',
    description: 'Uji seri 2',
    coreFactors: ['C2', 'C1'],
    secondaryFactors: ['C3', 'C4', 'C5', 'C6'],
    idealScores: { C1: 4, C2: 5, C3: 3, C4: 3, C5: 3, C6: 3 }
  },
  {
    code: 'T3',
    name: 'Bidang Pembanding 3',
    description: 'Uji peringkat 3',
    coreFactors: ['C3', 'C4'],
    secondaryFactors: ['C1', 'C2', 'C5', 'C6'],
    idealScores: { C1: 1, C2: 1, C3: 5, C4: 5, C5: 3, C6: 3 }
  }
];

const tieMatch = calculateProfileMatching(
  { C1: 5, C2: 5, C3: 3, C4: 3, C5: 3, C6: 3 },
  symmetricProfiles
);

assert.equal(tieMatch.primaryCareers.length, 2, 'Harus ada 2 Bidang Utama yang seri di peringkat 1');
assert.equal(tieMatch.results[0].rank, 1);
assert.equal(tieMatch.results[1].rank, 1);
assert.equal(tieMatch.results[2].rank, 3, 'Bidang ketiga harus menempati peringkat 3 (competition ranking)');

console.log('   [OK] Competition ranking untuk nilai seri (toleransi 1e-9) terverifikasi.\n');

// ---------------------------------------------------------------------------
// d) Verifikasi Keamanan saveManager.js (Offline / Private Mode)
// ---------------------------------------------------------------------------
console.log('4. Menguji ketahanan saveManager.js (tanpa localStorage & mode private)...');

// Lingkungan Node.js tanpa globalThis.localStorage tidak boleh melempar error
assert.equal(saveProgress({ test: 1 }), false);
assert.equal(loadProgress(), null);
assert.equal(clearProgress(), false);
assert.equal(hasSavedProgress(), false);

// Simulasi browser private mode yang melempar SecurityError
const throwingStorage = {
  setItem() { throw new Error('QuotaExceededError'); },
  getItem() { throw new Error('SecurityError'); },
  removeItem() { throw new Error('SecurityError'); }
};
assert.equal(saveProgress({ test: 1 }, 'key', throwingStorage), false);
assert.equal(loadProgress('key', throwingStorage), null);
assert.equal(clearProgress('key', throwingStorage), false);

// Simulasi localStorage normal
const memoryMap = new Map();
const mockStorage = {
  setItem(k, v) { memoryMap.set(k, v); },
  getItem(k) { return memoryMap.get(k) ?? null; },
  removeItem(k) { memoryMap.delete(k); }
};
assert.equal(saveProgress({ completedRooms: ['C1'] }, 'key', mockStorage), true);
assert.equal(hasSavedProgress('key', mockStorage), true);
assert.deepEqual(loadProgress('key', mockStorage).completedRooms, ['C1']);
assert.equal(clearProgress('key', mockStorage), true);
assert.equal(loadProgress('key', mockStorage), null);

console.log('   [OK] saveManager.js aman di semua skenario penyimpanan.\n');
console.log('=== SEMUA PENGUJIAN FASE 1 LOLOS 100% ===');
