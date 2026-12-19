import { useMemo, useState } from 'react';
import { ArrowUpDown, Copy, Download, Eye, HardDrive, Pencil, Plus, Printer, Trash2 } from 'lucide-react';
import {
  useAcademicYears,
  useAssessmentInstruments,
  useClasses,
  useCrudMutations,
  useLearningObjectives,
  useLearningOutcomes,
  useLearningPaths,
  useLearningPlans,
  useMediaFiles,
  useSchools,
  useSubjects,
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
  textareaCls,
} from '../../components/ui/Primitives.tsx';
import { exportDocumentAsDoc, exportToPdf } from '../../utils/export.ts';
import { RpmFromDriveModal } from '../../components/RpmFromDriveModal.tsx';
import { LearningPlanIoModal } from '../../components/LearningPlanIoModal.tsx';
import {
  applyPlanToDriveTemplateHtml,
  exportHtmlAsWordDoc,
  loadSavedRpmTemplate,
  type ParsedRpmFields,
  type SavedRpmDriveTemplate,
} from '../../utils/rpmDriveTemplate.ts';
import type { LearningPlan } from '../../types/index.ts';

export function LearningPlanPage() {
  const { profile, user } = useAuth();
  const { notify } = useToast();

  const schoolsQ = useSchools();
  const yearsQ = useAcademicYears();
  const subjectsQ = useSubjects();
  const classesQ = useClasses();
  const cpQ = useLearningOutcomes();
  const tpQ = useLearningObjectives();
  const atpQ = useLearningPaths();
  const mediaQ = useMediaFiles();
  const assessQ = useAssessmentInstruments();
  const plansQ = useLearningPlans();

  const mut = useCrudMutations('learning_plans', 'Rencana Pembelajaran');

  const [modalOpen, setModalOpen] = useState(false);
  const [previewPlan, setPreviewPlan] = useState<LearningPlan | null>(null);
  const [previewMode, setPreviewMode] = useState<'standar' | 'drive'>('standar');
  const [activeTemplate, setActiveTemplate] = useState<SavedRpmDriveTemplate | null>(() => loadSavedRpmTemplate());
  const [driveModalOpen, setDriveModalOpen] = useState(false);
  const [driveModalMode, setDriveModalMode] = useState<'generate' | 'template'>('generate');
  const [ioModalOpen, setIoModalOpen] = useState(false);
  const [editId, setEditId] = useState<string | null>(null);
  const [form, setForm] = useState<Record<string, unknown>>({});
  const [confirmDel, setConfirmDel] = useState<LearningPlan | null>(null);

  const subjectMap = new Map((subjectsQ.data ?? []).map((s) => [s.id, s.name]));
  const classMap = new Map((classesQ.data ?? []).map((c) => [c.id, c.name]));
  const cpMap = new Map((cpQ.data ?? []).map((c) => [c.id, c]));
  const tpMap = new Map((tpQ.data ?? []).map((t) => [t.id, t]));
  const mediaMap = new Map((mediaQ.data ?? []).map((m) => [m.id, m.title]));
  const assessMap = new Map((assessQ.data ?? []).map((a) => [a.id, a.title]));

  const openCreate = () => {
    setEditId(null);
    setForm({
      title: '',
      schoolName: schoolsQ.data?.[0]?.name || '',
      teacherName: profile?.displayName || user?.displayName || '',
      academicYearId: yearsQ.data?.find((y) => y.isActive)?.id || yearsQ.data?.[0]?.id || '',
      semester: 'Ganjil',
      subjectId: subjectsQ.data?.[0]?.id || '',
      classId: classesQ.data?.[0]?.id || '',
      phase: classesQ.data?.[0]?.phase || 'E',
      timeAllocation: '3 × 45 Menit (1 Pertemuan)',
      cpId: cpQ.data?.[0]?.id || '',
      atpId: atpQ.data?.[0]?.id || '',
      objectiveIds: [],
      mediaIds: [],
      assessmentIds: [],
      studentCharacteristics: '',
      materialSummary: '',
      initialCompetency: '',
      learningNeeds: '',
      pedagogicalPractice: 'Pembelajaran Berbasis Proyek & Diskusi Kolaboratif',
      learningEnvironment: '',
      digitalTechnology: '',
      learningPartnership: '',
      expUnderstand: '',
      expApply: '',
      expReflect: '',
      activityOpening: '',
      activityCore: '',
      activityClosing: '',
      assessmentDiagnostic: '',
      assessmentFormative: '',
      assessmentSummative: '',
      references: '',
      teacherReflection: '',
      studentReflection: '',
      enrichment: '',
      remedial: '',
      revisionNumber: 1,
      status: 'draft',
    });
    setModalOpen(true);
  };

  const openEdit = (plan: LearningPlan) => {
    setEditId(plan.id);
    setForm({ ...plan, revisionNumber: (plan.revisionNumber ?? 1) + 1 });
    setModalOpen(true);
  };

  const handleDuplicate = async (plan: LearningPlan) => {
    try {
      const { id: _id, ownerId: _o, createdAt: _c, updatedAt: _u, ...rest } = plan;
      await mut.create.mutateAsync({
        data: { ...rest, title: `${plan.title} (Salinan)`, status: 'draft', revisionNumber: 1 },
        detail: `Menduplikasi rencana ${plan.title}`,
      });
      notify('Rencana Pembelajaran berhasil diduplikasi.');
    } catch (err) {
      notify(err instanceof Error ? err.message : 'Gagal menduplikasi.', 'error');
    }
  };

  const handleSave = async (e: React.FormEvent) => {
    e.preventDefault();
    try {
      if (editId) {
        await mut.update.mutateAsync({ id: editId, data: form, detail: `Revisi rencana ${String(form.title)}` });
        notify('Rencana Pembelajaran berhasil diperbarui.');
      } else {
        await mut.create.mutateAsync({ data: form, detail: `Membuat rencana ${String(form.title)}` });
        notify('Rencana Pembelajaran berhasil disimpan.');
      }
      setModalOpen(false);
    } catch (err) {
      notify(err instanceof Error ? err.message : 'Gagal menyimpan rencana.', 'error');
    }
  };

  const handleExportDoc = (plan: LearningPlan) => {
    exportDocumentAsDoc(
      `Rencana Pembelajaran Mendalam — ${plan.title}`,
      [
        { heading: 'B. Identifikasi', body: `Karakteristik Peserta Didik:\n${plan.studentCharacteristics || '-'}\n\nMateri:\n${plan.materialSummary || '-'}\n\nKompetensi Awal:\n${plan.initialCompetency || '-'}\n\nKebutuhan Belajar:\n${plan.learningNeeds || '-'}` },
        { heading: 'C. Desain Pembelajaran', body: `CP: ${cpMap.get(plan.cpId || '')?.code ?? '-'}\nTP: ${(plan.objectiveIds ?? []).map((id) => tpMap.get(id)?.code ?? id).join(', ') || '-'}\nPraktik Pedagogis: ${plan.pedagogicalPractice || '-'}\nLingkungan Belajar: ${plan.learningEnvironment || '-'}\nTeknologi Digital: ${plan.digitalTechnology || '-'}\nKemitraan: ${plan.learningPartnership || '-'}` },
        { heading: 'D. Pengalaman Belajar', body: `Memahami:\n${plan.expUnderstand || '-'}\n\nMengaplikasi:\n${plan.expApply || '-'}\n\nMerefleksi:\n${plan.expReflect || '-'}` },
        { heading: 'E. Kegiatan Pembelajaran', body: `Kegiatan Awal:\n${plan.activityOpening || '-'}\n\nKegiatan Inti:\n${plan.activityCore || '-'}\n\nKegiatan Penutup:\n${plan.activityClosing || '-'}` },
        { heading: 'F. Asesmen', body: `Diagnostik: ${plan.assessmentDiagnostic || '-'}\nFormatif: ${plan.assessmentFormative || '-'}\nSumatif: ${plan.assessmentSummative || '-'}\nInstrumen Terkait: ${(plan.assessmentIds ?? []).map((id) => assessMap.get(id) ?? id).join(', ') || '-'}` },
        { heading: 'G. Media dan Sumber Belajar', body: `Media: ${(plan.mediaIds ?? []).map((id) => mediaMap.get(id) ?? id).join(', ') || '-'}\nReferensi:\n${plan.references || '-'}` },
        { heading: 'H. Refleksi dan Tindak Lanjut', body: `Refleksi Guru: ${plan.teacherReflection || '-'}\nRefleksi Siswa: ${plan.studentReflection || '-'}\nPengayaan: ${plan.enrichment || '-'}\nRemedial: ${plan.remedial || '-'}` },
      ],
      `rpm-${plan.title.toLowerCase().replace(/[^a-z0-9]+/g, '-')}`,
      [
        { label: 'Sekolah', value: plan.schoolName || '-' },
        { label: 'Guru', value: plan.teacherName || '-' },
        { label: 'Mata Pelajaran', value: subjectMap.get(plan.subjectId) ?? '-' },
        { label: 'Kelas / Fase', value: `${classMap.get(plan.classId) ?? '-'} / Fase ${plan.phase}` },
        { label: 'Semester', value: plan.semester },
        { label: 'Alokasi Waktu', value: plan.timeAllocation || '-' },
      ]
    );
  };

  const handleExportPdf = (plan: LearningPlan) => {
    exportToPdf({
      title: `Rencana Pembelajaran Mendalam: ${plan.title}`,
      subtitle: `${plan.schoolName || '-'} · ${plan.teacherName || '-'}`,
      fileName: `rpm-${plan.title.toLowerCase().replace(/[^a-z0-9]+/g, '-')}`,
      meta: [
        { label: 'Mata Pelajaran', value: subjectMap.get(plan.subjectId) ?? '-' },
        { label: 'Kelas / Fase', value: `${classMap.get(plan.classId) ?? '-'} / Fase ${plan.phase}` },
        { label: 'Semester', value: plan.semester },
        { label: 'Alokasi Waktu', value: plan.timeAllocation || '-' },
      ],
      columns: ['Bagian', 'Uraian'],
      rows: [
        ['Identifikasi', `Materi: ${plan.materialSummary || '-'}\nKompetensi Awal: ${plan.initialCompetency || '-'}`],
        ['CP & TP', `${cpMap.get(plan.cpId || '')?.code ?? '-'} | ${(plan.objectiveIds ?? []).map((id) => tpMap.get(id)?.code ?? id).join(', ')}`],
        ['Pengalaman Belajar', `Memahami: ${plan.expUnderstand || '-'}\nMengaplikasi: ${plan.expApply || '-'}\nMerefleksi: ${plan.expReflect || '-'}`],
        ['Kegiatan Awal', plan.activityOpening || '-'],
        ['Kegiatan Inti', plan.activityCore || '-'],
        ['Kegiatan Penutup', plan.activityClosing || '-'],
        ['Asesmen', `Diagnostik: ${plan.assessmentDiagnostic || '-'}\nFormatif: ${plan.assessmentFormative || '-'}\nSumatif: ${plan.assessmentSummative || '-'}`],
        ['Refleksi & Tindak Lanjut', `Guru: ${plan.teacherReflection || '-'}\nPengayaan: ${plan.enrichment || '-'}\nRemedial: ${plan.remedial || '-'}`],
      ],
    });
  };

  const toggleArr = (key: 'objectiveIds' | 'mediaIds' | 'assessmentIds', id: string) => {
    const cur = (form[key] as string[] | undefined) ?? [];
    setForm({ ...form, [key]: cur.includes(id) ? cur.filter((x) => x !== id) : [...cur, id] });
  };

  const handleGeneratedFromDrive = (fields: ParsedRpmFields, sourceFileName: string) => {
    setEditId(null);
    setForm({
      ...fields,
      academicYearId: yearsQ.data?.find((y) => y.isActive)?.id || yearsQ.data?.[0]?.id || '',
      mediaIds: [],
      assessmentIds: [],
      revisionNumber: 1,
      status: 'draft',
    });
    setModalOpen(true);
    notify(`RPM berhasil digenerate dari "${sourceFileName}". Periksa kembali isian lalu klik Simpan Rencana.`);
  };

  const openPreview = (plan: LearningPlan) => {
    setPreviewPlan(plan);
    setPreviewMode(activeTemplate ? 'drive' : 'standar');
  };

  const renderedDriveTemplateHtml = useMemo(() => {
    if (!previewPlan || !activeTemplate) return '';
    const cp = cpMap.get(previewPlan.cpId || '');
    const cpText = cp ? `${cp.code} (${cp.element}): ${cp.description}` : '-';
    const tpText =
      (previewPlan.objectiveIds ?? [])
        .map((id) => {
          const tp = tpMap.get(id);
          return tp ? `${tp.code}: ${tp.description}` : id;
        })
        .join('\n') || '-';
    const atpTitle = (atpQ.data ?? []).find((a) => a.id === previewPlan.atpId)?.title || '-';

    return applyPlanToDriveTemplateHtml(activeTemplate.sanitizedHtml, previewPlan, {
      subjectName: subjectMap.get(previewPlan.subjectId) ?? '-',
      className: classMap.get(previewPlan.classId) ?? '-',
      cpText,
      tpText,
      atpTitle,
    });
  }, [previewPlan, activeTemplate, cpQ.data, tpQ.data, atpQ.data, subjectsQ.data, classesQ.data]);

  return (
    <div className="space-y-5">
      <PageHeader
        title="Rencana Pembelajaran Mendalam"
        subtitle="Pusat perencanaan terstruktur (A–H) yang dapat digenerate langsung dari Google Drive serta memakai format template asli file Drive Anda."
        actions={
          <div className="flex flex-wrap items-center gap-2">
            <Button
              variant="secondary"
              size="sm"
              onClick={() => {
                setDriveModalMode('template');
                setDriveModalOpen(true);
              }}
            >
              <HardDrive className="h-4 w-4" />
              {activeTemplate ? `Template: ${activeTemplate.fileName.slice(0, 20)}${activeTemplate.fileName.length > 20 ? '…' : ''}` : 'Atur Template Drive'}
            </Button>
            <Button
              variant="secondary"
              size="sm"
              onClick={() => setIoModalOpen(true)}
            >
              <ArrowUpDown className="h-4 w-4" /> Impor / Ekspor
            </Button>
            <Button
              variant="secondary"
              size="sm"
              onClick={() => {
                setDriveModalMode('generate');
                setDriveModalOpen(true);
              }}
            >
              <HardDrive className="h-4 w-4" /> Generate dari Drive
            </Button>
            <Button size="sm" onClick={openCreate}><Plus className="h-4 w-4" /> Susun Rencana</Button>
          </div>
        }
      />

      {plansQ.isLoading ? (
        <LoadingState />
      ) : (plansQ.data?.length ?? 0) === 0 ? (
        <EmptyState
          title="Belum ada Rencana Pembelajaran Mendalam"
          description="Unduh template Excel/Word, impor dokumen, generate dari Google Drive, atau buat rencana pembelajaran pertama secara manual."
          action={
            <div className="flex flex-wrap justify-center gap-2">
              <Button variant="secondary" size="sm" onClick={() => setIoModalOpen(true)}>
                <ArrowUpDown className="h-4 w-4" /> Impor / Template
              </Button>
              <Button
                variant="secondary"
                size="sm"
                onClick={() => {
                  setDriveModalMode('generate');
                  setDriveModalOpen(true);
                }}
              >
                <HardDrive className="h-4 w-4" /> Generate dari Drive
              </Button>
              <Button size="sm" onClick={openCreate}><Plus className="h-4 w-4" /> Susun Rencana</Button>
            </div>
          }
        />
      ) : (
        <div className="grid gap-4 lg:grid-cols-2">
          {(plansQ.data ?? []).map((plan) => (
            <Panel key={plan.id} className="flex flex-col justify-between p-5">
              <div>
                <div className="flex items-start justify-between gap-2">
                  <h3 className="text-base font-semibold text-slate-900">{plan.title}</h3>
                  <StatusText status={plan.status} />
                </div>
                <p className="mt-1 text-xs text-slate-500">
                  {subjectMap.get(plan.subjectId) ?? '-'} · Kelas {classMap.get(plan.classId) ?? '-'} · Fase {plan.phase} · Semester {plan.semester} · Rev {plan.revisionNumber ?? 1}
                </p>
                <p className="mt-3 line-clamp-2 text-sm text-slate-600">{plan.materialSummary || 'Ringkasan materi belum diisi.'}</p>
                <div className="mt-3 flex flex-wrap gap-x-3 gap-y-1 text-xs text-slate-500 tabular-nums">
                  <span>{plan.objectiveIds?.length ?? 0} TP terhubung</span>
                  <span>·</span>
                  <span>{plan.mediaIds?.length ?? 0} media</span>
                  <span>·</span>
                  <span>{plan.assessmentIds?.length ?? 0} asesmen</span>
                </div>
              </div>
              <div className="mt-4 flex flex-wrap items-center justify-between gap-2 border-t border-slate-200 pt-3">
                <div className="flex items-center gap-2">
                  <button type="button" onClick={() => openPreview(plan)} className="inline-flex items-center gap-1 text-xs font-medium text-blue-700 hover:underline"><Eye className="h-3.5 w-3.5" /> Pratinjau</button>
                  <span className="text-slate-300">·</span>
                  <button type="button" onClick={() => handleExportPdf(plan)} className="inline-flex items-center gap-1 text-xs font-medium text-slate-600 hover:text-slate-900"><Download className="h-3.5 w-3.5" /> PDF</button>
                  <span className="text-slate-300">·</span>
                  <button type="button" onClick={() => handleExportDoc(plan)} className="inline-flex items-center gap-1 text-xs font-medium text-slate-600 hover:text-slate-900"><Download className="h-3.5 w-3.5" /> DOCX</button>
                </div>
                <div className="flex items-center gap-1">
                  <button type="button" onClick={() => void handleDuplicate(plan)} className="p-1 text-slate-500 hover:text-blue-700" aria-label="Duplikasi"><Copy className="h-4 w-4" /></button>
                  <button type="button" onClick={() => openEdit(plan)} className="p-1 text-slate-500 hover:text-blue-700" aria-label="Edit"><Pencil className="h-4 w-4" /></button>
                  <button type="button" onClick={() => setConfirmDel(plan)} className="p-1 text-slate-500 hover:text-rose-700" aria-label="Hapus"><Trash2 className="h-4 w-4" /></button>
                </div>
              </div>
            </Panel>
          ))}
        </div>
      )}

      {/* Structured Editor Modal A-H */}
      <Modal open={modalOpen} title={editId ? 'Ubah Rencana Pembelajaran Mendalam' : 'Susun Rencana Pembelajaran Mendalam'} onClose={() => setModalOpen(false)} wide>
        <form onSubmit={(e) => void handleSave(e)} className="max-h-[75vh] space-y-6 overflow-y-auto pr-1">
          {/* A. Identitas */}
          <section className="space-y-3">
            <h3 className="border-b border-slate-200 pb-1 text-sm font-semibold text-navy-900">A. Identitas</h3>
            <Field label="Judul Rencana / Topik Pembelajaran" required><input className={inputCls} required value={String(form.title ?? '')} onChange={(e) => setForm({ ...form, title: e.target.value })} /></Field>
            <div className="grid gap-3 sm:grid-cols-3">
              <Field label="Sekolah"><input className={inputCls} value={String(form.schoolName ?? '')} onChange={(e) => setForm({ ...form, schoolName: e.target.value })} /></Field>
              <Field label="Guru"><input className={inputCls} value={String(form.teacherName ?? '')} onChange={(e) => setForm({ ...form, teacherName: e.target.value })} /></Field>
              <Field label="Alokasi Waktu"><input className={inputCls} value={String(form.timeAllocation ?? '')} onChange={(e) => setForm({ ...form, timeAllocation: e.target.value })} /></Field>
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
              <Field label="Semester">
                <select className={selectCls} value={String(form.semester ?? 'Ganjil')} onChange={(e) => setForm({ ...form, semester: e.target.value })}>
                  <option value="Ganjil">Ganjil</option><option value="Genap">Genap</option>
                </select>
              </Field>
            </div>
          </section>

          {/* B. Identifikasi */}
          <section className="space-y-3">
            <h3 className="border-b border-slate-200 pb-1 text-sm font-semibold text-navy-900">B. Identifikasi</h3>
            <div className="grid gap-3 sm:grid-cols-2">
              <Field label="Karakteristik Peserta Didik"><textarea className={textareaCls} value={String(form.studentCharacteristics ?? '')} onChange={(e) => setForm({ ...form, studentCharacteristics: e.target.value })} /></Field>
              <Field label="Materi Pembelajaran"><textarea className={textareaCls} value={String(form.materialSummary ?? '')} onChange={(e) => setForm({ ...form, materialSummary: e.target.value })} /></Field>
              <Field label="Kompetensi Awal"><textarea className={textareaCls} value={String(form.initialCompetency ?? '')} onChange={(e) => setForm({ ...form, initialCompetency: e.target.value })} /></Field>
              <Field label="Kebutuhan Belajar"><textarea className={textareaCls} value={String(form.learningNeeds ?? '')} onChange={(e) => setForm({ ...form, learningNeeds: e.target.value })} /></Field>
            </div>
          </section>

          {/* C. Desain Pembelajaran */}
          <section className="space-y-3">
            <h3 className="border-b border-slate-200 pb-1 text-sm font-semibold text-navy-900">C. Desain Pembelajaran</h3>
            <div className="grid gap-3 sm:grid-cols-2">
              <Field label="Capaian Pembelajaran (CP)">
                <select className={selectCls} value={String(form.cpId ?? '')} onChange={(e) => setForm({ ...form, cpId: e.target.value })}>
                  <option value="">Pilih CP</option>
                  {(cpQ.data ?? []).map((c) => <option key={c.id} value={c.id}>{c.code} — {c.element}</option>)}
                </select>
              </Field>
              <Field label="Alur Tujuan Pembelajaran (ATP)">
                <select className={selectCls} value={String(form.atpId ?? '')} onChange={(e) => setForm({ ...form, atpId: e.target.value })}>
                  <option value="">Pilih ATP</option>
                  {(atpQ.data ?? []).map((a) => <option key={a.id} value={a.id}>{a.title}</option>)}
                </select>
              </Field>
            </div>
            <div className="rounded-md border border-slate-200 p-3">
              <p className="mb-1.5 text-xs font-medium text-slate-700">Tujuan Pembelajaran Terkait</p>
              <div className="flex flex-wrap gap-3">
                {(tpQ.data ?? []).map((tp) => (
                  <label key={tp.id} className="flex items-center gap-1.5 text-xs text-slate-700">
                    <input type="checkbox" checked={((form.objectiveIds as string[] | undefined) ?? []).includes(tp.id)} onChange={() => toggleArr('objectiveIds', tp.id)} />
                    <span className="font-mono">{tp.code}</span>
                  </label>
                ))}
              </div>
            </div>
            <div className="grid gap-3 sm:grid-cols-2">
              <Field label="Praktik Pedagogis"><input className={inputCls} value={String(form.pedagogicalPractice ?? '')} onChange={(e) => setForm({ ...form, pedagogicalPractice: e.target.value })} /></Field>
              <Field label="Lingkungan Pembelajaran"><input className={inputCls} value={String(form.learningEnvironment ?? '')} onChange={(e) => setForm({ ...form, learningEnvironment: e.target.value })} /></Field>
              <Field label="Pemanfaatan Teknologi Digital"><input className={inputCls} value={String(form.digitalTechnology ?? '')} onChange={(e) => setForm({ ...form, digitalTechnology: e.target.value })} /></Field>
              <Field label="Kemitraan Pembelajaran"><input className={inputCls} value={String(form.learningPartnership ?? '')} onChange={(e) => setForm({ ...form, learningPartnership: e.target.value })} /></Field>
            </div>
          </section>

          {/* D. Pengalaman Belajar */}
          <section className="space-y-3">
            <h3 className="border-b border-slate-200 pb-1 text-sm font-semibold text-navy-900">D. Pengalaman Belajar (Pembelajaran Mendalam)</h3>
            <div className="grid gap-3 sm:grid-cols-3">
              <Field label="Memahami"><textarea className={textareaCls} value={String(form.expUnderstand ?? '')} onChange={(e) => setForm({ ...form, expUnderstand: e.target.value })} /></Field>
              <Field label="Mengaplikasi"><textarea className={textareaCls} value={String(form.expApply ?? '')} onChange={(e) => setForm({ ...form, expApply: e.target.value })} /></Field>
              <Field label="Merefleksi"><textarea className={textareaCls} value={String(form.expReflect ?? '')} onChange={(e) => setForm({ ...form, expReflect: e.target.value })} /></Field>
            </div>
          </section>

          {/* E. Kegiatan Pembelajaran */}
          <section className="space-y-3">
            <h3 className="border-b border-slate-200 pb-1 text-sm font-semibold text-navy-900">E. Kegiatan Pembelajaran</h3>
            <Field label="Kegiatan Awal"><textarea className={textareaCls} value={String(form.activityOpening ?? '')} onChange={(e) => setForm({ ...form, activityOpening: e.target.value })} /></Field>
            <Field label="Kegiatan Inti"><textarea className={textareaCls} value={String(form.activityCore ?? '')} onChange={(e) => setForm({ ...form, activityCore: e.target.value })} /></Field>
            <Field label="Kegiatan Penutup"><textarea className={textareaCls} value={String(form.activityClosing ?? '')} onChange={(e) => setForm({ ...form, activityClosing: e.target.value })} /></Field>
          </section>

          {/* F. Asesmen */}
          <section className="space-y-3">
            <h3 className="border-b border-slate-200 pb-1 text-sm font-semibold text-navy-900">F. Asesmen</h3>
            <div className="grid gap-3 sm:grid-cols-3">
              <Field label="Diagnostik"><textarea className={textareaCls} value={String(form.assessmentDiagnostic ?? '')} onChange={(e) => setForm({ ...form, assessmentDiagnostic: e.target.value })} /></Field>
              <Field label="Formatif"><textarea className={textareaCls} value={String(form.assessmentFormative ?? '')} onChange={(e) => setForm({ ...form, assessmentFormative: e.target.value })} /></Field>
              <Field label="Sumatif"><textarea className={textareaCls} value={String(form.assessmentSummative ?? '')} onChange={(e) => setForm({ ...form, assessmentSummative: e.target.value })} /></Field>
            </div>
            {(assessQ.data?.length ?? 0) > 0 && (
              <div className="rounded-md border border-slate-200 p-3">
                <p className="mb-1.5 text-xs font-medium text-slate-700">Tautkan Instrumen Asesmen</p>
                <div className="flex flex-wrap gap-3">
                  {(assessQ.data ?? []).map((a) => (
                    <label key={a.id} className="flex items-center gap-1.5 text-xs text-slate-700">
                      <input type="checkbox" checked={((form.assessmentIds as string[] | undefined) ?? []).includes(a.id)} onChange={() => toggleArr('assessmentIds', a.id)} />
                      <span>{a.title}</span>
                    </label>
                  ))}
                </div>
              </div>
            )}
          </section>

          {/* G. Media */}
          <section className="space-y-3">
            <h3 className="border-b border-slate-200 pb-1 text-sm font-semibold text-navy-900">G. Media dan Sumber Belajar</h3>
            {(mediaQ.data?.length ?? 0) > 0 && (
              <div className="rounded-md border border-slate-200 p-3">
                <p className="mb-1.5 text-xs font-medium text-slate-700">Tautkan Bank Media</p>
                <div className="flex flex-wrap gap-3">
                  {(mediaQ.data ?? []).map((m) => (
                    <label key={m.id} className="flex items-center gap-1.5 text-xs text-slate-700">
                      <input type="checkbox" checked={((form.mediaIds as string[] | undefined) ?? []).includes(m.id)} onChange={() => toggleArr('mediaIds', m.id)} />
                      <span>{m.title} ({m.fileType})</span>
                    </label>
                  ))}
                </div>
              </div>
            )}
            <Field label="Referensi / Sumber Belajar"><textarea className={textareaCls} value={String(form.references ?? '')} onChange={(e) => setForm({ ...form, references: e.target.value })} /></Field>
          </section>

          {/* H. Refleksi */}
          <section className="space-y-3">
            <h3 className="border-b border-slate-200 pb-1 text-sm font-semibold text-navy-900">H. Refleksi dan Tindak Lanjut</h3>
            <div className="grid gap-3 sm:grid-cols-2">
              <Field label="Refleksi Guru"><textarea className={textareaCls} value={String(form.teacherReflection ?? '')} onChange={(e) => setForm({ ...form, teacherReflection: e.target.value })} /></Field>
              <Field label="Refleksi Peserta Didik"><textarea className={textareaCls} value={String(form.studentReflection ?? '')} onChange={(e) => setForm({ ...form, studentReflection: e.target.value })} /></Field>
              <Field label="Pengayaan"><textarea className={textareaCls} value={String(form.enrichment ?? '')} onChange={(e) => setForm({ ...form, enrichment: e.target.value })} /></Field>
              <Field label="Remedial"><textarea className={textareaCls} value={String(form.remedial ?? '')} onChange={(e) => setForm({ ...form, remedial: e.target.value })} /></Field>
            </div>
            <Field label="Status Dokumen">
              <select className={selectCls} value={String(form.status ?? 'draft')} onChange={(e) => setForm({ ...form, status: e.target.value })}>
                <option value="draft">Draf</option><option value="final">Final</option><option value="arsip">Arsip</option>
              </select>
            </Field>
          </section>

          <div className="sticky bottom-0 flex justify-end gap-2 border-t border-slate-200 bg-white pt-3">
            <Button variant="secondary" onClick={() => setModalOpen(false)}>Batal</Button>
            <Button type="submit">Simpan Rencana</Button>
          </div>
        </form>
      </Modal>

      {/* Preview Modal */}
      <Modal open={Boolean(previewPlan)} title={previewPlan?.title ?? 'Pratinjau Dokumen'} onClose={() => setPreviewPlan(null)} wide>
        {previewPlan && (
          <div className="space-y-4 text-sm">
            <div className="no-print flex flex-wrap items-center justify-between gap-2 border-b border-slate-200 pb-2">
              <div className="flex gap-1">
                <button
                  type="button"
                  onClick={() => setPreviewMode('standar')}
                  className={`rounded-md px-3 py-1 text-xs font-medium ${
                    previewMode === 'standar' ? 'bg-blue-700 text-white' : 'bg-slate-100 text-slate-700 hover:bg-slate-200'
                  }`}
                >
                  Format Standar (A–H)
                </button>
                <button
                  type="button"
                  onClick={() => {
                    if (!activeTemplate) {
                      setDriveModalMode('template');
                      setDriveModalOpen(true);
                      return;
                    }
                    setPreviewMode('drive');
                  }}
                  className={`rounded-md px-3 py-1 text-xs font-medium ${
                    previewMode === 'drive' ? 'bg-blue-700 text-white' : 'bg-slate-100 text-slate-700 hover:bg-slate-200'
                  }`}
                >
                  {activeTemplate ? `Sesuai Template Drive (${activeTemplate.fileName.slice(0, 22)})` : 'Pilih Template Drive...'}
                </button>
              </div>
              {activeTemplate && previewMode === 'drive' && (
                <button
                  type="button"
                  onClick={() => {
                    setDriveModalMode('template');
                    setDriveModalOpen(true);
                  }}
                  className="text-xs font-medium text-blue-700 hover:underline"
                >
                  Ganti Template
                </button>
              )}
            </div>

            {previewMode === 'drive' && activeTemplate ? (
              <div className="print-only-sheet max-h-[60vh] overflow-y-auto rounded-md border border-slate-300 bg-white p-6">
                <div
                  className="rpm-drive-template"
                  dangerouslySetInnerHTML={{ __html: renderedDriveTemplateHtml }}
                />
              </div>
            ) : (
              <div className="print-only-sheet max-h-[60vh] space-y-4 overflow-y-auto">
                <div className="grid gap-2 rounded-md border border-slate-200 bg-slate-50 p-4 sm:grid-cols-2 text-xs">
                  <div><span className="text-slate-500">Sekolah:</span> <strong>{previewPlan.schoolName || '-'}</strong></div>
                  <div><span className="text-slate-500">Guru:</span> <strong>{previewPlan.teacherName || '-'}</strong></div>
                  <div><span className="text-slate-500">Mapel:</span> <strong>{subjectMap.get(previewPlan.subjectId) ?? '-'}</strong></div>
                  <div><span className="text-slate-500">Kelas / Fase:</span> <strong>{classMap.get(previewPlan.classId) ?? '-'} / Fase {previewPlan.phase}</strong></div>
                  <div><span className="text-slate-500">Semester:</span> <strong>{previewPlan.semester}</strong></div>
                  <div><span className="text-slate-500">Alokasi Waktu:</span> <strong>{previewPlan.timeAllocation || '-'}</strong></div>
                </div>
                <div><h4 className="font-semibold text-navy-900">B. Identifikasi</h4><p className="mt-1 whitespace-pre-wrap text-slate-700">{previewPlan.materialSummary || '-'}</p></div>
                <div><h4 className="font-semibold text-navy-900">C. Desain Pembelajaran</h4><p className="mt-1 text-slate-700">CP: {cpMap.get(previewPlan.cpId || '')?.code ?? '-'} · TP: {(previewPlan.objectiveIds ?? []).map((id) => tpMap.get(id)?.code ?? id).join(', ') || '-'}</p></div>
                <div><h4 className="font-semibold text-navy-900">D. Pengalaman Belajar</h4><p className="mt-1 text-slate-700"><strong>Memahami:</strong> {previewPlan.expUnderstand || '-'}<br /><strong>Mengaplikasi:</strong> {previewPlan.expApply || '-'}<br /><strong>Merefleksi:</strong> {previewPlan.expReflect || '-'}</p></div>
                <div><h4 className="font-semibold text-navy-900">E. Kegiatan Pembelajaran</h4><p className="mt-1 whitespace-pre-wrap text-slate-700"><strong>Awal:</strong> {previewPlan.activityOpening || '-'}{'\n'}<strong>Inti:</strong> {previewPlan.activityCore || '-'}{'\n'}<strong>Penutup:</strong> {previewPlan.activityClosing || '-'}</p></div>
                <div><h4 className="font-semibold text-navy-900">F. Asesmen</h4><p className="mt-1 text-slate-700">Diagnostik: {previewPlan.assessmentDiagnostic || '-'} · Formatif: {previewPlan.assessmentFormative || '-'} · Sumatif: {previewPlan.assessmentSummative || '-'}</p></div>
                <div><h4 className="font-semibold text-navy-900">H. Refleksi &amp; Tindak Lanjut</h4><p className="mt-1 text-slate-700">Pengayaan: {previewPlan.enrichment || '-'} · Remedial: {previewPlan.remedial || '-'}</p></div>
              </div>
            )}

            <div className="no-print flex flex-wrap justify-end gap-2 border-t border-slate-200 pt-3">
              {previewMode === 'drive' && activeTemplate ? (
                <>
                  <Button
                    variant="secondary"
                    size="sm"
                    onClick={() =>
                      exportHtmlAsWordDoc(
                        renderedDriveTemplateHtml,
                        `rpm-${previewPlan.title}`,
                        previewPlan.title
                      )
                    }
                  >
                    <Download className="h-3.5 w-3.5" /> Unduh DOCX (Template Drive)
                  </Button>
                  <Button size="sm" onClick={() => window.print()}>
                    <Printer className="h-3.5 w-3.5" /> Cetak / PDF (Template Drive)
                  </Button>
                </>
              ) : (
                <>
                  <Button variant="secondary" size="sm" onClick={() => handleExportDoc(previewPlan)}>Unduh DOCX</Button>
                  <Button size="sm" onClick={() => handleExportPdf(previewPlan)}>Unduh PDF</Button>
                </>
              )}
            </div>
          </div>
        )}
      </Modal>

      <RpmFromDriveModal
        open={driveModalOpen}
        initialMode={driveModalMode}
        activeTemplate={activeTemplate}
        onTemplateChange={(tpl) => {
          setActiveTemplate(tpl);
          if (tpl && previewPlan) setPreviewMode('drive');
          if (!tpl) setPreviewMode('standar');
        }}
        onGenerated={handleGeneratedFromDrive}
        onClose={() => setDriveModalOpen(false)}
        defaultSchoolName={schoolsQ.data?.[0]?.name || 'SMA Negeri 10 Samarinda'}
        defaultTeacherName={profile?.displayName || user?.displayName || ''}
        subjects={subjectsQ.data ?? []}
        classes={classesQ.data ?? []}
        outcomes={cpQ.data ?? []}
        objectives={tpQ.data ?? []}
        paths={atpQ.data ?? []}
      />

      <LearningPlanIoModal
        open={ioModalOpen}
        onClose={() => setIoModalOpen(false)}
        plans={plansQ.data ?? []}
        lookups={{
          subjects: subjectsQ.data ?? [],
          classes: classesQ.data ?? [],
          outcomes: cpQ.data ?? [],
          objectives: tpQ.data ?? [],
          paths: atpQ.data ?? [],
          defaultSchoolName: schoolsQ.data?.[0]?.name || 'SMA Negeri 10 Samarinda',
          defaultTeacherName: profile?.displayName || user?.displayName || '',
        }}
        onImported={() => mut.invalidate()}
        onOpenDriveTemplate={() => {
          setDriveModalMode('template');
          setDriveModalOpen(true);
        }}
      />

      <ConfirmModal
        open={Boolean(confirmDel)}
        title="Hapus Rencana Pembelajaran"
        description={`Yakin ingin menghapus "${confirmDel?.title ?? ''}"?`}
        onConfirm={async () => {
          if (!confirmDel) return;
          try {
            await mut.remove.mutateAsync({ id: confirmDel.id, detail: `Menghapus rencana ${confirmDel.title}` });
            notify('Rencana berhasil dihapus.');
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
