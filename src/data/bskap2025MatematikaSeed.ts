/**
 * Dataset resmi hasil pemrosesan dokumen lampiran:
 * - CP Matematika Fase E (Keputusan BSKAP No. 046/H/KR/Tahun 2025)
 * - CP Matematika Fase F (Keputusan BSKAP No. 046/H/KR/Tahun 2025)
 * - CP Matematika Tingkat Lanjut Fase F+ (Keputusan BSKAP No. 046/H/KR/Tahun 2025)
 * - Pemetaan CP, TP, ATP & Alokasi Waktu Matematika Fase E (Kelas X) TA 2026/2027
 * - Pemetaan CP, TP, ATP Matematika Tingkat Lanjut Kelas XII Fase F+ (SMA Negeri 10 Samarinda)
 */

export const SCHOOL_SEED = {
  id: 'school_sman10_smd',
  name: 'SMA Negeri 10 Samarinda',
  npsn: '',
  educationLevel: 'SMA',
  address: 'Dinas Pendidikan dan Kebudayaan Provinsi Kalimantan Timur',
  city: 'Samarinda',
  province: 'Kalimantan Timur',
  principalName: 'Ni Made Adnyani, S.Ag., M.Pd.',
  principalNip: '198508022009032008',
  timezone: 'Asia/Makassar',
};

export const TEACHER_SEED = {
  displayName: 'Syahrudi, S.Pd.',
  nip: '198207212023211003',
  specialty: 'Matematika & Matematika Tingkat Lanjut',
};

export const ACADEMIC_YEAR_SEED = {
  id: 'ay_2026_2027',
  label: '2026/2027',
  startDate: '2026-07-13',
  endDate: '2027-07-03',
  isActive: true,
};

export const SEMESTERS_SEED = [
  {
    id: 'sem_2026_ganjil',
    academicYearId: 'ay_2026_2027',
    name: 'Ganjil' as const,
    startDate: '2026-07-13',
    endDate: '2026-12-19',
    effectiveWeeks: 21,
    isActive: true,
  },
  {
    id: 'sem_2027_genap',
    academicYearId: 'ay_2026_2027',
    name: 'Genap' as const,
    startDate: '2027-01-11',
    endDate: '2027-06-19',
    effectiveWeeks: 14,
    isActive: false,
  },
];

export const CURRICULUM_VERSION_SEED = {
  id: 'cv_bskap_046_2025',
  code: 'BSKAP-046-2025',
  name: 'Keputusan BSKAP Nomor 046/H/KR/Tahun 2025',
  effectiveYear: '2025',
  isActive: true,
};

export const SUBJECTS_SEED = [
  {
    id: 'sub_mat_e',
    code: 'MAT-E',
    name: 'Matematika (Fase E)',
    groupName: 'Mata Pelajaran Umum',
    phase: 'E',
    weeklyHours: 4,
  },
  {
    id: 'sub_mat_f',
    code: 'MAT-F',
    name: 'Matematika (Fase F)',
    groupName: 'Mata Pelajaran Umum',
    phase: 'F',
    weeklyHours: 4,
  },
  {
    id: 'sub_mat_tl_f',
    code: 'MAT-TL-F',
    name: 'Matematika Tingkat Lanjut',
    groupName: 'Mata Pelajaran Pilihan',
    phase: 'F',
    weeklyHours: 5,
  },
];

export const CLASSES_SEED = [
  {
    id: 'cls_x_1',
    name: 'X-1',
    gradeLevel: '10',
    phase: 'E',
    academicYearId: 'ay_2026_2027',
    homeroomTeacher: 'Syahrudi, S.Pd.',
    capacity: 36,
  },
  {
    id: 'cls_xi_1',
    name: 'XI-1',
    gradeLevel: '11',
    phase: 'F',
    academicYearId: 'ay_2026_2027',
    homeroomTeacher: '',
    capacity: 36,
  },
  {
    id: 'cls_xii_1',
    name: 'XII-1',
    gradeLevel: '12',
    phase: 'F',
    academicYearId: 'ay_2026_2027',
    homeroomTeacher: 'Syahrudi, S.Pd.',
    capacity: 36,
  },
];

