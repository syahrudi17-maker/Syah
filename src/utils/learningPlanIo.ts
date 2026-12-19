import * as XLSX from 'xlsx';
import mammoth from 'mammoth';
import { exportToPdf } from './export.ts';
import { parseRpmFieldsFromDriveText, RPM_TEMPLATE_PLACEHOLDERS } from './rpmDriveTemplate.ts';
import type {
  LearningObjective,
  LearningOutcome,
  LearningPath,
  LearningPlan,
  SchoolClass,
  Subject,
} from '../types/index.ts';

export interface LearningPlanLookupContext {
  subjects: Subject[];
  classes: SchoolClass[];
  outcomes: LearningOutcome[];
  objectives: LearningObjective[];
  paths: LearningPath[];
  defaultSchoolName?: string;
  defaultTeacherName?: string;
}

interface ColumnDef {
  key: keyof ImportablePlanRecord;
  header: string;
  width: number;
  aliases: string[];
  maxLen?: number;
}

export interface ImportablePlanRecord {
  title: string;
  schoolName: string;
  teacherName: string;
  subjectName: string;
  className: string;
  phase: string;
  semester: 'Ganjil' | 'Genap';
  timeAllocation: string;
  cpCode: string;
  tpCodes: string;
  atpTitle: string;
  studentCharacteristics: string;
  materialSummary: string;
  initialCompetency: string;
  learningNeeds: string;
  pedagogicalPractice: string;
  learningEnvironment: string;
  digitalTechnology: string;
  learningPartnership: string;
  expUnderstand: string;
  expApply: string;
  expReflect: string;
  activityOpening: string;
  activityCore: string;
  activityClosing: string;
  assessmentDiagnostic: string;
  assessmentFormative: string;
  assessmentSummative: string;
  references: string;
  teacherReflection: string;
  studentReflection: string;
  enrichment: string;
  remedial: string;
  status: 'draft' | 'final' | 'arsip';
}

export interface ParsedLearningPlanRow {
  rowNumber: number;
  isExample: boolean;
  subjectMatched: boolean;
  classMatched: boolean;
  matchedTpCount: number;
  subjectLabel: string;
  classLabel: string;
  validation: 'valid' | 'warning' | 'error';
  message: string;
  payload: Record<string, unknown>;
}

const COLUMNS: ColumnDef[] = [
  { key: 'title', header: 'Judul Rencana', width: 34, maxLen: 220, aliases: ['judul rencana', 'judul', 'topik', 'title'] },
  { key: 'schoolName', header: 'Sekolah', width: 26, maxLen: 200, aliases: ['sekolah', 'satuan pendidikan', 'schoolname'] },
  { key: 'teacherName', header: 'Nama Guru', width: 24, maxLen: 150, aliases: ['nama guru', 'guru', 'penyusun', 'teachername'] },
  { key: 'subjectName', header: 'Mata Pelajaran', width: 22, aliases: ['mata pelajaran', 'mapel', 'subject', 'subjectname'] },
  { key: 'className', header: 'Kelas', width: 14, aliases: ['kelas', 'rombel', 'class', 'classname'] },
  { key: 'phase', header: 'Fase', width: 10, maxLen: 20, aliases: ['fase', 'phase'] },
  { key: 'semester', header: 'Semester', width: 12, aliases: ['semester'] },
  { key: 'timeAllocation', header: 'Alokasi Waktu', width: 22, maxLen: 80, aliases: ['alokasi waktu', 'durasi', 'jp', 'timeallocation'] },
  { key: 'cpCode', header: 'Kode CP', width: 18, aliases: ['kode cp', 'cp', 'capaian pembelajaran', 'cpcode'] },
  { key: 'tpCodes', header: 'Kode TP (pisah koma)', width: 24, aliases: ['kode tp', 'tp', 'tujuan pembelajaran', 'tpcodes'] },
  { key: 'atpTitle', header: 'Judul ATP', width: 26, aliases: ['judul atp', 'atp', 'alur tujuan pembelajaran', 'atptitle'] },
  { key: 'studentCharacteristics', header: 'Karakteristik Peserta Didik', width: 30, maxLen: 6000, aliases: ['karakteristik peserta didik', 'karakteristik siswa', 'studentcharacteristics'] },
  { key: 'materialSummary', header: 'Materi Pembelajaran', width: 34, maxLen: 10000, aliases: ['materi pembelajaran', 'materi pokok', 'materi', 'ringkasan materi', 'materialsummary'] },
  { key: 'initialCompetency', header: 'Kompetensi Awal', width: 28, maxLen: 6000, aliases: ['kompetensi awal', 'pengetahuan awal', 'initialcompetency'] },
  { key: 'learningNeeds', header: 'Kebutuhan Belajar', width: 28, maxLen: 6000, aliases: ['kebutuhan belajar', 'learningneeds'] },
  { key: 'pedagogicalPractice', header: 'Praktik Pedagogis', width: 28, maxLen: 6000, aliases: ['praktik pedagogis', 'model pembelajaran', 'pedagogicalpractice'] },
  { key: 'learningEnvironment', header: 'Lingkungan Pembelajaran', width: 26, maxLen: 4000, aliases: ['lingkungan pembelajaran', 'lingkungan belajar', 'learningenvironment'] },
  { key: 'digitalTechnology', header: 'Teknologi Digital', width: 26, maxLen: 4000, aliases: ['teknologi digital', 'pemanfaatan teknologi digital', 'digitaltechnology'] },
  { key: 'learningPartnership', header: 'Kemitraan Pembelajaran', width: 26, maxLen: 4000, aliases: ['kemitraan pembelajaran', 'kemitraan', 'learningpartnership'] },
  { key: 'expUnderstand', header: 'Memahami', width: 30, maxLen: 6000, aliases: ['memahami', 'pengalaman memahami', 'expunderstand'] },
  { key: 'expApply', header: 'Mengaplikasi', width: 30, maxLen: 6000, aliases: ['mengaplikasi', 'pengalaman mengaplikasi', 'expapply'] },
  { key: 'expReflect', header: 'Merefleksi', width: 30, maxLen: 6000, aliases: ['merefleksi', 'pengalaman merefleksi', 'expreflect'] },
  { key: 'activityOpening', header: 'Kegiatan Awal', width: 30, maxLen: 6000, aliases: ['kegiatan awal', 'pendahuluan', 'activityopening'] },
  { key: 'activityCore', header: 'Kegiatan Inti', width: 38, maxLen: 20000, aliases: ['kegiatan inti', 'langkah pembelajaran', 'activitycore'] },
  { key: 'activityClosing', header: 'Kegiatan Penutup', width: 30, maxLen: 5000, aliases: ['kegiatan penutup', 'penutup', 'activityclosing'] },
  { key: 'assessmentDiagnostic', header: 'Asesmen Diagnostik', width: 26, maxLen: 4000, aliases: ['asesmen diagnostik', 'diagnostik', 'assessmentdiagnostic'] },
  { key: 'assessmentFormative', header: 'Asesmen Formatif', width: 26, maxLen: 4000, aliases: ['asesmen formatif', 'formatif', 'assessmentformative'] },
  { key: 'assessmentSummative', header: 'Asesmen Sumatif', width: 26, maxLen: 4000, aliases: ['asesmen sumatif', 'sumatif', 'assessmentsummative'] },
  { key: 'references', header: 'Referensi', width: 28, maxLen: 4000, aliases: ['referensi', 'sumber belajar', 'references'] },
  { key: 'teacherReflection', header: 'Refleksi Guru', width: 26, maxLen: 4000, aliases: ['refleksi guru', 'teacherreflection'] },
  { key: 'studentReflection', header: 'Refleksi Siswa', width: 26, maxLen: 4000, aliases: ['refleksi siswa', 'refleksi peserta didik', 'studentreflection'] },
  { key: 'enrichment', header: 'Pengayaan', width: 26, maxLen: 4000, aliases: ['pengayaan', 'enrichment'] },
  { key: 'remedial', header: 'Remedial', width: 26, maxLen: 4000, aliases: ['remedial'] },
  { key: 'status', header: 'Status (draft/final/arsip)', width: 22, aliases: ['status', 'status dokumen'] },
];

