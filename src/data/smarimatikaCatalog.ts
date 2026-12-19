/**
 * Katalog resmi materi dari smarimatika.my.id
 * Diekstrak langsung dari berkas lampiran /public/assets/aistudio/index_91fe3e7b.html
 */

export const SMARIMATIKA_BASE_URL = 'https://smarimatika.my.id/';
export const SMARIMATIKA_LOCAL_PREVIEW_URL = '/assets/aistudio/index_91fe3e7b.html';

export type SmarimatikaGrade = 'Grade XII' | 'Grade X' | 'OSN';

export interface SmarimatikaItem {
  title: string;
  path: string;
  url: string;
  code?: string;
}

export interface SmarimatikaTopic {
  grade: SmarimatikaGrade;
  title: string;
  items: SmarimatikaItem[];
}

export interface SmarimatikaFlatLesson extends SmarimatikaItem {
  key: string;
  grade: SmarimatikaGrade;
  topic: string;
  sequenceLabel: string;
}

const RAW_CATALOG: Array<{
  grade: SmarimatikaGrade;
  title: string;
  items: Array<[string, string] | [string, string, string]>;
}> = [
  {
    "grade": "Grade XII",
    "title": "Limits",
    "items": [
      [
        "Introduction to Limits of Functions",
        "kelas-XII/limits/01-introduction-to-limits.html"
      ],
      [
        "Limit Laws",
        "kelas-XII/limits/02-limit-laws.html"
      ],
      [
        "Limits of Algebraic Functions",
        "kelas-XII/limits/03-algebraic-limits.html"
      ],
      [
        "Evaluating Trigonometric Limits",
        "kelas-XII/limits/04-trigonometric-limits.html"
      ],
      [
        "Limit of Trigonometric Functions — Practice Questions",
        "kelas-XII/limits/05-trigonometric-limits-practice.html"
      ],
      [
        "Infinite Limits of Trigonometric Functions",
        "kelas-XII/limits/06-infinite-trigonometric-limits.html"
      ],
      [
        "Limits at Infinity",
        "kelas-XII/limits/07-limits-at-infinity-practice.html"
      ]
    ]
  },
  {
    "grade": "Grade XII",
    "title": "Derivatives",
    "items": [
      [
        "Definition of the Derivative",
        "kelas-XII/derivatives/01-definition-of-the-derivative.html"
      ],
      [
        "Chain Rule for Derivatives",
        "kelas-XII/derivatives/02-chain-rule-for-derivatives.html"
      ],
      [
        "Derivatives of Algebraic Functions",
        "kelas-XII/derivatives/03-derivatives-of-algebraic-functions.html"
      ],
      [
        "Derivative of Algebraic Functions — Part 1",
        "kelas-XII/derivatives/04-derivative-of-algebraic-functions-part-1.html"
      ],
      [
        "Derivative of Algebraic Functions — Part 2",
        "kelas-XII/derivatives/05-derivative-of-algebraic-functions-part-2.html"
      ],
      [
        "Derivatives of Trigonometric Functions",
        "kelas-XII/derivatives/06-derivatives-of-trigonometric-functions.html"
      ],
      [
        "Quiz: Derivative of Trigonometric Functions",
        "kelas-XII/derivatives/07-quiz-derivative-of-trigonometric-functions.html"
      ],
      [
        "Derivatives of Exponential and Logarithmic Functions",
        "kelas-XII/derivatives/08-derivatives-of-exponential-and-logarithmic-functions.html"
      ],
      [
        "Implicit Differentiation",
        "kelas-XII/derivatives/09-implicit-differentiation.html"
      ],
      [
        "Applications of Derivatives — Tangent Line Equation on a Curve",
        "kelas-XII/derivatives/10-applications-of-derivatives-tangent-line-equation-on-a-curve.html"
      ],
      [
        "Applications of Derivatives — Increasing and Decreasing Functions",
        "kelas-XII/derivatives/11-applications-of-derivatives-increasing-and-decreasing-functions.html"
      ],
      [
        "Applications of Derivatives — Velocity and Acceleration",
        "kelas-XII/derivatives/12-applications-of-derivatives-velocity-and-acceleration.html"
      ],
      [
        "Applications of Derivatives — Maximum and Minimum Values of a Function",
        "kelas-XII/derivatives/13-applications-of-derivatives-maximum-and-minimum-values-of-a-function.html"
      ],
      [
        "Applications of Derivatives — Maximum and Minimum Values in Word Problems",
        "kelas-XII/derivatives/14-applications-of-derivatives-maximum-and-minimum-values-in-word-problems.html"
      ],
      [
        "Applications of Derivatives of Algebraic Functions",
        "kelas-XII/derivatives/15-applications-of-derivatives-of-algebraic-functions.html"
      ],
      [
        "First-Semester Assessment — Advanced Mathematics",
        "kelas-XII/derivatives/16-first-semester-assessment.html"
      ]
    ]
  },
  {
    "grade": "Grade XII",
    "title": "Integrals",
    "items": [
      [
        "Definition of the Integral",
        "kelas-XII/integrals/01-definition-of-the-integral.html"
      ],
      [
        "Difference Between Definite and Indefinite Integrals",
        "kelas-XII/integrals/02-definite-and-indefinite-integrals.html"
      ],
      [
        "Indefinite Integrals of Algebraic Functions",
        "kelas-XII/integrals/03-indefinite-integrals-of-algebraic-functions.html"
      ],
      [
        "Determining Curve Equations Using Indefinite Integrals",
        "kelas-XII/integrals/04-determining-curve-equations.html"
      ],
      [
        "Indefinite Integral of Trigonometric Functions",
        "kelas-XII/integrals/05-indefinite-trigonometric-integrals.html"
      ],
      [
        "Algebraic Substitution Integration Technique",
        "kelas-XII/integrals/06-algebraic-substitution.html"
      ],
      [
        "Integration by Parts Technique",
        "kelas-XII/integrals/07-integration-by-parts.html"
      ],
      [
        "Integration by Parts — Practice Questions",
        "kelas-XII/integrals/22-integration-by-parts-practice.html",
        "07A"
      ],
      [
        "Trigonometric Substitution Integration Technique",
        "kelas-XII/integrals/08-trigonometric-substitution.html"
      ],
      [
        "Algebraic and Trigonometric Substitution — Practice Questions",
        "kelas-XII/integrals/20-algebraic-and-trigonometric-substitution-practice.html",
        "08A"
      ],
      [
        "Trigonometric Substitution Techniques — Practice Questions",
        "kelas-XII/integrals/23-trigonometric-substitution-techniques-practice.html",
        "08B"
      ],
      [
        "Integral of Exponential Functions",
        "kelas-XII/integrals/09-integral-of-exponential-functions.html"
      ],
      [
        "Advanced Integration Techniques",
        "kelas-XII/integrals/10-advanced-integration-techniques.html"
      ],
      [
        "Fundamental Theorem of Calculus",
        "kelas-XII/integrals/11-fundamental-theorem-of-calculus.html"
      ],
      [
        "Proof of Fundamental Theorem of Calculus",
        "kelas-XII/integrals/12-proof-of-fundamental-theorem-of-calculus.html"
      ],
      [
        "Computation and Properties of Definite Integrals",
        "kelas-XII/integrals/13-computation-and-properties-of-definite-integrals.html"
      ],
      [
        "Definite Integrals — Practice Questions",
        "kelas-XII/integrals/21-definite-integrals-practice.html",
        "13A"
      ],
      [
        "Riemann Sums in Integrals",
        "kelas-XII/integrals/14-riemann-sums-in-integrals.html"
      ],
      [
        "Calculating Area Using Integrals",
        "kelas-XII/integrals/15-calculating-area-using-integrals.html"
      ],
      [
        "Quick Methods for Calculating Area Between Curves",
        "kelas-XII/integrals/16-quick-methods-for-calculating-area-between-curves.html"
      ],
      [
        "Area Using Integrals — Practice Questions",
        "kelas-XII/integrals/24-area-using-integrals-practice.html",
        "16A"
      ],
      [
        "Volume of Solids of Revolution Using Integrals",
        "kelas-XII/integrals/17-volume-of-solids-of-revolution-using-integrals.html"
      ],
      [
        "Volume of Solids of Revolution — Practice Questions",
        "kelas-XII/integrals/25-volume-of-solids-of-revolution-practice.html",
        "17A"
      ],
      [
        "Determining Arc Length Using Integrals",
        "kelas-XII/integrals/18-determining-arc-length-using-integrals.html"
      ],
      [
        "Determining Integrals of Absolute Value Functions",
        "kelas-XII/integrals/19-determining-integrals-of-absolute-value-functions.html"
      ],
      [
        "Improper Integrals (Enrichment) — Practice Questions",
        "kelas-XII/integrals/26-improper-integrals-practice.html",
        "19A"
      ],
      [
        "Double Integrals (Enrichment) — Practice Questions",
        "kelas-XII/integrals/27-double-integrals-practice.html",
        "19B"
      ]
    ]
  },
  {
    "grade": "Grade X",
    "title": "Exponents",
    "items": [
      [
        "Properties of Exponents",
        "kelas-X/exponents/01-properties-of-exponents.html"
      ],
      [
        "Practice Problems — Exponents",
        "kelas-X/exponents/02-practice-problems-exponents.html"
      ],
      [
        "Exponents — Practice Questions",
        "kelas-X/exponents/03-exponents-practice-questions.html"
      ],
      [
        "Rationalizing Denominators",
        "kelas-X/exponents/04-rationalizing-denominators.html"
      ],
      [
        "Radical Expressions",
        "kelas-X/exponents/05-radical-expressions.html"
      ],
      [
        "Radical Expressions Quiz",
        "kelas-X/exponents/06-radical-expressions-quiz.html"
      ],
      [
        "Exponents and Logarithms",
        "kelas-X/exponents/07-exponents-and-logarithms.html"
      ],
      [
        "Exponential Functions",
        "kelas-X/exponents/08-exponential-functions.html"
      ],
      [
        "Graphs of Exponential & Logarithmic Functions",
        "kelas-X/exponents/09-graphs-of-exponential-and-logarithmic-functions.html"
      ],
      [
        "Determining Exponential Functions from Graphs",
        "kelas-X/exponents/10-determining-exponential-functions-from-graphs.html"
      ],
      [
        "Applications of Exponents in Real Life",
        "kelas-X/exponents/11-applications-of-exponents-in-real-life.html"
      ]
    ]
  },
  {
    "grade": "Grade X",
    "title": "Logarithms",
    "items": [
      [
        "General Form of Logarithm and Its Definition",
        "kelas-X/logarithms/01-general-form-of-logarithm-and-its-definition.html"
      ],
      [
        "Properties of Logarithms",
        "kelas-X/logarithms/02-properties-of-logarithms.html"
      ],
      [
        "Properties of Logarithms — Presentation",
        "kelas-X/logarithms/03-properties-of-logarithms-presentation.html"
      ],
      [
        "Proof of Logarithm Properties and Practice Problems",
        "kelas-X/logarithms/04-proof-of-logarithm-properties-and-practice-problems.html"
      ],
      [
        "Logarithm Problems",
        "kelas-X/logarithms/05-logarithm-problems.html"
      ],
      [
        "Logarithm — Practice Questions",
        "kelas-X/logarithms/06-logarithm-practice-questions.html"
      ],
      [
        "Logarithm Quiz",
        "kelas-X/logarithms/07-logarithm-quiz.html"
      ],
      [
        "Logarithm — University-Level Problems",
        "kelas-X/logarithms/08-logarithm-university-level-problems.html"
      ]
    ]
  },
  {
    "grade": "Grade X",
    "title": "Systems of Equations and Inequalities",
    "items": [
      [
        "Systems of Linear Equations in Two Variables",
        "kelas-X/systems-of-equations-and-inequalities/01-systems-of-linear-equations-in-two-variables.html"
      ],
      [
        "Systems of Linear Equations in Three Variables",
        "kelas-X/systems-of-equations-and-inequalities/02-systems-of-linear-equations-in-three-variables.html"
      ],
      [
        "Systems of Linear and Quadratic Equations",
        "kelas-X/systems-of-equations-and-inequalities/03-systems-of-linear-and-quadratic-equations.html"
      ],
      [
        "Systems of Quadratic and Quadratic Equations",
        "kelas-X/systems-of-equations-and-inequalities/04-systems-of-quadratic-and-quadratic-equations.html"
      ],
      [
        "Equations and Graphs of Linear Forms",
        "kelas-X/systems-of-equations-and-inequalities/05-equations-and-graphs-of-linear-forms.html"
      ],
      [
        "Determining the Solution Region (Shading) of a System of Inequalities",
        "kelas-X/systems-of-equations-and-inequalities/06-determining-the-solution-region-shading-of-a-system-of-inequalities.html"
      ],
      [
        "Formulating a Mathematical Model",
        "kelas-X/systems-of-equations-and-inequalities/07-formulating-a-mathematical-model.html"
      ],
      [
        "Determining the Solution Set Region",
        "kelas-X/systems-of-equations-and-inequalities/08-determining-the-solution-set-region.html"
      ],
      [
        "Systems of Linear and Quadratic Inequalities",
        "kelas-X/systems-of-equations-and-inequalities/09-systems-of-linear-and-quadratic-inequalities.html"
      ],
      [
        "Systems of Quadratic and Quadratic Inequalities",
        "kelas-X/systems-of-equations-and-inequalities/10-systems-of-quadratic-and-quadratic-inequalities.html"
      ]
    ]
  },
  {
    "grade": "Grade X",
    "title": "Quadratic Equations",
    "items": [
      [
        "General Form of Quadratic Equations",
        "kelas-X/quadratic-equations/01-general-form-of-quadratic-equations.html"
      ],
      [
        "Determining the Roots of Quadratic Equations",
        "kelas-X/quadratic-equations/02-determining-the-roots-of-quadratic-equations.html"
      ],
      [
        "Completing the Perfect Square",
        "kelas-X/quadratic-equations/03-completing-the-perfect-square.html"
      ],
      [
        "Derivation of the Quadratic Formula",
        "kelas-X/quadratic-equations/04-derivation-of-the-quadratic-formula.html"
      ],
      [
        "Types of Roots of Quadratic Equations",
        "kelas-X/quadratic-equations/05-types-of-roots-of-quadratic-equations.html"
      ],
      [
        "Operations on the Roots of Quadratic Equations",
        "kelas-X/quadratic-equations/06-operations-on-the-roots-of-quadratic-equations.html"
      ],
      [
        "Properties of the Roots of Quadratic Equations",
        "kelas-X/quadratic-equations/07-properties-of-the-roots-of-quadratic-equations.html"
      ],
      [
        "Constructing Quadratic Equations from Given Roots",
        "kelas-X/quadratic-equations/08-constructing-quadratic-equations-from-given-roots.html"
      ],
      [
        "Quick Formulas for Quadratic Equations",
        "kelas-X/quadratic-equations/09-quick-formulas-for-quadratic-equations.html"
      ],
      [
        "Quadratic Equations Practice Problems: Part 1",
        "kelas-X/quadratic-equations/10-quadratic-equations-practice-problems-part-1.html"
      ],
      [
        "Quadratic Equations Practice Problems: Part 2",
        "kelas-X/quadratic-equations/11-quadratic-equations-practice-problems-part-2.html"
      ],
      [
        "Quadratic Equations Practice Problems: HOTS and Olympiad",
        "kelas-X/quadratic-equations/12-quadratic-equations-practice-problems-hots-and-olympiad.html"
      ]
    ]
  },
  {
    "grade": "Grade X",
    "title": "First-Semester Assessment",
    "items": [
      [
        "First-Semester Assessment: Mathematics (Grade X)",
        "kelas-X/first-semester-assessment/01-first-semester-assessment-mathematics-grade-x.html"
      ],
      [
        "First-Semester Assessment: Practice Test (40 Questions)",
        "kelas-X/first-semester-assessment/02-first-semester-assessment-practice-test.html"
      ]
    ]
  },
  {
    "grade": "Grade X",
    "title": "Quadratic Functions",
    "items": [
      [
        "General Form of Quadratic Functions",
        "kelas-X/quadratic-functions/01-general-form-of-quadratic-functions.html"
      ],
      [
        "Sketching and Graphing Quadratic Functions",
        "kelas-X/quadratic-functions/02-sketching-and-graphing-quadratic-functions.html"
      ],
      [
        "Graphing Quadratic Functions by Translation",
        "kelas-X/quadratic-functions/03-graphing-quadratic-functions-by-translation.html"
      ],
      [
        "Key Features of Quadratic Graphs",
        "kelas-X/quadratic-functions/04-key-features-of-quadratic-graphs.html"
      ],
      [
        "Intersections of Lines and Parabolas",
        "kelas-X/quadratic-functions/05-intersections-of-lines-and-parabolas.html"
      ],
      [
        "Constructing Quadratic Functions",
        "kelas-X/quadratic-functions/06-constructing-quadratic-functions.html"
      ],
      [
        "Applications of Quadratic Functions",
        "kelas-X/quadratic-functions/07-applications-of-quadratic-functions.html"
      ],
      [
        "Quadratic Functions Practice Problems",
        "kelas-X/quadratic-functions/08-quadratic-functions-practice-problems.html"
      ]
    ]
  },
  {
    "grade": "Grade X",
    "title": "Data Representation",
    "items": []
  },
  {
    "grade": "Grade X",
    "title": "Trigonometric Ratios",
    "items": []
  },
  {
    "grade": "OSN",
    "title": "Aljabar",
    "items": [
      [
        "Sistem Bilangan Real",
        ""
      ],
      [
        "Ketaksamaan",
        "osn/aljabar/08-ketaksamaan.html"
      ],
      [
        "Nilai Mutlak",
        "osn/aljabar/06-nilai-mutlak.html"
      ],
      [
        "Suku Banyak (Polinom)",
        "osn/aljabar/04-suku-banyak.html"
      ],
      [
        "Fungsi",
        "osn/aljabar/03-fungsi.html"
      ],
      [
        "Sistem Koordinat Bidang",
        ""
      ],
      [
        "Barisan dan Deret",
        "osn/aljabar/02-barisan-dan-deret.html"
      ],
      [
        "Persamaan dan Sistem Persamaan",
        "osn/aljabar/05-persamaan.html"
      ],
      [
        "Pemfaktoran dan Penguraian (Pengayaan)",
        "osn/aljabar/01-pemfaktoran-dan-penguraian.html"
      ]
    ]
  },
  {
    "grade": "OSN",
    "title": "Geometri",
    "items": [
      [
        "Hubungan Garis dan Titik",
        "osn/geometri/01-02-garis.html#hubungan-garis-dan-titik"
      ],
      [
        "Hubungan Garis dan Garis",
        "osn/geometri/01-02-garis.html#hubungan-garis-dan-garis"
      ],
      [
        "Bangun-Bangun Bidang Datar",
        "osn/geometri/03-bangun-bangun-bidang-datar.html"
      ],
      [
        "Dalil Stewart",
        "osn/geometri/03a-dalil-stewart.html"
      ],
      [
        "Relasi Lingkaran dengan Titik",
        "osn/geometri/04-08-lingkaran.html#relasi-lingkaran-dengan-titik"
      ],
      [
        "Kuasa Titik dan Sumbu Radikal",
        "osn/geometri/04a-kuasa-titik.html"
      ],
      [
        "Relasi Lingkaran dengan Garis",
        "osn/geometri/04-08-lingkaran.html#relasi-lingkaran-dengan-garis"
      ],
      [
        "Relasi Lingkaran dengan Segitiga",
        "osn/geometri/03-bangun-bangun-bidang-datar.html#relasi-lingkaran-dengan-segitiga"
      ],
      [
        "Relasi Lingkaran dengan Segiempat",
        "osn/geometri/04-08-lingkaran.html#relasi-lingkaran-dengan-segiempat"
      ],
      [
        "Relasi Lingkaran dengan Lingkaran",
        "osn/geometri/04-08-lingkaran.html#relasi-lingkaran-dengan-lingkaran"
      ],
      [
        "Garis Konkuren dan Titik Kolinear: Dasar",
        "osn/geometri/03-bangun-bangun-bidang-datar.html#garis-konkuren"
      ],
      [
        "Dalil Ceva (Garis Konkuren)",
        "osn/geometri/09a-dalil-ceva.html"
      ],
      [
        "Dalil Menelaus (Titik Kolinear)",
        "osn/geometri/09b-dalil-menelaus.html"
      ],
      [
        "Trigonometri",
        "osn/geometri/10-trigonometri.html"
      ],
      [
        "Bangun Ruang Sederhana",
        ""
      ]
    ]
  },
  {
    "grade": "OSN",
    "title": "Kombinatorika",
    "items": [
      [
        "Kaidah Pencacahan",
        "osn/kombinatorika/01-kaidah-pencacahan.html"
      ],
      [
        "Permutasi",
        "osn/kombinatorika/02-permutasi.html"
      ],
      [
        "Kombinasi",
        "osn/kombinatorika/03-kombinasi.html"
      ],
      [
        "Persoalan Gabungan",
        "osn/kombinatorika/04-persoalan-gabungan.html#d-persoalan-gabungan"
      ],
      [
        "Kombinasi dengan Pengulangan",
        "osn/kombinatorika/04-persoalan-gabungan.html#e-kombinasi-dengan-pengulangan"
      ],
      [
        "Prinsip Lubang Merpati",
        "osn/kombinatorika/05-prinsip-lubang-merpati.html"
      ],
      [
        "Prinsip Inklusi–Eksklusi",
        "osn/kombinatorika/06-prinsip-inklusi-eksklusi.html#a-prinsip-inklusi-eksklusi"
      ],
      [
        "Prinsip Paritas",
        ""
      ]
    ]
  },
  {
    "grade": "OSN",
    "title": "Peluang",
    "items": [
      [
        "Percobaan dan Ruang Sampel",
        "osn/peluang/01-peluang-suatu-kejadian.html#1-percobaan"
      ],
      [
        "Kejadian",
        "osn/peluang/01-peluang-suatu-kejadian.html#c-kejadian"
      ],
      [
        "Peluang Suatu Kejadian",
        "osn/peluang/01-peluang-suatu-kejadian.html#d-peluang-suatu-kejadian"
      ],
      [
        "Pengambilan dengan dan Tanpa Pengembalian",
        "osn/peluang/01-peluang-suatu-kejadian.html#e-pengambilan-contoh-dengan-dan-tanpa-pengembalian"
      ],
      [
        "Peluang Komplemen",
        "osn/peluang/01-peluang-suatu-kejadian.html#f-peluang-komplemen"
      ],
      [
        "Peluang Kejadian Majemuk",
        "osn/peluang/02-peluang-kejadian-majemuk.html#b-peluang-kejadian-majemuk"
      ]
    ]
  },
  {
    "grade": "OSN",
    "title": "Teori Bilangan",
    "items": [
      [
        "Sistem Bilangan Bulat dan Paritas",
        "osn/teori-bilangan/01-sistem-bilangan-bulat.html"
      ],
      [
        "Keterbagian",
        "osn/teori-bilangan/02-keterbagian.html#keterbagian"
      ],
      [
        "Uji Habis Dibagi",
        "osn/teori-bilangan/02-keterbagian.html#uji-habis-dibagi"
      ],
      [
        "FPB, KPK, Relatif Prima, dan Algoritma Euklid",
        "osn/teori-bilangan/03-fpb-kpk-dan-kekongruenan.html#fpb-kpk"
      ],
      [
        "Bilangan Prima",
        "osn/teori-bilangan/04-bilangan-prima.html#bilangan-prima"
      ],
      [
        "Teorema Dasar Aritmetika (Faktorisasi Prima)",
        "osn/teori-bilangan/04-bilangan-prima.html#faktorisasi-prima"
      ],
      [
        "Banyaknya Faktor Positif",
        "osn/teori-bilangan/03-fpb-kpk-dan-kekongruenan.html#faktor-positif"
      ],
      [
        "Kekongruenan",
        "osn/teori-bilangan/03-fpb-kpk-dan-kekongruenan.html#kekongruenan"
      ],
      [
        "Persamaan dan Sistem Persamaan Bilangan Bulat",
        "osn/teori-bilangan/02-keterbagian.html#persamaan-bilangan-bulat"
      ],
      [
        "Bilangan Kuadrat Sempurna",
        "osn/teori-bilangan/04-bilangan-prima.html#kuadrat-sempurna"
      ],
      [
        "Fungsi Tangga dan Fungsi Pembulatan ke Atas",
        "osn/teori-bilangan/07-fungsi-tangga.html"
      ]
    ]
  },
  {
    "grade": "OSN",
    "title": "Soal OSK",
    "items": [
      [
        "OSK 2026",
        "osn/soal-osk/osk-2026.html"
      ],
      [
        "OSK 2025",
        "osn/soal-osk/osk-2025.html"
      ],
      [
        "OSK 2024",
        "osn/soal-osk/osk-2024.html"
      ],
      [
        "OSK 2023",
        "osn/soal-osk/osk-2023.html"
      ],
      [
        "OSK 2022",
        "osn/soal-osk/osk-2022.html"
      ],
      [
        "OSK 2021",
        "osn/soal-osk/osk-2021.html"
      ],
      [
        "OSK 2020",
        "osn/soal-osk/osk-2020.html"
      ],
      [
        "OSK 2019",
        "osn/soal-osk/osk-2019.html"
      ],
      [
        "OSK 2018",
        "osn/soal-osk/osk-2018.html"
      ],
      [
        "OSK 2017",
        "osn/soal-osk/osk-2017.html"
      ],
      [
        "OSK 2016",
        "osn/soal-osk/osk-2016.html"
      ],
      [
        "OSK 2015",
        "osn/soal-osk/osk-2015.html"
      ],
      [
        "OSK 2014",
        "osn/soal-osk/osk-2014.html"
      ],
      [
        "OSK 2013",
        "osn/soal-osk/osk-2013.html"
      ],
      [
        "OSK 2012",
        "osn/soal-osk/osk-2012.html"
      ],
      [
        "OSK 2011",
        "osn/soal-osk/osk-2011.html"
      ],
      [
        "OSK 2010",
        "osn/soal-osk/osk-2010.html"
      ],
      [
        "OSK 2009",
        "osn/soal-osk/osk-2009.html"
      ],
      [
        "OSK 2008",
        "osn/soal-osk/osk-2008.html"
      ],
      [
        "OSK 2007",
        "osn/soal-osk/osk-2007.html"
      ],
      [
        "OSK 2006",
        "osn/soal-osk/osk-2006.html"
      ],
      [
        "OSK 2005",
        "osn/soal-osk/osk-2005.html"
      ],
      [
        "OSK 2004",
        "osn/soal-osk/osk-2004.html"
      ],
      [
        "OSK 2003",
        "osn/soal-osk/osk-2003.html"
      ],
      [
        "OSK 2002",
        "osn/soal-osk/osk-2002.html"
      ]
    ]
  },
  {
    "grade": "OSN",
    "title": "Soal OSP",
    "items": [
      [
        "OSP 2026",
        ""
      ],
      [
        "OSP 2025",
        "osn/soal-osp/osp-2025.html"
      ],
      [
        "OSP 2024",
        "osn/soal-osp/osp-2024.html"
      ],
      [
        "OSP 2023",
        "osn/soal-osp/osp-2023.html"
      ],
      [
        "OSP 2022",
        "osn/soal-osp/osp-2022.html"
      ],
      [
        "OSP 2021",
        "osn/soal-osp/osp-2021.html"
      ],
      [
        "OSP 2020",
        "osn/soal-osp/osp-2020.html"
      ],
      [
        "OSP 2019",
        "osn/soal-osp/osp-2019.html"
      ],
      [
        "OSP 2018",
        "osn/soal-osp/osp-2018.html"
      ],
      [
        "OSP 2017",
        "osn/soal-osp/osp-2017.html"
      ],
      [
        "OSP 2016",
        "osn/soal-osp/osp-2016.html"
      ],
      [
        "OSP 2015",
        "osn/soal-osp/osp-2015.html"
      ],
      [
        "OSP 2014",
        "osn/soal-osp/osp-2014.html"
      ],
      [
        "OSP 2013",
        "osn/soal-osp/osp-2013.html"
      ],
      [
        "OSP 2012",
        "osn/soal-osp/osp-2012.html"
      ],
      [
        "OSP 2011",
        "osn/soal-osp/osp-2011.html"
      ],
      [
        "OSP 2010",
        "osn/soal-osp/osp-2010.html"
      ],
      [
        "OSP 2009",
        "osn/soal-osp/osp-2009.html"
      ],
      [
        "OSP 2008",
        "osn/soal-osp/osp-2008.html"
      ],
      [
        "OSP 2007",
        "osn/soal-osp/osp-2007.html"
      ],
      [
        "OSP 2006",
        "osn/soal-osp/osp-2006.html"
      ],
      [
        "OSP 2005",
        "osn/soal-osp/osp-2005.html"
      ],
      [
        "OSP 2004",
        "osn/soal-osp/osp-2004.html"
      ],
      [
        "OSP 2003",
        "osn/soal-osp/osp-2003.html"
      ],
      [
        "OSP 2002",
        "osn/soal-osp/osp-2002.html"
      ]
    ]
  },
  {
    "grade": "OSN",
    "title": "Soal OSN",
    "items": [
      [
        "OSN 2026",
        ""
      ],
      [
        "OSN 2025",
        ""
      ],
      [
        "OSN 2024",
        ""
      ],
      [
        "OSN 2023",
        ""
      ],
      [
        "OSN 2022",
        "osn/soal-osn/osn-2022.html"
      ],
      [
        "OSN 2021",
        ""
      ],
      [
        "OSN 2020",
        ""
      ],
      [
        "OSN 2019",
        ""
      ],
      [
        "OSN 2018",
        ""
      ],
      [
        "OSN 2017",
        "osn/soal-osn/osn-2017.html"
      ],
      [
        "OSN 2016",
        "osn/soal-osn/osn-2016.html"
      ],
      [
        "OSN 2015",
        "osn/soal-osn/osn-2015.html"
      ],
      [
        "OSN 2014",
        "osn/soal-osn/osn-2014.html"
      ],
      [
        "OSN 2013",
        "osn/soal-osn/osn-2013.html"
      ],
      [
        "OSN 2012",
        "osn/soal-osn/osn-2012.html"
      ],
      [
        "OSN 2011",
        "osn/soal-osn/osn-2011.html"
      ],
      [
        "OSN 2010",
        "osn/soal-osn/osn-2010.html"
      ],
      [
        "OSN 2009",
        "osn/soal-osn/osn-2009.html"
      ],
      [
        "OSN 2008",
        "osn/soal-osn/osn-2008.html"
      ],
      [
        "OSN 2007",
        "osn/soal-osn/osn-2007.html"
      ],
      [
        "OSN 2006",
        "osn/soal-osn/osn-2006.html"
      ],
      [
        "OSN 2005",
        "osn/soal-osn/osn-2005.html"
      ],
      [
        "OSN 2004",
        "osn/soal-osn/osn-2004.html"
      ],
      [
        "OSN 2003",
        "osn/soal-osn/osn-2003.html"
      ],
      [
        "OSN 2002",
        "osn/soal-osn/osn-2002.html"
      ]
    ]
  },
  {
    "grade": "OSN",
    "title": "Soal KTOM",
    "items": [
      [
        "KTOM September 2026",
        "osn/soal-ktom/ktom-2026-09.html"
      ]
    ]
  },
  {
    "grade": "OSN",
    "title": "Soal Astramatika",
    "items": [
      [
        "Astramatika XX · Mandiri",
        "osn/soal-astramatika/astramatika-xx-mandiri.html"
      ],
      [
        "Astramatika XXI · Mandiri",
        "osn/soal-astramatika/astramatika-xxi-mandiri.html"
      ],
      [
        "Astramatika XXI · Kelompok",
        "osn/soal-astramatika/astramatika-xxi-kelompok.html"
      ],
      [
        "Astramatika XXII · Kelompok",
        "osn/soal-astramatika/astramatika-xxii-kelompok.html"
      ],
      [
        "Astramatika XXIII · Kelompok",
        "osn/soal-astramatika/astramatika-xxiii-kelompok.html"
      ],
      [
        "Astramatika XXIV · Mandiri",
        "osn/soal-astramatika/astramatika-xxiv-mandiri.html"
      ],
      [
        "Astramatika XXIV · Kelompok",
        "osn/soal-astramatika/astramatika-xxiv-kelompok.html"
      ],
      [
        "Astramatika XXVI · Kelompok",
        "osn/soal-astramatika/astramatika-xxvi-kelompok.html"
      ],
      [
        "Astramatika XXVII · Mandiri",
        "osn/soal-astramatika/astramatika-xxvii-mandiri.html"
      ],
      [
        "Astramatika XXVII · Kelompok",
        "osn/soal-astramatika/astramatika-xxvii-kelompok.html"
      ],
      [
        "Astramatika XXVIII · Mandiri",
        "osn/soal-astramatika/astramatika-xxviii-mandiri.html"
      ],
      [
        "Astramatika XXVIII · Kelompok",
        "osn/soal-astramatika/astramatika-xxviii-kelompok.html"
      ],
      [
        "Astramatika XXIX · Mandiri",
        "osn/soal-astramatika/astramatika-xxix-mandiri.html"
      ],
      [
        "Astramatika XXIX · Kelompok",
        "osn/soal-astramatika/astramatika-xxix-kelompok.html"
      ],
      [
        "Astramatika XXX · Mandiri",
        "osn/soal-astramatika/astramatika-xxx-mandiri.html"
      ],
      [
        "Astramatika XXX · Kelompok",
        "osn/soal-astramatika/astramatika-xxx-kelompok.html"
      ]
    ]
  }
];