export const LEARNING_OUTCOMES_SEED = [
  // Fase E — Matematika
  {
    id: 'cp_mat_e_51',
    code: 'CP-MAT-E-5.1',
    subjectId: 'sub_mat_e',
    curriculumVersionId: 'cv_bskap_046_2025',
    phase: 'E',
    element: 'Bilangan',
    description:
      'Menggeneralisasi sifat-sifat bilangan berpangkat (termasuk bilangan pangkat pecahan), dan menggunakannya untuk menyelesaikan masalah.',
    status: 'aktif' as const,
  },
  {
    id: 'cp_mat_e_52',
    code: 'CP-MAT-E-5.2',
    subjectId: 'sub_mat_e',
    curriculumVersionId: 'cv_bskap_046_2025',
    phase: 'E',
    element: 'Aljabar dan Fungsi',
    description:
      'Menyelesaikan masalah yang berkaitan dengan sistem pertidaksamaan linear dua variabel; Menyelesaikan masalah yang berkaitan dengan persamaan dan fungsi kuadrat (termasuk akar imajiner), serta persamaan eksponensial (berbasis/bilangan pokok sama) dan fungsi eksponensial.',
    status: 'aktif' as const,
  },
  {
    id: 'cp_mat_e_53',
    code: 'CP-MAT-E-5.3',
    subjectId: 'sub_mat_e',
    curriculumVersionId: 'cv_bskap_046_2025',
    phase: 'E',
    element: 'Geometri',
    description:
      'Mengaplikasikan perbandingan trigonometri (sinus, cosinus, tangen) dari sudut lancip.',
    status: 'aktif' as const,
  },
  {
    id: 'cp_mat_e_54',
    code: 'CP-MAT-E-5.4',
    subjectId: 'sub_mat_e',
    curriculumVersionId: 'cv_bskap_046_2025',
    phase: 'E',
    element: 'Analisis Data dan Peluang',
    description:
      'Merepresentasikan dan menginterpretasi data dengan cara menentukan jangkauan kuartil dan interkuartil; membuat dan menginterpretasi diagram box plot dan menggunakannya untuk membandingkan himpunan data; menentukan dan menggunakan dari box plot, histogram dan dot plot sesuai dengan natur (karakteristik) data dan kebutuhan; menggunakan diagram pencar untuk menyelidiki dan menjelaskan hubungan antara dua variabel numerik/kuantitatif (termasuk salah satunya variabel bebas berupa waktu); serta mengevaluasi laporan statistika di media berdasarkan tampilan, statistika dan representasi data, termasuk yang disajikan dalam bentuk matriks.',
    status: 'aktif' as const,
  },

  // Fase F — Matematika
  {
    id: 'cp_mat_f_61',
    code: 'CP-MAT-F-6.1',
    subjectId: 'sub_mat_f',
    curriculumVersionId: 'cv_bskap_046_2025',
    phase: 'F',
    element: 'Bilangan',
    description:
      'Menjelaskan barisan dan deret (aritmetika dan geometri), menerapkannya pada beragam masalah terutama masalah bunga tunggal dan majemuk, memodelkan pinjaman dan investasi dengan bunga majemuk dan anuitas, serta menyelidiki (secara numerik atau grafis) pengaruh masing-masing parameter (suku bunga, periode pembayaran) dalam model tersebut.',
    status: 'aktif' as const,
  },
  {
    id: 'cp_mat_f_62',
    code: 'CP-MAT-F-6.2',
    subjectId: 'sub_mat_f',
    curriculumVersionId: 'cv_bskap_046_2025',
    phase: 'F',
    element: 'Aljabar dan Fungsi',
    description:
      'Menentukan fungsi invers, komposisi fungsi, dan transformasi fungsi untuk memodelkan situasi dunia nyata menggunakan fungsi yang sesuai (linear, kuadrat, eksponensial).',
    status: 'aktif' as const,
  },
  {
    id: 'cp_mat_f_63',
    code: 'CP-MAT-F-6.3',
    subjectId: 'sub_mat_f',
    curriculumVersionId: 'cv_bskap_046_2025',
    phase: 'F',
    element: 'Geometri',
    description:
      'Menerapkan, mengidentifikasi dan menjelaskan hubungan antara unsur-unsur lingkaran untuk menyelesaikan masalah.',
    status: 'aktif' as const,
  },
  {
    id: 'cp_mat_f_64',
    code: 'CP-MAT-F-6.4',
    subjectId: 'sub_mat_f',
    curriculumVersionId: 'cv_bskap_046_2025',
    phase: 'F',
    element: 'Analisis Data dan Peluang',
    description:
      'Melakukan proses penyelidikan statistika untuk mengidentifikasi dan menjelaskan asosiasi antara dua variabel kategorikal (kualitatif) dan antara dua variabel numerikal (kuantitatif); memperkirakan model linear terbaik (best fit linear) pada data numerikal (kuantitatif); membedakan hubungan asosiasi dan sebab-akibat; menjelaskan peluang dan menentukan frekuensi harapan dari kejadian majemuk; menyelidiki konsep dari kejadian saling bebas dan saling lepas, dan menentukan peluangnya; serta memahami konsep peluang bersyarat dan kejadian yang saling bebas menggunakan konsep permutasi dan kombinasi.',
    status: 'aktif' as const,
  },

  // Fase F+ — Matematika Tingkat Lanjut
  {
    id: 'cp_mat_tl_1',
    code: 'CP-MAT-TL-1',
    subjectId: 'sub_mat_tl_f',
    curriculumVersionId: 'cv_bskap_046_2025',
    phase: 'F',
    element: 'Aljabar dan Fungsi',
    description:
      'Melakukan operasi aritmetika pada polinomial (suku banyak), menentukan faktor polinomial, dan menggunakan identitas polinomial untuk menyelesaikan masalah; melakukan operasi aljabar pada matriks dan menerapkannya dalam transformasi geometri; menyatakan fungsi trigonometri menggunakan lingkaran satuan, memodelkan fenomena periodik dengan fungsi trigonometri, dan membuktikan serta menerapkan identitas trigonometri dan aturan cosinus dan sinus; mengenal berbagai fungsi (termasuk fungsi rasional, fungsi akar, fungsi eksponensial, fungsi logaritma, fungsi nilai mutlak, fungsi tangga dan fungsi piecewise) dan menggunakannya untuk memodelkan berbagai fenomena.',
    status: 'aktif' as const,
  },
  {
    id: 'cp_mat_tl_2',
    code: 'CP-MAT-TL-2',
    subjectId: 'sub_mat_tl_f',
    curriculumVersionId: 'cv_bskap_046_2025',
    phase: 'F',
    element: 'Geometri',
    description:
      'Menyatakan vektor pada bidang datar, dan melakukan operasi aljabar pada vektor; melakukan pembuktian geometris menggunakan vektor; serta menyatakan sifat-sifat geometri dari persamaan lingkaran, elips dan persamaan garis singgung.',
    status: 'aktif' as const,
  },
  {
    id: 'cp_mat_tl_3',
    code: 'CP-MAT-TL-3',
    subjectId: 'sub_mat_tl_f',
    curriculumVersionId: 'cv_bskap_046_2025',
    phase: 'F',
    element: 'Analisis Data dan Peluang',
    description:
      'Memahami variabel acak diskrit (distribusi binomial) dan fungsi peluang (distribusi normal), dan menggunakannya dalam memodelkan data; menginterpretasi parameter distribusi data secara statistik, menghitung nilai harapan distribusi binomial dan normal, dan menggunakannya dalam penyelesaian masalah.',
    status: 'aktif' as const,
  },
  {
    id: 'cp_mat_tl_4',
    code: 'CP-MAT-TL-4',
    subjectId: 'sub_mat_tl_f',
    curriculumVersionId: 'cv_bskap_046_2025',
    phase: 'F',
    element: 'Kalkulus',
    description:
      'Memahami laju perubahan dan laju perubahan rata-rata, serta laju perubahan sesaat sebagai konsep kunci derivatif (turunan), baik secara geometris maupun aljabar; menentukan turunan dari fungsi polinomial, eksponensial, dan trigonometri, dan menerapkan derivatif untuk membuat sketsa kurva, menghitung gradien dan menentukan persamaan garis singgung, menentukan kecepatan sesaat dan menyelesaikan soal optimasi; memahami integral, baik sebagai proses yang merupakan kebalikan dari derivatif dan juga sebagai cara menghitung luas; serta memahami teorema dasar kalkulus sebagai penghubung antara derivatif dan integral.',
    status: 'aktif' as const,
  },
];