function safeExcelCell(value: string | number | undefined | null): string | number {
  if (typeof value === 'number') return value;
  const text = String(value ?? '');
  if (/^[=+\-@\t\r]/.test(text)) {
    return `'${text}`;
  }
  return text;
}

function norm(raw: string): string {
  return raw
    .toLowerCase()
    .replace(/\(.*?\)/g, '')
    .replace(/[^a-z0-9]+/g, ' ')
    .trim();
}

function compact(raw: string): string {
  return raw.toLowerCase().replace(/[^a-z0-9]/g, '');
}

function escapeHtml(text: string): string {
  return text
    .replaceAll('&', '&amp;')
    .replaceAll('<', '&lt;')
    .replaceAll('>', '&gt;')
    .replaceAll('"', '&quot;')
    .replaceAll("'", '&#39;');
}

function triggerDownload(blob: Blob, fileName: string): void {
  const url = URL.createObjectURL(blob);
  const a = document.createElement('a');
  a.href = url;
  a.download = fileName;
  document.body.appendChild(a);
  a.click();
  document.body.removeChild(a);
  URL.revokeObjectURL(url);
}

function buildReferenceSheet(ctx: LearningPlanLookupContext): XLSX.WorkSheet {
  const rows: Array<Array<string>> = [
    ['PETUNJUK PENGISIAN TEMPLATE RENCANA PEMBELAJARAN MENDALAM (RPM)'],
    [''],
    ['Aturan Umum', 'Keterangan'],
    ['Baris Contoh', 'Baris yang diawali "Contoh:" dapat dihapus atau diganti dengan data RPM Anda.'],
    ['Judul Rencana', 'Wajib diisi (maks. 220 karakter).'],
    ['Mata Pelajaran', 'Isi sesuai nama/kode mata pelajaran yang terdaftar di bawah (jika kosong/tidak cocok, sistem memakai pilihan default saat impor).'],
    ['Kelas', 'Isi sesuai nama kelas yang terdaftar di bawah.'],
    ['Semester', 'Isi "Ganjil" atau "Genap" (default: Ganjil).'],
    ['Kode CP & Kode TP', 'Opsional. Untuk beberapa TP, pisahkan dengan tanda koma. Contoh: TP-10.1, TP-10.2'],
    ['Status', 'Opsional. Pilihan: draft, final, atau arsip (default: draft).'],
    [''],
    ['DAFTAR MATA PELAJARAN TERDAFTAR'],
    ['Kode', 'Nama Mata Pelajaran', 'Fase'],
    ...(ctx.subjects.length > 0
      ? ctx.subjects.map((s) => [safeExcelCell(s.code) as string, safeExcelCell(s.name) as string, safeExcelCell(s.phase) as string])
      : [['-', 'Belum ada mata pelajaran terdaftar', '-']]),
    [''],
    ['DAFTAR KELAS TERDAFTAR'],
    ['Nama Kelas', 'Tingkat', 'Fase'],
    ...(ctx.classes.length > 0
      ? ctx.classes.map((c) => [safeExcelCell(c.name) as string, safeExcelCell(c.gradeLevel) as string, safeExcelCell(c.phase) as string])
      : [['-', 'Belum ada kelas terdaftar', '-']]),
    [''],
    ['DAFTAR CAPAIAN PEMBELAJARAN (CP)'],
    ['Kode CP', 'Elemen', 'Fase'],
    ...(ctx.outcomes.length > 0
      ? ctx.outcomes.map((o) => [safeExcelCell(o.code) as string, safeExcelCell(o.element) as string, safeExcelCell(o.phase) as string])
      : [['-', 'Belum ada CP terdaftar', '-']]),
    [''],
    ['DAFTAR TUJUAN PEMBELAJARAN (TP)'],
    ['Kode TP', 'Semester', 'Deskripsi Singkat'],
    ...(ctx.objectives.length > 0
      ? ctx.objectives.slice(0, 120).map((t) => [
          safeExcelCell(t.code) as string,
          safeExcelCell(t.semester || '-') as string,
          safeExcelCell(t.description.slice(0, 120)) as string,
        ])
      : [['-', '-', 'Belum ada TP terdaftar']]),
    [''],
    ['DAFTAR ALUR TUJUAN PEMBELAJARAN (ATP)'],
    ['Judul ATP', 'Fase', 'Jumlah TP'],
    ...(ctx.paths.length > 0
      ? ctx.paths.map((p) => [
          safeExcelCell(p.title) as string,
          safeExcelCell(p.phase) as string,
          String(p.objectiveIds?.length ?? 0),
        ])
      : [['-', '-', '0']]),
  ];
  const ws = XLSX.utils.aoa_to_sheet(rows);
  ws['!cols'] = [{ wch: 28 }, { wch: 52 }, { wch: 48 }];
  return ws;
}

