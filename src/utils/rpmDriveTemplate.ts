import type {
  LearningObjective,
  LearningOutcome,
  LearningPath,
  LearningPlan,
  SchoolClass,
  Subject,
} from '../types/index.ts';
import { sanitizeTemplateHtml } from '../services/googleDriveService.ts';
import { checkDocumentSync } from './driveSyncChecker.ts';

export interface SavedRpmDriveTemplate {
  fileId: string;
  fileName: string;
  webViewLink?: string;
  sanitizedHtml: string;
  plainText: string;
  updatedAt: string;
}

const RPM_TEMPLATE_KEY = 'sim_pembelajaran_rpm_drive_template_v1';

export const RPM_TEMPLATE_PLACEHOLDERS: Array<{ tag: string; desc: string }> = [
  { tag: '{{JUDUL}}', desc: 'Judul / Topik Rencana Pembelajaran' },
  { tag: '{{SEKOLAH}}', desc: 'Satuan Pendidikan' },
  { tag: '{{GURU}}', desc: 'Nama Guru Penyusun' },
  { tag: '{{MAPEL}}', desc: 'Mata Pelajaran' },
  { tag: '{{KELAS}}', desc: 'Kelas' },
  { tag: '{{FASE}}', desc: 'Fase (mis. E / F)' },
  { tag: '{{SEMESTER}}', desc: 'Semester (Ganjil / Genap)' },
  { tag: '{{ALOKASI_WAKTU}}', desc: 'Alokasi Waktu' },
  { tag: '{{CP}}', desc: 'Capaian Pembelajaran (CP)' },
  { tag: '{{TP}}', desc: 'Tujuan Pembelajaran (TP)' },
  { tag: '{{ATP}}', desc: 'Alur Tujuan Pembelajaran (ATP)' },
  { tag: '{{KARAKTERISTIK}}', desc: 'Karakteristik Peserta Didik' },
  { tag: '{{MATERI}}', desc: 'Materi Pembelajaran' },
  { tag: '{{KOMPETENSI_AWAL}}', desc: 'Kompetensi Awal' },
  { tag: '{{KEBUTUHAN}}', desc: 'Kebutuhan Belajar' },
  { tag: '{{PEDAGOGIS}}', desc: 'Praktik Pedagogis' },
  { tag: '{{LINGKUNGAN}}', desc: 'Lingkungan Pembelajaran' },
  { tag: '{{DIGITAL}}', desc: 'Pemanfaatan Teknologi Digital' },
  { tag: '{{KEMITRAAN}}', desc: 'Kemitraan Pembelajaran' },
  { tag: '{{MEMAHAMI}}', desc: 'Pengalaman Belajar: Memahami' },
  { tag: '{{MENGAPLIKASI}}', desc: 'Pengalaman Belajar: Mengaplikasi' },
  { tag: '{{MEREFLEKSI}}', desc: 'Pengalaman Belajar: Merefleksi' },
  { tag: '{{AWAL}}', desc: 'Kegiatan Awal / Pendahuluan' },
  { tag: '{{INTI}}', desc: 'Kegiatan Inti' },
  { tag: '{{PENUTUP}}', desc: 'Kegiatan Penutup' },
  { tag: '{{DIAGNOSTIK}}', desc: 'Asesmen Diagnostik / Awal' },
  { tag: '{{FORMATIF}}', desc: 'Asesmen Formatif / Proses' },
  { tag: '{{SUMATIF}}', desc: 'Asesmen Sumatif / Akhir' },
  { tag: '{{REFERENSI}}', desc: 'Referensi / Sumber Belajar' },
  { tag: '{{REFLEKSI_GURU}}', desc: 'Refleksi Guru' },
  { tag: '{{REFLEKSI_SISWA}}', desc: 'Refleksi Peserta Didik' },
  { tag: '{{PENGAYAAN}}', desc: 'Pengayaan' },
  { tag: '{{REMEDIAL}}', desc: 'Remedial' },
];

