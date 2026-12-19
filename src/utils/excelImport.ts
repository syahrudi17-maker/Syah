import * as XLSX from 'xlsx';
import type { SchoolClass, Student } from '../types/index.ts';

function safeExcelCell(value: string | number | undefined | null): string | number {
  if (typeof value === 'number') return value;
  const text = String(value ?? '');
  if (/^[=+\-@\t\r]/.test(text)) {
    return `'${text}`;
  }
  return text;
}

function normalizeHeader(raw: string): string {
  return raw
    .toLowerCase()
    .replace(/\(.*?\)/g, '')
    .replace(/[^a-z0-9]+/g, ' ')
    .trim();
}

function normalizeClassKey(name: string): string {
  return name.toLowerCase().replace(/[^a-z0-9]/g, '');
}

export function downloadStudentTemplateExcel(classes: SchoolClass[]): void {
  const wb = XLSX.utils.book_new();
  const sampleClass1 = classes[0]?.name || 'X-1';
  const sampleClass2 = classes[1]?.name || sampleClass1;

  const headers = [
    'NIS',
    'NISN',
    'Nama Lengkap',
    'Jenis Kelamin (L/P)',
    'Nama Kelas',
    'Email Siswa (Google)',
    'Status (aktif/mutasi/lulus)',
    'Catatan',
  ];

  const rows: Array<Array<string | number>> = [
    headers,
    ['261001', '0101234501', 'Contoh: Alya Putri Ramadhani', 'P', sampleClass1, 'alya.siswa@belajar.id', 'aktif', 'Hapus atau ganti baris contoh ini'],
    ['261002', '0101234502', 'Contoh: Bima Sakti Nugroho', 'L', sampleClass2, 'bima.siswa@belajar.id', 'aktif', ''],
  ];

  const ws = XLSX.utils.aoa_to_sheet(rows);
  ws['!cols'] = [
    { wch: 14 },
    { wch: 16 },
    { wch: 34 },
    { wch: 20 },
    { wch: 16 },
    { wch: 28 },
    { wch: 26 },
    { wch: 30 },
  ];
  XLSX.utils.book_append_sheet(wb, ws, 'Template_Siswa');

  const guideRows: Array<Array<string>> = [
    ['PETUNJUK PENGISIAN TEMPLATE DATA SISWA'],
    [''],
    ['Kolom', 'Keterangan'],
    ['NIS', 'Wajib diisi, unik per siswa (maks. 40 karakter). Contoh: 261001'],
    ['NISN', 'Opsional (maks. 40 karakter). Format teks agar angka nol di depan tidak hilang.'],
    ['Nama Lengkap', 'Wajib diisi (maks. 150 karakter).'],
    ['Jenis Kelamin (L/P)', 'Wajib diisi: L (Laki-laki) atau P (Perempuan).'],
    ['Nama Kelas', 'Wajib sesuai nama kelas yang terdaftar di Master Data (lihat daftar di bawah).'],
    ['Email Siswa (Google)', 'Opsional, dipakai untuk akses Portal Ujian Siswa (hanya email terpilih yang dapat mengerjakan ujian).'],
    ['Status', 'Opsional, default "aktif". Pilihan: aktif, mutasi, lulus.'],
    ['Catatan', 'Opsional (maks. 400 karakter).'],
    [''],
    ['DAFTAR KELAS YANG TERDAFTAR DI APLIKASI'],
    ['Nama Kelas', 'Tingkat', 'Fase'],
    ...(classes.length > 0
      ? classes.map((c) => [safeExcelCell(c.name) as string, safeExcelCell(c.gradeLevel) as string, safeExcelCell(c.phase) as string])
      : [['Belum ada kelas', 'Tambahkan kelas di Master Data → Kelas atau pilih fallback kelas saat impor', '-']]),
  ];
  const wsGuide = XLSX.utils.aoa_to_sheet(guideRows);
  wsGuide['!cols'] = [{ wch: 26 }, { wch: 70 }, { wch: 12 }];
  XLSX.utils.book_append_sheet(wb, wsGuide, 'Petunjuk_Daftar_Kelas');

  XLSX.writeFile(wb, 'template-impor-siswa-sim-pembelajaran.xlsx');
}

export interface ParsedStudentRow {
  rowNumber: number;
  nis: string;
  nisn: string;
  fullName: string;
  gender: 'L' | 'P';
  rawClassName: string;
  classId: string;
  classLabel: string;
  status: 'aktif' | 'mutasi' | 'lulus';
  email: string;
  notes: string;
  validation: 'valid' | 'duplicate' | 'error';
  message: string;
}

