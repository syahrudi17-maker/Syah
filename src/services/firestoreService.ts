import {
  addDoc,
  collection,
  deleteDoc,
  doc,
  getDoc,
  getDocs,
  limit,
  query,
  serverTimestamp,
  setDoc,
  updateDoc,
  where,
  writeBatch,
  type QueryConstraint,
} from 'firebase/firestore';
import { auth, db, handleFirestoreError, OperationType } from '../lib/firebase.ts';
import type {
  ActivityLog,
  ExamAttempt,
  ExamPaperItem,
  ExamParticipant,
  ExamSession,
  QuestionItem,
  QuestionType,
} from '../types/index.ts';
import { buildPublicPayloadJson } from '../utils/questionTextImport.ts';

function stripUndefined<T extends Record<string, unknown>>(obj: T): Record<string, unknown> {
  const cleaned: Record<string, unknown> = {};
  Object.entries(obj).forEach(([k, v]) => {
    if (v !== undefined) {
      cleaned[k] = v;
    }
  });
  return cleaned;
}

export function requireUid(): string {
  const uid = auth.currentUser?.uid;
  if (!uid) {
    throw new Error('Sesi autentikasi tidak aktif. Silakan masuk terlebih dahulu.');
  }
  return uid;
}

export async function logActivity(module: string, action: string, detail: string): Promise<void> {
  const user = auth.currentUser;
  if (!user) return;
  try {
    await addDoc(collection(db, 'activity_logs'), {
      ownerId: user.uid,
      actorEmail: user.email || 'pengguna',
      module: module.slice(0, 80),
      action: action.slice(0, 120),
      detail: detail.slice(0, 600),
      createdAt: serverTimestamp(),
    });
  } catch (error) {
    console.warn('Gagal mencatat audit log:', error);
  }
}

export async function listDocs<T extends { id: string }>(
  collectionName: string,
  extraConstraints: QueryConstraint[] = [],
  maxItems = 250
): Promise<T[]> {
  const uid = requireUid();
  try {
    const q = query(
      collection(db, collectionName),
      where('ownerId', '==', uid),
      limit(maxItems),
      ...extraConstraints
    );
    const snap = await getDocs(q);
    return snap.docs.map((d) => ({ id: d.id, ...(d.data() as Record<string, unknown>) }) as T);
  } catch (error) {
    handleFirestoreError(error, OperationType.LIST, collectionName);
  }
}

export async function getDocById<T extends { id: string }>(
  collectionName: string,
  id: string
): Promise<T | null> {
  try {
    const snap = await getDoc(doc(db, collectionName, id));
    if (!snap.exists()) return null;
    return { id: snap.id, ...(snap.data() as Record<string, unknown>) } as T;
  } catch (error) {
    handleFirestoreError(error, OperationType.GET, `${collectionName}/${id}`);
  }
}

const LEARNING_PLAN_STRING_LIMITS: Record<string, number> = {
  title: 220,
  schoolName: 200,
  teacherName: 150,
  academicYearId: 128,
  subjectId: 128,
  classId: 128,
  phase: 20,
  timeAllocation: 80,
  cpId: 128,
  atpId: 128,
  studentCharacteristics: 6000,
  materialSummary: 10000,
  initialCompetency: 6000,
  learningNeeds: 6000,
  pedagogicalPractice: 6000,
  learningEnvironment: 4000,
  digitalTechnology: 4000,
  learningPartnership: 4000,
  expUnderstand: 6000,
  expApply: 6000,
  expReflect: 6000,
  activityOpening: 6000,
  activityCore: 20000,
  activityClosing: 5000,
  assessmentDiagnostic: 4000,
  assessmentFormative: 4000,
  assessmentSummative: 4000,
  references: 4000,
  teacherReflection: 4000,
  studentReflection: 4000,
  enrichment: 4000,
  remedial: 4000,
};

const LEARNING_PLAN_LIST_KEYS = new Set(['objectiveIds', 'mediaIds', 'assessmentIds']);

function sanitizeLearningPlanPayload(raw: Record<string, unknown>, isCreate: boolean): Record<string, unknown> {
  const out: Record<string, unknown> = {};
  for (const [k, v] of Object.entries(raw)) {
    if (v === undefined || v === null) continue;
    if (k in LEARNING_PLAN_STRING_LIMITS) {
      out[k] = String(v).slice(0, LEARNING_PLAN_STRING_LIMITS[k]);
    } else if (LEARNING_PLAN_LIST_KEYS.has(k)) {
      if (Array.isArray(v)) {
        out[k] = v.filter((x) => typeof x === 'string' && x.length > 0).slice(0, 80);
      }
    } else if (k === 'semester') {
      out[k] = v === 'Genap' ? 'Genap' : 'Ganjil';
    } else if (k === 'status') {
      out[k] = v === 'final' || v === 'arsip' ? v : 'draft';
    } else if (k === 'revisionNumber') {
      const n = Number(v);
      out[k] = Number.isFinite(n) && n >= 0 ? Math.round(n) : 1;
    }
  }
  if (isCreate) {
    if (!out.title) out.title = 'Rencana Pembelajaran Mendalam';
    if (typeof out.subjectId !== 'string') out.subjectId = '';
    if (typeof out.classId !== 'string') out.classId = '';
    if (!out.phase) out.phase = 'E';
    if (!out.semester) out.semester = 'Ganjil';
    if (!out.status) out.status = 'draft';
  }
  return out;
}

