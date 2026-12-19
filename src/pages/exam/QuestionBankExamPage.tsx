import { useMemo, useRef, useState } from 'react';
import { Link } from 'react-router-dom';
import { useQueryClient } from '@tanstack/react-query';
import {
  CheckCircle2,
  ClipboardCheck,
  Copy,
  Download,
  ExternalLink,
  FileText,
  Pencil,
  Plus,
  RefreshCw,
  Save,
  Search,
  Trash2,
  Upload,
  Users,
} from 'lucide-react';
import {
  useAssessmentInstruments,
  useAssessmentResults,
  useClasses,
  useCrudMutations,
  useExamAttempts,
  useExamSessions,
  useLearningObjectives,
  useQuestions,
  useStudents,
  useSubjects,
} from '../../hooks/useSchoolData.ts';
import { useToast } from '../../contexts/ToastContext.tsx';
import {
  batchCreateQuestions,
  batchUpsertResults,
  createDocRecord,
  generateExamCode,
  gradeExamAttemptRecord,
  listExamPaperItems,
  listExamParticipants,
  saveExamSessionFull,
  updateDocRecord,
} from '../../services/firestoreService.ts';
import { QuestionEditorModal, type QuestionFormOutput } from '../../components/QuestionEditorModal.tsx';
import { MathText } from '../../components/MathText.tsx';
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
import {
  QUESTION_TEXT_IMPORT_TEMPLATE,
  QUESTION_TYPES,
  QUESTION_TYPE_LABELS,
  QUESTION_TYPE_SHORT,
  downloadQuestionTemplateTxt,
  gradeExamSubmission,
  parseQuestionPayload,
  parseQuestionsFromText,
  type ParsedQuestionDraft,
} from '../../utils/questionTextImport.ts';
import { formatDateIndo, todayIsoJakarta } from '../../utils/format.ts';
import type {
  CategoryChoicePayload,
  ComplexChoicePayload,
  ExamAttempt,
  ExamSession,
  MatchingPayload,
  MultipleChoicePayload,
  QuestionGradeDetail,
  QuestionItem,
  QuestionType,
  ShortAnswerPayload,
} from '../../types/index.ts';

type Tab = 'soal' | 'ujian' | 'hasil';