export const LEARNING_OBJECTIVES_SEED = [
  // ============== MATEMATIKA FASE E (KELAS X) — 22 TP ==============
  // Bab 1: Eksponen
  { id: 'tp_x_101', cpId: 'cp_mat_e_51', subjectId: 'sub_mat_e', code: 'TP-X.1.1', phase: 'E', gradeLevel: '10', semester: 'Ganjil' as const, description: 'Murid dapat menjelaskan definisi dan konsep dasar eksponen.', jpAllocation: 4, sequenceOrder: 1, status: 'aktif' as const },
  { id: 'tp_x_102', cpId: 'cp_mat_e_51', subjectId: 'sub_mat_e', code: 'TP-X.1.2', phase: 'E', gradeLevel: '10', semester: 'Ganjil' as const, description: 'Murid dapat menggeneralisasi sifat-sifat eksponen (termasuk pangkat pecahan) untuk menyederhanakan bentuk aljabar.', jpAllocation: 4, sequenceOrder: 2, status: 'aktif' as const },
  { id: 'tp_x_103', cpId: 'cp_mat_e_52', subjectId: 'sub_mat_e', code: 'TP-X.1.3', phase: 'E', gradeLevel: '10', semester: 'Ganjil' as const, description: 'Murid dapat menganalisis dan menggambarkan grafik fungsi eksponensial.', jpAllocation: 4, sequenceOrder: 3, status: 'aktif' as const },
  { id: 'tp_x_104', cpId: 'cp_mat_e_51', subjectId: 'sub_mat_e', code: 'TP-X.1.4', phase: 'E', gradeLevel: '10', semester: 'Ganjil' as const, description: 'Murid dapat menyederhanakan dan merasionalkan bentuk akar.', jpAllocation: 4, sequenceOrder: 4, status: 'aktif' as const },
  // Bab 2: Logaritma
  { id: 'tp_x_201', cpId: 'cp_mat_e_52', subjectId: 'sub_mat_e', code: 'TP-X.2.1', phase: 'E', gradeLevel: '10', semester: 'Ganjil' as const, description: 'Murid dapat menjelaskan definisi logaritma serta mengaitkannya dengan eksponen.', jpAllocation: 4, sequenceOrder: 5, status: 'aktif' as const },
  { id: 'tp_x_202', cpId: 'cp_mat_e_52', subjectId: 'sub_mat_e', code: 'TP-X.2.2', phase: 'E', gradeLevel: '10', semester: 'Ganjil' as const, description: 'Murid dapat menggunakan sifat-sifat logaritma untuk menyelesaikan masalah aljabar.', jpAllocation: 4, sequenceOrder: 6, status: 'aktif' as const },
  { id: 'tp_x_203', cpId: 'cp_mat_e_52', subjectId: 'sub_mat_e', code: 'TP-X.2.3', phase: 'E', gradeLevel: '10', semester: 'Ganjil' as const, description: 'Murid dapat menggambarkan dan menganalisis grafik fungsi logaritma.', jpAllocation: 4, sequenceOrder: 7, status: 'aktif' as const },
  { id: 'tp_x_204', cpId: 'cp_mat_e_52', subjectId: 'sub_mat_e', code: 'TP-X.2.4', phase: 'E', gradeLevel: '10', semester: 'Ganjil' as const, description: 'Murid dapat menyelesaikan persamaan dan pertidaksamaan logaritma.', jpAllocation: 4, sequenceOrder: 8, status: 'aktif' as const },
  // Bab 3: Perbandingan Trigonometri
  { id: 'tp_x_301', cpId: 'cp_mat_e_53', subjectId: 'sub_mat_e', code: 'TP-X.3.1', phase: 'E', gradeLevel: '10', semester: 'Ganjil' as const, description: 'Murid dapat menentukan perbandingan trigonometri (sinus, cosinus, tangen) pada segitiga siku-siku.', jpAllocation: 4, sequenceOrder: 9, status: 'aktif' as const },
  { id: 'tp_x_302', cpId: 'cp_mat_e_53', subjectId: 'sub_mat_e', code: 'TP-X.3.2', phase: 'E', gradeLevel: '10', semester: 'Ganjil' as const, description: 'Murid dapat menentukan nilai perbandingan trigonometri pada berbagai kuadran dan sudut istimewa.', jpAllocation: 4, sequenceOrder: 10, status: 'aktif' as const },
  { id: 'tp_x_303', cpId: 'cp_mat_e_53', subjectId: 'sub_mat_e', code: 'TP-X.3.3', phase: 'E', gradeLevel: '10', semester: 'Ganjil' as const, description: 'Murid dapat memodelkan dan menyelesaikan masalah kontekstual menggunakan sudut elevasi dan depresi.', jpAllocation: 4, sequenceOrder: 11, status: 'aktif' as const },
  // Bab 4: Sistem Persamaan & Pertidaksamaan Linear
  { id: 'tp_x_401', cpId: 'cp_mat_e_52', subjectId: 'sub_mat_e', code: 'TP-X.4.1', phase: 'E', gradeLevel: '10', semester: 'Ganjil' as const, description: 'Murid dapat menyelesaikan Sistem Persamaan Linear Dua Variabel (SPLDV).', jpAllocation: 4, sequenceOrder: 12, status: 'aktif' as const },
  { id: 'tp_x_402', cpId: 'cp_mat_e_52', subjectId: 'sub_mat_e', code: 'TP-X.4.2', phase: 'E', gradeLevel: '10', semester: 'Ganjil' as const, description: 'Murid dapat menyelesaikan Sistem Persamaan Linear Tiga Variabel (SPLTV).', jpAllocation: 4, sequenceOrder: 13, status: 'aktif' as const },
  { id: 'tp_x_403', cpId: 'cp_mat_e_52', subjectId: 'sub_mat_e', code: 'TP-X.4.3', phase: 'E', gradeLevel: '10', semester: 'Ganjil' as const, description: 'Murid dapat menentukan daerah penyelesaian Sistem Pertidaksamaan Linear Dua Variabel (SPtLDV).', jpAllocation: 4, sequenceOrder: 14, status: 'aktif' as const },
  // Bab 5: Persamaan & Fungsi Kuadrat (Semester Genap)
  { id: 'tp_x_501', cpId: 'cp_mat_e_52', subjectId: 'sub_mat_e', code: 'TP-X.5.1', phase: 'E', gradeLevel: '10', semester: 'Genap' as const, description: 'Murid dapat menentukan akar-akar persamaan kuadrat (termasuk akar imajiner) dan menginterpretasi diskriminan.', jpAllocation: 4, sequenceOrder: 15, status: 'aktif' as const },
  { id: 'tp_x_502', cpId: 'cp_mat_e_52', subjectId: 'sub_mat_e', code: 'TP-X.5.2', phase: 'E', gradeLevel: '10', semester: 'Genap' as const, description: 'Murid dapat menganalisis sifat jumlah dan hasil kali akar-akar persamaan kuadrat.', jpAllocation: 4, sequenceOrder: 16, status: 'aktif' as const },
  { id: 'tp_x_503', cpId: 'cp_mat_e_52', subjectId: 'sub_mat_e', code: 'TP-X.5.3', phase: 'E', gradeLevel: '10', semester: 'Genap' as const, description: 'Murid dapat mengkonstruksi dan menggambar grafik fungsi kuadrat.', jpAllocation: 4, sequenceOrder: 17, status: 'aktif' as const },
  { id: 'tp_x_504', cpId: 'cp_mat_e_52', subjectId: 'sub_mat_e', code: 'TP-X.5.4', phase: 'E', gradeLevel: '10', semester: 'Genap' as const, description: 'Murid dapat menyelesaikan masalah kontekstual optimasi menggunakan nilai optimum fungsi kuadrat.', jpAllocation: 4, sequenceOrder: 18, status: 'aktif' as const },
  // Bab 6: Representasi dan Interpretasi Data (Semester Genap)
  { id: 'tp_x_601', cpId: 'cp_mat_e_54', subjectId: 'sub_mat_e', code: 'TP-X.6.1', phase: 'E', gradeLevel: '10', semester: 'Genap' as const, description: 'Murid dapat menyajikan data dalam bentuk tabel, diagram batang, lingkaran, histogram, poligon, dan ogive.', jpAllocation: 8, sequenceOrder: 19, status: 'aktif' as const },
  { id: 'tp_x_602', cpId: 'cp_mat_e_54', subjectId: 'sub_mat_e', code: 'TP-X.6.2', phase: 'E', gradeLevel: '10', semester: 'Genap' as const, description: 'Murid dapat menghitung ukuran pemusatan, letak (kuartil, jangkauan interkuartil), dan penyebaran data.', jpAllocation: 8, sequenceOrder: 20, status: 'aktif' as const },
  { id: 'tp_x_603', cpId: 'cp_mat_e_54', subjectId: 'sub_mat_e', code: 'TP-X.6.3', phase: 'E', gradeLevel: '10', semester: 'Genap' as const, description: 'Murid dapat membuat serta menginterpretasi box plot, dot plot, dan diagram pencar (scatter plot).', jpAllocation: 4, sequenceOrder: 21, status: 'aktif' as const },
  { id: 'tp_x_604', cpId: 'cp_mat_e_54', subjectId: 'sub_mat_e', code: 'TP-X.6.4', phase: 'E', gradeLevel: '10', semester: 'Genap' as const, description: 'Murid dapat mengevaluasi dan mengkritisi laporan statistika di media massa.', jpAllocation: 4, sequenceOrder: 22, status: 'aktif' as const },

  // ============== MATEMATIKA TINGKAT LANJUT KELAS XII (FASE F+ — KALKULUS) — 26 TP ==============
  // Limit Fungsi
  { id: 'tp_xii_101', cpId: 'cp_mat_tl_4', subjectId: 'sub_mat_tl_f', code: 'TP-XII.1.1', phase: 'F', gradeLevel: '12', semester: 'Ganjil' as const, description: 'Murid dapat menjelaskan konsep limit secara intuitif melalui pendekatan grafik dan tabel nilai.', jpAllocation: 3, sequenceOrder: 1, status: 'aktif' as const },
  { id: 'tp_xii_102', cpId: 'cp_mat_tl_4', subjectId: 'sub_mat_tl_f', code: 'TP-XII.1.2', phase: 'F', gradeLevel: '12', semester: 'Ganjil' as const, description: 'Murid dapat menghitung nilai limit fungsi aljabar dengan teknik substitusi langsung.', jpAllocation: 2, sequenceOrder: 2, status: 'aktif' as const },
  { id: 'tp_xii_103', cpId: 'cp_mat_tl_4', subjectId: 'sub_mat_tl_f', code: 'TP-XII.1.3', phase: 'F', gradeLevel: '12', semester: 'Ganjil' as const, description: 'Murid dapat menghitung nilai limit fungsi aljabar dengan teknik pemfaktoran untuk bentuk tak tentu 0/0.', jpAllocation: 3, sequenceOrder: 3, status: 'aktif' as const },
  { id: 'tp_xii_104', cpId: 'cp_mat_tl_4', subjectId: 'sub_mat_tl_f', code: 'TP-XII.1.4', phase: 'F', gradeLevel: '12', semester: 'Ganjil' as const, description: 'Murid dapat menghitung nilai limit fungsi aljabar yang melibatkan bentuk akar menggunakan perkalian sekawan.', jpAllocation: 3, sequenceOrder: 4, status: 'aktif' as const },
  { id: 'tp_xii_105', cpId: 'cp_mat_tl_4', subjectId: 'sub_mat_tl_f', code: 'TP-XII.1.5', phase: 'F', gradeLevel: '12', semester: 'Ganjil' as const, description: 'Murid dapat menganalisis dan menentukan nilai limit fungsi aljabar di tak hingga dengan membandingkan derajat pembilang dan penyebut.', jpAllocation: 3, sequenceOrder: 5, status: 'aktif' as const },
  { id: 'tp_xii_106', cpId: 'cp_mat_tl_4', subjectId: 'sub_mat_tl_f', code: 'TP-XII.1.6', phase: 'F', gradeLevel: '12', semester: 'Ganjil' as const, description: 'Murid dapat menentukan nilai limit fungsi aljabar bentuk selisih akar di tak hingga menggunakan perkalian sekawan.', jpAllocation: 3, sequenceOrder: 6, status: 'aktif' as const },
  { id: 'tp_xii_107', cpId: 'cp_mat_tl_4', subjectId: 'sub_mat_tl_f', code: 'TP-XII.1.7', phase: 'F', gradeLevel: '12', semester: 'Ganjil' as const, description: 'Murid dapat menentukan nilai limit fungsi trigonometri dasar menggunakan identitas lim (sin x)/x = 1.', jpAllocation: 4, sequenceOrder: 7, status: 'aktif' as const },
  // Turunan (Derivative)
  { id: 'tp_xii_201', cpId: 'cp_mat_tl_4', subjectId: 'sub_mat_tl_f', code: 'TP-XII.2.1', phase: 'F', gradeLevel: '12', semester: 'Ganjil' as const, description: 'Murid dapat mendefinisikan turunan sebagai laju perubahan sesaat melalui pendekatan limit.', jpAllocation: 3, sequenceOrder: 8, status: 'aktif' as const },
  { id: 'tp_xii_202', cpId: 'cp_mat_tl_4', subjectId: 'sub_mat_tl_f', code: 'TP-XII.2.2', phase: 'F', gradeLevel: '12', semester: 'Ganjil' as const, description: 'Murid dapat menentukan turunan fungsi aljabar bentuk penjumlahan dan pengurangan menggunakan aturan pangkat.', jpAllocation: 3, sequenceOrder: 9, status: 'aktif' as const },
  { id: 'tp_xii_203', cpId: 'cp_mat_tl_4', subjectId: 'sub_mat_tl_f', code: 'TP-XII.2.3', phase: 'F', gradeLevel: '12', semester: 'Ganjil' as const, description: 'Murid dapat menentukan turunan fungsi aljabar bentuk perkalian menggunakan aturan hasil kali.', jpAllocation: 3, sequenceOrder: 10, status: 'aktif' as const },
  { id: 'tp_xii_204', cpId: 'cp_mat_tl_4', subjectId: 'sub_mat_tl_f', code: 'TP-XII.2.4', phase: 'F', gradeLevel: '12', semester: 'Ganjil' as const, description: 'Murid dapat menentukan turunan fungsi aljabar bentuk pembagian menggunakan aturan hasil bagi.', jpAllocation: 3, sequenceOrder: 11, status: 'aktif' as const },
  { id: 'tp_xii_205', cpId: 'cp_mat_tl_4', subjectId: 'sub_mat_tl_f', code: 'TP-XII.2.5', phase: 'F', gradeLevel: '12', semester: 'Ganjil' as const, description: 'Murid dapat menentukan turunan fungsi komposisi (aturan rantai) untuk fungsi aljabar dan trigonometri.', jpAllocation: 4, sequenceOrder: 12, status: 'aktif' as const },
  { id: 'tp_xii_206', cpId: 'cp_mat_tl_4', subjectId: 'sub_mat_tl_f', code: 'TP-XII.2.6', phase: 'F', gradeLevel: '12', semester: 'Ganjil' as const, description: 'Murid dapat menentukan turunan fungsi trigonometri (sin, cos, tan, cot, sec, csc).', jpAllocation: 4, sequenceOrder: 13, status: 'aktif' as const },
  // Aplikasi Turunan
  { id: 'tp_xii_301', cpId: 'cp_mat_tl_4', subjectId: 'sub_mat_tl_f', code: 'TP-XII.3.1', phase: 'F', gradeLevel: '12', semester: 'Ganjil' as const, description: 'Murid dapat menghitung gradien garis singgung kurva dan menentukan persamaan garis singgung di suatu titik.', jpAllocation: 3, sequenceOrder: 14, status: 'aktif' as const },
  { id: 'tp_xii_302', cpId: 'cp_mat_tl_4', subjectId: 'sub_mat_tl_f', code: 'TP-XII.3.2', phase: 'F', gradeLevel: '12', semester: 'Ganjil' as const, description: 'Murid dapat menerapkan turunan dalam konteks kinematika untuk menghitung kecepatan sesaat dari fungsi posisi.', jpAllocation: 3, sequenceOrder: 15, status: 'aktif' as const },
  { id: 'tp_xii_303', cpId: 'cp_mat_tl_4', subjectId: 'sub_mat_tl_f', code: 'TP-XII.3.3', phase: 'F', gradeLevel: '12', semester: 'Ganjil' as const, description: 'Murid dapat menganalisis fungsi naik, fungsi turun, dan kecekungan kurva menggunakan turunan pertama dan kedua.', jpAllocation: 4, sequenceOrder: 16, status: 'aktif' as const },
  { id: 'tp_xii_304', cpId: 'cp_mat_tl_4', subjectId: 'sub_mat_tl_f', code: 'TP-XII.3.4', phase: 'F', gradeLevel: '12', semester: 'Ganjil' as const, description: 'Murid dapat menentukan nilai optimum (maksimum/minimum) suatu fungsi dan menyelesaikan masalah kontekstual optimasi.', jpAllocation: 4, sequenceOrder: 17, status: 'aktif' as const },
  // Integral (Semester Genap)
  { id: 'tp_xii_401', cpId: 'cp_mat_tl_4', subjectId: 'sub_mat_tl_f', code: 'TP-XII.4.1', phase: 'F', gradeLevel: '12', semester: 'Genap' as const, description: 'Murid dapat memahami konsep integral sebagai antiturunan (kebalikan dari turunan) dan menjelaskan arti konstanta integrasi C.', jpAllocation: 3, sequenceOrder: 18, status: 'aktif' as const },
  { id: 'tp_xii_402', cpId: 'cp_mat_tl_4', subjectId: 'sub_mat_tl_f', code: 'TP-XII.4.2', phase: 'F', gradeLevel: '12', semester: 'Genap' as const, description: 'Murid dapat menentukan integral tak tentu fungsi aljabar menggunakan aturan pangkat dan bentuk akar.', jpAllocation: 4, sequenceOrder: 19, status: 'aktif' as const },
  { id: 'tp_xii_403', cpId: 'cp_mat_tl_4', subjectId: 'sub_mat_tl_f', code: 'TP-XII.4.3', phase: 'F', gradeLevel: '12', semester: 'Genap' as const, description: 'Murid dapat menentukan integral tak tentu fungsi trigonometri dasar (sin, cos, sec² x, dll.).', jpAllocation: 3, sequenceOrder: 20, status: 'aktif' as const },
  { id: 'tp_xii_404', cpId: 'cp_mat_tl_4', subjectId: 'sub_mat_tl_f', code: 'TP-XII.4.4', phase: 'F', gradeLevel: '12', semester: 'Genap' as const, description: 'Murid dapat menyelesaikan integral fungsi majemuk menggunakan teknik substitusi aljabar.', jpAllocation: 4, sequenceOrder: 21, status: 'aktif' as const },
  { id: 'tp_xii_405', cpId: 'cp_mat_tl_4', subjectId: 'sub_mat_tl_f', code: 'TP-XII.4.5', phase: 'F', gradeLevel: '12', semester: 'Genap' as const, description: 'Murid dapat menyelesaikan integral perkalian fungsi menggunakan teknik integral parsial.', jpAllocation: 4, sequenceOrder: 22, status: 'aktif' as const },
  // Aplikasi Integral & Teorema Dasar Kalkulus (Semester Genap)
  { id: 'tp_xii_501', cpId: 'cp_mat_tl_4', subjectId: 'sub_mat_tl_f', code: 'TP-XII.5.1', phase: 'F', gradeLevel: '12', semester: 'Genap' as const, description: 'Murid dapat memahami dan menerapkan teorema dasar kalkulus untuk menghitung integral tentu.', jpAllocation: 3, sequenceOrder: 23, status: 'aktif' as const },
  { id: 'tp_xii_502', cpId: 'cp_mat_tl_4', subjectId: 'sub_mat_tl_f', code: 'TP-XII.5.2', phase: 'F', gradeLevel: '12', semester: 'Genap' as const, description: 'Murid dapat menentukan persamaan kurva dari turunan fungsi yang diketahui dengan memanfaatkan nilai awal.', jpAllocation: 3, sequenceOrder: 24, status: 'aktif' as const },
  { id: 'tp_xii_503', cpId: 'cp_mat_tl_4', subjectId: 'sub_mat_tl_f', code: 'TP-XII.5.3', phase: 'F', gradeLevel: '12', semester: 'Genap' as const, description: 'Murid dapat menghitung luas daerah yang dibatasi oleh kurva dan sumbu koordinat atau antara dua kurva menggunakan integral tentu.', jpAllocation: 4, sequenceOrder: 25, status: 'aktif' as const },
  { id: 'tp_xii_504', cpId: 'cp_mat_tl_4', subjectId: 'sub_mat_tl_f', code: 'TP-XII.5.4', phase: 'F', gradeLevel: '12', semester: 'Genap' as const, description: 'Murid dapat menghitung volume benda putar dengan metode cakram/cincin untuk daerah yang diputar mengelilingi sumbu x atau y.', jpAllocation: 4, sequenceOrder: 26, status: 'aktif' as const },
];

