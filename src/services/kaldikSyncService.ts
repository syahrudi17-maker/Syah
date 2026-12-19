import { collection, doc, getDocs, query, serverTimestamp, where, writeBatch } from 'firebase/firestore';
import { db, handleFirestoreError, OperationType } from '../lib/firebase.ts';
import { logActivity, requireUid } from './firestoreService.ts';
import { KALDIK_SMAN10_EVENTS, KALDIK_SMAN10_META } from '../data/kaldikSman10Data.ts';

export interface KaldikSyncResult {
  insertedEvents: number;
  updatedEvents: number;
  totalEvents: number;
  academicYearId: string;
}

/**
 * Menyinkronkan Kalender Pendidikan resmi SMA Negeri 10 Samarinda TA 2026/2027
 * ke Firestore secara idempoten (aman dijalankan berulang kali tanpa duplikasi).
 */
export async function syncKaldikSman10ToFirestore(): Promise<KaldikSyncResult> {
  const uid = requireUid();
  const suffix = uid.slice(0, 8).replace(/[^a-zA-Z0-9_-]/g, '') || 'usr';
  const yearId = `ay_2026_2027_${suffix}`;
  const semGanjilId = `sem_2026_ganjil_${suffix}`;
  const semGenapId = `sem_2027_genap_${suffix}`;

  try {
    const [aySnap, semSnap, evSnap] = await Promise.all([
      getDocs(query(collection(db, 'academic_years'), where('ownerId', '==', uid))),
      getDocs(query(collection(db, 'semesters'), where('ownerId', '==', uid))),
      getDocs(query(collection(db, 'calendar_events'), where('ownerId', '==', uid))),
    ]);

    const existingAyIds = new Set(aySnap.docs.map((d) => d.id));
    const existingSemIds = new Set(semSnap.docs.map((d) => d.id));
    const existingEvIds = new Set(evSnap.docs.map((d) => d.id));

    const batch = writeBatch(db);

    if (existingAyIds.has(yearId)) {
      batch.update(doc(db, 'academic_years', yearId), {
        label: KALDIK_SMAN10_META.academicYearLabel,
        startDate: KALDIK_SMAN10_META.yearStartDate,
        endDate: KALDIK_SMAN10_META.yearEndDate,
        isActive: true,
        updatedAt: serverTimestamp(),
      });
    } else {
      batch.set(doc(db, 'academic_years', yearId), {
        ownerId: uid,
        label: KALDIK_SMAN10_META.academicYearLabel,
        startDate: KALDIK_SMAN10_META.yearStartDate,
        endDate: KALDIK_SMAN10_META.yearEndDate,
        isActive: true,
        createdAt: serverTimestamp(),
        updatedAt: serverTimestamp(),
      });
    }

    const semSpecs = [
      {
        id: semGanjilId,
        name: 'Ganjil' as const,
        startDate: '2026-07-13',
        endDate: '2026-12-19',
        effectiveWeeks: KALDIK_SMAN10_META.effectiveWeeksGanjil,
        isActive: true,
      },
      {
        id: semGenapId,
        name: 'Genap' as const,
        startDate: '2027-01-04',
        endDate: '2027-06-18',
        effectiveWeeks: KALDIK_SMAN10_META.effectiveWeeksGenap,
        isActive: false,
      },
    ];

    for (const s of semSpecs) {
      if (existingSemIds.has(s.id)) {
        batch.update(doc(db, 'semesters', s.id), {
          academicYearId: yearId,
          name: s.name,
          startDate: s.startDate,
          endDate: s.endDate,
          effectiveWeeks: s.effectiveWeeks,
          isActive: s.isActive,
          updatedAt: serverTimestamp(),
        });
      } else {
        batch.set(doc(db, 'semesters', s.id), {
          ownerId: uid,
          academicYearId: yearId,
          name: s.name,
          startDate: s.startDate,
          endDate: s.endDate,
          effectiveWeeks: s.effectiveWeeks,
          isActive: s.isActive,
          createdAt: serverTimestamp(),
          updatedAt: serverTimestamp(),
        });
      }
    }

    let insertedEvents = 0;
    let updatedEvents = 0;

    for (const ev of KALDIK_SMAN10_EVENTS) {
      const evId = `kaldik10_${ev.idKey}_${suffix}`.replace(/[^a-zA-Z0-9_-]/g, '_').slice(0, 120);
      const ref = doc(db, 'calendar_events', evId);
      const payload = {
        academicYearId: yearId,
        semester: ev.semester,
        title: ev.title.slice(0, 200),
        eventType: ev.eventType,
        startDate: ev.startDate,
        endDate: ev.endDate,
        isEffectiveDay: ev.isEffectiveDay,
        description: `[${ev.code}] ${ev.description} (Kaldik SMAN 10 Samarinda 2026/2027)`.slice(0, 1000),
      };

      if (existingEvIds.has(evId)) {
        batch.update(ref, {
          ...payload,
          updatedAt: serverTimestamp(),
        });
        updatedEvents += 1;
      } else {
        batch.set(ref, {
          ...payload,
          ownerId: uid,
          createdAt: serverTimestamp(),
          updatedAt: serverTimestamp(),
        });
        insertedEvents += 1;
      }
    }

    await batch.commit();

    void logActivity(
      'Kaldik',
      'Sinkronisasi Kaldik SMAN 10',
      `Menyinkronkan ${KALDIK_SMAN10_EVENTS.length} agenda (${insertedEvents} baru, ${updatedEvents} diperbarui) dari Kaldik SMAN 10 Samarinda TA 2026/2027.`
    );

    return {
      insertedEvents,
      updatedEvents,
      totalEvents: KALDIK_SMAN10_EVENTS.length,
      academicYearId: yearId,
    };
  } catch (error) {
    handleFirestoreError(error, OperationType.WRITE, 'calendar_events');
  }
}