export function loadSavedRpmTemplate(): SavedRpmDriveTemplate | null {
  try {
    const raw = localStorage.getItem(RPM_TEMPLATE_KEY);
    if (!raw) return null;
    const parsed = JSON.parse(raw) as Partial<SavedRpmDriveTemplate>;
    if (!parsed || typeof parsed.fileId !== 'string' || typeof parsed.sanitizedHtml !== 'string') {
      return null;
    }
    return {
      fileId: parsed.fileId,
      fileName: typeof parsed.fileName === 'string' ? parsed.fileName : 'Template Drive',
      webViewLink: typeof parsed.webViewLink === 'string' ? parsed.webViewLink : undefined,
      sanitizedHtml: sanitizeTemplateHtml(parsed.sanitizedHtml),
      plainText: typeof parsed.plainText === 'string' ? parsed.plainText : '',
      updatedAt: typeof parsed.updatedAt === 'string' ? parsed.updatedAt : new Date().toISOString(),
    };
  } catch {
    return null;
  }
}

export function saveRpmTemplate(tpl: SavedRpmDriveTemplate): void {
  const safe: SavedRpmDriveTemplate = {
    ...tpl,
    sanitizedHtml: sanitizeTemplateHtml(tpl.sanitizedHtml),
    plainText: tpl.plainText.slice(0, 100_000),
  };
  localStorage.setItem(RPM_TEMPLATE_KEY, JSON.stringify(safe));
}

export function clearRpmTemplate(): void {
  localStorage.removeItem(RPM_TEMPLATE_KEY);
}

interface SectionPattern {
  key: keyof ParsedRpmFields;
  labels: string[];
  maxLen: number;
}

export interface ParsedRpmFields {
  title: string;
  schoolName: string;
  teacherName: string;
  timeAllocation: string;
  semester: 'Ganjil' | 'Genap';
  phase: string;
  subjectId: string;
  classId: string;
  cpId: string;
  atpId: string;
  objectiveIds: string[];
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
}

const SECTION_PATTERNS: SectionPattern[] = [
  { key: 'studentCharacteristics', labels: ['karakteristik peserta didik', 'karakteristik siswa', 'profil peserta didik'], maxLen: 2000 },
  { key: 'materialSummary', labels: ['materi pelajaran', 'materi pembelajaran', 'materi pokok', 'ringkasan materi'], maxLen: 2000 },
  { key: 'initialCompetency', labels: ['kompetensi awal', 'pengetahuan awal', 'kemampuan awal', 'prasyarat'], maxLen: 2000 },
  { key: 'learningNeeds', labels: ['kebutuhan belajar', 'dimensi profil lulusan', 'profil pelajar'], maxLen: 2000 },
  { key: 'pedagogicalPractice', labels: ['praktik pedagogis', 'model pembelajaran', 'metode pembelajaran', 'pendekatan pembelajaran'], maxLen: 2000 },
  { key: 'learningEnvironment', labels: ['lingkungan pembelajaran', 'lingkungan belajar'], maxLen: 1500 },
  { key: 'digitalTechnology', labels: ['pemanfaatan digital', 'teknologi digital', 'media digital'], maxLen: 1500 },
  { key: 'learningPartnership', labels: ['kemitraan pembelajaran', 'kemitraan belajar', 'kolaborasi'], maxLen: 1500 },
  { key: 'expUnderstand', labels: ['memahami'], maxLen: 2000 },
  { key: 'expApply', labels: ['mengaplikasi', 'mengaplikasikan'], maxLen: 2000 },
  { key: 'expReflect', labels: ['merefleksi', 'merefleksikan'], maxLen: 2000 },
  { key: 'activityOpening', labels: ['kegiatan awal', 'pendahuluan', 'kegiatan pendahuluan', 'pembukaan'], maxLen: 2500 },
  { key: 'activityCore', labels: ['kegiatan inti', 'langkah-langkah pembelajaran', 'langkah pembelajaran', 'sintaks'], maxLen: 4000 },
  { key: 'activityClosing', labels: ['kegiatan penutup', 'penutup'], maxLen: 2000 },
  { key: 'assessmentDiagnostic', labels: ['asesmen diagnostik', 'asesmen awal', 'penilaian awal'], maxLen: 1500 },
  { key: 'assessmentFormative', labels: ['asesmen formatif', 'asesmen proses', 'penilaian formatif'], maxLen: 1500 },
  { key: 'assessmentSummative', labels: ['asesmen sumatif', 'asesmen akhir', 'penilaian sumatif'], maxLen: 1500 },
  { key: 'references', labels: ['referensi', 'daftar pustaka', 'sumber belajar'], maxLen: 1500 },
  { key: 'teacherReflection', labels: ['refleksi guru', 'refleksi pendidik'], maxLen: 1500 },
  { key: 'studentReflection', labels: ['refleksi peserta didik', 'refleksi siswa'], maxLen: 1500 },
  { key: 'enrichment', labels: ['pengayaan'], maxLen: 1500 },
  { key: 'remedial', labels: ['remedial'], maxLen: 1500 },
];

