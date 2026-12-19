import type {
  CategoryChoicePayload,
  ComplexChoicePayload,
  ExamPaperItem,
  MatchingPayload,
  MultipleChoicePayload,
  QuestionGradeDetail,
  QuestionItem,
  QuestionOption,
  QuestionPayload,
  QuestionType,
  ShortAnswerPayload,
} from '../types/index.ts';

export const QUESTION_TYPE_LABELS: Record<QuestionType, string> = {
  pilihan_ganda: 'Pilihan Ganda',
  pilihan_ganda_kompleks: 'Pilihan Ganda Kompleks',
  isian_singkat: 'Isian Singkat',
  pilihan_kategori: 'Pilihan Kategori',
  menjodohkan: 'Menjodohkan',
};

export const QUESTION_TYPE_SHORT: Record<QuestionType, string> = {
  pilihan_ganda: 'PG',
  pilihan_ganda_kompleks: 'PGK',
  isian_singkat: 'ISIAN',
  pilihan_kategori: 'KATEGORI',
  menjodohkan: 'JODOH',
};

export const QUESTION_TYPES: QuestionType[] = [
  'pilihan_ganda',
  'pilihan_ganda_kompleks',
  'isian_singkat',
  'pilihan_kategori',
  'menjodohkan',
];

export function createDefaultPayload(type: QuestionType): QuestionPayload {
  switch (type) {
    case 'pilihan_ganda':
      return {
        options: [
          { key: 'A', text: '' },
          { key: 'B', text: '' },
          { key: 'C', text: '' },
          { key: 'D', text: '' },
        ],
        correctKey: 'A',
      };
    case 'pilihan_ganda_kompleks':
      return {
        options: [
          { key: 'A', text: '' },
          { key: 'B', text: '' },
          { key: 'C', text: '' },
          { key: 'D', text: '' },
        ],
        correctKeys: ['A'],
      };
    case 'isian_singkat':
      return {
        acceptedAnswers: [''],
        caseSensitive: false,
      };
    case 'pilihan_kategori':
      return {
        categories: ['Benar', 'Salah'],
        statements: [
          { id: 'st1', text: '', correctCategory: 'Benar' },
          { id: 'st2', text: '', correctCategory: 'Salah' },
        ],
      };
    case 'menjodohkan':
      return {
        pairs: [
          { id: 'p1', premise: '', response: '' },
          { id: 'p2', premise: '', response: '' },
        ],
      };
  }
}

export function parseQuestionPayload(type: QuestionType, json: string): QuestionPayload {
  try {
    const parsed = JSON.parse(json) as QuestionPayload;
    if (parsed && typeof parsed === 'object') return parsed;
  } catch {
    // fallback below
  }
  return createDefaultPayload(type);
}

/**
 * Strips ALL answer keys before writing to /exam_sessions/{examId}/paper/{itemId}
 * so students can never inspect correct answers from the browser.
 */
export function buildPublicPayloadJson(type: QuestionType, payloadJson: string): string {
  const payload = parseQuestionPayload(type, payloadJson);
  switch (type) {
    case 'pilihan_ganda': {
      const p = payload as MultipleChoicePayload;
      return JSON.stringify({ options: p.options ?? [] });
    }
    case 'pilihan_ganda_kompleks': {
      const p = payload as ComplexChoicePayload;
      return JSON.stringify({ options: p.options ?? [] });
    }
    case 'isian_singkat': {
      return JSON.stringify({ placeholder: 'Ketik jawaban singkat (mendukung kode LaTeX)' });
    }
    case 'pilihan_kategori': {
      const p = payload as CategoryChoicePayload;
      return JSON.stringify({
        categories: p.categories ?? ['Benar', 'Salah'],
        statements: (p.statements ?? []).map((s) => ({ id: s.id, text: s.text })),
      });
    }
    case 'menjodohkan': {
      const p = payload as MatchingPayload;
      const pairs = p.pairs ?? [];
      const premises = pairs.map((x) => ({ id: x.id, premise: x.premise }));
      const rawResponses = pairs.map((x) => x.response);
      // Deterministically shuffle responses so position doesn't leak the answer
      const shuffled = [...rawResponses].sort((a, b) => a.localeCompare(b, 'id'));
      return JSON.stringify({
        premises,
        responses: shuffled,
      });
    }
  }
}

function normalizeAnswerText(value: string, caseSensitive = false): string {
  const collapsed = value.trim().replace(/\s+/g, ' ').replace(/^\$+|\$+$/g, '').trim();
  return caseSensitive ? collapsed : collapsed.toLowerCase();
}