export const LEARNING_PATHS_SEED = [
  {
    id: 'atp_mat_e_x',
    subjectId: 'sub_mat_e',
    academicYearId: 'ay_2026_2027',
    phase: 'E',
    gradeLevel: '10',
    title: 'ATP Matematika Fase E (Kelas X) — TA 2026/2027',
    objectiveIds: [
      'tp_x_101', 'tp_x_102', 'tp_x_103', 'tp_x_104',
      'tp_x_201', 'tp_x_202', 'tp_x_203', 'tp_x_204',
      'tp_x_301', 'tp_x_302', 'tp_x_303',
      'tp_x_401', 'tp_x_402', 'tp_x_403',
      'tp_x_501', 'tp_x_502', 'tp_x_503', 'tp_x_504',
      'tp_x_601', 'tp_x_602', 'tp_x_603', 'tp_x_604',
    ],
    notes: 'Tahap 1: Eksponen & Logaritma · Tahap 2: Trigonometri · Tahap 3: Sistem Linear & Kuadrat · Tahap 4: Statistika & Analisis Data (Landasan BSKAP 046/H/KR/2025).',
    status: 'aktif' as const,
  },
  {
    id: 'atp_mat_tl_xii',
    subjectId: 'sub_mat_tl_f',
    academicYearId: 'ay_2026_2027',
    phase: 'F',
    gradeLevel: '12',
    title: 'ATP Matematika Tingkat Lanjut Kelas XII (Fase F+ — Kalkulus)',
    objectiveIds: [
      'tp_xii_101', 'tp_xii_102', 'tp_xii_103', 'tp_xii_104', 'tp_xii_105', 'tp_xii_106', 'tp_xii_107',
      'tp_xii_201', 'tp_xii_202', 'tp_xii_203', 'tp_xii_204', 'tp_xii_205', 'tp_xii_206',
      'tp_xii_301', 'tp_xii_302', 'tp_xii_303', 'tp_xii_304',
      'tp_xii_401', 'tp_xii_402', 'tp_xii_403', 'tp_xii_404', 'tp_xii_405',
      'tp_xii_501', 'tp_xii_502', 'tp_xii_503', 'tp_xii_504',
    ],
    notes: 'Tahap 1: Limit Fungsi · Tahap 2: Turunan · Tahap 3: Aplikasi Turunan · Tahap 4: Integral · Tahap 5: Aplikasi Integral & Teorema Dasar Kalkulus (SMA Negeri 10 Samarinda).',
    status: 'aktif' as const,
  },
];

