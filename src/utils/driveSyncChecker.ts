import type {
  CalendarEvent,
  LearningObjective,
  LearningOutcome,
  LearningPath,
  Subject,
} from '../types/index.ts';
import { KALDIK_SMAN10_EVENTS, KALDIK_SMAN10_META } from '../data/kaldikSman10Data.ts';

export interface MatchedObjectiveInfo {
  objective: LearningObjective;
  matchReason: 'kode' | 'kata_kunci';
  firstPosition: number;
  coveragePct: number;
}

export interface AtpAlignmentResult {
  path: LearningPath;
  totalInPath: number;
  matchedIds: string[];
  missingIds: string[];
  isOrderConsistent: boolean;
  outOfOrderNotes: string[];
}

export interface KaldikConflictItem {
  dateIso: string;
  eventTitle: string;
  eventType: CalendarEvent['eventType'];
  severity: 'libur' | 'ujian';
}

export interface DriveSyncReport {
  fileName: string;
  checkedAt: string;
  status: 'sinkron' | 'sebagian' | 'perlu_penyesuaian';
  score: number; // 0..100
  detectedSemester: 'Ganjil' | 'Genap' | 'Tidak terdeteksi';
  detectedJpValues: number[];
  totalDetectedJp: number;
  expectedWeeks: number;
  matchedOutcomes: LearningOutcome[];
  matchedObjectives: MatchedObjectiveInfo[];
  bestAtp: AtpAlignmentResult | null;
  kaldikConflicts: KaldikConflictItem[];
  recommendations: string[];
}

const STOPWORDS = new Set([
  'yang', 'dan', 'atau', 'dengan', 'untuk', 'pada', 'dari', 'dalam', 'adalah', 'dapat',
  'peserta', 'didik', 'siswa', 'mampu', 'secara', 'melalui', 'serta', 'akan', 'telah',
  'oleh', 'sebagai', 'antara', 'tersebut', 'bahwa', 'agar', 'lebih', 'saat', 'juga',
  'tidak', 'ada', 'ini', 'itu', 'ke', 'di', 'seperti', 'tentang', 'berbagai', 'secara',
]);

const INDO_MONTH_MAP: Record<string, string> = {
  januari: '01',
  jan: '01',
  februari: '02',
  feb: '02',
  maret: '03',
  mar: '03',
  april: '04',
  apr: '04',
  mei: '05',
  juni: '06',
  jun: '06',
  juli: '07',
  jul: '07',
  agustus: '08',
  ags: '08',
  agu: '08',
  september: '09',
  sep: '09',
  oktober: '10',
  okt: '10',
  november: '11',
  nov: '11',
  nopember: '11',
  desember: '12',
  des: '12',
};

function tokenizeKeywords(text: string): string[] {
  const words = text
    .toLowerCase()
    .replace(/[^a-z0-9\s]/g, ' ')
    .split(/\s+/)
    .filter((w) => w.length >= 4 && !STOPWORDS.has(w));
  return Array.from(new Set(words));
}

function escapeRegExp(s: string): string {
  return s.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
}

function extractDatesFromText(text: string): string[] {
  const found = new Set<string>();
  const lower = text.toLowerCase();

  // ISO dates: YYYY-MM-DD
  for (const m of lower.matchAll(/\b(202[67])-(\d{2})-(\d{2})\b/g)) {
    found.add(`${m[1]}-${m[2]}-${m[3]}`);
  }

  // Indonesian format: 17 Agustus 2026
  const monthNames = Object.keys(INDO_MONTH_MAP).join('|');
  const reIndo = new RegExp(`\\b(\\d{1,2})\\s+(${monthNames})\\s+(202[67])\\b`, 'g');
  for (const m of lower.matchAll(reIndo)) {
    const day = m[1].padStart(2, '0');
    const month = INDO_MONTH_MAP[m[2]];
    const year = m[3];
    if (month && Number(day) >= 1 && Number(day) <= 31) {
      found.add(`${year}-${month}-${day}`);
    }
  }

  // Short DD/MM/YYYY format
  for (const m of lower.matchAll(/\b(\d{1,2})\/(\d{1,2})\/(202[67])\b/g)) {
    const day = m[1].padStart(2, '0');
    const month = m[2].padStart(2, '0');
    if (Number(day) >= 1 && Number(day) <= 31 && Number(month) >= 1 && Number(month) <= 12) {
      found.add(`${m[3]}-${month}-${day}`);
    }
  }

  return Array.from(found).sort();
}

