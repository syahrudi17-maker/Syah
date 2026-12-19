import { useState } from 'react';
import { Link } from 'react-router-dom';
import { useQueryClient } from '@tanstack/react-query';
import {
  Bar,
  BarChart,
  CartesianGrid,
  Cell,
  ResponsiveContainer,
  Tooltip,
  XAxis,
  YAxis,
} from 'recharts';
import { ArrowRight, Database, Plus, Sparkles } from 'lucide-react';
import {
  useAcademicYears,
  useAnnualPrograms,
  useAssessmentInstruments,
  useClasses,
  useKktpCriteria,
  useLearningObjectives,
  useLearningOutcomes,
  useLearningPaths,
  useLearningPlans,
  useMasteryEvaluations,
  useMediaFiles,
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
import { useToast } from '../../contexts/ToastContext.tsx';
import { seedInitialSchoolData } from '../../services/firestoreService.ts';
import { importBskap2025Database } from '../../services/importBskapService.ts';
import { Button, LoadingState, PageHeader, Panel } from '../../components/ui/Primitives.tsx';
import { currentDayNameJakarta, formatDateIndo, todayIsoJakarta } from '../../utils/format.ts';

export function DashboardPage() {
  const { profile, user } = useAuth();
  const { notify } = useToast();
  const qc = useQueryClient();
  const [seeding, setSeeding] = useState(false);
  const [importing, setImporting] = useState(false);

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
  const mediaQ = useMediaFiles();
  const schedulesQ = useTeachingSchedules();
  const journalsQ = useTeachingJournals();
  const attendanceQ = useStudentAttendances();
  const instrumentsQ = useAssessmentInstruments();
  const kktpQ = useKktpCriteria();
  const masteryQ = useMasteryEvaluations();

  const isLoading = schoolsQ.isLoading || classesQ.isLoading || studentsQ.isLoading;

  const activeSchool = schoolsQ.data?.[0];
  const activeYear = yearsQ.data?.find((y) => y.isActive) ?? yearsQ.data?.[0];
  const activeSemester = semestersQ.data?.find((s) => s.isActive) ?? semestersQ.data?.[0];

  const today = todayIsoJakarta();
  const todayDay = currentDayNameJakarta();
  const todaySchedules = (schedulesQ.data ?? []).filter((s) => s.dayOfWeek === todayDay);
  const todayJournals = (journalsQ.data ?? []).filter((j) => j.journalDate === today);
  const todayAttendance = (attendanceQ.data ?? []).filter((a) => a.attendanceDate === today);

  const unfilledJournals = Math.max(0, todaySchedules.length - todayJournals.length);
  const pendingAttendance = todaySchedules.filter(
    (sch) => !todayAttendance.some((a) => a.classId === sch.classId && a.subjectId === sch.subjectId)
  ).length;
  const pendingAssessments = (instrumentsQ.data ?? []).filter((i) => i.status !== 'selesai').length;

  const subjectMap = new Map((subjectsQ.data ?? []).map((s) => [s.id, s.name]));
  const classMap = new Map((classesQ.data ?? []).map((c) => [c.id, c.name]));

  const completenessData = [
    { modul: 'CP', jumlah: cpQ.data?.length ?? 0 },
    { modul: 'TP', jumlah: tpQ.data?.length ?? 0 },
    { modul: 'ATP', jumlah: atpQ.data?.length ?? 0 },
    { modul: 'Prota', jumlah: protaQ.data?.length ?? 0 },
    { modul: 'Prosem', jumlah: prosemQ.data?.length ?? 0 },
    { modul: 'Rencana', jumlah: plansQ.data?.length ?? 0 },
    { modul: 'Media', jumlah: mediaQ.data?.length ?? 0 },
    { modul: 'Asesmen', jumlah: instrumentsQ.data?.length ?? 0 },
    { modul: 'KKTP', jumlah: kktpQ.data?.length ?? 0 },
  ];

  const attendanceCounts = (attendanceQ.data ?? []).reduce<Record<string, number>>((acc, row) => {
    acc[row.status] = (acc[row.status] ?? 0) + 1;
    return acc;
  }, {});
  const attendanceChartData = [
    { name: 'Hadir', value: attendanceCounts.hadir ?? 0, color: '#047857' },
    { name: 'Sakit', value: attendanceCounts.sakit ?? 0, color: '#b45309' },
    { name: 'Izin', value: attendanceCounts.izin ?? 0, color: '#1d4ed8' },
    { name: 'Terlambat', value: attendanceCounts.terlambat ?? 0, color: '#64748b' },
    { name: 'Alpa', value: attendanceCounts.alpa ?? 0, color: '#be123c' },
  ];

  const masteryCounts = (masteryQ.data ?? []).reduce<Record<string, number>>((acc, row) => {
    acc[row.masteryStatus] = (acc[row.masteryStatus] ?? 0) + 1;
    return acc;
  }, {});
  const masteryChartData = [
    { name: 'Tuntas', value: masteryCounts.tuntas ?? 0, color: '#047857' },
    { name: 'Pengayaan', value: masteryCounts.pengayaan ?? 0, color: '#1d4ed8' },
    { name: 'Bimbingan', value: masteryCounts.perlu_bimbingan ?? 0, color: '#b45309' },
    { name: 'Remedial', value: masteryCounts.remedial ?? 0, color: '#be123c' },
  ];

  const totalDevices = completenessData.reduce((s, d) => s + d.jumlah, 0);
  const completedCategories = completenessData.filter((d) => d.jumlah > 0).length;
  const completenessPercent = Math.round((completedCategories / completenessData.length) * 100);

  const isEmpty = !isLoading && (schoolsQ.data?.length ?? 0) === 0 && (classesQ.data?.length ?? 0) === 0;

  const handleSeed = async () => {
    setSeeding(true);
    try {
      await seedInitialSchoolData(profile?.displayName || user?.displayName || 'Guru');
      await qc.invalidateQueries();
      notify('Data awal sekolah berhasil disiapkan.');
    } catch (err) {
      notify(err instanceof Error ? err.message : 'Gagal menyiapkan data awal.', 'error');
    } finally {
      setSeeding(false);
    }
  };

  const handleImportBskap = async () => {
    setImporting(true);
    try {
      const res = await importBskap2025Database();
      await qc.invalidateQueries();
      notify(`Database SMAN 10 Samarinda (BSKAP 046/2025) berhasil diimpor: ${res.inserted} data ditambahkan, ${res.skipped} sudah ada.`);
    } catch (err) {
      notify(err instanceof Error ? err.message : 'Gagal mengimpor database BSKAP 046/2025.', 'error');
    } finally {
      setImporting(false);
    }
  };

  if (isLoading) return <LoadingState rows={6} />;

  return (
    <div className="space-y-6">
      <PageHeader
        title={`Selamat datang, ${profile?.displayName || user?.displayName || 'Guru'}`}
        subtitle={`${activeSchool?.name ?? 'Sekolah belum diatur'} · Tahun Ajaran ${activeYear?.label ?? '-'} · Semester ${activeSemester?.name ?? '-'} · ${formatDateIndo(today)}`}
        actions={
          <>
            <Link to="/jurnal">
              <Button variant="secondary" size="sm">Isi Jurnal Hari Ini</Button>
            </Link>
            <Link to="/rencana">
              <Button size="sm">
                <Plus className="h-4 w-4" />
                Rencana Baru
              </Button>
            </Link>
          </>
        }
      />

      {isEmpty && (
        <Panel className="flex flex-col gap-4 border-blue-200 bg-blue-50/60 p-5 lg:flex-row lg:items-center lg:justify-between">
          <div>
            <h2 className="text-sm font-semibold text-slate-900">Mulai Siapkan Data Sekolah Anda</h2>
            <p className="mt-1 text-sm text-slate-600">
              Basis data akun Anda masih kosong. Impor langsung perangkat resmi Matematika SMA Negeri 10 Samarinda (BSKAP 046/H/KR/2025, TA 2026/2027), buat data contoh umum, atau isi Master Data secara manual.
            </p>
          </div>
          <div className="flex flex-wrap items-center gap-2 shrink-0">
            <Link to="/master">
              <Button variant="secondary" size="sm">Isi Manual</Button>
            </Link>
            <Button variant="secondary" size="sm" onClick={() => void handleSeed()} disabled={seeding || importing}>
              <Sparkles className="h-4 w-4" />
              {seeding ? 'Menyiapkan...' : 'Siapkan Data Contoh'}
            </Button>
            <Button size="sm" onClick={() => void handleImportBskap()} disabled={importing || seeding}>
              <Database className="h-4 w-4" />
              {importing ? 'Mengimpor...' : 'Impor Data SMAN 10 Samarinda'}
            </Button>
          </div>
        </Panel>
      )}

      {/* Primary KPI Strip */}
      <div className="grid grid-cols-2 gap-4 lg:grid-cols-4">
        <Panel className="p-4">
          <p className="text-xs font-medium text-slate-500">Jumlah Kelas &amp; Siswa</p>
          <p className="mt-2 font-mono text-2xl font-semibold tabular-nums text-slate-900">
            {classesQ.data?.length ?? 0} <span className="text-base font-normal text-slate-500">kelas</span>
          </p>
          <p className="mt-1 text-xs text-slate-600 tabular-nums">{studentsQ.data?.length ?? 0} siswa terdaftar</p>
        </Panel>
        <Panel className="p-4">
          <p className="text-xs font-medium text-slate-500">Jadwal Hari Ini ({todayDay})</p>
          <p className="mt-2 font-mono text-2xl font-semibold tabular-nums text-slate-900">
            {todaySchedules.length} <span className="text-base font-normal text-slate-500">sesi</span>
          </p>
          <p className="mt-1 text-xs text-slate-600 tabular-nums">
            {unfilledJournals} jurnal belum diisi · {pendingAttendance} presensi tertunda
          </p>
        </Panel>
        <Panel className="p-4">
          <p className="text-xs font-medium text-slate-500">Asesmen Aktif</p>
          <p className="mt-2 font-mono text-2xl font-semibold tabular-nums text-slate-900">
            {pendingAssessments} <span className="text-base font-normal text-slate-500">instrumen</span>
          </p>
          <p className="mt-1 text-xs text-slate-600 tabular-nums">
            Total {instrumentsQ.data?.length ?? 0} instrumen tercatat
          </p>
        </Panel>
        <Panel className="p-4">
          <p className="text-xs font-medium text-slate-500">Kelengkapan Perangkat</p>
          <p className="mt-2 font-mono text-2xl font-semibold tabular-nums text-blue-700">
            {completenessPercent}%
          </p>
          <p className="mt-1 text-xs text-slate-600 tabular-nums">
            {completedCategories} dari 9 kategori · {totalDevices} dokumen
          </p>
        </Panel>
      </div>

      {/* Charts Row */}
      <div className="grid gap-6 lg:grid-cols-3">
        <Panel className="p-5 lg:col-span-2">
          <div className="mb-4 flex items-center justify-between">
            <div>
              <h2 className="text-sm font-semibold text-slate-900">Progres Perangkat Pembelajaran</h2>
              <p className="text-xs text-slate-500">Jumlah dokumen aktual pada masing-masing modul di basis data</p>
            </div>
            <Link to="/laporan" className="text-xs font-medium text-blue-700 hover:underline">
              Lihat Laporan
            </Link>
          </div>
          <div className="h-64 w-full">
            <ResponsiveContainer width="100%" height="100%">
              <BarChart data={completenessData} margin={{ top: 8, right: 8, left: -16, bottom: 0 }}>
                <CartesianGrid strokeDasharray="3 3" stroke="#e2e8f0" vertical={false} />
                <XAxis dataKey="modul" tick={{ fontSize: 12, fill: '#475569' }} axisLine={{ stroke: '#cbd5e1' }} tickLine={false} />
                <YAxis allowDecimals={false} tick={{ fontSize: 12, fill: '#475569' }} axisLine={false} tickLine={false} />
                <Tooltip
                  contentStyle={{ borderRadius: 8, border: '1px solid #e2e8f0', fontSize: 12 }}
                  formatter={(v) => [`${v} dokumen`, 'Total']}
                />
                <Bar dataKey="jumlah" fill="#1d4ed8" radius={[4, 4, 0, 0]} />
              </BarChart>
            </ResponsiveContainer>
          </div>
        </Panel>

        <Panel className="p-5">
          <h2 className="text-sm font-semibold text-slate-900">Rekap Presensi Siswa</h2>
          <p className="mb-4 text-xs text-slate-500">Distribusi kehadiran seluruh catatan</p>
          <div className="h-64 w-full">
            <ResponsiveContainer width="100%" height="100%">
              <BarChart data={attendanceChartData} layout="vertical" margin={{ top: 4, right: 16, left: 10, bottom: 0 }}>
                <CartesianGrid strokeDasharray="3 3" stroke="#e2e8f0" horizontal={false} />
                <XAxis type="number" allowDecimals={false} tick={{ fontSize: 11, fill: '#475569' }} axisLine={false} tickLine={false} />
                <YAxis dataKey="name" type="category" width={68} tick={{ fontSize: 12, fill: '#334155' }} axisLine={false} tickLine={false} />
                <Tooltip contentStyle={{ borderRadius: 8, border: '1px solid #e2e8f0', fontSize: 12 }} />
                <Bar dataKey="value" radius={[0, 4, 4, 0]}>
                  {attendanceChartData.map((entry) => (
                    <Cell key={entry.name} fill={entry.color} />
                  ))}
                </Bar>
              </BarChart>
            </ResponsiveContainer>
          </div>
        </Panel>
      </div>

      {/* Bottom Row: Today Schedule & Mastery */}
      <div className="grid gap-6 lg:grid-cols-2">
        <Panel className="p-5">
          <div className="mb-4 flex items-center justify-between">
            <div>
              <h2 className="text-sm font-semibold text-slate-900">Jadwal Mengajar Hari Ini ({todayDay})</h2>
              <p className="text-xs text-slate-500">Terhubung langsung ke Jurnal Harian &amp; Daftar Hadir</p>
            </div>
            <Link to="/jadwal" className="inline-flex items-center gap-1 text-xs font-medium text-blue-700 hover:underline">
              Kelola <ArrowRight className="h-3.5 w-3.5" />
            </Link>
          </div>
          {todaySchedules.length === 0 ? (
            <p className="py-8 text-center text-sm text-slate-500">
              Tidak ada jadwal mengajar pada hari {todayDay}.
            </p>
          ) : (
            <div className="divide-y divide-slate-200">
              {todaySchedules.map((sch) => (
                <div key={sch.id} className="flex flex-col gap-2 py-3 sm:flex-row sm:items-center sm:justify-between">
                  <div>
                    <p className="text-sm font-medium text-slate-900">
                      {subjectMap.get(sch.subjectId) ?? 'Mata Pelajaran'} · Kelas {classMap.get(sch.classId) ?? '-'}
                    </p>
                    <p className="font-mono text-xs text-slate-500 tabular-nums">
                      {sch.startTime}–{sch.endTime} WIB · {sch.room || 'Ruang belum diisi'}
                    </p>
                  </div>
                  <div className="flex items-center gap-2">
                    <Link to="/presensi" className="text-xs font-medium text-blue-700 hover:underline">Presensi</Link>
                    <span className="text-slate-300" aria-hidden="true">·</span>
                    <Link to="/jurnal" className="text-xs font-medium text-blue-700 hover:underline">Jurnal</Link>
                  </div>
                </div>
              ))}
            </div>
          )}
        </Panel>

        <Panel className="p-5">
          <div className="mb-4 flex items-center justify-between">
            <div>
              <h2 className="text-sm font-semibold text-slate-900">Ketercapaian Tujuan Pembelajaran (KKTP)</h2>
              <p className="text-xs text-slate-500">Hasil evaluasi ketercapaian siswa berdasarkan ambang per TP</p>
            </div>
            <Link to="/kktp" className="inline-flex items-center gap-1 text-xs font-medium text-blue-700 hover:underline">
              Lihat KKTP <ArrowRight className="h-3.5 w-3.5" />
            </Link>
          </div>
          {(masteryQ.data?.length ?? 0) === 0 ? (
            <p className="py-8 text-center text-sm text-slate-500">
              Belum ada evaluasi KKTP yang tercatat. Input hasil asesmen lalu jalankan evaluasi KKTP.
            </p>
          ) : (
            <div className="h-52 w-full">
              <ResponsiveContainer width="100%" height="100%">
                <BarChart data={masteryChartData} margin={{ top: 8, right: 8, left: -16, bottom: 0 }}>
                  <CartesianGrid strokeDasharray="3 3" stroke="#e2e8f0" vertical={false} />
                  <XAxis dataKey="name" tick={{ fontSize: 12, fill: '#475569' }} axisLine={{ stroke: '#cbd5e1' }} tickLine={false} />
                  <YAxis allowDecimals={false} tick={{ fontSize: 12, fill: '#475569' }} axisLine={false} tickLine={false} />
                  <Tooltip contentStyle={{ borderRadius: 8, border: '1px solid #e2e8f0', fontSize: 12 }} />
                  <Bar dataKey="value" radius={[4, 4, 0, 0]}>
                    {masteryChartData.map((entry) => (
                      <Cell key={entry.name} fill={entry.color} />
                    ))}
                  </Bar>
                </BarChart>
              </ResponsiveContainer>
            </div>
          )}
        </Panel>
      </div>
    </div>
  );
}