export function gradeQuestionAttempt(
  question: QuestionItem,
  rawAnswer: unknown
): QuestionGradeDetail {
  const maxPoints = Number(question.points || 0);
  const payload = parseQuestionPayload(question.type, question.payloadJson);

  switch (question.type) {
    case 'pilihan_ganda': {
      const p = payload as MultipleChoicePayload;
      const selected = typeof rawAnswer === 'string' ? rawAnswer.trim().toUpperCase() : '';
      const correct = (p.correctKey || '').trim().toUpperCase();
      const ok = selected !== '' && selected === correct;
      return {
        questionId: question.id,
        earned: ok ? maxPoints : 0,
        maxPoints,
        isCorrect: ok,
        correctSummary: `Kunci: ${correct}`,
      };
    }
    case 'pilihan_ganda_kompleks': {
      const p = payload as ComplexChoicePayload;
      const selected = Array.isArray(rawAnswer)
        ? Array.from(new Set(rawAnswer.map((v) => String(v).trim().toUpperCase()).filter(Boolean)))
        : [];
      const expected = Array.from(
        new Set((p.correctKeys ?? []).map((v) => v.trim().toUpperCase()).filter(Boolean))
      );
      if (expected.length === 0) {
        return { questionId: question.id, earned: 0, maxPoints, isCorrect: false, correctSummary: 'Kunci kosong' };
      }
      const correctHits = selected.filter((k) => expected.includes(k)).length;
      const wrongHits = selected.filter((k) => !expected.includes(k)).length;
      const exact = correctHits === expected.length && wrongHits === 0;
      const partialRatio = Math.max(0, (correctHits - wrongHits * 0.5) / expected.length);
      const earned = exact ? maxPoints : Math.round(maxPoints * partialRatio * 100) / 100;
      return {
        questionId: question.id,
        earned,
        maxPoints,
        isCorrect: exact,
        correctSummary: `Kunci: ${expected.join(', ')}`,
      };
    }
    case 'isian_singkat': {
      const p = payload as ShortAnswerPayload;
      const given = typeof rawAnswer === 'string' ? normalizeAnswerText(rawAnswer, p.caseSensitive) : '';
      const accepted = (p.acceptedAnswers ?? []).map((a) => normalizeAnswerText(a, p.caseSensitive)).filter(Boolean);
      const ok = given !== '' && accepted.includes(given);
      return {
        questionId: question.id,
        earned: ok ? maxPoints : 0,
        maxPoints,
        isCorrect: ok,
        correctSummary: `Kunci: ${(p.acceptedAnswers ?? []).join(' / ')}`,
      };
    }
    case 'pilihan_kategori': {
      const p = payload as CategoryChoicePayload;
      const statements = p.statements ?? [];
      const givenMap =
        rawAnswer && typeof rawAnswer === 'object' && !Array.isArray(rawAnswer)
          ? (rawAnswer as Record<string, string>)
          : {};
      if (statements.length === 0) {
        return { questionId: question.id, earned: 0, maxPoints, isCorrect: false };
      }
      let correctCount = 0;
      for (const s of statements) {
        const picked = (givenMap[s.id] ?? '').trim().toLowerCase();
        if (picked && picked === s.correctCategory.trim().toLowerCase()) {
          correctCount += 1;
        }
      }
      const exact = correctCount === statements.length;
      const earned = Math.round((maxPoints * correctCount) / statements.length * 100) / 100;
      return {
        questionId: question.id,
        earned,
        maxPoints,
        isCorrect: exact,
        correctSummary: `${correctCount}/${statements.length} pernyataan benar`,
      };
    }
    case 'menjodohkan': {
      const p = payload as MatchingPayload;
      const pairs = p.pairs ?? [];
      const givenMap =
        rawAnswer && typeof rawAnswer === 'object' && !Array.isArray(rawAnswer)
          ? (rawAnswer as Record<string, string>)
          : {};
      if (pairs.length === 0) {
        return { questionId: question.id, earned: 0, maxPoints, isCorrect: false };
      }
      let correctCount = 0;
      for (const pair of pairs) {
        const picked = (givenMap[pair.id] ?? '').trim().toLowerCase();
        if (picked && picked === pair.response.trim().toLowerCase()) {
          correctCount += 1;
        }
      }
      const exact = correctCount === pairs.length;
      const earned = Math.round((maxPoints * correctCount) / pairs.length * 100) / 100;
      return {
        questionId: question.id,
        earned,
        maxPoints,
        isCorrect: exact,
        correctSummary: `${correctCount}/${pairs.length} pasangan benar`,
      };
    }
  }
}