function extractInlineMeta(text: string, labels: string[], maxLen: number): string {
  const lines = text.replace(/\r\n/g, '\n').split('\n');
  for (const raw of lines) {
    const line = raw.trim();
    const lower = line.toLowerCase();
    for (const label of labels) {
      if (lower.startsWith(label)) {
        const rest = line.slice(label.length).replace(/^[\s:|\-–—]+/, '').trim();
        if (rest) return rest.slice(0, maxLen);
      }
    }
  }
  return '';
}

function normalizeHeaderLine(line: string): string {
  return line
    .trim()
    .toLowerCase()
    .replace(/^[a-h0-9]+[.)\s]+/, '')
    .replace(/[:|]+$/, '')
    .trim();
}

/**
 * Mengekstrak bagian-bagian A–H Rencana Pembelajaran Mendalam dari teks dokumen
 * Google Docs / Word (.docx) sekaligus mencocokkan CP, TP, dan ATP secara otomatis.
 */
export function parseRpmFieldsFromDriveText(params: {
  text: string;
  fileName: string;
  webViewLink?: string;
  defaultSchoolName?: string;
  defaultTeacherName?: string;
  subjects: Subject[];
  classes: SchoolClass[];
  outcomes: LearningOutcome[];
  objectives: LearningObjective[];
  paths: LearningPath[];
}): ParsedRpmFields {
  const {
    text,
    fileName,
    webViewLink,
    defaultSchoolName = '',
    defaultTeacherName = '',
    subjects,
    classes,
    outcomes,
    objectives,
    paths,
  } = params;

  const cleanText = text.replace(/\r\n/g, '\n');
  const lines = cleanText.split('\n');

  const cleanTitle = fileName
    .replace(/\.(docx|doc|xlsx|xls|pdf|txt|md|html)$/i, '')
    .replace(/[_]+/g, ' ')
    .trim()
    .slice(0, 220);

  const detectedSchool = extractInlineMeta(cleanText, ['satuan pendidikan', 'nama sekolah', 'sekolah'], 200);
  const detectedTeacher = extractInlineMeta(cleanText, ['nama penyusun', 'nama guru', 'penyusun', 'guru mata pelajaran', 'guru'], 150);
  const detectedTime = extractInlineMeta(cleanText, ['alokasi waktu', 'durasi'], 80);
  const detectedPhaseRaw = extractInlineMeta(cleanText, ['fase'], 20);
  const detectedSubjectRaw = extractInlineMeta(cleanText, ['mata pelajaran', 'mapel'], 120);
  const detectedClassRaw = extractInlineMeta(cleanText, ['kelas / semester', 'kelas/semester', 'kelas', 'tingkat'], 60);

  const semLower = `${fileName}\n${cleanText}`.toLowerCase();
  const hasGenap = /\b(semester\s*(2|ii|genap)|genap)\b/.test(semLower);
  const hasGanjil = /\b(semester\s*(1|i|ganjil)|ganjil)\b/.test(semLower);
  const semester: 'Ganjil' | 'Genap' = hasGenap && !hasGanjil ? 'Genap' : 'Ganjil';

  // Match subject
  let subjectId = subjects[0]?.id || '';
  if (detectedSubjectRaw) {
    const matchedSub = subjects.find((s) =>
      detectedSubjectRaw.toLowerCase().includes(s.name.toLowerCase()) ||
      s.name.toLowerCase().includes(detectedSubjectRaw.toLowerCase())
    );
    if (matchedSub) subjectId = matchedSub.id;
  } else {
    const fallbackSub = subjects.find((s) => semLower.includes(s.name.toLowerCase()));
    if (fallbackSub) subjectId = fallbackSub.id;
  }

  // Match class & phase
  let classId = classes[0]?.id || '';
  if (detectedClassRaw) {
    const matchedCls = classes.find((c) =>
      detectedClassRaw.toLowerCase().includes(c.name.toLowerCase())
    );
    if (matchedCls) classId = matchedCls.id;
  } else {
    const matchedCls = classes.find((c) => {
      const token = c.name.trim().toLowerCase();
      return token.length >= 2 && semLower.includes(`kelas ${token}`);
    });
    if (matchedCls) classId = matchedCls.id;
  }

  const phaseMatch = detectedPhaseRaw.match(/\b(E|F\+?|D|C|B|A)\b/i) ?? cleanText.match(/\bFase\s+(E|F\+?)\b/i);
  const phase = (phaseMatch?.[1]?.toUpperCase() || classes.find((c) => c.id === classId)?.phase || 'E').slice(0, 20);

  // Segment sections sequentially
  const buckets = new Map<keyof ParsedRpmFields, string[]>();
  let currentKey: keyof ParsedRpmFields | null = null;

  for (const rawLine of lines) {
    const trimmed = rawLine.trim();
    if (!trimmed) {
      if (currentKey) {
        const arr = buckets.get(currentKey) ?? [];
        if (arr.length > 0 && arr[arr.length - 1] !== '') arr.push('');
        buckets.set(currentKey, arr);
      }
      continue;
    }

    const norm = normalizeHeaderLine(trimmed);
    let matchedSection: SectionPattern | null = null;
    let remainder = '';

    for (const pat of SECTION_PATTERNS) {
      for (const lbl of pat.labels) {
        if (norm === lbl) {
          matchedSection = pat;
          remainder = '';
          break;
        }
        if (norm.startsWith(lbl) && trimmed.includes(':') && norm.length < lbl.length + 140) {
          const idx = trimmed.indexOf(':');
          const after = trimmed.slice(idx + 1).trim();
          if (idx > 0 && trimmed.slice(0, idx).toLowerCase().includes(lbl)) {
            matchedSection = pat;
            remainder = after;
            break;
          }
        }
      }
      if (matchedSection) break;
    }

    if (matchedSection) {
      currentKey = matchedSection.key;
      if (remainder) {
        const arr = buckets.get(currentKey) ?? [];
        arr.push(remainder);
        buckets.set(currentKey, arr);
      }
      continue;
    }

    if (currentKey) {
      // Stop bucket on major letter section headers like "B. IDENTIFIKASI" if empty label match
      if (/^[A-H]\.\s+[A-Z\s]{4,}$/.test(trimmed)) {
        currentKey = null;
        continue;
      }
      const arr = buckets.get(currentKey) ?? [];
      arr.push(trimmed);
      buckets.set(currentKey, arr);
    }
  }

  const getBucket = (key: keyof ParsedRpmFields, maxLen: number): string => {
    const arr = buckets.get(key);
    if (!arr || arr.length === 0) return '';
    return arr.join('\n').trim().slice(0, maxLen);
  };

  // Auto-match CP / TP / ATP using existing sync checker
  const syncReport = checkDocumentSync({
    fileName,
    content: cleanText,
    objectives,
    outcomes,
    paths,
    calendarEvents: [],
    subjects,
  });

  const cpId = (syncReport.matchedOutcomes[0]?.id || '').slice(0, 128);
  const atpId = (syncReport.bestAtp?.path.id || '').slice(0, 128);
  const objectiveIds = syncReport.matchedObjectives.map((m) => m.objective.id).slice(0, 40);

  const fallbackSummary = cleanText.trim().slice(0, 2000);
  const materialSummary = getBucket('materialSummary', 2000) || fallbackSummary;
  const activityCore = getBucket('activityCore', 4000) || cleanText.trim().slice(0, 4000);
  const refsBucket = getBucket('references', 1500);
  const references = [refsBucket, webViewLink ? `Sumber Google Drive: ${webViewLink}` : '']
    .filter(Boolean)
    .join('\n')
    .slice(0, 1500);

  return {
    title: cleanTitle || 'Rencana Pembelajaran Mendalam',
    schoolName: (detectedSchool || defaultSchoolName).slice(0, 200),
    teacherName: (detectedTeacher || defaultTeacherName).slice(0, 150),
    timeAllocation: (detectedTime || '3 × 45 Menit (1 Pertemuan)').slice(0, 80),
    semester,
    phase,
    subjectId: subjectId.slice(0, 128),
    classId: classId.slice(0, 128),
    cpId,
    atpId,
    objectiveIds,
    studentCharacteristics: getBucket('studentCharacteristics', 2000),
    materialSummary,
    initialCompetency: getBucket('initialCompetency', 2000),
    learningNeeds: getBucket('learningNeeds', 2000),
    pedagogicalPractice: getBucket('pedagogicalPractice', 2000) || 'Pembelajaran Mendalam Berbasis Diskusi & Pemecahan Masalah',
    learningEnvironment: getBucket('learningEnvironment', 1500),
    digitalTechnology: getBucket('digitalTechnology', 1500),
    learningPartnership: getBucket('learningPartnership', 1500),
    expUnderstand: getBucket('expUnderstand', 2000),
    expApply: getBucket('expApply', 2000),
    expReflect: getBucket('expReflect', 2000),
    activityOpening: getBucket('activityOpening', 2500),
    activityCore,
    activityClosing: getBucket('activityClosing', 2000),
    assessmentDiagnostic: getBucket('assessmentDiagnostic', 1500),
    assessmentFormative: getBucket('assessmentFormative', 1500),
    assessmentSummative: getBucket('assessmentSummative', 1500),
    references,
    teacherReflection: getBucket('teacherReflection', 1500),
    studentReflection: getBucket('studentReflection', 1500),
    enrichment: getBucket('enrichment', 1500),
    remedial: getBucket('remedial', 1500),
  };
}