export async function parseStudentExcel(
  file: File,
  classes: SchoolClass[],
  existingStudents: Student[],
  fallbackClassId = ''
): Promise<ParsedStudentRow[]> {
  const buf = await file.arrayBuffer();
  const wb = XLSX.read(buf, { type: 'array' });
  const sheetName = wb.SheetNames[0];
  if (!sheetName) {
    throw new Error('Berkas Excel tidak memiliki lembar kerja (sheet).');
  }
  const sheet = wb.Sheets[sheetName];
  const rawObjects = XLSX.utils.sheet_to_json<Record<string, unknown>>(sheet, {
    defval: '',
    raw: false,
  });

  if (rawObjects.length === 0) {
    throw new Error('Berkas Excel kosong atau tidak memiliki baris data.');
  }

  const classByExact = new Map<string, SchoolClass>();
  for (const c of classes) {
    classByExact.set(normalizeClassKey(c.name), c);
  }
  const fallbackClass = classes.find((c) => c.id === fallbackClassId) ?? null;

  const existingNis = new Set(existingStudents.map((s) => s.nis.trim().toLowerCase()).filter(Boolean));
  const seenNis = new Set<string>();

  const findVal = (row: Record<string, unknown>, aliases: string[]): string => {
    const entries = Object.entries(row).map(([k, v]) => ({ nk: normalizeHeader(k), v }));
    for (const a of aliases) {
      const exact = entries.find((e) => e.nk === a);
      if (exact) return String(exact.v ?? '').trim();
    }
    for (const a of aliases) {
      const prefix = entries.find((e) => e.nk.startsWith(`${a} `));
      if (prefix) return String(prefix.v ?? '').trim();
    }
    return '';
  };

  return rawObjects
    .map((raw, idx): ParsedStudentRow | null => {
      const nis = findVal(raw, ['nis']);
      const nisn = findVal(raw, ['nisn']);
      const fullName = findVal(raw, ['nama lengkap', 'nama siswa', 'full name', 'nama']);
      const rawGender = findVal(raw, ['jenis kelamin', 'jk', 'l p', 'gender']).toUpperCase();
      const rawClassName = findVal(raw, ['nama kelas', 'kelas', 'rombel', 'class']);
      const email = findVal(raw, ['email siswa', 'email', 'surel']).toLowerCase();
      const rawStatus = findVal(raw, ['status']).toLowerCase();
      const notes = findVal(raw, ['catatan', 'keterangan', 'notes']);

      // Skip completely blank trailing rows
      if (!nis && !fullName && !rawClassName && !nisn) {
        return null;
      }

      const errors: string[] = [];

      if (!nis) errors.push('NIS wajib diisi');
      if (!fullName) errors.push('Nama lengkap wajib diisi');

      let gender: 'L' | 'P' = 'L';
      if (rawGender === 'L' || rawGender.startsWith('LAKI') || rawGender === 'M') {
        gender = 'L';
      } else if (rawGender === 'P' || rawGender.startsWith('PEREMPUAN') || rawGender === 'F') {
        gender = 'P';
      } else {
        errors.push(`Jenis kelamin tidak valid (${rawGender || 'kosong'}, gunakan L/P)`);
      }

      let matchedClass: SchoolClass | null = rawClassName ? (classByExact.get(normalizeClassKey(rawClassName)) ?? null) : null;
      if (!matchedClass && fallbackClass) {
        matchedClass = fallbackClass;
      }
      if (!matchedClass) {
        errors.push(
          rawClassName
            ? `Kelas "${rawClassName}" belum terdaftar`
            : 'Nama kelas wajib diisi atau pilih kelas default'
        );
      }

      let status: 'aktif' | 'mutasi' | 'lulus' = 'aktif';
      if (!rawStatus || rawStatus === 'aktif' || rawStatus === 'active') status = 'aktif';
      else if (rawStatus === 'mutasi' || rawStatus === 'pindah') status = 'mutasi';
      else if (rawStatus === 'lulus') status = 'lulus';
      else errors.push(`Status "${rawStatus}" tidak dikenal`);

      const nisKey = nis.toLowerCase();
      let validation: 'valid' | 'duplicate' | 'error' = 'valid';
      let message = 'Siap diimpor';

      if (errors.length > 0) {
        validation = 'error';
        message = errors.join('; ');
      } else if (existingNis.has(nisKey)) {
        validation = 'duplicate';
        message = 'NIS sudah terdaftar (dilewati)';
      } else if (seenNis.has(nisKey)) {
        validation = 'duplicate';
        message = 'NIS duplikat di file Excel (dilewati)';
      } else {
        seenNis.add(nisKey);
      }

      return {
        rowNumber: idx + 2,
        nis: nis.slice(0, 40),
        nisn: nisn.slice(0, 40),
        fullName: fullName.slice(0, 150),
        gender,
        rawClassName,
        classId: matchedClass?.id ?? '',
        classLabel: matchedClass?.name ?? rawClassName,
        status,
        email: email.slice(0, 200),
        notes: notes.slice(0, 400),
        validation,
        message,
      };
    })
    .filter((item): item is ParsedStudentRow => item !== null);
}

