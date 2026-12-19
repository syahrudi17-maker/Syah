import { useState } from 'react';
import { useQueryClient } from '@tanstack/react-query';
import { ClipboardList, Download, Pencil, Plus, Save, Trash2 } from 'lucide-react';
import {
  useAssessmentInstruments,
  useAssessmentResults,
  useClasses,
  useCrudMutations,
  useLearningObjectives,
  useLearningPlans,
  useStudents,
  useSubjects,
} from '../../hooks/useSchoolData.ts';
import { useToast } from '../../contexts/ToastContext.tsx';
import { batchUpsertResults } from '../../services/firestoreService.ts';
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
  textareaCls,
} from '../../components/ui/Primitives.tsx';
import { exportToExcel, exportToPdf } from '../../utils/export.ts';
import { todayIsoJakarta } from '../../utils/format.ts';
import type { AssessmentInstrument, AssessmentType } from '../../types/index.ts';

const TYPES: AssessmentType[] = ['diagnostik', 'formatif', 'sumatif', 'observasi', 'proyek', 'praktik', 'portofolio'];

export function AssessmentPage() {
  const { notify } = useToast();
  const qc = useQueryClient();

  const subjectsQ = useSubjects();
  const classesQ = useClasses();
  const studentsQ = useStudents();
  const tpQ = useLearningObjectives();
  const plansQ = useLearningPlans();
  const instrumentsQ = useAssessmentInstruments();
  const resultsQ = useAssessmentResults();

  const mut = useCrudMutations('assessment_instruments', 'Instrumen Asesmen');

  const [modalOpen, setModalOpen] = useState(false);
  const [editId, setEditId] = useState<string | null>(null);
  const [form, setForm] = useState<Record<string, unknown>>({});
  const [confirmDel, setConfirmDel] = useState<AssessmentInstrument | null>(null);

  const [scoreModal, setScoreModal] = useState<AssessmentInstrument | null>(null);
  const [scoreDraft, setScoreDraft] = useState<Record<string, { score: string; feedback: string }>>({});
  const [savingScores, setSavingScores] = useState(false);

  const subjectMap = new Map((subjectsQ.data ?? []).map((s) => [s.id, s.name]));
  const classMap = new Map((classesQ.data ?? []).map((c) => [c.id, c.name]));
  const tpMap = new Map((tpQ.data ?? []).map((t) => [t.id, t]));

  const openCreate = () => {
    setEditId(null);
    setForm({
      title: '',
      type: 'formatif',
      subjectId: subjectsQ.data?.[0]?.id || '',
      classId: classesQ.data?.[0]?.id || '',
      learningPlanId: '',
      objectiveIds: [],
      assessmentDate: todayIsoJakarta(),
      weight: 20,
      maxScore: 100,
      blueprint: '',
      indicators: '',
      questions: '',
      rubric: '',
      status: 'aktif',
    });
    setModalOpen(true);
  };

  const openScoreInput = (inst: AssessmentInstrument) => {
    const classStudents = (studentsQ.data ?? []).filter((s) => s.classId === inst.classId && s.status === 'aktif');
    const draft: Record<string, { score: string; feedback: string }> = {};
    for (const st of classStudents) {
      const existing = (resultsQ.data ?? []).find((r) => r.instrumentId === inst.id && r.studentId === st.id);
      draft[st.id] = {
        score: existing ? String(existing.score) : '',
        feedback: existing?.feedback || '',
      };
    }
    setScoreDraft(draft);
    setScoreModal(inst);
  };

  const handleSave = async (e: React.FormEvent) => {
    e.preventDefault();
    try {
      const payload: Record<string, unknown> = { ...form, weight: Number(form.weight || 0), maxScore: Number(form.maxScore || 100) };
      if (editId) {
        await mut.update.mutateAsync({ id: editId, data: payload, detail: `Memperbarui instrumen ${String(payload.title ?? '')}` });
        notify('Instrumen asesmen diperbarui.');
      } else {
        await mut.create.mutateAsync({ data: payload, detail: `Membuat instrumen ${String(payload.title ?? '')}` });
        notify('Instrumen asesmen ditambahkan.');
      }
      setModalOpen(false);
    } catch (err) {
      notify(err instanceof Error ? err.message : 'Gagal menyimpan.', 'error');
    }
  };

  const handleSaveScores = async () => {
    if (!scoreModal) return;
    const classStudents = (studentsQ.data ?? []).filter((s) => s.classId === scoreModal.classId && s.status === 'aktif');
    const records = classStudents
      .filter((st) => scoreDraft[st.id]?.score !== '')
      .map((st) => {
        const ex = (resultsQ.data ?? []).find((r) => r.instrumentId === scoreModal.id && r.studentId === st.id);
        const key = ex?.id ?? `res_${scoreModal.id}_${st.id}`.replace(/[^a-zA-Z0-9_-]/g, '_').slice(0, 120);
        const rawScore = Number(scoreDraft[st.id].score);
        return {
          id: key,
          instrumentId: scoreModal.id,
          subjectId: scoreModal.subjectId,
          classId: scoreModal.classId,
          studentId: st.id,
          objectiveId: scoreModal.objectiveIds?.[0] || '',
          score: Number.isFinite(rawScore) ? Math.min(Math.max(rawScore, 0), scoreModal.maxScore) : 0,
          feedback: scoreDraft[st.id].feedback || '',
          evaluatedAt: todayIsoJakarta(),
          existing: Boolean(ex),
        };
      });
    if (records.length === 0) {
      notify('Masukkan minimal satu nilai siswa terlebih dahulu.', 'error');
      return;
    }
    setSavingScores(true);
    try {
      await batchUpsertResults(records);
      await qc.invalidateQueries({ queryKey: ['assessment_results'] });
      await qc.invalidateQueries({ queryKey: ['activity_logs'] });
      notify(`Berhasil menyimpan ${records.length} nilai siswa.`);
      setScoreModal(null);
    } catch (err) {
      notify(err instanceof Error ? err.message : 'Gagal menyimpan nilai.', 'error');
    } finally {
      setSavingScores(false);
    }
  };

  const handleExportInstrument = (inst: AssessmentInstrument, format: 'pdf' | 'xlsx') => {
    const classStudents = (studentsQ.data ?? []).filter((s) => s.classId === inst.classId);
    const rows = classStudents.map((st) => {
      const r = (resultsQ.data ?? []).find((x) => x.instrumentId === inst.id && x.studentId === st.id);
      return [st.nis, st.fullName, r ? r.score : '-', r?.feedback || '-'];
    });
    const cfg = {
      title: `Hasil Asesmen — ${inst.title}`,
      subtitle: `${subjectMap.get(inst.subjectId) ?? '-'} · Kelas ${classMap.get(inst.classId) ?? '-'} · Jenis: ${inst.type}`,
      fileName: `nilai-${inst.title.toLowerCase().replace(/[^a-z0-9]+/g, '-')}`,
      columns: ['NIS', 'Nama Siswa', `Nilai (Maks ${inst.maxScore})`, 'Umpan Balik'],
      rows,
    };
    if (format === 'pdf') exportToPdf(cfg);
    else exportToExcel(cfg);
  };

  const toggleTp = (id: string) => {
    const cur = (form.objectiveIds as string[] | undefined) ?? [];
    setForm({ ...form, objectiveIds: cur.includes(id) ? cur.filter((x) => x !== id) : [...cur, id] });
  };

  return (
    <div className="space-y-5">
      <PageHeader
        title="Instrumen Asesmen"
        subtitle="Kelola kisi-kisi, indikator, soal, rubrik, bobot, dan input hasil asesmen siswa untuk diteruskan ke analisis KKTP."
        actions={<Button size="sm" onClick={openCreate}><Plus className="h-4 w-4" /> Buat Instrumen</Button>}
      />

      {instrumentsQ.isLoading ? (
        <LoadingState />
      ) : (instrumentsQ.data?.length ?? 0) === 0 ? (
        <EmptyState title="Belum ada instrumen asesmen" description="Dukung asesmen diagnostik, formatif, sumatif, observasi, proyek, praktik, dan portofolio." action={<Button size="sm" onClick={openCreate}><Plus className="h-4 w-4" /> Buat Instrumen</Button>} />
      ) : (
        <div className="space-y-4">
          {(instrumentsQ.data ?? []).map((inst) => {
            const instResults = (resultsQ.data ?? []).filter((r) => r.instrumentId === inst.id);
            const avg = instResults.length > 0 ? Math.round((instResults.reduce((s, r) => s + r.score, 0) / instResults.length) * 10) / 10 : null;
            const max = instResults.length > 0 ? Math.max(...instResults.map((r) => r.score)) : null;
            const min = instResults.length > 0 ? Math.min(...instResults.map((r) => r.score)) : null;

            return (
              <Panel key={inst.id} className="p-5">
                <div className="flex flex-col gap-3 sm:flex-row sm:items-start sm:justify-between">
                  <div>
                    <div className="flex flex-wrap items-center gap-2 text-xs text-slate-500">
                      <span className="font-medium capitalize text-blue-700">{inst.type}</span>
                      <span>·</span>
                      <StatusText status={inst.status} />
                      <span>·</span>
                      <span className="font-mono tabular-nums">Bobot {inst.weight}%</span>
                      <span>·</span>
                      <span className="font-mono tabular-nums">Maks {inst.maxScore}</span>
                    </div>
                    <h3 className="mt-1 text-base font-semibold text-slate-900">{inst.title}</h3>
                    <p className="mt-0.5 text-xs text-slate-500">
                      {subjectMap.get(inst.subjectId) ?? '-'} · Kelas {classMap.get(inst.classId) ?? '-'}
                      {(inst.objectiveIds?.length ?? 0) > 0 && ` · TP: ${inst.objectiveIds?.map((id) => tpMap.get(id)?.code ?? id).join(', ')}`}
                    </p>
                  </div>
                  <div className="flex flex-wrap items-center gap-2">
                    <Button size="sm" onClick={() => openScoreInput(inst)}>
                      <ClipboardList className="h-4 w-4" /> Input Nilai ({instResults.length})
                    </Button>
                    <Button variant="secondary" size="sm" onClick={() => handleExportInstrument(inst, 'xlsx')}>
                      <Download className="h-3.5 w-3.5" /> Excel
                    </Button>
                    <Button variant="secondary" size="sm" onClick={() => handleExportInstrument(inst, 'pdf')}>
                      <Download className="h-3.5 w-3.5" /> PDF
                    </Button>
                    <button type="button" onClick={() => { setEditId(inst.id); setForm({ ...inst }); setModalOpen(true); }} className="p-1 text-slate-500 hover:text-blue-700" aria-label="Edit"><Pencil className="h-4 w-4" /></button>
                    <button type="button" onClick={() => setConfirmDel(inst)} className="p-1 text-slate-500 hover:text-rose-700" aria-label="Hapus"><Trash2 className="h-4 w-4" /></button>
                  </div>
                </div>

                {instResults.length > 0 && (
                  <div className="mt-3 flex flex-wrap gap-x-6 gap-y-1 border-t border-slate-200 pt-3 text-xs text-slate-600 tabular-nums">
                    <span>Rata-rata: <strong className="font-mono text-slate-900">{avg}</strong></span>
                    <span>Tertinggi: <strong className="font-mono text-emerald-700">{max}</strong></span>
                    <span>Terendah: <strong className="font-mono text-rose-700">{min}</strong></span>
                  </div>
                )}
              </Panel>
            );
          })}
        </div>
      )}

      {/* Instrument Modal */}
      <Modal open={modalOpen} title={editId ? 'Ubah Instrumen Asesmen' : 'Buat Instrumen Asesmen'} onClose={() => setModalOpen(false)} wide>
        <form onSubmit={(e) => void handleSave(e)} className="max-h-[75vh] space-y-4 overflow-y-auto pr-1">
          <Field label="Judul Instrumen" required><input className={inputCls} required value={String(form.title ?? '')} onChange={(e) => setForm({ ...form, title: e.target.value })} /></Field>
          <div className="grid gap-3 sm:grid-cols-3">
            <Field label="Jenis Asesmen" required>
              <select className={selectCls} value={String(form.type ?? 'formatif')} onChange={(e) => setForm({ ...form, type: e.target.value })}>
                {TYPES.map((t) => <option key={t} value={t} className="capitalize">{t}</option>)}
              </select>
            </Field>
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
            <Field label="Bobot (%)"><input type="number" min={0} max={100} className={inputCls} value={String(form.weight ?? 20)} onChange={(e) => setForm({ ...form, weight: Number(e.target.value) })} /></Field>
            <Field label="Skor Maksimal"><input type="number" min={1} className={inputCls} value={String(form.maxScore ?? 100)} onChange={(e) => setForm({ ...form, maxScore: Number(e.target.value) })} /></Field>
            <Field label="Status">
              <select className={selectCls} value={String(form.status ?? 'aktif')} onChange={(e) => setForm({ ...form, status: e.target.value })}>
                <option value="draft">Draf</option><option value="aktif">Aktif</option><option value="selesai">Selesai</option>
              </select>
            </Field>
          </div>
          <Field label="Tautkan Rencana Pembelajaran (opsional)">
            <select className={selectCls} value={String(form.learningPlanId ?? '')} onChange={(e) => setForm({ ...form, learningPlanId: e.target.value })}>
              <option value="">— Opsional —</option>
              {(plansQ.data ?? []).map((p) => <option key={p.id} value={p.id}>{p.title}</option>)}
            </select>
          </Field>
          <div className="rounded-md border border-slate-200 p-3">
            <p className="mb-1.5 text-xs font-medium text-slate-700">Tujuan Pembelajaran (TP) yang Diukur</p>
            <div className="flex flex-wrap gap-3">
              {(tpQ.data ?? []).map((tp) => (
                <label key={tp.id} className="flex items-center gap-1.5 text-xs text-slate-700">
                  <input type="checkbox" checked={((form.objectiveIds as string[] | undefined) ?? []).includes(tp.id)} onChange={() => toggleTp(tp.id)} />
                  <span className="font-mono">{tp.code}</span>
                </label>
              ))}
            </div>
          </div>
          <Field label="Kisi-Kisi"><textarea className={textareaCls} value={String(form.blueprint ?? '')} onChange={(e) => setForm({ ...form, blueprint: e.target.value })} /></Field>
          <Field label="Indikator Penilaian"><textarea className={textareaCls} value={String(form.indicators ?? '')} onChange={(e) => setForm({ ...form, indicators: e.target.value })} /></Field>
          <Field label="Daftar Soal / Tugas"><textarea className={textareaCls} value={String(form.questions ?? '')} onChange={(e) => setForm({ ...form, questions: e.target.value })} /></Field>
          <Field label="Rubrik Penilaian"><textarea className={textareaCls} value={String(form.rubric ?? '')} onChange={(e) => setForm({ ...form, rubric: e.target.value })} /></Field>
          <div className="flex justify-end gap-2 border-t border-slate-200 pt-3">
            <Button variant="secondary" onClick={() => setModalOpen(false)}>Batal</Button>
            <Button type="submit">Simpan Instrumen</Button>
          </div>
        </form>
      </Modal>

      {/* Score Input Modal */}
      <Modal open={Boolean(scoreModal)} title={`Input Hasil Asesmen — ${scoreModal?.title ?? ''}`} onClose={() => setScoreModal(null)} wide>
        {scoreModal && (
          <div className="space-y-4">
            <p className="text-xs text-slate-600">
              Kelas {classMap.get(scoreModal.classId) ?? '-'} · Skor maksimal: <strong className="font-mono">{scoreModal.maxScore}</strong>
            </p>
            <div className="max-h-[55vh] overflow-y-auto rounded-md border border-slate-200">
              <table className="w-full text-left text-sm">
                <thead className="sticky top-0 border-b border-slate-200 bg-slate-50 text-xs text-slate-600">
                  <tr><th className="px-4 py-2">NIS</th><th className="px-4 py-2">Nama Siswa</th><th className="w-28 px-4 py-2">Nilai</th><th className="px-4 py-2">Umpan Balik</th></tr>
                </thead>
                <tbody className="divide-y divide-slate-200">
                  {(studentsQ.data ?? [])
                    .filter((s) => s.classId === scoreModal.classId && s.status === 'aktif')
                    .map((st) => (
                      <tr key={st.id}>
                        <td className="px-4 py-2 font-mono text-xs tabular-nums">{st.nis}</td>
                        <td className="px-4 py-2 font-medium text-slate-900">{st.fullName}</td>
                        <td className="px-4 py-2">
                          <input
                            type="number"
                            min={0}
                            max={scoreModal.maxScore}
                            className="w-24 rounded border border-slate-300 px-2 py-1 font-mono text-sm tabular-nums focus:border-blue-600 focus:outline-none"
                            value={scoreDraft[st.id]?.score ?? ''}
                            onChange={(e) => setScoreDraft({ ...scoreDraft, [st.id]: { ...scoreDraft[st.id], score: e.target.value } })}
                          />
                        </td>
                        <td className="px-4 py-2">
                          <input
                            className="w-full rounded border border-slate-300 px-2 py-1 text-xs focus:border-blue-600 focus:outline-none"
                            placeholder="Catatan / umpan balik"
                            value={scoreDraft[st.id]?.feedback ?? ''}
                            onChange={(e) => setScoreDraft({ ...scoreDraft, [st.id]: { ...scoreDraft[st.id], feedback: e.target.value } })}
                          />
                        </td>
                      </tr>
                    ))}
                </tbody>
              </table>
            </div>
            <div className="flex justify-end gap-2">
              <Button variant="secondary" onClick={() => setScoreModal(null)}>Batal</Button>
              <Button onClick={() => void handleSaveScores()} disabled={savingScores}>
                <Save className="h-4 w-4" /> {savingScores ? 'Menyimpan...' : 'Simpan Nilai'}
              </Button>
            </div>
          </div>
        )}
      </Modal>

      <ConfirmModal
        open={Boolean(confirmDel)}
        title="Hapus Instrumen"
        description={`Yakin ingin menghapus instrumen "${confirmDel?.title ?? ''}"?`}
        onConfirm={async () => {
          if (!confirmDel) return;
          try {
            await mut.remove.mutateAsync({ id: confirmDel.id, detail: `Menghapus instrumen ${confirmDel.title}` });
            notify('Instrumen dihapus.');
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