export function gradeExamSubmission(
  paperItems: ExamPaperItem[],
  questionMap: Map<string, QuestionItem>,
  answersJson: string
): { score: number; maxScore: number; breakdown: QuestionGradeDetail[] } {
  let parsedAnswers: Record<string, unknown> = {};
  try {
    const obj = JSON.parse(answersJson);
    if (obj && typeof obj === 'object' && !Array.isArray(obj)) {
      parsedAnswers = obj as Record<string, unknown>;
    }
  } catch {
    parsedAnswers = {};
  }

  let totalEarned = 0;
  let totalMax = 0;
  const breakdown: QuestionGradeDetail[] = [];

  for (const item of paperItems) {
    const sourceQ = item.sourceQuestionId ? questionMap.get(item.sourceQuestionId) : undefined;
    totalMax += Number(item.points || 0);
    if (!sourceQ) {
      breakdown.push({
        questionId: item.id,
        earned: 0,
        maxPoints: Number(item.points || 0),
        isCorrect: false,
        correctSummary: 'Soal sumber tidak ditemukan di Bank Soal',
      });
      continue;
    }
    const detail = gradeQuestionAttempt(
      { ...sourceQ, id: item.id, points: item.points },
      parsedAnswers[item.id]
    );
    totalEarned += detail.earned;
    breakdown.push(detail);
  }

  const normalized =
    totalMax > 0 ? Math.round((totalEarned / totalMax) * 1000) / 10 : 0;

  return {
    score: normalized,
    maxScore: 100,
    breakdown,
  };
}

/* ============================================================================
 * Template & Parser Impor Soal dari Teks (Mendukung Penuh Kode LaTeX)
 * ============================================================================ */

export const QUESTION_TEXT_IMPORT_TEMPLATE = `# TEMPLATE IMPOR SOAL SIM-PEMBELAJARAN (5 JENIS + DUKUNGAN LATEX)
# Pisahkan setiap soal dengan baris "---"
# Gunakan $...$ untuk rumus inline dan $$...$$ untuk rumus blok.
# Jenis valid: PG | PGK | ISIAN | KATEGORI | JODOH

JENIS: PG
TOPIK: Limit Fungsi
KESULITAN: sedang
POIN: 20
SOAL: Nilai dari $\\lim_{x \\to 0} \\frac{\\sin 3x}{x}$ adalah ...
A. $0$
B. $1$
C. $3$
D. $\\frac{1}{3}$
E. $\\infty$
KUNCI: C
PEMBAHASAN: Gunakan sifat limit trigonometri $\\lim_{x \\to 0} \\frac{\\sin ax}{bx} = \\frac{a}{b}$, sehingga hasilnya $3$.

---

JENIS: PGK
TOPIK: Turunan Fungsi
KESULITAN: sedang
POIN: 25
SOAL: Diberikan fungsi $f(x) = x^3 - 3x^2 + 4$. Pernyataan berikut yang BENAR adalah ... (pilih lebih dari satu)
A. $f'(x) = 3x^2 - 6x$
B. Titik stasioner terjadi di $x = 0$ dan $x = 2$
C. Nilai $f(1) = 5$
D. Fungsi selalu naik pada seluruh bilangan real
KUNCI: A, B
PEMBAHASAN: Turunan pertama $f'(x) = 3x(x-2)$, sehingga stasioner di $x=0$ dan $x=2$.

---

JENIS: ISIAN
TOPIK: Integral Tentu
KESULITAN: mudah
POIN: 15
SOAL: Hitunglah nilai integral berikut:
$$\\int_{0}^{2} 3x^2 \\, dx$$
KUNCI: 8 | delapan
PEMBAHASAN: $\\left[x^3\\right]_0^2 = 2^3 - 0^3 = 8$.

---

JENIS: KATEGORI
TOPIK: Identitas Trigonometri
KESULITAN: sedang
POIN: 20
SOAL: Tentukan kebenaran setiap pernyataan identitas trigonometri berikut untuk sudut lancip $\\theta$:
KATEGORI: Benar | Salah
P1: $\\sin^2\\theta + \\cos^2\\theta = 1$ => Benar
P2: $\\tan\\theta = \\frac{\\cos\\theta}{\\sin\\theta}$ => Salah
P3: $1 + \\tan^2\\theta = \\sec^2\\theta$ => Benar
PEMBAHASAN: Identitas Pythagoras utama adalah $\\sin^2\\theta + \\cos^2\\theta = 1$ dan $1 + \\tan^2\\theta = \\sec^2\\theta$.

---

JENIS: JODOH
TOPIK: Rumus Turunan
KESULITAN: mudah
POIN: 20
SOAL: Jodohkan fungsi di kolom kiri dengan turunan pertamanya di kolom kanan:
J1: $f(x) = \\sin x$ => $f'(x) = \\cos x$
J2: $f(x) = \\cos x$ => $f'(x) = -\\sin x$
J3: $f(x) = e^{2x}$ => $f'(x) = 2e^{2x}$
PEMBAHASAN: Gunakan aturan turunan dasar trigonometri dan eksponensial.
`;