const LEARNING_PLAN_REQUIRED_KEYS = [
  'ownerId',
  'title',
  'subjectId',
  'classId',
  'phase',
  'semester',
  'status',
  'createdAt',
  'updatedAt',
];

function summarizePayloadShape(payload: Record<string, unknown>, requiredKeys?: string[]): Record<string, unknown> {
  const shape: Record<string, string | number> = {};
  for (const [k, v] of Object.entries(payload)) {
    if (typeof v === 'string') shape[k] = `string(${v.length})`;
    else if (Array.isArray(v)) shape[k] = `array(${v.length})`;
    else if (typeof v === 'number') shape[k] = `number(${Number.isFinite(v) ? 'finite' : 'non-finite'})`;
    else if (typeof v === 'boolean') shape[k] = 'boolean';
    else if (v === null) shape[k] = 'null';
    else shape[k] = typeof v;
  }
  const missingRequired = requiredKeys ? requiredKeys.filter((k) => !(k in payload)) : [];
  return { keysCount: Object.keys(payload).length, missingRequired, shape };
}

export async function createDocRecord(
  collectionName: string,
  data: Record<string, unknown>,
  audit?: { module: string; action: string; detail: string }
): Promise<string> {
  const uid = requireUid();
  const normalized =
    collectionName === 'learning_plans' ? sanitizeLearningPlanPayload(data, true) : data;
  const payload = stripUndefined({
    ...normalized,
    ownerId: uid,
    createdAt: serverTimestamp(),
    updatedAt: serverTimestamp(),
  });
  try {
    const ref = await addDoc(collection(db, collectionName), payload);
    if (audit) {
      void logActivity(audit.module, audit.action, audit.detail);
    }
    return ref.id;
  } catch (error) {
    const errCode =
      typeof error === 'object' && error !== null && 'code' in error
        ? String((error as { code: unknown }).code)
        : '';
    if (errCode === 'permission-denied' && auth.currentUser) {
      try {
        await auth.currentUser.getIdToken(true);
        const retryRef = await addDoc(collection(db, collectionName), payload);
        if (audit) {
          void logActivity(audit.module, audit.action, audit.detail);
        }
        return retryRef.id;
      } catch (retryError) {
        if (collectionName === 'learning_plans') {
          let emailVerifiedClaim: unknown = undefined;
          try {
            const tokenRes = await auth.currentUser.getIdTokenResult();
            emailVerifiedClaim = tokenRes.claims?.email_verified;
          } catch {
            // ignore token diagnostic error
          }
          console.error('learning_plans create diagnostic (non-PII):', {
            emailVerifiedClaim,
            ...summarizePayloadShape(payload, LEARNING_PLAN_REQUIRED_KEYS),
          });
        }
        handleFirestoreError(retryError, OperationType.CREATE, collectionName);
      }
    }
    if (collectionName === 'learning_plans') {
      console.error('learning_plans create diagnostic (non-PII):', summarizePayloadShape(payload, LEARNING_PLAN_REQUIRED_KEYS));
    }
    handleFirestoreError(error, OperationType.CREATE, collectionName);
  }
}

export async function batchCreateLearningPlans(
  records: Array<Record<string, unknown>>
): Promise<number> {
  const uid = requireUid();
  if (records.length === 0) return 0;

  const commitChunks = async () => {
    const CHUNK = 200;
    let written = 0;
    for (let i = 0; i < records.length; i += CHUNK) {
      const slice = records.slice(i, i + CHUNK);
      const batch = writeBatch(db);
      for (const r of slice) {
        const ref = doc(collection(db, 'learning_plans'));
        const normalized = sanitizeLearningPlanPayload(r, true);
        const payload = stripUndefined({
          ...normalized,
          ownerId: uid,
          createdAt: serverTimestamp(),
          updatedAt: serverTimestamp(),
        });
        batch.set(ref, payload);
        written += 1;
      }
      await batch.commit();
    }
    return written;
  };

  try {
    const written = await commitChunks();
    void logActivity(
      'Rencana Pembelajaran',
      'Impor Rencana Pembelajaran',
      `Mengimpor ${written} dokumen Rencana Pembelajaran Mendalam.`
    );
    return written;
  } catch (error) {
    const errCode =
      typeof error === 'object' && error !== null && 'code' in error
        ? String((error as { code: unknown }).code)
        : '';
    if (errCode === 'permission-denied' && auth.currentUser) {
      try {
        await auth.currentUser.getIdToken(true);
        const written = await commitChunks();
        void logActivity(
          'Rencana Pembelajaran',
          'Impor Rencana Pembelajaran',
          `Mengimpor ${written} dokumen Rencana Pembelajaran Mendalam.`
        );
        return written;
      } catch (retryError) {
        handleFirestoreError(retryError, OperationType.WRITE, 'learning_plans');
      }
    }
    handleFirestoreError(error, OperationType.WRITE, 'learning_plans');
  }
}

