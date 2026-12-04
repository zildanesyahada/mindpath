/**
 * Sistem Pendukung Keputusan (SPK) — Profile Matching (Kusrini, 2007)
 * MindPath Academy 3D - Fase 1
 *
 * Modul murni ES Module tanpa dependensi DOM atau Three.js.
 * - Skor kriteria S_i in [1, 5], dihitung dari S_i = 1 + sum(p_ik)
 * - 6 Bidang Karier (A1-A6), masing-masing 2 Core Factor (60%) & 4 Secondary Factor (40%)
 * - Konversi Gap (-4 s.d. +4) -> Bobot (1.0 s.d. 5.0)
 * - Competition ranking dengan toleransi floating-point epsilon = 1e-9
 */

export const CRITERIA_CODES = ['C1', 'C2', 'C3', 'C4', 'C5', 'C6'];

export const CORE_WEIGHT = 0.6;
export const SECONDARY_WEIGHT = 0.4;
export const TIE_EPSILON = 1e-9;

/**
 * Tabel Konversi Bobot Nilai Gap (Kusrini, 2007)
 */
export const GAP_WEIGHTS = Object.freeze({
  0: 5.0,
  1: 4.5,
  '-1': 4.0,
  2: 3.5,
  '-2': 3.0,
  3: 2.5,
  '-3': 2.0,
  4: 1.5,
  '-4': 1.0
});

/**
 * Profil Ideal 6 Alternatif Bidang Karier (A1-A6)
 * Setiap bidang memiliki tepat 2 Core Factor (CF) dan 4 Secondary Factor (SF).
 */
export const CAREER_PROFILES = [
  {
    code: 'A1',
    name: 'Rekayasa Perangkat Keras & Robotika',
    description: 'Fokus pada perancangan sistem mekanik, elektronika, perangkat keras, dan otomasi robotika.',
    coreFactors: ['C1', 'C2'],
    secondaryFactors: ['C3', 'C4', 'C5', 'C6'],
    idealScores: { C1: 5, C2: 4, C3: 3, C4: 2, C5: 2, C6: 3 }
  },
  {
    code: 'A2',
    name: 'Pengembangan Perangkat Lunak & Data Sains',
    description: 'Fokus pada analisis logika, pemrograman, pengolahan data, dan sistem komputasi terstruktur.',
    coreFactors: ['C2', 'C6'],
    secondaryFactors: ['C1', 'C3', 'C4', 'C5'],
    idealScores: { C1: 3, C2: 5, C3: 3, C4: 2, C5: 3, C6: 4 }
  },
  {
    code: 'A3',
    name: 'Desain Produk Kreatif & Multimedia',
    description: 'Fokus pada estetika visual, desain antarmuka, animasi, dan komunikasi kreatif.',
    coreFactors: ['C3', 'C5'],
    secondaryFactors: ['C1', 'C2', 'C4', 'C6'],
    idealScores: { C1: 3, C2: 3, C3: 5, C4: 3, C5: 4, C6: 2 }
  },
  {
    code: 'A4',
    name: 'Psikologi Pendidikan & Konseling Karier',
    description: 'Fokus pada pendampingan individu, empati sosial, pengembangan manusia, dan riset perilaku.',
    coreFactors: ['C4', 'C2'],
    secondaryFactors: ['C1', 'C3', 'C5', 'C6'],
    idealScores: { C1: 2, C2: 4, C3: 3, C4: 5, C5: 3, C6: 3 }
  },
  {
    code: 'A5',
    name: 'Manajemen Bisnis Digital & Kewirausahaan',
    description: 'Fokus pada kepemimpinan, strategi pasar, negosiasi, dan pengelolaan proyek bisnis.',
    coreFactors: ['C5', 'C4'],
    secondaryFactors: ['C1', 'C2', 'C3', 'C6'],
    idealScores: { C1: 2, C2: 3, C3: 3, C4: 4, C5: 5, C6: 3 }
  },
  {
    code: 'A6',
    name: 'Sistem Informasi Akuntansi & Tata Kelola',
    description: 'Fokus pada audit, pembukuan, keteraturan prosedur, dan pengelolaan data administratif.',
    coreFactors: ['C6', 'C5'],
    secondaryFactors: ['C1', 'C2', 'C3', 'C4'],
    idealScores: { C1: 2, C2: 3, C3: 2, C4: 3, C5: 4, C6: 5 }
  }
];

/**
 * Menghitung skor RIASEC per kriteria: S_i = 1 + sum(p_ik)
 * @param {Record<string, number[]>} answersByRoom - Map kode ruangan ('C1'..'C6') ke array skor opsi (0 atau 1)
 * @returns {Record<string, number>} Skor akhir S_i dalam rentang 1..5
 */
