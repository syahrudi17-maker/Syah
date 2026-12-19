import { collection, doc, getDoc, getDocs, query, serverTimestamp, setDoc, where, writeBatch } from 'firebase/firestore';
import { db, handleFirestoreError, OperationType } from '../lib/firebase.ts';
import { logActivity, requireUid } from './firestoreService.ts';
import {
  ACADEMIC_YEAR_SEED,
  ANNUAL_PROGRAMS_SEED,
  CALENDAR_EVENTS_SEED,
  CLASSES_SEED,
  CURRICULUM_VERSION_SEED,
  LEARNING_OBJECTIVES_SEED,
  LEARNING_OUTCOMES_SEED,
  LEARNING_PATHS_SEED,
  SCHOOL_SEED,
  SEMESTERS_SEED,
  SEMESTER_PROGRAMS_SEED,
  SUBJECTS_SEED,
} from '../data/bskap2025MatematikaSeed.ts';

export interface ImportSummary {
  inserted: number;
  skipped: number;
  collections: Record<string, number>;
}

/**
 * Mengimpor database resmi BSKAP No. 046/H/KR/Tahun 2025 (Matematika Fase E,
 * Fase F, Matematika Tingkat Lanjut Fase F+, Kaldik, Prota, dan Prosem TA 2026/2027)
 * secara aman dan idempoten: dokumen dengan ID sama tidak akan digandakan.
 */
export async function importBskap2025Database(): Promise<ImportSummary> {
  const uid = requireUid();
  const suffix = uid.slice(0, 8);
  const summary: ImportSummary = { inserted: 0, skipped: 0, collections: {} };

  const idMap = (rawId: string) => `${rawId}_${suffix}`.replace(/[^a-zA-Z0-9_-]/g, '_').slice(0, 120);

  const upsertList = async (col: string, items: Array<{ id: string } & Record<string, unknown>>) => {
    // Load existing IDs owned by this user in one rule-safe query
    const existingSnap = await getDocs(query(collection(db, col), where('ownerId', '==', uid)));
    const existingIds = new Set(existingSnap.docs.map((d) => d.id));

    const batch = writeBatch(db);
    let count = 0;

    for (const item of items) {
      const targetId = idMap(item.id);
      if (existingIds.has(targetId)) {
        summary.skipped += 1;
        continue;
      }

      const ref = doc(db, col, targetId);
      const { id: _ignored, ...rest } = item;
      const mapped: Record<string, unknown> = { ...rest };

      // Map relational foreign-key IDs to user-scoped deterministic IDs
      const fkKeys = ['academicYearId', 'subjectId', 'classId', 'curriculumVersionId', 'cpId', 'annualProgramId'];
      for (const fk of fkKeys) {
        if (typeof mapped[fk] === 'string' && mapped[fk]) {
          mapped[fk] = idMap(mapped[fk] as string);
        }
      }
      if (Array.isArray(mapped.objectiveIds)) {
        mapped.objectiveIds = (mapped.objectiveIds as string[]).map(idMap);
      }
      if (Array.isArray(mapped.allocations)) {
        mapped.allocations = (mapped.allocations as Array<Record<string, unknown>>).map((a) => ({
          ...a,
          objectiveId: typeof a.objectiveId === 'string' ? idMap(a.objectiveId) : a.objectiveId,
        }));
      }

      batch.set(ref, {
        ...mapped,
        ownerId: uid,
        createdAt: serverTimestamp(),
        updatedAt: serverTimestamp(),
      });
      count += 1;
      summary.inserted += 1;
    }

    if (count > 0) {
      await batch.commit();
    }
    summary.collections[col] = count;
  };

  try {
    await upsertList('schools', [SCHOOL_SEED]);
    await upsertList('academic_years', [ACADEMIC_YEAR_SEED]);
    await upsertList('semesters', SEMESTERS_SEED);
    await upsertList('curriculum_versions', [CURRICULUM_VERSION_SEED]);
    await upsertList('subjects', SUBJECTS_SEED);
    await upsertList('classes', CLASSES_SEED);
    await upsertList('learning_outcomes', LEARNING_OUTCOMES_SEED);
    await upsertList('learning_objectives', LEARNING_OBJECTIVES_SEED);
    await upsertList('learning_paths', LEARNING_PATHS_SEED);
    await upsertList('calendar_events', CALENDAR_EVENTS_SEED);
    await upsertList('annual_programs', ANNUAL_PROGRAMS_SEED);
    await upsertList('semester_programs', SEMESTER_PROGRAMS_SEED);

    // Ensure teacher profile also carries authentic metadata if still blank
    const profRef = doc(db, 'user_profiles', uid);
    const profSnap = await getDoc(profRef);
    if (profSnap.exists()) {
      const p = profSnap.data() as Record<string, unknown>;
      if (!p.nip) {
        await setDoc(
          profRef,
          {
            nip: '198207212023211003',
            specialty: p.specialty || 'Matematika & Matematika Tingkat Lanjut',
            updatedAt: serverTimestamp(),
          },
          { merge: true }
        );
      }
    }

    void logActivity(
      'Kurikulum & Master',
      'Impor Database BSKAP 2025',
      `Mengimpor ${summary.inserted} rekaman baru (${summary.skipped} dilewati karena sudah ada) untuk SMA Negeri 10 Samarinda TA 2026/2027.`
    );

    return summary;
  } catch (error) {
    handleFirestoreError(error, OperationType.WRITE, 'bskap_2025_import');
  }
}
