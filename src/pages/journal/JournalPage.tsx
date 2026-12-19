import { useState } from 'react';
import { Download, Pencil, Plus, Printer, Trash2 } from 'lucide-react';
import {
  useClasses,
  useCrudMutations,
  useLearningObjectives,
  useLearningPlans,
  useSubjects,
  useTeachingJournals,
  useTeachingSchedules,
  useTeachingSessions,
} from '../../hooks/useSchoolData.ts';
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
  inputCls,
  selectCls,
  textareaCls,
} from '../../components/ui/Primitives.tsx';
import { exportToExcel, exportToPdf } from '../../utils/export.ts';
import { currentDayNameJakarta, formatDateIndo, todayIsoJakarta } from '../../utils/format.ts';
import type { TeachingJournal } from '../../types/index.ts';

export function JournalPage() {
  const { notify } = useToast();
  const subjectsQ = useSubjects();
  const classesQ = useClasses();
  const tpQ = useLearningObjectives();
  const plansQ = useLearningPlans();
  const schedulesQ = useTeachingSchedules();
  const sessionsQ = useTeachingSessions();
  const journalsQ = useTeachingJournals();

  const mut = useCrudMutations('teaching_journals', 'Jurnal Harian');

  const [modalOpen, setModalOpen] = useState(false);
  const [editId, setEditId] = useState<string | null>(null);
  const [form, setForm] = useState<Record<string, unknown>>({});
  const [confirmDel, setConfirmDel] = useState<TeachingJournal | null>(null);

  const subjectMap = new Map((subjectsQ.data ?? []).map((s) => [s.id, s.name]));
  const classMap = new Map((classesQ.data ?? []).map((c) => [c.id, c.name]));
  const tpMap = new Map((tpQ.data ?? []).map((t) => [t.id, t]));

  const todayDay = currentDayNameJakarta();
  const todaySchedules = (schedulesQ.data ?? []).filter((s) => s.dayOfWeek === todayDay);

  const openCreate = (preset?: { subjectId?: string; classId?: string }) => {
    setEditId(null);
    setForm({
      sessionId: '',
      subjectId: preset?.subjectId || subjectsQ.data?.[0]?.id || '',
      classId: preset?.classId || classesQ.data?.[0]?.id || '',
      learningPlanId: '',
      objectiveIds: [],
      journalDate: todayIsoJakarta(),
      material: '',
      activityOpening: '',
      activityCore: '',
      activityClosing: '',
      realizedMinutes: 90,
      obstacles: '',
      reflection: '',
      followUp: '',
    });
    setModalOpen(true);
  };

  const applyLearningPlan = (planId: string) => {
    const plan = plansQ.data?.find((p) => p.id === planId);
    if (!plan) {
      setForm({ ...form, learningPlanId: planId });
      return;
    }
    setForm({
      ...form,
      learningPlanId: plan.id,
      subjectId: plan.subjectId,
      classId: plan.classId,
      objectiveIds: plan.objectiveIds ?? [],
      material: plan.materialSummary || plan.title,
      activityOpening: plan.activityOpening || '',
      activityCore: plan.activityCore || '',
      activityClosing: plan.activityClosing || '',
    });
    notify('Data rencana pembelajaran berhasil diambil otomatis.');
  };

  const handleSave = async (e: React.FormEvent) => {
    e.preventDefault();
    try {
      const payload: Record<string, unknown> = { ...form, realizedMinutes: Number(form.realizedMinutes || 0) };
      if (editId) {
        await mut.update.mutateAsync({ id: editId, data: payload, detail: `Memperbarui jurnal ${String(payload.journalDate ?? '')}` });
        notify('Jurnal harian berhasil diperbarui.');
      } else {
        await mut.create.mutateAsync({ data: payload, detail: `Mengisi jurnal ${String(payload.journalDate ?? '')}` });
        notify('Jurnal harian berhasil disimpan.');
      }
      setModalOpen(false);
    } catch (err) {
      notify(err instanceof Error ? err.message : 'Gagal menyimpan jurnal.', 'error');
    }
  };

  const handleExport = (format: 'pdf' | 'xlsx') => {
    const cfg = {
      title: 'Jurnal Harian Guru',
      fileName: 'jurnal-harian-guru',
      columns: ['Tanggal', 'Mapel', 'Kelas', 'Materi', 'Menit', 'Kendala', 'Refleksi', 'Tindak Lanjut'],
      rows: (journalsQ.data ?? []).map((j) => [
        j.journalDate,
        subjectMap.get(j.subjectId) ?? '-',
        classMap.get(j.classId) ?? '-',
        j.material,
        j.realizedMinutes,
        j.obstacles || '-',
        j.reflection || '-',
        j.followUp || '-',
      ]),
    };
    if (format === 'pdf') exportToPdf(cfg);
    else exportToExcel(cfg);
  };

  return (
    <div className="space-y-5">
      <PageHeader
        title="Jurnal Harian Guru"
        subtitle="Catat realisasi pembelajaran, ambil otomatis isi dari Rencana Pembelajaran Mendalam, refleksi, dan tindak lanjut."
        actions={
          <>
            <Button variant="secondary" size="sm" onClick={() => window.print()}><Printer className="h-4 w-4" /> Cetak</Button>
            <Button variant="secondary" size="sm" onClick={() => handleExport('xlsx')}><Download className="h-4 w-4" /> Excel</Button>
            <Button variant="secondary" size="sm" onClick={() => handleExport('pdf')}><Download className="h-4 w-4" /> PDF</Button>
            <Button size="sm" onClick={() => openCreate()}><Plus className="h-4 w-4" /> Isi Jurnal</Button>
          </>
        }
      />

      {/* Quick Start from Today's Schedule */}
      {todaySchedules.length > 0 && (
        <Panel className="no-print p-4">
          <h2 className="mb-2 text-xs font-semibold text-slate-700">Jadwal Hari Ini ({todayDay}) — Isi Jurnal Cepat</h2>
          <div className="flex flex-wrap gap-2">
            {todaySchedules.map((sch) => (
              <Button key={sch.id} variant="secondary" size="sm" onClick={() => openCreate({ subjectId: sch.subjectId, classId: sch.classId })}>
                {subjectMap.get(sch.subjectId) ?? '-'} · {classMap.get(sch.classId) ?? '-'} ({sch.startTime})
              </Button>
            ))}
          </div>
        </Panel>
      )}

      {journalsQ.isLoading ? (
        <LoadingState />
      ) : (journalsQ.data?.length ?? 0) === 0 ? (
        <EmptyState title="Belum ada jurnal harian" description="Mulai catat aktivitas pembelajaran, kendala, dan refleksi harian Anda." action={<Button size="sm" onClick={() => openCreate()}><Plus className="h-4 w-4" /> Isi Jurnal Pertama</Button>} />
      ) : (
        <div className="space-y-4">
          {(journalsQ.data ?? [])
            .sort((a, b) => b.journalDate.localeCompare(a.journalDate))
            .map((j) => (
              <Panel key={j.id} className="p-5">
                <div className="flex items-start justify-between gap-4">
                  <div>
                    <p className="font-mono text-xs text-blue-700 tabular-nums">{formatDateIndo(j.journalDate)} · {j.realizedMinutes} menit</p>
                    <h3 className="mt-0.5 text-base font-semibold text-slate-900">
                      {subjectMap.get(j.subjectId) ?? '-'} · Kelas {classMap.get(j.classId) ?? '-'}
                    </h3>
                    {(j.objectiveIds?.length ?? 0) > 0 && (
                      <p className="mt-1 text-xs text-slate-500">
                        TP: {j.objectiveIds?.map((id) => tpMap.get(id)?.code ?? id).join(', ')}
                      </p>
                    )}
                  </div>
                  <div className="no-print flex items-center gap-1">
                    <button type="button" onClick={() => { setEditId(j.id); setForm({ ...j }); setModalOpen(true); }} className="p-1 text-slate-500 hover:text-blue-700" aria-label="Edit"><Pencil className="h-4 w-4" /></button>
                    <button type="button" onClick={() => setConfirmDel(j)} className="p-1 text-slate-500 hover:text-rose-700" aria-label="Hapus"><Trash2 className="h-4 w-4" /></button>
                  </div>
                </div>
                <div className="mt-3 grid gap-3 border-t border-slate-200 pt-3 text-sm sm:grid-cols-2">
                  <div><span className="text-xs font-medium text-slate-500">Materi:</span><p className="text-slate-800">{j.material}</p></div>
                  <div><span className="text-xs font-medium text-slate-500">Kendala:</span><p className="text-slate-700">{j.obstacles || '-'}</p></div>
                  <div><span className="text-xs font-medium text-slate-500">Refleksi:</span><p className="text-slate-700">{j.reflection || '-'}</p></div>
                  <div><span className="text-xs font-medium text-slate-500">Tindak Lanjut:</span><p className="text-slate-700">{j.followUp || '-'}</p></div>
                </div>
              </Panel>
            ))}
        </div>
      )}

      <Modal open={modalOpen} title={editId ? 'Ubah Jurnal Harian' : 'Isi Jurnal Harian Guru'} onClose={() => setModalOpen(false)} wide>
        <form onSubmit={(e) => void handleSave(e)} className="max-h-[75vh] space-y-4 overflow-y-auto pr-1">
          <div className="grid gap-3 sm:grid-cols-2">
            <Field label="Ambil Otomatis dari Rencana Pembelajaran">
              <select className={selectCls} value={String(form.learningPlanId ?? '')} onChange={(e) => applyLearningPlan(e.target.value)}>
                <option value="">— Pilih Rencana (opsional) —</option>
                {(plansQ.data ?? []).map((p) => <option key={p.id} value={p.id}>{p.title}</option>)}
              </select>
            </Field>
            <Field label="Pertemuan Aktual (opsional)">
              <select className={selectCls} value={String(form.sessionId ?? '')} onChange={(e) => setForm({ ...form, sessionId: e.target.value })}>
                <option value="">— Tidak tertaut —</option>
                {(sessionsQ.data ?? []).map((s) => <option key={s.id} value={s.id}>{s.sessionDate} · {s.topic || 'Pertemuan'}</option>)}
              </select>
            </Field>
            <Field label="Tanggal" required><input type="date" className={inputCls} required value={String(form.journalDate ?? todayIsoJakarta())} onChange={(e) => setForm({ ...form, journalDate: e.target.value })} /></Field>
            <Field label="Realisasi Waktu (menit)" required><input type="number" min={1} className={inputCls} required value={String(form.realizedMinutes ?? 90)} onChange={(e) => setForm({ ...form, realizedMinutes: Number(e.target.value) })} /></Field>
            <Field label="Mata Pelajaran" required>
              <select className={selectCls} required value={String(form.subjectId ?? '')} onChange={(e) => setForm({ ...form, subjectId: e.target.value })}>
                <option value="">Pilih mapel</option>
                {(subjectsQ.data ?? []).map((s) => <option key={s.id} value={s.id}>{s.name}</option>)}
              </select>
            </Field>
            <Field label="Kelas" required>
              <select className={selectCls} required value={String(form.classId ?? '')} onChange={(e) => setForm({ ...form, classId: e.target.value })}>
                <option value="">Pilih kelas</option>
                {(classesQ.data ?? []).map((c) => <option key={c.id} value={c.id}>{c.name}</option>)}
              </select>
            </Field>
          </div>
          <Field label="Materi yang Diajarkan" required><textarea className={textareaCls} required value={String(form.material ?? '')} onChange={(e) => setForm({ ...form, material: e.target.value })} /></Field>
          <div className="grid gap-3 sm:grid-cols-3">
            <Field label="Kegiatan Awal"><textarea className={textareaCls} value={String(form.activityOpening ?? '')} onChange={(e) => setForm({ ...form, activityOpening: e.target.value })} /></Field>
            <Field label="Kegiatan Inti"><textarea className={textareaCls} value={String(form.activityCore ?? '')} onChange={(e) => setForm({ ...form, activityCore: e.target.value })} /></Field>
            <Field label="Kegiatan Penutup"><textarea className={textareaCls} value={String(form.activityClosing ?? '')} onChange={(e) => setForm({ ...form, activityClosing: e.target.value })} /></Field>
          </div>
          <div className="grid gap-3 sm:grid-cols-3">
            <Field label="Kendala"><textarea className={textareaCls} value={String(form.obstacles ?? '')} onChange={(e) => setForm({ ...form, obstacles: e.target.value })} /></Field>
            <Field label="Refleksi"><textarea className={textareaCls} value={String(form.reflection ?? '')} onChange={(e) => setForm({ ...form, reflection: e.target.value })} /></Field>
            <Field label="Tindak Lanjut"><textarea className={textareaCls} value={String(form.followUp ?? '')} onChange={(e) => setForm({ ...form, followUp: e.target.value })} /></Field>
          </div>
          <div className="flex justify-end gap-2 border-t border-slate-200 pt-3">
            <Button variant="secondary" onClick={() => setModalOpen(false)}>Batal</Button>
            <Button type="submit">Simpan Jurnal</Button>
          </div>
        </form>
      </Modal>

      <ConfirmModal
        open={Boolean(confirmDel)}
        title="Hapus Jurnal Harian"
        description={`Yakin ingin menghapus jurnal tanggal ${confirmDel?.journalDate ?? ''}?`}
        onConfirm={async () => {
          if (!confirmDel) return;
          try {
            await mut.remove.mutateAsync({ id: confirmDel.id, detail: `Menghapus jurnal ${confirmDel.journalDate}` });
            notify('Jurnal dihapus.');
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