/**
 * Mengunduh template Excel (.xlsx) RPM lengkap (Bagian A–H) + lembar referensi CP/TP/ATP.
 */
export function downloadLearningPlanTemplateExcel(ctx: LearningPlanLookupContext): void {
  const wb = XLSX.utils.book_new();
  const sampleSubject = ctx.subjects[0]?.name || 'Matematika';
  const sampleClass = ctx.classes[0]?.name || 'X-1';
  const samplePhase = ctx.classes[0]?.phase || ctx.subjects[0]?.phase || 'E';
  const sampleCp = ctx.outcomes[0]?.code || 'CP-01';
  const sampleTp = ctx.objectives.slice(0, 2).map((t) => t.code).join(', ') || 'TP-10.1, TP-10.2';
  const sampleAtp = ctx.paths[0]?.title || '';

  const exampleRow: Record<keyof ImportablePlanRecord, string> = {
    title: 'Contoh: Barisan dan Deret Aritmatika',
    schoolName: ctx.defaultSchoolName || 'SMA Negeri 10 Samarinda',
    teacherName: ctx.defaultTeacherName || 'Nama Guru',
    subjectName: sampleSubject,
    className: sampleClass,
    phase: samplePhase,
    semester: 'Ganjil',
    timeAllocation: '3 × 45 Menit (1 Pertemuan)',
    cpCode: sampleCp,
    tpCodes: sampleTp,
    atpTitle: sampleAtp,
    studentCharacteristics: 'Peserta didik memiliki beragam gaya belajar dan kemampuan awal numerasi yang heterogen.',
    materialSummary: 'Konsep suku ke-n dan jumlah n suku pertama barisan serta deret aritmatika pada masalah kontekstual.',
    initialCompetency: 'Memahami pola bilangan sederhana dan operasi hitung bilangan bulat.',
    learningNeeds: 'Penalaran kritis, kolaborasi kelompok, dan pemecahan masalah nyata.',
    pedagogicalPractice: 'Problem Based Learning (PBL) & Diskusi Kelompok',
    learningEnvironment: 'Ruang kelas kolaboratif dengan papan tulis interaktif.',
    digitalTechnology: 'GeoGebra / kalkulator ilmiah / LKPD digital.',
    learningPartnership: 'Diskusi berpasangan dan tutor sebaya.',
    expUnderstand: 'Siswa mengidentifikasi beda konstan pada pola bilangan dari permasalahan kehidupan sehari-hari.',
    expApply: 'Siswa menyelesaikan soal kontekstual tabungan dan pertumbuhan linear menggunakan rumus suku ke-n.',
    expReflect: 'Siswa menuliskan kesimpulan dan strategi pemecahan masalah yang paling efektif.',
    activityOpening: 'Salam, doa, presensi, apersepsi pola bilangan, dan penyampaian tujuan pembelajaran (15 menit).',
    activityCore: 'Orientasi masalah, penyelidikan kelompok menggunakan LKPD, presentasi hasil, dan penguatan konsep (95 menit).',
    activityClosing: 'Refleksi bersama, umpan balik, kuis singkat, dan info materi pertemuan berikutnya (25 menit).',
    assessmentDiagnostic: 'Pertanyaan pemantik lisan tentang pola bilangan sederhana.',
    assessmentFormative: 'Observasi keaktifan diskusi kelompok dan penilaian LKPD.',
    assessmentSummative: 'Tes tertulis 5 soal uraian kontekstual.',
    references: 'Buku Paket Matematika SMA Kelas X Kemendikbudristek.',
    teacherReflection: 'Catatan ketercapaian tujuan dan kendala alokasi waktu.',
    studentReflection: 'Apa konsep yang paling dikuasai dan bagian mana yang masih membingungkan?',
    enrichment: 'Proyek pemodelan deret aritmatika tingkat lanjut.',
    remedial: 'Pendampingan terbimbing dengan latihan soal bertahap.',
    status: 'draft',
  };

  const sheetData = [
    COLUMNS.map((c) => c.header),
    COLUMNS.map((c) => safeExcelCell(exampleRow[c.key])),
  ];

  const ws = XLSX.utils.aoa_to_sheet(sheetData);
  ws['!cols'] = COLUMNS.map((c) => ({ wch: c.width }));
  XLSX.utils.book_append_sheet(wb, ws, 'Template_RPM');
  XLSX.utils.book_append_sheet(wb, buildReferenceSheet(ctx), 'Petunjuk_Referensi');

  XLSX.writeFile(wb, 'template-rencana-pembelajaran-mendalam.xlsx');
}