interface TemplateMaps {
  subjectName: string;
  className: string;
  cpText: string;
  tpText: string;
  atpTitle: string;
}

function setCellTextPreservingBreaks(cell: Element, value: string): void {
  const safeVal = value || '-';
  while (cell.firstChild) {
    cell.removeChild(cell.firstChild);
  }
  const lines = safeVal.replace(/\r\n/g, '\n').split('\n');
  lines.forEach((ln, idx) => {
    cell.appendChild(document.createTextNode(ln));
    if (idx < lines.length - 1) {
      cell.appendChild(document.createElement('br'));
    }
  });
}

/**
 * Mengisi struktur HTML asli template Google Drive pengguna dengan data RPM,
 * mendukung baik placeholder {{...}} maupun pengisian otomatis sel tabel berlabel.
 */
export function applyPlanToDriveTemplateHtml(
  templateHtml: string,
  plan: LearningPlan,
  maps: TemplateMaps
): string {
  const values: Record<string, string> = {
    '{{JUDUL}}': plan.title || '-',
    '{{SEKOLAH}}': plan.schoolName || '-',
    '{{GURU}}': plan.teacherName || '-',
    '{{MAPEL}}': maps.subjectName || '-',
    '{{KELAS}}': maps.className || '-',
    '{{FASE}}': plan.phase || '-',
    '{{SEMESTER}}': plan.semester || '-',
    '{{ALOKASI_WAKTU}}': plan.timeAllocation || '-',
    '{{CP}}': maps.cpText || '-',
    '{{TP}}': maps.tpText || '-',
    '{{ATP}}': maps.atpTitle || '-',
    '{{KARAKTERISTIK}}': plan.studentCharacteristics || '-',
    '{{MATERI}}': plan.materialSummary || '-',
    '{{KOMPETENSI_AWAL}}': plan.initialCompetency || '-',
    '{{KEBUTUHAN}}': plan.learningNeeds || '-',
    '{{PEDAGOGIS}}': plan.pedagogicalPractice || '-',
    '{{LINGKUNGAN}}': plan.learningEnvironment || '-',
    '{{DIGITAL}}': plan.digitalTechnology || '-',
    '{{KEMITRAAN}}': plan.learningPartnership || '-',
    '{{MEMAHAMI}}': plan.expUnderstand || '-',
    '{{MENGAPLIKASI}}': plan.expApply || '-',
    '{{MEREFLEKSI}}': plan.expReflect || '-',
    '{{AWAL}}': plan.activityOpening || '-',
    '{{INTI}}': plan.activityCore || '-',
    '{{PENUTUP}}': plan.activityClosing || '-',
    '{{DIAGNOSTIK}}': plan.assessmentDiagnostic || '-',
    '{{FORMATIF}}': plan.assessmentFormative || '-',
    '{{SUMATIF}}': plan.assessmentSummative || '-',
    '{{REFERENSI}}': plan.references || '-',
    '{{REFLEKSI_GURU}}': plan.teacherReflection || '-',
    '{{REFLEKSI_SISWA}}': plan.studentReflection || '-',
    '{{PENGAYAAN}}': plan.enrichment || '-',
    '{{REMEDIAL}}': plan.remedial || '-',
  };

  // First sanitize incoming template HTML, then replace placeholders safely on text nodes
  const cleanInitial = sanitizeTemplateHtml(templateHtml);
  const parser = new DOMParser();
  const doc = parser.parseFromString(cleanInitial, 'text/html');

  const hasAnyPlaceholder = /\{\{[A-Z_]+\}\}/.test(doc.body.textContent || '');

  if (hasAnyPlaceholder) {
    const walker = doc.createTreeWalker(doc.body, NodeFilter.SHOW_TEXT);
    const textNodes: Text[] = [];
    let current = walker.nextNode();
    while (current) {
      if (current.nodeType === Node.TEXT_NODE && current.nodeValue && current.nodeValue.includes('{{')) {
        textNodes.push(current as Text);
      }
      current = walker.nextNode();
    }
    for (const node of textNodes) {
      let val = node.nodeValue || '';
      for (const [tag, replacement] of Object.entries(values)) {
        if (val.includes(tag)) {
          val = val.split(tag).join(replacement);
        }
      }
      node.nodeValue = val;
    }
  } else {
    // Smart table-row label matching so teacher's existing Drive table works WITHOUT adding placeholders!
    const rowRules: Array<{ labels: string[]; value: string }> = [
      { labels: ['satuan pendidikan', 'nama sekolah', 'sekolah'], value: plan.schoolName || '' },
      { labels: ['nama penyusun', 'nama guru', 'guru penyusun', 'penyusun'], value: plan.teacherName || '' },
      { labels: ['mata pelajaran', 'mapel'], value: maps.subjectName },
      { labels: ['kelas / fase', 'kelas/fase'], value: `${maps.className} / Fase ${plan.phase}` },
      { labels: ['kelas / semester', 'kelas/semester'], value: `${maps.className} / ${plan.semester}` },
      { labels: ['kelas'], value: maps.className },
      { labels: ['fase'], value: `Fase ${plan.phase}` },
      { labels: ['semester'], value: plan.semester },
      { labels: ['alokasi waktu'], value: plan.timeAllocation || '' },
      { labels: ['judul', 'topik', 'tema'], value: plan.title || '' },
      { labels: ['karakteristik peserta didik', 'karakteristik siswa'], value: plan.studentCharacteristics || '' },
      { labels: ['materi pelajaran', 'materi pembelajaran', 'materi pokok'], value: plan.materialSummary || '' },
      { labels: ['kompetensi awal', 'pengetahuan awal'], value: plan.initialCompetency || '' },
      { labels: ['kebutuhan belajar'], value: plan.learningNeeds || '' },
      { labels: ['capaian pembelajaran'], value: maps.cpText },
      { labels: ['tujuan pembelajaran'], value: maps.tpText },
      { labels: ['alur tujuan pembelajaran'], value: maps.atpTitle },
      { labels: ['praktik pedagogis', 'model pembelajaran'], value: plan.pedagogicalPractice || '' },
      { labels: ['lingkungan pembelajaran', 'lingkungan belajar'], value: plan.learningEnvironment || '' },
      { labels: ['pemanfaatan digital', 'teknologi digital'], value: plan.digitalTechnology || '' },
      { labels: ['kemitraan pembelajaran'], value: plan.learningPartnership || '' },
      { labels: ['memahami'], value: plan.expUnderstand || '' },
      { labels: ['mengaplikasi', 'mengaplikasikan'], value: plan.expApply || '' },
      { labels: ['merefleksi', 'merefleksikan'], value: plan.expReflect || '' },
      { labels: ['kegiatan awal', 'pendahuluan', 'kegiatan pendahuluan'], value: plan.activityOpening || '' },
      { labels: ['kegiatan inti'], value: plan.activityCore || '' },
      { labels: ['kegiatan penutup', 'penutup'], value: plan.activityClosing || '' },
      { labels: ['asesmen diagnostik', 'asesmen awal'], value: plan.assessmentDiagnostic || '' },
      { labels: ['asesmen formatif', 'asesmen proses'], value: plan.assessmentFormative || '' },
      { labels: ['asesmen sumatif', 'asesmen akhir'], value: plan.assessmentSummative || '' },
      { labels: ['referensi', 'sumber belajar', 'daftar pustaka'], value: plan.references || '' },
      { labels: ['refleksi guru', 'refleksi pendidik'], value: plan.teacherReflection || '' },
      { labels: ['refleksi peserta didik', 'refleksi siswa'], value: plan.studentReflection || '' },
      { labels: ['pengayaan'], value: plan.enrichment || '' },
      { labels: ['remedial'], value: plan.remedial || '' },
    ];

    const rows = Array.from(doc.querySelectorAll('tr'));
    for (const tr of rows) {
      const cells = Array.from(tr.children).filter((el) => el.tagName === 'TD' || el.tagName === 'TH');
      if (cells.length < 2) continue;
      const labelText = (cells[0].textContent || '').trim().toLowerCase().replace(/[:]+$/, '').trim();
      if (!labelText) continue;

      for (const rule of rowRules) {
        if (!rule.value) continue;
        if (rule.labels.some((lbl) => labelText === lbl || (labelText.startsWith(lbl) && labelText.length <= lbl.length + 10))) {
          const targetCell = cells[cells.length - 1];
          // Avoid overwriting header separator cell ":"
          if (targetCell !== cells[0]) {
            setCellTextPreservingBreaks(targetCell, rule.value);
          }
          break;
        }
      }
    }
  }

  return sanitizeTemplateHtml(doc.body.innerHTML);
}