export function checkDocumentSync(params: {
  fileName: string;
  content: string;
  objectives: LearningObjective[];
  outcomes: LearningOutcome[];
  paths: LearningPath[];
  calendarEvents: CalendarEvent[];
  subjects?: Subject[];
}): DriveSyncReport {
  const { fileName, content, objectives, outcomes, paths, calendarEvents } = params;
  const hay = `${fileName}\n${content}`;
  const hayLower = hay.toLowerCase();

  // 1. Detect semester
  const hasGanjil = /\b(semester\s*(1|i|ganjil)|ganjil)\b/i.test(hay);
  const hasGenap = /\b(semester\s*(2|ii|genap)|genap)\b/i.test(hay);
  const detectedSemester: DriveSyncReport['detectedSemester'] =
    hasGanjil && !hasGenap ? 'Ganjil' : hasGenap && !hasGanjil ? 'Genap' : 'Tidak terdeteksi';

  const expectedWeeks =
    detectedSemester === 'Ganjil'
      ? KALDIK_SMAN10_META.effectiveWeeksGanjil
      : detectedSemester === 'Genap'
      ? KALDIK_SMAN10_META.effectiveWeeksGenap
      : KALDIK_SMAN10_META.totalEffectiveWeeks;

  // 2. Detect JP mentions
  const jpMatches = Array.from(hay.matchAll(/\b(\d{1,3})\s*JP\b/gi)).map((m) => Number(m[1]));
  const totalDetectedJp = jpMatches.reduce((a, b) => a + b, 0);

  // 3. Match CP (LearningOutcome)
  const matchedOutcomes = outcomes.filter((cp) => {
    const code = (cp.code || '').trim();
    if (code.length >= 3 && hayLower.includes(code.toLowerCase())) return true;
    const kw = tokenizeKeywords(cp.description);
    if (kw.length === 0) return false;
    const hits = kw.filter((k) => hayLower.includes(k)).length;
    return hits / kw.length >= 0.45 && hits >= 3;
  });

  // 4. Match TP (LearningObjective)
  const matchedObjectives: MatchedObjectiveInfo[] = [];
  for (const tp of objectives) {
    const code = (tp.code || '').trim();
    let codePos = -1;
    if (code.length >= 3) {
      const rx = new RegExp(`(^|[^a-z0-9])${escapeRegExp(code)}([^a-z0-9]|$)`, 'i');
      const m = rx.exec(hay);
      if (m) codePos = m.index;
    }

    const kw = tokenizeKeywords(tp.description);
    const hitKw = kw.filter((k) => hayLower.includes(k));
    const coveragePct = kw.length > 0 ? Math.round((hitKw.length / kw.length) * 100) : 0;

    if (codePos >= 0) {
      matchedObjectives.push({
        objective: tp,
        matchReason: 'kode',
        firstPosition: codePos,
        coveragePct: Math.max(coveragePct, 80),
      });
    } else if (kw.length >= 3 && hitKw.length >= 3 && coveragePct >= 45) {
      const firstPos = hayLower.indexOf(hitKw[0]);
      matchedObjectives.push({
        objective: tp,
        matchReason: 'kata_kunci',
        firstPosition: firstPos >= 0 ? firstPos : 0,
        coveragePct,
      });
    }
  }
  matchedObjectives.sort((a, b) => a.firstPosition - b.firstPosition);

  const matchedPosMap = new Map(matchedObjectives.map((m) => [m.objective.id, m.firstPosition]));
  const tpById = new Map(objectives.map((t) => [t.id, t]));

  // 5. Evaluate best matching ATP (LearningPath)
  let bestAtp: AtpAlignmentResult | null = null;
  for (const path of paths) {
    const ids = path.objectiveIds ?? [];
    if (ids.length === 0) continue;
    const matchedIds = ids.filter((id) => matchedPosMap.has(id));
    if (matchedIds.length === 0) continue;
    const missingIds = ids.filter((id) => !matchedPosMap.has(id));

    const outOfOrderNotes: string[] = [];
    for (let i = 1; i < matchedIds.length; i += 1) {
      const prevId = matchedIds[i - 1];
      const curId = matchedIds[i];
      if ((matchedPosMap.get(prevId) ?? 0) > (matchedPosMap.get(curId) ?? 0)) {
        outOfOrderNotes.push(
          `TP ${tpById.get(curId)?.code ?? curId} muncul sebelum TP ${tpById.get(prevId)?.code ?? prevId} (tidak berurutan sesuai ATP).`
        );
      }
    }

    const candidate: AtpAlignmentResult = {
      path,
      totalInPath: ids.length,
      matchedIds,
      missingIds,
      isOrderConsistent: outOfOrderNotes.length === 0,
      outOfOrderNotes,
    };

    if (!bestAtp || candidate.matchedIds.length > bestAtp.matchedIds.length) {
      bestAtp = candidate;
    }
  }

  // 6. Check dates against Kaldik (Firestore events + built-in SMAN 10 2026/2027 fallback)
  const effectiveCalendar: Array<{ title: string; eventType: CalendarEvent['eventType']; startDate: string; endDate: string; isEffectiveDay: boolean }> =
    calendarEvents.length > 0
      ? calendarEvents
      : KALDIK_SMAN10_EVENTS.map((e) => ({
          title: e.title,
          eventType: e.eventType,
          startDate: e.startDate,
          endDate: e.endDate,
          isEffectiveDay: e.isEffectiveDay,
        }));

  const extractedDates = extractDatesFromText(hay);
  const kaldikConflicts: KaldikConflictItem[] = [];
  for (const d of extractedDates) {
    for (const ev of effectiveCalendar) {
      if (d >= ev.startDate && d <= ev.endDate) {
        if (!ev.isEffectiveDay || ev.eventType === 'libur') {
          kaldikConflicts.push({ dateIso: d, eventTitle: ev.title, eventType: ev.eventType, severity: 'libur' });
        } else if (ev.eventType === 'ujian') {
          kaldikConflicts.push({ dateIso: d, eventTitle: ev.title, eventType: ev.eventType, severity: 'ujian' });
        }
      }
    }
  }

  // 7. Compute score & recommendations
  const recommendations: string[] = [];
  let score = 0;

  if (objectives.length === 0) {
    recommendations.push('Data TP di modul CP/TP/ATP masih kosong. Lengkapi terlebih dahulu agar sinkronisasi lebih akurat.');
    score += 20;
  } else if (matchedObjectives.length > 0) {
    score += Math.min(45, 25 + matchedObjectives.length * 8);
  } else {
    recommendations.push('Kode atau kata kunci TP belum terdeteksi di dalam dokumen. Pastikan kode TP ditulis jelas.');
  }

  if (matchedOutcomes.length > 0) {
    score += 15;
  } else if (outcomes.length > 0) {
    recommendations.push('Capaian Pembelajaran (CP) belum tercantum secara eksplisit di dokumen.');
  }

  if (bestAtp) {
    const ratio = bestAtp.matchedIds.length / bestAtp.totalInPath;
    score += Math.round(ratio * 20);
    if (bestAtp.isOrderConsistent) {
      score += 5;
    } else {
      recommendations.push(`Urutan TP perlu disesuaikan dengan ATP "${bestAtp.path.title}".`);
    }
    if (bestAtp.missingIds.length > 0) {
      const missingCodes = bestAtp.missingIds
        .slice(0, 5)
        .map((id) => tpById.get(id)?.code ?? id)
        .join(', ');
      recommendations.push(`TP pada ATP yang belum ditemukan di dokumen: ${missingCodes}${bestAtp.missingIds.length > 5 ? ', dll.' : '.'}`);
    }
  } else if (paths.length > 0) {
    recommendations.push('Belum ada Alur Tujuan Pembelajaran (ATP) yang cocok dengan isi dokumen.');
  }

  const holidayConflicts = kaldikConflicts.filter((c) => c.severity === 'libur');
  if (holidayConflicts.length === 0) {
    score += 15;
  } else {
    recommendations.push(
      `Ditemukan ${holidayConflicts.length} tanggal di dokumen yang berbenturan dengan hari libur / non-efektif Kaldik SMAN 10 Samarinda.`
    );
  }

  if (kaldikConflicts.some((c) => c.severity === 'ujian')) {
    recommendations.push('Sebagian tanggal jatuh pada pekan TKA / ASAS / ASP / ASAT sesuai Kaldik 2026–2027.');
  }

  if (detectedSemester === 'Tidak terdeteksi') {
    recommendations.push('Cantumkan semester (Ganjil/Genap) agar pengecekan minggu efektif Kaldik lebih presisi.');
  }

  score = Math.max(0, Math.min(100, score));
  const status: DriveSyncReport['status'] =
    score >= 70 ? 'sinkron' : score >= 35 ? 'sebagian' : 'perlu_penyesuaian';

  return {
    fileName,
    checkedAt: new Date().toISOString(),
    status,
    score,
    detectedSemester,
    detectedJpValues: jpMatches,
    totalDetectedJp,
    expectedWeeks,
    matchedOutcomes,
    matchedObjectives,
    bestAtp,
    kaldikConflicts,
    recommendations,
  };
}

