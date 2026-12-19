import { useEffect, useMemo, useState } from 'react';
import { Link } from 'react-router-dom';
import { useQueryClient } from '@tanstack/react-query';
import { CalendarCheck, CheckCheck, Download, History, Save, Users } from 'lucide-react';
import {
  useClasses,
  useStudentAttendances,
  useStudents,
  useSubjects,
} from '../../hooks/useSchoolData.ts';
import { useToast } from '../../contexts/ToastContext.tsx';
import { batchUpsertAttendance } from '../../services/firestoreService.ts';
import {
  Button,
  EmptyState,
  Field,
  LoadingState,
  PageHeader,
  Panel,
  inputCls,
  selectCls,
} from '../../components/ui/Primitives.tsx';
import { exportToExcel, exportToPdf } from '../../utils/export.ts';
import { formatDateIndo, todayIsoJakarta } from '../../utils/format.ts';
import type { AttendanceStatus } from '../../types/index.ts';

type Tab = 'input' | 'riwayat' | 'rekap_bulanan' | 'rekap_semester';

export function AttendancePage() {
  const { notify } = useToast();
  const qc = useQueryClient();

  const classesQ = useClasses();
  const subjectsQ = useSubjects();
  const studentsQ = useStudents();
  const attendancesQ = useStudentAttendances();

  const [tab, setTab] = useState<Tab>('input');
  const [classId, setClassId] = useState('');
  const [subjectId, setSubjectId] = useState('');
  const [date, setDate] = useState(todayIsoJakarta());
  const [monthFilter, setMonthFilter] = useState(todayIsoJakarta().slice(0, 7));
  const [draft, setDraft] = useState<Record<string, { status: AttendanceStatus; notes: string }>>({});
  const [saving, setSaving] = useState(false);

  useEffect(() => {
    if (!classId && classesQ.data?.length) setClassId(classesQ.data[0].id);
    if (!subjectId && subjectsQ.data?.length) setSubjectId(subjectsQ.data[0].id);
  }, [classesQ.data, subjectsQ.data, classId, subjectId]);

  const studentCountByClass = useMemo(() => {
    const map = new Map<string, number>();
    for (const s of studentsQ.data ?? []) {
      if (s.status === 'aktif') {
        map.set(s.classId, (map.get(s.classId) ?? 0) + 1);
      }
    }
    return map;
  }, [studentsQ.data]);

  const classStudents = useMemo(
    () =>
      (studentsQ.data ?? [])
        .filter((s) => s.classId === classId && s.status === 'aktif')
        .sort((a, b) => a.fullName.localeCompare(b.fullName)),
    [studentsQ.data, classId]
  );

  const existingByStudent = useMemo(() => {
    const map = new Map<string, { id: string; status: AttendanceStatus; notes: string }>();
    for (const a of attendancesQ.data ?? []) {
      if (a.classId === classId && a.subjectId === subjectId && a.attendanceDate === date) {
        map.set(a.studentId, { id: a.id, status: a.status, notes: a.notes || '' });
      }
    }
    return map;
  }, [attendancesQ.data, classId, subjectId, date]);

  const isDateAlreadySaved = existingByStudent.size > 0;

  useEffect(() => {
    const next: Record<string, { status: AttendanceStatus; notes: string }> = {};
    for (const st of classStudents) {
      const ex = existingByStudent.get(st.id);
      next[st.id] = { status: ex?.status ?? 'hadir', notes: ex?.notes ?? '' };
    }
    setDraft(next);
  }, [classStudents, existingByStudent]);

  const dailySummary = useMemo(() => {
    const summary = { hadir: 0, sakit: 0, izin: 0, terlambat: 0, alpa: 0 };
    for (const st of classStudents) {
      const s = draft[st.id]?.status ?? 'hadir';
      summary[s] += 1;
    }
    return summary;
  }, [classStudents, draft]);

  const handleMarkAllPresent = () => {
    const next: Record<string, { status: AttendanceStatus; notes: string }> = {};
    for (const st of classStudents) {
      next[st.id] = { status: 'hadir', notes: draft[st.id]?.notes ?? '' };
    }
    setDraft(next);
  };

  const handleSave = async () => {
    if (!classId || !subjectId || classStudents.length === 0) return;
    setSaving(true);
    try {
      const records = classStudents.map((st) => {
        const ex = existingByStudent.get(st.id);
        const key = ex?.id ?? `att_${classId}_${subjectId}_${date}_${st.id}`.replace(/[^a-zA-Z0-9_-]/g, '_').slice(0, 120);
        return {
          id: key,
          classId,
          subjectId,
          studentId: st.id,
          attendanceDate: date,
          status: draft[st.id]?.status ?? 'hadir',
          notes: draft[st.id]?.notes ?? '',
          existing: Boolean(ex),
        };
      });
      await batchUpsertAttendance(records);
      await qc.invalidateQueries({ queryKey: ['student_attendances'] });
      await qc.invalidateQueries({ queryKey: ['activity_logs'] });
      notify(`Presensi harian ${records.length} siswa (${formatDateIndo(date)}) berhasil disimpan.`);
    } catch (err) {
      notify(err instanceof Error ? err.message : 'Gagal menyimpan presensi.', 'error');
    } finally {
      setSaving(false);
    }
  };

  const classMap = new Map((classesQ.data ?? []).map((c) => [c.id, c.name]));
  const subjectMap = new Map((subjectsQ.data ?? []).map((s) => [s.id, s.name]));

  const historyRows = useMemo(() => {
    const grouped = new Map<
      string,
      {
        key: string;
        date: string;
        classId: string;
        subjectId: string;
        h: number;
        s: number;
        i: number;
        t: number;
        a: number;
        total: number;
      }
    >();
    for (const row of attendancesQ.data ?? []) {
      const key = `${row.attendanceDate}__${row.classId}__${row.subjectId}`;
      const cur = grouped.get(key) ?? {
        key,
        date: row.attendanceDate,
        classId: row.classId,
        subjectId: row.subjectId,
        h: 0,
        s: 0,
        i: 0,
        t: 0,
        a: 0,
        total: 0,
      };
      if (row.status === 'hadir') cur.h += 1;
      else if (row.status === 'sakit') cur.s += 1;
      else if (row.status === 'izin') cur.i += 1;
      else if (row.status === 'terlambat') cur.t += 1;
      else if (row.status === 'alpa') cur.a += 1;
      cur.total += 1;
      grouped.set(key, cur);
    }
    return [...grouped.values()].sort((a, b) => b.date.localeCompare(a.date));
  }, [attendancesQ.data]);

  const recapRows = useMemo(() => {
    const relevant = (attendancesQ.data ?? []).filter((a) => {
      if (classId && a.classId !== classId) return false;
      if (subjectId && a.subjectId !== subjectId) return false;
      if (tab === 'rekap_bulanan' && !a.attendanceDate.startsWith(monthFilter)) return false;
      return true;
    });
    return classStudents.map((st) => {
      const mine = relevant.filter((r) => r.studentId === st.id);
      const count = (status: AttendanceStatus) => mine.filter((m) => m.status === status).length;
      const h = count('hadir');
      const s = count('sakit');
      const i = count('izin');
      const a = count('alpa');
      const t = count('terlambat');
      const total = mine.length;
      const pct = total > 0 ? Math.round(((h + t) / total) * 100) : 0;
      return { student: st, h, s, i, a, t, total, pct };
    });
  }, [attendancesQ.data, classId, subjectId, tab, monthFilter, classStudents]);

  const handleExport = (format: 'pdf' | 'xlsx') => {
    if (tab === 'input') {
      const cfg = {
        title: `Daftar Hadir Harian — ${formatDateIndo(date)}`,
        subtitle: `Kelas ${classMap.get(classId) ?? '-'} · ${subjectMap.get(subjectId) ?? '-'}`,
        fileName: `presensi-harian-${classMap.get(classId) ?? 'kelas'}-${date}`,
        columns: ['No', 'NIS', 'Nama Siswa', 'Status', 'Keterangan'],
        rows: classStudents.map((st, idx) => [
          idx + 1,
          st.nis,
          st.fullName,
          (draft[st.id]?.status ?? 'hadir').toUpperCase(),
          draft[st.id]?.notes ?? '',
        ]),
      };
      if (format === 'pdf') exportToPdf(cfg);
      else exportToExcel(cfg);
      return;
    }

    if (tab === 'riwayat') {
      const cfg = {
        title: 'Riwayat Presensi Harian',
        subtitle: 'Rekaman seluruh sesi presensi yang sudah disimpan',
        fileName: 'riwayat-presensi-harian',
        columns: ['Tanggal', 'Kelas', 'Mata Pelajaran', 'Hadir', 'Sakit', 'Izin', 'Terlambat', 'Alpa', 'Total'],
        rows: historyRows.map((r) => [
          r.date,
          classMap.get(r.classId) ?? '-',
          subjectMap.get(r.subjectId) ?? '-',
          r.h,
          r.s,
          r.i,
          r.t,
          r.a,
          r.total,
        ]),
      };
      if (format === 'pdf') exportToPdf(cfg);
      else exportToExcel(cfg);
      return;
    }

    const title = tab === 'rekap_bulanan' ? `Rekap Presensi Bulanan (${monthFilter})` : 'Rekap Presensi Semester';
    const cfg = {
      title,
      subtitle: `Kelas ${classMap.get(classId) ?? '-'} · ${subjectMap.get(subjectId) ?? '-'}`,
      fileName: `rekap-presensi-${classMap.get(classId) ?? 'kelas'}`,
      columns: ['NIS', 'Nama Siswa', 'Hadir', 'Sakit', 'Izin', 'Terlambat', 'Alpa', 'Total', '% Hadir'],
      rows: recapRows.map((r) => [r.student.nis, r.student.fullName, r.h, r.s, r.i, r.t, r.a, r.total, `${r.pct}%`]),
    };
    if (format === 'pdf') exportToPdf(cfg);
    else exportToExcel(cfg);
  };

  return (
    <div className="space-y-5">
      <PageHeader
        title="Presensi Harian & Daftar Hadir Siswa"
        subtitle="Catat kehadiran harian siswa per kelas dan mata pelajaran, lihat riwayat pertemuan, dan ekspor rekap bulanan/semester."
        actions={
          <>
            <Button variant="secondary" size="sm" onClick={() => handleExport('xlsx')}>
              <Download className="h-4 w-4" /> Excel
            </Button>
            <Button variant="secondary" size="sm" onClick={() => handleExport('pdf')}>
              <Download className="h-4 w-4" /> PDF
            </Button>
          </>
        }
      />

      <div className="flex flex-wrap items-center justify-between gap-3">
        <div className="flex flex-wrap items-center gap-1 rounded-lg bg-slate-100 p-1">
          {([
            ['input', 'Input Presensi Harian'],
            ['riwayat', `Riwayat Harian (${historyRows.length})`],
            ['rekap_bulanan', 'Rekap Bulanan'],
            ['rekap_semester', 'Rekap Semester'],
          ] as Array<[Tab, string]>).map(([k, l]) => (
            <button
              key={k}
              type="button"
              onClick={() => setTab(k)}
              className={`rounded-md px-3 py-1.5 text-xs font-medium whitespace-nowrap ${
                tab === k ? 'bg-white text-slate-900 shadow-sm' : 'text-slate-600 hover:text-slate-900'
              }`}
            >
              {l}
            </button>
          ))}
        </div>
      </div>

      {tab !== 'riwayat' && (
        <Panel className="p-4">
          <div className="grid gap-3 sm:grid-cols-3">
            <Field label="Kelas">
              <select className={selectCls} value={classId} onChange={(e) => setClassId(e.target.value)}>
                {(classesQ.data ?? []).map((c) => (
                  <option key={c.id} value={c.id}>
                    {c.name} ({studentCountByClass.get(c.id) ?? 0} siswa)
                  </option>
                ))}
              </select>
            </Field>
            <Field label="Mata Pelajaran">
              <select className={selectCls} value={subjectId} onChange={(e) => setSubjectId(e.target.value)}>
                {(subjectsQ.data ?? []).map((s) => (
                  <option key={s.id} value={s.id}>{s.name}</option>
                ))}
              </select>
            </Field>
            {tab === 'input' ? (
              <Field label="Tanggal Pertemuan">
                <div className="flex items-center gap-2">
                  <input type="date" className={inputCls} value={date} onChange={(e) => setDate(e.target.value)} />
                  <Button variant="secondary" size="sm" onClick={() => setDate(todayIsoJakarta())}>
                    Hari Ini
                  </Button>
                </div>
              </Field>
            ) : tab === 'rekap_bulanan' ? (
              <Field label="Bulan">
                <input type="month" className={inputCls} value={monthFilter} onChange={(e) => setMonthFilter(e.target.value)} />
              </Field>
            ) : (
              <Field label="Periode">
                <input className={inputCls} disabled value="Seluruh Semester Aktif" />
              </Field>
            )}
          </div>
        </Panel>
      )}

      {studentsQ.isLoading || attendancesQ.isLoading ? (
        <LoadingState />
      ) : tab === 'riwayat' ? (
        historyRows.length === 0 ? (
          <EmptyState
            title="Belum ada riwayat presensi harian"
            description="Simpan presensi pertama Anda pada tab Input Presensi Harian."
            action={
              <Button size="sm" onClick={() => setTab('input')}>
                <CalendarCheck className="h-4 w-4" /> Mulai Presensi Hari Ini
              </Button>
            }
          />
        ) : (
          <Panel className="overflow-hidden">
            <div className="overflow-x-auto">
              <table className="w-full text-left text-sm">
                <thead className="border-b border-slate-200 bg-slate-50 text-xs text-slate-600">
                  <tr>
                    <th className="px-4 py-2.5">Tanggal</th>
                    <th className="px-4 py-2.5">Kelas</th>
                    <th className="px-4 py-2.5">Mata Pelajaran</th>
                    <th className="px-4 py-2.5 text-right">H</th>
                    <th className="px-4 py-2.5 text-right">S</th>
                    <th className="px-4 py-2.5 text-right">I</th>
                    <th className="px-4 py-2.5 text-right">T</th>
                    <th className="px-4 py-2.5 text-right">A</th>
                    <th className="px-4 py-2.5 text-right">Aksi</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-200">
                  {historyRows.map((r) => (
                    <tr key={r.key} className="hover:bg-slate-50">
                      <td className="px-4 py-2.5 font-medium text-slate-900 whitespace-nowrap">{formatDateIndo(r.date)}</td>
                      <td className="px-4 py-2.5">{classMap.get(r.classId) ?? '-'}</td>
                      <td className="px-4 py-2.5 text-slate-600">{subjectMap.get(r.subjectId) ?? '-'}</td>
                      <td className="px-4 py-2.5 text-right font-mono tabular-nums text-emerald-700">{r.h}</td>
                      <td className="px-4 py-2.5 text-right font-mono tabular-nums text-amber-700">{r.s}</td>
                      <td className="px-4 py-2.5 text-right font-mono tabular-nums text-blue-700">{r.i}</td>
                      <td className="px-4 py-2.5 text-right font-mono tabular-nums text-slate-600">{r.t}</td>
                      <td className="px-4 py-2.5 text-right font-mono tabular-nums text-rose-700">{r.a}</td>
                      <td className="px-4 py-2.5 text-right">
                        <Button
                          variant="secondary"
                          size="sm"
                          onClick={() => {
                            setClassId(r.classId);
                            setSubjectId(r.subjectId);
                            setDate(r.date);
                            setTab('input');
                          }}
                        >
                          <History className="h-3.5 w-3.5" /> Buka / Ubah
                        </Button>
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          </Panel>
        )
      ) : classStudents.length === 0 ? (
        <EmptyState
          title="Belum ada siswa aktif di kelas ini"
          description="Tambahkan atau impor data siswa melalui Excel pada halaman Master Data → Siswa terlebih dahulu agar dapat melakukan presensi harian."
          action={
            <Link
              to="/master"
              className="inline-flex items-center gap-1.5 rounded-md bg-blue-700 px-3.5 py-2 text-xs font-medium text-white hover:bg-blue-800"
            >
              <Users className="h-4 w-4" /> Buka Master Data Siswa
            </Link>
          }
        />
      ) : tab === 'input' ? (
        <Panel className="overflow-hidden">
          <div className="flex flex-col gap-3 border-b border-slate-200 px-4 py-3 sm:flex-row sm:items-center sm:justify-between">
            <div className="flex flex-wrap items-center gap-x-4 gap-y-1 text-xs tabular-nums">
              <span className="font-medium text-slate-900">{formatDateIndo(date)}</span>
              <span className={isDateAlreadySaved ? 'font-medium text-emerald-700' : 'text-amber-700'}>
                {isDateAlreadySaved ? 'Sudah tersimpan' : 'Belum disimpan'}
              </span>
              <span className="text-emerald-700">H: <strong>{dailySummary.hadir}</strong></span>
              <span className="text-amber-700">S: <strong>{dailySummary.sakit}</strong></span>
              <span className="text-blue-700">I: <strong>{dailySummary.izin}</strong></span>
              <span className="text-slate-600">T: <strong>{dailySummary.terlambat}</strong></span>
              <span className="text-rose-700">A: <strong>{dailySummary.alpa}</strong></span>
            </div>
            <div className="flex items-center gap-2">
              <Button variant="secondary" size="sm" onClick={handleMarkAllPresent}>
                <CheckCheck className="h-4 w-4" /> Semua Hadir
              </Button>
              <Button size="sm" onClick={() => void handleSave()} disabled={saving}>
                <Save className="h-4 w-4" /> {saving ? 'Menyimpan...' : 'Simpan Presensi'}
              </Button>
            </div>
          </div>
          <div className="overflow-x-auto">
            <table className="w-full text-left text-sm">
              <thead className="border-b border-slate-200 bg-slate-50 text-xs text-slate-600">
                <tr>
                  <th className="px-4 py-2.5">No</th>
                  <th className="px-4 py-2.5">NIS</th>
                  <th className="px-4 py-2.5">Nama Siswa</th>
                  <th className="px-4 py-2.5">Status Kehadiran</th>
                  <th className="px-4 py-2.5">Keterangan</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-200">
                {classStudents.map((st, idx) => {
                  const row = draft[st.id] ?? { status: 'hadir' as AttendanceStatus, notes: '' };
                  return (
                    <tr key={st.id} className="hover:bg-slate-50">
                      <td className="px-4 py-2.5 font-mono text-xs tabular-nums text-slate-500">{idx + 1}</td>
                      <td className="px-4 py-2.5 font-mono text-xs tabular-nums">{st.nis}</td>
                      <td className="px-4 py-2.5 font-medium text-slate-900">{st.fullName}</td>
                      <td className="px-4 py-2.5">
                        <div className="flex flex-wrap gap-1">
                          {(['hadir', 'sakit', 'izin', 'terlambat', 'alpa'] as AttendanceStatus[]).map((s) => (
                            <button
                              key={s}
                              type="button"
                              onClick={() => setDraft({ ...draft, [st.id]: { ...row, status: s } })}
                              className={`rounded px-2.5 py-1 text-xs font-medium capitalize transition-colors ${
                                row.status === s
                                  ? s === 'hadir'
                                    ? 'bg-emerald-700 text-white'
                                    : s === 'alpa'
                                    ? 'bg-rose-700 text-white'
                                    : s === 'sakit'
                                    ? 'bg-amber-600 text-white'
                                    : 'bg-blue-700 text-white'
                                  : 'bg-slate-100 text-slate-600 hover:bg-slate-200'
                              }`}
                            >
                              {s}
                            </button>
                          ))}
                        </div>
                      </td>
                      <td className="px-4 py-2.5">
                        <input
                          className="w-full min-w-[160px] rounded border border-slate-300 px-2 py-1 text-xs focus:border-blue-600 focus:outline-none"
                          placeholder="Catatan opsional"
                          value={row.notes}
                          onChange={(e) => setDraft({ ...draft, [st.id]: { ...row, notes: e.target.value } })}
                        />
                      </td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>
        </Panel>
      ) : (
        <Panel className="overflow-hidden">
          <div className="overflow-x-auto">
            <table className="w-full text-left text-sm">
              <thead className="border-b border-slate-200 bg-slate-50 text-xs text-slate-600">
                <tr>
                  <th className="px-4 py-2.5">NIS</th>
                  <th className="px-4 py-2.5">Nama Siswa</th>
                  <th className="px-4 py-2.5 text-right">Hadir</th>
                  <th className="px-4 py-2.5 text-right">Sakit</th>
                  <th className="px-4 py-2.5 text-right">Izin</th>
                  <th className="px-4 py-2.5 text-right">Terlambat</th>
                  <th className="px-4 py-2.5 text-right">Alpa</th>
                  <th className="px-4 py-2.5 text-right">% Kehadiran</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-200">
                {recapRows.map((r) => (
                  <tr key={r.student.id} className="hover:bg-slate-50">
                    <td className="px-4 py-2.5 font-mono text-xs tabular-nums">{r.student.nis}</td>
                    <td className="px-4 py-2.5 font-medium text-slate-900">{r.student.fullName}</td>
                    <td className="px-4 py-2.5 text-right font-mono tabular-nums text-emerald-700">{r.h}</td>
                    <td className="px-4 py-2.5 text-right font-mono tabular-nums text-amber-700">{r.s}</td>
                    <td className="px-4 py-2.5 text-right font-mono tabular-nums text-blue-700">{r.i}</td>
                    <td className="px-4 py-2.5 text-right font-mono tabular-nums text-slate-600">{r.t}</td>
                    <td className="px-4 py-2.5 text-right font-mono tabular-nums text-rose-700">{r.a}</td>
                    <td className="px-4 py-2.5 text-right font-mono font-medium tabular-nums">{r.pct}%</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </Panel>
      )}
    </div>
  );
}