/**
 * Mengunduh template dokumen Word (.doc) terstruktur A–H dengan placeholder {{...}}
 * yang siap diisi manual atau diunggah ke Google Drive sebagai template RPM.
 */
export function downloadLearningPlanTemplateDocx(): void {
  const placeholderTable = RPM_TEMPLATE_PLACEHOLDERS.map(
    (p) =>
      `<tr><td style="border:1px solid #cbd5e1;padding:4px 8px;font-family:Consolas,monospace;font-size:9pt;">${escapeHtml(p.tag)}</td><td style="border:1px solid #cbd5e1;padding:4px 8px;font-size:9.5pt;">${escapeHtml(p.desc)}</td></tr>`
  ).join('');

  const html = `<!DOCTYPE html>
<html lang="id">
<head>
<meta charset="utf-8">
<title>Template Rencana Pembelajaran Mendalam</title>
<style>
  body { font-family: Calibri, Arial, sans-serif; color: #0f172a; font-size: 10.5pt; line-height: 1.45; }
  h1 { color: #0f1f3a; font-size: 15pt; text-align: center; margin-bottom: 4pt; }
  h2 { color: #0f1f3a; font-size: 12pt; margin-top: 14pt; margin-bottom: 6pt; border-bottom: 1.5px solid #0f1f3a; padding-bottom: 2pt; }
  table { border-collapse: collapse; width: 100%; margin-bottom: 8pt; }
  td { border: 1px solid #94a3b8; padding: 6px 8px; vertical-align: top; }
  .lbl { width: 220px; background: #f1f5f9; font-weight: bold; }
</style>
</head>
<body>
  <h1>RENCANA PEMBELAJARAN MENDALAM (RPM)</h1>
  <p style="text-align:center;font-size:9.5pt;color:#475569;margin-top:0;">Template Resmi — Isi langsung atau biarkan tag {{...}} untuk pengisian otomatis dari SIM-Pembelajaran</p>

  <h2>A. Identitas</h2>
  <table>
    <tr><td class="lbl">Judul Rencana / Topik</td><td>{{JUDUL}}</td></tr>
    <tr><td class="lbl">Satuan Pendidikan</td><td>{{SEKOLAH}}</td></tr>
    <tr><td class="lbl">Nama Guru Penyusun</td><td>{{GURU}}</td></tr>
    <tr><td class="lbl">Mata Pelajaran</td><td>{{MAPEL}}</td></tr>
    <tr><td class="lbl">Kelas / Fase</td><td>{{KELAS}} / Fase {{FASE}}</td></tr>
    <tr><td class="lbl">Semester</td><td>{{SEMESTER}}</td></tr>
    <tr><td class="lbl">Alokasi Waktu</td><td>{{ALOKASI_WAKTU}}</td></tr>
  </table>

  <h2>B. Identifikasi</h2>
  <table>
    <tr><td class="lbl">Karakteristik Peserta Didik</td><td>{{KARAKTERISTIK}}</td></tr>
    <tr><td class="lbl">Materi Pembelajaran</td><td>{{MATERI}}</td></tr>
    <tr><td class="lbl">Kompetensi Awal</td><td>{{KOMPETENSI_AWAL}}</td></tr>
    <tr><td class="lbl">Kebutuhan Belajar</td><td>{{KEBUTUHAN}}</td></tr>
  </table>

  <h2>C. Desain Pembelajaran</h2>
  <table>
    <tr><td class="lbl">Capaian Pembelajaran (CP)</td><td>{{CP}}</td></tr>
    <tr><td class="lbl">Tujuan Pembelajaran (TP)</td><td>{{TP}}</td></tr>
    <tr><td class="lbl">Alur Tujuan Pembelajaran (ATP)</td><td>{{ATP}}</td></tr>
    <tr><td class="lbl">Praktik Pedagogis</td><td>{{PEDAGOGIS}}</td></tr>
    <tr><td class="lbl">Lingkungan Pembelajaran</td><td>{{LINGKUNGAN}}</td></tr>
    <tr><td class="lbl">Pemanfaatan Teknologi Digital</td><td>{{DIGITAL}}</td></tr>
    <tr><td class="lbl">Kemitraan Pembelajaran</td><td>{{KEMITRAAN}}</td></tr>
  </table>

  <h2>D. Pengalaman Belajar</h2>
  <table>
    <tr><td class="lbl">Memahami</td><td>{{MEMAHAMI}}</td></tr>
    <tr><td class="lbl">Mengaplikasi</td><td>{{MENGAPLIKASI}}</td></tr>
    <tr><td class="lbl">Merefleksi</td><td>{{MEREFLEKSI}}</td></tr>
  </table>

  <h2>E. Kegiatan Pembelajaran</h2>
  <table>
    <tr><td class="lbl">Kegiatan Awal / Pendahuluan</td><td>{{AWAL}}</td></tr>
    <tr><td class="lbl">Kegiatan Inti</td><td>{{INTI}}</td></tr>
    <tr><td class="lbl">Kegiatan Penutup</td><td>{{PENUTUP}}</td></tr>
  </table>

  <h2>F. Asesmen</h2>
  <table>
    <tr><td class="lbl">Asesmen Diagnostik / Awal</td><td>{{DIAGNOSTIK}}</td></tr>
    <tr><td class="lbl">Asesmen Formatif / Proses</td><td>{{FORMATIF}}</td></tr>
    <tr><td class="lbl">Asesmen Sumatif / Akhir</td><td>{{SUMATIF}}</td></tr>
  </table>

  <h2>G. Referensi &amp; Sumber Belajar</h2>
  <table>
    <tr><td class="lbl">Referensi</td><td>{{REFERENSI}}</td></tr>
  </table>

  <h2>H. Refleksi dan Tindak Lanjut</h2>
  <table>
    <tr><td class="lbl">Refleksi Guru</td><td>{{REFLEKSI_GURU}}</td></tr>
    <tr><td class="lbl">Refleksi Peserta Didik</td><td>{{REFLEKSI_SISWA}}</td></tr>
    <tr><td class="lbl">Pengayaan</td><td>{{PENGAYAAN}}</td></tr>
    <tr><td class="lbl">Remedial</td><td>{{REMEDIAL}}</td></tr>
  </table>

  <h2 style="page-break-before:always;">Lampiran — Daftar Placeholder Otomatis</h2>
  <p style="font-size:9.5pt;color:#475569;">Hapus halaman lampiran ini sebelum mencetak jika tidak diperlukan.</p>
  <table>
    <tr><td class="lbl">Placeholder</td><td style="background:#f1f5f9;font-weight:bold;">Keterangan</td></tr>
    ${placeholderTable}
  </table>
</body>
</html>`;

  triggerDownload(new Blob([html], { type: 'application/msword;charset=utf-8' }), 'template-rpm-sim-pembelajaran.doc');
}