export function QuestionBankExamPage() {
  const { notify } = useToast();
  const qc = useQueryClient();

  const subjectsQ = useSubjects();
  const classesQ = useClasses();
  const studentsQ = useStudents();
  const objectivesQ = useLearningObjectives();
  const questionsQ = useQuestions();
  const examsQ = useExamSessions();
  const attemptsQ = useExamAttempts();
  const instrumentsQ = useAssessmentInstruments();
  const resultsQ = useAssessmentResults();

  const qMut = useCrudMutations('questions', 'Bank Soal');
  const examMut = useCrudMutations('exam_sessions', 'Ujian Online');

  const [tab, setTab] = useState<Tab>('soal');

  // Question Bank filters & modals
  const [qSearch, setQSearch] = useState('');
  const [qTypeFilter, setQTypeFilter] = useState<'' | QuestionType>('');
  const [qSubjectFilter, setQSubjectFilter] = useState('');
  const [editorOpen, setEditorOpen] = useState(false);
  const [editingQ, setEditingQ] = useState<QuestionItem | null>(null);
  const [savingQ, setSavingQ] = useState(false);
  const [confirmDelQ, setConfirmDelQ] = useState<QuestionItem | null>(null);

  // Text Import modal
  const [importOpen, setImportOpen] = useState(false);
  const [importText, setImportText] = useState('');
  const [importSubjectId, setImportSubjectId] = useState('');
  const [importParsed, setImportParsed] = useState<ParsedQuestionDraft[]>([]);
  const [importingQuestions, setImportingQuestions] = useState(false);
  const txtFileRef = useRef<HTMLInputElement | null>(null);

  // Exam Session modal
  const [examModalOpen, setExamModalOpen] = useState(false);
  const [editExamId, setEditExamId] = useState<string | null>(null);
  const [examTitle, setExamTitle] = useState('');
  const [examCode, setExamCode] = useState('');
  const [examSubjectId, setExamSubjectId] = useState('');
  const [examClassId, setExamClassId] = useState('');
  const [examDuration, setExamDuration] = useState(60);
  const [examInstructions, setExamInstructions] = useState('');
  const [examStatus, setExamStatus] = useState<'draft' | 'aktif' | 'selesai'>('aktif');
  const [shuffleQuestions, setShuffleQuestions] = useState(false);
  const [showResultToStudent, setShowResultToStudent] = useState(true);
  const [selectedQIds, setSelectedQIds] = useState<string[]>([]);
  const [selectedStudentIds, setSelectedStudentIds] = useState<string[]>([]);
  const [studentEmailDraft, setStudentEmailDraft] = useState<Record<string, string>>({});
  const [participantClassFilter, setParticipantClassFilter] = useState('');
  const [savingExam, setSavingExam] = useState(false);
  const [confirmDelExam, setConfirmDelExam] = useState<ExamSession | null>(null);

  // Results tab
  const [selectedExamForResults, setSelectedExamForResults] = useState('');
  const [gradingAll, setGradingAll] = useState(false);
  const [syncingBook, setSyncingBook] = useState(false);
  const [detailAttempt, setDetailAttempt] = useState<ExamAttempt | null>(null);

  const subjects = subjectsQ.data ?? [];
  const classes = classesQ.data ?? [];
  const students = studentsQ.data ?? [];
  const objectives = objectivesQ.data ?? [];
  const questions = questionsQ.data ?? [];
  const exams = examsQ.data ?? [];
  const attempts = attemptsQ.data ?? [];

  const subjectMap = useMemo(() => new Map(subjects.map((s) => [s.id, s.name])), [subjects]);
  const classMap = useMemo(() => new Map(classes.map((c) => [c.id, c.name])), [classes]);
  const questionMap = useMemo(() => new Map(questions.map((q) => [q.id, q])), [questions]);

  const filteredQuestions = useMemo(() => {
    const q = qSearch.trim().toLowerCase();
    return questions.filter((item) => {
      if (qTypeFilter && item.type !== qTypeFilter) return false;
      if (qSubjectFilter && item.subjectId !== qSubjectFilter) return false;
      if (!q) return true;
      return (
        item.stem.toLowerCase().includes(q) ||
        (item.topic || '').toLowerCase().includes(q) ||
        QUESTION_TYPE_LABELS[item.type].toLowerCase().includes(q)
      );
    });
  }, [questions, qSearch, qTypeFilter, qSubjectFilter]);

  const activeExamForResults =
    exams.find((e) => e.id === selectedExamForResults) ?? exams[0] ?? null;

  const filteredAttempts = useMemo(() => {
    if (!activeExamForResults) return [];
    return attempts
      .filter((a) => a.examId === activeExamForResults.id)
      .sort((a, b) => (b.submittedAt || '').localeCompare(a.submittedAt || ''));
  }, [attempts, activeExamForResults]);

  const handleSaveQuestion = async (data: QuestionFormOutput, editId: string | null) => {
    setSavingQ(true);
    try {
      const payload: Record<string, unknown> = { ...data };
      if (editId) {
        await qMut.update.mutateAsync({ id: editId, data: payload, detail: `Memperbarui soal ${QUESTION_TYPE_LABELS[data.type]}` });
        notify('Soal berhasil diperbarui.');
      } else {
        await qMut.create.mutateAsync({ data: payload, detail: `Menambah soal ${QUESTION_TYPE_LABELS[data.type]}` });
        notify('Soal berhasil ditambahkan ke Bank Soal.');
      }
      setEditorOpen(false);
    } catch (err) {
      notify(err instanceof Error ? err.message : 'Gagal menyimpan soal.', 'error');
    } finally {
      setSavingQ(false);
    }
  };

  const handleParseImport = (text: string) => {
    setImportText(text);
    setImportParsed(text.trim() ? parseQuestionsFromText(text) : []);
  };

  const handleConfirmImportQuestions = async () => {
    const valid = importParsed.filter((p) => p.status === 'valid');
    if (valid.length === 0) {
      notify('Belum ada soal valid untuk diimpor.', 'error');
      return;
    }
    setImportingQuestions(true);
    try {
      const written = await batchCreateQuestions(
        valid.map((q) => ({
          subjectId: importSubjectId,
          topic: q.topic,
          difficulty: q.difficulty,
          type: q.type,
          stem: q.stem,
          points: q.points,
          explanation: q.explanation,
          payloadJson: q.payloadJson,
        }))
      );
      await Promise.all([
        qc.invalidateQueries({ queryKey: ['questions'] }),
        qc.invalidateQueries({ queryKey: ['activity_logs'] }),
      ]);
      notify(`Berhasil mengimpor ${written} soal ke Bank Soal.`);
      setImportOpen(false);
      setImportText('');
      setImportParsed([]);
    } catch (err) {
      notify(err instanceof Error ? err.message : 'Gagal mengimpor soal.', 'error');
    } finally {
      setImportingQuestions(false);
    }
  };

  const openCreateExam = () => {
    setEditExamId(null);
    setExamTitle('');
    setExamCode(generateExamCode());
    setExamSubjectId(subjects[0]?.id || '');
    setExamClassId(classes[0]?.id || '');
    setExamDuration(60);
    setExamInstructions('Kerjakan soal dengan jujur dan teliti. Pastikan koneksi internet stabil sebelum menekan tombol Kumpulkan Ujian.');
    setExamStatus('aktif');
    setShuffleQuestions(false);
    setShowResultToStudent(true);
    setSelectedQIds([]);
    setSelectedStudentIds([]);
    const emailMap: Record<string, string> = {};
    for (const s of students) emailMap[s.id] = s.email || '';
    setStudentEmailDraft(emailMap);
    setParticipantClassFilter(classes[0]?.id || '');
    setExamModalOpen(true);
  };

  const openEditExam = async (exam: ExamSession) => {
    setEditExamId(exam.id);
    setExamTitle(exam.title);
    setExamCode(exam.examCode);
    setExamSubjectId(exam.subjectId || '');
    setExamClassId(exam.classId || '');
    setExamDuration(exam.durationMinutes);
    setExamInstructions(exam.instructions || '');
    setExamStatus(exam.status);
    setShuffleQuestions(exam.shuffleQuestions);
    setShowResultToStudent(exam.showResultToStudent);
    setParticipantClassFilter(exam.classId || '');

    const emailMap: Record<string, string> = {};
    for (const s of students) emailMap[s.id] = s.email || '';

    try {
      const [paper, participants] = await Promise.all([
        listExamPaperItems(exam.id),
        listExamParticipants(exam.id),
      ]);
      setSelectedQIds(paper.map((p) => p.sourceQuestionId || '').filter(Boolean));
      setSelectedStudentIds(participants.map((p) => p.studentId));
      for (const p of participants) {
        if (p.email) emailMap[p.studentId] = p.email;
      }
    } catch {
      // keep empty fallback
    }
    setStudentEmailDraft(emailMap);
    setExamModalOpen(true);
  };

  const handleSaveExam = async (e: React.FormEvent) => {
    e.preventDefault();
    const chosenQuestions = selectedQIds
      .map((id) => questionMap.get(id))
      .filter((q): q is QuestionItem => Boolean(q));

    if (chosenQuestions.length === 0) {
      notify('Pilih minimal 1 soal dari Bank Soal.', 'error');
      return;
    }

    const chosenStudents = students.filter((s) => selectedStudentIds.includes(s.id));
    if (chosenStudents.length === 0) {
      notify('Pilih minimal 1 siswa yang diizinkan mengikuti ujian.', 'error');
      return;
    }

    const missingEmails = chosenStudents.filter((s) => !(studentEmailDraft[s.id] || '').trim().includes('@'));
    if (missingEmails.length > 0) {
      notify(
        `${missingEmails.length} siswa terpilih belum memiliki email Google yang valid. Isi email pada daftar peserta terlebih dahulu.`,
        'error'
      );
      return;
    }

    setSavingExam(true);
    try {
      // Persist any newly typed emails back to master students records
      const emailUpdates = chosenStudents.filter(
        (s) => (studentEmailDraft[s.id] || '').trim().toLowerCase() !== (s.email || '').trim().toLowerCase()
      );
      for (const s of emailUpdates) {
        await updateDocRecord('students', s.id, {
          email: (studentEmailDraft[s.id] || '').trim().toLowerCase().slice(0, 200),
        });
      }

      await saveExamSessionFull({
        examId: editExamId ?? undefined,
        isNew: !editExamId,
        title: examTitle,
        examCode,
        subjectId: examSubjectId,
        classId: examClassId,
        durationMinutes: examDuration,
        instructions: examInstructions,
        status: examStatus,
        shuffleQuestions,
        showResultToStudent,
        selectedQuestions: chosenQuestions,
        participants: chosenStudents.map((s) => ({
          studentId: s.id,
          nis: s.nis,
          fullName: s.fullName,
          className: classMap.get(s.classId) || '-',
          email: (studentEmailDraft[s.id] || '').trim().toLowerCase(),
        })),
      });

      await Promise.all([
        qc.invalidateQueries({ queryKey: ['exam_sessions'] }),
        qc.invalidateQueries({ queryKey: ['students'] }),
        qc.invalidateQueries({ queryKey: ['activity_logs'] }),
      ]);
      notify(editExamId ? 'Sesi ujian berhasil diperbarui.' : 'Sesi ujian berhasil diterbitkan.');
      setExamModalOpen(false);
    } catch (err) {
      notify(err instanceof Error ? err.message : 'Gagal menyimpan sesi ujian.', 'error');
    } finally {
      setSavingExam(false);
    }
  };

  const handleAutoGradeExam = async (exam: ExamSession) => {
    const examAttempts = attempts.filter((a) => a.examId === exam.id);
    if (examAttempts.length === 0) {
      notify('Belum ada jawaban siswa yang masuk untuk ujian ini.', 'error');
      return;
    }
    setGradingAll(true);
    try {
      const paper = await listExamPaperItems(exam.id);
      for (const att of examAttempts) {
        const result = gradeExamSubmission(paper, questionMap, att.answersJson);
        await gradeExamAttemptRecord(
          att.id,
          result.score,
          result.maxScore,
          JSON.stringify(result.breakdown)
        );
      }
      await qc.invalidateQueries({ queryKey: ['exam_attempts'] });
      notify(`Berhasil menilai otomatis ${examAttempts.length} lembar jawaban siswa.`);
    } catch (err) {
      notify(err instanceof Error ? err.message : 'Gagal menilai otomatis.', 'error');
    } finally {
      setGradingAll(false);
    }
  };

  const handleSyncToGradebook = async (exam: ExamSession) => {
    const graded = attempts.filter((a) => a.examId === exam.id && a.status === 'graded');
    if (graded.length === 0) {
      notify('Jalankan "Nilai Otomatis Semua" terlebih dahulu sebelum mengirim ke Buku Nilai.', 'error');
      return;
    }
    setSyncingBook(true);
    try {
      const existingInst = (instrumentsQ.data ?? []).find(
        (i) => i.title === `[Ujian] ${exam.title}` && i.classId === (exam.classId || '')
      );
      const instId =
        existingInst?.id ??
        (await createDocRecord(
          'assessment_instruments',
          {
            title: `[Ujian] ${exam.title}`.slice(0, 220),
            type: 'sumatif',
            subjectId: exam.subjectId || subjects[0]?.id || '',
            classId: exam.classId || classes[0]?.id || '',
            assessmentDate: todayIsoJakarta(),
            weight: 30,
            maxScore: 100,
            status: 'selesai',
            blueprint: `Sinkronisasi otomatis dari Ujian Online (${exam.examCode})`,
          },
          { module: 'Instrumen Asesmen', action: 'Sinkronisasi Ujian', detail: `Membuat instrumen dari ujian ${exam.title}` }
        ));

      const existingResIds = new Set((resultsQ.data ?? []).map((r) => r.id));

      const records = graded
        .map((att) => {
          const matchedStu = students.find(
            (s) =>
              (s.email && s.email.toLowerCase() === att.studentEmail.toLowerCase()) ||
              (att.studentNis && s.nis === att.studentNis)
          );
          if (!matchedStu) return null;
          const resId = `res_${instId}_${matchedStu.id}`.replace(/[^a-zA-Z0-9_-]/g, '_').slice(0, 120);
          return {
            id: resId,
            instrumentId: instId,
            subjectId: exam.subjectId || subjects[0]?.id || '',
            classId: matchedStu.classId,
            studentId: matchedStu.id,
            score: att.score,
            feedback: `Ujian Online ${exam.examCode}`,
            evaluatedAt: todayIsoJakarta(),
            existing: existingResIds.has(resId),
          };
        })
        .filter((x): x is NonNullable<typeof x> => x !== null);

      if (records.length === 0) {
        notify('Tidak ada data siswa yang cocok (pastikan email/NIS terdaftar di Master Data).', 'error');
        return;
      }

      await batchUpsertResults(records);
      await Promise.all([
        qc.invalidateQueries({ queryKey: ['assessment_instruments'] }),
        qc.invalidateQueries({ queryKey: ['assessment_results'] }),
      ]);
      notify(`Berhasil mengirim ${records.length} nilai ke Buku Nilai (Penilaian & Asesmen).`);
    } catch (err) {
      notify(err instanceof Error ? err.message : 'Gagal mengirim nilai ke Buku Nilai.', 'error');
    } finally {
      setSyncingBook(false);
    }
  };

  const handleCopy = async (text: string, label: string) => {
    try {
      await navigator.clipboard.writeText(text);
      notify(`${label} disalin.`);
    } catch {
      notify(`Salin manual: ${text}`);
    }
  };

  const candidateStudents = useMemo(() => {
    return students
      .filter((s) => s.status === 'aktif' && (!participantClassFilter || s.classId === participantClassFilter))
      .sort((a, b) => a.fullName.localeCompare(b.fullName, 'id'));
  }, [students, participantClassFilter]);

  const studentPortalUrl =
    typeof window !== 'undefined' ? `${window.location.origin}/ujian-siswa` : '/ujian-siswa';

  const renderQuestionPreviewBody = (q: QuestionItem) => {
    const payload = parseQuestionPayload(q.type, q.payloadJson);
    if (q.type === 'pilihan_ganda') {
      const p = payload as MultipleChoicePayload;
      return (
        <div className="mt-2 grid gap-1 sm:grid-cols-2 text-xs text-slate-700">
          {(p.options ?? []).map((o) => (
            <div
              key={o.key}
              className={`rounded px-2 py-1 ${o.key === p.correctKey ? 'bg-emerald-50 font-medium text-emerald-800' : 'bg-slate-50'}`}
            >
              <strong>{o.key}.</strong> <MathText text={o.text} preserveNewlines={false} />
            </div>
          ))}
        </div>
      );
    }
    if (q.type === 'pilihan_ganda_kompleks') {
      const p = payload as ComplexChoicePayload;
      return (
        <div className="mt-2 grid gap-1 sm:grid-cols-2 text-xs text-slate-700">
          {(p.options ?? []).map((o) => (
            <div
              key={o.key}
              className={`rounded px-2 py-1 ${(p.correctKeys ?? []).includes(o.key) ? 'bg-emerald-50 font-medium text-emerald-800' : 'bg-slate-50'}`}
            >
              <strong>{o.key}.</strong> <MathText text={o.text} preserveNewlines={false} />
            </div>
          ))}
        </div>
      );
    }
    if (q.type === 'isian_singkat') {
      const p = payload as ShortAnswerPayload;
      return (
        <p className="mt-2 text-xs text-emerald-800">
          Kunci diterima: <strong>{(p.acceptedAnswers ?? []).join(' / ')}</strong>
        </p>
      );
    }
    if (q.type === 'pilihan_kategori') {
      const p = payload as CategoryChoicePayload;
      return (
        <div className="mt-2 space-y-1 text-xs text-slate-700">
          {(p.statements ?? []).map((st) => (
            <div key={st.id} className="flex flex-wrap items-center justify-between gap-2 rounded bg-slate-50 px-2 py-1">
              <span><MathText text={st.text} preserveNewlines={false} /></span>
              <span className="font-semibold text-emerald-700">{st.correctCategory}</span>
            </div>
          ))}
        </div>
      );
    }
    const p = payload as MatchingPayload;
    return (
      <div className="mt-2 space-y-1 text-xs text-slate-700">
        {(p.pairs ?? []).map((pair) => (
          <div key={pair.id} className="flex flex-wrap items-center gap-2 rounded bg-slate-50 px-2 py-1">
            <span><MathText text={pair.premise} preserveNewlines={false} /></span>
            <span className="text-slate-400">↔</span>
            <span className="font-medium text-emerald-700"><MathText text={pair.response} preserveNewlines={false} /></span>
          </div>
        ))}
      </div>
    );
  };

  return (
    <div className="space-y-5">
      <PageHeader
        title="Bank Soal & Ujian Online"
        subtitle="Kelola 5 jenis soal dengan dukungan penuh LaTeX, impor massal dari teks bertemplate, serta atur peserta terpilih yang boleh masuk ke Portal Ujian Siswa."
        actions={
          <div className="flex flex-wrap items-center gap-2">
            <Link
              to="/ujian-siswa"
              className="inline-flex items-center gap-1.5 rounded-md border border-slate-300 bg-white px-3 py-1.5 text-xs font-medium text-slate-700 hover:bg-slate-50"
            >
              <ExternalLink className="h-3.5 w-3.5" /> Buka Portal Siswa
            </Link>
            {tab === 'soal' && (
              <>
                <Button
                  variant="secondary"
                  size="sm"
                  onClick={() => {
                    setImportSubjectId(subjects[0]?.id || '');
                    setImportText('');
                    setImportParsed([]);
                    setImportOpen(true);
                  }}
                >
                  <Upload className="h-4 w-4" /> Impor Teks (LaTeX)
                </Button>
                <Button
                  size="sm"
                  onClick={() => {
                    setEditingQ(null);
                    setEditorOpen(true);
                  }}
                >
                  <Plus className="h-4 w-4" /> Tambah Soal
                </Button>
              </>
            )}
            {tab === 'ujian' && (
              <Button size="sm" onClick={openCreateExam}>
                <Plus className="h-4 w-4" /> Buat Sesi Ujian
              </Button>
            )}
          </div>
        }
      />

      <div className="flex flex-wrap gap-1 border-b border-slate-200">
        {([
          ['soal', `Bank Soal (${questions.length})`],
          ['ujian', `Sesi Ujian & Peserta (${exams.length})`],
          ['hasil', `Hasil & Penilaian (${attempts.length})`],
        ] as Array<[Tab, string]>).map(([k, label]) => (
          <button
            key={k}
            type="button"
            onClick={() => setTab(k)}
            className={`border-b-2 px-4 py-2 text-sm font-medium transition-colors ${
              tab === k
                ? 'border-blue-700 text-blue-700'
                : 'border-transparent text-slate-600 hover:text-slate-900'
            }`}
          >
            {label}
          </button>
        ))}
      </div>

      {/* TAB 1: BANK SOAL */}
      {tab === 'soal' && (
        <div className="space-y-4">
          <div className="flex flex-wrap items-center gap-2">
            <div className="relative min-w-[220px] flex-1 max-w-md">
              <Search className="pointer-events-none absolute top-2.5 left-2.5 h-4 w-4 text-slate-400" />
              <input
                type="search"
                placeholder="Cari teks soal atau topik..."
                value={qSearch}
                onChange={(e) => setQSearch(e.target.value)}
                className="w-full rounded-md border border-slate-300 bg-white py-1.5 pr-3 pl-8 text-sm focus:border-blue-600 focus:outline-none"
              />
            </div>
            <select
              value={qTypeFilter}
              onChange={(e) => setQTypeFilter(e.target.value as '' | QuestionType)}
              className="rounded-md border border-slate-300 bg-white px-3 py-1.5 text-sm focus:border-blue-600 focus:outline-none"
            >
              <option value="">Semua Jenis Soal (5)</option>
              {QUESTION_TYPES.map((t) => (
                <option key={t} value={t}>{QUESTION_TYPE_LABELS[t]}</option>
              ))}
            </select>
            <select
              value={qSubjectFilter}
              onChange={(e) => setQSubjectFilter(e.target.value)}
              className="rounded-md border border-slate-300 bg-white px-3 py-1.5 text-sm focus:border-blue-600 focus:outline-none"
            >
              <option value="">Semua Mata Pelajaran</option>
              {subjects.map((s) => (
                <option key={s.id} value={s.id}>{s.name}</option>
              ))}
            </select>
          </div>

          {questionsQ.isLoading ? (
            <LoadingState />
          ) : filteredQuestions.length === 0 ? (
            <EmptyState
              title="Bank soal masih kosong"
              description="Buat soal satu per satu dengan editor LaTeX (PG, PG Kompleks, Isian Singkat, Pilihan Kategori, Menjodohkan) atau impor massal dari teks bertemplate."
              action={
                <div className="flex flex-wrap justify-center gap-2">
                  <Button
                    variant="secondary"
                    size="sm"
                    onClick={() => {
                      setImportSubjectId(subjects[0]?.id || '');
                      setImportText('');
                      setImportParsed([]);
                      setImportOpen(true);
                    }}
                  >
                    <Upload className="h-4 w-4" /> Impor Teks (LaTeX)
                  </Button>
                  <Button
                    size="sm"
                    onClick={() => {
                      setEditingQ(null);
                      setEditorOpen(true);
                    }}
                  >
                    <Plus className="h-4 w-4" /> Tambah Soal
                  </Button>
                </div>
              }
            />
          ) : (
            <div className="space-y-3">
              {filteredQuestions.map((q, idx) => (
                <Panel key={q.id} className="p-4">
                  <div className="flex flex-wrap items-start justify-between gap-3">
                    <div className="min-w-0 flex-1">
                      <div className="flex flex-wrap items-center gap-2 text-xs text-slate-500">
                        <span className="font-mono font-semibold text-blue-700">#{idx + 1} · {QUESTION_TYPE_LABELS[q.type]}</span>
                        <span>·</span>
                        <span className="capitalize">{q.difficulty}</span>
                        <span>·</span>
                        <span className="font-mono">{q.points} poin</span>
                        {q.topic && (
                          <>
                            <span>·</span>
                            <span>{q.topic}</span>
                          </>
                        )}
                        {q.subjectId && (
                          <>
                            <span>·</span>
                            <span>{subjectMap.get(q.subjectId) || '-'}</span>
                          </>
                        )}
                      </div>
                      <div className="mt-2 text-sm leading-relaxed text-slate-900">
                        <MathText text={q.stem} />
                      </div>
                      {renderQuestionPreviewBody(q)}
                      {q.explanation && (
                        <p className="mt-2 border-t border-slate-100 pt-2 text-xs text-slate-600">
                          <strong>Pembahasan:</strong> <MathText text={q.explanation} preserveNewlines={false} />
                        </p>
                      )}
                    </div>
                    <div className="flex items-center gap-1">
                      <button
                        type="button"
                        onClick={() => {
                          setEditingQ(q);
                          setEditorOpen(true);
                        }}
                        className="p-1.5 text-slate-500 hover:text-blue-700"
                        aria-label="Edit soal"
                      >
                        <Pencil className="h-4 w-4" />
                      </button>
                      <button
                        type="button"
                        onClick={() => setConfirmDelQ(q)}
                        className="p-1.5 text-slate-500 hover:text-rose-700"
                        aria-label="Hapus soal"
                      >
                        <Trash2 className="h-4 w-4" />
                      </button>
                    </div>
                  </div>
                </Panel>
              ))}
            </div>
          )}
        </div>
      )}

      {/* TAB 2: SESI UJIAN */}
      {tab === 'ujian' && (
        <div className="space-y-4">
          <Panel className="flex flex-wrap items-center justify-between gap-3 bg-blue-50/50 p-4">
            <div className="text-xs text-slate-700">
              <p className="font-semibold text-slate-900">Tautan Login Portal Ujian Siswa</p>
              <p className="mt-0.5 font-mono text-blue-800">{studentPortalUrl}</p>
              <p className="mt-0.5 text-slate-600">
                Hanya siswa dengan email Google yang Anda pilih pada sesi ujian aktif yang dapat masuk dan mengerjakan soal.
              </p>
            </div>
            <div className="flex items-center gap-2">
              <Button variant="secondary" size="sm" onClick={() => void handleCopy(studentPortalUrl, 'Tautan Portal Siswa')}>
                <Copy className="h-3.5 w-3.5" /> Salin Tautan
              </Button>
              <Link
                to="/ujian-siswa"
                className="inline-flex items-center gap-1.5 rounded-md bg-blue-700 px-3 py-1.5 text-xs font-medium text-white hover:bg-blue-800"
              >
                <ExternalLink className="h-3.5 w-3.5" /> Pratinjau Portal
              </Link>
            </div>
          </Panel>

          {examsQ.isLoading ? (
            <LoadingState />
          ) : exams.length === 0 ? (
            <EmptyState
              title="Belum ada sesi ujian"
              description="Buat sesi ujian dari Bank Soal lalu pilih secara spesifik siswa yang diizinkan mengikuti ujian."
              action={
                <Button size="sm" onClick={openCreateExam}>
                  <Plus className="h-4 w-4" /> Buat Sesi Ujian
                </Button>
              }
            />
          ) : (
            <div className="grid gap-4 lg:grid-cols-2">
              {exams.map((ex) => {
                const subCount = attempts.filter((a) => a.examId === ex.id).length;
                return (
                  <Panel key={ex.id} className="p-5">
                    <div className="flex items-start justify-between gap-2">
                      <div>
                        <div className="flex flex-wrap items-center gap-2 text-xs text-slate-500">
                          <span className="font-mono font-semibold text-blue-700">{ex.examCode}</span>
                          <span>·</span>
                          <StatusText status={ex.status} />
                          <span>·</span>
                          <span>{ex.durationMinutes} menit</span>
                        </div>
                        <h3 className="mt-1 text-base font-semibold text-slate-900">{ex.title}</h3>
                        <p className="mt-0.5 text-xs text-slate-500">
                          {subjectMap.get(ex.subjectId || '') ?? 'Umum'} · {classMap.get(ex.classId || '') ?? 'Lintas Kelas'}
                        </p>
                      </div>
                      <button
                        type="button"
                        onClick={() => void handleCopy(ex.examCode, 'Kode Ujian')}
                        className="rounded border border-slate-200 px-2 py-1 text-[11px] font-medium text-slate-600 hover:bg-slate-50"
                        title="Salin Kode Ujian"
                      >
                        <Copy className="h-3.5 w-3.5" />
                      </button>
                    </div>

                    <div className="mt-3 grid grid-cols-3 gap-2 rounded-md border border-slate-200 bg-slate-50 p-3 text-center text-xs tabular-nums">
                      <div>
                        <div className="font-mono text-base font-semibold text-slate-900">{ex.questionCount}</div>
                        <div className="text-slate-500">Soal</div>
                      </div>
                      <div>
                        <div className="font-mono text-base font-semibold text-slate-900">{ex.allowedStudentCount}</div>
                        <div className="text-slate-500">Peserta Terpilih</div>
                      </div>
                      <div>
                        <div className="font-mono text-base font-semibold text-blue-700">{subCount}</div>
                        <div className="text-slate-500">Terkumpul</div>
                      </div>
                    </div>

                    <div className="mt-4 flex flex-wrap items-center justify-between gap-2 border-t border-slate-200 pt-3">
                      <div className="flex flex-wrap gap-2">
                        <Button
                          variant="secondary"
                          size="sm"
                          onClick={() => {
                            setSelectedExamForResults(ex.id);
                            setTab('hasil');
                          }}
                        >
                          <ClipboardCheck className="h-3.5 w-3.5" /> Hasil ({subCount})
                        </Button>
                        <Button variant="secondary" size="sm" onClick={() => void openEditExam(ex)}>
                          <Pencil className="h-3.5 w-3.5" /> Kelola
                        </Button>
                      </div>
                      <button
                        type="button"
                        onClick={() => setConfirmDelExam(ex)}
                        className="p-1.5 text-slate-500 hover:text-rose-700"
                        aria-label="Hapus ujian"
                      >
                        <Trash2 className="h-4 w-4" />
                      </button>
                    </div>
                  </Panel>
                );
              })}
            </div>
          )}
        </div>
      )}

      {/* TAB 3: HASIL & PENILAIAN */}
      {tab === 'hasil' && (
        <div className="space-y-4">
          <Panel className="p-4">
            <div className="flex flex-wrap items-end justify-between gap-3">
              <div className="min-w-[240px] flex-1">
                <Field label="Pilih Sesi Ujian">
                  <select
                    className={selectCls}
                    value={activeExamForResults?.id || ''}
                    onChange={(e) => setSelectedExamForResults(e.target.value)}
                  >
                    {exams.length === 0 && <option value="">Belum ada ujian</option>}
                    {exams.map((ex) => (
                      <option key={ex.id} value={ex.id}>
                        {ex.title} ({ex.examCode})
                      </option>
                    ))}
                  </select>
                </Field>
              </div>
              {activeExamForResults && (
                <div className="flex flex-wrap items-center gap-2">
                  <Button
                    size="sm"
                    disabled={gradingAll || filteredAttempts.length === 0}
                    onClick={() => void handleAutoGradeExam(activeExamForResults)}
                  >
                    <CheckCircle2 className="h-4 w-4" />
                    {gradingAll ? 'Menilai...' : 'Nilai Otomatis Semua'}
                  </Button>
                  <Button
                    variant="secondary"
                    size="sm"
                    disabled={syncingBook || filteredAttempts.filter((a) => a.status === 'graded').length === 0}
                    onClick={() => void handleSyncToGradebook(activeExamForResults)}
                  >
                    <Save className="h-4 w-4" />
                    {syncingBook ? 'Mengirim...' : 'Kirim ke Buku Nilai'}
                  </Button>
                  <Button
                    variant="secondary"
                    size="sm"
                    disabled={filteredAttempts.length === 0}
                    onClick={() =>
                      exportToExcel({
                        title: `Hasil Ujian — ${activeExamForResults.title}`,
                        subtitle: `Kode: ${activeExamForResults.examCode}`,
                        fileName: `hasil-ujian-${activeExamForResults.examCode.toLowerCase()}`,
                        columns: ['NIS', 'Nama Siswa', 'Email', 'Waktu Kumpul', 'Status', 'Nilai (0-100)'],
                        rows: filteredAttempts.map((a) => [
                          a.studentNis || '-',
                          a.studentName,
                          a.studentEmail,
                          a.submittedAt ? formatDateIndo(a.submittedAt.slice(0, 10)) : '-',
                          a.status,
                          a.status === 'graded' ? a.score : '-',
                        ]),
                      })
                    }
                  >
                    <Download className="h-3.5 w-3.5" /> Excel
                  </Button>
                  <Button
                    variant="secondary"
                    size="sm"
                    disabled={filteredAttempts.length === 0}
                    onClick={() =>
                      exportToPdf({
                        title: `Hasil Ujian — ${activeExamForResults.title}`,
                        subtitle: `Kode: ${activeExamForResults.examCode}`,
                        fileName: `hasil-ujian-${activeExamForResults.examCode.toLowerCase()}`,
                        columns: ['NIS', 'Nama Siswa', 'Email', 'Status', 'Nilai'],
                        rows: filteredAttempts.map((a) => [
                          a.studentNis || '-',
                          a.studentName,
                          a.studentEmail,
                          a.status,
                          a.status === 'graded' ? a.score : '-',
                        ]),
                      })
                    }
                  >
                    <Download className="h-3.5 w-3.5" /> PDF
                  </Button>
                </div>
              )}
            </div>
          </Panel>

          {!activeExamForResults ? (
            <EmptyState title="Belum ada sesi ujian" description="Buat sesi ujian terlebih dahulu untuk memantau jawaban siswa." />
          ) : filteredAttempts.length === 0 ? (
            <EmptyState title="Belum ada jawaban masuk" description="Bagikan tautan /ujian-siswa dan Kode Ujian kepada siswa yang sudah dipilih sebagai peserta." />
          ) : (
            <Panel className="overflow-hidden">
              <div className="overflow-x-auto">
                <table className="w-full text-left text-sm">
                  <thead className="border-b border-slate-200 bg-slate-50 text-xs text-slate-600">
                    <tr>
                      <th className="px-4 py-2.5">No</th>
                      <th className="px-4 py-2.5">NIS</th>
                      <th className="px-4 py-2.5">Nama Siswa</th>
                      <th className="px-4 py-2.5">Email</th>
                      <th className="px-4 py-2.5">Status</th>
                      <th className="px-4 py-2.5 text-right">Nilai</th>
                      <th className="px-4 py-2.5 text-right">Detail</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-slate-200">
                    {filteredAttempts.map((att, idx) => (
                      <tr key={att.id} className="hover:bg-slate-50">
                        <td className="px-4 py-2.5 font-mono text-xs text-slate-500">{idx + 1}</td>
                        <td className="px-4 py-2.5 font-mono text-xs">{att.studentNis || '-'}</td>
                        <td className="px-4 py-2.5 font-medium text-slate-900">{att.studentName}</td>
                        <td className="px-4 py-2.5 font-mono text-xs text-slate-600">{att.studentEmail}</td>
                        <td className="px-4 py-2.5">
                          <span className={`text-xs font-medium ${att.status === 'graded' ? 'text-emerald-700' : 'text-amber-700'}`}>
                            {att.status === 'graded' ? 'Sudah dinilai' : 'Menunggu nilai'}
                          </span>
                        </td>
                        <td className="px-4 py-2.5 text-right font-mono font-semibold tabular-nums text-slate-900">
                          {att.status === 'graded' ? att.score : '-'}
                        </td>
                        <td className="px-4 py-2.5 text-right">
                          <button
                            type="button"
                            onClick={() => setDetailAttempt(att)}
                            className="text-xs font-medium text-blue-700 hover:underline"
                          >
                            Rincian
                          </button>
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            </Panel>
          )}
        </div>
      )}

      {/* Question Editor Modal */}
      <QuestionEditorModal
        open={editorOpen}
        initial={editingQ}
        subjects={subjects}
        objectives={objectives}
        saving={savingQ}
        onSave={handleSaveQuestion}
        onClose={() => setEditorOpen(false)}
      />

      {/* Text Import Questions Modal (LaTeX + 5 Types) */}
      <Modal
        open={importOpen}
        title="Impor Soal dari Teks (5 Jenis + Kode LaTeX)"
        onClose={() => setImportOpen(false)}
        wide
      >
        <div className="max-h-[76vh] space-y-4 overflow-y-auto pr-1">
          <div className="flex flex-col gap-3 rounded-lg border border-blue-200 bg-blue-50/60 p-4 sm:flex-row sm:items-center sm:justify-between">
            <div className="text-xs text-slate-700">
              <p className="font-semibold text-slate-900">Langkah 1 — Gunakan template teks resmi</p>
              <p className="mt-0.5">
                Mendukung <strong>PG, PGK (Kompleks), ISIAN, KATEGORI, dan JODOH</strong> beserta semua kode LaTeX (<code className="font-mono">$...$</code> / <code className="font-mono">$$...$$</code>).
              </p>
            </div>
            <div className="flex flex-wrap gap-2">
              <Button variant="secondary" size="sm" onClick={downloadQuestionTemplateTxt}>
                <Download className="h-3.5 w-3.5" /> Unduh Template
              </Button>
              <Button
                variant="secondary"
                size="sm"
                onClick={() => void handleCopy(QUESTION_TEXT_IMPORT_TEMPLATE, 'Template soal')}
              >
                <Copy className="h-3.5 w-3.5" /> Salin
              </Button>
              <Button
                variant="secondary"
                size="sm"
                onClick={() => handleParseImport(QUESTION_TEXT_IMPORT_TEMPLATE)}
              >
                <FileText className="h-3.5 w-3.5" /> Muat Contoh
              </Button>
            </div>
          </div>

          <div className="grid gap-3 sm:grid-cols-2">
            <Field label="Mata Pelajaran Tujuan">
              <select
                className={selectCls}
                value={importSubjectId}
                onChange={(e) => setImportSubjectId(e.target.value)}
              >
                <option value="">Umum</option>
                {subjects.map((s) => (
                  <option key={s.id} value={s.id}>{s.name}</option>
                ))}
              </select>
            </Field>
            <Field label="Atau unggah berkas .txt / .md">
              <input
                ref={txtFileRef}
                type="file"
                accept=".txt,.md"
                onChange={(e) => {
                  const f = e.target.files?.[0];
                  if (f) {
                    void f.text().then((content) => handleParseImport(content));
                  }
                  if (txtFileRef.current) txtFileRef.current.value = '';
                }}
                className="w-full rounded-md border border-slate-300 bg-white px-3 py-1.5 text-xs text-slate-700 file:mr-3 file:rounded file:border-0 file:bg-blue-700 file:px-3 file:py-1 file:text-xs file:font-medium file:text-white"
              />
            </Field>
          </div>

          <Field label="Langkah 2 — Tempel teks soal berformat template (pisah antar soal dengan ---)">
            <textarea
              rows={9}
              className={`${textareaCls} font-mono text-xs`}
              placeholder="JENIS: PG&#10;SOAL: Nilai dari $\lim_{x \to 0} \frac{\sin 2x}{x}$ adalah ...&#10;A. 0&#10;B. 1&#10;C. 2&#10;KUNCI: C"
              value={importText}
              onChange={(e) => handleParseImport(e.target.value)}
            />
          </Field>

          {importParsed.length > 0 && (
            <div className="space-y-2">
              <div className="flex flex-wrap items-center gap-4 text-xs tabular-nums">
                <span className="text-slate-600">Terbaca: <strong>{importParsed.length} soal</strong></span>
                <span className="text-emerald-700">Valid: <strong>{importParsed.filter((p) => p.status === 'valid').length}</strong></span>
                <span className="text-rose-700">Perlu diperbaiki: <strong>{importParsed.filter((p) => p.status === 'error').length}</strong></span>
              </div>
              <div className="max-h-72 space-y-2 overflow-y-auto rounded-md border border-slate-200 bg-slate-50 p-3">
                {importParsed.map((p) => (
                  <div
                    key={p.index}
                    className={`rounded border bg-white p-3 text-xs ${
                      p.status === 'error' ? 'border-rose-300' : 'border-slate-200'
                    }`}
                  >
                    <div className="flex flex-wrap items-center justify-between gap-2">
                      <span className="font-mono font-semibold text-blue-700">
                        #{p.index} · {QUESTION_TYPE_SHORT[p.type]} ({QUESTION_TYPE_LABELS[p.type]}) · {p.points} poin
                      </span>
                      <span className={p.status === 'valid' ? 'font-medium text-emerald-700' : 'font-medium text-rose-700'}>
                        {p.message}
                      </span>
                    </div>
                    <div className="mt-1.5 text-sm text-slate-900">
                      <MathText text={p.stem} />
                    </div>
                  </div>
                ))}
              </div>
            </div>
          )}

          <div className="flex justify-end gap-2 border-t border-slate-200 pt-3">
            <Button variant="secondary" onClick={() => setImportOpen(false)}>Batal</Button>
            <Button
              disabled={importingQuestions || importParsed.filter((p) => p.status === 'valid').length === 0}
              onClick={() => void handleConfirmImportQuestions()}
            >
              <Upload className="h-4 w-4" />
              {importingQuestions
                ? 'Mengimpor...'
                : `Impor ${importParsed.filter((p) => p.status === 'valid').length} Soal Valid`}
            </Button>
          </div>
        </div>
      </Modal>

      {/* Exam Session Create / Edit Modal */}
      <Modal
        open={examModalOpen}
        title={editExamId ? 'Kelola Sesi Ujian & Peserta' : 'Buat Sesi Ujian Baru'}
        onClose={() => setExamModalOpen(false)}
        wide
      >
        <form onSubmit={(e) => void handleSaveExam(e)} className="max-h-[76vh] space-y-4 overflow-y-auto pr-1">
          <div className="grid gap-3 sm:grid-cols-3">
            <Field label="Judul Ujian" required>
              <input className={inputCls} required value={examTitle} onChange={(e) => setExamTitle(e.target.value)} placeholder="Ujian Harian Limit" />
            </Field>
            <Field label="Kode Ujian" required>
              <div className="flex gap-1.5">
                <input
                  className={`${inputCls} font-mono uppercase`}
                  required
                  value={examCode}
                  onChange={(e) => setExamCode(e.target.value.toUpperCase())}
                />
                <Button variant="secondary" size="sm" onClick={() => setExamCode(generateExamCode())} aria-label="Buat ulang kode">
                  <RefreshCw className="h-3.5 w-3.5" />
                </Button>
              </div>
            </Field>
            <Field label="Status">
              <select className={selectCls} value={examStatus} onChange={(e) => setExamStatus(e.target.value as 'draft' | 'aktif' | 'selesai')}>
                <option value="draft">Draf (belum dibuka)</option>
                <option value="aktif">Aktif (bisa diakses siswa terpilih)</option>
                <option value="selesai">Selesai (ditutup)</option>
              </select>
            </Field>
            <Field label="Mata Pelajaran">
              <select className={selectCls} value={examSubjectId} onChange={(e) => setExamSubjectId(e.target.value)}>
                <option value="">Umum</option>
                {subjects.map((s) => <option key={s.id} value={s.id}>{s.name}</option>)}
              </select>
            </Field>
            <Field label="Kelas Utama">
              <select className={selectCls} value={examClassId} onChange={(e) => setExamClassId(e.target.value)}>
                <option value="">Lintas Kelas</option>
                {classes.map((c) => <option key={c.id} value={c.id}>{c.name}</option>)}
              </select>
            </Field>
            <Field label="Durasi (Menit)" required>
              <input type="number" min={5} max={600} className={inputCls} value={examDuration} onChange={(e) => setExamDuration(Number(e.target.value) || 60)} />
            </Field>
          </div>

          <Field label="Petunjuk Ujian">
            <textarea rows={2} className={textareaCls} value={examInstructions} onChange={(e) => setExamInstructions(e.target.value)} />
          </Field>

          <div className="flex flex-wrap gap-4 text-xs text-slate-700">
            <label className="inline-flex cursor-pointer items-center gap-2">
              <input type="checkbox" checked={shuffleQuestions} onChange={(e) => setShuffleQuestions(e.target.checked)} />
              Acak urutan soal untuk setiap siswa
            </label>
            <label className="inline-flex cursor-pointer items-center gap-2">
              <input type="checkbox" checked={showResultToStudent} onChange={(e) => setShowResultToStudent(e.target.checked)} />
              Tampilkan nilai ke siswa setelah dinilai
            </label>
          </div>

          {/* Select Questions */}
          <div className="space-y-2 rounded-lg border border-slate-200 p-3.5">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <p className="text-xs font-semibold text-slate-900">
                1. Pilih Soal ({selectedQIds.length} terpilih ·{' '}
                {selectedQIds.reduce((s, id) => s + Number(questionMap.get(id)?.points || 0), 0)} total poin)
              </p>
              <div className="flex gap-2">
                <button
                  type="button"
                  onClick={() => setSelectedQIds(questions.map((q) => q.id))}
                  className="text-xs font-medium text-blue-700 hover:underline"
                >
                  Pilih Semua
                </button>
                <button
                  type="button"
                  onClick={() => setSelectedQIds([])}
                  className="text-xs font-medium text-slate-500 hover:underline"
                >
                  Kosongkan
                </button>
              </div>
            </div>
            {questions.length === 0 ? (
              <p className="text-xs text-slate-500">Bank soal masih kosong. Tambahkan atau impor soal terlebih dahulu.</p>
            ) : (
              <div className="max-h-48 space-y-1.5 overflow-y-auto pr-1">
                {questions.map((q) => {
                  const checked = selectedQIds.includes(q.id);
                  return (
                    <label
                      key={q.id}
                      className={`flex cursor-pointer items-start gap-2 rounded border p-2 text-xs ${
                        checked ? 'border-blue-300 bg-blue-50/50' : 'border-slate-200 bg-white'
                      }`}
                    >
                      <input
                        type="checkbox"
                        className="mt-0.5"
                        checked={checked}
                        onChange={() =>
                          setSelectedQIds((prev) =>
                            prev.includes(q.id) ? prev.filter((x) => x !== q.id) : [...prev, q.id]
                          )
                        }
                      />
                      <div className="min-w-0 flex-1">
                        <span className="font-mono font-semibold text-blue-700">
                          {QUESTION_TYPE_SHORT[q.type]} · {q.points} poin
                        </span>
                        <div className="truncate text-slate-800">{q.stem}</div>
                      </div>
                    </label>
                  );
                })}
              </div>
            )}
          </div>

          {/* Select Authorized Students */}
          <div className="space-y-2 rounded-lg border border-slate-200 p-3.5">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <p className="text-xs font-semibold text-slate-900">
                2. Pilih Siswa Peserta yang Diizinkan ({selectedStudentIds.length} siswa)
              </p>
              <div className="flex flex-wrap items-center gap-2">
                <select
                  value={participantClassFilter}
                  onChange={(e) => setParticipantClassFilter(e.target.value)}
                  className="rounded border border-slate-300 bg-white px-2 py-1 text-xs"
                >
                  <option value="">Semua Kelas</option>
                  {classes.map((c) => (
                    <option key={c.id} value={c.id}>{c.name}</option>
                  ))}
                </select>
                <button
                  type="button"
                  onClick={() =>
                    setSelectedStudentIds((prev) =>
                      Array.from(new Set([...prev, ...candidateStudents.map((s) => s.id)]))
                    )
                  }
                  className="text-xs font-medium text-blue-700 hover:underline"
                >
                  Pilih Semua
                </button>
                <button
                  type="button"
                  onClick={() => setSelectedStudentIds([])}
                  className="text-xs font-medium text-slate-500 hover:underline"
                >
                  Kosongkan
                </button>
              </div>
            </div>
            <p className="text-[11px] text-slate-500">
              Setiap siswa terpilih wajib memiliki email Google yang valid agar server dapat memverifikasi akses ujiannya secara aman.
            </p>
            {candidateStudents.length === 0 ? (
              <div className="flex flex-wrap items-center justify-between gap-2 rounded bg-slate-50 p-3 text-xs text-slate-600">
                <span>Belum ada siswa aktif pada filter kelas ini.</span>
                <Link to="/master" className="inline-flex items-center gap-1 font-medium text-blue-700 hover:underline">
                  <Users className="h-3.5 w-3.5" /> Buka Master Data Siswa
                </Link>
              </div>
            ) : (
              <div className="max-h-56 overflow-auto rounded border border-slate-200">
                <table className="w-full text-left text-xs">
                  <thead className="sticky top-0 border-b border-slate-200 bg-slate-50 text-slate-600">
                    <tr>
                      <th className="w-8 px-2.5 py-2" />
                      <th className="px-2.5 py-2">NIS</th>
                      <th className="px-2.5 py-2">Nama Siswa</th>
                      <th className="px-2.5 py-2">Kelas</th>
                      <th className="px-2.5 py-2">Email Google Siswa</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-slate-100">
                    {candidateStudents.map((st) => {
                      const checked = selectedStudentIds.includes(st.id);
                      return (
                        <tr key={st.id} className={checked ? 'bg-blue-50/40' : ''}>
                          <td className="px-2.5 py-1.5">
                            <input
                              type="checkbox"
                              checked={checked}
                              onChange={() =>
                                setSelectedStudentIds((prev) =>
                                  prev.includes(st.id) ? prev.filter((x) => x !== st.id) : [...prev, st.id]
                                )
                              }
                            />
                          </td>
                          <td className="px-2.5 py-1.5 font-mono">{st.nis}</td>
                          <td className="px-2.5 py-1.5 font-medium text-slate-900">{st.fullName}</td>
                          <td className="px-2.5 py-1.5">{classMap.get(st.classId) || '-'}</td>
                          <td className="px-2.5 py-1.5">
                            <input
                              type="email"
                              placeholder="siswa@belajar.id"
                              value={studentEmailDraft[st.id] ?? ''}
                              onChange={(e) =>
                                setStudentEmailDraft((prev) => ({
                                  ...prev,
                                  [st.id]: e.target.value.toLowerCase(),
                                }))
                              }
                              className="w-full min-w-[180px] rounded border border-slate-300 px-2 py-1 font-mono text-[11px] focus:border-blue-600 focus:outline-none"
                            />
                          </td>
                        </tr>
                      );
                    })}
                  </tbody>
                </table>
              </div>
            )}
          </div>

          <div className="flex justify-end gap-2 border-t border-slate-200 pt-3">
            <Button variant="secondary" onClick={() => setExamModalOpen(false)}>Batal</Button>
            <Button type="submit" disabled={savingExam}>
              <Save className="h-4 w-4" /> {savingExam ? 'Menyimpan...' : 'Simpan & Terbitkan Ujian'}
            </Button>
          </div>
        </form>
      </Modal>

      {/* Attempt Detail Modal */}
      <Modal
        open={Boolean(detailAttempt)}
        title={`Rincian Jawaban — ${detailAttempt?.studentName ?? ''}`}
        onClose={() => setDetailAttempt(null)}
        wide
      >
        {detailAttempt && (() => {
          let breakdown: QuestionGradeDetail[] = [];
          try {
            breakdown = JSON.parse(detailAttempt.breakdownJson || '[]') as QuestionGradeDetail[];
          } catch {
            breakdown = [];
          }
          return (
            <div className="space-y-3 text-xs">
              <div className="flex flex-wrap gap-4 rounded bg-slate-50 p-3">
                <span><strong>Email:</strong> {detailAttempt.studentEmail}</span>
                <span><strong>Status:</strong> {detailAttempt.status === 'graded' ? 'Sudah dinilai' : 'Menunggu nilai'}</span>
                <span><strong>Skor:</strong> <span className="font-mono font-semibold text-blue-700">{detailAttempt.score} / 100</span></span>
              </div>
              {breakdown.length === 0 ? (
                <p className="text-slate-600">Klik tombol &ldquo;Nilai Otomatis Semua&rdquo; untuk menghasilkan rincian skor per soal.</p>
              ) : (
                <div className="max-h-72 overflow-y-auto rounded border border-slate-200">
                  <table className="w-full text-left">
                    <thead className="border-b border-slate-200 bg-slate-50 text-slate-600">
                      <tr>
                        <th className="px-3 py-2">No</th>
                        <th className="px-3 py-2">Status</th>
                        <th className="px-3 py-2">Ringkasan Kunci</th>
                        <th className="px-3 py-2 text-right">Poin</th>
                      </tr>
                    </thead>
                    <tbody className="divide-y divide-slate-100">
                      {breakdown.map((b, i) => (
                        <tr key={b.questionId || i}>
                          <td className="px-3 py-2 font-mono">{i + 1}</td>
                          <td className={`px-3 py-2 font-medium ${b.isCorrect ? 'text-emerald-700' : 'text-rose-700'}`}>
                            {b.isCorrect ? 'Benar' : b.earned > 0 ? 'Sebagian' : 'Salah'}
                          </td>
                          <td className="px-3 py-2 text-slate-600">{b.correctSummary || '-'}</td>
                          <td className="px-3 py-2 text-right font-mono">{b.earned} / {b.maxPoints}</td>
                        </tr>
                      ))}
                    </tbody>
                  </table>
                </div>
              )}
            </div>
          );
        })()}
      </Modal>

      <ConfirmModal
        open={Boolean(confirmDelQ)}
        title="Hapus Soal"
        description="Yakin ingin menghapus butir soal ini dari Bank Soal?"
        onConfirm={async () => {
          if (!confirmDelQ) return;
          try {
            await qMut.remove.mutateAsync({ id: confirmDelQ.id, detail: 'Menghapus butir soal' });
            notify('Soal dihapus.');
            setConfirmDelQ(null);
          } catch (err) {
            notify(err instanceof Error ? err.message : 'Gagal menghapus soal.', 'error');
          }
        }}
        onCancel={() => setConfirmDelQ(null)}
      />

      <ConfirmModal
        open={Boolean(confirmDelExam)}
        title="Hapus Sesi Ujian"
        description={`Yakin ingin menghapus sesi ujian "${confirmDelExam?.title ?? ''}"?`}
        onConfirm={async () => {
          if (!confirmDelExam) return;
          try {
            await examMut.remove.mutateAsync({ id: confirmDelExam.id, detail: `Menghapus ujian ${confirmDelExam.title}` });
            notify('Sesi ujian dihapus.');
            setConfirmDelExam(null);
          } catch (err) {
            notify(err instanceof Error ? err.message : 'Gagal menghapus ujian.', 'error');
          }
        }}
        onCancel={() => setConfirmDelExam(null)}
      />
    </div>
  );
}
