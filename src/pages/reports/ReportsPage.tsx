import { Download, Printer } from 'lucide-react';
import {
  useAcademicYears,
  useAnnualPrograms,
  useAssessmentInstruments,
  useAssessmentResults,
  useClasses,
  useKktpCriteria,
  useLearningObjectives,
  useLearningOutcomes,
  useLearningPaths,
  useLearningPlans,
  useMasteryEvaluations,
  useSchools,
  useSemesterPrograms,
  useSemesters,
  useStudentAttendances,
  useStudents,
  useSubjects,
  useTeachingJournals,
  useTeachingSchedules,
} from '../../hooks/useSchoolData.ts';
import { useAuth } from '../../contexts/AuthContext.tsx';
import { Button, PageHeader, Panel } from '../../components/ui/Primitives.tsx';
import { exportToExcel, exportToPdf } from '../../utils/export.ts';

export function ReportsPage() {
  const { profile, user } = useAuth();
  const schoolsQ = useSchools();
  const yearsQ = useAcademicYears();
  const semestersQ = useSemesters();
  const subjectsQ = useSubjects();
  const classesQ = useClasses();
  const studentsQ = useStudents();
  const cpQ = useLearningOutcomes();
  const tpQ = useLearningObjectives();
  const atpQ = useLearningPaths();
  const protaQ = useAnnualPrograms();
  const prosemQ = useSemesterPrograms();
  const plansQ = useLearningPlans();
  const schedulesQ = useTeachingSchedules();
  const journalsQ = useTeachingJournals();
  const attendancesQ = useStudentAttendances();
  const instrumentsQ = useAssessmentInstruments();
  const resultsQ = useAssessmentResults();
  const kktpQ = useKktpCriteria();
  const evalsQ = useMasteryEvaluations();

  const school = schoolsQ.data?.[0];
  const year = yearsQ.data?.find((y) => y.isActive) ?? yearsQ.data?.[0];
  const semester = semestersQ.data?.find((s) => s.isActive) ?? semestersQ.data?.[0];

  const meta = [
    { label: 'Sekolah', value: school?.name ?? '-' },
    { label: 'Guru', value: profile?.displayName || user?.displayName || '-' },
    { label: 'Tahun Ajaran', value: year?.label ?? '-' },
    { label: 'Semester', value: semester?.name ?? '-' },
  ];

  const subjectMap = new Map((subjectsQ.data ?? []).map((s) => [s.id, s.name]));
  const classMap = new Map((classesQ.data ?? []).map((c) => [c.id, c.name]));
  const studentMap = new Map((studentsQ.data ?? []).map((s) => [s.id, s.fullName]));
  const instMap = new Map((instrumentsQ.data ?? []).map((i) => [i.id, i.title]));
  const tpMap = new Map((tpQ.data ?? []).map((t) => [t.id, t.code]));

  const reports = [
    {
      title: 'Laporan CP, TP, dan ATP',
      description: `${cpQ.data?.length ?? 0} CP · ${tpQ.data?.length ?? 0} TP · ${atpQ.data?.length ?? 0} ATP`,
      columns: ['Kode TP', 'Mata Pelajaran', 'Fase/Kls', 'JP', 'Rumusan TP', 'Status'],
      rows: (tpQ.data ?? []).map((t) => [t.code, subjectMap.get(t.subjectId) ?? '-', `${t.phase}/${t.gradeLevel}`, t.jpAllocation ?? 0, t.description, t.status]),
      fileName: 'laporan-cp-tp-atp',
    },
    {
      title: 'Laporan Prota & Prosem',
      description: `${protaQ.data?.length ?? 0} Prota · ${prosemQ.data?.length ?? 0} Prosem`,
      columns: ['Jenis', 'Judul', 'Mata Pelajaran', 'Kelas', 'Total JP'],
      rows: [
        ...(protaQ.data ?? []).map((p) => ['Prota', p.title, subjectMap.get(p.subjectId) ?? '-', classMap.get(p.classId) ?? '-', p.totalJp]),
        ...(prosemQ.data ?? []).map((p) => [`Prosem (${p.semester})`, p.title, subjectMap.get(p.subjectId) ?? '-', classMap.get(p.classId) ?? '-', p.totalJp]),
      ],
      fileName: 'laporan-prota-prosem',
    },
    {
      title: 'Laporan Jadwal & Jurnal Harian',
      description: `${schedulesQ.data?.length ?? 0} jadwal · ${journalsQ.data?.length ?? 0} jurnal tercatat`,
      columns: ['Tanggal', 'Mata Pelajaran', 'Kelas', 'Materi', 'Menit', 'Refleksi'],
      rows: (journalsQ.data ?? []).map((j) => [j.journalDate, subjectMap.get(j.subjectId) ?? '-', classMap.get(j.classId) ?? '-', j.material, j.realizedMinutes, j.reflection || '-']),
      fileName: 'laporan-jurnal-mengajar',
    },
    {
      title: 'Rekap Presensi Siswa',
      description: `${attendancesQ.data?.length ?? 0} catatan kehadiran lintas kelas`,
      columns: ['Tanggal', 'Kelas', 'Mata Pelajaran', 'Nama Siswa', 'Status', 'Catatan'],
      rows: (attendancesQ.data ?? []).map((a) => [a.attendanceDate, classMap.get(a.classId) ?? '-', subjectMap.get(a.subjectId) ?? '-', studentMap.get(a.studentId) ?? '-', a.status, a.notes || '-']),
      fileName: 'laporan-rekap-presensi',
    },
    {
      title: 'Rekap Nilai Asesmen',
      description: `${instrumentsQ.data?.length ?? 0} instrumen · ${resultsQ.data?.length ?? 0} nilai siswa`,
      columns: ['Tanggal', 'Instrumen', 'Kelas', 'Nama Siswa', 'Nilai', 'Umpan Balik'],
      rows: (resultsQ.data ?? []).map((r) => [r.evaluatedAt || '-', instMap.get(r.instrumentId) ?? '-', classMap.get(r.classId) ?? '-', studentMap.get(r.studentId) ?? '-', r.score, r.feedback || '-']),
      fileName: 'laporan-rekap-nilai',
    },
    {
      title: 'Laporan Ketercapaian KKTP',
      description: `${kktpQ.data?.length ?? 0} kriteria TP · ${evalsQ.data?.length ?? 0} evaluasi siswa`,
      columns: ['Tanggal', 'Kode TP', 'Kelas', 'Nama Siswa', 'Skor', 'Ambang', 'Status', 'Tindak Lanjut'],
      rows: (evalsQ.data ?? []).map((e) => [e.evaluatedDate || '-', tpMap.get(e.objectiveId) ?? '-', classMap.get(e.classId) ?? '-', studentMap.get(e.studentId) ?? '-', e.score, e.thresholdUsed, e.masteryStatus, e.followUp || '-']),
      fileName: 'laporan-ketercapaian-kktp',
    },
    {
      title: 'Ringkasan Kelengkapan Perangkat',
      description: `${plansQ.data?.length ?? 0} Rencana Pembelajaran Mendalam aktif`,
      columns: ['Modul', 'Jumlah Dokumen Aktual'],
      rows: [
        ['CP (Capaian Pembelajaran)', cpQ.data?.length ?? 0],
        ['TP (Tujuan Pembelajaran)', tpQ.data?.length ?? 0],
        ['ATP (Alur TP)', atpQ.data?.length ?? 0],
        ['Program Tahunan (Prota)', protaQ.data?.length ?? 0],
        ['Program Semester (Prosem)', prosemQ.data?.length ?? 0],
        ['Rencana Pembelajaran Mendalam', plansQ.data?.length ?? 0],
        ['Jadwal Mengajar', schedulesQ.data?.length ?? 0],
        ['Jurnal Harian Guru', journalsQ.data?.length ?? 0],
        ['Catatan Presensi', attendancesQ.data?.length ?? 0],
        ['Instrumen Asesmen', instrumentsQ.data?.length ?? 0],
        ['Kriteria KKTP', kktpQ.data?.length ?? 0],
      ],
      fileName: 'ringkasan-kelengkapan-perangkat',
    },
  ];

  return (
    <div className="space-y-6">
      <PageHeader
        title="Laporan Pembelajaran & Ekspor"
        subtitle={`${school?.name ?? 'Sekolah'} · Guru: ${profile?.displayName || user?.displayName || '-'} · TA ${year?.label ?? '-'} · Semester ${semester?.name ?? '-'}`}
        actions={<Button variant="secondary" size="sm" onClick={() => window.print()}><Printer className="h-4 w-4" /> Cetak Ringkasan</Button>}
      />

      <div className="grid gap-4 md:grid-cols-2">
        {reports.map((rep) => (
          <Panel key={rep.fileName} className="flex flex-col justify-between p-5">
            <div>
              <h2 className="text-base font-semibold text-slate-900">{rep.title}</h2>
              <p className="mt-1 text-xs text-slate-500 tabular-nums">{rep.description}</p>
            </div>
            <div className="no-print mt-4 flex items-center gap-2 border-t border-slate-200 pt-3">
              <Button
                variant="secondary"
                size="sm"
                onClick={() => exportToExcel({ title: rep.title, meta, columns: rep.columns, rows: rep.rows, fileName: rep.fileName })}
              >
                <Download className="h-3.5 w-3.5" /> Ekspor Excel (.xlsx)
              </Button>
              <Button
                size="sm"
                onClick={() => exportToPdf({ title: rep.title, meta, columns: rep.columns, rows: rep.rows, fileName: rep.fileName })}
              >
                <Download className="h-3.5 w-3.5" /> Ekspor PDF
              </Button>
            </div>
          </Panel>
        ))}
      </div>
    </div>
  );
}