function planToRowObject(plan: LearningPlan, ctx: LearningPlanLookupContext): Record<keyof ImportablePlanRecord, string> {
  const subjectMap = new Map(ctx.subjects.map((s) => [s.id, s.name]));
  const classMap = new Map(ctx.classes.map((c) => [c.id, c.name]));
  const cpMap = new Map(ctx.outcomes.map((o) => [o.id, o.code]));
  const tpMap = new Map(ctx.objectives.map((t) => [t.id, t.code]));
  const atpMap = new Map(ctx.paths.map((p) => [p.id, p.title]));

  return {
    title: plan.title || '',
    schoolName: plan.schoolName || '',
    teacherName: plan.teacherName || '',
    subjectName: subjectMap.get(plan.subjectId) || '',
    className: classMap.get(plan.classId) || '',
    phase: plan.phase || 'E',
    semester: plan.semester === 'Genap' ? 'Genap' : 'Ganjil',
    timeAllocation: plan.timeAllocation || '',
    cpCode: plan.cpId ? cpMap.get(plan.cpId) || '' : '',
    tpCodes: (plan.objectiveIds ?? []).map((id) => tpMap.get(id) || id).join(', '),
    atpTitle: plan.atpId ? atpMap.get(plan.atpId) || '' : '',
    studentCharacteristics: plan.studentCharacteristics || '',
    materialSummary: plan.materialSummary || '',
    initialCompetency: plan.initialCompetency || '',
    learningNeeds: plan.learningNeeds || '',
    pedagogicalPractice: plan.pedagogicalPractice || '',
    learningEnvironment: plan.learningEnvironment || '',
    digitalTechnology: plan.digitalTechnology || '',
    learningPartnership: plan.learningPartnership || '',
    expUnderstand: plan.expUnderstand || '',
    expApply: plan.expApply || '',
    expReflect: plan.expReflect || '',
    activityOpening: plan.activityOpening || '',
    activityCore: plan.activityCore || '',
    activityClosing: plan.activityClosing || '',
    assessmentDiagnostic: plan.assessmentDiagnostic || '',
    assessmentFormative: plan.assessmentFormative || '',
    assessmentSummative: plan.assessmentSummative || '',
    references: plan.references || '',
    teacherReflection: plan.teacherReflection || '',
    studentReflection: plan.studentReflection || '',
    enrichment: plan.enrichment || '',
    remedial: plan.remedial || '',
    status: plan.status || 'draft',
  };
}

/**
 * Mengekspor seluruh RPM ke file Excel (.xlsx) dengan struktur kolom identik
 * sehingga berkas hasil ekspor dapat diedit dan diimpor kembali.
 */