export const CALENDAR_EVENTS_SEED = [
  {
    id: 'cal_2026_01',
    academicYearId: 'ay_2026_2027',
    semester: 'Ganjil' as const,
    title: 'Awal Semester I — Bab 1 Eksponen',
    eventType: 'efektif' as const,
    startDate: '2026-07-13',
    endDate: '2026-08-22',
    isEffectiveDay: true,
    description: 'Pekan 1–6: Definisi, sifat, grafik eksponensial, bentuk akar, review, dan uji kompetensi.',
  },
  {
    id: 'cal_2026_02',
    academicYearId: 'ay_2026_2027',
    semester: 'Ganjil' as const,
    title: 'Pelaksanaan Bab 2 Logaritma',
    eventType: 'efektif' as const,
    startDate: '2026-08-24',
    endDate: '2026-10-03',
    isEffectiveDay: true,
    description: 'Pekan 7–12: Definisi & sifat, fungsi, persamaan/pertidaksamaan logaritma, dan uji kompetensi.',
  },
  {
    id: 'cal_2026_03',
    academicYearId: 'ay_2026_2027',
    semester: 'Ganjil' as const,
    title: 'Tes Kemampuan Akademik (TKA) / Non-KBM',
    eventType: 'kegiatan' as const,
    startDate: '2026-10-19',
    endDate: '2026-10-24',
    isEffectiveDay: false,
    description: 'Pekan 15: Pelaksanaan TKA / kegiatan non-KBM.',
  },
  {
    id: 'cal_2026_04',
    academicYearId: 'ay_2026_2027',
    semester: 'Ganjil' as const,
    title: 'ASAS, Pengolahan Nilai, Rapor & Libur Semester I',
    eventType: 'ujian' as const,
    startDate: '2026-12-14',
    endDate: '2027-01-09',
    isEffectiveDay: false,
    description: 'Pekan 23–26: Asesmen Sumatif Akhir Semester I, pengolahan nilai, rapor, dan libur semester.',
  },
  {
    id: 'cal_2027_01',
    academicYearId: 'ay_2026_2027',
    semester: 'Genap' as const,
    title: 'Awal Semester II — Bab 5 Persamaan & Fungsi Kuadrat',
    eventType: 'efektif' as const,
    startDate: '2027-01-11',
    endDate: '2027-02-27',
    isEffectiveDay: true,
    description: 'Pekan 1–7 Semester II: Akar persamaan kuadrat, grafik fungsi kuadrat, optimasi, dan uji kompetensi.',
  },
  {
    id: 'cal_2027_02',
    academicYearId: 'ay_2026_2027',
    semester: 'Genap' as const,
    title: 'Libur Awal Ramadhan, Nyepi & Hari Raya Idul Fitri',
    eventType: 'libur' as const,
    startDate: '2027-03-01',
    endDate: '2027-04-24',
    isEffectiveDay: false,
    description: 'Pekan 8–16 Semester II (kurang lebih 4 pekan efektif terpotong).',
  },
  {
    id: 'cal_2027_03',
    academicYearId: 'ay_2026_2027',
    semester: 'Genap' as const,
    title: 'Pelaksanaan Bab 6 Representasi & Interpretasi Data',
    eventType: 'efektif' as const,
    startDate: '2027-04-26',
    endDate: '2027-06-19',
    isEffectiveDay: true,
    description: 'Pekan 17–24: Tabel/diagram, histogram/ogive, ukuran pemusatan & letak, box plot, scatter plot, dan evaluasi.',
  },
  {
    id: 'cal_2027_04',
    academicYearId: 'ay_2026_2027',
    semester: 'Genap' as const,
    title: 'ASAT, Pengolahan Nilai, Rapor & Libur Akhir Tahun',
    eventType: 'ujian' as const,
    startDate: '2027-06-21',
    endDate: '2027-07-03',
    isEffectiveDay: false,
    description: 'Pekan 25–26 Semester II: Asesmen Sumatif Akhir Tahun dan pembagian rapor.',
  },
];