export async function updateDocRecord(
  collectionName: string,
  id: string,
  data: Record<string, unknown>,
  audit?: { module: string; action: string; detail: string }
): Promise<void> {
  try {
    const normalized =
      collectionName === 'learning_plans' ? sanitizeLearningPlanPayload(data, false) : data;
    const cleaned = stripUndefined({ ...normalized });
    delete cleaned.id;
    delete cleaned.ownerId;
    delete cleaned.createdAt;
    const payload = {
      ...cleaned,
      updatedAt: serverTimestamp(),
    };
    await updateDoc(doc(db, collectionName, id), payload);
    if (audit) {
      void logActivity(audit.module, audit.action, audit.detail);
    }
  } catch (error) {
    handleFirestoreError(error, OperationType.UPDATE, `${collectionName}/${id}`);
  }
}

export async function deleteDocRecord(
  collectionName: string,
  id: string,
  audit?: { module: string; action: string; detail: string }
): Promise<void> {
  try {
    await deleteDoc(doc(db, collectionName, id));
    if (audit) {
      void logActivity(audit.module, audit.action, audit.detail);
    }
  } catch (error) {
    handleFirestoreError(error, OperationType.DELETE, `${collectionName}/${id}`);
  }
}

export async function upsertWithCustomId(
  collectionName: string,
  id: string,
  data: Record<string, unknown>,
  isNew: boolean
): Promise<void> {
  const uid = requireUid();
  try {
    const ref = doc(db, collectionName, id);
    if (isNew) {
      await setDoc(
        ref,
        stripUndefined({
          ...data,
          ownerId: uid,
          createdAt: serverTimestamp(),
          updatedAt: serverTimestamp(),
        })
      );
    } else {
      const cleaned = stripUndefined({ ...data });
      delete cleaned.id;
      delete cleaned.ownerId;
      delete cleaned.createdAt;
      await updateDoc(ref, { ...cleaned, updatedAt: serverTimestamp() });
    }
  } catch (error) {
    handleFirestoreError(error, OperationType.WRITE, `${collectionName}/${id}`);
  }
}

export async function batchUpsertAttendance(
  records: Array<{
    id: string;
    sessionId?: string;
    classId: string;
    subjectId: string;
    studentId: string;
    attendanceDate: string;
    status: string;
    notes?: string;
    existing: boolean;
  }>
): Promise<void> {
  const uid = requireUid();
  try {
    const batch = writeBatch(db);
    for (const r of records) {
      const ref = doc(db, 'student_attendances', r.id);
      if (r.existing) {
        batch.update(ref, {
          status: r.status,
          notes: r.notes || '',
          updatedAt: serverTimestamp(),
        });
      } else {
        batch.set(
          ref,
          stripUndefined({
            ownerId: uid,
            sessionId: r.sessionId || '',
            classId: r.classId,
            subjectId: r.subjectId,
            studentId: r.studentId,
            attendanceDate: r.attendanceDate,
            status: r.status,
            notes: r.notes || '',
            createdAt: serverTimestamp(),
            updatedAt: serverTimestamp(),
          })
        );
      }
    }
    await batch.commit();
    void logActivity('Daftar Hadir', 'Simpan Presensi', `Mencatat presensi ${records.length} siswa.`);
  } catch (error) {
    handleFirestoreError(error, OperationType.WRITE, 'student_attendances');
  }
}

export async function batchUpsertResults(
  records: Array<{
    id: string;
    instrumentId: string;
    subjectId: string;
    classId: string;
    studentId: string;
    objectiveId?: string;
    score: number;
    feedback?: string;
    evaluatedAt: string;
    existing: boolean;
  }>
): Promise<void> {
  const uid = requireUid();
  try {
    const batch = writeBatch(db);
    for (const r of records) {
      const ref = doc(db, 'assessment_results', r.id);
      if (r.existing) {
        batch.update(ref, {
          score: r.score,
          feedback: r.feedback || '',
          evaluatedAt: r.evaluatedAt,
          objectiveId: r.objectiveId || '',
          updatedAt: serverTimestamp(),
        });
      } else {
        batch.set(
          ref,
          stripUndefined({
            ownerId: uid,
            instrumentId: r.instrumentId,
            subjectId: r.subjectId,
            classId: r.classId,
            studentId: r.studentId,
            objectiveId: r.objectiveId || '',
            score: r.score,
            feedback: r.feedback || '',
            evaluatedAt: r.evaluatedAt,
            createdAt: serverTimestamp(),
            updatedAt: serverTimestamp(),
          })
        );
      }
    }
    await batch.commit();
    void logActivity('Instrumen Asesmen', 'Simpan Nilai', `Menyimpan hasil asesmen ${records.length} siswa.`);
  } catch (error) {
    handleFirestoreError(error, OperationType.WRITE, 'assessment_results');
  }
}

