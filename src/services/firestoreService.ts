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
import type { ActivityLog } from '../types/index.ts';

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

export async function createDocRecord(
  collectionName: string,
  data: Record<string, unknown>,
  audit?: { module: string; action: string; detail: string }
): Promise<string> {
  const uid = requireUid();
  try {
    const payload = stripUndefined({
      ...data,
      ownerId: uid,
      createdAt: serverTimestamp(),
      updatedAt: serverTimestamp(),
    });
    const ref = await addDoc(collection(db, collectionName), payload);
    if (audit) {
      void logActivity(audit.module, audit.action, audit.detail);
    }
    return ref.id;
  } catch (error) {
    handleFirestoreError(error, OperationType.CREATE, collectionName);
  }
}

export async function updateDocRecord(
  collectionName: string,
  id: string,
  data: Record<string, unknown>,
  audit?: { module: string; action: string; detail: string }
): Promise<void> {
  try {
    const cleaned = stripUndefined({ ...data });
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
