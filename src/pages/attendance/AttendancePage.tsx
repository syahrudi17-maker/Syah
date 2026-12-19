import { useEffect, useMemo, useState } from 'react';
import { useQueryClient } from '@tanstack/react-query';
import { CheckCheck, Download, Save } from 'lucide-react';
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
import { todayIsoJakarta } from '../../utils/format.ts';
import type { AttendanceStatus } from '../../types/index.ts';

type Tab = 'input' | 'rekap_bulanan' | 'rekap_semester';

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

  const classStudents = useMemo(
    () => (studentsQ.data ?? []).filter((s) => s.classId === classId && s.status === 'aktif').sort((a, b) => a.fullName.localeCompare(b.fullName)),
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

  useEffect(() => {
    const next: Record<string, { status: AttendanceStatus; notes: string }> = {};
    for (const st of classStudents) {
      const ex = existingByStudent.get(st.id);
      next[st.id] = { status: ex?.status ?? 'hadir', notes: ex?.notes ?? '' };
    }
    setDraft(next);
  }, [classStudents, existingByStudent]);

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
      notify(`Presensi ${records.length} siswa berhasil disimpan.`);
    } catch (err) {
      notify(err instanceof Error ? err.message : 'Gagal menyimpan presensi.', 'error');
    } finally {
      setSaving(false);
    }
  };

  const classMap = new Map((classesQ.data ?? []).map((c) => [c.id, c.name]));
  const subjectMap = new Map((subjectsQ.data ?? []).map((s) => [s.id, s.name]));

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
        title="Daftar Hadir Siswa"
        subtitle="Pilih kelas, mata pelajaran, dan tanggal untuk mencatat presensi otomatis serta mengekspor rekap bulanan/semester."
        actions={
          <>
            <Button variant="secondary" size="sm" onClick={() => handleExport('xlsx')}><Download className="h-4 w-4" /> Excel</Button>
            <Button variant="secondary" size="sm" onClick={() => handleExport('pdf')}><Download className="h-4 w-4" /> PDF</Button>
          </>
        }
      />

      <div className="flex flex-wrap items-center justify-between gap-3">
        <div className="flex items-center gap-1 rounded-lg bg-slate-100 p-1">
          {([
            ['input', 'Input Harian'],
            ['rekap_bulanan', 'Rekap Bulanan'],
            ['rekap_semester', 'Rekap Semester'],
          ] as Array<[Tab, string]>).map(([k, l]) => (
            <button key={k} type="button" onClick={() => setTab(k)} className={`rounded-md px-3 py-1.5 text-xs font-medium whitespace-nowrap ${tab === k ? 'bg-white text-slate-900 shadow-sm' : 'text-slate-600 hover:text-slate-900'}`}>
              {l}
            </button>
          ))}
        </div>
      </div>

      <Panel className="p-4">
        <div className="grid gap-3 sm:grid-cols-3">
          <Field label="Kelas">
            <select className={selectCls} value={classId} onChange={(e) => setClassId(e.target.value)}>
              {(classesQ.data ?? []).map((c) => <option key={c.id} value={c.id}>{c.name}</option>)}
            </select>
          </Field>
          <Field label="Mata Pelajaran">
            <select className={selectCls} value={subjectId} onChange={(e) => setSubjectId(e.target.value)}>
              {(subjectsQ.data ?? []).map((s) => <option key={s.id} value={s.id}>{s.name}</option>)}
            </select>
          </Field>
          {tab === 'input' ? (
            <Field label="Tanggal Pertemuan">
              <input type="date" className={inputCls} value={date} onChange={(e) => setDate(e.target.value)} />
            </Field>
          ) : tab === 'rekap_bulanan' ? (
            <Field label="Bulan">
              <input type="month" className={inputCls} value={monthFilter} onChange={(e) => setMonthFilter(e.target.value)} />
            </Field>
          ) : (
            <Field label="Periode"><input className={inputCls} disabled value="Seluruh Semester Aktif" /></Field>
          )}
        </div>
      </Panel>

      {studentsQ.isLoading || attendancesQ.isLoading ? (
        <LoadingState />
      ) : classStudents.length === 0 ? (
        <EmptyState title="Belum ada siswa aktif di kelas ini" description="Tambahkan data siswa pada halaman Master Data terlebih dahulu." />
      ) : tab === 'input' ? (
        <Panel className="overflow-hidden">
          <div className="flex flex-wrap items-center justify-between gap-2 border-b border-slate-200 px-4 py-3">
            <span className="text-xs font-medium text-slate-600 tabular-nums">{classStudents.length} siswa aktif</span>
            <div className="flex items-center gap-2">
              <Button variant="secondary" size="sm" onClick={handleMarkAllPresent}><CheckCheck className="h-4 w-4" /> Semua Hadir</Button>
              <Button size="sm" onClick={() => void handleSave()} disabled={saving}><Save className="h-4 w-4" /> {saving ? 'Menyimpan...' : 'Simpan Presensi'}</Button>
            </div>
          </div>
          <div className="overflow-x-auto">
            <table className="w-full text-left text-sm">
              <thead className="border-b border-slate-200 bg-slate-50 text-xs text-slate-600">
                <tr><th className="px-4 py-2.5">No</th><th className="px-4 py-2.5">NIS</th><th className="px-4 py-2.5">Nama Siswa</th><th className="px-4 py-2.5">Status Kehadiran</th><th className="px-4 py-2.5">Keterangan</th></tr>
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