export async function batchCreateStudents(
  records: Array<{
    nis: string;
    nisn?: string;
    fullName: string;
    gender: 'L' | 'P';
    classId: string;
    status: 'aktif' | 'mutasi' | 'lulus';
    email?: string;
    notes?: string;
  }>
): Promise<number> {
  const uid = requireUid();
  if (records.length === 0) return 0;
  try {
    const CHUNK = 400;
    let written = 0;
    for (let i = 0; i < records.length; i += CHUNK) {
      const slice = records.slice(i, i + CHUNK);
      const batch = writeBatch(db);
      for (const r of slice) {
        const ref = doc(collection(db, 'students'));
        batch.set(ref, {
          ownerId: uid,
          nis: r.nis.trim().slice(0, 40),
          nisn: (r.nisn || '').trim().slice(0, 40),
          fullName: r.fullName.trim().slice(0, 150),
          gender: r.gender,
          classId: r.classId.slice(0, 128),
          status: r.status,
          email: (r.email || '').trim().toLowerCase().slice(0, 200),
          notes: (r.notes || '').trim().slice(0, 400),
          createdAt: serverTimestamp(),
          updatedAt: serverTimestamp(),
        });
        written += 1;
      }
      await batch.commit();
    }
    void logActivity('Siswa', 'Impor Excel Siswa', `Mengimpor ${written} data siswa dari berkas Excel.`);
    return written;
  } catch (error) {
    handleFirestoreError(error, OperationType.WRITE, 'students');
  }
}

export async function batchImportMediaFiles(
  records: Array<{
    id: string;
    title: string;
    category: string;
    fileType: 'PDF' | 'DOCX' | 'XLSX' | 'PPTX' | 'JPG' | 'PNG' | 'MP4' | 'LINK';
    url: string;
    fileName?: string;
    tags?: string[];
    subjectId?: string;
    description?: string;
  }>
): Promise<number> {
  const uid = requireUid();
  if (records.length === 0) return 0;
  try {
    const CHUNK = 400;
    let written = 0;
    for (let i = 0; i < records.length; i += CHUNK) {
      const slice = records.slice(i, i + CHUNK);
      const batch = writeBatch(db);
      for (const r of slice) {
        const safeId = r.id.replace(/[^a-zA-Z0-9_-]/g, '_').slice(0, 120);
        const ref = doc(db, 'media_files', safeId);
        batch.set(ref, {
          ownerId: uid,
          title: r.title.trim().slice(0, 200),
          category: r.category.trim().slice(0, 80),
          fileType: r.fileType,
          url: r.url.trim().slice(0, 1000),
          fileName: (r.fileName || '').trim().slice(0, 240),
          fileSizeKb: 0,
          tags: (r.tags || []).slice(0, 20).map((t) => t.trim().slice(0, 40)).filter(Boolean),
          subjectId: (r.subjectId || '').slice(0, 128),
          description: (r.description || '').trim().slice(0, 1500),
          status: 'aktif',
          createdAt: serverTimestamp(),
          updatedAt: serverTimestamp(),
        });
        written += 1;
      }
      await batch.commit();
    }
    void logActivity('Media Pembelajaran', 'Impor Smarimatika', `Mengimpor ${written} materi dari smarimatika.my.id ke bank media.`);
    return written;
  } catch (error) {
    handleFirestoreError(error, OperationType.WRITE, 'media_files');
  }
}

export async function listActivityLogs(maxItems = 80): Promise<ActivityLog[]> {
  return listDocs<ActivityLog>('activity_logs', [], maxItems);
}

/**
 * Inisialisasi awal data contoh terstruktur (satu kali oleh tindakan eksplisit pengguna)
 * sehingga guru/admin dapat segera menguji seluruh alur 9 modul terintegrasi.
 */
