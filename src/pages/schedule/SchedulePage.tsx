import { useState } from 'react';
import { AlertTriangle, CalendarPlus, Pencil, Plus, Trash2 } from 'lucide-react';
import {
  useAcademicYears,
  useClasses,
  useCrudMutations,
  useLearningPlans,
  useSubjects,
  useTeachingSchedules,
  useTeachingSessions,
} from '../../hooks/useSchoolData.ts';
import { useAuth } from '../../contexts/AuthContext.tsx';
import { useToast } from '../../contexts/ToastContext.tsx';
import {
  Button,
  ConfirmModal,
  EmptyState,
  Field,
  LoadingState,
  Modal,
  PageHeader,
  Panel,
  StatusText,
  inputCls,
  selectCls,
} from '../../components/ui/Primitives.tsx';
import { DAYS_OF_WEEK, currentDayNameJakarta, formatDateIndo, timesOverlap, todayIsoJakarta } from '../../utils/format.ts';
import type { TeachingSchedule } from '../../types/index.ts';

export function SchedulePage() {
  const { profile, user } = useAuth();
  const { notify } = useToast();
  const [view, setView] = useState<'mingguan' | 'harian' | 'pertemuan'>('mingguan');

  const yearsQ = useAcademicYears();
  const subjectsQ = useSubjects();
  const classesQ = useClasses();
  const plansQ = useLearningPlans();
  const schedulesQ = useTeachingSchedules();
  const sessionsQ = useTeachingSessions();

  const schMut = useCrudMutations('teaching_schedules', 'Jadwal Mengajar');
  const sesMut = useCrudMutations('teaching_sessions', 'Pertemuan Aktual');

  const [modalOpen, setModalOpen] = useState(false);
  const [editId, setEditId] = useState<string | null>(null);
  const [form, setForm] = useState<Record<string, string>>({});
  const [sessionModal, setSessionModal] = useState<TeachingSchedule | null>(null);
  const [sessionForm, setSessionForm] = useState({ sessionDate: todayIsoJakarta(), learningPlanId: '', topic: '', meetingNumber: 1 });
  const [confirmDel, setConfirmDel] = useState<TeachingSchedule | null>(null);

  const subjectMap = new Map((subjectsQ.data ?? []).map((s) => [s.id, s.name]));
  const classMap = new Map((classesQ.data ?? []).map((c) => [c.id, c.name]));

  const conflicts = (schedulesQ.data ?? []).filter((a, i, arr) =>
    arr.some((b, j) => i !== j && a.dayOfWeek === b.dayOfWeek && timesOverlap(a.startTime, a.endTime, b.startTime, b.endTime))
  );
  const conflictIds = new Set(conflicts.map((c) => c.id));

  const openCreate = () => {
    setEditId(null);
    setForm({
      subjectId: subjectsQ.data?.[0]?.id || '',
      classId: classesQ.data?.[0]?.id || '',
      teacherName: profile?.displayName || user?.displayName || '',
      dayOfWeek: currentDayNameJakarta(),
      startTime: '07:30',
      endTime: '09:00',
      room: '',
      academicYearId: yearsQ.data?.[0]?.id || '',
      semester: 'Ganjil',
      notes: '',
    });
    setModalOpen(true);
  };

  const handleSave = async (e: React.FormEvent) => {
    e.preventDefault();
    if (form.startTime >= form.endTime) {
      notify('Jam selesai harus lebih akhir dari jam mulai.', 'error');
      return;
    }
    const overlapping = (schedulesQ.data ?? []).find(
      (s) => s.id !== editId && s.dayOfWeek === form.dayOfWeek && timesOverlap(form.startTime, form.endTime, s.startTime, s.endTime)
    );
    if (overlapping) {
      notify(`Terdeteksi benturan jadwal dengan ${subjectMap.get(overlapping.subjectId) ?? 'jadwal lain'} (${overlapping.startTime}–${overlapping.endTime}).`, 'error');
      return;
    }
    try {
      if (editId) {
        await schMut.update.mutateAsync({ id: editId, data: form, detail: `Memperbarui jadwal ${form.dayOfWeek} ${form.startTime}` });
        notify('Jadwal berhasil diperbarui.');
      } else {
        await schMut.create.mutateAsync({ data: form, detail: `Menambah jadwal ${form.dayOfWeek} ${form.startTime}` });
        notify('Jadwal berhasil ditambahkan.');
      }
      setModalOpen(false);
    } catch (err) {
      notify(err instanceof Error ? err.message : 'Gagal menyimpan jadwal.', 'error');
    }
  };

  const handleCreateSession = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!sessionModal) return;
    try {
      await sesMut.create.mutateAsync({
        data: {
          scheduleId: sessionModal.id,
          subjectId: sessionModal.subjectId,
          classId: sessionModal.classId,
          learningPlanId: sessionForm.learningPlanId || '',
          sessionDate: sessionForm.sessionDate,
          startTime: sessionModal.startTime,
          endTime: sessionModal.endTime,
          meetingNumber: Number(sessionForm.meetingNumber || 1),
          topic: sessionForm.topic,
          status: 'terjadwal',
        },
        detail: `Membuat pertemuan aktual tanggal ${sessionForm.sessionDate}`,
      });
      notify('Pertemuan aktual berhasil dibuat.');
      setSessionModal(null);
    } catch (err) {
      notify(err instanceof Error ? err.message : 'Gagal membuat pertemuan.', 'error');
    }
  };

  const todayDay = currentDayNameJakarta();
  const todayList = (schedulesQ.data ?? []).filter((s) => s.dayOfWeek === todayDay).sort((a, b) => a.startTime.localeCompare(b.startTime));

  return (
    <div className="space-y-5">
      <PageHeader
        title="Jadwal Mengajar"
        subtitle="Atur jadwal mingguan dengan deteksi benturan otomatis dan buat pertemuan aktual untuk jurnal & presensi."
        actions={<Button size="sm" onClick={openCreate}><Plus className="h-4 w-4" /> Tambah Jadwal</Button>}
      />

      {conflicts.length > 0 && (
        <div className="flex items-start gap-2 rounded-lg border border-amber-200 bg-amber-50 px-4 py-3 text-sm text-amber-900">
          <AlertTriangle className="mt-0.5 h-4 w-4 shrink-0 text-amber-600" />
          <span>Terdeteksi {conflicts.length} slot jadwal yang saling berbenturan waktu. Mohon perbarui jam mengajar.</span>
        </div>
      )}

      <div className="flex items-center gap-1 rounded-lg bg-slate-100 p-1 w-fit">
        {([
          ['mingguan', 'Kalender Mingguan'],
          ['harian', `Agenda Hari Ini (${todayDay})`],
          ['pertemuan', `Pertemuan Aktual (${sessionsQ.data?.length ?? 0})`],
        ] as const).map(([k, l]) => (
          <button
            key={k}
            type="button"
            onClick={() => setView(k)}
            className={`rounded-md px-3 py-1.5 text-xs font-medium whitespace-nowrap ${view === k ? 'bg-white text-slate-900 shadow-sm' : 'text-slate-600 hover:text-slate-900'}`}
          >
            {l}
          </button>
        ))}
      </div>

      {schedulesQ.isLoading ? (
        <LoadingState />
      ) : view === 'mingguan' ? (
        (schedulesQ.data?.length ?? 0) === 0 ? (
          <EmptyState title="Belum ada jadwal mengajar" description="Tambahkan jadwal berdasarkan hari, jam, kelas, dan mata pelajaran." action={<Button size="sm" onClick={openCreate}><Plus className="h-4 w-4" /> Tambah Jadwal</Button>} />
        ) : (
          <div className="grid gap-4 md:grid-cols-2 xl:grid-cols-3">
            {DAYS_OF_WEEK.map((day) => {
              const items = (schedulesQ.data ?? []).filter((s) => s.dayOfWeek === day).sort((a, b) => a.startTime.localeCompare(b.startTime));
              return (
                <Panel key={day} className="flex flex-col">
                  <div className="flex items-center justify-between border-b border-slate-200 bg-slate-50 px-4 py-2.5">
                    <h3 className="text-sm font-semibold text-slate-900">{day}</h3>
                    <span className="font-mono text-xs text-slate-500 tabular-nums">{items.length} sesi</span>
                  </div>
                  <div className="flex-1 divide-y divide-slate-200 p-3">
                    {items.length === 0 ? (
                      <p className="py-4 text-center text-xs text-slate-400">Tidak ada jadwal</p>
                    ) : (
                      items.map((sch) => (
                        <div key={sch.id} className="py-2.5 first:pt-1 last:pb-1">
                          <div className="flex items-start justify-between gap-2">
                            <div>
                              <p className="font-mono text-xs font-medium text-blue-700 tabular-nums">
                                {sch.startTime}–{sch.endTime} WIB
                                {conflictIds.has(sch.id) && <span className="ml-2 text-rose-700">Benturan</span>}
                              </p>
                              <p className="mt-0.5 text-sm font-medium text-slate-900">{subjectMap.get(sch.subjectId) ?? '-'}</p>
                              <p className="text-xs text-slate-500">Kelas {classMap.get(sch.classId) ?? '-'} · {sch.room || 'Ruang -'}</p>
                            </div>
                            <div className="flex items-center gap-0.5 shrink-0">
                              <button
                                type="button"
                                onClick={() => { setSessionModal(sch); setSessionForm({ sessionDate: todayIsoJakarta(), learningPlanId: '', topic: '', meetingNumber: (sessionsQ.data?.length ?? 0) + 1 }); }}
                                className="p-1 text-slate-500 hover:text-blue-700"
                                title="Buat Pertemuan Aktual"
                                aria-label="Buat Pertemuan Aktual"
                              >
                                <CalendarPlus className="h-4 w-4" />
                              </button>
                              <button type="button" onClick={() => { setEditId(sch.id); setForm({ subjectId: sch.subjectId, classId: sch.classId, teacherName: sch.teacherName || '', dayOfWeek: sch.dayOfWeek, startTime: sch.startTime, endTime: sch.endTime, room: sch.room || '', academicYearId: sch.academicYearId || '', semester: sch.semester || 'Ganjil', notes: sch.notes || '' }); setModalOpen(true); }} className="p-1 text-slate-500 hover:text-blue-700" aria-label="Edit"><Pencil className="h-4 w-4" /></button>
                              <button type="button" onClick={() => setConfirmDel(sch)} className="p-1 text-slate-500 hover:text-rose-700" aria-label="Hapus"><Trash2 className="h-4 w-4" /></button>
                            </div>
                          </div>
                        </div>
                      ))
                    )}
                  </div>
                </Panel>
              );
            })}
          </div>
        )
      ) : view === 'harian' ? (
        <Panel className="overflow-hidden">
          {todayList.length === 0 ? (
            <div className="p-10 text-center text-sm text-slate-500">Tidak ada jadwal mengajar pada hari {todayDay}.</div>
          ) : (
            <div className="divide-y divide-slate-200">
              {todayList.map((sch) => (
                <div key={sch.id} className="flex flex-col gap-3 p-4 sm:flex-row sm:items-center sm:justify-between">
                  <div>
                    <p className="font-mono text-xs font-medium text-blue-700 tabular-nums">{sch.startTime}–{sch.endTime} WIB</p>
                    <p className="text-sm font-semibold text-slate-900">{subjectMap.get(sch.subjectId) ?? '-'} · Kelas {classMap.get(sch.classId) ?? '-'}</p>
                    <p className="text-xs text-slate-500">{sch.room || 'Ruang belum diisi'} · {sch.notes || '-'}</p>
                  </div>
                  <Button size="sm" variant="secondary" onClick={() => { setSessionModal(sch); setSessionForm({ sessionDate: todayIsoJakarta(), learningPlanId: '', topic: '', meetingNumber: (sessionsQ.data?.length ?? 0) + 1 }); }}>
                    <CalendarPlus className="h-4 w-4" /> Buat Pertemuan
                  </Button>
                </div>
              ))}
            </div>
          )}
        </Panel>
      ) : (
        <Panel className="overflow-hidden">
          <div className="overflow-x-auto">
            <table className="w-full text-left text-sm">
              <thead className="border-b border-slate-200 bg-slate-50 text-xs text-slate-600">
                <tr><th className="px-4 py-2.5">Tanggal</th><th className="px-4 py-2.5">Ke-</th><th className="px-4 py-2.5">Mapel &amp; Kelas</th><th className="px-4 py-2.5">Topik</th><th className="px-4 py-2.5">Status</th></tr>
              </thead>
              <tbody className="divide-y divide-slate-200">
                {(sessionsQ.data ?? []).sort((a, b) => b.sessionDate.localeCompare(a.sessionDate)).map((s) => (
                  <tr key={s.id} className="hover:bg-slate-50">
                    <td className="px-4 py-2.5 font-mono text-xs tabular-nums">{formatDateIndo(s.sessionDate)}</td>
                    <td className="px-4 py-2.5 font-mono tabular-nums">{s.meetingNumber ?? '-'}</td>
                    <td className="px-4 py-2.5">{subjectMap.get(s.subjectId) ?? '-'} · {classMap.get(s.classId) ?? '-'}</td>
                    <td className="px-4 py-2.5 text-slate-600">{s.topic || '-'}</td>
                    <td className="px-4 py-2.5"><StatusText status={s.status} /></td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </Panel>
      )}

      {/* Modal Tambah/Edit Jadwal */}
      <Modal open={modalOpen} title={editId ? 'Ubah Jadwal Mengajar' : 'Tambah Jadwal Mengajar'} onClose={() => setModalOpen(false)}>
        <form onSubmit={(e) => void handleSave(e)} className="space-y-4">
          <div className="grid gap-3 sm:grid-cols-2">
            <Field label="Mata Pelajaran" required>
              <select className={selectCls} required value={form.subjectId ?? ''} onChange={(e) => setForm({ ...form, subjectId: e.target.value })}>
                <option value="">Pilih mapel</option>
                {(subjectsQ.data ?? []).map((s) => <option key={s.id} value={s.id}>{s.name}</option>)}
              </select>
            </Field>
            <Field label="Kelas" required>
              <select className={selectCls} required value={form.classId ?? ''} onChange={(e) => setForm({ ...form, classId: e.target.value })}>
                <option value="">Pilih kelas</option>
                {(classesQ.data ?? []).map((c) => <option key={c.id} value={c.id}>{c.name}</option>)}
              </select>
            </Field>
            <Field label="Hari" required>
              <select className={selectCls} value={form.dayOfWeek ?? 'Senin'} onChange={(e) => setForm({ ...form, dayOfWeek: e.target.value })}>
                {DAYS_OF_WEEK.map((d) => <option key={d} value={d}>{d}</option>)}
              </select>
            </Field>
            <Field label="Ruang"><input className={inputCls} value={form.room ?? ''} onChange={(e) => setForm({ ...form, room: e.target.value })} placeholder="Lab / R.101" /></Field>
            <Field label="Jam Mulai (WIB)" required><input type="time" className={inputCls} required value={form.startTime ?? '07:30'} onChange={(e) => setForm({ ...form, startTime: e.target.value })} /></Field>
            <Field label="Jam Selesai (WIB)" required><input type="time" className={inputCls} required value={form.endTime ?? '09:00'} onChange={(e) => setForm({ ...form, endTime: e.target.value })} /></Field>
          </div>
          <Field label="Catatan"><input className={inputCls} value={form.notes ?? ''} onChange={(e) => setForm({ ...form, notes: e.target.value })} /></Field>
          <div className="flex justify-end gap-2 border-t border-slate-200 pt-4">
            <Button variant="secondary" onClick={() => setModalOpen(false)}>Batal</Button>
            <Button type="submit">Simpan Jadwal</Button>
          </div>
        </form>
      </Modal>

      {/* Modal Pertemuan Aktual */}
      <Modal open={Boolean(sessionModal)} title="Buat Pertemuan Aktual" onClose={() => setSessionModal(null)}>
        <form onSubmit={(e) => void handleCreateSession(e)} className="space-y-4">
          <p className="text-xs text-slate-600">
            {subjectMap.get(sessionModal?.subjectId ?? '')} · Kelas {classMap.get(sessionModal?.classId ?? '')} ({sessionModal?.startTime}–{sessionModal?.endTime} WIB)
          </p>
          <div className="grid gap-3 sm:grid-cols-2">
            <Field label="Tanggal Pertemuan" required><input type="date" className={inputCls} required value={sessionForm.sessionDate} onChange={(e) => setSessionForm({ ...sessionForm, sessionDate: e.target.value })} /></Field>
            <Field label="Pertemuan Ke-"><input type="number" min={1} className={inputCls} value={sessionForm.meetingNumber} onChange={(e) => setSessionForm({ ...sessionForm, meetingNumber: Number(e.target.value) })} /></Field>
          </div>
          <Field label="Tautkan Rencana Pembelajaran">
            <select className={selectCls} value={sessionForm.learningPlanId} onChange={(e) => setSessionForm({ ...sessionForm, learningPlanId: e.target.value })}>
              <option value="">Opsional</option>
              {(plansQ.data ?? []).map((p) => <option key={p.id} value={p.id}>{p.title}</option>)}
            </select>
          </Field>
          <Field label="Topik Materi" required><input className={inputCls} required value={sessionForm.topic} onChange={(e) => setSessionForm({ ...sessionForm, topic: e.target.value })} /></Field>
          <div className="flex justify-end gap-2 border-t border-slate-200 pt-4">
            <Button variant="secondary" onClick={() => setSessionModal(null)}>Batal</Button>
            <Button type="submit">Simpan Pertemuan</Button>
          </div>
        </form>
      </Modal>

      <ConfirmModal
        open={Boolean(confirmDel)}
        title="Hapus Jadwal Mengajar"
        description={`Hapus jadwal hari ${confirmDel?.dayOfWeek ?? ''} (${confirmDel?.startTime ?? ''}–${confirmDel?.endTime ?? ''})?`}
        onConfirm={async () => {
          if (!confirmDel) return;
          try {
            await schMut.remove.mutateAsync({ id: confirmDel.id, detail: `Menghapus jadwal ${confirmDel.dayOfWeek} ${confirmDel.startTime}` });
            notify('Jadwal dihapus.');
            setConfirmDel(null);
          } catch (err) {
            notify(err instanceof Error ? err.message : 'Gagal menghapus.', 'error');
          }
        }}
        onCancel={() => setConfirmDel(null)}
      />
    </div>
  );
}