export const ANNUAL_PROGRAMS_SEED = [
  {
    id: 'prota_mat_x_2026',
    academicYearId: 'ay_2026_2027',
    subjectId: 'sub_mat_e',
    classId: 'cls_x_1',
    title: 'Prota Matematika Kelas X (Fase E) — TA 2026/2027',
    totalJp: 96,
    objectiveIds: [
      'tp_x_101', 'tp_x_102', 'tp_x_103', 'tp_x_104',
      'tp_x_201', 'tp_x_202', 'tp_x_203', 'tp_x_204',
      'tp_x_301', 'tp_x_302', 'tp_x_303',
      'tp_x_401', 'tp_x_402', 'tp_x_403',
      'tp_x_501', 'tp_x_502', 'tp_x_503', 'tp_x_504',
      'tp_x_601', 'tp_x_602', 'tp_x_603', 'tp_x_604',
    ],
    notes: 'Mengacu Keputusan BSKAP Nomor 046/H/KR/Tahun 2025. Bab 1–4 pada Semester I, Bab 5–6 pada Semester II.',
  },
  {
    id: 'prota_mat_tl_xii_2026',
    academicYearId: 'ay_2026_2027',
    subjectId: 'sub_mat_tl_f',
    classId: 'cls_xii_1',
    title: 'Prota Matematika Tingkat Lanjut Kelas XII (Fase F+)',
    totalJp: 86,
    objectiveIds: [
      'tp_xii_101', 'tp_xii_102', 'tp_xii_103', 'tp_xii_104', 'tp_xii_105', 'tp_xii_106', 'tp_xii_107',
      'tp_xii_201', 'tp_xii_202', 'tp_xii_203', 'tp_xii_204', 'tp_xii_205', 'tp_xii_206',
      'tp_xii_301', 'tp_xii_302', 'tp_xii_303', 'tp_xii_304',
      'tp_xii_401', 'tp_xii_402', 'tp_xii_403', 'tp_xii_404', 'tp_xii_405',
      'tp_xii_501', 'tp_xii_502', 'tp_xii_503', 'tp_xii_504',
    ],
    notes: 'Elemen Kalkulus Kelas XII SMA Negeri 10 Samarinda — Penyusun: Syahrudi, S.Pd.',
  },
];

