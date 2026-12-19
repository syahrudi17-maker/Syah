import jsPDF from 'jspdf';
import type { LkpdDocument, MediaFile, School, SchoolClass, Subject, LearningObjective } from '../types/index.ts';

/**
 * Generates a structured, print-ready LKPD draft automatically from any
 * learning media item (Bank Media or Smarimatika), optionally enriched with
 * linked subject, class, school, teacher, and TP records.
 */
export function generateLkpdFromMedia(params: {
  media: Pick<MediaFile, 'id' | 'title' | 'category' | 'fileType' | 'url' | 'description' | 'tags' | 'subjectId'>;
  subject?: Subject;
  schoolClass?: SchoolClass;
  school?: School;
  teacherName?: string;
  objectives?: LearningObjective[];
}): Omit<LkpdDocument, 'id' | 'ownerId' | 'createdAt' | 'updatedAt'> {
  const { media, subject, schoolClass, school, teacherName, objectives = [] } = params;
  const isMathOrSmari =
    media.category.toLowerCase().includes('smarimatika') ||
    (subject?.name ?? '').toLowerCase().includes('matematika') ||
    (media.tags ?? []).some((t) => t.toLowerCase().includes('matematika') || t.toLowerCase().includes('smarimatika'));

  const matchingObjectives = objectives.slice(0, 3);
  const learningObjectives =
    matchingObjectives.length > 0
      ? matchingObjectives.map((tp, i) => `${i + 1}. (${tp.code}) ${tp.description}`).join('\n')
      : [
          `1. Peserta didik mampu memahami konsep utama pada materi "${media.title}".`,
          `2. Peserta didik mampu menerapkan konsep "${media.title}" untuk menyelesaikan soal kontekstual secara tepat.`,
          `3. Peserta didik mampu mengomunikasikan langkah penyelesaian dan merefleksikan pemahaman secara mandiri.`,
        ].join('\n');

  const instructions = [
    '1. Berdoalah sebelum memulai kegiatan belajar.',
    '2. Tulis nama lengkap, nomor absen, dan kelas pada kolom identitas LKPD.',
    `3. Pelajari sumber belajar "${media.title}"${media.url ? ` melalui tautan resmi yang tercantum di bawah` : ''}.`,
    '4. Diskusikan setiap aktivitas secara berkelompok atau mandiri, lalu tuliskan langkah penyelesaian dengan rapi.',
    '5. Gunakan notasi matematika yang tepat dan periksa kembali hasil pekerjaan sebelum dikumpulkan.',
  ].join('\n');

  const materialSummary = [
    media.description
      ? media.description
      : `Sumber belajar "${media.title}" (${media.fileType} · ${media.category}) digunakan sebagai bahan eksplorasi utama pada pertemuan ini.`,
    isMathOrSmari
      ? '\nCatatan Notasi Matematika:\nTuliskan rumus atau persamaan secara jelas. Contoh format: $f(x) = ax^2 + bx + c$, pecahan $\\frac{a}{b}$, limit $\\lim_{x \\to a} f(x)$, atau integral $\\int_a^b f(x)\\,dx$.'
      : '',
  ]
    .filter(Boolean)
    .join('\n');

  const activities = isMathOrSmari
    ? [
        {
          title: 'Aktivitas 1 — Eksplorasi Konsep',
          prompt: `Amati materi "${media.title}". Tuliskan definisi, sifat utama, atau rumus penting yang Anda temukan (gunakan notasi matematika seperti $f(x)$, $\\frac{a}{b}$, atau simbol yang sesuai).`,
          answerLines: 5,
        },
        {
          title: 'Aktivitas 2 — Contoh Terbimbing',
          prompt: `Pilih satu contoh soal dari sumber belajar "${media.title}". Salin permasalahan dan uraikan langkah penyelesaiannya secara sistematis dari diketahui, ditanya, hingga kesimpulan.`,
          answerLines: 6,
        },
        {
          title: 'Aktivitas 3 — Latihan Mandiri / HOTS',
          prompt: `Buat atau selesaikan satu permasalahan aplikasi terkait "${media.title}" menggunakan konsep yang telah dipelajari. Verifikasi kebenaran jawaban Anda dengan cara substitusi atau pendekatan alternatif.`,
          answerLines: 6,
        },
      ]
    : [
        {
          title: 'Aktivitas 1 — Identifikasi Informasi Utama',
          prompt: `Setelah mempelajari "${media.title}", tuliskan 3–5 poin konsep penting beserta penjelasan singkat dengan bahasa Anda sendiri.`,
          answerLines: 5,
        },
        {
          title: 'Aktivitas 2 — Analisis & Diskusi Kelompok',
          prompt: `Diskusikan bersama kelompok bagaimana konsep pada "${media.title}" diterapkan dalam situasi nyata. Tuliskan hasil analisis dan contoh konkretnya.`,
          answerLines: 6,
        },
        {
          title: 'Aktivitas 3 — Simpulan & Penyajian',
          prompt: `Susun simpulan singkat dari pembelajaran hari ini dan tuliskan satu pertanyaan lanjutan yang ingin Anda pelajari lebih dalam.`,
          answerLines: 5,
        },
      ];

  return {
    title: `LKPD — ${media.title}`.slice(0, 220),
    mediaId: media.id,
    mediaTitle: media.title.slice(0, 220),
    mediaUrl: (media.url || '').slice(0, 1000),
    subjectId: media.subjectId || subject?.id || '',
    classId: schoolClass?.id || '',
    phase: schoolClass?.phase || subject?.phase || '',
    teacherName: (teacherName || '').slice(0, 150),
    schoolName: (school?.name || '').slice(0, 200),
    timeAllocation: '2 × 45 menit',
    learningObjectives: learningObjectives.slice(0, 3000),
    instructions: instructions.slice(0, 2500),
    materialSummary: materialSummary.slice(0, 5000),
    activities,
    reflectionPrompt:
      '1. Bagian mana dari materi ini yang paling Anda kuasai?\n2. Kesulitan apa yang masih Anda temui dan bagaimana cara mengatasinya?\n3. Nilai manfaat apa yang Anda rasakan setelah mempelajari materi ini?',
    assessmentNote: 'Penilaian mencakup ketepatan konsep, kerapian langkah penyelesaian, kerja sama diskusi, dan kelengkapan refleksi.',
    status: 'draft',
  };
}

