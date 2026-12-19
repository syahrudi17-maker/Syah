import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { Link } from 'react-router-dom';
import { useQueryClient } from '@tanstack/react-query';
import {
  AlertTriangle,
  ArrowLeft,
  CalendarRange,
  CheckCircle2,
  ChevronRight,
  Download,
  ExternalLink,
  FileCheck2,
  FileSpreadsheet,
  FileText,
  Folder,
  FolderOpen,
  Link2,
  Loader2,
  Pencil,
  Plus,
  Printer,
  RefreshCw,
  Save,
  Search,
  Sparkles,
  Trash2,
} from 'lucide-react';
import { useAuth } from '../../contexts/AuthContext.tsx';
import { useToast } from '../../contexts/ToastContext.tsx';
import {
  useCalendarEvents,
  useClasses,
  useLearningObjectives,
  useLearningOutcomes,
  useLearningPaths,
  useSchools,
  useSubjects,
} from '../../hooks/useSchoolData.ts';
import { getDriveAccessToken } from '../../lib/firebase.ts';
import { createDocRecord } from '../../services/firestoreService.ts';
import {
  DEFAULT_DRIVE_FOLDERS,
  KALDIK_SMAN10_META,
  extractDriveFolderId,
} from '../../data/kaldikSman10Data.ts';
import {
  DriveAuthError,
  downloadEditedDocumentAsPdf,
  exportDriveFileAsPdfBlob,
  formatDriveSize,
  getDriveFileTypeLabel,
  isDriveFolder,
  isGoogleWorkspaceExportable,
  isRpmTemplateCompatible,
  listDriveFolder,
  loadDriveFileAsTemplate,
  loadDriveFileContent,
  triggerBlobDownload,
  type DriveFileItem,
  type LoadedDriveDocument,
} from '../../services/googleDriveService.ts';
import { saveRpmTemplate } from '../../utils/rpmDriveTemplate.ts';
import {
  buildSyncAppendixText,
  checkDocumentSync,
  type DriveSyncReport,
} from '../../utils/driveSyncChecker.ts';
import { MathText, LatexToolbar } from '../../components/MathText.tsx';
import {
  Button,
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
import { formatDateIndo, safeUrl } from '../../utils/format.ts';

interface SavedFolder {
  id: string;
  label: string;
  url: string;
  isDefault?: boolean;
}

const CUSTOM_FOLDERS_KEY = 'sim_pembelajaran_custom_drive_folders_v1';

function loadCustomFolders(): SavedFolder[] {
  try {
    const raw = localStorage.getItem(CUSTOM_FOLDERS_KEY);
    if (!raw) return [];
    const parsed = JSON.parse(raw);
    if (!Array.isArray(parsed)) return [];
    return parsed.filter(
      (x): x is SavedFolder =>
        Boolean(x) && typeof x.id === 'string' && typeof x.label === 'string' && typeof x.url === 'string'
    );
  } catch {
    return [];
  }
}

type ModalTab = 'edit' | 'sync' | 'preview';

export function DriveWorkspacePage() {
  const { user, profile, driveConnected, connectDrive, resetDriveConnection } = useAuth();
  const { notify } = useToast();
  const qc = useQueryClient();

  const schoolsQ = useSchools();
  const subjectsQ = useSubjects();
  const classesQ = useClasses();
  const outcomesQ = useLearningOutcomes();
  const objectivesQ = useLearningObjectives();
  const pathsQ = useLearningPaths();
  const eventsQ = useCalendarEvents();

  const defaultFolders: SavedFolder[] = useMemo(
    () => DEFAULT_DRIVE_FOLDERS.map((f) => ({ ...f, isDefault: true })),
    []
  );
  const [customFolders, setCustomFolders] = useState<SavedFolder[]>(() => loadCustomFolders());
  const allFolders = useMemo(() => [...defaultFolders, ...customFolders], [defaultFolders, customFolders]);

  const [activeRootFolderId, setActiveRootFolderId] = useState<string>(DEFAULT_DRIVE_FOLDERS[0].id);
  const [breadcrumbs, setBreadcrumbs] = useState<Array<{ id: string; name: string }>>([
    { id: DEFAULT_DRIVE_FOLDERS[0].id, name: DEFAULT_DRIVE_FOLDERS[0].label },
  ]);
  const currentFolderId = breadcrumbs[breadcrumbs.length - 1]?.id ?? activeRootFolderId;

  const [files, setFiles] = useState<DriveFileItem[]>([]);
  const [loadingFolder, setLoadingFolder] = useState(false);
  const [folderError, setFolderError] = useState<string | null>(null);
  const [searchTerm, setSearchTerm] = useState('');
  const [typeFilter, setTypeFilter] = useState('');
  const [isConnecting, setIsConnecting] = useState(false);
  const [driveNotice, setDriveNotice] = useState<string | null>(null);

  // Add folder dialog
  const [addFolderOpen, setAddFolderOpen] = useState(false);
  const [newFolderUrl, setNewFolderUrl] = useState('');
  const [newFolderLabel, setNewFolderLabel] = useState('');

  // Per-file sync report cache
  const [syncReports, setSyncReports] = useState<Record<string, DriveSyncReport>>({});
  const [scanningAll, setScanningAll] = useState(false);
  const [busyFileId, setBusyFileId] = useState<string | null>(null);

  // Document editor modal
  const [activeDoc, setActiveDoc] = useState<LoadedDriveDocument | null>(null);
  const [modalTab, setModalTab] = useState<ModalTab>('edit');
  const [editTitle, setEditTitle] = useState('');
  const [editSchool, setEditSchool] = useState<string>(KALDIK_SMAN10_META.schoolName);
  const [editTeacher, setEditTeacher] = useState('');
  const [editSubjectId, setEditSubjectId] = useState('');
  const [editClassId, setEditClassId] = useState('');
  const [editSemester, setEditSemester] = useState<'Ganjil' | 'Genap'>('Ganjil');
  const [editBody, setEditBody] = useState('');
  const [includeSyncInPdf, setIncludeSyncInPdf] = useState(true);
  const [savingToPlan, setSavingToPlan] = useState(false);
  const [showLatexHint, setShowLatexHint] = useState(false);
  const bodyTextareaRef = useRef<HTMLTextAreaElement | null>(null);

  const objectives = objectivesQ.data ?? [];
  const outcomes = outcomesQ.data ?? [];
  const paths = pathsQ.data ?? [];
  const calendarEvents = eventsQ.data ?? [];
  const subjects = subjectsQ.data ?? [];
  const classes = classesQ.data ?? [];
  const defaultSchoolName = schoolsQ.data?.[0]?.name || KALDIK_SMAN10_META.schoolName;

  // Revoke PDF blob URLs cleanly when switching/closing modal
  const prevBlobUrlRef = useRef<string | null>(null);
  useEffect(() => {
    const nextUrl = activeDoc?.pdfBlobUrl ?? null;
    if (prevBlobUrlRef.current && prevBlobUrlRef.current !== nextUrl) {
      URL.revokeObjectURL(prevBlobUrlRef.current);
    }
    prevBlobUrlRef.current = nextUrl;
  }, [activeDoc]);

  useEffect(() => {
    return () => {
      if (prevBlobUrlRef.current) {
        URL.revokeObjectURL(prevBlobUrlRef.current);
        prevBlobUrlRef.current = null;
      }
    };
  }, []);

  const handleDriveAuthError = useCallback(
    (err: unknown) => {
      if (err instanceof DriveAuthError) {
        resetDriveConnection();
        setDriveNotice(err.message);
        return true;
      }
      return false;
    },
    [resetDriveConnection]
  );

  const fetchFolder = useCallback(
    async (folderId: string, tokenOverride?: string) => {
      const token = tokenOverride ?? getDriveAccessToken();
      if (!token) {
        setFolderError(null);
        return;
      }
      setLoadingFolder(true);
      setFolderError(null);
      try {
        const res = await listDriveFolder(folderId, token);
        setFiles(res.files);
        setBreadcrumbs((prev) =>
          prev.map((b, idx) => (idx === prev.length - 1 ? { ...b, name: res.folderName || b.name } : b))
        );
      } catch (err) {
        if (!handleDriveAuthError(err)) {
          setFolderError(err instanceof Error ? err.message : 'Gagal membaca isi folder Google Drive.');
          setFiles([]);
        }
      } finally {
        setLoadingFolder(false);
      }
    },
    [handleDriveAuthError]
  );

  useEffect(() => {
    if (driveConnected && currentFolderId) {
      void fetchFolder(currentFolderId);
    }
  }, [driveConnected, currentFolderId, fetchFolder]);

  const handleConnectDrive = async () => {
    setIsConnecting(true);
    setDriveNotice(null);
    try {
      const token = await connectDrive();
      notify('Google Drive berhasil terhubung.');
      await fetchFolder(currentFolderId, token);
    } catch (err) {
      const code =
        typeof err === 'object' && err !== null && 'code' in err ? String((err as { code: unknown }).code) : '';
      if (code === 'auth/user-mismatch') {
        setDriveNotice(
          'Akun Google yang dipilih berbeda dengan akun login saat ini. Pilih akun Google yang sama dengan sesi login Anda.'
        );
      } else if (code === 'auth/popup-closed-by-user') {
        setDriveNotice('Jendela izin Google Drive ditutup sebelum selesai.');
      } else {
        setDriveNotice(
          err instanceof Error
            ? err.message
            : 'Gagal menghubungkan Google Drive. Izinkan pop-up browser lalu coba lagi.'
        );
      }
    } finally {
      setIsConnecting(false);
    }
  };

  const handleSwitchRootFolder = (folder: SavedFolder) => {
    setActiveRootFolderId(folder.id);
    setBreadcrumbs([{ id: folder.id, name: folder.label }]);
    setSearchTerm('');
    setTypeFilter('');
  };

  const handleOpenSubfolder = (folder: DriveFileItem) => {
    setBreadcrumbs((prev) => [...prev, { id: folder.id, name: folder.name }]);
  };

  const handleBreadcrumbClick = (index: number) => {
    setBreadcrumbs((prev) => prev.slice(0, index + 1));
  };

  const handleAddFolder = (e: React.FormEvent) => {
    e.preventDefault();
    const id = extractDriveFolderId(newFolderUrl);
    if (!id) {
      notify('Tautan folder Google Drive tidak valid. Tempel tautan folder lengkap.', 'error');
      return;
    }
    if (allFolders.some((f) => f.id === id)) {
      const found = allFolders.find((f) => f.id === id)!;
      handleSwitchRootFolder(found);
      setAddFolderOpen(false);
      return;
    }
    const next: SavedFolder = {
      id,
      label: newFolderLabel.trim() || `Folder Drive (${id.slice(0, 6)})`,
      url: `https://drive.google.com/drive/folders/${id}`,
    };
    const updated = [...customFolders, next];
    setCustomFolders(updated);
    localStorage.setItem(CUSTOM_FOLDERS_KEY, JSON.stringify(updated));
    setNewFolderUrl('');
    setNewFolderLabel('');
    setAddFolderOpen(false);
    handleSwitchRootFolder(next);
    notify('Folder Google Drive ditambahkan.');
  };

  const handleRemoveCustomFolder = (id: string) => {
    const updated = customFolders.filter((f) => f.id !== id);
    setCustomFolders(updated);
    localStorage.setItem(CUSTOM_FOLDERS_KEY, JSON.stringify(updated));
    if (activeRootFolderId === id) {
      handleSwitchRootFolder(defaultFolders[0]);
    }
  };

  const openFile = async (file: DriveFileItem, startTab: ModalTab = 'edit') => {
    setBusyFileId(file.id);
    try {
      const loaded = await loadDriveFileContent(file);
      setActiveDoc(loaded);
      setEditTitle(file.name.replace(/\.(docx|xlsx|xls|pdf|txt|md|csv)$/i, ''));
      setEditSchool(defaultSchoolName);
      setEditTeacher(profile?.displayName || user?.displayName || '');
      setEditSubjectId(subjects[0]?.id || '');
      setEditClassId(classes[0]?.id || '');
      setEditBody(loaded.textContent);

      const report = checkDocumentSync({
        fileName: file.name,
        content: loaded.textContent,
        objectives,
        outcomes,
        paths,
        calendarEvents,
        subjects,
      });
      setSyncReports((prev) => ({ ...prev, [file.id]: report }));
      if (report.detectedSemester === 'Genap') setEditSemester('Genap');
      else if (report.detectedSemester === 'Ganjil') setEditSemester('Ganjil');
      setModalTab(startTab);
    } catch (err) {
      if (!handleDriveAuthError(err)) {
        notify(err instanceof Error ? err.message : 'Gagal membuka berkas Google Drive.', 'error');
      }
    } finally {
      setBusyFileId(null);
    }
  };

  const handleDownloadNativePdf = async (file: DriveFileItem) => {
    setBusyFileId(file.id);
    try {
      const blob = await exportDriveFileAsPdfBlob(file);
      const baseName = file.name.replace(/\.[a-z0-9]+$/i, '') || 'dokumen-drive';
      triggerBlobDownload(blob, `${baseName}.pdf`);
      notify(`PDF "${baseName}.pdf" berhasil diunduh.`);
    } catch (err) {
      if (!handleDriveAuthError(err)) {
        notify(err instanceof Error ? err.message : 'Gagal mengekspor PDF dari Drive.', 'error');
      }
    } finally {
      setBusyFileId(null);
    }
  };

  const handleScanAllFiles = async () => {
    const readable = files.filter((f) => !isDriveFolder(f));
    if (readable.length === 0) {
      notify('Tidak ada berkas yang dapat dipindai di folder ini.', 'error');
      return;
    }
    setScanningAll(true);
    let scanned = 0;
    try {
      for (const file of readable.slice(0, 25)) {
        try {
          const loaded = await loadDriveFileContent(file);
          if (loaded.pdfBlobUrl) URL.revokeObjectURL(loaded.pdfBlobUrl);
          if (loaded.kind === 'editable_text' && loaded.textContent.trim()) {
            const report = checkDocumentSync({
              fileName: file.name,
              content: loaded.textContent,
              objectives,
              outcomes,
              paths,
              calendarEvents,
              subjects,
            });
            setSyncReports((prev) => ({ ...prev, [file.id]: report }));
            scanned += 1;
          }
        } catch (err) {
          if (handleDriveAuthError(err)) return;
        }
      }
      notify(`Pemindaian selesai: ${scanned} berkas teks/dokumen berhasil dicek sinkronisasinya terhadap TP, ATP, dan Kaldik.`);
    } finally {
      setScanningAll(false);
    }
  };

  const currentSyncReport = useMemo(() => {
    if (!activeDoc) return null;
    return checkDocumentSync({
      fileName: editTitle || activeDoc.file.name,
      content: editBody,
      objectives,
      outcomes,
      paths,
      calendarEvents,
      subjects,
    });
  }, [activeDoc, editTitle, editBody, objectives, outcomes, paths, calendarEvents, subjects]);

  const handleInsertLatex = (snippet: string) => {
    const el = bodyTextareaRef.current;
    if (!el) {
      setEditBody((prev) => `${prev}${snippet}`);
      return;
    }
    const start = el.selectionStart ?? editBody.length;
    const end = el.selectionEnd ?? editBody.length;
    const next = editBody.slice(0, start) + snippet + editBody.slice(end);
    setEditBody(next);
    setTimeout(() => {
      el.focus();
      el.setSelectionRange(start + snippet.length, start + snippet.length);
    }, 0);
  };

  const handleAppendSyncNotes = () => {
    if (!currentSyncReport) return;
    const appendix = `\n\n=== CATATAN SINKRONISASI TP / ATP & KALDIK ===\n${buildSyncAppendixText(
      currentSyncReport,
      objectives
    )}`;
    setEditBody((prev) => `${prev.trimEnd()}${appendix}`);
    setModalTab('edit');
    notify('Catatan sinkronisasi TP/ATP & Kaldik ditambahkan ke dokumen.');
  };

  const handleDownloadEditedPdf = () => {
    const subjectName = subjects.find((s) => s.id === editSubjectId)?.name;
    const className = classes.find((c) => c.id === editClassId)?.name;
    downloadEditedDocumentAsPdf({
      title: editTitle || activeDoc?.file.name || 'Dokumen Drive',
      schoolName: editSchool,
      teacherName: editTeacher,
      subjectName,
      className,
      semester: editSemester,
      academicYear: KALDIK_SMAN10_META.academicYearLabel,
      bodyText: editBody,
      syncNote:
        includeSyncInPdf && currentSyncReport
          ? buildSyncAppendixText(currentSyncReport, objectives)
          : undefined,
    });
    notify('PDF hasil edit berhasil diunduh.');
  };

  const handleSaveToLearningPlan = async () => {
    if (!editTitle.trim() || !editSubjectId || !editClassId) {
      notify('Lengkapi Judul, Mata Pelajaran, dan Kelas terlebih dahulu.', 'error');
      return;
    }
    setSavingToPlan(true);
    try {
      const matchedTpIds = (currentSyncReport?.matchedObjectives ?? [])
        .map((m) => m.objective.id)
        .slice(0, 40);
      await createDocRecord(
        'learning_plans',
        {
          title: editTitle.trim().slice(0, 220),
          schoolName: editSchool.slice(0, 200),
          teacherName: editTeacher.slice(0, 150),
          semester: editSemester,
          subjectId: editSubjectId.slice(0, 128),
          classId: editClassId.slice(0, 128),
          phase: (classes.find((c) => c.id === editClassId)?.phase || 'E').slice(0, 20),
          objectiveIds: matchedTpIds,
          materialSummary: editBody.slice(0, 10000),
          activityCore: editBody.slice(0, 20000),
          references: (activeDoc?.file.webViewLink || '').slice(0, 4000),
          status: 'draft',
        },
        {
          module: 'Dokumen Drive',
          action: 'Simpan ke Rencana Pembelajaran',
          detail: `Mengimpor "${editTitle.trim()}" dari Google Drive ke Rencana Pembelajaran.`,
        }
      );
      await qc.invalidateQueries({ queryKey: ['learning_plans'] });
      notify('Berhasil disimpan sebagai draf di Rencana Pembelajaran.');
    } catch (err) {
      notify(err instanceof Error ? err.message : 'Gagal menyimpan ke Rencana Pembelajaran.', 'error');
    } finally {
      setSavingToPlan(false);
    }
  };

  const handleSetAsRpmTemplate = async () => {
    if (!activeDoc || !isRpmTemplateCompatible(activeDoc.file)) {
      notify('Template RPM harus berupa berkas Google Docs atau Word (.docx).', 'error');
      return;
    }
    setBusyFileId(activeDoc.file.id);
    try {
      const tpl = await loadDriveFileAsTemplate(activeDoc.file);
      saveRpmTemplate({
        fileId: activeDoc.file.id,
        fileName: activeDoc.file.name,
        webViewLink: activeDoc.file.webViewLink,
        sanitizedHtml: tpl.sanitizedHtml,
        plainText: tpl.plainText,
        updatedAt: new Date().toISOString(),
      });
      notify(`"${activeDoc.file.name}" ditetapkan sebagai Template RPM aktif di menu Rencana Pembelajaran.`);
    } catch (err) {
      if (!handleDriveAuthError(err)) {
        notify(err instanceof Error ? err.message : 'Gagal menetapkan Template RPM.', 'error');
      }
    } finally {
      setBusyFileId(null);
    }
  };

  const filteredFiles = useMemo(() => {
    const q = searchTerm.trim().toLowerCase();
    return files.filter((f) => {
      if (typeFilter) {
        const label = getDriveFileTypeLabel(f.mimeType, f.name);
        if (label !== typeFilter) return false;
      }
      if (!q) return true;
      return f.name.toLowerCase().includes(q);
    });
  }, [files, searchTerm, typeFilter]);

  const fileTypeOptions = useMemo(() => {
    return Array.from(new Set(files.map((f) => getDriveFileTypeLabel(f.mimeType, f.name)))).sort();
  }, [files]);

  const renderSyncBadge = (report?: DriveSyncReport) => {
    if (!report) return <span className="text-xs text-slate-400">Belum dicek</span>;
    if (report.status === 'sinkron') {
      return (
        <span className="inline-flex items-center gap-1 text-xs font-medium text-emerald-700">
          <CheckCircle2 className="h-3.5 w-3.5" /> Sinkron ({report.score})
        </span>
      );
    }
    if (report.status === 'sebagian') {
      return (
        <span className="inline-flex items-center gap-1 text-xs font-medium text-amber-700">
          <AlertTriangle className="h-3.5 w-3.5" /> Sebagian ({report.score})
        </span>
      );
    }
    return (
      <span className="inline-flex items-center gap-1 text-xs font-medium text-rose-700">
        <AlertTriangle className="h-3.5 w-3.5" /> Perlu Cek ({report.score})
      </span>
    );
  };

  const renderFileIcon = (file: DriveFileItem) => {
    if (isDriveFolder(file)) return <Folder className="h-4 w-4 text-amber-600 shrink-0" />;
    const label = getDriveFileTypeLabel(file.mimeType, file.name);
    if (label === 'Google Sheets' || label === 'Excel') {
      return <FileSpreadsheet className="h-4 w-4 text-emerald-700 shrink-0" />;
    }
    if (label === 'PDF') return <FileText className="h-4 w-4 text-rose-700 shrink-0" />;
    return <FileText className="h-4 w-4 text-blue-700 shrink-0" />;
  };

  const activeFolderObj = allFolders.find((f) => f.id === activeRootFolderId) ?? allFolders[0];
  const tpById = useMemo(() => new Map(objectives.map((t) => [t.id, t])), [objectives]);

  return (
    <div className="space-y-5">
      <PageHeader
        title="Dokumen Google Drive & Sinkronisasi TP/ATP"
        subtitle="Buka kedua folder Google Drive secara langsung, edit dokumen per satuan sebelum dikonversi ke PDF, serta periksa sinkronisasi TP, ATP, dan Kalender Pendidikan 2026–2027."
        actions={
          <div className="flex flex-wrap items-center gap-2">
            <Link
              to="/program"
              className="inline-flex items-center gap-1.5 rounded-md border border-slate-300 bg-white px-3 py-1.5 text-xs font-medium text-slate-700 hover:bg-slate-50"
            >
              <CalendarRange className="h-3.5 w-3.5" /> Kaldik SMAN 10
            </Link>
            <Button variant="secondary" size="sm" onClick={() => setAddFolderOpen(true)}>
              <Plus className="h-3.5 w-3.5" /> Tambah Tautan Folder
            </Button>
          </div>
        }
      />

      {/* Folder Bookmark Tabs */}
      <div className="grid gap-3 md:grid-cols-2">
        {allFolders.map((folder) => {
          const isActive = folder.id === activeRootFolderId;
          return (
            <Panel
              key={folder.id}
              className={`flex items-center justify-between gap-3 p-3.5 transition-colors ${
                isActive ? 'border-blue-600 bg-blue-50/50' : 'hover:bg-slate-50'
              }`}
            >
              <button
                type="button"
                onClick={() => handleSwitchRootFolder(folder)}
                className="flex min-w-0 flex-1 items-center gap-3 text-left"
              >
                <FolderOpen className={`h-5 w-5 shrink-0 ${isActive ? 'text-blue-700' : 'text-slate-500'}`} />
                <div className="min-w-0">
                  <div className={`truncate text-sm font-semibold ${isActive ? 'text-blue-900' : 'text-slate-900'}`}>
                    {folder.label}
                  </div>
                  <div className="truncate font-mono text-[11px] text-slate-500">{folder.id}</div>
                </div>
              </button>
              <div className="flex items-center gap-1 shrink-0">
                <a
                  href={safeUrl(folder.url)}
                  target="_blank"
                  rel="noopener noreferrer"
                  className="rounded border border-slate-200 bg-white p-1.5 text-slate-600 hover:text-blue-700"
                  title="Buka di tab Google Drive"
                >
                  <ExternalLink className="h-3.5 w-3.5" />
                </a>
                {!folder.isDefault && (
                  <button
                    type="button"
                    onClick={() => handleRemoveCustomFolder(folder.id)}
                    className="rounded border border-slate-200 bg-white p-1.5 text-slate-500 hover:text-rose-700"
                    title="Hapus tautan folder"
                  >
                    <Trash2 className="h-3.5 w-3.5" />
                  </button>
                )}
              </div>
            </Panel>
          );
        })}
      </div>

      {/* Signed-out Drive Gate Card */}
      {!driveConnected ? (
        <Panel className="p-8 text-center">
          <div className="mx-auto flex h-12 w-12 items-center justify-center rounded-xl bg-blue-50 text-blue-700">
            <Link2 className="h-6 w-6" />
          </div>
          <h2 className="mt-4 text-lg font-semibold text-slate-900">Hubungkan Google Drive Anda</h2>
          <p className="mx-auto mt-1.5 max-w-xl text-sm text-slate-600">
            Berikan izin baca sementara ke <strong>Google Drive</strong> untuk membuka kedua folder perangkat pembelajaran
            secara langsung, mengedit berkas satu per satu, mengonversinya ke PDF, dan memeriksa sinkronisasinya terhadap
            TP, ATP, serta Kalender Pendidikan SMAN 10 Samarinda 2026–2027.
          </p>
          {driveNotice && (
            <div className="mx-auto mt-4 max-w-lg rounded-md border border-amber-200 bg-amber-50 px-3 py-2 text-xs text-amber-800">
              {driveNotice}
            </div>
          )}
          <div className="mt-6 flex flex-wrap items-center justify-center gap-3">
            <button
              type="button"
              disabled={isConnecting}
              onClick={() => void handleConnectDrive()}
              className="inline-flex items-center gap-3 rounded-md border border-slate-300 bg-white px-5 py-2.5 text-sm font-medium text-slate-800 shadow-sm hover:bg-slate-50 disabled:opacity-60"
            >
              <svg viewBox="0 0 48 48" className="h-5 w-5" aria-hidden="true">
                <path fill="#EA4335" d="M24 9.5c3.54 0 6.71 1.22 9.21 3.6l6.85-6.85C35.9 2.38 30.47 0 24 0 14.62 0 6.51 5.38 2.56 13.22l7.98 6.19C12.43 13.72 17.74 9.5 24 9.5z" />
                <path fill="#4285F4" d="M46.98 24.55c0-1.57-.15-3.09-.38-4.55H24v9.02h12.94c-.58 2.96-2.26 5.48-4.78 7.18l7.73 6c4.51-4.18 7.09-10.36 7.09-17.65z" />
                <path fill="#FBBC05" d="M10.53 28.59c-.48-1.45-.76-2.99-.76-4.59s.27-3.14.76-4.59l-7.98-6.19C.92 16.46 0 20.12 0 24c0 3.88.92 7.54 2.56 10.78l7.97-6.19z" />
                <path fill="#34A853" d="M24 48c6.48 0 11.93-2.13 15.89-5.81l-7.73-6c-2.15 1.45-4.92 2.3-8.16 2.3-6.26 0-11.57-4.22-13.47-9.91l-7.98 6.19C6.51 42.62 14.62 48 24 48z" />
              </svg>
              {isConnecting ? 'Menghubungkan...' : 'Hubungkan dengan Google Drive'}
            </button>
            {activeFolderObj && (
              <a
                href={safeUrl(activeFolderObj.url)}
                target="_blank"
                rel="noopener noreferrer"
                className="inline-flex items-center gap-1.5 rounded-md border border-slate-300 bg-white px-4 py-2.5 text-sm font-medium text-slate-700 hover:bg-slate-50"
              >
                <ExternalLink className="h-4 w-4" /> Buka Langsung di Drive
              </a>
            )}
          </div>
          <p className="mt-4 text-xs text-slate-500">
            Catatan: Akses hanya membaca berkas Google Drive di memori sesi browser ini dan otomatis terhapus saat Anda keluar.
          </p>
        </Panel>
      ) : (
        <div className="space-y-4">
          {/* Breadcrumbs & Actions */}
          <div className="flex flex-wrap items-center justify-between gap-3">
            <nav className="flex min-w-0 flex-wrap items-center gap-1 text-xs text-slate-600" aria-label="Lokasi folder">
              {breadcrumbs.length > 1 && (
                <button
                  type="button"
                  onClick={() => handleBreadcrumbClick(breadcrumbs.length - 2)}
                  className="mr-1 rounded border border-slate-200 bg-white p-1 text-slate-600 hover:bg-slate-50"
                  aria-label="Kembali ke folder induk"
                >
                  <ArrowLeft className="h-3.5 w-3.5" />
                </button>
              )}
              {breadcrumbs.map((b, idx) => (
                <div key={`${b.id}-${idx}`} className="flex items-center gap-1">
                  {idx > 0 && <ChevronRight className="h-3.5 w-3.5 text-slate-400" />}
                  <button
                    type="button"
                    onClick={() => handleBreadcrumbClick(idx)}
                    className={`rounded px-1.5 py-0.5 hover:bg-slate-200/70 ${
                      idx === breadcrumbs.length - 1 ? 'font-semibold text-slate-900' : 'text-slate-600'
                    }`}
                  >
                    {b.name}
                  </button>
                </div>
              ))}
            </nav>

            <div className="flex flex-wrap items-center gap-2">
              <Button
                variant="secondary"
                size="sm"
                disabled={scanningAll || loadingFolder || files.filter((f) => !isDriveFolder(f)).length === 0}
                onClick={() => void handleScanAllFiles()}
              >
                {scanningAll ? <Loader2 className="h-3.5 w-3.5 animate-spin" /> : <FileCheck2 className="h-3.5 w-3.5" />}
                {scanningAll ? 'Memindai...' : 'Pindai TP/ATP Semua'}
              </Button>
              <Button
                variant="secondary"
                size="sm"
                disabled={loadingFolder}
                onClick={() => void fetchFolder(currentFolderId)}
              >
                <RefreshCw className={`h-3.5 w-3.5 ${loadingFolder ? 'animate-spin' : ''}`} /> Muat Ulang
              </Button>
            </div>
          </div>

          {/* Search & Type Filter */}
          <div className="flex flex-wrap items-center gap-2">
            <div className="relative min-w-[220px] flex-1 max-w-md">
              <Search className="pointer-events-none absolute top-2.5 left-2.5 h-4 w-4 text-slate-400" />
              <input
                type="search"
                value={searchTerm}
                onChange={(e) => setSearchTerm(e.target.value)}
                placeholder="Cari nama berkas atau folder..."
                className="w-full rounded-md border border-slate-300 bg-white py-1.5 pr-3 pl-8 text-sm focus:border-blue-600 focus:outline-none"
              />
            </div>
            <select
              value={typeFilter}
              onChange={(e) => setTypeFilter(e.target.value)}
              className="rounded-md border border-slate-300 bg-white px-3 py-1.5 text-sm focus:border-blue-600 focus:outline-none"
            >
              <option value="">Semua Jenis ({files.length})</option>
              {fileTypeOptions.map((opt) => (
                <option key={opt} value={opt}>
                  {opt}
                </option>
              ))}
            </select>
          </div>

          {folderError ? (
            <Panel className="border-rose-200 bg-rose-50/70 p-5 text-sm text-rose-800">
              <p className="font-semibold">Gagal membuka folder Google Drive</p>
              <p className="mt-1 text-xs">{folderError}</p>
              <div className="mt-3 flex flex-wrap gap-2">
                <Button variant="secondary" size="sm" onClick={() => void fetchFolder(currentFolderId)}>
                  <RefreshCw className="h-3.5 w-3.5" /> Coba Lagi
                </Button>
                <Button variant="secondary" size="sm" onClick={() => void handleConnectDrive()}>
                  Ganti Izin / Hubungkan Ulang
                </Button>
              </div>
            </Panel>
          ) : loadingFolder ? (
            <LoadingState />
          ) : filteredFiles.length === 0 ? (
            <EmptyState
              title="Folder ini kosong atau tidak ada berkas yang cocok"
              description="Periksa kata kunci pencarian, pilih folder lain, atau pastikan folder sudah berisi berkas."
            />
          ) : (
            <Panel className="overflow-hidden">
              <div className="overflow-x-auto">
                <table className="w-full text-left text-sm">
                  <thead className="border-b border-slate-200 bg-slate-50 text-xs text-slate-600">
                    <tr>
                      <th className="px-4 py-2.5">Nama Berkas / Folder</th>
                      <th className="px-4 py-2.5">Jenis</th>
                      <th className="px-4 py-2.5">Ukuran</th>
                      <th className="px-4 py-2.5">Diubah</th>
                      <th className="px-4 py-2.5">Sinkronisasi TP/ATP</th>
                      <th className="px-4 py-2.5 text-right">Aksi per Satuan</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-slate-200">
                    {filteredFiles.map((file) => {
                      const folder = isDriveFolder(file);
                      const typeLabel = getDriveFileTypeLabel(file.mimeType, file.name);
                      const busy = busyFileId === file.id;
                      const canNativePdf = isGoogleWorkspaceExportable(file.mimeType) || typeLabel === 'PDF';
                      return (
                        <tr key={file.id} className="hover:bg-slate-50">
                          <td className="px-4 py-2.5">
                            <div className="flex items-center gap-2.5">
                              {renderFileIcon(file)}
                              {folder ? (
                                <button
                                  type="button"
                                  onClick={() => handleOpenSubfolder(file)}
                                  className="font-medium text-blue-800 hover:underline text-left"
                                >
                                  {file.name}
                                </button>
                              ) : (
                                <button
                                  type="button"
                                  onClick={() => void openFile(file, 'edit')}
                                  className="font-medium text-slate-900 hover:text-blue-700 text-left"
                                >
                                  {file.name}
                                </button>
                              )}
                            </div>
                          </td>
                          <td className="px-4 py-2.5 text-xs text-slate-600 whitespace-nowrap">{typeLabel}</td>
                          <td className="px-4 py-2.5 font-mono text-xs text-slate-500 whitespace-nowrap">
                            {folder ? '—' : formatDriveSize(file.size)}
                          </td>
                          <td className="px-4 py-2.5 text-xs text-slate-500 whitespace-nowrap">
                            {file.modifiedTime ? formatDateIndo(file.modifiedTime.slice(0, 10)) : '-'}
                          </td>
                          <td className="px-4 py-2.5 whitespace-nowrap">
                            {folder ? <span className="text-xs text-slate-400">—</span> : renderSyncBadge(syncReports[file.id])}
                          </td>
                          <td className="px-4 py-2.5 text-right whitespace-nowrap">
                            {folder ? (
                              <Button variant="secondary" size="sm" onClick={() => handleOpenSubfolder(file)}>
                                Buka Folder
                              </Button>
                            ) : (
                              <div className="inline-flex items-center gap-1.5">
                                <Button
                                  variant="secondary"
                                  size="sm"
                                  disabled={busy}
                                  onClick={() => void openFile(file, 'edit')}
                                >
                                  {busy ? <Loader2 className="h-3.5 w-3.5 animate-spin" /> : <Pencil className="h-3.5 w-3.5" />}
                                  Edit & PDF
                                </Button>
                                <Button
                                  variant="secondary"
                                  size="sm"
                                  disabled={busy}
                                  onClick={() => void openFile(file, 'sync')}
                                >
                                  <FileCheck2 className="h-3.5 w-3.5" /> Cek TP/ATP
                                </Button>
                                {canNativePdf && (
                                  <Button
                                    variant="secondary"
                                    size="sm"
                                    disabled={busy}
                                    onClick={() => void handleDownloadNativePdf(file)}
                                    title="Unduh PDF asli langsung dari Google Drive"
                                  >
                                    <Download className="h-3.5 w-3.5" /> PDF
                                  </Button>
                                )}
                                {file.webViewLink && (
                                  <a
                                    href={safeUrl(file.webViewLink)}
                                    target="_blank"
                                    rel="noopener noreferrer"
                                    className="rounded border border-slate-200 p-1.5 text-slate-500 hover:text-blue-700"
                                    title="Buka di tab Google Drive"
                                  >
                                    <ExternalLink className="h-3.5 w-3.5" />
                                  </a>
                                )}
                              </div>
                            )}
                          </td>
                        </tr>
                      );
                    })}
                  </tbody>
                </table>
              </div>
            </Panel>
          )}
        </div>
      )}

      {/* Add Custom Folder Modal */}
      <Modal open={addFolderOpen} title="Tambah Tautan Folder Google Drive" onClose={() => setAddFolderOpen(false)}>
        <form onSubmit={handleAddFolder} className="space-y-4">
          <Field label="Nama Label Folder">
            <input
              className={inputCls}
              placeholder="Mis. Perangkat Matematika Kelas XI"
              value={newFolderLabel}
              onChange={(e) => setNewFolderLabel(e.target.value)}
            />
          </Field>
          <Field label="Tautan atau ID Folder Google Drive" required>
            <input
              className={inputCls}
              required
              placeholder="https://drive.google.com/drive/folders/..."
              value={newFolderUrl}
              onChange={(e) => setNewFolderUrl(e.target.value)}
            />
          </Field>
          <div className="flex justify-end gap-2 border-t border-slate-200 pt-3">
            <Button variant="secondary" onClick={() => setAddFolderOpen(false)}>Batal</Button>
            <Button type="submit">Simpan Folder</Button>
          </div>
        </form>
      </Modal>

      {/* Per-File Editor, Sync Checker & PDF Converter Modal */}
      <Modal
        open={Boolean(activeDoc)}
        title={activeDoc ? `Kelola Dokumen — ${activeDoc.file.name}` : 'Kelola Dokumen'}
        onClose={() => setActiveDoc(null)}
        wide
      >
        {activeDoc && (
          <div className="space-y-4">
            <div className="flex flex-wrap items-center justify-between gap-2 border-b border-slate-200 pb-2">
              <div className="flex flex-wrap gap-1">
                {([
                  ['edit', '1. Edit Dokumen'],
                  ['sync', `2. Sinkronisasi TP/ATP & Kaldik (${currentSyncReport?.score ?? 0})`],
                  ['preview', '3. Pratinjau & Konversi PDF'],
                ] as Array<[ModalTab, string]>).map(([k, label]) => (
                  <button
                    key={k}
                    type="button"
                    onClick={() => setModalTab(k)}
                    className={`rounded-md px-3 py-1.5 text-xs font-medium transition-colors ${
                      modalTab === k
                        ? 'bg-blue-700 text-white'
                        : 'bg-slate-100 text-slate-700 hover:bg-slate-200'
                    }`}
                  >
                    {label}
                  </button>
                ))}
              </div>
              {activeDoc.file.webViewLink && (
                <a
                  href={safeUrl(activeDoc.file.webViewLink)}
                  target="_blank"
                  rel="noopener noreferrer"
                  className="inline-flex items-center gap-1 text-xs font-medium text-blue-700 hover:underline"
                >
                  <ExternalLink className="h-3.5 w-3.5" /> Buka di Drive
                </a>
              )}
            </div>

            <p className="rounded-md bg-slate-50 px-3 py-2 text-xs text-slate-600">{activeDoc.sourceNote}</p>

            {/* TAB 1: EDIT */}
            {modalTab === 'edit' && (
              <div className="max-h-[65vh] space-y-4 overflow-y-auto pr-1">
                <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-3">
                  <Field label="Judul Dokumen (untuk PDF)">
                    <input className={inputCls} value={editTitle} onChange={(e) => setEditTitle(e.target.value)} />
                  </Field>
                  <Field label="Satuan Pendidikan">
                    <input className={inputCls} value={editSchool} onChange={(e) => setEditSchool(e.target.value)} />
                  </Field>
                  <Field label="Nama Guru">
                    <input className={inputCls} value={editTeacher} onChange={(e) => setEditTeacher(e.target.value)} />
                  </Field>
                  <Field label="Mata Pelajaran">
                    <select className={selectCls} value={editSubjectId} onChange={(e) => setEditSubjectId(e.target.value)}>
                      <option value="">Umum</option>
                      {subjects.map((s) => (
                        <option key={s.id} value={s.id}>{s.name}</option>
                      ))}
                    </select>
                  </Field>
                  <Field label="Kelas">
                    <select className={selectCls} value={editClassId} onChange={(e) => setEditClassId(e.target.value)}>
                      <option value="">Umum</option>
                      {classes.map((c) => (
                        <option key={c.id} value={c.id}>{c.name}</option>
                      ))}
                    </select>
                  </Field>
                  <Field label="Semester">
                    <select
                      className={selectCls}
                      value={editSemester}
                      onChange={(e) => setEditSemester(e.target.value as 'Ganjil' | 'Genap')}
                    >
                      <option value="Ganjil">Ganjil (23 Minggu Efektif)</option>
                      <option value="Genap">Genap (23 Minggu Efektif)</option>
                    </select>
                  </Field>
                </div>

                {activeDoc.kind === 'pdf' && activeDoc.pdfBlobUrl && (
                  <div className="overflow-hidden rounded-lg border border-slate-200">
                    <iframe
                      title={activeDoc.file.name}
                      src={activeDoc.pdfBlobUrl}
                      className="h-[340px] w-full bg-slate-100"
                    />
                  </div>
                )}

                <div className="space-y-2">
                  <div className="flex flex-wrap items-center justify-between gap-2">
                    <label className="text-xs font-medium text-slate-700">
                      {activeDoc.kind === 'pdf'
                        ? 'Tempel teks dari PDF (opsional, untuk cek sinkronisasi TP/ATP & edit ulang ke PDF)'
                        : 'Isi Dokumen (edit sebelum konversi ke PDF)'}
                    </label>
                    <button
                      type="button"
                      onClick={() => setShowLatexHint((v) => !v)}
                      className="text-xs font-medium text-blue-700 hover:underline"
                    >
                      {showLatexHint ? 'Sembunyikan Toolbar LaTeX' : 'Sisipkan Rumus LaTeX'}
                    </button>
                  </div>
                  {showLatexHint && <LatexToolbar onInsert={handleInsertLatex} />}
                  <textarea
                    ref={bodyTextareaRef}
                    rows={activeDoc.kind === 'pdf' ? 6 : 14}
                    className={`${textareaCls} font-mono text-xs leading-relaxed`}
                    value={editBody}
                    onChange={(e) => setEditBody(e.target.value)}
                    placeholder="Isi dokumen akan muncul di sini. Anda dapat menyunting langsung atau menambahkan kode LaTeX ($...$)."
                  />
                </div>
              </div>
            )}

            {/* TAB 2: SYNC REPORT */}
            {modalTab === 'sync' && currentSyncReport && (
              <div className="max-h-[65vh] space-y-4 overflow-y-auto pr-1">
                <div className="grid gap-3 sm:grid-cols-4">
                  <div className="rounded-lg border border-slate-200 bg-slate-50 p-3">
                    <div className="text-[11px] text-slate-500">Skor Sinkronisasi</div>
                    <div className="mt-1 font-mono text-2xl font-bold tabular-nums text-slate-900">
                      {currentSyncReport.score}
                      <span className="text-xs font-normal text-slate-500">/100</span>
                    </div>
                    <div className="mt-0.5">{renderSyncBadge(currentSyncReport)}</div>
                  </div>
                  <div className="rounded-lg border border-slate-200 bg-slate-50 p-3">
                    <div className="text-[11px] text-slate-500">TP Terdeteksi</div>
                    <div className="mt-1 font-mono text-2xl font-bold tabular-nums text-blue-700">
                      {currentSyncReport.matchedObjectives.length}
                    </div>
                    <div className="mt-0.5 text-[11px] text-slate-500">dari {objectives.length} TP tersimpan</div>
                  </div>
                  <div className="rounded-lg border border-slate-200 bg-slate-50 p-3">
                    <div className="text-[11px] text-slate-500">Semester & Kaldik</div>
                    <div className="mt-1 text-base font-semibold text-slate-900">
                      {currentSyncReport.detectedSemester}
                    </div>
                    <div className="mt-0.5 text-[11px] text-slate-500">
                      Acuan {currentSyncReport.expectedWeeks} minggu efektif
                    </div>
                  </div>
                  <div className="rounded-lg border border-slate-200 bg-slate-50 p-3">
                    <div className="text-[11px] text-slate-500">Konflik Tanggal Kaldik</div>
                    <div
                      className={`mt-1 font-mono text-2xl font-bold tabular-nums ${
                        currentSyncReport.kaldikConflicts.some((c) => c.severity === 'libur')
                          ? 'text-rose-700'
                          : 'text-emerald-700'
                      }`}
                    >
                      {currentSyncReport.kaldikConflicts.length}
                    </div>
                    <div className="mt-0.5 text-[11px] text-slate-500">
                      {currentSyncReport.totalDetectedJp > 0
                        ? `Terdeteksi ${currentSyncReport.totalDetectedJp} JP`
                        : 'Tidak ada JP tertulis'}
                    </div>
                  </div>
                </div>

                {/* Recommendations */}
                <Panel className="p-4">
                  <h4 className="flex items-center gap-1.5 text-sm font-semibold text-slate-900">
                    <Sparkles className="h-4 w-4 text-blue-700" /> Ringkasan & Rekomendasi
                  </h4>
                  {currentSyncReport.recommendations.length === 0 ? (
                    <p className="mt-2 text-xs text-emerald-700">
                      Dokumen sudah selaras dengan TP, ATP, dan Kalender Pendidikan SMAN 10 Samarinda 2026–2027.
                    </p>
                  ) : (
                    <ul className="mt-2 list-disc space-y-1 pl-5 text-xs text-slate-700">
                      {currentSyncReport.recommendations.map((rec, i) => (
                        <li key={i}>{rec}</li>
                      ))}
                    </ul>
                  )}
                  <div className="mt-3">
                    <Button variant="secondary" size="sm" onClick={handleAppendSyncNotes}>
                      Sisipkan Lampiran TP/ATP & Kaldik ke Editor
                    </Button>
                  </div>
                </Panel>

                {/* ATP Alignment */}
                <Panel className="p-4">
                  <h4 className="text-sm font-semibold text-slate-900">Keselarasan ATP (Alur Tujuan Pembelajaran)</h4>
                  {!currentSyncReport.bestAtp ? (
                    <p className="mt-1.5 text-xs text-slate-500">
                      Belum ditemukan ATP yang cocok dengan isi dokumen ini. Pastikan kode TP tertulis jelas di dalam dokumen.
                    </p>
                  ) : (
                    <div className="mt-2 space-y-2 text-xs">
                      <p className="text-slate-700">
                        ATP terdekat: <strong>{currentSyncReport.bestAtp.path.title}</strong> —{' '}
                        <span className="font-mono font-semibold text-blue-700">
                          {currentSyncReport.bestAtp.matchedIds.length}/{currentSyncReport.bestAtp.totalInPath} TP tercakup
                        </span>{' '}
                        ·{' '}
                        <span
                          className={
                            currentSyncReport.bestAtp.isOrderConsistent ? 'text-emerald-700 font-medium' : 'text-amber-700 font-medium'
                          }
                        >
                          {currentSyncReport.bestAtp.isOrderConsistent ? 'Urutan sesuai ATP' : 'Urutan perlu diperiksa'}
                        </span>
                      </p>
                      {currentSyncReport.bestAtp.outOfOrderNotes.map((n, i) => (
                        <p key={i} className="rounded bg-amber-50 px-2.5 py-1.5 text-amber-800">{n}</p>
                      ))}
                      {currentSyncReport.bestAtp.missingIds.length > 0 && (
                        <div className="rounded border border-slate-200 bg-slate-50 p-2.5">
                          <div className="font-medium text-slate-700">TP pada ATP yang belum tercantum di dokumen:</div>
                          <ul className="mt-1 space-y-1 text-slate-600">
                            {currentSyncReport.bestAtp.missingIds.slice(0, 8).map((id) => (
                              <li key={id}>
                                <strong className="font-mono">{tpById.get(id)?.code ?? id}</strong> — {tpById.get(id)?.description ?? ''}
                              </li>
                            ))}
                          </ul>
                        </div>
                      )}
                    </div>
                  )}
                </Panel>

                {/* Matched TP list */}
                {currentSyncReport.matchedObjectives.length > 0 && (
                  <Panel className="p-4">
                    <h4 className="text-sm font-semibold text-slate-900">
                      Tujuan Pembelajaran (TP) yang Terdeteksi ({currentSyncReport.matchedObjectives.length})
                    </h4>
                    <div className="mt-2 space-y-1.5 text-xs">
                      {currentSyncReport.matchedObjectives.map((m) => (
                        <div key={m.objective.id} className="flex flex-wrap items-start justify-between gap-2 rounded bg-emerald-50/70 px-2.5 py-1.5">
                          <div>
                            <strong className="font-mono text-emerald-900">{m.objective.code}</strong>{' '}
                            <span className="text-slate-700">{m.objective.description}</span>
                          </div>
                          <span className="font-mono text-[11px] text-emerald-800 whitespace-nowrap">
                            {m.matchReason === 'kode' ? 'Cocok Kode' : `Kata Kunci ${m.coveragePct}%`}
                          </span>
                        </div>
                      ))}
                    </div>
                  </Panel>
                )}

                {/* Kaldik Conflicts */}
                {currentSyncReport.kaldikConflicts.length > 0 && (
                  <Panel className="border-amber-200 bg-amber-50/50 p-4">
                    <h4 className="text-sm font-semibold text-slate-900">
                      Kecocokan Tanggal dengan Kaldik SMAN 10 Samarinda 2026–2027
                    </h4>
                    <div className="mt-2 space-y-1.5 text-xs">
                      {currentSyncReport.kaldikConflicts.map((c, idx) => (
                        <div
                          key={`${c.dateIso}-${idx}`}
                          className={`rounded px-2.5 py-1.5 ${
                            c.severity === 'libur'
                              ? 'bg-rose-50 text-rose-800'
                              : 'bg-amber-100/80 text-amber-900'
                          }`}
                        >
                          <strong className="font-mono">{formatDateIndo(c.dateIso)}</strong> — {c.eventTitle} (
                          {c.severity === 'libur' ? 'Libur / Non-Efektif' : 'Pekan Ujian / Asesmen'})
                        </div>
                      ))}
                    </div>
                  </Panel>
                )}
              </div>
            )}

            {/* TAB 3: PREVIEW & PDF */}
            {modalTab === 'preview' && (
              <div className="space-y-3">
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <label className="flex items-center gap-2 text-xs text-slate-700">
                    <input
                      type="checkbox"
                      checked={includeSyncInPdf}
                      onChange={(e) => setIncludeSyncInPdf(e.target.checked)}
                    />
                    Sertakan ringkasan cek sinkronisasi TP/ATP & Kaldik di halaman akhir PDF
                  </label>
                </div>

                <div className="print-only-sheet max-h-[55vh] overflow-y-auto rounded-lg border border-slate-300 bg-white p-6 text-slate-900 shadow-inner">
                  <div className="border-b-2 border-blue-900 pb-3">
                    <div className="text-xs font-semibold uppercase tracking-wide text-blue-900">
                      {editSchool || KALDIK_SMAN10_META.schoolName}
                    </div>
                    <h2 className="mt-1 text-lg font-bold text-slate-900">{editTitle || activeDoc.file.name}</h2>
                    <div className="mt-1 text-xs text-slate-600">
                      {subjects.find((s) => s.id === editSubjectId)?.name || 'Umum'} ·{' '}
                      Kelas {classes.find((c) => c.id === editClassId)?.name || '-'} · Semester {editSemester} · TA{' '}
                      {KALDIK_SMAN10_META.academicYearLabel}
                      {editTeacher ? ` · Guru: ${editTeacher}` : ''}
                    </div>
                  </div>
                  <div className="mt-4 whitespace-pre-wrap text-xs leading-relaxed text-slate-800">
                    {editBody ? <MathText text={editBody} /> : <p className="text-slate-400">Isi dokumen kosong.</p>}
                  </div>
                  {includeSyncInPdf && currentSyncReport && (
                    <div className="mt-6 border-t border-slate-300 pt-3 text-xs text-slate-700">
                      <div className="font-semibold text-blue-900">Catatan Sinkronisasi TP / ATP & Kaldik</div>
                      <pre className="mt-1 whitespace-pre-wrap font-sans text-[11px] leading-relaxed">
                        {buildSyncAppendixText(currentSyncReport, objectives)}
                      </pre>
                    </div>
                  )}
                </div>
              </div>
            )}

            {/* Modal Footer */}
            <div className="flex flex-wrap items-center justify-between gap-2 border-t border-slate-200 pt-3">
              <div className="flex flex-wrap items-center gap-2">
                <Button
                  variant="secondary"
                  size="sm"
                  disabled={savingToPlan || !editTitle.trim()}
                  onClick={() => void handleSaveToLearningPlan()}
                >
                  <Save className="h-3.5 w-3.5" />
                  {savingToPlan ? 'Menyimpan...' : 'Simpan ke Rencana'}
                </Button>
                {isRpmTemplateCompatible(activeDoc.file) && (
                  <Button
                    variant="secondary"
                    size="sm"
                    disabled={busyFileId === activeDoc.file.id}
                    onClick={() => void handleSetAsRpmTemplate()}
                  >
                    <CheckCircle2 className="h-3.5 w-3.5" /> Jadikan Template RPM
                  </Button>
                )}
                {activeDoc.canDirectExportPdf && (
                  <Button
                    variant="secondary"
                    size="sm"
                    disabled={busyFileId === activeDoc.file.id}
                    onClick={() => void handleDownloadNativePdf(activeDoc.file)}
                  >
                    <Download className="h-3.5 w-3.5" /> Unduh PDF Asli (Drive)
                  </Button>
                )}
              </div>
              <div className="flex flex-wrap items-center gap-2">
                <Button variant="secondary" size="sm" onClick={() => window.print()}>
                  <Printer className="h-3.5 w-3.5" /> Cetak / PDF (LaTeX)
                </Button>
                <Button size="sm" onClick={handleDownloadEditedPdf}>
                  <Download className="h-3.5 w-3.5" /> Konversi Hasil Edit ke PDF
                </Button>
              </div>
            </div>
          </div>
        )}
      </Modal>
    </div>
  );
}