export function downloadScoreTemplateExcel(
  instrumentTitle: string,
  className: string,
  maxScore: number,
  students: Student[],
  existingScores: Map<string, { score: string; feedback: string }>
): void {
  const wb = XLSX.utils.book_new();
  const rows: Array<Array<string | number>> = [
    ['NIS', 'Nama Siswa', `Nilai (0-${maxScore})`, 'Umpan Balik'],
    ...students.map((st) => {
      const ex = existingScores.get(st.id);
      return [
        safeExcelCell(st.nis),
        safeExcelCell(st.fullName),
        ex?.score ? Number(ex.score) : '',
        safeExcelCell(ex?.feedback ?? ''),
      ];
    }),
  ];
  const ws = XLSX.utils.aoa_to_sheet(rows);
  ws['!cols'] = [{ wch: 14 }, { wch: 34 }, { wch: 18 }, { wch: 36 }];
  XLSX.utils.book_append_sheet(wb, ws, 'Input_Nilai');
  const slug = `${instrumentTitle}-${className}`.toLowerCase().replace(/[^a-z0-9]+/g, '-').slice(0, 50);
  XLSX.writeFile(wb, `template-nilai-${slug}.xlsx`);
}

export async function parseScoreExcel(
  file: File,
  students: Student[],
  maxScore: number
): Promise<{
  updates: Record<string, { score: string; feedback: string }>;
  matchedCount: number;
  unmatchedNis: string[];
}> {
  const buf = await file.arrayBuffer();
  const wb = XLSX.read(buf, { type: 'array' });
  const sheetName = wb.SheetNames[0];
  if (!sheetName) {
    throw new Error('Berkas Excel tidak memiliki sheet.');
  }
  const rows = XLSX.utils.sheet_to_json<Record<string, unknown>>(wb.Sheets[sheetName], {
    defval: '',
    raw: false,
  });

  const byNis = new Map<string, Student>();
  for (const s of students) {
    byNis.set(s.nis.trim().toLowerCase(), s);
  }

  const findVal = (row: Record<string, unknown>, aliases: string[]): string => {
    const entries = Object.entries(row).map(([k, v]) => ({ nk: normalizeHeader(k), v }));
    for (const a of aliases) {
      const exact = entries.find((e) => e.nk === a);
      if (exact) return String(exact.v ?? '').trim();
    }
    for (const a of aliases) {
      const prefix = entries.find((e) => e.nk.startsWith(`${a} `));
      if (prefix) return String(prefix.v ?? '').trim();
    }
    return '';
  };

  const updates: Record<string, { score: string; feedback: string }> = {};
  const unmatchedNis: string[] = [];
  let matchedCount = 0;

  for (const row of rows) {
    const nis = findVal(row, ['nis']);
    const rawScore = findVal(row, ['nilai', 'skor', 'score']).replace(',', '.');
    const feedback = findVal(row, ['umpan balik', 'catatan', 'feedback', 'keterangan']);
    if (!nis && !rawScore) continue;
    const student = byNis.get(nis.toLowerCase());
    if (!student) {
      if (nis) unmatchedNis.push(nis);
      continue;
    }
    if (rawScore !== '') {
      const num = Number(rawScore);
      if (Number.isFinite(num)) {
        const clamped = Math.min(Math.max(num, 0), maxScore);
        updates[student.id] = { score: String(clamped), feedback };
        matchedCount += 1;
      }
    }
  }

  return { updates, matchedCount, unmatchedNis };
}