export function exportLearningPlansToExcel(plans: LearningPlan[], ctx: LearningPlanLookupContext): void {
  const wb = XLSX.utils.book_new();
  const sheetData: Array<Array<string | number>> = [
    COLUMNS.map((c) => c.header),
    ...plans.map((plan) => {
      const obj = planToRowObject(plan, ctx);
      return COLUMNS.map((c) => safeExcelCell(obj[c.key]));
    }),
  ];
  const ws = XLSX.utils.aoa_to_sheet(sheetData);
  ws['!cols'] = COLUMNS.map((c) => ({ wch: c.width }));
  XLSX.utils.book_append_sheet(wb, ws, 'Template_RPM');
  XLSX.utils.book_append_sheet(wb, buildReferenceSheet(ctx), 'Petunjuk_Referensi');

  const dateTag = new Date().toISOString().slice(0, 10);
  XLSX.writeFile(wb, `ekspor-rencana-pembelajaran-${dateTag}.xlsx`);
}

/**
 * Mengekspor cadangan penuh seluruh RPM dalam format JSON portabel.
 */
export function exportLearningPlansToJson(plans: LearningPlan[], ctx: LearningPlanLookupContext): void {
  const payload = {
    app: 'SIM-Pembelajaran',
    module: 'learning_plans',
    schemaVersion: 1,
    exportedAt: new Date().toISOString(),
    count: plans.length,
    plans: plans.map((p) => planToRowObject(p, ctx)),
  };
  const dateTag = new Date().toISOString().slice(0, 10);
  triggerDownload(
    new Blob([JSON.stringify(payload, null, 2)], { type: 'application/json;charset=utf-8' }),
    `cadangan-rpm-${dateTag}.json`
  );
}

/**
 * Mengekspor rekap ringkas seluruh RPM ke dalam tabel PDF.
 */
export function exportLearningPlansSummaryPdf(plans: LearningPlan[], ctx: LearningPlanLookupContext): void {
  const subjectMap = new Map(ctx.subjects.map((s) => [s.id, s.name]));
  const classMap = new Map(ctx.classes.map((c) => [c.id, c.name]));
  const dateTag = new Date().toISOString().slice(0, 10);

  exportToPdf({
    title: 'Rekap Rencana Pembelajaran Mendalam (RPM)',
    subtitle: `${ctx.defaultSchoolName || 'SIM-Pembelajaran'} · Total ${plans.length} dokumen`,
    fileName: `rekap-rencana-pembelajaran-${dateTag}`,
    columns: ['No', 'Judul Rencana', 'Mapel', 'Kelas / Fase', 'Semester', 'Alokasi Waktu', 'Jml TP', 'Status'],
    rows: plans.map((p, idx) => [
      idx + 1,
      p.title,
      subjectMap.get(p.subjectId) ?? '-',
      `${classMap.get(p.classId) ?? '-'} / ${p.phase}`,
      p.semester,
      p.timeAllocation || '-',
      p.objectiveIds?.length ?? 0,
      p.status,
    ]),
  });
}

