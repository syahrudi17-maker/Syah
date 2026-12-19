import { useState } from 'react';
import { useQueryClient } from '@tanstack/react-query';
import { Calculator, Download, Pencil, Plus, Trash2 } from 'lucide-react';
import {
  useAssessmentResults,
  useClasses,
  useCrudMutations,
  useKktpCriteria,
  useLearningObjectives,
  useMasteryEvaluations,
  useStudents,
  useSubjects,
} from '../../hooks/useSchoolData.ts';
import { useToast } from '../../contexts/ToastContext.tsx';
import { createDocRecord } from '../../services/firestoreService.ts';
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
import type { KktpCriterion } from '../../types/index.ts';

export function KktpPage() {
  const { notify } = useToast();
  const qc = useQueryClient();

  const subjectsQ = useSubjects();
  const classesQ = useClasses();
  const studentsQ = useStudents();
  const tpQ = useLearningObjectives();
  const resultsQ = useAssessmentResults();
  const kktpQ = useKktpCriteria();
  const evalsQ = useMasteryEvaluations();

  const mut = useCrudMutations('kktp_criteria', 'KKTP');

  const [modalOpen, setModalOpen] = useState(false);
  const [editId, setEditId] = useState<string | null>(null);
  const [form, setForm] = useState<Record<string, unknown>>({});
  const [evaluating, setEvaluating] = useState<string | null>(null);
  const [confirmDel, setConfirmDel] = useState<KktpCriterion | null>(null);

  const subjectMap = new Map((subjectsQ.data ?? []).map((s) => [s.id, s.name]));
  const classMap = new Map((classesQ.data ?? []).map((c) => [c.id, c.name]));
  const tpMap = new Map((tpQ.data ?? []).map((t) => [t.id, t]));
  const studentMap = new Map((studentsQ.data ?? []).map((s) => [s.id, s]));

  const approachLabel: Record<string, string> = {
    interval_nilai: 'Interval Nilai',
    rubrik: 'Rubrik Ketercapaian',
    deskripsi_kriteria: 'Deskripsi Kriteria',
  };

  const openCreate = () => {
    setEditId(null);
    setForm({
      objectiveId: tpQ.data?.[0]?.id || '',
      subjectId: subjectsQ.data?.[0]?.id || '',
      classId: classesQ.data?.[0]?.id || '',
      approach: 'interval_nilai',
      thresholdScore: 75,
      indicators: '',
      rubricSummary: '',
      interventionNote: 'Siswa di bawah ambang mengikuti bimbingan remedial & tugas penguatan.',
      version: 1,
    });
    setModalOpen(true);
  };

  const handleSave = async (e: React.FormEvent) => {
    e.preventDefault();
    try {
      const payload = {
        ...form,
        thresholdScore: Number(form.thresholdScore || 70),
        version: Number(form.version || 1),
      };
      if (editId) {
        await mut.update.mutateAsync({ id: editId, data: payload, detail: `Memperbarui kriteria KKTP v${payload.version}` });
        notify('Kriteria KKTP berhasil diperbarui.');
      } else {
        await mut.create.mutateAsync({ data: payload, detail: `Membuat kriteria KKTP untuk TP` });
        notify('Kriteria KKTP berhasil dibuat.');
      }
      setModalOpen(false);
    } catch (err) {
      notify(err instanceof Error ? err.message : 'Gagal menyimpan KKTP.', 'error');
    }
  };

  const handleEvaluateFromAssessments = async (kktp: KktpCriterion) => {
    setEvaluating(kktp.id);
    try {
      const classStudents = (studentsQ.data ?? []).filter((s) => s.classId === kktp.classId && s.status === 'aktif');
      const tpResults = (resultsQ.data ?? []).filter((r) => r.classId === kktp.classId && r.subjectId === kktp.subjectId && (!r.objectiveId || r.objectiveId === kktp.objectiveId));

      let count = 0;
      for (const st of classStudents) {
        const mine = tpResults.filter((r) => r.studentId === st.id);
        if (mine.length === 0) continue;
        const avg = Math.round((mine.reduce((sum, r) => sum + r.score, 0) / mine.length) * 10) / 10;
        let masteryStatus: 'tuntas' | 'perlu_bimbingan' | 'remedial' | 'pengayaan' = 'tuntas';
        let followUp = 'Melanjutkan ke Tujuan Pembelajaran berikutnya.';
        if (avg >= Math.min(100, kktp.thresholdScore + 15)) {
          masteryStatus = 'pengayaan';
          followUp = 'Diberikan tugas pengayaan / proyek lanjutan.';
        } else if (avg >= kktp.thresholdScore) {
          masteryStatus = 'tuntas';
        } else if (avg >= Math.max(0, kktp.thresholdScore - 15)) {
          masteryStatus = 'perlu_bimbingan';
          followUp = 'Pendampingan ulang pada indikator yang belum tercapai.';
        } else {
          masteryStatus = 'remedial';
          followUp = kktp.interventionNote || 'Wajib mengikuti pembelajaran remedial.';
        }

        await createDocRecord(
          'mastery_evaluations',
          {
            kktpId: kktp.id,
            objectiveId: kktp.objectiveId,
            studentId: st.id,
            classId: kktp.classId,
            score: avg,
            thresholdUsed: kktp.thresholdScore,
            masteryStatus,
            followUp,
            evaluatedDate: todayIsoJakarta(),
          }
        );
        count++;
      }

      if (count === 0) {
        notify('Belum ada hasil asesmen yang cocok untuk TP & kelas ini.', 'error');
      } else {
        await qc.invalidateQueries({ queryKey: ['mastery_evaluations'] });
        notify(`Evaluasi KKTP selesai untuk ${count} siswa.`);
      }
    } catch (err) {
      notify(err instanceof Error ? err.message : 'Gagal menjalankan evaluasi KKTP.', 'error');
    } finally {
      setEvaluating(null);
    }
  };

  const handleExport = (format: 'pdf' | 'xlsx') => {
    const cfg = {
      title: 'Laporan Ketercapaian Tujuan Pembelajaran (KKTP)',
      fileName: 'rekap-kktp',
      columns: ['Tanggal', 'Kode TP', 'Kelas', 'Nama Siswa', 'Skor', 'Ambang TP', 'Status', 'Tindak Lanjut'],
      rows: (evalsQ.data ?? []).map((ev) => [
        ev.evaluatedDate || '-',
        tpMap.get(ev.objectiveId)?.code ?? ev.objectiveId,
        classMap.get(ev.classId) ?? '-',
        studentMap.get(ev.studentId)?.fullName ?? '-',
        ev.score,
        ev.thresholdUsed,
        ev.masteryStatus,
        ev.followUp || '-',
      ]),
    };
    if (format === 'pdf') exportToPdf(cfg);
    else exportToExcel(cfg);
  };

  return (
    <div className="space-y-5">
      <PageHeader
        title="KKTP (Kriteria Ketercapaian TP)"
        subtitle="Atur kriteria dan ambang ketercapaian secara fleksibel per TP — setiap TP dapat memiliki pendekatan dan riwayat evaluasi tersendiri."
        actions={
          <>
            <Button variant="secondary" size="sm" onClick={() => handleExport('xlsx')}><Download className="h-4 w-4" /> Excel</Button>
            <Button variant="secondary" size="sm" onClick={() => handleExport('pdf')}><Download className="h-4 w-4" /> PDF</Button>
            <Button size="sm" onClick={openCreate}><Plus className="h-4 w-4" /> Tambah Kriteria KKTP</Button>
          </>
        }
      />

      {kktpQ.isLoading ? (
        <LoadingState />
      ) : (kktpQ.data?.length ?? 0) === 0 ? (
        <EmptyState title="Belum ada kriteria KKTP" description="Buat kriteria ketercapaian per TP berdasarkan interval nilai, rubrik, atau deskripsi kriteria." action={<Button size="sm" onClick={openCreate}><Plus className="h-4 w-4" /> Tambah Kriteria</Button>} />
      ) : (
        <div className="space-y-4">
          {(kktpQ.data ?? []).map((k) => {
            const evals = (evalsQ.data ?? []).filter((e) => e.kktpId === k.id);
            const needHelp = evals.filter((e) => e.masteryStatus === 'remedial' || e.masteryStatus === 'perlu_bimbingan');
            return (
              <Panel key={k.id} className="p-5">
                <div className="flex flex-col gap-3 sm:flex-row sm:items-start sm:justify-between">
                  <div>
                    <p className="text-xs text-slate-500">
                      <span className="font-mono font-medium text-blue-700">{tpMap.get(k.objectiveId)?.code ?? 'TP'}</span> ·{' '}
                      {subjectMap.get(k.subjectId) ?? '-'} · Kelas {classMap.get(k.classId) ?? '-'} · Versi {k.version}
                    </p>
                    <h3 className="mt-1 text-sm font-semibold text-slate-900">
                      {approachLabel[k.approach]} — Ambang Ketercapaian: <span className="font-mono tabular-nums text-blue-700">{k.thresholdScore}</span>
                    </h3>
                    {k.indicators && <p className="mt-1 text-xs text-slate-600">{k.indicators}</p>}
                  </div>
                  <div className="flex flex-wrap items-center gap-2">
                    <Button size="sm" variant="secondary" onClick={() => void handleEvaluateFromAssessments(k)} disabled={evaluating === k.id}>
                      <Calculator className="h-4 w-4" /> {evaluating === k.id ? 'Mengevaluasi...' : 'Evaluasi dari Asesmen'}
                    </Button>
                    <button type="button" onClick={() => { setEditId(k.id); setForm({ ...k, version: (k.version ?? 1) + 1 }); setModalOpen(true); }} className="p-1 text-slate-500 hover:text-blue-700" aria-label="Edit"><Pencil className="h-4 w-4" /></button>
                    <button type="button" onClick={() => setConfirmDel(k)} className="p-1 text-slate-500 hover:text-rose-700" aria-label="Hapus"><Trash2 className="h-4 w-4" /></button>
                  </div>
                </div>

                {evals.length > 0 && (
                  <div className="mt-4 border-t border-slate-200 pt-3">
                    <p className="mb-2 text-xs text-slate-600 tabular-nums">
                      Riwayat evaluasi: <strong>{evals.length}</strong> catatan ·{' '}
                      <span className="text-rose-700">{needHelp.length} siswa perlu tindak lanjut</span>
                    </p>
                    <div className="overflow-x-auto">
                      <table className="w-full text-left text-xs">
                        <thead className="bg-slate-50 text-slate-600">
                          <tr><th className="px-3 py-1.5">Tanggal</th><th className="px-3 py-1.5">Siswa</th><th className="px-3 py-1.5 text-right">Skor</th><th className="px-3 py-1.5 text-right">Ambang</th><th className="px-3 py-1.5">Status</th><th className="px-3 py-1.5">Tindak Lanjut</th></tr>
                        </thead>
                        <tbody className="divide-y divide-slate-100">
                          {evals.slice(0, 12).map((ev) => (
                            <tr key={ev.id}>
                              <td className="px-3 py-1.5 font-mono tabular-nums text-slate-500">{ev.evaluatedDate || '-'}</td>
                              <td className="px-3 py-1.5 font-medium text-slate-900">{studentMap.get(ev.studentId)?.fullName ?? '-'}</td>
                              <td className="px-3 py-1.5 text-right font-mono tabular-nums">{ev.score}</td>
                              <td className="px-3 py-1.5 text-right font-mono tabular-nums text-slate-500">{ev.thresholdUsed}</td>
                              <td className="px-3 py-1.5"><StatusText status={ev.masteryStatus} /></td>
                              <td className="px-3 py-1.5 text-slate-600">{ev.followUp || '-'}</td>
                            </tr>
                          ))}
                        </tbody>
                      </table>
                    </div>
                  </div>
                )}
              </Panel>
            );
          })}
        </div>
      )}

      <Modal open={modalOpen} title={editId ? 'Ubah Kriteria KKTP' : 'Tambah Kriteria KKTP'} onClose={() => setModalOpen(false)}>
        <form onSubmit={(e) => void handleSave(e)} className="space-y-4">
          <Field label="Tujuan Pembelajaran (TP)" required>
            <select className={selectCls} required value={String(form.objectiveId ?? '')} onChange={(e) => setForm({ ...form, objectiveId: e.target.value })}>
              <option value="">Pilih TP</option>
              {(tpQ.data ?? []).map((t) => <option key={t.id} value={t.id}>{t.code} — {t.description.slice(0, 60)}</option>)}
            </select>
          </Field>
          <div className="grid gap-3 sm:grid-cols-2">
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
            <Field label="Pendekatan KKTP">
              <select className={selectCls} value={String(form.approach ?? 'interval_nilai')} onChange={(e) => setForm({ ...form, approach: e.target.value })}>
                <option value="interval_nilai">Interval Nilai</option>
                <option value="rubrik">Rubrik Ketercapaian</option>
                <option value="deskripsi_kriteria">Deskripsi Kriteria</option>
              </select>
            </Field>
            <Field label="Ambang Ketercapaian TP Ini" required hint="Dapat berbeda antar TP sesuai karakteristik materi.">
              <input type="number" min={0} max={100} className={inputCls} required value={String(form.thresholdScore ?? 75)} onChange={(e) => setForm({ ...form, thresholdScore: Number(e.target.value) })} />
            </Field>
          </div>
          <Field label="Indikator Ketercapaian"><textarea className={textareaCls} value={String(form.indicators ?? '')} onChange={(e) => setForm({ ...form, indicators: e.target.value })} /></Field>
          <Field label="Ringkasan Rubrik"><textarea className={textareaCls} value={String(form.rubricSummary ?? '')} onChange={(e) => setForm({ ...form, rubricSummary: e.target.value })} /></Field>
          <Field label="Rencana Intervensi / Remedial"><textarea className={textareaCls} value={String(form.interventionNote ?? '')} onChange={(e) => setForm({ ...form, interventionNote: e.target.value })} /></Field>
          <div className="flex justify-end gap-2 border-t border-slate-200 pt-4">
            <Button variant="secondary" onClick={() => setModalOpen(false)}>Batal</Button>
            <Button type="submit">Simpan Kriteria</Button>
          </div>
        </form>
      </Modal>

      <ConfirmModal
        open={Boolean(confirmDel)}
        title="Hapus Kriteria KKTP"
        description="Yakin ingin menghapus kriteria KKTP ini?"
        onConfirm={async () => {
          if (!confirmDel) return;
          try {
            await mut.remove.mutateAsync({ id: confirmDel.id, detail: 'Menghapus kriteria KKTP' });
            notify('Kriteria KKTP dihapus.');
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
