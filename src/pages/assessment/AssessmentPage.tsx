import { useEffect, useMemo, useRef, useState } from 'react';
import { Link } from 'react-router-dom';
import { useQueryClient } from '@tanstack/react-query';
import { ClipboardList, Download, Pencil, Plus, Save, Trash2, Upload, Users } from 'lucide-react';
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
import { downloadScoreTemplateExcel, parseScoreExcel } from '../../utils/excelImport.ts';
import { formatDateIndo, todayIsoJakarta } from '../../utils/format.ts';
import type { AssessmentInstrument, AssessmentType } from '../../types/index.ts';

const TYPES: AssessmentType[] = ['diagnostik', 'formatif', 'sumatif', 'observasi', 'proyek', 'praktik', 'portofolio'];
type Tab = 'instrumen' | 'buku_nilai';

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

  const [tab, setTab] = useState<Tab>('instrumen');
  const [filterClassId, setFilterClassId] = useState('');
  const [filterSubjectId, setFilterSubjectId] = useState('');

  const [modalOpen, setModalOpen] = useState(false);
  const [editId, setEditId] = useState<string | null>(null);
  const [form, setForm] = useState<Record<string, unknown>>({});
  const [showAllTp, setShowAllTp] = useState(false);
  const [confirmDel, setConfirmDel] = useState<AssessmentInstrument | null>(null);

  const [scoreModal, setScoreModal] = useState<AssessmentInstrument | null>(null);
  const [scoreDraft, setScoreDraft] = useState<Record<string, { score: string; feedback: string }>>({});
  const [savingScores, setSavingScores] = useState(false);
  const scoreExcelRef = useRef<HTMLInputElement | null>(null);

  useEffect(() => {
    if (tab === 'buku_nilai') {
      if (!filterClassId && classesQ.data?.length) setFilterClassId(classesQ.data[0].id);
      if (!filterSubjectId && subjectsQ.data?.length) setFilterSubjectId(subjectsQ.data[0].id);
    }
  }, [tab, filterClassId, filterSubjectId, classesQ.data, subjectsQ.data]);

  const subjectMap = new Map((subjectsQ.data ?? []).map((s) => [s.id, s.name]));
  const classMap = new Map((classesQ.data ?? []).map((c) => [c.id, c.name]));
  const tpMap = new Map((tpQ.data ?? []).map((t) => [t.id, t]));

  const filteredInstruments = useMemo(
    () =>
      (instrumentsQ.data ?? []).filter((inst) => {
        if (filterClassId && inst.classId !== filterClassId) return false;
        if (filterSubjectId && inst.subjectId !== filterSubjectId) return false;
        return true;
      }),
    [instrumentsQ.data, filterClassId, filterSubjectId]
  );

  const gradebookStudents = useMemo(
    () =>
      (studentsQ.data ?? [])
        .filter((s) => s.classId === filterClassId && s.status === 'aktif')
        .sort((a, b) => a.fullName.localeCompare(b.fullName)),
    [studentsQ.data, filterClassId]
  );

  const gradebookRows = useMemo(() => {
    const insts = filteredInstruments;
    const totalWeight = insts.reduce((sum, i) => sum + (i.weight || 0), 0);

    return gradebookStudents.map((st) => {
      let weightedSum = 0;
      let usedWeight = 0;
      let simpleSum = 0;
      let simpleCount = 0;
      const scoresByInst: Record<string, number | null> = {};

      for (const inst of insts) {
        const res = (resultsQ.data ?? []).find((r) => r.instrumentId === inst.id && r.studentId === st.id);
        if (res) {
          const normalized = inst.maxScore > 0 ? (res.score / inst.maxScore) * 100 : res.score;
          scoresByInst[inst.id] = res.score;
          simpleSum += normalized;
          simpleCount += 1;
          if (inst.weight > 0) {
            weightedSum += normalized * inst.weight;
            usedWeight += inst.weight;
          }
        } else {
          scoresByInst[inst.id] = null;
        }
      }

      const finalScore =
        usedWeight > 0
          ? Math.round((weightedSum / usedWeight) * 10) / 10
          : simpleCount > 0
          ? Math.round((simpleSum / simpleCount) * 10) / 10
          : null;

      return { student: st, scoresByInst, finalScore, totalWeight };
    });
  }, [gradebookStudents, filteredInstruments, resultsQ.data]);

  const gradebookSummary = useMemo(() => {
    const finals = gradebookRows.map((r) => r.finalScore).filter((v): v is number => v !== null);
    if (finals.length === 0) return null;
    const avg = Math.round((finals.reduce((a, b) => a + b, 0) / finals.length) * 10) / 10;
    return {
      avg,
      max: Math.max(...finals),
      min: Math.min(...finals),
      graded: finals.length,
    };
  }, [gradebookRows]);

  const openCreate = () => {
    setEditId(null);
    setShowAllTp(false);
    setForm({
      title: '',
      type: 'formatif',
      subjectId: filterSubjectId || subjectsQ.data?.[0]?.id || '',
      classId: filterClassId || classesQ.data?.[0]?.id || '',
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
    const classStudents = (studentsQ.data ?? [])
      .filter((s) => s.classId === inst.classId && s.status === 'aktif')
      .sort((a, b) => a.fullName.localeCompare(b.fullName));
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
      const payload: Record<string, unknown> = {
        ...form,
        weight: Number(form.weight || 0),
        maxScore: Number(form.maxScore || 100),
      };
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
      .filter((st) => scoreDraft[st.id]?.score !== '' && scoreDraft[st.id]?.score !== undefined)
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

  const handleImportScoresExcel = async (file: File | undefined) => {
    if (!file || !scoreModal) return;
    const classStudents = (studentsQ.data ?? []).filter((s) => s.classId === scoreModal.classId && s.status === 'aktif');
    try {
      const { updates, matchedCount, unmatchedNis } = await parseScoreExcel(file, classStudents, scoreModal.maxScore);
      setScoreDraft((prev) => ({ ...prev, ...updates }));
      notify(
        `Berhasil membaca ${matchedCount} nilai dari Excel${unmatchedNis.length > 0 ? ` (${unmatchedNis.length} NIS tidak cocok)` : ''}. Klik Simpan Nilai untuk menyimpan.`
      );
    } catch (err) {
      notify(err instanceof Error ? err.message : 'Gagal membaca berkas nilai Excel.', 'error');
    }
  };

  const handleExportInstrument = (inst: AssessmentInstrument, format: 'pdf' | 'xlsx') => {
    const classStudents = (studentsQ.data ?? [])
      .filter((s) => s.classId === inst.classId)
      .sort((a, b) => a.fullName.localeCompare(b.fullName));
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

  const handleExportGradebook = (format: 'pdf' | 'xlsx') => {
    const cfg = {
      title: 'Buku Nilai Kelas',
      subtitle: `Kelas ${classMap.get(filterClassId) ?? '-'} · ${subjectMap.get(filterSubjectId) ?? '-'}`,
      fileName: `buku-nilai-${classMap.get(filterClassId) ?? 'kelas'}`,
      columns: [
        'NIS',
        'Nama Siswa',
        ...filteredInstruments.map((i) => `${i.title} (${i.weight}%)`),
        'Nilai Akhir (0–100)',
      ],
      rows: gradebookRows.map((r) => [
        r.student.nis,
        r.student.fullName,
        ...filteredInstruments.map((i) => (r.scoresByInst[i.id] !== null ? r.scoresByInst[i.id] as number : '-')),
        r.finalScore !== null ? r.finalScore : '-',
      ]),
    };
    if (format === 'pdf') exportToPdf(cfg);
    else exportToExcel(cfg);
  };

  const toggleTp = (id: string) => {
    const cur = (form.objectiveIds as string[] | undefined) ?? [];
    setForm({ ...form, objectiveIds: cur.includes(id) ? cur.filter((x) => x !== id) : [...cur, id] });
  };

  const selectableTps = useMemo(() => {
    const all = tpQ.data ?? [];
    if (showAllTp || !form.subjectId) return all;
    return all.filter((tp) => tp.subjectId === form.subjectId);
  }, [tpQ.data, showAllTp, form.subjectId]);

  const modalStudents = scoreModal
    ? (studentsQ.data ?? [])
        .filter((s) => s.classId === scoreModal.classId && s.status === 'aktif')
        .sort((a, b) => a.fullName.localeCompare(b.fullName))
    : [];

  return (
    <div className="space-y-5">
      <PageHeader
        title="Penilaian & Instrumen Asesmen"
        subtitle="Kelola instrumen asesmen, input nilai langsung atau lewat Excel, serta pantau rekap Buku Nilai akhir siswa per kelas."
        actions={
          tab === 'buku_nilai' ? (
            <>
              <Button variant="secondary" size="sm" onClick={() => handleExportGradebook('xlsx')}>
                <Download className="h-4 w-4" /> Excel Buku Nilai
              </Button>
              <Button variant="secondary" size="sm" onClick={() => handleExportGradebook('pdf')}>
                <Download className="h-4 w-4" /> PDF Buku Nilai
              </Button>
            </>
          ) : (
            <Button size="sm" onClick={openCreate}>
              <Plus className="h-4 w-4" /> Buat Instrumen
            </Button>
          )
        }
      />

      <div className="flex flex-wrap items-center justify-between gap-3">
        <div className="flex items-center gap-1 rounded-lg bg-slate-100 p-1">
          {([
            ['instrumen', `Instrumen & Input Nilai (${filteredInstruments.length})`],
            ['buku_nilai', 'Buku Nilai (Rekap Kelas)'],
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

      <Panel className="p-4">
        <div className="grid gap-3 sm:grid-cols-2">
          <Field label="Filter Kelas">
            <select className={selectCls} value={filterClassId} onChange={(e) => setFilterClassId(e.target.value)}>
              {tab === 'instrumen' && <option value="">Semua Kelas</option>}
              {(classesQ.data ?? []).map((c) => (
                <option key={c.id} value={c.id}>{c.name}</option>
              ))}
            </select>
          </Field>
          <Field label="Filter Mata Pelajaran">
            <select className={selectCls} value={filterSubjectId} onChange={(e) => setFilterSubjectId(e.target.value)}>
              {tab === 'instrumen' && <option value="">Semua Mata Pelajaran</option>}
              {(subjectsQ.data ?? []).map((s) => (
                <option key={s.id} value={s.id}>{s.name}</option>
              ))}
            </select>
          </Field>
        </div>
      </Panel>

      {instrumentsQ.isLoading || studentsQ.isLoading ? (
        <LoadingState />
      ) : tab === 'buku_nilai' ? (
        gradebookStudents.length === 0 ? (
          <EmptyState
            title="Belum ada siswa aktif di kelas ini"
            description="Tambahkan atau impor data siswa melalui Excel pada Master Data → Siswa untuk menampilkan Buku Nilai."
            action={
              <Link
                to="/master"
                className="inline-flex items-center gap-1.5 rounded-md bg-blue-700 px-3.5 py-2 text-xs font-medium text-white hover:bg-blue-800"
              >
                <Users className="h-4 w-4" /> Buka Master Data Siswa
              </Link>
            }
          />
        ) : filteredInstruments.length === 0 ? (
          <EmptyState
            title="Belum ada instrumen penilaian untuk kelas & mapel ini"
            description="Buat instrumen asesmen terlebih dahulu (diagnostik, formatif, sumatif, proyek, atau praktik)."
            action={
              <Button size="sm" onClick={openCreate}>
                <Plus className="h-4 w-4" /> Buat Instrumen
              </Button>
            }
          />
        ) : (
          <Panel className="overflow-hidden">
            {gradebookSummary && (
              <div className="flex flex-wrap items-center gap-x-6 gap-y-1 border-b border-slate-200 bg-slate-50/70 px-4 py-3 text-xs tabular-nums text-slate-600">
                <span>Siswa dinilai: <strong className="font-mono text-slate-900">{gradebookSummary.graded}/{gradebookStudents.length}</strong></span>
                <span>Rata-rata akhir: <strong className="font-mono text-slate-900">{gradebookSummary.avg}</strong></span>
                <span>Tertinggi: <strong className="font-mono text-emerald-700">{gradebookSummary.max}</strong></span>
                <span>Terendah: <strong className="font-mono text-rose-700">{gradebookSummary.min}</strong></span>
              </div>
            )}
            <div className="overflow-x-auto">
              <table className="w-full text-left text-sm">
                <thead className="border-b border-slate-200 bg-slate-50 text-xs text-slate-600">
                  <tr>
                    <th className="px-4 py-2.5">No</th>
                    <th className="px-4 py-2.5">NIS</th>
                    <th className="px-4 py-2.5">Nama Siswa</th>
                    {filteredInstruments.map((inst) => (
                      <th key={inst.id} className="px-3 py-2.5 text-right whitespace-nowrap">
                        <button
                          type="button"
                          onClick={() => openScoreInput(inst)}
                          className="text-right hover:text-blue-700"
                          title="Klik untuk input/ubah nilai"
                        >
                          <div>{inst.title}</div>
                          <div className="font-mono text-[11px] font-normal text-slate-400">
                            {inst.type} · {inst.weight}%
                          </div>
                        </button>
                      </th>
                    ))}
                    <th className="px-4 py-2.5 text-right whitespace-nowrap">Nilai Akhir</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-200">
                  {gradebookRows.map((row, idx) => (
                    <tr key={row.student.id} className="hover:bg-slate-50">
                      <td className="px-4 py-2.5 font-mono text-xs tabular-nums text-slate-500">{idx + 1}</td>
                      <td className="px-4 py-2.5 font-mono text-xs tabular-nums">{row.student.nis}</td>
                      <td className="px-4 py-2.5 font-medium text-slate-900 whitespace-nowrap">{row.student.fullName}</td>
                      {filteredInstruments.map((inst) => {
                        const val = row.scoresByInst[inst.id];
                        return (
                          <td key={inst.id} className="px-3 py-2.5 text-right font-mono tabular-nums text-slate-700">
                            {val !== null ? val : <span className="text-slate-300">-</span>}
                          </td>
                        );
                      })}
                      <td className="px-4 py-2.5 text-right font-mono font-semibold tabular-nums text-slate-900">
                        {row.finalScore !== null ? row.finalScore : <span className="text-slate-300">-</span>}
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          </Panel>
        )
      ) : filteredInstruments.length === 0 ? (
        <EmptyState
          title="Belum ada instrumen asesmen"
          description="Dukung asesmen diagnostik, formatif, sumatif, observasi, proyek, praktik, dan portofolio."
          action={
            <Button size="sm" onClick={openCreate}>
              <Plus className="h-4 w-4" /> Buat Instrumen
            </Button>
          }
        />
      ) : (
        <div className="space-y-4">
          {filteredInstruments.map((inst) => {
            const instResults = (resultsQ.data ?? []).filter((r) => r.instrumentId === inst.id);
            const classCount = (studentsQ.data ?? []).filter((s) => s.classId === inst.classId && s.status === 'aktif').length;
            const avg =
              instResults.length > 0
                ? Math.round((instResults.reduce((s, r) => s + r.score, 0) / instResults.length) * 10) / 10
                : null;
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
                      {inst.assessmentDate && (
                        <>
                          <span>·</span>
                          <span>{formatDateIndo(inst.assessmentDate)}</span>
                        </>
                      )}
                    </div>
                    <h3 className="mt-1 text-base font-semibold text-slate-900">{inst.title}</h3>
                    <p className="mt-0.5 text-xs text-slate-500">
                      {subjectMap.get(inst.subjectId) ?? '-'} · Kelas {classMap.get(inst.classId) ?? '-'}
                      {(inst.objectiveIds?.length ?? 0) > 0 &&
                        ` · TP: ${inst.objectiveIds?.map((id) => tpMap.get(id)?.code ?? id).join(', ')}`}
                    </p>
                  </div>
                  <div className="flex flex-wrap items-center gap-2">
                    <Button size="sm" onClick={() => openScoreInput(inst)}>
                      <ClipboardList className="h-4 w-4" /> Input Nilai ({instResults.length}/{classCount})
                    </Button>
                    <Button variant="secondary" size="sm" onClick={() => handleExportInstrument(inst, 'xlsx')}>
                      <Download className="h-3.5 w-3.5" /> Excel
                    </Button>
                    <Button variant="secondary" size="sm" onClick={() => handleExportInstrument(inst, 'pdf')}>
                      <Download className="h-3.5 w-3.5" /> PDF
                    </Button>
                    <button
                      type="button"
                      onClick={() => {
                        setEditId(inst.id);
                        setShowAllTp(false);
                        setForm({ ...inst });
                        setModalOpen(true);
                      }}
                      className="p-1 text-slate-500 hover:text-blue-700"
                      aria-label="Edit"
                    >
                      <Pencil className="h-4 w-4" />
                    </button>
                    <button
                      type="button"
                      onClick={() => setConfirmDel(inst)}
                      className="p-1 text-slate-500 hover:text-rose-700"
                      aria-label="Hapus"
                    >
                      <Trash2 className="h-4 w-4" />
                    </button>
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
          <Field label="Judul Instrumen" required>
            <input className={inputCls} required value={String(form.title ?? '')} onChange={(e) => setForm({ ...form, title: e.target.value })} />
          </Field>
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
            <Field label="Tanggal Penilaian">
              <input type="date" className={inputCls} value={String(form.assessmentDate ?? '')} onChange={(e) => setForm({ ...form, assessmentDate: e.target.value })} />
            </Field>
            <Field label="Bobot (%)">
              <input type="number" min={0} max={100} className={inputCls} value={String(form.weight ?? 20)} onChange={(e) => setForm({ ...form, weight: Number(e.target.value) })} />
            </Field>
            <Field label="Skor Maksimal">
              <input type="number" min={1} className={inputCls} value={String(form.maxScore ?? 100)} onChange={(e) => setForm({ ...form, maxScore: Number(e.target.value) })} />
            </Field>
          </div>
          <div className="grid gap-3 sm:grid-cols-2">
            <Field label="Status">
              <select className={selectCls} value={String(form.status ?? 'aktif')} onChange={(e) => setForm({ ...form, status: e.target.value })}>
                <option value="draft">Draf</option><option value="aktif">Aktif</option><option value="selesai">Selesai</option>
              </select>
            </Field>
            <Field label="Tautkan Rencana Pembelajaran (opsional)">
              <select className={selectCls} value={String(form.learningPlanId ?? '')} onChange={(e) => setForm({ ...form, learningPlanId: e.target.value })}>
                <option value="">— Opsional —</option>
                {(plansQ.data ?? []).map((p) => <option key={p.id} value={p.id}>{p.title}</option>)}
              </select>
            </Field>
          </div>
          <div className="rounded-md border border-slate-200 p-3">
            <div className="mb-1.5 flex items-center justify-between gap-2">
              <p className="text-xs font-medium text-slate-700">Tujuan Pembelajaran (TP) yang Diukur</p>
              <label className="flex items-center gap-1.5 text-[11px] text-slate-500">
                <input type="checkbox" checked={showAllTp} onChange={(e) => setShowAllTp(e.target.checked)} />
                Tampilkan semua mapel
              </label>
            </div>
            {selectableTps.length === 0 ? (
              <p className="text-xs text-slate-500">Belum ada TP untuk mata pelajaran ini.</p>
            ) : (
              <div className="flex max-h-32 flex-wrap gap-3 overflow-y-auto">
                {selectableTps.map((tp) => (
                  <label key={tp.id} className="flex items-center gap-1.5 text-xs text-slate-700" title={tp.description}>
                    <input
                      type="checkbox"
                      checked={((form.objectiveIds as string[] | undefined) ?? []).includes(tp.id)}
                      onChange={() => toggleTp(tp.id)}
                    />
                    <span className="font-mono">{tp.code}</span>
                  </label>
                ))}
              </div>
            )}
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
      <Modal open={Boolean(scoreModal)} title={`Input Nilai — ${scoreModal?.title ?? ''}`} onClose={() => setScoreModal(null)} wide>
        {scoreModal && (
          <div className="space-y-4">
            <div className="flex flex-col gap-2 sm:flex-row sm:items-center sm:justify-between">
              <p className="text-xs text-slate-600">
                Kelas {classMap.get(scoreModal.classId) ?? '-'} · Skor maksimal: <strong className="font-mono">{scoreModal.maxScore}</strong>
              </p>
              {modalStudents.length > 0 && (
                <div className="flex flex-wrap items-center gap-2">
                  <Button
                    variant="secondary"
                    size="sm"
                    onClick={() =>
                      downloadScoreTemplateExcel(
                        scoreModal.title,
                        classMap.get(scoreModal.classId) ?? 'kelas',
                        scoreModal.maxScore,
                        modalStudents,
                        new Map(Object.entries(scoreDraft))
                      )
                    }
                  >
                    <Download className="h-3.5 w-3.5" /> Template Nilai Excel
                  </Button>
                  <Button variant="secondary" size="sm" onClick={() => scoreExcelRef.current?.click()}>
                    <Upload className="h-3.5 w-3.5" /> Impor Nilai Excel
                  </Button>
                  <input
                    ref={scoreExcelRef}
                    type="file"
                    accept=".xlsx,.xls,.csv"
                    className="hidden"
                    onChange={(e) => {
                      const f = e.target.files?.[0];
                      void handleImportScoresExcel(f);
                      if (scoreExcelRef.current) scoreExcelRef.current.value = '';
                    }}
                  />
                </div>
              )}
            </div>

            {modalStudents.length === 0 ? (
              <EmptyState
                title="Belum ada siswa aktif di kelas ini"
                description="Tambahkan atau impor data siswa melalui Excel pada Master Data → Siswa terlebih dahulu."
                action={
                  <Link
                    to="/master"
                    onClick={() => setScoreModal(null)}
                    className="inline-flex items-center gap-1.5 rounded-md bg-blue-700 px-3.5 py-2 text-xs font-medium text-white hover:bg-blue-800"
                  >
                    <Users className="h-4 w-4" /> Buka Master Data Siswa
                  </Link>
                }
              />
            ) : (
              <div className="max-h-[55vh] overflow-y-auto rounded-md border border-slate-200">
                <table className="w-full text-left text-sm">
                  <thead className="sticky top-0 border-b border-slate-200 bg-slate-50 text-xs text-slate-600">
                    <tr>
                      <th className="px-4 py-2">NIS</th>
                      <th className="px-4 py-2">Nama Siswa</th>
                      <th className="w-28 px-4 py-2">Nilai</th>
                      <th className="px-4 py-2">Umpan Balik</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-slate-200">
                    {modalStudents.map((st) => (
                      <tr key={st.id}>
                        <td className="px-4 py-2 font-mono text-xs tabular-nums">{st.nis}</td>
                        <td className="px-4 py-2 font-medium text-slate-900">{st.fullName}</td>
                        <td className="px-4 py-2">
                          <input
                            type="number"
                            min={0}
                            max={scoreModal.maxScore}
                            step="any"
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
            )}

            <div className="flex justify-end gap-2">
              <Button variant="secondary" onClick={() => setScoreModal(null)}>Batal</Button>
              <Button onClick={() => void handleSaveScores()} disabled={savingScores || modalStudents.length === 0}>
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
