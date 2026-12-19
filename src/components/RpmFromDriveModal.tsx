import { useCallback, useEffect, useState } from 'react';
import {
  ArrowLeft,
  CheckCircle2,
  ChevronRight,
  ExternalLink,
  FileText,
  Folder,
  FolderOpen,
  Link2,
  Loader2,
  RefreshCw,
  Sparkles,
  Trash2,
} from 'lucide-react';
import { useAuth } from '../contexts/AuthContext.tsx';
import { useToast } from '../contexts/ToastContext.tsx';
import { getDriveAccessToken } from '../lib/firebase.ts';
import { DEFAULT_DRIVE_FOLDERS } from '../data/kaldikSman10Data.ts';
import {
  DriveAuthError,
  getDriveFileTypeLabel,
  isDriveFolder,
  isRpmTemplateCompatible,
  listDriveFolder,
  loadDriveFileAsTemplate,
  loadDriveFileContent,
  type DriveFileItem,
} from '../services/googleDriveService.ts';
import {
  RPM_TEMPLATE_PLACEHOLDERS,
  clearRpmTemplate,
  parseRpmFieldsFromDriveText,
  saveRpmTemplate,
  type ParsedRpmFields,
  type SavedRpmDriveTemplate,
} from '../utils/rpmDriveTemplate.ts';
import { Button, LoadingState, Modal, Panel } from './ui/Primitives.tsx';
import { safeUrl } from '../utils/format.ts';
import type {
  LearningObjective,
  LearningOutcome,
  LearningPath,
  SchoolClass,
  Subject,
} from '../types/index.ts';

type Mode = 'generate' | 'template';

interface RpmFromDriveModalProps {
  open: boolean;
  initialMode?: Mode;
  activeTemplate: SavedRpmDriveTemplate | null;
  onTemplateChange: (tpl: SavedRpmDriveTemplate | null) => void;
  onGenerated: (fields: ParsedRpmFields, sourceFileName: string) => void;
  onClose: () => void;
  defaultSchoolName: string;
  defaultTeacherName: string;
  subjects: Subject[];
  classes: SchoolClass[];
  outcomes: LearningOutcome[];
  objectives: LearningObjective[];
  paths: LearningPath[];
}

