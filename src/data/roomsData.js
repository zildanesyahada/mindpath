/**
 * Data Ruangan, Mentor, dan 24 Skenario Asesmen RIASEC (C1-C6)
 * MindPath Academy 3D - Fase 1
 *
 * Struktur:
 * - 6 Ruangan: C1-C3 (floor: 1), C4-C6 (floor: 2)
 * - 4 Skenario per ruangan (total 24 skenario)
 * - 4 Opsi per skenario: 1 opsi target minat (+1) dan 3 opsi pengecoh kontekstual netral (+0)
 * - Total 72 opsi pengecoh unik & spesifik konteks ruangan
 */

export const ROOMS_DATA = [
  {
    id: 'C1',
    riasecCode: 'R',
    riasecName: 'Realistic',
    roomName: 'Bengkel Teknik',
    floor: 1,
    mentorName: 'Pak Hendra',
    mentorRole: 'Instruktur Teknik & Mekatronika',
    description: 'Ruang praktik perakitan perangkat keras, mekanik, dan prototipe fisik.',
    dialogues: {
      Idle: 'Sedang memeriksa kalibrasi mesin bor dan rangkaian kabel di meja kerja.',
      Greet: 'Halo! Selamat datang di Bengkel Teknik. Mau mencoba melihat bagaimana alat-alat di sini bekerja?',
      Talking: 'Perhatikan situasinya baik-baik, lalu pilih pendekatan yang paling sesuai dengan caramu.',
      Done: 'Kerja bagus! Kamu sudah menyelesaikan seluruh tantangan praktik di Bengkel Teknik.'
    },
    scenarios: [
      {
        id: 'C1_S1',
        order: 1,
        narrative: 'Meja kerja di Bengkel Teknik memiliki sebuah lengan robot mini yang kabel sensornya terlepas sebelum pameran dimulai.',
        options: [
          {
            id: 'C1_S1_O1',
            text: 'Mengambil obeng dan multimeter untuk menyambung ulang kabel serta menguji gerak sendi robot.',
            isTarget: true,
            score: 1
          },
          {
            id: 'C1_S1_O2',
            text: 'Mencatat nomor seri komponen lengan robot ke dalam buku log pemeliharaan bengkel.',
            isTarget: false,
            score: 0
          },
          {
            id: 'C1_S1_O3',
            text: 'Membuat sketsa tampilan luar lengan robot agar warnanya serasi dengan meja pameran.',
            isTarget: false,
            score: 0
          },
          {
            id: 'C1_S1_O4',
            text: 'Menanyakan kepada pengunjung sekitar apakah ada yang pernah melihat demonstrasi robot sebelumnya.',
            isTarget: false,
            score: 0
          }
        ]
      },
      {
        id: 'C1_S2',
        order: 2,
        narrative: 'Pak Hendra membawa seperangkat komponen panel surya portabel yang masih terurai di dalam kotak kayu.',
        options: [
          {
            id: 'C1_S2_O1',
            text: 'Merakit rangka aluminium, memasang sel surya, dan mengarahkan sudut panel ke sumber cahaya.',
            isTarget: true,
            score: 1
          },
          {
            id: 'C1_S2_O2',
            text: 'Membaca brosur spesifikasi daya panel untuk membandingkan efisiensi antar merek.',
            isTarget: false,
            score: 0
          },
          {
            id: 'C1_S2_O3',
            text: 'Menyusun jadwal giliran piket kelompok untuk menjaga stan panel surya saat pameran.',
            isTarget: false,
            score: 0
          },
          {
            id: 'C1_S2_O4',
            text: 'Merancang kalimat promosi singkat untuk menjelaskan manfaat panel surya kepada tamu.',
            isTarget: false,
            score: 0
          }
        ]
      },
      {
        id: 'C1_S3',
        order: 3,
        narrative: 'Sebuah printer 3D di sudut bengkel mengeluarkan suara berderit saat kepala cetak bergerak ke kanan.',
        options: [
          {
            id: 'C1_S3_O1',
            text: 'Memeriksa ketegangan sabuk penggerak dan melumasi batang rel logam printer 3D secara langsung.',
            isTarget: true,
            score: 1
          },
          {
            id: 'C1_S3_O2',
            text: 'Mengarsipkan riwayat penggunaan printer 3D beserta daftar ukuran filamen yang tersisa.',
            isTarget: false,
            score: 0
          },
          {
            id: 'C1_S3_O3',
            text: 'Mendiskusikan bentuk gantungan kunci unik yang menarik untuk dicetak sebagai suvenir.',
            isTarget: false,
            score: 0
          },
          {
            id: 'C1_S3_O4',
            text: 'Membantu teman yang sedang kebingungan memilih warna filamen untuk tugasnya.',
            isTarget: false,
            score: 0
          }
        ]
      },
      {
        id: 'C1_S4',
        order: 4,
        narrative: 'Tersedia bahan kayu lapis, sekrup, dan bor listrik untuk membuat dudukan monitor di ruang praktik.',
        options: [
          {
            id: 'C1_S4_O1',
            text: 'Mengukur papan kayu dengan meteran, memotong bagiannya, lalu mengebor sambungan sekrup hingga kokoh.',
            isTarget: true,
            score: 1
          },
          {
            id: 'C1_S4_O2',
            text: 'Menghitung estimasi biaya total pembelian kayu dan sekrup dalam tabel anggaran bengkel.',
            isTarget: false,
            score: 0
          },
          {
            id: 'C1_S4_O3',
            text: 'Memikirkan pola ukiran dekoratif pada sisi samping dudukan agar terlihat estetik.',
            isTarget: false,
            score: 0
          },
          {
            id: 'C1_S4_O4',
            text: 'Menawarkan diri untuk mempresentasikan fungsi dudukan monitor kepada koordinator ruang.',
            isTarget: false,
            score: 0
          }
        ]
      }
    ]
  },

  {
    id: 'C2',
    riasecCode: 'I',
    riasecName: 'Investigative',
    roomName: 'Lab Sains & IT',
    floor: 1,
    mentorName: 'Bu Nadia',
    mentorRole: 'Peneliti & Analis Data',
    description: 'Laboratorium eksperimen ilmiah, analisis data, dan pemecahan masalah logika.',
    dialogues: {
      Idle: 'Sedang mengamati grafik anomali suhu dan log error sistem di layar monitor.',
      Greet: 'Selamat datang di Lab Sains & IT. Di sini kita menguji hipotesis dan menelusuri pola data.',
      Talking: 'Cermati masalah di laboratorium ini, lalu tentukan langkah yang paling menarik bagimu.',
      Done: 'Analisis yang rapi! Semua skenario di Lab Sains & IT sudah kamu tuntaskan.'
    },
    scenarios: [
      {
        id: 'C2_S1',
        order: 1,
        narrative: 'Sensor kualitas air di meja eksperimen menampilkan angka keasaman yang berubah drastis setiap lima menit.',
        options: [
          {
            id: 'C2_S1_O1',
            text: 'Mengambil sampel ulang, mencatat variabel kontrol, dan menguji hipotesis penyebab fluktuasi data.',
            isTarget: true,
            score: 1
          },
          {
            id: 'C2_S1_O2',
            text: 'Merapikan botol-botol reagen ke dalam rak berlabel sesuai urutan abjad.',
            isTarget: false,
            score: 0
          },
          {
            id: 'C2_S1_O3',
            text: 'Menenangkan anggota tim yang khawatir hasil praktikum tidak selesai tepat waktu.',
            isTarget: false,
            score: 0
          },
          {
            id: 'C2_S1_O4',
            text: 'Membuat poster infografis berwarna cerah tentang pentingnya menjaga kebersihan air.',
            isTarget: false,
            score: 0
          }
        ]
      },
      {
        id: 'C2_S2',
        order: 2,
        narrative: 'Aplikasi simulasi jaringan di komputer lab mengalami perlambatan ketika jumlah pengguna meningkat.',
        options: [
          {
            id: 'C2_S2_O1',
            text: 'Menelusuri log sistem dan mengisolasi algoritma mana yang memicu lonjakan penggunaan memori.',
            isTarget: true,
            score: 1
          },
          {
            id: 'C2_S2_O2',
            text: 'Membersihkan debu pada ventilasi casing komputer dan merapikan kabel LAN di bawah meja.',
            isTarget: false,
            score: 0
          },
          {
            id: 'C2_S2_O3',
            text: 'Menyusun daftar hadir pengguna komputer lab agar pemakaian perangkat lebih tertib.',
            isTarget: false,
            score: 0
          },
          {
            id: 'C2_S2_O4',
            text: 'Mengajukan ide agar simulasi jaringan dijadikan paket layanan edukasi bagi sekolah mitra.',
            isTarget: false,
            score: 0
          }
        ]
      },
      {
        id: 'C2_S3',
        order: 3,
        narrative: 'Bu Nadia memperlihatkan kumpulan data survei kebiasaan belajar dari 500 siswa dalam format mentah.',
        options: [
          {
            id: 'C2_S3_O1',
            text: 'Menganalisis korelasi antar variabel untuk menemukan pola faktor yang memengaruhi nilai ujian.',
            isTarget: true,
            score: 1
          },
          {
            id: 'C2_S3_O2',
            text: 'Memeriksa keseragaman format penulisan nama sekolah di seluruh baris spreadsheet.',
            isTarget: false,
            score: 0
          },
          {
            id: 'C2_S3_O3',
            text: 'Mengajak rekan lab berdiskusi tentang cara mendampingi siswa yang kesulitan belajar.',
            isTarget: false,
            score: 0
          },
          {
            id: 'C2_S3_O4',
            text: 'Mendesain tata letak sampul laporan survei agar terlihat modern dan menarik dibaca.',
            isTarget: false,
            score: 0
          }
        ]
      },
      {
        id: 'C2_S4',
        order: 4,
        narrative: 'Sebuah kultur mikroba di cawan petri menunjukkan pertumbuhan yang berbeda dari prediksi literatur.',
        options: [
          {
            id: 'C2_S4_O1',
            text: 'Mengamati struktur koloni di bawah mikroskop dan membandingkannya dengan jurnal penelitian terkait.',
            isTarget: true,
            score: 1
          },
          {
            id: 'C2_S4_O2',
            text: 'Mengganti lampu meja mikroskop yang mulai redup dengan bohlam cadangan.',
            isTarget: false,
            score: 0
          },
          {
            id: 'C2_S4_O3',
            text: 'Mengatur sesi presentasi temuan laboratorium agar menarik minat sponsor riset kampus.',
            isTarget: false,
            score: 0
          },
          {
            id: 'C2_S4_O4',
            text: 'Mengisi formulir peminjaman alat gelas laboratorium sesuai prosedur keselamatan.',
            isTarget: false,
            score: 0
          }
        ]
      }
    ]
  },

  {
    id: 'C3',
    riasecCode: 'A',
    riasecName: 'Artistic',
    roomName: 'Studio Seni & Desain',
    floor: 1,
    mentorName: 'Kak Raka',
    mentorRole: 'Desainer Visual & Ilustrator',
    description: 'Studio ekspresi kreatif, desain grafis, komposisi visual, dan karya orisinal.',
    dialogues: {
      Idle: 'Sedang memadukan palet warna dan sketsa karakter di papan gambar digital.',
      Greet: 'Hai! Selamat datang di Studio Seni & Desain. Di sini imajinasi dan estetika jadi bahasa utama.',
      Talking: 'Bayangkan kamu terlibat di proyek studio ini—opsi mana yang paling terasa klik buatmu?',
      Done: 'Kreatif sekali! Semua skenario di Studio Seni & Desain telah kamu selesaikan.'
    },
    scenarios: [
      {
        id: 'C3_S1',
        order: 1,
        narrative: 'Studio mendapat tugas membuat identitas visual untuk festival budaya kampus yang akan digelar bulan depan.',
        options: [
          {
            id: 'C3_S1_O1',
            text: 'Mengeksplorasi sketsa logo, tipografi ekspresif, dan palet warna yang menggambarkan semangat festival.',
            isTarget: true,
            score: 1
          },
          {
            id: 'C3_S1_O2',
            text: 'Membuat rincian jadwal tenggat waktu cetak spanduk dan distribusi tiket acara.',
            isTarget: false,
            score: 0
          },
          {
            id: 'C3_S1_O3',
            text: 'Menghitung ukuran bingkai kayu dan kekuatan paku untuk memasang papan pameran.',
            isTarget: false,
            score: 0
          },
          {
            id: 'C3_S1_O4',
            text: 'Menghubungi komunitas mahasiswa baru untuk mengajak mereka menjadi relawan acara.',
            isTarget: false,
            score: 0
          }
        ]
      },
      {
        id: 'C3_S2',
        order: 2,
        narrative: 'Sebuah film pendek animasi masih terasa datar karena belum memiliki penataan pencahayaan dan musik latar.',
        options: [
          {
            id: 'C3_S2_O1',
            text: 'Menggubah nuansa warna adegan dan memilih komposisi audio agar emosi cerita terasa kuat.',
            isTarget: true,
            score: 1
          },
          {
            id: 'C3_S2_O2',
            text: 'Memeriksa spesifikasi kartu grafis komputer agar proses rendering berjalan lebih cepat.',
            isTarget: false,
            score: 0
          },
          {
            id: 'C3_S2_O3',
            text: 'Menyusun proposal penawaran hak tayang film pendek ke beberapa platform streaming.',
            isTarget: false,
            score: 0
          },
          {
            id: 'C3_S2_O4',
            text: 'Mendata file mentah animasi ke dalam folder arsip berdasarkan tanggal produksi.',
            isTarget: false,
            score: 0
          }
        ]
      },
      {
        id: 'C3_S3',
        order: 3,
        narrative: 'Sudut baca di perpustakaan kampus terasa kaku dan kurang mengundang minat mahasiswa untuk singgah.',
        options: [
          {
            id: 'C3_S3_O1',
            text: 'Merancang konsep mural dinding dan tata pencahayaan artistik agar suasana ruang lebih hidup.',
            isTarget: true,
            score: 1
          },
          {
            id: 'C3_S3_O2',
            text: 'Melakukan survei singkat kepada pengunjung mengenai jam buka perpustakaan yang ideal.',
            isTarget: false,
            score: 0
          },
          {
            id: 'C3_S3_O3',
            text: 'Mengukur luas lantai dan memasang rak buku besi sesuai petunjuk manual perakitan.',
            isTarget: false,
            score: 0
          },
          {
            id: 'C3_S3_O4',
            text: 'Mengklasifikasikan koleksi buku baru ke dalam kode katalog desimal yang berlaku.',
            isTarget: false,
            score: 0
          }
        ]
      },
      {
        id: 'C3_S4',
        order: 4,
        narrative: 'Kak Raka menyiapkan kanvas kosong serta berbagai kuas dan cat akrilik untuk proyek pameran bertema masa depan.',
        options: [
          {
            id: 'C3_S4_O1',
            text: 'Melukis komposisi abstrak dengan tekstur berlapis untuk menafsirkan tema secara personal.',
            isTarget: true,
            score: 1
          },
          {
            id: 'C3_S4_O2',
            text: 'Meneliti komposisi pigmen kimia pada label cat untuk mengetahui daya tahannya.',
            isTarget: false,
            score: 0
          },
          {
            id: 'C3_S4_O3',
            text: 'Menyiapkan daftar harga karya dan strategi penawaran kepada kolektor seni.',
            isTarget: false,
            score: 0
          },
          {
            id: 'C3_S4_O4',
            text: 'Membimbing peserta pemula yang merasa ragu saat pertama kali memegang kuas.',
            isTarget: false,
            score: 0
          }
        ]
      }
    ]
  },

  {
    id: 'C4',
    riasecCode: 'S',
    riasecName: 'Social',
    roomName: 'Ruang Konseling & Sosial',
    floor: 2,
    mentorName: 'Ibu Sari',
    mentorRole: 'Konselor & Fasilitator Komunitas',
    description: 'Ruang pendampingan, empati, kolaborasi tim, dan pengembangan potensi manusia.',
    dialogues: {
      Idle: 'Sedang menyiapkan materi sesi berbagi dan catatan pendampingan mahasiswa.',
      Greet: 'Selamat datang di Ruang Konseling & Sosial. Di sini kita belajar mendengar dan memahami sesama.',
      Talking: 'Pikirkan bagaimana kamu merespons situasi sosial ini dengan tulus dan nyaman.',
      Done: 'Terima kasih atas empatimu! Semua skenario di Ruang Konseling & Sosial sudah selesai.'
    },
    scenarios: [
      {
        id: 'C4_S1',
        order: 1,
        narrative: 'Seorang mahasiswa baru tampak murung di sudut ruang konseling karena kesulitan beradaptasi dengan lingkungan kampus.',
        options: [
          {
            id: 'C4_S1_O1',
            text: 'Mendekatinya dengan ramah, mendengarkan ceritanya tanpa menghakimi, dan membantu mencarikan solusi bersama.',
            isTarget: true,
            score: 1
          },
          {
            id: 'C4_S1_O2',
            text: 'Mengecek kelengkapan formulir registrasi mahasiswa baru di map administrasi.',
            isTarget: false,
            score: 0
          },
          {
            id: 'C4_S1_O3',
            text: 'Memperbaiki posisi kursi lipat di ruang tunggu yang engselnya agak longgar.',
            isTarget: false,
            score: 0
          },
          {
            id: 'C4_S1_O4',
            text: 'Membuat grafik perbandingan tingkat kehadiran mahasiswa baru per fakultas.',
            isTarget: false,
            score: 0
          }
        ]
      },
      {
        id: 'C4_S2',
        order: 2,
        narrative: 'Dua anggota panitia bakti sosial berselisih paham mengenai pembagian tugas di lapangan.',
        options: [
          {
            id: 'C4_S2_O1',
            text: 'Memfasilitasi dialog terbuka agar keduanya saling memahami sudut pandang dan mencapai kesepakatan.',
            isTarget: true,
            score: 1
          },
          {
            id: 'C4_S2_O2',
            text: 'Mengambil alih penyusunan proposal sponsor agar target dana bakti sosial segera terpenuhi.',
            isTarget: false,
            score: 0
          },
          {
            id: 'C4_S2_O3',
            text: 'Merancang spanduk utama kegiatan bakti sosial dengan ilustrasi yang hangat.',
            isTarget: false,
            score: 0
          },
          {
            id: 'C4_S2_O4',
            text: 'Mencatat inventaris paket sembako yang masuk ke gudang penyimpanan sementara.',
            isTarget: false,
            score: 0
          }
        ]
      },
      {
        id: 'C4_S3',
        order: 3,
        narrative: 'Ibu Sari mengajak kamu merancang program mentoring sebaya untuk siswa SMA yang berkunjung ke kampus.',
        options: [
          {
            id: 'C4_S3_O1',
            text: 'Menyusun aktivitas kelompok interaktif agar para siswa berani bertanya dan saling mendukung.',
            isTarget: true,
            score: 1
          },
          {
            id: 'C4_S3_O2',
            text: 'Menganalisis data nilai rata-rata rapor pengunjung untuk dipetakan dalam statistik.',
            isTarget: false,
            score: 0
          },
          {
            id: 'C4_S3_O3',
            text: 'Mengatur sistem tata suara dan kabel mikrofon di aula sebelum acara dimulai.',
            isTarget: false,
            score: 0
          },
          {
            id: 'C4_S3_O4',
            text: 'Membuat video teaser singkat untuk mempromosikan program mentoring di media sosial.',
            isTarget: false,
            score: 0
          }
        ]
      },
      {
        id: 'C4_S4',
        order: 4,
        narrative: 'Komunitas relawan literasi membutuhkan cara agar anak-anak di desa binaan lebih antusias mengikuti kelas membaca.',
        options: [
          {
            id: 'C4_S4_O1',
            text: 'Mengajar langsung sambil mendongeng dan melatih kepercayaan diri anak-anak saat membaca nyaring.',
            isTarget: true,
            score: 1
          },
          {
            id: 'C4_S4_O2',
            text: 'Mengatalogkan judul buku sumbangan berdasarkan kelompok usia pembaca.',
            isTarget: false,
            score: 0
          },
          {
            id: 'C4_S4_O3',
            text: 'Menggalang kerja sama kemitraan dengan toko buku lokal untuk menambah stok bacaan.',
            isTarget: false,
            score: 0
          },
          {
            id: 'C4_S4_O4',
            text: 'Menggambar ilustrasi karakter hewan untuk ditempel di sampul buku latihan anak.',
            isTarget: false,
            score: 0
          }
        ]
      }
    ]
  },

  {
    id: 'C5',
    riasecCode: 'E',
    riasecName: 'Enterprising',
    roomName: 'Ruang Bisnis & Media',
    floor: 2,
    mentorName: 'Pak Dimas',
    mentorRole: 'Mentor Kewirausahaan & Strategi Media',
    description: 'Ruang inkubator bisnis, kepemimpinan proyek, negosiasi, dan kampanye media.',
    dialogues: {
      Idle: 'Sedang meninjau papan kanvas model bisnis dan target audiens kampanye.',
      Greet: 'Selamat datang di Ruang Bisnis & Media! Di sini ide diubah menjadi peluang nyata.',
      Talking: 'Ambil peranmu dalam skenario bisnis berikut dan pilih langkah yang paling tepat bagimu.',
      Done: 'Insting bisnis yang tajam! Semua tantangan di Ruang Bisnis & Media sudah selesai.'
    },
    scenarios: [
      {
        id: 'C5_S1',
        order: 1,
        narrative: 'Tim inkubator memiliki produk aplikasi catatan belajar buatan mahasiswa, tetapi belum banyak dikenal pengguna.',
        options: [
          {
            id: 'C5_S1_O1',
            text: 'Merumuskan strategi peluncuran, menyusun pitch deck, dan meyakinkan mitra kampus untuk mengadopsinya.',
            isTarget: true,
            score: 1
          },
          {
            id: 'C5_S1_O2',
            text: 'Menguji kecepatan respon basis data aplikasi ketika diakses ratusan pengguna secara bersamaan.',
            isTarget: false,
            score: 0
          },
          {
            id: 'C5_S1_O3',
            text: 'Menggambar ikon-ikon antarmuka aplikasi agar tampilannya lebih manis dan konsisten.',
            isTarget: false,
            score: 0
          },
          {
            id: 'C5_S1_O4',
            text: 'Mendokumentasikan tanda terima pembayaran lisensi perangkat lunak tim.',
            isTarget: false,
            score: 0
          }
        ]
      },
      {
        id: 'C5_S2',
        order: 2,
        narrative: 'Bazar kewirausahaan kampus akan dibuka besok pagi, namun stan kelompokmu masih kekurangan modal bahan baku.',
        options: [
          {
            id: 'C5_S2_O1',
            text: 'Melakukan negosiasi sistem konsinyasi dengan pemasok lokal dan memimpin pembagian target penjualan tim.',
            isTarget: true,
            score: 1
          },
          {
            id: 'C5_S2_O2',
            text: 'Merakit rangka tenda lipat dan memasang lampu sorot di area stan bazar.',
            isTarget: false,
            score: 0
          },
          {
            id: 'C5_S2_O3',
            text: 'Menyusun catatan kas keluar masuk harian dalam format buku besar sederhana.',
            isTarget: false,
            score: 0
          },
          {
            id: 'C5_S2_O4',
            text: 'Mendengarkan keluhan rekan tim yang kelelahan mempersiapkan barang dagangan.',
            isTarget: false,
            score: 0
          }
        ]
      },
      {
        id: 'C5_S3',
        order: 3,
        narrative: 'Sebuah sponsor potensial tertarik mendukung acara seminar media digital, tetapi meminta jaminan manfaat yang jelas.',
        options: [
          {
            id: 'C5_S3_O1',
            text: 'Mempresentasikan nilai eksposur merek dan menegosiasikan paket kerja sama yang saling menguntungkan.',
            isTarget: true,
            score: 1
          },
          {
            id: 'C5_S3_O2',
            text: 'Mengumpulkan data statistik jumlah pendaftar seminar dari formulir daring untuk dianalisis.',
            isTarget: false,
            score: 0
          },
          {
            id: 'C5_S3_O3',
            text: 'Mendesain latar panggung utama seminar dengan kombinasi warna yang dramatis.',
            isTarget: false,
            score: 0
          },
          {
            id: 'C5_S3_O4',
            text: 'Menyambut tamu pembicara di lobi dan memastikan kebutuhan konsumsi mereka terpenuhi.',
            isTarget: false,
            score: 0
          }
        ]
      },
      {
        id: 'C5_S4',
        order: 4,
        narrative: 'Pak Dimas meminta tim media memilih fokus kampanye untuk meningkatkan pendaftar lomba inovasi mahasiswa.',
        options: [
          {
            id: 'C5_S4_O1',
            text: 'Mengambil peran sebagai koordinator kampanye untuk menggerakkan duta fakultas dan mengejar target peserta.',
            isTarget: true,
            score: 1
          },
          {
            id: 'C5_S4_O2',
            text: 'Memeriksa kelengkapan berkas syarat administrasi setiap calon tim pendaftar lomba.',
            isTarget: false,
            score: 0
          },
          {
            id: 'C5_S4_O3',
            text: 'Menyiapkan instalasi proyektor dan layar utama di ruang penjurian lomba.',
            isTarget: false,
            score: 0
          },
          {
            id: 'C5_S4_O4',
            text: 'Menulis lirik jingle akustik yang santai untuk diputar saat jeda pengumuman lomba.',
            isTarget: false,
            score: 0
          }
        ]
      }
    ]
  },

  {
    id: 'C6',
    riasecCode: 'C',
    riasecName: 'Conventional',
    roomName: 'Ruang Arsip & Admin',
    floor: 2,
    mentorName: 'Bu Dewi',
    mentorRole: 'Koordinator Tata Kelola & Arsip',
    description: 'Ruang pengelolaan data terstruktur, ketelitian administrasi, prosedur, dan pembukuan.',
    dialogues: {
      Idle: 'Sedang memverifikasi kode arsip dokumen dan menyelaraskan laporan rekapitulasi.',
      Greet: 'Selamat datang di Ruang Arsip & Admin. Ketelitian dan keteraturan adalah kunci kelancaran sistem.',
      Talking: 'Perhatikan detail prosedural pada skenario ini, lalu pilih tindakan yang paling sesuai.',
      Done: 'Sangat rapi dan teliti! Seluruh skenario di Ruang Arsip & Admin sudah tuntas.'
    },
    scenarios: [
      {
        id: 'C6_S1',
        order: 1,
        narrative: 'Terdapat ratusan berkas sertifikat peserta pameran tahun lalu yang masih tercampur antara kategori pelajar dan umum.',
        options: [
          {
            id: 'C6_S1_O1',
            text: 'Mengelompokkan berkas berdasarkan kode kategori, memberi indeks nomor urut, dan memasukkannya ke database.',
            isTarget: true,
            score: 1
          },
          {
            id: 'C6_S1_O2',
            text: 'Merancang ulang desain bingkai sertifikat agar tampilannya terlihat lebih bergengsi.',
            isTarget: false,
            score: 0
          },
          {
            id: 'C6_S1_O3',
            text: 'Menghubungi peserta tahun lalu untuk menanyakan kesan mereka mengikuti pameran.',
            isTarget: false,
            score: 0
          },
          {
            id: 'C6_S1_O4',
            text: 'Menyusun strategi promosi agar jumlah peserta sertifikasi tahun ini meningkat dua kali lipat.',
            isTarget: false,
            score: 0
          }
        ]
      },
      {
        id: 'C6_S2',
        order: 2,
        narrative: 'Laporan pertanggungjawaban dana kegiatan kampus menunjukkan selisih angka antara nota fisik dan catatan digital.',
        options: [
          {
            id: 'C6_S2_O1',
            text: 'Mencocokkan ulang setiap kuitansi transaksi satu per satu dengan entri tabel hingga saldo akurat.',
            isTarget: true,
            score: 1
          },
          {
            id: 'C6_S2_O2',
            text: 'Membuat aplikasi kecil untuk memprediksi tren pengeluaran kegiatan di semester depan.',
            isTarget: false,
            score: 0
          },
          {
            id: 'C6_S2_O3',
            text: 'Memperbaiki engsel laci lemari penyimpanan kuitansi yang macet saat ditarik.',
            isTarget: false,
            score: 0
          },
          {
            id: 'C6_S2_O4',
            text: 'Mengajak bendahara berdiskusi santai agar tidak merasa tertekan saat menyusun laporan.',
            isTarget: false,
            score: 0
          }
        ]
      },
      {
        id: 'C6_S3',
        order: 3,
        narrative: 'Bu Dewi meminta bantuan menata prosedur peminjaman ruang kelas agar tidak terjadi jadwal bentrok antar organisasi.',
        options: [
          {
            id: 'C6_S3_O1',
            text: 'Membuat formulir standar operasional, tabel jadwal terpadu, dan alur verifikasi izin yang sistematis.',
            isTarget: true,
            score: 1
          },
          {
            id: 'C6_S3_O2',
            text: 'Memasang papan penunjuk arah berbahan akrilik dengan tipografi modern di depan ruang kelas.',
            isTarget: false,
            score: 0
          },
          {
            id: 'C6_S3_O3',
            text: 'Memimpin rapat antar ketua organisasi untuk melobi pembagian waktu acara besar.',
            isTarget: false,
            score: 0
          },
          {
            id: 'C6_S3_O4',
            text: 'Memeriksa kondisi stopkontak dan proyektor di setiap kelas sebelum digunakan.',
            isTarget: false,
            score: 0
          }
        ]
      },
      {
        id: 'C6_S4',
        order: 4,
        narrative: 'Menjelang audit tahunan fakultas, seluruh dokumen inventaris aset harus siap diperiksa dalam waktu dua hari.',
        options: [
          {
            id: 'C6_S4_O1',
            text: 'Memverifikasi daftar nomor aset, melengkapi tanda tangan pengesahan, dan menyusun map sesuai urutan daftar periksa.',
            isTarget: true,
            score: 1
          },
          {
            id: 'C6_S4_O2',
            text: 'Menganalisis alasan mengapa beberapa jenis peralatan laboratorium lebih cepat rusak.',
            isTarget: false,
            score: 0
          },
          {
            id: 'C6_S4_O3',
            text: 'Membantu staf baru memahami cara kerja tim administrasi agar merasa nyaman bekerja.',
            isTarget: false,
            score: 0
          },
          {
            id: 'C6_S4_O4',
            text: 'Mengusulkan pengadaan perangkat baru dengan paket harga khusus kepada vendor langganan.',
            isTarget: false,
            score: 0
          }
        ]
      }
    ]
  }
];

export const ROOM_CODES = ROOMS_DATA.map((room) => room.id);