function resolveImportRow(
  raw: Partial<Record<keyof ImportablePlanRecord, string>>,
  rowNumber: number,
  ctx: LearningPlanLookupContext,
  fallbackSubjectId: string,
  fallbackClassId: string
): ParsedLearningPlanRow {
  const title = (raw.title || '').trim().slice(0, 220);
  const isExample = /^contoh\s*:/i.test(title);

  // Subject lookup
  const subKey = compact(raw.subjectName || '');
  const matchedSub = subKey
    ? ctx.subjects.find((s) => compact(s.name) === subKey || compact(s.code) === subKey || compact(s.name).includes(subKey))
    : undefined;
  const resolvedSubjectId = matchedSub?.id || fallbackSubjectId || ctx.subjects[0]?.id || '';
  const resolvedSubjectLabel = matchedSub?.name || ctx.subjects.find((s) => s.id === resolvedSubjectId)?.name || raw.subjectName || '-';

  // Class lookup
  const clsKey = compact(raw.className || '');
  const matchedCls = clsKey
    ? ctx.classes.find((c) => compact(c.name) === clsKey || compact(c.name).includes(clsKey))
    : undefined;
  const resolvedClassId = matchedCls?.id || fallbackClassId || ctx.classes[0]?.id || '';
  const resolvedClassObj = matchedCls || ctx.classes.find((c) => c.id === resolvedClassId);
  const resolvedClassLabel = resolvedClassObj?.name || raw.className || '-';

  // CP / TP / ATP lookup
  const cpKey = compact(raw.cpCode || '');
  const matchedCp = cpKey
    ? ctx.outcomes.find((o) => compact(o.code) === cpKey || compact(o.element).includes(cpKey))
    : undefined;

  const tpTokens = (raw.tpCodes || '')
    .split(/[,;\n]+/)
    .map((t) => t.trim())
    .filter(Boolean);
  const matchedTpIds = Array.from(
    new Set(
      tpTokens
        .map((tok) => {
          const tk = compact(tok);
          return ctx.objectives.find((o) => compact(o.code) === tk || o.id === tok)?.id || '';
        })
        .filter(Boolean)
    )
  ).slice(0, 80);

  const atpKey = compact(raw.atpTitle || '');
  const matchedAtp = atpKey
    ? ctx.paths.find((p) => compact(p.title) === atpKey || compact(p.title).includes(atpKey))
    : undefined;

  const semLower = (raw.semester || '').toLowerCase();
  const semester: 'Ganjil' | 'Genap' = semLower.includes('genap') || semLower === '2' ? 'Genap' : 'Ganjil';

  const statusLower = (raw.status || '').toLowerCase().trim();
  const status: 'draft' | 'final' | 'arsip' =
    statusLower === 'final' ? 'final' : statusLower === 'arsip' ? 'arsip' : 'draft';

  const phase = (raw.phase || resolvedClassObj?.phase || 'E').trim().slice(0, 20) || 'E';

  const payload: Record<string, unknown> = {
    title,
    schoolName: (raw.schoolName || ctx.defaultSchoolName || '').trim().slice(0, 200),
    teacherName: (raw.teacherName || ctx.defaultTeacherName || '').trim().slice(0, 150),
    subjectId: resolvedSubjectId.slice(0, 128),
    classId: resolvedClassId.slice(0, 128),
    phase,
    semester,
    timeAllocation: (raw.timeAllocation || '3 × 45 Menit (1 Pertemuan)').trim().slice(0, 80),
    cpId: (matchedCp?.id || '').slice(0, 128),
    atpId: (matchedAtp?.id || '').slice(0, 128),
    objectiveIds: matchedTpIds,
    mediaIds: [],
    assessmentIds: [],
    studentCharacteristics: (raw.studentCharacteristics || '').slice(0, 6000),
    materialSummary: (raw.materialSummary || '').slice(0, 10000),
    initialCompetency: (raw.initialCompetency || '').slice(0, 6000),
    learningNeeds: (raw.learningNeeds || '').slice(0, 6000),
    pedagogicalPractice: (raw.pedagogicalPractice || '').slice(0, 6000),
    learningEnvironment: (raw.learningEnvironment || '').slice(0, 4000),
    digitalTechnology: (raw.digitalTechnology || '').slice(0, 4000),
    learningPartnership: (raw.learningPartnership || '').slice(0, 4000),
    expUnderstand: (raw.expUnderstand || '').slice(0, 6000),
    expApply: (raw.expApply || '').slice(0, 6000),
    expReflect: (raw.expReflect || '').slice(0, 6000),
    activityOpening: (raw.activityOpening || '').slice(0, 6000),
    activityCore: (raw.activityCore || '').slice(0, 20000),
    activityClosing: (raw.activityClosing || '').slice(0, 5000),
    assessmentDiagnostic: (raw.assessmentDiagnostic || '').slice(0, 4000),
    assessmentFormative: (raw.assessmentFormative || '').slice(0, 4000),
    assessmentSummative: (raw.assessmentSummative || '').slice(0, 4000),
    references: (raw.references || '').slice(0, 4000),
    teacherReflection: (raw.teacherReflection || '').slice(0, 4000),
    studentReflection: (raw.studentReflection || '').slice(0, 4000),
    enrichment: (raw.enrichment || '').slice(0, 4000),
    remedial: (raw.remedial || '').slice(0, 4000),
    revisionNumber: 1,
    status,
  };

  let validation: 'valid' | 'warning' | 'error' = 'valid';
  const notes: string[] = [];
  if (!title) {
    validation = 'error';
    notes.push('Judul rencana wajib diisi.');
  }
  if (!resolvedSubjectId) {
    notes.push('Mapel belum dipilih/cocok (akan disimpan tanpa relasi mapel).');
    if (validation === 'valid') validation = 'warning';
  } else if (raw.subjectName && !matchedSub) {
    notes.push(`Mapel "${raw.subjectName}" tidak cocok; memakai "${resolvedSubjectLabel}".`);
    if (validation === 'valid') validation = 'warning';
  }
  if (!resolvedClassId) {
    notes.push('Kelas belum dipilih/cocok (akan disimpan tanpa relasi kelas).');
    if (validation === 'valid') validation = 'warning';
  } else if (raw.className && !matchedCls) {
    notes.push(`Kelas "${raw.className}" tidak cocok; memakai "${resolvedClassLabel}".`);
    if (validation === 'valid') validation = 'warning';
  }
  if (isExample && validation === 'valid') {
    notes.push('Baris contoh template.');
  }

  return {
    rowNumber,
    isExample,
    subjectMatched: Boolean(matchedSub),
    classMatched: Boolean(matchedCls),
    matchedTpCount: matchedTpIds.length,
    subjectLabel: resolvedSubjectLabel,
    classLabel: resolvedClassLabel,
    validation,
    message: notes.length > 0 ? notes.join(' ') : 'Siap diimpor.',
    payload,
  };
}

/**
 * Membaca berkas impor RPM (.xlsx, .xls, .csv, .json, .docx, .txt, .md)
 * dan mengembalikan daftar baris tervalidasi untuk dipratinjau sebelum disimpan.
 */