export async function seedInitialSchoolData(teacherName: string, schoolName = 'SMA Negeri 1 Nusantara'): Promise<void> {
  const uid = requireUid();
  const batch = writeBatch(db);

  const mkRef = (col: string, suffix: string) => doc(db, col, `${col}_${uid.slice(0, 8)}_${suffix}`);

  // School
  const schoolRef = mkRef('schools', 'main');
  batch.set(schoolRef, {
    ownerId: uid,
    name: schoolName,
    npsn: '20100123',
    educationLevel: 'SMA',
    address: 'Jl. Pendidikan No. 17',
    city: 'Jakarta Pusat',
    province: 'DKI Jakarta',
    principalName: 'Dr. H. Ahmad Hidayat, M.Pd.',
    principalNip: '197005121996011002',
    timezone: 'Asia/Jakarta',
    createdAt: serverTimestamp(),
    updatedAt: serverTimestamp(),
  });

  // Academic Year
  const ayRef = mkRef('academic_years', '2026_2027');
  batch.set(ayRef, {
    ownerId: uid,
    label: '2026/2027',
    startDate: '2026-07-13',
    endDate: '2027-06-25',
    isActive: true,
    createdAt: serverTimestamp(),
    updatedAt: serverTimestamp(),
  });

  // Semester
  const semRef = mkRef('semesters', 'ganjil');
  batch.set(semRef, {
    ownerId: uid,
    academicYearId: ayRef.id,
    name: 'Ganjil',
    startDate: '2026-07-13',
    endDate: '2026-12-19',
    effectiveWeeks: 18,
    isActive: true,
    createdAt: serverTimestamp(),
    updatedAt: serverTimestamp(),
  });

  // Curriculum Version
  const cvRef = mkRef('curriculum_versions', 'km_2025');
  batch.set(cvRef, {
    ownerId: uid,
    code: 'KM-2025',
    name: 'Kurikulum Nasional (Pembelajaran Mendalam)',
    effectiveYear: '2025',
    isActive: true,
    createdAt: serverTimestamp(),
    updatedAt: serverTimestamp(),
  });

  // Subjects
  const subRef1 = mkRef('subjects', 'inf');
  const subRef2 = mkRef('subjects', 'mat');
  batch.set(subRef1, {
    ownerId: uid,
    code: 'INF-E',
    name: 'Informatika',
    groupName: 'Mata Pelajaran Umum',
    phase: 'E',
    weeklyHours: 3,
    createdAt: serverTimestamp(),
    updatedAt: serverTimestamp(),
  });
  batch.set(subRef2, {
    ownerId: uid,
    code: 'MAT-E',
    name: 'Matematika',
    groupName: 'Mata Pelajaran Umum',
    phase: 'E',
    weeklyHours: 4,
    createdAt: serverTimestamp(),
    updatedAt: serverTimestamp(),
  });

  // Classes
  const clsRef1 = mkRef('classes', 'x_a');
  const clsRef2 = mkRef('classes', 'x_b');
  batch.set(clsRef1, {
    ownerId: uid,
    name: 'X-A',
    gradeLevel: '10',
    phase: 'E',
    academicYearId: ayRef.id,
    homeroomTeacher: teacherName,
    capacity: 32,
    createdAt: serverTimestamp(),
    updatedAt: serverTimestamp(),
  });
  batch.set(clsRef2, {
    ownerId: uid,
    name: 'X-B',
    gradeLevel: '10',
    phase: 'E',
    academicYearId: ayRef.id,
    homeroomTeacher: 'Dra. Ratna Dewi, M.Si.',
    capacity: 32,
    createdAt: serverTimestamp(),
    updatedAt: serverTimestamp(),
  });

  // Students (8 sample students in X-A & X-B)
  const sampleStudents = [
    { id: 's1', nis: '261001', nisn: '0101234501', fullName: 'Alya Putri Ramadhani', gender: 'P', classId: clsRef1.id },
    { id: 's2', nis: '261002', nisn: '0101234502', fullName: 'Bima Sakti Nugroho', gender: 'L', classId: clsRef1.id },
    { id: 's3', nis: '261003', nisn: '0101234503', fullName: 'Citra Kirana Sari', gender: 'P', classId: clsRef1.id },
    { id: 's4', nis: '261004', nisn: '0101234504', fullName: 'Dimas Arya Pratama', gender: 'L', classId: clsRef1.id },
    { id: 's5', nis: '261005', nisn: '0101234505', fullName: 'Farah Nabila Azzahra', gender: 'P', classId: clsRef1.id },
    { id: 's6', nis: '261006', nisn: '0101234506', fullName: 'Galih Raka Wijaya', gender: 'L', classId: clsRef2.id },
    { id: 's7', nis: '261007', nisn: '0101234507', fullName: 'Hana Safira Maharani', gender: 'P', classId: clsRef2.id },
    { id: 's8', nis: '261008', nisn: '0101234508', fullName: 'Iqbal Maulana Hakim', gender: 'L', classId: clsRef2.id },
  ];
  for (const st of sampleStudents) {
    batch.set(mkRef('students', st.id), {
      ownerId: uid,
      nis: st.nis,
      nisn: st.nisn,
      fullName: st.fullName,
      gender: st.gender,
      classId: st.classId,
      status: 'aktif',
      notes: '',
      createdAt: serverTimestamp(),
      updatedAt: serverTimestamp(),
    });
  }

  // CP & TP
  const cpRef = mkRef('learning_outcomes', 'cp_bk');
  batch.set(cpRef, {
    ownerId: uid,
    code: 'CP-INF-E-01',
    subjectId: subRef1.id,
    curriculumVersionId: cvRef.id,
    phase: 'E',
    element: 'Berpikir Komputasional',
    description:
      'Pada akhir fase E, peserta didik mampu menerapkan strategi algoritmik standar untuk menghasilkan beberapa solusi persoalan dengan data diskrit bervolume tidak kecil pada kehidupan sehari-hari maupun implementasinya dalam program komputer.',
    status: 'aktif',
    createdAt: serverTimestamp(),
    updatedAt: serverTimestamp(),
  });

  const tp1 = mkRef('learning_objectives', 'tp_1');
  const tp2 = mkRef('learning_objectives', 'tp_2');
  batch.set(tp1, {
    ownerId: uid,
    cpId: cpRef.id,
    subjectId: subRef1.id,
    code: 'TP-10.1',
    phase: 'E',
    gradeLevel: '10',
    semester: 'Ganjil',
    description: 'Peserta didik mampu menerapkan dekomposisi dan pengenalan pola untuk memecahkan masalah pencarian (searching) dan pengurutan (sorting).',
    jpAllocation: 6,
    sequenceOrder: 1,
    status: 'aktif',
    createdAt: serverTimestamp(),
    updatedAt: serverTimestamp(),
  });
  batch.set(tp2, {
    ownerId: uid,
    cpId: cpRef.id,
    subjectId: subRef1.id,
    code: 'TP-10.2',
    phase: 'E',
    gradeLevel: '10',
    semester: 'Ganjil',
    description: 'Peserta didik mampu memodelkan dan menerapkan struktur data tumpukan (stack) dan antrean (queue) dalam simulasi permasalahan nyata.',
    jpAllocation: 6,
    sequenceOrder: 2,
    status: 'aktif',
    createdAt: serverTimestamp(),
    updatedAt: serverTimestamp(),
  });

  // ATP
  const atpRef = mkRef('learning_paths', 'atp_1');
  batch.set(atpRef, {
    ownerId: uid,
    subjectId: subRef1.id,
    academicYearId: ayRef.id,
    phase: 'E',
    gradeLevel: '10',
    title: 'ATP Informatika Kelas X — Berpikir Komputasional',
    objectiveIds: [tp1.id, tp2.id],
    notes: 'Disusun bertahap dari pengenalan strategi algoritmik hingga implementasi struktur data.',
    status: 'aktif',
    createdAt: serverTimestamp(),
    updatedAt: serverTimestamp(),
  });

  // Calendar events
  batch.set(mkRef('calendar_events', 'ev_1'), {
    ownerId: uid,
    academicYearId: ayRef.id,
    semester: 'Ganjil',
    title: 'Hari Pertama Semester Ganjil',
    eventType: 'efektif',
    startDate: '2026-07-13',
    endDate: '2026-07-13',
    isEffectiveDay: true,
    description: 'Awal kegiatan belajar mengajar tahun ajaran 2026/2027.',
    createdAt: serverTimestamp(),
    updatedAt: serverTimestamp(),
  });
  batch.set(mkRef('calendar_events', 'ev_2'), {
    ownerId: uid,
    academicYearId: ayRef.id,
    semester: 'Ganjil',
    title: 'Asesmen Sumatif Akhir Semester Ganjil',
    eventType: 'ujian',
    startDate: '2026-12-07',
    endDate: '2026-12-12',
    isEffectiveDay: false,
    description: 'Pelaksanaan asesmen sumatif lintas mata pelajaran.',
    createdAt: serverTimestamp(),
    updatedAt: serverTimestamp(),
  });

  // Schedule
  batch.set(mkRef('teaching_schedules', 'sch_1'), {
    ownerId: uid,
    subjectId: subRef1.id,
    classId: clsRef1.id,
    teacherName,
    dayOfWeek: 'Senin',
    startTime: '07:30',
    endTime: '09:45',
    room: 'Lab Komputer 1',
    academicYearId: ayRef.id,
    semester: 'Ganjil',
    notes: 'Pertemuan 3 JP praktikum & diskusi.',
    createdAt: serverTimestamp(),
    updatedAt: serverTimestamp(),
  });
  batch.set(mkRef('teaching_schedules', 'sch_2'), {
    ownerId: uid,
    subjectId: subRef1.id,
    classId: clsRef2.id,
    teacherName,
    dayOfWeek: 'Rabu',
    startTime: '10:00',
    endTime: '12:15',
    room: 'Lab Komputer 2',
    academicYearId: ayRef.id,
    semester: 'Ganjil',
    notes: 'Pertemuan 3 JP.',
    createdAt: serverTimestamp(),
    updatedAt: serverTimestamp(),
  });

  await batch.commit();
  void logActivity('Master Data', 'Inisialisasi Awal', 'Menyiapkan data contoh awal sekolah, kelas, siswa, CP, TP, ATP, Kaldik, dan jadwal.');
}