export function downloadQuestionTemplateTxt(): void {
  const blob = new Blob([QUESTION_TEXT_IMPORT_TEMPLATE], { type: 'text/plain;charset=utf-8' });
  const url = URL.createObjectURL(blob);
  const a = document.createElement('a');
  a.href = url;
  a.download = 'template-impor-soal-latex.txt';
  document.body.appendChild(a);
  a.click();
  document.body.removeChild(a);
  URL.revokeObjectURL(url);
}

export interface ParsedQuestionDraft {
  index: number;
  type: QuestionType;
  topic: string;
  difficulty: 'mudah' | 'sedang' | 'sulit';
  points: number;
  stem: string;
  explanation: string;
  payloadJson: string;
  status: 'valid' | 'error';
  message: string;
}

function mapTypeAlias(raw: string): QuestionType | null {
  const norm = raw.trim().toLowerCase().replace(/[^a-z0-9]+/g, '_');
  if (['pg', 'pilihan_ganda', 'mcq', 'single'].includes(norm)) return 'pilihan_ganda';
  if (['pgk', 'pilihan_ganda_kompleks', 'kompleks', 'multi', 'multiple'].includes(norm)) return 'pilihan_ganda_kompleks';
  if (['isian', 'isian_singkat', 'short', 'short_answer', 'uraian_singkat'].includes(norm)) return 'isian_singkat';
  if (['kategori', 'pilihan_kategori', 'bs', 'benar_salah', 'category', 'matriks'].includes(norm)) return 'pilihan_kategori';
  if (['jodoh', 'menjodohkan', 'matching', 'pasangan'].includes(norm)) return 'menjodohkan';
  return null;
}

function mapDifficulty(raw: string): 'mudah' | 'sedang' | 'sulit' {
  const norm = raw.trim().toLowerCase();
  if (norm.startsWith('mud') || norm === 'easy' || norm === 'l1') return 'mudah';
  if (norm.startsWith('sul') || norm === 'hard' || norm === 'hots' || norm === 'l3') return 'sulit';
  return 'sedang';
}