export function exportHtmlAsWordDoc(sanitizedInnerHtml: string, fileName: string, title: string): void {
  const safeHtml = sanitizeTemplateHtml(sanitizedInnerHtml);
  const safeTitle = title.replace(/[<>]/g, '');
  const docHtml = `<!DOCTYPE html>
<html lang="id">
<head>
<meta charset="utf-8" />
<title>${safeTitle}</title>
<style>
  body { font-family: Calibri, Arial, sans-serif; color: #0f172a; font-size: 10.5pt; line-height: 1.45; }
  table { border-collapse: collapse; width: 100%; margin: 8pt 0; }
  th, td { border: 1px solid #334155; padding: 5pt 7pt; vertical-align: top; text-align: left; }
  th { background-color: #f1f5f9; font-weight: bold; }
  h1, h2, h3, h4 { color: #0f1f3a; margin-top: 10pt; margin-bottom: 4pt; }
</style>
</head>
<body>${safeHtml}</body>
</html>`;

  const blob = new Blob([docHtml], { type: 'application/msword' });
  const url = URL.createObjectURL(blob);
  const a = document.createElement('a');
  a.href = url;
  a.download = `${fileName.replace(/[^a-z0-9-_]+/gi, '-').toLowerCase() || 'rpm'}.doc`;
  document.body.appendChild(a);
  a.click();
  document.body.removeChild(a);
  setTimeout(() => URL.revokeObjectURL(url), 4000);
}