export function buildSyncAppendixText(report: DriveSyncReport, objectives: LearningObjective[]): string {
  const tpById = new Map(objectives.map((t) => [t.id, t]));
  const lines: string[] = [
    `Status Sinkronisasi: ${report.status === 'sinkron' ? 'Sinkron Baik' : report.status === 'sebagian' ? 'Sebagian Sinkron' : 'Perlu Penyesuaian'} (${report.score}/100)`,
    `Semester Terdeteksi: ${report.detectedSemester} (Acuan Kaldik: ${report.expectedWeeks} minggu efektif)`,
  ];

  if (report.matchedObjectives.length > 0) {
    lines.push(
      `TP Terdeteksi (${report.matchedObjectives.length}): ${report.matchedObjectives
        .map((m) => `${m.objective.code} (${m.matchReason === 'kode' ? 'kode' : `${m.coveragePct}%`})`)
        .join(', ')}`
    );
  }

  if (report.bestAtp) {
    lines.push(
      `ATP Terkait: ${report.bestAtp.path.title} — ${report.bestAtp.matchedIds.length}/${report.bestAtp.totalInPath} TP tercakup (${
        report.bestAtp.isOrderConsistent ? 'urutan sesuai' : 'urutan perlu dicek'
      })`
    );
    if (report.bestAtp.missingIds.length > 0) {
      lines.push(
        `TP ATP Belum Tercantum: ${report.bestAtp.missingIds
          .map((id) => tpById.get(id)?.code ?? id)
          .join(', ')}`
      );
    }
  }

  if (report.kaldikConflicts.length > 0) {
    lines.push('Peringatan Kalender Pendidikan:');
    for (const c of report.kaldikConflicts.slice(0, 8)) {
      lines.push(`- ${c.dateIso}: ${c.eventTitle} (${c.severity === 'libur' ? 'Libur/Non-Efektif' : 'Ujian/Asesmen'})`);
    }
  }

  if (report.recommendations.length > 0) {
    lines.push('Rekomendasi Penyesuaian:');
    for (const r of report.recommendations) {
      lines.push(`- ${r}`);
    }
  }

  return lines.join('\n');
}