export function parseQuestionsFromText(rawText: string): ParsedQuestionDraft[] {
  const cleanedLines = rawText
    .replace(/\r\n/g, '\n')
    .split('\n')
    .filter((line) => !line.trim().startsWith('#'));

  const blocks = cleanedLines
    .join('\n')
    .split(/\n\s*---+\s*\n/g)
    .map((b) => b.trim())
    .filter(Boolean);

  return blocks.map((block, idx): ParsedQuestionDraft => {
    const lines = block.split('\n');
    let rawType = '';
    let topic = '';
    let rawDifficulty = 'sedang';
    let points = 10;
    let explanation = '';
    let rawKey = '';
    let categories: string[] = ['Benar', 'Salah'];

    const stemLines: string[] = [];
    const options: QuestionOption[] = [];
    const statements: Array<{ id: string; text: string; correctCategory: string }> = [];
    const pairs: Array<{ id: string; premise: string; response: string }> = [];

    let section: 'none' | 'stem' | 'explanation' = 'none';

    for (const line of lines) {
      const trimmed = line.trim();
      const upperMatch = trimmed.match(/^([A-Z_]+)\s*:\s*(.*)$/);

      if (upperMatch) {
        const key = upperMatch[1];
        const val = upperMatch[2].trim();
        if (key === 'JENIS' || key === 'TIPE' || key === 'TYPE') {
          rawType = val;
          section = 'none';
          continue;
        }
        if (key === 'TOPIK' || key === 'MATERI') {
          topic = val;
          section = 'none';
          continue;
        }
        if (key === 'KESULITAN' || key === 'LEVEL') {
          rawDifficulty = val;
          section = 'none';
          continue;
        }
        if (key === 'POIN' || key === 'BOBOT' || key === 'SKOR') {
          const n = Number(val.replace(',', '.'));
          if (Number.isFinite(n) && n >= 0) points = n;
          section = 'none';
          continue;
        }
        if (key === 'SOAL' || key === 'PERTANYAAN') {
          if (val) stemLines.push(val);
          section = 'stem';
          continue;
        }
        if (key === 'KUNCI' || key === 'JAWABAN') {
          rawKey = val;
          section = 'none';
          continue;
        }
        if (key === 'PEMBAHASAN' || key === 'PENJELASAN') {
          explanation = val;
          section = 'explanation';
          continue;
        }
        if (key === 'KATEGORI') {
          const cats = val.split('|').map((c) => c.trim()).filter(Boolean);
          if (cats.length >= 2) categories = cats;
          section = 'none';
          continue;
        }
        if (/^P\d+$/.test(key)) {
          const parts = val.split('=>');
          statements.push({
            id: `st_${statements.length + 1}`,
            text: (parts[0] ?? '').trim(),
            correctCategory: (parts[1] ?? categories[0]).trim(),
          });
          section = 'none';
          continue;
        }
        if (/^J\d+$/.test(key)) {
          const parts = val.split('=>');
          pairs.push({
            id: `p_${pairs.length + 1}`,
            premise: (parts[0] ?? '').trim(),
            response: (parts[1] ?? '').trim(),
          });
          section = 'none';
          continue;
        }
      }

      const optMatch = trimmed.match(/^([A-E])[\.\)]\s+(.+)$/);
      if (optMatch) {
        options.push({ key: optMatch[1], text: optMatch[2].trim() });
        section = 'none';
        continue;
      }

      if (section === 'stem') {
        stemLines.push(line);
      } else if (section === 'explanation') {
        explanation = explanation ? `${explanation}\n${line}` : line;
      }
    }

    const type = mapTypeAlias(rawType) ?? (pairs.length > 0 ? 'menjodohkan' : statements.length > 0 ? 'pilihan_kategori' : options.length > 0 ? 'pilihan_ganda' : 'isian_singkat');
    const stem = stemLines.join('\n').trim();
    const errors: string[] = [];

    if (!stem) errors.push('Teks soal kosong');

    let payload: QuestionPayload;
    if (type === 'pilihan_ganda') {
      const correctKey = rawKey.trim().toUpperCase().replace(/[^A-E]/g, '').slice(0, 1);
      if (options.length < 2) errors.push('Minimal 2 opsi jawaban (A, B, ...)');
      if (!correctKey || !options.some((o) => o.key === correctKey)) {
        errors.push(`Kunci "${rawKey || '-'}" tidak cocok dengan opsi`);
      }
      payload = { options, correctKey: correctKey || options[0]?.key || 'A' };
    } else if (type === 'pilihan_ganda_kompleks') {
      const correctKeys = Array.from(
        new Set(
          rawKey
            .toUpperCase()
            .split(/[,;\s|]+/)
            .map((x) => x.replace(/[^A-E]/g, ''))
            .filter(Boolean)
        )
      );
      if (options.length < 2) errors.push('Minimal 2 opsi jawaban');
      if (correctKeys.length === 0) errors.push('Minimal 1 kunci jawaban (mis. KUNCI: A, B)');
      payload = { options, correctKeys };
    } else if (type === 'isian_singkat') {
      const acceptedAnswers = rawKey
        .split('|')
        .map((a) => a.trim())
        .filter(Boolean);
      if (acceptedAnswers.length === 0) errors.push('Kunci isian singkat wajib diisi');
      payload = { acceptedAnswers, caseSensitive: false };
    } else if (type === 'pilihan_kategori') {
      if (statements.length === 0) errors.push('Minimal 1 pernyataan (format P1: teks => Benar)');
      for (const s of statements) {
        if (!s.text) errors.push('Ada teks pernyataan kategori yang kosong');
      }
      payload = { categories, statements };
    } else {
      if (pairs.length < 2) errors.push('Minimal 2 pasangan (format J1: kiri => kanan)');
      for (const p of pairs) {
        if (!p.premise || !p.response) errors.push('Pasangan menjodohkan tidak lengkap');
      }
      payload = { pairs };
    }

    return {
      index: idx + 1,
      type,
      topic: topic.slice(0, 150),
      difficulty: mapDifficulty(rawDifficulty),
      points: points > 0 ? points : 10,
      stem: stem.slice(0, 4000),
      explanation: explanation.trim().slice(0, 2000),
      payloadJson: JSON.stringify(payload).slice(0, 8000),
      status: errors.length > 0 ? 'error' : 'valid',
      message: errors.length > 0 ? errors.join('; ') : 'Siap diimpor',
    };
  });
}