export function resolveSmarimatikaUrl(path: string): string {
  const trimmed = path.trim();
  if (!trimmed) return '';
  if (trimmed.startsWith('https://') || trimmed.startsWith('http://')) return trimmed;
  return SMARIMATIKA_BASE_URL + trimmed.replace(/^\/+/, '');
}

export const SMARIMATIKA_TOPICS: SmarimatikaTopic[] = RAW_CATALOG.map((topic) => ({
  grade: topic.grade,
  title: topic.title,
  items: topic.items.map((entry) => ({
    title: entry[0],
    path: entry[1],
    url: resolveSmarimatikaUrl(entry[1]),
    code: entry[2],
  })),
}));

export const SMARIMATIKA_FLAT_LESSONS: SmarimatikaFlatLesson[] = SMARIMATIKA_TOPICS.flatMap((topic) =>
  topic.items.map((item, idx) => {
    const integralNum =
      topic.title === 'Integrals' ? item.path.match(/integrals\/(\d{2})-/)?.[1] : undefined;
    const sequenceLabel = item.code || integralNum || String(idx + 1).padStart(2, '0');
    return {
      ...item,
      key: `${topic.grade}__${topic.title}__${item.path || idx}`,
      grade: topic.grade,
      topic: topic.title,
      sequenceLabel,
    };
  })
);

export const SMARIMATIKA_STATS = {
  totalTopics: SMARIMATIKA_TOPICS.length,
  totalEntries: SMARIMATIKA_FLAT_LESSONS.length,
  publishedEntries: SMARIMATIKA_FLAT_LESSONS.filter((l) => Boolean(l.url)).length,
  upcomingEntries: SMARIMATIKA_FLAT_LESSONS.filter((l) => !l.url).length,
};
