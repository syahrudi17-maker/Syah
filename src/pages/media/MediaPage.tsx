import { useMemo, useState } from 'react';
import { useQueryClient } from '@tanstack/react-query';
import {
  BookOpen,
  CheckCircle2,
  Download,
  ExternalLink,
  FileText,
  Globe,
  Pencil,
  Plus,
  Search,
  Trash2,
} from 'lucide-react';
import {
  useClasses,
  useCrudMutations,
  useLearningObjectives,
  useLkpdDocuments,
  useMediaFiles,
  useSchools,
  useSubjects,
} from '../../hooks/useSchoolData.ts';
import { useAuth } from '../../contexts/AuthContext.tsx';
import { useToast } from '../../contexts/ToastContext.tsx';
import { batchImportMediaFiles } from '../../services/firestoreService.ts';
import { LkpdBuilderModal, type LkpdDraft } from '../../components/LkpdBuilderModal.tsx';
import { downloadLkpdAsPdf, generateLkpdFromMedia } from '../../utils/lkpdGenerator.ts';
import {
  SMARIMATIKA_BASE_URL,
  SMARIMATIKA_FLAT_LESSONS,
  SMARIMATIKA_LOCAL_PREVIEW_URL,
  SMARIMATIKA_STATS,
  SMARIMATIKA_TOPICS,
  type SmarimatikaFlatLesson,
  type SmarimatikaGrade,
} from '../../data/smarimatikaCatalog.ts';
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
import { safeUrl } from '../../utils/format.ts';
import type { LkpdDocument, MediaFile, MediaFileType, Subject } from '../../types/index.ts';

const FILE_TYPES: MediaFileType[] = ['PDF', 'DOCX', 'XLSX', 'PPTX', 'JPG', 'PNG', 'MP4', 'LINK'];
const GRADES: Array<'Semua' | SmarimatikaGrade> = ['Semua', 'Grade XII', 'Grade X', 'OSN'];

function hashPath(input: string): string {
  let h1 = 0x811c9dc5;
  let h2 = 0x01000193;
  for (let i = 0; i < input.length; i += 1) {
    const ch = input.charCodeAt(i);
    h1 ^= ch;
    h1 = Math.imul(h1, 0x01000193);
    h2 ^= ch + i;
    h2 = Math.imul(h2, 0x85ebca6b);
  }
  return `${(h1 >>> 0).toString(16).padStart(8, '0')}${(h2 >>> 0).toString(16).padStart(8, '0')}`;
}

function smarimatikaDocId(uid: string, path: string): string {
  const uidPart = uid.slice(0, 8).replace(/[^a-zA-Z0-9_-]/g, '') || 'user';
  return `smari_${uidPart}_${hashPath(path)}`;
}

function slugTag(input: string): string {
  return input
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, '-')
    .replace(/^-+|-+$/g, '')
    .slice(0, 40);
}

function resolveSubjectIdForGrade(grade: SmarimatikaGrade, subjects: Subject[]): string {
  if (grade === 'Grade X') {
    const exact = subjects.find((s) => s.code.toUpperCase() === 'MAT-E');
    if (exact) return exact.id;
    const byName = subjects.find((s) => s.name.toLowerCase().includes('matematika') && s.phase === 'E');
    return byName?.id ?? '';
  }
  if (grade === 'Grade XII') {
    const tl = subjects.find((s) => s.code.toUpperCase() === 'MAT-TL-F');
    if (tl) return tl.id;
    const matF = subjects.find((s) => s.code.toUpperCase() === 'MAT-F');
    if (matF) return matF.id;
    const byName = subjects.find((s) => s.name.toLowerCase().includes('matematika') && s.phase === 'F');
    return byName?.id ?? '';
  }
  return '';
}

function buildSmarimatikaRecord(
  lesson: SmarimatikaFlatLesson,
  uid: string,
  subjects: Subject[]
) {
  const gradeLabel =
    lesson.grade === 'Grade X'
      ? 'Kelas X'
      : lesson.grade === 'Grade XII'
        ? 'Kelas XII'
        : 'OSN';
  return {
    id: smarimatikaDocId(uid, lesson.path || lesson.key),
    title: lesson.title,
    category: 'Smarimatika',
    fileType: 'LINK' as const,
    url: lesson.url,
    fileName: lesson.path,
    tags: ['smarimatika', slugTag(lesson.grade), slugTag(lesson.topic)].filter(Boolean),
    subjectId: resolveSubjectIdForGrade(lesson.grade, subjects),
    description: `Materi interaktif ${gradeLabel} · Topik ${lesson.topic} (${lesson.sequenceLabel}) dari smarimatika.my.id.`,
  };
}