export const SEMESTER_PROGRAMS_SEED = [
  {
    id: 'prosem_mat_x_ganjil',
    annualProgramId: 'prota_mat_x_2026',
    subjectId: 'sub_mat_e',
    classId: 'cls_x_1',
    semester: 'Ganjil' as const,
    title: 'Prosem Matematika Kelas X — Semester I (Jul–Des 2026)',
    totalJp: 56,
    allocations: [
      { objectiveId: 'tp_x_101', jp: 4, month: 'Juli', weeks: 'P1 (13–18 Jul)' },
      { objectiveId: 'tp_x_102', jp: 4, month: 'Juli', weeks: 'P2 (20–25 Jul)' },
      { objectiveId: 'tp_x_103', jp: 4, month: 'Juli', weeks: 'P3 (27 Jul–1 Agt)' },
      { objectiveId: 'tp_x_104', jp: 4, month: 'Agustus', weeks: 'P4–P6 (3–22 Agt)' },
      { objectiveId: 'tp_x_201', jp: 4, month: 'Agustus', weeks: 'P7 (24–29 Agt)' },
      { objectiveId: 'tp_x_202', jp: 4, month: 'September', weeks: 'P8 (31 Agt–5 Sep)' },
      { objectiveId: 'tp_x_203', jp: 4, month: 'September', weeks: 'P9 (7–12 Sep)' },
      { objectiveId: 'tp_x_204', jp: 4, month: 'September', weeks: 'P10–P12 (14 Sep–3 Okt)' },
      { objectiveId: 'tp_x_301', jp: 4, month: 'Oktober', weeks: 'P13 (5–10 Okt)' },
      { objectiveId: 'tp_x_302', jp: 4, month: 'Oktober', weeks: 'P14 (12–17 Okt)' },
      { objectiveId: 'tp_x_303', jp: 4, month: 'November', weeks: 'P16–P18 (26 Okt–14 Nov)' },
      { objectiveId: 'tp_x_401', jp: 4, month: 'November', weeks: 'P19 (16–21 Nov)' },
      { objectiveId: 'tp_x_402', jp: 4, month: 'November', weeks: 'P20 (23–28 Nov)' },
      { objectiveId: 'tp_x_403', jp: 4, month: 'Desember', weeks: 'P21–P22 (30 Nov–12 Des)' },
    ],
  },
  {
    id: 'prosem_mat_x_genap',
    annualProgramId: 'prota_mat_x_2026',
    subjectId: 'sub_mat_e',
    classId: 'cls_x_1',
    semester: 'Genap' as const,
    title: 'Prosem Matematika Kelas X — Semester II (Jan–Jun 2027)',
    totalJp: 40,
    allocations: [
      { objectiveId: 'tp_x_501', jp: 4, month: 'Januari', weeks: 'P1 (11–16 Jan)' },
      { objectiveId: 'tp_x_502', jp: 4, month: 'Januari', weeks: 'P2 (18–23 Jan)' },
      { objectiveId: 'tp_x_503', jp: 4, month: 'Januari', weeks: 'P3–P4 (25 Jan–6 Feb)' },
      { objectiveId: 'tp_x_504', jp: 4, month: 'Februari', weeks: 'P5–P7 (8–27 Feb)' },
      { objectiveId: 'tp_x_601', jp: 8, month: 'Mei', weeks: 'P17–P18 (26 Apr–8 Mei)' },
      { objectiveId: 'tp_x_602', jp: 8, month: 'Mei', weeks: 'P19–P20 (10–22 Mei)' },
      { objectiveId: 'tp_x_603', jp: 4, month: 'Mei', weeks: 'P21 (24–29 Mei)' },
      { objectiveId: 'tp_x_604', jp: 4, month: 'Juni', weeks: 'P22–P24 (31 Mei–19 Jun)' },
    ],
  },
];