/* ============================================================================
 * Bank Soal & Ujian Online Helpers
 * ============================================================================ */

export function generateExamCode(): string {
  const chars = 'ABCDEFGHJKLMNPQRSTUVWXYZ23456789';
  const buf = new Uint8Array(6);
  crypto.getRandomValues(buf);
  let code = '';
  for (let i = 0; i < buf.length; i += 1) {
    code += chars[buf[i] % chars.length];
  }
  return `UJ-${code}`;
}

export async function batchCreateQuestions(
  records: Array<{
    subjectId?: string;
    objectiveId?: string;
    topic?: string;
    difficulty: 'mudah' | 'sedang' | 'sulit';
    type: QuestionType;
    stem: string;
    points: number;
    explanation?: string;
    payloadJson: string;
  }>
): Promise<number> {
  const uid = requireUid();
  if (records.length === 0) return 0;
  try {
    const CHUNK = 350;
    let written = 0;
    for (let i = 0; i < records.length; i += CHUNK) {
      const slice = records.slice(i, i + CHUNK);
      const batch = writeBatch(db);
      for (const r of slice) {
        const ref = doc(collection(db, 'questions'));
        batch.set(ref, {
          ownerId: uid,
          subjectId: (r.subjectId || '').slice(0, 128),
          objectiveId: (r.objectiveId || '').slice(0, 128),
          topic: (r.topic || '').trim().slice(0, 150),
          difficulty: r.difficulty,
          type: r.type,
          stem: r.stem.trim().slice(0, 4000),
          points: Math.min(Math.max(Number(r.points || 0), 0), 1000),
          explanation: (r.explanation || '').trim().slice(0, 2000),
          payloadJson: r.payloadJson.slice(0, 8000),
          createdAt: serverTimestamp(),
          updatedAt: serverTimestamp(),
        });
        written += 1;
      }
      await batch.commit();
    }
    void logActivity('Bank Soal', 'Impor Soal Teks', `Mengimpor ${written} butir soal berformat LaTeX ke Bank Soal.`);
    return written;
  } catch (error) {
    handleFirestoreError(error, OperationType.WRITE, 'questions');
  }
}