/**
 * Generates an instant downloadable A4 PDF using jsPDF.
 * Note: For vector-rendered LaTeX equations, users can also use the built-in
 * "Cetak / Simpan PDF (LaTeX)" button in the LKPD preview modal.
 */
export function downloadLkpdAsPdf(
  lkpd: Pick<
    LkpdDocument,
    | 'title'
    | 'schoolName'
    | 'teacherName'
    | 'phase'
    | 'timeAllocation'
    | 'mediaTitle'
    | 'mediaUrl'
    | 'learningObjectives'
    | 'instructions'
    | 'materialSummary'
    | 'activities'
    | 'reflectionPrompt'
    | 'assessmentNote'
  >,
  meta: { subjectName?: string; className?: string } = {}
): void {
  const doc = new jsPDF({ orientation: 'portrait', unit: 'mm', format: 'a4' });
  const pageWidth = doc.internal.pageSize.getWidth();
  const pageHeight = doc.internal.pageSize.getHeight();
  const marginX = 16;
  const maxWidth = pageWidth - marginX * 2;
  let y = 16;

  const ensureSpace = (neededMm: number) => {
    if (y + neededMm > pageHeight - 16) {
      doc.addPage();
      y = 16;
    }
  };

  const writeSectionHeading = (heading: string) => {
    ensureSpace(12);
    doc.setFillColor(15, 31, 58);
    doc.rect(marginX, y, maxWidth, 7, 'F');
    doc.setFont('helvetica', 'bold');
    doc.setFontSize(9.5);
    doc.setTextColor(255, 255, 255);
    doc.text(heading, marginX + 3, y + 4.8);
    y += 10.5;
    doc.setTextColor(15, 23, 42);
  };

  const writeParagraph = (text: string, size = 9.5) => {
    doc.setFont('helvetica', 'normal');
    doc.setFontSize(size);
    const lines = doc.splitTextToSize(text || '-', maxWidth) as string[];
    for (const line of lines) {
      ensureSpace(5.2);
      doc.text(line, marginX, y);
      y += 4.8;
    }
    y += 2;
  };

  // Header Banner
  doc.setDrawColor(15, 31, 58);
  doc.setLineWidth(0.6);
  doc.line(marginX, y, pageWidth - marginX, y);
  y += 6;

  doc.setFont('helvetica', 'bold');
  doc.setFontSize(11);
  doc.setTextColor(15, 31, 58);
  doc.text((lkpd.schoolName || 'LEMBAR KERJA PESERTA DIDIK (LKPD)').toUpperCase(), pageWidth / 2, y, {
    align: 'center',
  });
  y += 6;

  doc.setFontSize(13.5);
  const titleLines = doc.splitTextToSize(lkpd.title, maxWidth) as string[];
  for (const tl of titleLines) {
    doc.text(tl, pageWidth / 2, y, { align: 'center' });
    y += 5.5;
  }
  doc.setLineWidth(0.3);
  doc.line(marginX, y + 1, pageWidth - marginX, y + 1);
  y += 6;

  // Identity table
  const infoPairs: Array<[string, string]> = [
    ['Mata Pelajaran', meta.subjectName || '-'],
    ['Kelas / Fase', `${meta.className || '-'}${lkpd.phase ? ` / Fase ${lkpd.phase}` : ''}`],
    ['Guru Pengampu', lkpd.teacherName || '-'],
    ['Alokasi Waktu', lkpd.timeAllocation || '2 × 45 menit'],
    ['Nama Siswa', '............................................................'],
    ['No. Absen / Tanggal', '.............. / ..........................................'],
  ];

  doc.setFontSize(9);
  for (let i = 0; i < infoPairs.length; i += 2) {
    ensureSpace(7);
    const left = infoPairs[i];
    const right = infoPairs[i + 1];
    doc.setFont('helvetica', 'bold');
    doc.text(`${left[0]}:`, marginX, y);
    doc.setFont('helvetica', 'normal');
    doc.text(left[1], marginX + 30, y);

    if (right) {
      doc.setFont('helvetica', 'bold');
      doc.text(`${right[0]}:`, marginX + maxWidth / 2 + 2, y);
      doc.setFont('helvetica', 'normal');
      doc.text(right[1], marginX + maxWidth / 2 + 34, y);
    }
    y += 5.5;
  }
  y += 3;

  if (lkpd.mediaUrl) {
    doc.setFontSize(8.5);
    doc.setTextColor(29, 78, 216);
    const srcText = `Sumber Media: ${lkpd.mediaTitle || lkpd.mediaUrl} (${lkpd.mediaUrl})`;
    const srcLines = doc.splitTextToSize(srcText, maxWidth) as string[];
    for (const sl of srcLines) {
      ensureSpace(4.5);
      doc.text(sl, marginX, y);
      y += 4;
    }
    doc.setTextColor(15, 23, 42);
    y += 2;
  }

  writeSectionHeading('A. TUJUAN PEMBELAJARAN');
  writeParagraph(lkpd.learningObjectives);

  writeSectionHeading('B. PETUNJUK BELAJAR');
  writeParagraph(lkpd.instructions);

  writeSectionHeading('C. RINGKASAN MATERI');
  writeParagraph(lkpd.materialSummary);

  writeSectionHeading('D. AKTIVITAS & LEMBAR KERJA');
  for (const act of lkpd.activities ?? []) {
    ensureSpace(16);
    doc.setFont('helvetica', 'bold');
    doc.setFontSize(10);
    doc.text(act.title, marginX, y);
    y += 5;
    writeParagraph(act.prompt, 9.2);

    const lineCount = Math.min(Math.max(Number(act.answerLines || 4), 2), 10);
    doc.setDrawColor(203, 213, 225);
    doc.setLineWidth(0.2);
    for (let li = 0; li < lineCount; li += 1) {
      ensureSpace(6.5);
      doc.line(marginX, y + 4.5, pageWidth - marginX, y + 4.5);
      y += 6.5;
    }
    y += 3;
  }

  writeSectionHeading('E. REFLEKSI PESERTA DIDIK');
  writeParagraph(lkpd.reflectionPrompt);

  if (lkpd.assessmentNote) {
    ensureSpace(10);
    doc.setFont('helvetica', 'italic');
    doc.setFontSize(8.5);
    doc.setTextColor(71, 85, 105);
    const noteLines = doc.splitTextToSize(`Catatan Penilaian: ${lkpd.assessmentNote}`, maxWidth) as string[];
    for (const nl of noteLines) {
      ensureSpace(4.5);
      doc.text(nl, marginX, y);
      y += 4.2;
    }
  }

  const slug = lkpd.title.toLowerCase().replace(/[^a-z0-9]+/g, '-').slice(0, 60) || 'lkpd';
  doc.save(`${slug}.pdf`);
}