export function RpmFromDriveModal({
  open,
  initialMode = 'generate',
  activeTemplate,
  onTemplateChange,
  onGenerated,
  onClose,
  defaultSchoolName,
  defaultTeacherName,
  subjects,
  classes,
  outcomes,
  objectives,
  paths,
}: RpmFromDriveModalProps) {
  const { driveConnected, connectDrive, resetDriveConnection } = useAuth();
  const { notify } = useToast();

  const [mode, setMode] = useState<Mode>(initialMode);
  const [rootFolderId, setRootFolderId] = useState<string>(DEFAULT_DRIVE_FOLDERS[0].id);
  const [breadcrumbs, setBreadcrumbs] = useState<Array<{ id: string; name: string }>>([
    { id: DEFAULT_DRIVE_FOLDERS[0].id, name: DEFAULT_DRIVE_FOLDERS[0].label },
  ]);
  const [files, setFiles] = useState<DriveFileItem[]>([]);
  const [loading, setLoading] = useState(false);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);
  const [busyFileId, setBusyFileId] = useState<string | null>(null);
  const [alsoSetAsTemplate, setAlsoSetAsTemplate] = useState(true);
  const [connecting, setConnecting] = useState(false);
  const [showPlaceholders, setShowPlaceholders] = useState(false);

  const currentFolderId = breadcrumbs[breadcrumbs.length - 1]?.id ?? rootFolderId;

  useEffect(() => {
    if (open) setMode(initialMode);
  }, [open, initialMode]);

  const fetchFolder = useCallback(
    async (folderId: string, tokenOverride?: string) => {
      const token = tokenOverride ?? getDriveAccessToken();
      if (!token) return;
      setLoading(true);
      setErrorMsg(null);
      try {
        const res = await listDriveFolder(folderId, token);
        setFiles(res.files);
        setBreadcrumbs((prev) =>
          prev.map((b, i) => (i === prev.length - 1 ? { ...b, name: res.folderName || b.name } : b))
        );
      } catch (err) {
        if (err instanceof DriveAuthError) {
          resetDriveConnection();
          setErrorMsg(err.message);
        } else {
          setErrorMsg(err instanceof Error ? err.message : 'Gagal membaca folder Google Drive.');
          setFiles([]);
        }
      } finally {
        setLoading(false);
      }
    },
    [resetDriveConnection]
  );

  useEffect(() => {
    if (open && driveConnected) {
      void fetchFolder(currentFolderId);
    }
  }, [open, driveConnected, currentFolderId, fetchFolder]);

  const handleConnect = async () => {
    setConnecting(true);
    setErrorMsg(null);
    try {
      const token = await connectDrive();
      await fetchFolder(currentFolderId, token);
    } catch (err) {
      const code =
        typeof err === 'object' && err !== null && 'code' in err ? String((err as { code: unknown }).code) : '';
      setErrorMsg(
        code === 'auth/user-mismatch'
          ? 'Pilih akun Google yang sama dengan akun login Anda saat ini.'
          : err instanceof Error
          ? err.message
          : 'Gagal menghubungkan Google Drive.'
      );
    } finally {
      setConnecting(false);
    }
  };

  const handleGenerateFromFile = async (file: DriveFileItem) => {
    setBusyFileId(file.id);
    try {
      let plainText = '';
      if (isRpmTemplateCompatible(file)) {
        const tpl = await loadDriveFileAsTemplate(file);
        plainText = tpl.plainText;
        if (alsoSetAsTemplate) {
          const saved: SavedRpmDriveTemplate = {
            fileId: file.id,
            fileName: file.name,
            webViewLink: file.webViewLink,
            sanitizedHtml: tpl.sanitizedHtml,
            plainText: tpl.plainText,
            updatedAt: new Date().toISOString(),
          };
          saveRpmTemplate(saved);
          onTemplateChange(saved);
        }
      } else {
        const loaded = await loadDriveFileContent(file);
        if (loaded.pdfBlobUrl) URL.revokeObjectURL(loaded.pdfBlobUrl);
        if (loaded.kind !== 'editable_text' || !loaded.textContent.trim()) {
          notify('Berkas ini tidak dapat diekstrak menjadi teks otomatis. Pilih Google Docs, Word (.docx), atau teks.', 'error');
          return;
        }
        plainText = loaded.textContent;
      }

      const fields = parseRpmFieldsFromDriveText({
        text: plainText,
        fileName: file.name,
        webViewLink: file.webViewLink,
        defaultSchoolName,
        defaultTeacherName,
        subjects,
        classes,
        outcomes,
        objectives,
        paths,
      });

      onGenerated(fields, file.name);
      onClose();
    } catch (err) {
      if (err instanceof DriveAuthError) {
        resetDriveConnection();
        setErrorMsg(err.message);
      } else {
        notify(err instanceof Error ? err.message : 'Gagal membaca file dari Google Drive.', 'error');
      }
    } finally {
      setBusyFileId(null);
    }
  };

  const handleSetTemplate = async (file: DriveFileItem) => {
    if (!isRpmTemplateCompatible(file)) {
      notify('Template RPM harus berupa berkas Google Docs atau Word (.docx).', 'error');
      return;
    }
    setBusyFileId(file.id);
    try {
      const tpl = await loadDriveFileAsTemplate(file);
      const saved: SavedRpmDriveTemplate = {
        fileId: file.id,
        fileName: file.name,
        webViewLink: file.webViewLink,
        sanitizedHtml: tpl.sanitizedHtml,
        plainText: tpl.plainText,
        updatedAt: new Date().toISOString(),
      };
      saveRpmTemplate(saved);
      onTemplateChange(saved);
      notify(`Template RPM "${file.name}" berhasil diaktifkan.`);
    } catch (err) {
      if (err instanceof DriveAuthError) {
        resetDriveConnection();
        setErrorMsg(err.message);
      } else {
        notify(err instanceof Error ? err.message : 'Gagal memuat template dari Drive.', 'error');
      }
    } finally {
      setBusyFileId(null);
    }
  };

  const handleRemoveTemplate = () => {
    clearRpmTemplate();
    onTemplateChange(null);
    notify('Template Google Drive dihapus. Pratinjau kembali ke format standar.');
  };

  return (
    <Modal
      open={open}
      title="Generate & Template RPM dari Google Drive"
      onClose={onClose}
      wide
    >
      <div className="max-h-[76vh] space-y-4 overflow-y-auto pr-1">
        {/* Mode switcher */}
        <div className="flex flex-wrap items-center justify-between gap-2 border-b border-slate-200 pb-2">
          <div className="flex gap-1">
            <button
              type="button"
              onClick={() => setMode('generate')}
              className={`rounded-md px-3 py-1.5 text-xs font-medium ${
                mode === 'generate' ? 'bg-blue-700 text-white' : 'bg-slate-100 text-slate-700 hover:bg-slate-200'
              }`}
            >
              1. Generate RPM dari Berkas Drive
            </button>
            <button
              type="button"
              onClick={() => setMode('template')}
              className={`rounded-md px-3 py-1.5 text-xs font-medium ${
                mode === 'template' ? 'bg-blue-700 text-white' : 'bg-slate-100 text-slate-700 hover:bg-slate-200'
              }`}
            >
              2. Template RPM Aktif {activeTemplate ? '✓' : ''}
            </button>
          </div>
          {mode === 'generate' && (
            <label className="flex items-center gap-1.5 text-xs text-slate-700">
              <input
                type="checkbox"
                checked={alsoSetAsTemplate}
                onChange={(e) => setAlsoSetAsTemplate(e.target.checked)}
              />
              Sekaligus jadikan template RPM
            </label>
          )}
        </div>

        {/* Active template summary in template tab */}
        {mode === 'template' && (
          <Panel className="bg-blue-50/40 p-4">
            {activeTemplate ? (
              <div className="space-y-3">
                <div className="flex flex-wrap items-start justify-between gap-2">
                  <div>
                    <div className="flex items-center gap-1.5 text-xs font-semibold text-emerald-700">
                      <CheckCircle2 className="h-4 w-4" /> Template Google Drive Aktif
                    </div>
                    <p className="mt-0.5 text-sm font-semibold text-slate-900">{activeTemplate.fileName}</p>
                    <p className="text-[11px] text-slate-500">
                      Struktur tabel, judul, dan format dokumen asli Anda akan dipakai saat pratinjau, cetak PDF, maupun ekspor Word (.doc).
                    </p>
                  </div>
                  <div className="flex items-center gap-2">
                    {activeTemplate.webViewLink && (
                      <a
                        href={safeUrl(activeTemplate.webViewLink)}
                        target="_blank"
                        rel="noopener noreferrer"
                        className="inline-flex items-center gap-1 rounded border border-slate-300 bg-white px-2.5 py-1 text-xs font-medium text-slate-700 hover:bg-slate-50"
                      >
                        <ExternalLink className="h-3.5 w-3.5" /> Buka File
                      </a>
                    )}
                    <Button variant="secondary" size="sm" onClick={handleRemoveTemplate}>
                      <Trash2 className="h-3.5 w-3.5" /> Hapus
                    </Button>
                  </div>
                </div>
                <div className="max-h-48 overflow-y-auto rounded border border-slate-200 bg-white p-3">
                  <div
                    className="rpm-drive-template text-xs"
                    dangerouslySetInnerHTML={{ __html: activeTemplate.sanitizedHtml }}
                  />
                </div>
              </div>
            ) : (
              <div className="text-xs text-slate-700">
                <p className="font-semibold text-slate-900">Belum ada template Drive yang dipilih</p>
                <p className="mt-0.5">
                  Pilih berkas <strong>Google Docs</strong> atau <strong>Word (.docx)</strong> di bawah ini sebagai template RPM. Aplikasi mendukung
                  <strong> pengisian otomatis tabel berlabel</strong> (tanpa mengubah file asli Anda) maupun placeholder opsional{' '}
                  <code className="font-mono">{'{{JUDUL}}'}</code>, <code className="font-mono">{'{{TP}}'}</code>, dll.
                </p>
              </div>
            )}

            <div className="mt-3 border-t border-blue-200/70 pt-2">
              <button
                type="button"
                onClick={() => setShowPlaceholders((v) => !v)}
                className="text-xs font-medium text-blue-700 hover:underline"
              >
                {showPlaceholders ? 'Sembunyikan daftar placeholder opsional' : 'Lihat daftar placeholder opsional (bila memakai template kosong)'}
              </button>
              {showPlaceholders && (
                <div className="mt-2 grid max-h-40 gap-1 overflow-y-auto rounded border border-slate-200 bg-white p-2.5 sm:grid-cols-2 text-[11px]">
                  {RPM_TEMPLATE_PLACEHOLDERS.map((p) => (
                    <div key={p.tag} className="flex gap-2">
                      <code className="font-mono font-semibold text-blue-800 whitespace-nowrap">{p.tag}</code>
                      <span className="text-slate-600">{p.desc}</span>
                    </div>
                  ))}
                </div>
              )}
            </div>
          </Panel>
        )}

        {/* Drive Folder Picker */}
        <div className="grid gap-2 sm:grid-cols-2">
          {DEFAULT_DRIVE_FOLDERS.map((f) => {
            const active = rootFolderId === f.id;
            return (
              <button
                key={f.id}
                type="button"
                onClick={() => {
                  setRootFolderId(f.id);
                  setBreadcrumbs([{ id: f.id, name: f.label }]);
                }}
                className={`flex items-center gap-2 rounded-md border px-3 py-2 text-left text-xs transition-colors ${
                  active ? 'border-blue-600 bg-blue-50 text-blue-900 font-semibold' : 'border-slate-200 bg-white text-slate-700 hover:bg-slate-50'
                }`}
              >
                <FolderOpen className="h-4 w-4 shrink-0" />
                <span className="truncate">{f.label}</span>
              </button>
            );
          })}
        </div>

        {!driveConnected ? (
          <Panel className="p-6 text-center">
            <Link2 className="mx-auto h-8 w-8 text-blue-700" />
            <p className="mt-2 text-sm font-semibold text-slate-900">Hubungkan Google Drive terlebih dahulu</p>
            <p className="mt-1 text-xs text-slate-600">
              Izinkan akses baca sementara agar aplikasi dapat membaca file sumber dan template RPM langsung dari folder Drive Anda.
            </p>
            {errorMsg && <p className="mt-2 text-xs text-rose-700">{errorMsg}</p>}
            <div className="mt-4">
              <Button size="sm" disabled={connecting} onClick={() => void handleConnect()}>
                {connecting ? <Loader2 className="h-4 w-4 animate-spin" /> : <Link2 className="h-4 w-4" />}
                {connecting ? 'Menghubungkan...' : 'Hubungkan dengan Google Drive'}
              </Button>
            </div>
          </Panel>
        ) : (
          <div className="space-y-2">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <div className="flex flex-wrap items-center gap-1 text-xs text-slate-600">
                {breadcrumbs.length > 1 && (
                  <button
                    type="button"
                    onClick={() => setBreadcrumbs((p) => p.slice(0, -1))}
                    className="mr-1 rounded border border-slate-200 p-1 hover:bg-slate-100"
                    aria-label="Kembali"
                  >
                    <ArrowLeft className="h-3 w-3" />
                  </button>
                )}
                {breadcrumbs.map((b, i) => (
                  <span key={`${b.id}-${i}`} className="flex items-center gap-1">
                    {i > 0 && <ChevronRight className="h-3 w-3 text-slate-400" />}
                    <button
                      type="button"
                      onClick={() => setBreadcrumbs((p) => p.slice(0, i + 1))}
                      className={i === breadcrumbs.length - 1 ? 'font-semibold text-slate-900' : 'hover:underline'}
                    >
                      {b.name}
                    </button>
                  </span>
                ))}
              </div>
              <Button variant="secondary" size="sm" disabled={loading} onClick={() => void fetchFolder(currentFolderId)}>
                <RefreshCw className={`h-3.5 w-3.5 ${loading ? 'animate-spin' : ''}`} /> Muat Ulang
              </Button>
            </div>

            {errorMsg && (
              <div className="rounded border border-rose-200 bg-rose-50 px-3 py-2 text-xs text-rose-800">{errorMsg}</div>
            )}

            {loading ? (
              <LoadingState />
            ) : files.length === 0 ? (
              <div className="rounded-md border border-slate-200 bg-slate-50 p-6 text-center text-xs text-slate-500">
                Folder ini belum memiliki berkas.
              </div>
            ) : (
              <div className="divide-y divide-slate-200 rounded-md border border-slate-200 bg-white">
                {files.map((file) => {
                  const folder = isDriveFolder(file);
                  const typeLabel = getDriveFileTypeLabel(file.mimeType, file.name);
                  const compatTemplate = isRpmTemplateCompatible(file);
                  const busy = busyFileId === file.id;
                  return (
                    <div key={file.id} className="flex flex-wrap items-center justify-between gap-2 px-3 py-2.5 text-xs hover:bg-slate-50">
                      <div className="flex min-w-0 flex-1 items-center gap-2">
                        {folder ? (
                          <Folder className="h-4 w-4 text-amber-600 shrink-0" />
                        ) : (
                          <FileText className="h-4 w-4 text-blue-700 shrink-0" />
                        )}
                        <div className="min-w-0">
                          {folder ? (
                            <button
                              type="button"
                              onClick={() => setBreadcrumbs((p) => [...p, { id: file.id, name: file.name }])}
                              className="truncate font-medium text-blue-800 hover:underline"
                            >
                              {file.name}
                            </button>
                          ) : (
                            <div className="truncate font-medium text-slate-900">{file.name}</div>
                          )}
                          <div className="text-[11px] text-slate-500">{typeLabel}</div>
                        </div>
                      </div>
                      <div className="flex items-center gap-1.5 shrink-0">
                        {folder ? (
                          <Button
                            variant="secondary"
                            size="sm"
                            onClick={() => setBreadcrumbs((p) => [...p, { id: file.id, name: file.name }])}
                          >
                            Buka
                          </Button>
                        ) : mode === 'generate' ? (
                          <Button
                            size="sm"
                            disabled={busy}
                            onClick={() => void handleGenerateFromFile(file)}
                          >
                            {busy ? <Loader2 className="h-3.5 w-3.5 animate-spin" /> : <Sparkles className="h-3.5 w-3.5" />}
                            Generate RPM
                          </Button>
                        ) : (
                          <Button
                            variant={activeTemplate?.fileId === file.id ? 'secondary' : 'primary'}
                            size="sm"
                            disabled={busy || !compatTemplate}
                            onClick={() => void handleSetTemplate(file)}
                          >
                            {busy ? <Loader2 className="h-3.5 w-3.5 animate-spin" /> : <CheckCircle2 className="h-3.5 w-3.5" />}
                            {activeTemplate?.fileId === file.id ? 'Template Aktif' : compatTemplate ? 'Pakai Template' : 'Docs/DOCX saja'}
                          </Button>
                        )}
                      </div>
                    </div>
                  );
                })}
              </div>
            )}
          </div>
        )}

        <div className="flex justify-end border-t border-slate-200 pt-3">
          <Button variant="secondary" onClick={onClose}>Tutup</Button>
        </div>
      </div>
    </Modal>
  );
}