export function calculateRiasecScores(answersByRoom) {
  const scores = {};
  for (const code of CRITERIA_CODES) {
    const rawAnswers = answersByRoom?.[code] ?? [];
    if (!Array.isArray(rawAnswers)) {
      throw new TypeError(`Jawaban untuk kriteria ${code} harus berupa array.`);
    }
    const sum = rawAnswers.reduce((acc, val) => {
      if (val !== 0 && val !== 1) {
        throw new RangeError(`Skor opsi pada ${code} harus 0 atau 1, diterima: ${val}`);
      }
      return acc + val;
    }, 0);
    const total = 1 + sum;
    if (total < 1 || total > 5) {
      throw new RangeError(`Skor kriteria ${code} di luar rentang 1..5: ${total}`);
    }
    scores[code] = total;
  }
  return scores;
}

/**
 * Mengonversi nilai gap (-4 s.d. +4) menjadi bobot nilai Kusrini (1.0 s.d. 5.0).
 * @param {number} gap
 * @returns {number}
 */
export function getGapWeight(gap) {
  if (!Number.isInteger(gap) || gap < -4 || gap > 4) {
    throw new RangeError(`Nilai gap harus bilangan bulat antara -4 dan +4, diterima: ${gap}`);
  }
  return GAP_WEIGHTS[gap];
}

/**
 * Memvalidasi skor pemain untuk seluruh kriteria C1-C6.
 * @param {Record<string, number>} playerScores
 */
function validatePlayerScores(playerScores) {
  if (!playerScores || typeof playerScores !== 'object') {
    throw new TypeError('playerScores harus berupa objek.');
  }
  for (const code of CRITERIA_CODES) {
    const score = playerScores[code];
    if (!Number.isInteger(score) || score < 1 || score > 5) {
      throw new RangeError(`Skor kriteria ${code} harus bilangan bulat 1..5, diterima: ${score}`);
    }
  }
}

/**
 * Memberikan peringkat (Competition Ranking) dengan toleransi floating-point.
 * Contoh: [4.5, 4.5, 4.2] -> rank [1, 1, 3]
 * @param {Array<{totalScore: number}>} items
 * @param {number} epsilon
 * @returns {Array}
 */
export function rankResultsWithTies(items, epsilon = TIE_EPSILON) {
  const sorted = [...items].sort((a, b) => b.totalScore - a.totalScore);
  let currentRank = 1;

  return sorted.map((item, index) => {
    if (index > 0) {
      const diff = Math.abs(sorted[index - 1].totalScore - item.totalScore);
      if (diff >= epsilon) {
        currentRank = index + 1;
      }
    }
    return {
      ...item,
      rank: currentRank
    };
  });
}

/**
 * Menghitung Profile Matching (Kusrini, 2007) untuk seluruh alternatif bidang karier.
 * @param {Record<string, number>} playerScores - Skor C1..C6 (1..5)
 * @param {Array} profiles - Daftar profil bidang karier (default: CAREER_PROFILES)
 * @param {number} epsilon - Toleransi seri floating-point (default: 1e-9)
 */
export function calculateProfileMatching(
  playerScores,
  profiles = CAREER_PROFILES,
  epsilon = TIE_EPSILON
) {
  validatePlayerScores(playerScores);

  const rawResults = profiles.map((profile) => {
    if (profile.coreFactors.length !== 2 || profile.secondaryFactors.length !== 4) {
      throw new Error(
        `Profil ${profile.code} harus memiliki 2 Core Factor dan 4 Secondary Factor.`
      );
    }

    const criteriaDetails = {};
    let cfSum = 0;
    let sfSum = 0;

    for (const code of CRITERIA_CODES) {
      const playerScore = playerScores[code];
      const idealScore = profile.idealScores[code];
      const gap = playerScore - idealScore;
      const weight = getGapWeight(gap);
      const isCore = profile.coreFactors.includes(code);
      const factorType = isCore ? 'CF' : 'SF';

      if (isCore) {
        cfSum += weight;
      } else {
        sfSum += weight;
      }

      criteriaDetails[code] = {
        playerScore,
        idealScore,
        gap,
        weight,
        factorType
      };
    }

    const ncf = cfSum / profile.coreFactors.length;
    const nsf = sfSum / profile.secondaryFactors.length;
    const totalScore = CORE_WEIGHT * ncf + SECONDARY_WEIGHT * nsf;

    return {
      careerCode: profile.code,
      careerName: profile.name,
      description: profile.description,
      ncf,
      nsf,
      totalScore,
      criteriaDetails
    };
  });

  const rankedResults = rankResultsWithTies(rawResults, epsilon);
  const primaryCareers = rankedResults.filter((item) => item.rank === 1);
  const alternativeCareers = rankedResults.filter((item) => item.rank > 1);

  return {
    playerScores: { ...playerScores },
    results: rankedResults,
    primaryCareer: primaryCareers[0] ?? null,
    primaryCareers,
    alternativeCareers
  };
}
