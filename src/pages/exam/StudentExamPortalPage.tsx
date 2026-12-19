import { useEffect, useMemo, useState } from 'react';
import { Link } from 'react-router-dom';
import {
  ArrowLeft,
  CheckCircle2,
  Clock,
  GraduationCap,
  KeyRound,
  LogIn,
  LogOut,
  Send,
  ShieldCheck,
} from 'lucide-react';
import { useAuth } from '../../contexts/AuthContext.tsx';
import { useToast } from '../../contexts/ToastContext.tsx';
import {
  listAllowedActiveExamsForStudent,
  listExamPaperItems,
  listMyStudentExamAttempts,
  submitStudentExamAttempt,
} from '../../services/firestoreService.ts';
import { LatexToolbar, MathText } from '../../components/MathText.tsx';
import { Button, ConfirmModal, ErrorBanner, LoadingState, Panel, inputCls } from '../../components/ui/Primitives.tsx';
import { QUESTION_TYPE_LABELS } from '../../utils/questionTextImport.ts';
import type { ExamAttempt, ExamPaperItem, ExamSession } from '../../types/index.ts';

interface PublicChoicePayload {
  options?: Array<{ key: string; text: string }>;
}
interface PublicCategoryPayload {
  categories?: string[];
  statements?: Array<{ id: string; text: string }>;
}
interface PublicMatchingPayload {
  premises?: Array<{ id: string; premise: string }>;
  responses?: string[];
}

function parseJsonSafe<T>(raw: string, fallback: T): T {
  try {
    return JSON.parse(raw) as T;
  } catch {
    return fallback;
  }
}