export function MediaPage() {
  const { user, profile } = useAuth();
  const { notify } = useToast();
  const qc = useQueryClient();
  const subjectsQ = useSubjects();
  const classesQ = useClasses();
  const schoolsQ = useSchools();
  const objectivesQ = useLearningObjectives();
  const mediaQ = useMediaFiles();
  const lkpdQ = useLkpdDocuments();
  const mut = useCrudMutations('media_files', 'Media Pembelajaran');
  const lkpdMut = useCrudMutations('lkpd_documents', 'LKPD');

  const [tab, setTab] = useState<'bank' | 'smarimatika' | 'lkpd'>('bank');

  // LKPD builder modal state
  const [lkpdOpen, setLkpdOpen] = useState(false);
  const [lkpdDraft, setLkpdDraft] = useState<LkpdDraft | null>(null);
  const [lkpdEditId, setLkpdEditId] = useState<string | null>(null);
  const [savingLkpd, setSavingLkpd] = useState(false);
  const [confirmDelLkpd, setConfirmDelLkpd] = useState<LkpdDocument | null>(null);

  // Bank media states
  const [search, setSearch] = useState('');
  const [filterType, setFilterType] = useState('');
  const [filterCategory, setFilterCategory] = useState('');
  const [modalOpen, setModalOpen] = useState(false);
  const [editId, setEditId] = useState<string | null>(null);
  const [form, setForm] = useState<Record<string, unknown>>({});
  const [tagsText, setTagsText] = useState('');
  const [confirmDel, setConfirmDel] = useState<MediaFile | null>(null);

  // Smarimatika catalog states
  const [smariGrade, setSmariGrade] = useState<'Semua' | SmarimatikaGrade>('Semua');
  const [smariTopic, setSmariTopic] = useState('');
  const [smariSearch, setSmariSearch] = useState('');
  const [onlyPublished, setOnlyPublished] = useState(true);
  const [importingKey, setImportingKey] = useState<string | null>(null);

  const subjects = subjectsQ.data ?? [];
  const classes = classesQ.data ?? [];
  const lkpdList = lkpdQ.data ?? [];
  const mediaList = mediaQ.data ?? [];
  const subjectMap = useMemo(() => new Map(subjects.map((s) => [s.id, s.name])), [subjects]);
  const classMap = useMemo(() => new Map(classes.map((c) => [c.id, c.name])), [classes]);

  const openLkpdForMedia = (mediaItem: Pick<MediaFile, 'id' | 'title' | 'category' | 'fileType' | 'url' | 'description' | 'tags' | 'subjectId'>) => {
    const matchedSubject = subjects.find((s) => s.id === mediaItem.subjectId);
    const matchedClass = classes.find((c) => matchedSubject && c.phase === matchedSubject.phase) ?? classes[0];
    const matchedObjectives = (objectivesQ.data ?? []).filter(
      (tp) => !matchedSubject || tp.subjectId === matchedSubject.id
    );
    const generated = generateLkpdFromMedia({
      media: mediaItem,
      subject: matchedSubject,
      schoolClass: matchedClass,
      school: schoolsQ.data?.[0],
      teacherName: profile?.displayName || user?.displayName || '',
      objectives: matchedObjectives,
    });
    setLkpdEditId(null);
    setLkpdDraft(generated);
    setLkpdOpen(true);
  };

  const handleSaveLkpd = async (draft: LkpdDraft, id: string | null) => {
    setSavingLkpd(true);
    try {
      const payload: Record<string, unknown> = { ...draft };
      if (id) {
        await lkpdMut.update.mutateAsync({ id, data: payload, detail: `Memperbarui LKPD ${draft.title}` });
        notify('LKPD berhasil diperbarui.');
      } else {
        await lkpdMut.create.mutateAsync({ data: payload, detail: `Membuat LKPD otomatis ${draft.title}` });
        notify('LKPD berhasil disimpan ke Arsip LKPD.');
      }
      setLkpdOpen(false);
    } catch (err) {
      notify(err instanceof Error ? err.message : 'Gagal menyimpan LKPD.', 'error');
    } finally {
      setSavingLkpd(false);
    }
  };

  const categories = useMemo(() => {
    const set = new Set<string>();
    for (const m of mediaList) {
      if (m.category) set.add(m.category);
    }
    return Array.from(set).sort((a, b) => a.localeCompare(b, 'id'));
  }, [mediaList]);

  const importedUrlSet = useMemo(() => {
    return new Set(mediaList.map((m) => m.url.trim()));
  }, [mediaList]);

  const importedIdSet = useMemo(() => {
    return new Set(mediaList.map((m) => m.id));
  }, [mediaList]);

  const isLessonImported = (lesson: SmarimatikaFlatLesson): boolean => {
    if (!lesson.url) return false;
    if (importedUrlSet.has(lesson.url.trim())) return true;
    if (user?.uid) {
      return importedIdSet.has(smarimatikaDocId(user.uid, lesson.path || lesson.key));
    }
    return false;
  };

  const filtered = useMemo(() => {
    const q = search.trim().toLowerCase();
    return mediaList.filter((m) => {
      if (filterType && m.fileType !== filterType) return false;
      if (filterCategory && m.category !== filterCategory) return false;
      if (!q) return true;
      return (
        m.title.toLowerCase().includes(q) ||
        m.category.toLowerCase().includes(q) ||
        (m.tags ?? []).some((t) => t.toLowerCase().includes(q))
      );
    });
  }, [mediaList, filterType, filterCategory, search]);

  const smariTopicOptions = useMemo(() => {
    return SMARIMATIKA_TOPICS.filter((t) => smariGrade === 'Semua' || t.grade === smariGrade);
  }, [smariGrade]);

  const filteredLessons = useMemo(() => {
    const q = smariSearch.trim().toLowerCase();
    return SMARIMATIKA_FLAT_LESSONS.filter((lesson) => {
      if (smariGrade !== 'Semua' && lesson.grade !== smariGrade) return false;
      if (smariTopic && `${lesson.grade}::${lesson.topic}` !== smariTopic) return false;
      if (onlyPublished && !lesson.url) return false;
      if (!q) return true;
      return (
        lesson.title.toLowerCase().includes(q) ||
        lesson.topic.toLowerCase().includes(q) ||
        lesson.grade.toLowerCase().includes(q) ||
        lesson.sequenceLabel.toLowerCase().includes(q)
      );
    });
  }, [smariGrade, smariTopic, smariSearch, onlyPublished]);

  const groupedLessons = useMemo(() => {
    const map = new Map<string, { key: string; grade: SmarimatikaGrade; topic: string; lessons: SmarimatikaFlatLesson[] }>();
    for (const lesson of filteredLessons) {
      const k = `${lesson.grade}::${lesson.topic}`;
      const existing = map.get(k);
      if (existing) {
        existing.lessons.push(lesson);
      } else {
        map.set(k, { key: k, grade: lesson.grade, topic: lesson.topic, lessons: [lesson] });
      }
    }
    return Array.from(map.values());
  }, [filteredLessons]);

  const unimportedDisplayed = useMemo(() => {
    return filteredLessons.filter((l) => l.url && !isLessonImported(l));
  }, [filteredLessons, importedUrlSet, importedIdSet, user?.uid]);

  const importedSmarimatikaCount = useMemo(() => {
    return SMARIMATIKA_FLAT_LESSONS.filter((l) => isLessonImported(l)).length;
  }, [importedUrlSet, importedIdSet, user?.uid]);

  const handleImportLessons = async (lessons: SmarimatikaFlatLesson[], lockKey: string, label: string) => {
    if (!user?.uid) {
      notify('Silakan masuk terlebih dahulu untuk mengimpor materi.', 'error');
      return;
    }
    const candidates = lessons.filter((l) => l.url && !isLessonImported(l));
    if (candidates.length === 0) {
      notify('Semua materi yang dipilih sudah tersimpan di Bank Media.');
      return;
    }
    setImportingKey(lockKey);
    try {
      const records = candidates.map((l) => buildSmarimatikaRecord(l, user.uid, subjects));
      const count = await batchImportMediaFiles(records);
      await Promise.all([
        qc.invalidateQueries({ queryKey: ['media_files'] }),
        qc.invalidateQueries({ queryKey: ['activity_logs'] }),
      ]);
      notify(`Berhasil menyimpan ${count} materi ${label} ke Bank Media.`);
    } catch (err) {
      notify(err instanceof Error ? err.message : 'Gagal mengimpor materi Smarimatika.', 'error');
    } finally {
      setImportingKey(null);
    }
  };

  const openCreate = () => {
    setEditId(null);
    setTagsText('');
    setForm({
      title: '',
      category: 'Bahan Ajar',
      fileType: 'PDF',
      url: '',
      fileName: '',
      fileSizeKb: 0,
      subjectId: subjects[0]?.id || '',
      description: '',
      status: 'aktif',
    });
    setModalOpen(true);
  };

  const handleSave = async (e: React.FormEvent) => {
    e.preventDefault();
    const rawUrl = String(form.url ?? '').trim();
    if (safeUrl(rawUrl) === '#') {
      notify('URL sumber belajar harus diawali https:// atau http://', 'error');
      return;
    }
    const tags = tagsText
      .split(',')
      .map((s) => s.trim())
      .filter(Boolean)
      .slice(0, 15);
    const payload: Record<string, unknown> = { ...form, url: rawUrl, tags, fileSizeKb: Number(form.fileSizeKb || 0) };
    try {
      if (editId) {
        await mut.update.mutateAsync({ id: editId, data: payload, detail: `Memperbarui media ${String(payload.title ?? '')}` });
        notify('Media berhasil diperbarui.');
      } else {
        await mut.create.mutateAsync({ data: payload, detail: `Menambah media ${String(payload.title ?? '')}` });
        notify('Media berhasil ditambahkan ke bank media.');
      }
      setModalOpen(false);
    } catch (err) {
      notify(err instanceof Error ? err.message : 'Gagal menyimpan media.', 'error');
    }
  };

  return (
    <div className="space-y-5">
      <PageHeader
        title="Media Pembelajaran"
        subtitle="Kelola bank dokumen, presentasi, video, tautan sumber belajar, serta integrasi katalog materi smarimatika.my.id."
        actions={
          <div className="flex flex-wrap items-center gap-2">
            {tab === 'bank' && (
              <Button variant="secondary" size="sm" onClick={() => setTab('smarimatika')}>
                <BookOpen className="h-4 w-4" /> Katalog Smarimatika ({SMARIMATIKA_STATS.publishedEntries})
              </Button>
            )}
            <Button size="sm" onClick={openCreate}>
              <Plus className="h-4 w-4" /> Tambah Media
            </Button>
          </div>
        }
      />

      {/* Tabs */}
      <div className="flex flex-wrap gap-1 border-b border-slate-200">
        <button
          type="button"
          onClick={() => setTab('bank')}
          className={`border-b-2 px-4 py-2 text-sm font-medium transition-colors ${
            tab === 'bank'
              ? 'border-blue-700 text-blue-700'
              : 'border-transparent text-slate-600 hover:text-slate-900'
          }`}
        >
          Bank Media Sekolah ({mediaList.length})
        </button>
        <button
          type="button"
          onClick={() => setTab('smarimatika')}
          className={`border-b-2 px-4 py-2 text-sm font-medium transition-colors ${
            tab === 'smarimatika'
              ? 'border-blue-700 text-blue-700'
              : 'border-transparent text-slate-600 hover:text-slate-900'
          }`}
        >
          Katalog Smarimatika ({SMARIMATIKA_STATS.publishedEntries} Materi)
        </button>
        <button
          type="button"
          onClick={() => setTab('lkpd')}
          className={`border-b-2 px-4 py-2 text-sm font-medium transition-colors ${
            tab === 'lkpd'
              ? 'border-blue-700 text-blue-700'
              : 'border-transparent text-slate-600 hover:text-slate-900'
          }`}
        >
          Arsip LKPD ({lkpdList.length})
        </button>
      </div>

      {tab === 'lkpd' ? (
        lkpdQ.isLoading ? (
          <LoadingState />
        ) : lkpdList.length === 0 ? (
          <EmptyState
            title="Belum ada LKPD tersimpan"
            description="Klik tombol 'Buat LKPD' pada kartu media pembelajaran atau katalog Smarimatika untuk menyusun LKPD otomatis dan mengunduhnya sebagai PDF."
            action={
              <Button size="sm" onClick={() => setTab('bank')}>
                Pilih Media Pembelajaran
              </Button>
            }
          />
        ) : (
          <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
            {lkpdList.map((docItem) => (
              <Panel key={docItem.id} className="flex flex-col justify-between p-4">
                <div>
                  <div className="flex items-center justify-between text-xs text-slate-500">
                    <span className="font-mono font-medium text-blue-700">LKPD · {docItem.activities.length} Aktivitas</span>
                    <StatusText status={docItem.status} />
                  </div>
                  <h3 className="mt-2 text-sm font-semibold text-slate-900">{docItem.title}</h3>
                  <p className="mt-0.5 text-xs text-slate-500">
                    {subjectMap.get(docItem.subjectId || '') ?? 'Umum'} · {classMap.get(docItem.classId || '') ?? 'Semua Kelas'}
                  </p>
                  {docItem.mediaTitle && (
                    <p className="mt-1.5 line-clamp-1 text-xs text-slate-500">
                      Media: {docItem.mediaTitle}
                    </p>
                  )}
                </div>
                <div className="mt-4 flex flex-wrap items-center justify-between gap-2 border-t border-slate-200 pt-2.5">
                  <div className="flex items-center gap-2">
                    <button
                      type="button"
                      onClick={() => {
                        const { id, ownerId: _o, createdAt: _c, updatedAt: _u, ...rest } = docItem;
                        setLkpdEditId(id);
                        setLkpdDraft(rest);
                        setLkpdOpen(true);
                      }}
                      className="inline-flex items-center gap-1 text-xs font-medium text-blue-700 hover:underline"
                    >
                      <FileText className="h-3.5 w-3.5" /> Buka / PDF
                    </button>
                    <button
                      type="button"
                      onClick={() =>
                        downloadLkpdAsPdf(docItem, {
                          subjectName: subjectMap.get(docItem.subjectId || ''),
                          className: classMap.get(docItem.classId || ''),
                        })
                      }
                      className="inline-flex items-center gap-1 text-xs font-medium text-slate-600 hover:text-slate-900"
                    >
                      <Download className="h-3.5 w-3.5" /> PDF
                    </button>
                  </div>
                  <button
                    type="button"
                    onClick={() => setConfirmDelLkpd(docItem)}
                    className="p-1 text-slate-500 hover:text-rose-700"
                    aria-label="Hapus LKPD"
                  >
                    <Trash2 className="h-4 w-4" />
                  </button>
                </div>
              </Panel>
            ))}
          </div>
        )
      ) : tab === 'bank' ? (
        <>
          <div className="flex flex-wrap items-center gap-2">
            <div className="relative flex-1 min-w-[220px] max-w-md">
              <Search className="pointer-events-none absolute top-2.5 left-2.5 h-4 w-4 text-slate-400" />
              <input
                type="search"
                placeholder="Cari judul, kategori, atau tag..."
                value={search}
                onChange={(e) => setSearch(e.target.value)}
                className="w-full rounded-md border border-slate-300 bg-white py-1.5 pr-3 pl-8 text-sm focus:border-blue-600 focus:outline-none"
              />
            </div>
            <select
              value={filterCategory}
              onChange={(e) => setFilterCategory(e.target.value)}
              className="rounded-md border border-slate-300 bg-white px-3 py-1.5 text-sm focus:border-blue-600 focus:outline-none"
            >
              <option value="">Semua Kategori</option>
              {categories.map((c) => (
                <option key={c} value={c}>{c}</option>
              ))}
            </select>
            <select
              value={filterType}
              onChange={(e) => setFilterType(e.target.value)}
              className="rounded-md border border-slate-300 bg-white px-3 py-1.5 text-sm focus:border-blue-600 focus:outline-none"
            >
              <option value="">Semua Format</option>
              {FILE_TYPES.map((t) => <option key={t} value={t}>{t}</option>)}
            </select>
            <span className="ml-auto text-xs text-slate-500">
              Menampilkan {filtered.length} dari {mediaList.length} media
            </span>
          </div>

          {mediaQ.isLoading ? (
            <LoadingState />
          ) : filtered.length === 0 ? (
            <EmptyState
              title="Bank media masih kosong"
              description="Tambahkan tautan dokumen PDF, PPTX, DOCX, XLSX, video, atau impor materi siap pakai dari Katalog Smarimatika."
              action={
                <div className="flex flex-wrap justify-center gap-2">
                  <Button variant="secondary" size="sm" onClick={() => setTab('smarimatika')}>
                    <BookOpen className="h-4 w-4" /> Buka Katalog Smarimatika
                  </Button>
                  <Button size="sm" onClick={openCreate}>
                    <Plus className="h-4 w-4" /> Tambah Media
                  </Button>
                </div>
              }
            />
          ) : (
            <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
              {filtered.map((m) => (
                <Panel key={m.id} className="flex flex-col justify-between p-4">
                  <div>
                    <div className="flex items-center justify-between text-xs text-slate-500">
                      <span className="font-mono font-medium text-blue-700">{m.fileType}</span>
                      <StatusText status={m.status} />
                    </div>
                    <h3 className="mt-2 text-sm font-semibold text-slate-900">{m.title}</h3>
                    <p className="mt-0.5 text-xs text-slate-500">
                      {m.category} · {subjectMap.get(m.subjectId || '') ?? 'Umum'}
                    </p>
                    {m.description && <p className="mt-2 line-clamp-2 text-xs text-slate-600">{m.description}</p>}
                    {(m.tags?.length ?? 0) > 0 && (
                      <p className="mt-2 text-xs text-slate-500">{m.tags?.join(' · ')}</p>
                    )}
                  </div>
                  <div className="mt-4 flex flex-wrap items-center justify-between gap-2 border-t border-slate-200 pt-2.5">
                    <div className="flex items-center gap-3">
                      <a
                        href={safeUrl(m.url)}
                        target="_blank"
                        rel="noopener noreferrer"
                        className="inline-flex items-center gap-1 text-xs font-medium text-blue-700 hover:underline"
                      >
                        Buka <ExternalLink className="h-3.5 w-3.5" />
                      </a>
                      <button
                        type="button"
                        onClick={() => openLkpdForMedia(m)}
                        className="inline-flex items-center gap-1 text-xs font-medium text-emerald-700 hover:underline"
                      >
                        <FileText className="h-3.5 w-3.5" /> Buat LKPD
                      </button>
                    </div>
                    <div className="flex items-center gap-1">
                      <button
                        type="button"
                        onClick={() => {
                          setEditId(m.id);
                          setForm({ ...m });
                          setTagsText((m.tags ?? []).join(', '));
                          setModalOpen(true);
                        }}
                        className="p-1 text-slate-500 hover:text-blue-700"
                        aria-label="Edit"
                      >
                        <Pencil className="h-4 w-4" />
                      </button>
                      <button
                        type="button"
                        onClick={() => setConfirmDel(m)}
                        className="p-1 text-slate-500 hover:text-rose-700"
                        aria-label="Hapus"
                      >
                        <Trash2 className="h-4 w-4" />
                      </button>
                    </div>
                  </div>
                </Panel>
              ))}
            </div>
          )}
        </>
      ) : (
        <div className="space-y-4">
          {/* Summary Bar */}
          <Panel className="p-4">
            <div className="flex flex-wrap items-start justify-between gap-4">
              <div>
                <h2 className="text-sm font-semibold text-slate-900">
                  Integrasi Katalog smarimatika.my.id
                </h2>
                <p className="mt-1 text-xs text-slate-600">
                  {SMARIMATIKA_STATS.totalTopics} topik · {SMARIMATIKA_STATS.publishedEntries} tautan aktif ·{' '}
                  {SMARIMATIKA_STATS.upcomingEntries} segera hadir ·{' '}
                  <span className="font-medium text-emerald-700">
                    {importedSmarimatikaCount} sudah tersimpan di Bank Media
                  </span>
                </p>
                <p className="mt-1 text-xs text-slate-500">
                  Materi yang diimpor otomatis ditautkan ke mata pelajaran Matematika Kelas X / Kelas XII / Umum dan siap dipilih di Rencana Pembelajaran Mendalam.
                </p>
              </div>
              <div className="flex flex-wrap items-center gap-2">
                <a
                  href={safeUrl(SMARIMATIKA_BASE_URL)}
                  target="_blank"
                  rel="noopener noreferrer"
                  className="inline-flex items-center gap-1.5 rounded-md border border-slate-300 bg-white px-3 py-1.5 text-xs font-medium text-slate-700 hover:bg-slate-50"
                >
                  <Globe className="h-3.5 w-3.5" /> Buka smarimatika.my.id
                </a>
                <a
                  href={SMARIMATIKA_LOCAL_PREVIEW_URL}
                  target="_blank"
                  rel="noopener noreferrer"
                  className="inline-flex items-center gap-1.5 rounded-md border border-slate-300 bg-white px-3 py-1.5 text-xs font-medium text-slate-700 hover:bg-slate-50"
                >
                  <ExternalLink className="h-3.5 w-3.5" /> Pratinjau Katalog Lokal
                </a>
                <Button
                  size="sm"
                  disabled={unimportedDisplayed.length === 0 || importingKey !== null}
                  onClick={() =>
                    void handleImportLessons(
                      unimportedDisplayed,
                      'all_filtered',
                      smariGrade === 'Semua' ? 'Smarimatika' : smariGrade
                    )
                  }
                >
                  <Download className="h-4 w-4" />
                  {importingKey === 'all_filtered'
                    ? 'Mengimpor...'
                    : `Impor Semua yang Ditampilkan (${unimportedDisplayed.length})`}
                </Button>
              </div>
            </div>
          </Panel>

          {/* Filters */}
          <div className="flex flex-wrap items-center gap-2">
            <div className="flex flex-wrap rounded-md border border-slate-300 bg-white p-0.5">
              {GRADES.map((g) => (
                <button
                  key={g}
                  type="button"
                  onClick={() => {
                    setSmariGrade(g);
                    setSmariTopic('');
                  }}
                  className={`rounded px-2.5 py-1 text-xs font-medium transition-colors ${
                    smariGrade === g
                      ? 'bg-blue-700 text-white'
                      : 'text-slate-600 hover:bg-slate-100 hover:text-slate-900'
                  }`}
                >
                  {g}
                </button>
              ))}
            </div>

            <div className="relative flex-1 min-w-[200px] max-w-sm">
              <Search className="pointer-events-none absolute top-2.5 left-2.5 h-4 w-4 text-slate-400" />
              <input
                type="search"
                placeholder="Cari judul materi atau topik..."
                value={smariSearch}
                onChange={(e) => setSmariSearch(e.target.value)}
                className="w-full rounded-md border border-slate-300 bg-white py-1.5 pr-3 pl-8 text-sm focus:border-blue-600 focus:outline-none"
              />
            </div>

            <select
              value={smariTopic}
              onChange={(e) => setSmariTopic(e.target.value)}
              className="rounded-md border border-slate-300 bg-white px-3 py-1.5 text-sm focus:border-blue-600 focus:outline-none"
            >
              <option value="">Semua Topik ({smariTopicOptions.length})</option>
              {smariTopicOptions.map((t) => {
                const val = `${t.grade}::${t.title}`;
                return (
                  <option key={val} value={val}>
                    {t.grade} — {t.title} ({t.items.length})
                  </option>
                );
              })}
            </select>

            <label className="inline-flex cursor-pointer items-center gap-1.5 text-xs text-slate-700">
              <input
                type="checkbox"
                checked={onlyPublished}
                onChange={(e) => setOnlyPublished(e.target.checked)}
                className="h-3.5 w-3.5 rounded border-slate-300 text-blue-700 focus:ring-blue-600"
              />
              Hanya materi tersedia
            </label>
          </div>

          {groupedLessons.length === 0 ? (
            <EmptyState
              title="Materi tidak ditemukan"
              description="Coba ubah filter jenjang, topik, atau kata kunci pencarian."
            />
          ) : (
            <div className="space-y-4">
              {groupedLessons.map((group) => {
                const unimportedInTopic = group.lessons.filter(
                  (l) => l.url && !isLessonImported(l)
                );
                const isImportingTopic = importingKey === group.key;
                const mappedSubjectName =
                  subjectMap.get(resolveSubjectIdForGrade(group.grade, subjects)) ?? 'Umum';

                return (
                  <Panel key={group.key} className="overflow-hidden">
                    <div className="flex flex-wrap items-center justify-between gap-2 border-b border-slate-200 bg-slate-50 px-4 py-3">
                      <div>
                        <div className="flex flex-wrap items-center gap-2 text-xs text-slate-500">
                          <span className="font-mono font-medium text-blue-700">{group.grade}</span>
                          <span>·</span>
                          <span>{mappedSubjectName}</span>
                          <span>·</span>
                          <span>{group.lessons.length} materi</span>
                        </div>
                        <h3 className="text-sm font-semibold text-slate-900">{group.topic}</h3>
                      </div>
                      <Button
                        variant="secondary"
                        size="sm"
                        disabled={unimportedInTopic.length === 0 || importingKey !== null}
                        onClick={() =>
                          void handleImportLessons(unimportedInTopic, group.key, `topik ${group.topic}`)
                        }
                      >
                        <Download className="h-3.5 w-3.5" />
                        {isImportingTopic
                          ? 'Mengimpor...'
                          : unimportedInTopic.length === 0
                            ? 'Semua Tersimpan'
                            : `Impor Topik (${unimportedInTopic.length})`}
                      </Button>
                    </div>

                    <div className="divide-y divide-slate-100">
                      {group.lessons.map((lesson) => {
                        const isPublished = Boolean(lesson.url);
                        const isSaved = isLessonImported(lesson);
                        const isImportingOne = importingKey === lesson.key;

                        return (
                          <div
                            key={lesson.key}
                            className="flex flex-wrap items-center justify-between gap-3 px-4 py-2.5 text-sm hover:bg-slate-50/70"
                          >
                            <div className="flex min-w-0 flex-1 items-center gap-3">
                              <span className="w-8 shrink-0 font-mono text-xs text-slate-400">
                                {lesson.sequenceLabel}
                              </span>
                              <div className="min-w-0 flex-1">
                                <p className="truncate font-medium text-slate-900">{lesson.title}</p>
                                <p className="truncate font-mono text-xs text-slate-400">
                                  {isPublished ? lesson.path : 'Segera hadir'}
                                </p>
                              </div>
                            </div>

                            <div className="flex shrink-0 items-center gap-2">
                              {!isPublished ? (
                                <span className="text-xs text-slate-400">Segera hadir</span>
                              ) : (
                                <>
                                  <a
                                    href={safeUrl(lesson.url)}
                                    target="_blank"
                                    rel="noopener noreferrer"
                                    className="inline-flex items-center gap-1 rounded-md px-2 py-1 text-xs font-medium text-blue-700 hover:bg-blue-50"
                                  >
                                    Buka <ExternalLink className="h-3.5 w-3.5" />
                                  </a>
                                  <button
                                    type="button"
                                    onClick={() => {
                                      const rec = buildSmarimatikaRecord(lesson, user?.uid || 'user', subjects);
                                      openLkpdForMedia({
                                        id: rec.id,
                                        title: rec.title,
                                        category: rec.category,
                                        fileType: 'LINK',
                                        url: rec.url,
                                        description: rec.description,
                                        tags: rec.tags,
                                        subjectId: rec.subjectId,
                                      });
                                    }}
                                    className="inline-flex items-center gap-1 rounded-md px-2 py-1 text-xs font-medium text-emerald-700 hover:bg-emerald-50"
                                  >
                                    <FileText className="h-3.5 w-3.5" /> LKPD
                                  </button>
                                  {isSaved ? (
                                    <span className="inline-flex items-center gap-1 px-2 py-1 text-xs font-medium text-emerald-700">
                                      <CheckCircle2 className="h-3.5 w-3.5" /> Tersimpan
                                    </span>
                                  ) : (
                                    <Button
                                      variant="secondary"
                                      size="sm"
                                      disabled={importingKey !== null}
                                      onClick={() =>
                                        void handleImportLessons([lesson], lesson.key, lesson.title)
                                      }
                                    >
                                      {isImportingOne ? 'Menyimpan...' : 'Simpan ke Bank Media'}
                                    </Button>
                                  )}
                                </>
                              )}
                            </div>
                          </div>
                        );
                      })}
                    </div>
                  </Panel>
                );
              })}
            </div>
          )}
        </div>
      )}

      <Modal
        open={modalOpen}
        title={editId ? 'Ubah Media Pembelajaran' : 'Tambah Media Pembelajaran'}
        onClose={() => setModalOpen(false)}
      >
        <form onSubmit={(e) => void handleSave(e)} className="space-y-4">
          <Field label="Judul Media" required>
            <input
              className={inputCls}
              required
              value={String(form.title ?? '')}
              onChange={(e) => setForm({ ...form, title: e.target.value })}
            />
          </Field>
          <div className="grid gap-3 sm:grid-cols-2">
            <Field label="Kategori" required>
              <select
                className={selectCls}
                value={String(form.category ?? 'Bahan Ajar')}
                onChange={(e) => setForm({ ...form, category: e.target.value })}
              >
                <option value="Bahan Ajar">Bahan Ajar</option>
                <option value="Smarimatika">Smarimatika</option>
                <option value="LKPD">LKPD</option>
                <option value="Presentasi">Presentasi</option>
                <option value="Video Pembelajaran">Video Pembelajaran</option>
                <option value="Referensi Digital">Referensi Digital</option>
              </select>
            </Field>
            <Field label="Format Berkas" required>
              <select
                className={selectCls}
                value={String(form.fileType ?? 'PDF')}
                onChange={(e) => setForm({ ...form, fileType: e.target.value })}
              >
                {FILE_TYPES.map((t) => <option key={t} value={t}>{t}</option>)}
              </select>
            </Field>
            <Field label="Mata Pelajaran">
              <select
                className={selectCls}
                value={String(form.subjectId ?? '')}
                onChange={(e) => setForm({ ...form, subjectId: e.target.value })}
              >
                <option value="">Umum</option>
                {subjects.map((s) => <option key={s.id} value={s.id}>{s.name}</option>)}
              </select>
            </Field>
            <Field label="Status">
              <select
                className={selectCls}
                value={String(form.status ?? 'aktif')}
                onChange={(e) => setForm({ ...form, status: e.target.value })}
              >
                <option value="aktif">Aktif</option>
                <option value="arsip">Arsip</option>
              </select>
            </Field>
          </div>
          <Field
            label="Tautan / URL Berkas (https://)"
            required
            hint="Gunakan tautan Google Drive, smarimatika.my.id, atau sumber belajar resmi."
          >
            <input
              type="url"
              className={inputCls}
              required
              placeholder="https://..."
              value={String(form.url ?? '')}
              onChange={(e) => setForm({ ...form, url: e.target.value })}
            />
          </Field>
          <Field label="Tag (pisahkan dengan koma)">
            <input
              className={inputCls}
              placeholder="smarimatika, kelas-x, limit"
              value={tagsText}
              onChange={(e) => setTagsText(e.target.value)}
            />
          </Field>
          <Field label="Deskripsi">
            <textarea
              className={textareaCls}
              value={String(form.description ?? '')}
              onChange={(e) => setForm({ ...form, description: e.target.value })}
            />
          </Field>
          <div className="flex justify-end gap-2 border-t border-slate-200 pt-4">
            <Button variant="secondary" onClick={() => setModalOpen(false)}>Batal</Button>
            <Button type="submit">Simpan</Button>
          </div>
        </form>
      </Modal>

      <ConfirmModal
        open={Boolean(confirmDel)}
        title="Hapus Media"
        description={`Yakin ingin menghapus "${confirmDel?.title ?? ''}" dari bank media?`}
        onConfirm={async () => {
          if (!confirmDel) return;
          try {
            await mut.remove.mutateAsync({ id: confirmDel.id, detail: `Menghapus media ${confirmDel.title}` });
            notify('Media dihapus.');
            setConfirmDel(null);
          } catch (err) {
            notify(err instanceof Error ? err.message : 'Gagal menghapus.', 'error');
          }
        }}
        onCancel={() => setConfirmDel(null)}
      />

      <ConfirmModal
        open={Boolean(confirmDelLkpd)}
        title="Hapus LKPD"
        description={`Yakin ingin menghapus "${confirmDelLkpd?.title ?? ''}" dari Arsip LKPD?`}
        onConfirm={async () => {
          if (!confirmDelLkpd) return;
          try {
            await lkpdMut.remove.mutateAsync({ id: confirmDelLkpd.id, detail: `Menghapus LKPD ${confirmDelLkpd.title}` });
            notify('LKPD dihapus.');
            setConfirmDelLkpd(null);
          } catch (err) {
            notify(err instanceof Error ? err.message : 'Gagal menghapus LKPD.', 'error');
          }
        }}
        onCancel={() => setConfirmDelLkpd(null)}
      />

      <LkpdBuilderModal
        open={lkpdOpen}
        initialDraft={lkpdDraft}
        editId={lkpdEditId}
        subjects={subjects}
        classes={classes}
        saving={savingLkpd}
        onSave={handleSaveLkpd}
        onClose={() => setLkpdOpen(false)}
      />
    </div>
  );
}