export async function parseLearningPlanImportFile(
  file: File,
  ctx: LearningPlanLookupContext,
  fallbackSubjectId = '',
  fallbackClassId = ''
): Promise<ParsedLearningPlanRow[]> {
  if (file.size > 10 * 1024 * 1024) {
    throw new Error('Ukuran berkas melebihi batas maksimal 10 MB.');
  }

  const ext = file.name.split('.').pop()?.toLowerCase() || '';

  // 1. JSON Backup
  if (ext === 'json') {
    const text = await file.text();
    let parsed: unknown;
    try {
      parsed = JSON.parse(text);
    } catch {
      throw new Error('Format JSON tidak valid. Pastikan berkas berasal dari ekspor SIM-Pembelajaran.');
    }
    const items: unknown[] = Array.isArray(parsed)
      ? parsed
      : typeof parsed === 'object' && parsed !== null && Array.isArray((parsed as { plans?: unknown[] }).plans)
      ? (parsed as { plans: unknown[] }).plans
      : typeof parsed === 'object' && parsed !== null
      ? [parsed]
      : [];

    if (items.length === 0) {
      throw new Error('Tidak ditemukan data Rencana Pembelajaran pada berkas JSON.');
    }

    return items.slice(0, 200).map((item, idx) => {
      const obj = (typeof item === 'object' && item !== null ? item : {}) as Record<string, unknown>;
      const raw: Partial<Record<keyof ImportablePlanRecord, string>> = {};
      for (const col of COLUMNS) {
        const val = obj[col.key];
        if (val !== undefined && val !== null) {
          raw[col.key] = String(val);
        }
      }
      if (!raw.subjectName && typeof obj.subject === 'string') raw.subjectName = obj.subject;
      if (!raw.className && typeof obj.class === 'string') raw.className = obj.class;
      return resolveImportRow(raw, idx + 1, ctx, fallbackSubjectId, fallbackClassId);
    });
  }

  // 2. Word (.docx) or Plain Text (.txt / .md)
  if (ext === 'docx' || ext === 'txt' || ext === 'md') {
    let plainText = '';
    if (ext === 'docx') {
      const buf = await file.arrayBuffer();
      const result = await mammoth.extractRawText({ arrayBuffer: buf });
      plainText = result.value || '';
    } else {
      plainText = await file.text();
    }
    if (!plainText.trim()) {
      throw new Error('Berkas dokumen kosong atau tidak mengandung teks yang dapat dibaca.');
    }
    const fields = parseRpmFieldsFromDriveText({
      text: plainText,
      fileName: file.name,
      defaultSchoolName: ctx.defaultSchoolName,
      defaultTeacherName: ctx.defaultTeacherName,
      subjects: ctx.subjects,
      classes: ctx.classes,
      outcomes: ctx.outcomes,
      objectives: ctx.objectives,
      paths: ctx.paths,
    });
    const subjectObj = ctx.subjects.find((s) => s.id === (fields.subjectId || fallbackSubjectId));
    const classObj = ctx.classes.find((c) => c.id === (fields.classId || fallbackClassId));
    const tpCount = fields.objectiveIds.length;
    return [
      {
        rowNumber: 1,
        isExample: false,
        subjectMatched: Boolean(fields.subjectId),
        classMatched: Boolean(fields.classId),
        matchedTpCount: tpCount,
        subjectLabel: subjectObj?.name || '-',
        classLabel: classObj?.name || '-',
        validation: fields.title ? 'valid' : 'error',
        message: `Diekstrak dari dokumen ${ext.toUpperCase()} (${tpCount} TP terdeteksi otomatis).`,
        payload: {
          ...fields,
          subjectId: (fields.subjectId || fallbackSubjectId || '').slice(0, 128),
          classId: (fields.classId || fallbackClassId || '').slice(0, 128),
          mediaIds: [],
          assessmentIds: [],
          revisionNumber: 1,
          status: 'draft',
        },
      },
    ];
  }

  // 3. Excel / CSV (.xlsx, .xls, .csv)
  if (ext === 'xlsx' || ext === 'xls' || ext === 'csv') {
    const buf = await file.arrayBuffer();
    const wb = XLSX.read(buf, { type: 'array' });
    const sheetName =
      wb.SheetNames.find((n) => n.toLowerCase().includes('rpm')) || wb.SheetNames[0];
    if (!sheetName) {
      throw new Error('Berkas Excel tidak memiliki lembar kerja (sheet).');
    }
    const sheet = wb.Sheets[sheetName];
    const rows = XLSX.utils.sheet_to_json<Record<string, unknown>>(sheet, {
      defval: '',
      raw: false,
    });

    if (rows.length === 0) {
      throw new Error('Lembar kerja kosong. Pastikan baris data berada di bawah baris header.');
    }

    const headerMap = new Map<string, keyof ImportablePlanRecord>();
    for (const col of COLUMNS) {
      headerMap.set(norm(col.header), col.key);
      headerMap.set(norm(col.key), col.key);
      for (const alias of col.aliases) {
        headerMap.set(norm(alias), col.key);
      }
    }

    const parsed: ParsedLearningPlanRow[] = [];
    rows.slice(0, 200).forEach((rowObj, idx) => {
      const raw: Partial<Record<keyof ImportablePlanRecord, string>> = {};
      let hasAnyValue = false;
      for (const [hdr, cellVal] of Object.entries(rowObj)) {
        const key = headerMap.get(norm(hdr));
        const str = String(cellVal ?? '').trim();
        if (str) hasAnyValue = true;
        if (key && str) {
          raw[key] = str;
        }
      }
      if (!hasAnyValue) return;
      parsed.push(resolveImportRow(raw, idx + 2, ctx, fallbackSubjectId, fallbackClassId));
    });

    if (parsed.length === 0) {
      throw new Error('Tidak ditemukan kolom atau baris data yang cocok dengan template RPM.');
    }
    return parsed;
  }

  throw new Error('Format berkas tidak didukung. Gunakan .xlsx, .xls, .csv, .json, .docx, atau .txt.');
}