export function StudentExamPortalPage() {
  const { user, profile, isAdmin, authError, signInWithGoogle, logout } = useAuth();
  const { notify } = useToast();

  const [loginLoading, setLoginLoading] = useState(false);
  const [loadingExams, setLoadingExams] = useState(false);
  const [loadError, setLoadError] = useState<string | null>(null);
  const [exams, setExams] = useState<ExamSession[]>([]);
  const [attempts, setAttempts] = useState<ExamAttempt[]>([]);

  const [examCodeInput, setExamCodeInput] = useState('');
  const [studentNameInput, setStudentNameInput] = useState('');
  const [studentNisInput, setStudentNisInput] = useState('');

  // Active exam runner state
  const [activeExam, setActiveExam] = useState<ExamSession | null>(null);
  const [paper, setPaper] = useState<ExamPaperItem[]>([]);
  const [loadingPaper, setLoadingPaper] = useState(false);
  const [currentIdx, setCurrentIdx] = useState(0);
  const [answers, setAnswers] = useState<Record<string, unknown>>({});
  const [secondsLeft, setSecondsLeft] = useState(0);
  const [confirmSubmit, setConfirmSubmit] = useState(false);
  const [submitting, setSubmitting] = useState(false);

  const isTeacherOrAdmin = isAdmin || profile?.role === 'guru';

  const refreshData = async () => {
    if (!user?.email) return;
    setLoadingExams(true);
    setLoadError(null);
    try {
      const [allowedExams, myAttempts] = await Promise.all([
        listAllowedActiveExamsForStudent(user.email),
        listMyStudentExamAttempts(user.uid),
      ]);
      setExams(allowedExams);
      setAttempts(myAttempts);
      if (!studentNameInput) {
        setStudentNameInput(profile?.displayName || user.displayName || user.email.split('@')[0] || '');
      }
    } catch (err) {
      setLoadError(err instanceof Error ? err.message : 'Gagal memuat daftar ujian.');
    } finally {
      setLoadingExams(false);
    }
  };

  useEffect(() => {
    if (user?.email) {
      void refreshData();
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [user?.uid, user?.email]);

  // Live countdown timer while taking exam
  useEffect(() => {
    if (!activeExam || secondsLeft <= 0) return;
    const id = window.setInterval(() => {
      setSecondsLeft((prev) => {
        if (prev <= 1) {
          window.clearInterval(id);
          void handleSubmitExam(true);
          return 0;
        }
        return prev - 1;
      });
    }, 1000);
    return () => window.clearInterval(id);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [activeExam?.id, secondsLeft > 0]);

  const attemptByExam = useMemo(() => {
    const map = new Map<string, ExamAttempt>();
    for (const a of attempts) map.set(a.examId, a);
    return map;
  }, [attempts]);

  const handleStartExam = async (exam: ExamSession) => {
    if (attemptByExam.has(exam.id)) {
      notify('Anda sudah mengumpulkan ujian ini.', 'error');
      return;
    }
    const typedCode = examCodeInput.trim().toUpperCase();
    if (typedCode && typedCode !== exam.examCode.toUpperCase()) {
      notify(`Kode ujian tidak cocok dengan ${exam.examCode}. Periksa kembali kode dari guru.`, 'error');
      return;
    }
    if (!studentNameInput.trim()) {
      notify('Isi nama lengkap Anda terlebih dahulu sebelum memulai ujian.', 'error');
      return;
    }

    setLoadingPaper(true);
    try {
      const items = await listExamPaperItems(exam.id);
      if (items.length === 0) {
        notify('Soal ujian belum dipublikasikan oleh guru.', 'error');
        return;
      }
      const arranged = exam.shuffleQuestions
        ? [...items].sort(() => Math.random() - 0.5)
        : items;
      setPaper(arranged);
      setAnswers({});
      setCurrentIdx(0);
      setSecondsLeft(Math.max(exam.durationMinutes, 5) * 60);
      setActiveExam(exam);
    } catch (err) {
      notify(err instanceof Error ? err.message : 'Akses ke soal ujian ditolak oleh sistem.', 'error');
    } finally {
      setLoadingPaper(false);
    }
  };

  const handleSubmitExam = async (auto = false) => {
    if (!activeExam || submitting) return;
    setSubmitting(true);
    setConfirmSubmit(false);
    try {
      await submitStudentExamAttempt({
        exam: activeExam,
        studentName: studentNameInput.trim() || user?.displayName || user?.email || 'Siswa',
        studentNis: studentNisInput.trim(),
        answers,
      });
      notify(auto ? 'Waktu habis! Jawaban Anda otomatis dikumpulkan.' : 'Jawaban ujian berhasil dikumpulkan.');
      setActiveExam(null);
      setPaper([]);
      setAnswers({});
      setSecondsLeft(0);
      await refreshData();
    } catch (err) {
      notify(err instanceof Error ? err.message : 'Gagal mengumpulkan jawaban ujian.', 'error');
    } finally {
      setSubmitting(false);
    }
  };

  const formatTimer = (totalSec: number) => {
    const h = Math.floor(totalSec / 3600);
    const m = Math.floor((totalSec % 3600) / 60);
    const s = totalSec % 60;
    const mm = String(m).padStart(2, '0');
    const ss = String(s).padStart(2, '0');
    return h > 0 ? `${h}:${mm}:${ss}` : `${mm}:${ss}`;
  };

  const isQuestionAnswered = (q: ExamPaperItem): boolean => {
    const val = answers[q.id];
    if (val === undefined || val === null) return false;
    if (typeof val === 'string') return val.trim().length > 0;
    if (Array.isArray(val)) return val.length > 0;
    if (typeof val === 'object') return Object.values(val as Record<string, string>).some((x) => Boolean(x));
    return false;
  };

  // SIGNED OUT VIEW (Dedicated Student Login Portal)
  if (!user) {
    return (
      <div className="flex min-h-screen items-center justify-center bg-slate-50 p-6">
        <div className="w-full max-w-md rounded-lg border border-slate-200 bg-white p-8">
          <div className="flex items-center gap-2.5 text-[#0f1f3a]">
            <GraduationCap className="h-6 w-6 text-blue-700" />
            <span className="text-base font-semibold tracking-tight">Portal Ujian Siswa</span>
          </div>
          <h1 className="mt-5 text-2xl font-semibold tracking-tight text-slate-900">
            Masuk Peserta Ujian
          </h1>
          <p className="mt-2 text-sm text-slate-600">
            Masuk menggunakan akun Google siswa yang sudah didaftarkan oleh guru atau admin soal pada sesi ujian.
          </p>

          {authError && (
            <div className="mt-4">
              <ErrorBanner message={authError} />
            </div>
          )}

          <button
            type="button"
            disabled={loginLoading}
            onClick={async () => {
              setLoginLoading(true);
              try {
                await signInWithGoogle('siswa');
              } catch {
                // handled by context
              } finally {
                setLoginLoading(false);
              }
            }}
            className="mt-6 flex w-full items-center justify-center gap-2.5 rounded-md bg-emerald-700 px-4 py-2.5 text-sm font-medium text-white transition-colors hover:bg-emerald-800 disabled:opacity-60"
          >
            <LogIn className="h-4 w-4" />
            {loginLoading ? 'Menghubungkan...' : 'Masuk dengan Google Siswa'}
          </button>

          <div className="mt-6 space-y-3 border-t border-slate-200 pt-5 text-xs text-slate-600">
            <div className="flex items-start gap-2">
              <ShieldCheck className="mt-0.5 h-4 w-4 shrink-0 text-emerald-700" />
              <p>Akses soal ujian dijaga oleh server: hanya siswa yang dipilih admin soal yang dapat melihat dan mengerjakan ujian.</p>
            </div>
            <Link
              to="/"
              className="inline-flex items-center gap-1.5 font-medium text-blue-700 hover:underline"
            >
              <ArrowLeft className="h-3.5 w-3.5" /> Kembali ke Login Guru / Admin
            </Link>
          </div>
        </div>
      </div>
    );
  }

  // ACTIVE EXAM RUNNER VIEW
  if (activeExam) {
    const q = paper[currentIdx];
    const answeredCount = paper.filter(isQuestionAnswered).length;

    return (
      <div className="min-h-screen bg-slate-50">
        <header className="sticky top-0 z-30 border-b border-slate-200 bg-white px-4 py-3 sm:px-6">
          <div className="mx-auto flex max-w-6xl flex-wrap items-center justify-between gap-3">
            <div className="min-w-0">
              <p className="font-mono text-[11px] font-semibold text-blue-700">{activeExam.examCode}</p>
              <h1 className="truncate text-sm font-semibold text-slate-900 sm:text-base">{activeExam.title}</h1>
            </div>
            <div className="flex items-center gap-3">
              <div
                className={`inline-flex items-center gap-1.5 rounded-md border px-3 py-1.5 font-mono text-sm font-semibold tabular-nums ${
                  secondsLeft < 300
                    ? 'border-rose-300 bg-rose-50 text-rose-700'
                    : 'border-slate-200 bg-slate-50 text-slate-900'
                }`}
              >
                <Clock className="h-4 w-4" />
                {formatTimer(secondsLeft)}
              </div>
              <Button size="sm" onClick={() => setConfirmSubmit(true)} disabled={submitting}>
                <Send className="h-4 w-4" /> Kumpulkan ({answeredCount}/{paper.length})
              </Button>
            </div>
          </div>
        </header>

        <div className="mx-auto grid max-w-6xl gap-5 p-4 sm:p-6 lg:grid-cols-[1fr_260px]">
          {/* Question Card */}
          <Panel className="p-5 sm:p-6">
            {q && (
              <div className="space-y-5">
                <div className="flex flex-wrap items-center justify-between gap-2 border-b border-slate-200 pb-3 text-xs text-slate-500">
                  <span className="font-mono font-semibold text-blue-700">
                    Soal {currentIdx + 1} dari {paper.length} · {QUESTION_TYPE_LABELS[q.type]}
                  </span>
                  <span className="font-mono">{q.points} poin</span>
                </div>

                <div className="text-base leading-relaxed text-slate-900">
                  <MathText text={q.stem} />
                </div>

                {/* Answer Input per Type */}
                {q.type === 'pilihan_ganda' && (() => {
                  const p = parseJsonSafe<PublicChoicePayload>(q.publicPayloadJson, {});
                  const selected = typeof answers[q.id] === 'string' ? (answers[q.id] as string) : '';
                  return (
                    <div className="space-y-2.5">
                      {(p.options ?? []).map((opt) => (
                        <label
                          key={opt.key}
                          className={`flex cursor-pointer items-start gap-3 rounded-lg border p-3.5 text-sm transition-colors ${
                            selected === opt.key
                              ? 'border-blue-600 bg-blue-50/70'
                              : 'border-slate-200 bg-white hover:bg-slate-50'
                          }`}
                        >
                          <input
                            type="radio"
                            name={`q_${q.id}`}
                            className="mt-1"
                            checked={selected === opt.key}
                            onChange={() => setAnswers((prev) => ({ ...prev, [q.id]: opt.key }))}
                          />
                          <span>
                            <strong className="mr-2">{opt.key}.</strong>
                            <MathText text={opt.text} preserveNewlines={false} />
                          </span>
                        </label>
                      ))}
                    </div>
                  );
                })()}

                {q.type === 'pilihan_ganda_kompleks' && (() => {
                  const p = parseJsonSafe<PublicChoicePayload>(q.publicPayloadJson, {});
                  const selected = Array.isArray(answers[q.id]) ? (answers[q.id] as string[]) : [];
                  const toggle = (k: string) => {
                    const next = selected.includes(k) ? selected.filter((x) => x !== k) : [...selected, k];
                    setAnswers((prev) => ({ ...prev, [q.id]: next }));
                  };
                  return (
                    <div className="space-y-2.5">
                      <p className="text-xs font-medium text-blue-700">Pilih lebih dari satu jawaban yang benar:</p>
                      {(p.options ?? []).map((opt) => (
                        <label
                          key={opt.key}
                          className={`flex cursor-pointer items-start gap-3 rounded-lg border p-3.5 text-sm transition-colors ${
                            selected.includes(opt.key)
                              ? 'border-blue-600 bg-blue-50/70'
                              : 'border-slate-200 bg-white hover:bg-slate-50'
                          }`}
                        >
                          <input
                            type="checkbox"
                            className="mt-1"
                            checked={selected.includes(opt.key)}
                            onChange={() => toggle(opt.key)}
                          />
                          <span>
                            <strong className="mr-2">{opt.key}.</strong>
                            <MathText text={opt.text} preserveNewlines={false} />
                          </span>
                        </label>
                      ))}
                    </div>
                  );
                })()}

                {q.type === 'isian_singkat' && (() => {
                  const current = typeof answers[q.id] === 'string' ? (answers[q.id] as string) : '';
                  return (
                    <div className="space-y-2">
                      <label className="block text-xs font-medium text-slate-700">
                        Jawaban Singkat (mendukung ketik langsung kode LaTeX)
                      </label>
                      <div>
                        <LatexToolbar
                          compact
                          onInsert={(snippet) =>
                            setAnswers((prev) => ({
                              ...prev,
                              [q.id]: `${current}${current ? ' ' : ''}${snippet}`,
                            }))
                          }
                        />
                        <input
                          type="text"
                          value={current}
                          onChange={(e) => setAnswers((prev) => ({ ...prev, [q.id]: e.target.value }))}
                          placeholder="Tulis jawaban akhir, misal: 8 atau $\frac{1}{2}$"
                          className="w-full rounded-b-md border border-slate-300 bg-white px-3 py-2.5 font-mono text-sm focus:border-blue-600 focus:outline-none"
                        />
                      </div>
                      {/\$|\\\[|\\\(/.test(current) && (
                        <div className="rounded border border-blue-100 bg-blue-50/50 px-3 py-2 text-sm">
                          <span className="mr-2 text-[10px] font-semibold uppercase text-blue-700">Pratinjau:</span>
                          <MathText text={current} preserveNewlines={false} />
                        </div>
                      )}
                    </div>
                  );
                })()}

                {q.type === 'pilihan_kategori' && (() => {
                  const p = parseJsonSafe<PublicCategoryPayload>(q.publicPayloadJson, {});
                  const cats = p.categories ?? ['Benar', 'Salah'];
                  const map =
                    answers[q.id] && typeof answers[q.id] === 'object' && !Array.isArray(answers[q.id])
                      ? (answers[q.id] as Record<string, string>)
                      : {};
                  return (
                    <div className="overflow-x-auto rounded-lg border border-slate-200">
                      <table className="w-full text-left text-sm">
                        <thead className="border-b border-slate-200 bg-slate-50 text-xs text-slate-600">
                          <tr>
                            <th className="px-4 py-2.5">Pernyataan</th>
                            {cats.map((c) => (
                              <th key={c} className="px-3 py-2.5 text-center whitespace-nowrap">{c}</th>
                            ))}
                          </tr>
                        </thead>
                        <tbody className="divide-y divide-slate-200">
                          {(p.statements ?? []).map((st) => (
                            <tr key={st.id}>
                              <td className="px-4 py-3 text-slate-900">
                                <MathText text={st.text} preserveNewlines={false} />
                              </td>
                              {cats.map((c) => (
                                <td key={c} className="px-3 py-3 text-center">
                                  <input
                                    type="radio"
                                    name={`cat_${q.id}_${st.id}`}
                                    checked={map[st.id] === c}
                                    onChange={() =>
                                      setAnswers((prev) => ({
                                        ...prev,
                                        [q.id]: { ...map, [st.id]: c },
                                      }))
                                    }
                                  />
                                </td>
                              ))}
                            </tr>
                          ))}
                        </tbody>
                      </table>
                    </div>
                  );
                })()}

                {q.type === 'menjodohkan' && (() => {
                  const p = parseJsonSafe<PublicMatchingPayload>(q.publicPayloadJson, {});
                  const responses = p.responses ?? [];
                  const map =
                    answers[q.id] && typeof answers[q.id] === 'object' && !Array.isArray(answers[q.id])
                      ? (answers[q.id] as Record<string, string>)
                      : {};
                  return (
                    <div className="space-y-3">
                      <p className="text-xs text-slate-600">
                        Pilih pasangan jawaban yang tepat untuk setiap pernyataan di sebelah kiri:
                      </p>
                      {(p.premises ?? []).map((item) => {
                        const chosen = map[item.id] ?? '';
                        return (
                          <div
                            key={item.id}
                            className="grid gap-2 rounded-lg border border-slate-200 bg-slate-50/60 p-3 sm:grid-cols-2 sm:items-center"
                          >
                            <div className="text-sm font-medium text-slate-900">
                              <MathText text={item.premise} preserveNewlines={false} />
                            </div>
                            <div className="space-y-1">
                              <select
                                className="w-full rounded-md border border-slate-300 bg-white px-2.5 py-2 text-xs focus:border-blue-600 focus:outline-none"
                                value={chosen}
                                onChange={(e) =>
                                  setAnswers((prev) => ({
                                    ...prev,
                                    [q.id]: { ...map, [item.id]: e.target.value },
                                  }))
                                }
                              >
                                <option value="">— Pilih Pasangan —</option>
                                {responses.map((res, ri) => (
                                  <option key={ri} value={res}>{res}</option>
                                ))}
                              </select>
                              {chosen && /\$|\\\[|\\\(/.test(chosen) && (
                                <div className="text-xs text-blue-800">
                                  <MathText text={chosen} preserveNewlines={false} />
                                </div>
                              )}
                            </div>
                          </div>
                        );
                      })}
                    </div>
                  );
                })()}

                <div className="flex items-center justify-between border-t border-slate-200 pt-4">
                  <Button
                    variant="secondary"
                    size="sm"
                    disabled={currentIdx === 0}
                    onClick={() => setCurrentIdx((i) => Math.max(0, i - 1))}
                  >
                    Sebelumnya
                  </Button>
                  {currentIdx < paper.length - 1 ? (
                    <Button
                      size="sm"
                      onClick={() => setCurrentIdx((i) => Math.min(paper.length - 1, i + 1))}
                    >
                      Soal Berikutnya
                    </Button>
                  ) : (
                    <Button size="sm" onClick={() => setConfirmSubmit(true)}>
                      <Send className="h-4 w-4" /> Selesai &amp; Kumpulkan
                    </Button>
                  )}
                </div>
              </div>
            )}
          </Panel>

          {/* Question Navigator */}
          <Panel className="h-fit p-4">
            <h2 className="text-xs font-semibold uppercase tracking-wide text-slate-600">
              Navigasi Soal ({answeredCount}/{paper.length})
            </h2>
            <div className="mt-3 grid grid-cols-5 gap-2">
              {paper.map((item, idx) => {
                const done = isQuestionAnswered(item);
                const active = idx === currentIdx;
                return (
                  <button
                    key={item.id}
                    type="button"
                    onClick={() => setCurrentIdx(idx)}
                    className={`rounded-md border py-2 font-mono text-xs font-semibold transition-colors ${
                      active
                        ? 'border-blue-700 bg-blue-700 text-white'
                        : done
                        ? 'border-emerald-300 bg-emerald-50 text-emerald-800'
                        : 'border-slate-200 bg-white text-slate-700 hover:bg-slate-50'
                    }`}
                  >
                    {idx + 1}
                  </button>
                );
              })}
            </div>
            <p className="mt-4 text-[11px] text-slate-500">
              Hijau = sudah dijawab. Pastikan seluruh nomor terisi sebelum mengumpulkan ujian.
            </p>
          </Panel>
        </div>

        <ConfirmModal
          open={confirmSubmit}
          title="Kumpulkan Jawaban Ujian?"
          description={`Anda telah menjawab ${answeredCount} dari ${paper.length} soal. Setelah dikumpulkan, jawaban tidak dapat diubah lagi.`}
          confirmLabel="Ya, Kumpulkan Sekarang"
          onConfirm={() => void handleSubmitExam(false)}
          onCancel={() => setConfirmSubmit(false)}
        />
      </div>
    );
  }

  // STUDENT DASHBOARD (Exam Lobby)
  return (
    <div className="min-h-screen bg-slate-50">
      <header className="border-b border-slate-200 bg-white px-4 py-4 sm:px-6">
        <div className="mx-auto flex max-w-5xl flex-wrap items-center justify-between gap-3">
          <div className="flex items-center gap-2.5 text-[#0f1f3a]">
            <GraduationCap className="h-6 w-6 text-emerald-700" />
            <div>
              <h1 className="text-base font-semibold leading-tight">Portal Ujian Siswa</h1>
              <p className="text-xs text-slate-500">{user.email}</p>
            </div>
          </div>
          <div className="flex items-center gap-2">
            {isTeacherOrAdmin && (
              <Link
                to="/ujian"
                className="inline-flex items-center gap-1.5 rounded-md border border-slate-300 bg-white px-3 py-1.5 text-xs font-medium text-slate-700 hover:bg-slate-50"
              >
                <ArrowLeft className="h-3.5 w-3.5" /> Kembali ke Panel Guru
              </Link>
            )}
            <Button variant="secondary" size="sm" onClick={() => void logout()}>
              <LogOut className="h-3.5 w-3.5" /> Keluar
            </Button>
          </div>
        </div>
      </header>

      <main className="mx-auto max-w-5xl space-y-5 p-4 sm:p-6">
        <Panel className="p-5">
          <h2 className="text-sm font-semibold text-slate-900">Identitas Peserta Ujian</h2>
          <div className="mt-3 grid gap-3 sm:grid-cols-3">
            <div>
              <label className="mb-1 block text-xs font-medium text-slate-700">Nama Lengkap</label>
              <input
                className={inputCls}
                value={studentNameInput}
                onChange={(e) => setStudentNameInput(e.target.value)}
                placeholder="Nama lengkap siswa"
              />
            </div>
            <div>
              <label className="mb-1 block text-xs font-medium text-slate-700">NIS (opsional)</label>
              <input
                className={inputCls}
                value={studentNisInput}
                onChange={(e) => setStudentNisInput(e.target.value)}
                placeholder="Contoh: 261001"
              />
            </div>
            <div>
              <label className="mb-1 block text-xs font-medium text-slate-700">Verifikasi Kode Ujian (opsional)</label>
              <div className="relative">
                <KeyRound className="pointer-events-none absolute top-2.5 left-2.5 h-4 w-4 text-slate-400" />
                <input
                  className={`${inputCls} pl-8 font-mono uppercase`}
                  value={examCodeInput}
                  onChange={(e) => setExamCodeInput(e.target.value.toUpperCase())}
                  placeholder="UJ-XXXXXX"
                />
              </div>
            </div>
          </div>
        </Panel>

        {loadError && <ErrorBanner message={loadError} />}

        <div className="flex items-center justify-between">
          <h2 className="text-sm font-semibold text-slate-900">Ujian Aktif yang Tersedia untuk Anda</h2>
          <Button variant="secondary" size="sm" onClick={() => void refreshData()}>
            Muat Ulang
          </Button>
        </div>

        {loadingExams ? (
          <LoadingState rows={3} />
        ) : exams.length === 0 ? (
          <Panel className="p-8 text-center">
            <ShieldCheck className="mx-auto h-8 w-8 text-slate-400" />
            <h3 className="mt-3 text-sm font-semibold text-slate-900">Belum ada ujian aktif untuk akun Anda</h3>
            <p className="mt-1 text-xs text-slate-600">
              Hanya siswa dengan email Google <strong className="font-mono">{user.email}</strong> yang telah dipilih oleh admin/guru soal yang akan melihat ujian di sini.
            </p>
          </Panel>
        ) : (
          <div className="grid gap-4 sm:grid-cols-2">
            {exams.map((ex) => {
              const submitted = attemptByExam.get(ex.id);
              return (
                <Panel key={ex.id} className="p-5">
                  <div className="flex items-center justify-between text-xs text-slate-500">
                    <span className="font-mono font-semibold text-blue-700">{ex.examCode}</span>
                    <span>{ex.durationMinutes} menit · {ex.questionCount} soal</span>
                  </div>
                  <h3 className="mt-1 text-base font-semibold text-slate-900">{ex.title}</h3>
                  {ex.instructions && (
                    <p className="mt-1.5 line-clamp-2 text-xs text-slate-600">{ex.instructions}</p>
                  )}

                  <div className="mt-4 flex items-center justify-between border-t border-slate-200 pt-3">
                    {submitted ? (
                      <div className="flex items-center gap-2 text-xs font-medium text-emerald-700">
                        <CheckCircle2 className="h-4 w-4" />
                        <span>
                          Sudah dikumpulkan
                          {ex.showResultToStudent && submitted.status === 'graded'
                            ? ` · Nilai: ${submitted.score}/100`
                            : ' · Menunggu penilaian guru'}
                        </span>
                      </div>
                    ) : (
                      <Button
                        size="sm"
                        disabled={loadingPaper}
                        onClick={() => void handleStartExam(ex)}
                      >
                        {loadingPaper ? 'Membuka...' : 'Mulai Mengerjakan'}
                      </Button>
                    )}
                  </div>
                </Panel>
              );
            })}
          </div>
        )}
      </main>
    </div>
  );
}