export async function listExamPaperItems(examId: string): Promise<ExamPaperItem[]> {
  try {
    const snap = await getDocs(query(collection(db, 'exam_sessions', examId, 'paper'), limit(200)));
    return snap.docs
      .map((d) => ({ id: d.id, ...(d.data() as Record<string, unknown>) }) as ExamPaperItem)
      .sort((a, b) => a.orderIndex - b.orderIndex);
  } catch (error) {
    handleFirestoreError(error, OperationType.LIST, `exam_sessions/${examId}/paper`);
  }
}

export async function listExamParticipants(examId: string): Promise<ExamParticipant[]> {
  try {
    const snap = await getDocs(query(collection(db, 'exam_sessions', examId, 'participants'), limit(200)));
    return snap.docs
      .map((d) => ({ id: d.id, ...(d.data() as Record<string, unknown>) }) as ExamParticipant)
      .sort((a, b) => a.fullName.localeCompare(b.fullName, 'id'));
  } catch (error) {
    handleFirestoreError(error, OperationType.LIST, `exam_sessions/${examId}/participants`);
  }
}

export async function saveExamSessionFull(params: {
  examId?: string;
  isNew: boolean;
  title: string;
  examCode: string;
  subjectId?: string;
  classId?: string;
  durationMinutes: number;
  startAt?: string;
  endAt?: string;
  instructions?: string;
  status: 'draft' | 'aktif' | 'selesai';
  shuffleQuestions: boolean;
  showResultToStudent: boolean;
  selectedQuestions: QuestionItem[];
  participants: Array<{
    studentId: string;
    nis: string;
    fullName: string;
    className: string;
    email: string;
  }>;
}): Promise<string> {
  const uid = requireUid();
  const examRef = params.examId ? doc(db, 'exam_sessions', params.examId) : doc(collection(db, 'exam_sessions'));
  const examId = examRef.id;

  const cleanParticipants = params.participants
    .map((p) => ({
      ...p,
      email: p.email.trim().toLowerCase().slice(0, 200),
    }))
    .filter((p) => p.email.includes('@'))
    .slice(0, 200);

  const allowedEmails = Array.from(new Set(cleanParticipants.map((p) => p.email))).slice(0, 200);
  const selectedQuestions = params.selectedQuestions.slice(0, 200);
  const totalPoints = selectedQuestions.reduce((acc, q) => acc + Number(q.points || 0), 0);

  const sessionPayload: Record<string, unknown> = {
    title: params.title.trim().slice(0, 200),
    examCode: params.examCode.trim().toUpperCase().slice(0, 20),
    subjectId: (params.subjectId || '').slice(0, 128),
    classId: (params.classId || '').slice(0, 128),
    durationMinutes: Math.min(Math.max(Number(params.durationMinutes || 60), 5), 600),
    startAt: (params.startAt || '').slice(0, 40),
    endAt: (params.endAt || '').slice(0, 40),
    instructions: (params.instructions || '').trim().slice(0, 2000),
    status: params.status,
    shuffleQuestions: Boolean(params.shuffleQuestions),
    showResultToStudent: Boolean(params.showResultToStudent),
    allowedEmails,
    allowedStudentCount: cleanParticipants.length,
    questionCount: selectedQuestions.length,
    totalPoints,
    updatedAt: serverTimestamp(),
  };

  try {
    if (params.isNew) {
      await setDoc(examRef, {
        ...sessionPayload,
        ownerId: uid,
        createdAt: serverTimestamp(),
      });
    } else {
      await updateDoc(examRef, sessionPayload);
      // Remove previous paper & participant snapshots before rebuilding cleanly
      const [oldPaper, oldParticipants] = await Promise.all([
        getDocs(query(collection(db, 'exam_sessions', examId, 'paper'), limit(200))),
        getDocs(query(collection(db, 'exam_sessions', examId, 'participants'), limit(200))),
      ]);
      const delBatch = writeBatch(db);
      let delCount = 0;
      for (const d of oldPaper.docs) {
        delBatch.delete(d.ref);
        delCount += 1;
      }
      for (const d of oldParticipants.docs) {
        delBatch.delete(d.ref);
        delCount += 1;
      }
      if (delCount > 0) await delBatch.commit();
    }

    // Write answer-stripped paper items + selected participants in safe batches
    const paperBatch = writeBatch(db);
    selectedQuestions.forEach((q, idx) => {
      const safeItemId = `q_${String(idx + 1).padStart(3, '0')}`;
      const pRef = doc(db, 'exam_sessions', examId, 'paper', safeItemId);
      paperBatch.set(pRef, {
        ownerId: uid,
        examId,
        sourceQuestionId: q.id.slice(0, 128),
        orderIndex: idx + 1,
        type: q.type,
        stem: q.stem.slice(0, 4000),
        points: Math.max(Number(q.points || 0), 0),
        publicPayloadJson: buildPublicPayloadJson(q.type, q.payloadJson).slice(0, 8000),
        createdAt: serverTimestamp(),
        updatedAt: serverTimestamp(),
      });
    });
    if (selectedQuestions.length > 0) await paperBatch.commit();

    const partBatch = writeBatch(db);
    cleanParticipants.forEach((p) => {
      const safePartId = p.studentId.replace(/[^a-zA-Z0-9_-]/g, '_').slice(0, 120);
      const partRef = doc(db, 'exam_sessions', examId, 'participants', safePartId);
      partBatch.set(partRef, {
        ownerId: uid,
        examId,
        studentId: p.studentId.slice(0, 128),
        nis: p.nis.slice(0, 40),
        fullName: p.fullName.slice(0, 150),
        className: p.className.slice(0, 60),
        email: p.email,
        createdAt: serverTimestamp(),
        updatedAt: serverTimestamp(),
      });
    });
    if (cleanParticipants.length > 0) await partBatch.commit();

    void logActivity(
      'Ujian Online',
      params.isNew ? 'Buat Ujian' : 'Perbarui Ujian',
      `Menyimpan ujian "${params.title}" (${selectedQuestions.length} soal, ${cleanParticipants.length} peserta terpilih).`
    );
    return examId;
  } catch (error) {
    handleFirestoreError(error, OperationType.WRITE, `exam_sessions/${examId}`);
  }
}

export async function listAllowedActiveExamsForStudent(studentEmail: string): Promise<ExamSession[]> {
  const emailLower = studentEmail.trim().toLowerCase();
  if (!emailLower) return [];
  try {
    const q = query(
      collection(db, 'exam_sessions'),
      where('status', '==', 'aktif'),
      where('allowedEmails', 'array-contains', emailLower),
      limit(50)
    );
    const snap = await getDocs(q);
    return snap.docs.map((d) => ({ id: d.id, ...(d.data() as Record<string, unknown>) }) as ExamSession);
  } catch (error) {
    handleFirestoreError(error, OperationType.LIST, 'exam_sessions');
  }
}

export async function listMyStudentExamAttempts(studentUid: string): Promise<ExamAttempt[]> {
  try {
    const q = query(
      collection(db, 'exam_attempts'),
      where('studentUid', '==', studentUid),
      limit(100)
    );
    const snap = await getDocs(q);
    return snap.docs.map((d) => ({ id: d.id, ...(d.data() as Record<string, unknown>) }) as ExamAttempt);
  } catch (error) {
    handleFirestoreError(error, OperationType.LIST, 'exam_attempts');
  }
}

export async function submitStudentExamAttempt(params: {
  exam: ExamSession;
  studentName: string;
  studentNis?: string;
  answers: Record<string, unknown>;
}): Promise<string> {
  const user = auth.currentUser;
  if (!user || !user.email) {
    throw new Error('Silakan masuk dengan akun Google siswa terlebih dahulu.');
  }
  const emailLower = user.email.trim().toLowerCase();
  const attemptId = `${params.exam.id}__${user.uid}`;
  const ref = doc(db, 'exam_attempts', attemptId);
  try {
    await setDoc(ref, {
      ownerId: params.exam.ownerId,
      examId: params.exam.id,
      examTitle: params.exam.title.slice(0, 200),
      examCode: params.exam.examCode.slice(0, 20),
      studentUid: user.uid,
      studentEmail: emailLower.slice(0, 200),
      studentName: params.studentName.trim().slice(0, 150) || emailLower,
      studentNis: (params.studentNis || '').trim().slice(0, 40),
      answersJson: JSON.stringify(params.answers).slice(0, 25000),
      submittedAt: new Date().toISOString(),
      status: 'submitted',
      score: 0,
      maxScore: params.exam.totalPoints || 100,
      createdAt: serverTimestamp(),
      updatedAt: serverTimestamp(),
    });
    return attemptId;
  } catch (error) {
    handleFirestoreError(error, OperationType.CREATE, `exam_attempts/${attemptId}`);
  }
}

export async function gradeExamAttemptRecord(
  attemptId: string,
  score: number,
  maxScore: number,
  breakdownJson: string
): Promise<void> {
  try {
    await updateDoc(doc(db, 'exam_attempts', attemptId), {
      status: 'graded',
      score,
      maxScore,
      breakdownJson: breakdownJson.slice(0, 15000),
      updatedAt: serverTimestamp(),
    });
  } catch (error) {
    handleFirestoreError(error, OperationType.UPDATE, `exam_attempts/${attemptId}`);
  }
}

