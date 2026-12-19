import { useRef, useState } from 'react';
import {
  AlertCircle,
  CheckCircle2,
  Download,
  FileJson,
  FileSpreadsheet,
  FileText,
  HardDrive,
  Loader2,
  Upload,
} from 'lucide-react';
import { useToast } from '../contexts/ToastContext.tsx';
import { batchCreateLearningPlans } from '../services/firestoreService.ts';
import {
  downloadLearningPlanTemplateDocx,
  downloadLearningPlanTemplateExcel,
  exportLearningPlansSummaryPdf,
  exportLearningPlansToExcel,
  exportLearningPlansToJson,
  parseLearningPlanImportFile,
  type LearningPlanLookupContext,
  type ParsedLearningPlanRow,
} from '../utils/learningPlanIo.ts';
import { Button, Field, Modal, selectCls } from './ui/Primitives.tsx';
import type { LearningPlan } from '../types/index.ts';

type Tab = 'template' | 'impor' | 'ekspor';

interface LearningPlanIoModalProps {
  open: boolean;
  initialTab?: Tab;
  onClose: () => void;
  plans: LearningPlan[];
  lookups: LearningPlanLookupContext;
  onImported: () => void;
  onOpenDriveTemplate: () => void;
}

export function LearningPlanIoModal({
  open,
  initialTab = 'template',
  onClose,
  plans,
  lookups,
  onImported,
  onOpenDriveTemplate,
}: LearningPlanIoModalProps) {
  const { notify } = useToast();
  const fileInputRef = useRef<HTMLInputElement | null>(null);

  const [tab, setTab] = useState<Tab>(initialTab);
  const [fallbackSubjectId, setFallbackSubjectId] = useState<string>(lookups.subjects[0]?.id || '');
  const [fallbackClassId, setFallbackClassId] = useState<string>(lookups.classes[0]?.id || '');
  const [skipExampleRows, setSkipExampleRows] = useState(true);
  const [parsedRows, setParsedRows] = useState<ParsedLearningPlanRow[]>([]);
  const [selectedIndices, setSelectedIndices] = useState<Set<number>>(new Set());
  const [sourceFileName, setSourceFileName] = useState('');
  const [parsing, setParsing] = useState(false);
  const [importing, setImporting] = useState(false);
  const [parseError, setParseError] = useState<string | null>(null);

  const resetImportState = () => {
    setParsedRows([]);
    setSelectedIndices(new Set());
    setSourceFileName('');
    setParseError(null);
    if (fileInputRef.current) fileInputRef.current.value = '';
  };

  const handleClose = () => {
    resetImportState();
    onClose();
  };

  const handleFileChange = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    setParsing(true);
    setParseError(null);
    setSourceFileName(file.name);
    try {
      const rows = await parseLearningPlanImportFile(
        file,
        lookups,
        fallbackSubjectId || lookups.subjects[0]?.id || '',
        fallbackClassId || lookups.classes[0]?.id || ''
      );
      setParsedRows(rows);
      const nextSelected = new Set<number>();
      rows.forEach((row, idx) => {
        if (row.validation !== 'error' && (!skipExampleRows || !row.isExample)) {
          nextSelected.add(idx);
        }
      });
      setSelectedIndices(nextSelected);
    } catch (err) {
      setParsedRows([]);
      setSelectedIndices(new Set());
      setParseError(err instanceof Error ? err.message : 'Gagal membaca berkas impor.');
    } finally {
      setParsing(false);
    }
  };

  const toggleRow = (idx: number) => {
    setSelectedIndices((prev) => {
      const next = new Set(prev);
      if (next.has(idx)) next.delete(idx);
      else next.add(idx);
      return next;
    });
  };

  const handleToggleSkipExamples = (checked: boolean) => {
    setSkipExampleRows(checked);
    setSelectedIndices((prev) => {
      const next = new Set(prev);
      parsedRows.forEach((row, idx) => {
        if (row.isExample) {
          if (checked) next.delete(idx);
          else if (row.validation !== 'error') next.add(idx);
        }
      });
      return next;
    });
  };

  const handleConfirmImport = async () => {
    const chosen = parsedRows
      .filter((r, idx) => selectedIndices.has(idx) && r.validation !== 'error')
      .map((r) => r.payload);

    if (chosen.length === 0) {
      notify('Pilih minimal satu baris valid untuk diimpor.', 'error');
      return;
    }

    setImporting(true);
    try {
      const count = await batchCreateLearningPlans(chosen);
      notify(`${count} Rencana Pembelajaran berhasil diimpor.`);
      onImported();
      handleClose();
    } catch (err) {
      notify(err instanceof Error ? err.message : 'Gagal mengimpor Rencana Pembelajaran.', 'error');
    } finally {
      setImporting(false);
    }
  };

  const selectedCount = parsedRows.filter(
    (r, idx) => selectedIndices.has(idx) && r.validation !== 'error'
  ).length;
  const errorCount = parsedRows.filter((r) => r.validation === 'error').length;

  return (
    <Modal open={open} title="Impor, Ekspor & Template RPM" onClose={handleClose} wide>
      <div className="space-y-4">
        {/* Tabs */}
        <div className="flex flex-wrap gap-1 border-b border-slate-200 pb-2">
          {(
            [
              { id: 'template', label: 'Unduh Template', icon: Download },
              { id: 'impor', label: 'Impor RPM', icon: Upload },
              { id: 'ekspor', label: 'Ekspor Semua', icon: FileSpreadsheet },
            ] as const
          ).map(({ id, label, icon: Icon }) => (
            <button
              key={id}
              type="button"
              onClick={() => setTab(id)}
              className={`inline-flex items-center gap-1.5 rounded-md px-3 py-1.5 text-xs font-medium transition-colors ${
                tab === id
                  ? 'bg-blue-700 text-white'
                  : 'bg-slate-100 text-slate-700 hover:bg-slate-200'
              }`}
            >
              <Icon className="h-3.5 w-3.5" />
              {label}
            </button>
          ))}
        </div>

        {/* TEMPLATE TAB */}
        {tab === 'template' && (
          <div className="space-y-3">
            <p className="text-xs text-slate-600">
              Pilih format template di bawah ini untuk menyusun Rencana Pembelajaran Mendalam (Bagian A–H) secara offline lalu mengimpornya kembali ke aplikasi.
            </p>
            <div className="grid gap-3 sm:grid-cols-3">
              <div className="flex flex-col justify-between rounded-lg border border-slate-200 bg-slate-50/60 p-4">
                <div>
                  <div className="flex items-center gap-2 text-sm font-semibold text-slate-900">
                    <FileSpreadsheet className="h-4 w-4 text-emerald-700" />
                    Template Excel (.xlsx)
                  </div>
                  <p className="mt-1.5 text-xs text-slate-600">
                    Direkomendasikan untuk membuat banyak RPM sekaligus. Sudah dilengkapi lembar petunjuk serta daftar Mapel, Kelas, CP, TP, dan ATP terdaftar.
                  </p>
                </div>
                <Button
                  size="sm"
                  className="mt-4 w-full justify-center"
                  onClick={() => {
                    downloadLearningPlanTemplateExcel(lookups);
                    notify('Template Excel RPM berhasil diunduh.');
                  }}
                >
                  <Download className="h-3.5 w-3.5" /> Unduh .xlsx
                </Button>
              </div>

              <div className="flex flex-col justify-between rounded-lg border border-slate-200 bg-slate-50/60 p-4">
                <div>
                  <div className="flex items-center gap-2 text-sm font-semibold text-slate-900">
                    <FileText className="h-4 w-4 text-blue-700" />
                    Template Word (.doc)
                  </div>
                  <p className="mt-1.5 text-xs text-slate-600">
                    Format tabel A–H lengkap dengan tag placeholder otomatis <span className="font-mono text-[11px]">{'{{JUDUL}}'}</span>, cocok untuk diedit di Word atau diunggah ke Google Docs.
                  </p>
                </div>
                <Button
                  variant="secondary"
                  size="sm"
                  className="mt-4 w-full justify-center"
                  onClick={() => {
                    downloadLearningPlanTemplateDocx();
                    notify('Template Word RPM berhasil diunduh.');
                  }}
                >
                  <Download className="h-3.5 w-3.5" /> Unduh .doc
                </Button>
              </div>

              <div className="flex flex-col justify-between rounded-lg border border-slate-200 bg-slate-50/60 p-4">
                <div>
                  <div className="flex items-center gap-2 text-sm font-semibold text-slate-900">
                    <HardDrive className="h-4 w-4 text-amber-700" />
                    Template Google Drive
                  </div>
                  <p className="mt-1.5 text-xs text-slate-600">
                    Gunakan berkas Word (.docx) atau Google Docs asli yang sudah ada di folder Drive Anda sebagai format pratinjau dan cetak PDF.
                  </p>
                </div>
                <Button
                  variant="secondary"
                  size="sm"
                  className="mt-4 w-full justify-center"
                  onClick={() => {
                    handleClose();
                    onOpenDriveTemplate();
                  }}
                >
                  <HardDrive className="h-3.5 w-3.5" /> Pilih dari Drive
                </Button>
              </div>
            </div>
            <div className="rounded-md border border-blue-200 bg-blue-50/70 px-3 py-2 text-xs text-blue-900">
              Tips: Setelah mengisi template Excel, Word (.docx), atau berkas cadangan JSON, buka tab <strong>Impor RPM</strong> untuk mempratinjau dan menyimpan langsung ke daftar rencana.
            </div>
          </div>
        )}

        {/* IMPORT TAB */}
        {tab === 'impor' && (
          <div className="space-y-4">
            <div className="grid gap-3 sm:grid-cols-2">
              <Field label="Mata Pelajaran Default (jika tidak cocok)">
                <select
                  className={selectCls}
                  value={fallbackSubjectId}
                  onChange={(e) => setFallbackSubjectId(e.target.value)}
                >
                  <option value="">-- Gunakan otomatis --</option>
                  {lookups.subjects.map((s) => (
                    <option key={s.id} value={s.id}>
                      {s.name} ({s.code})
                    </option>
                  ))}
                </select>
              </Field>
              <Field label="Kelas Default (jika tidak cocok)">
                <select
                  className={selectCls}
                  value={fallbackClassId}
                  onChange={(e) => setFallbackClassId(e.target.value)}
                >
                  <option value="">-- Gunakan otomatis --</option>
                  {lookups.classes.map((c) => (
                    <option key={c.id} value={c.id}>
                      {c.name} — Fase {c.phase}
                    </option>
                  ))}
                </select>
              </Field>
            </div>

            <div className="rounded-lg border border-dashed border-slate-300 bg-slate-50 p-4">
              <div className="flex flex-wrap items-center justify-between gap-3">
                <div className="text-xs text-slate-600">
                  <p className="font-semibold text-slate-800">
                    Pilih berkas impor (.xlsx, .xls, .csv, .json, .docx, .txt)
                  </p>
                  <p className="mt-0.5">Maksimal 10 MB · hingga 200 rencana per berkas Excel/JSON.</p>
                </div>
                <div className="flex items-center gap-2">
                  <Button
                    variant="secondary"
                    size="sm"
                    onClick={() => downloadLearningPlanTemplateExcel(lookups)}
                  >
                    <Download className="h-3.5 w-3.5" /> Template Excel
                  </Button>
                  <Button
                    size="sm"
                    onClick={() => fileInputRef.current?.click()}
                    disabled={parsing}
                  >
                    {parsing ? (
                      <Loader2 className="h-3.5 w-3.5 animate-spin" />
                    ) : (
                      <Upload className="h-3.5 w-3.5" />
                    )}
                    Pilih Berkas
                  </Button>
                </div>
              </div>
              <input
                ref={fileInputRef}
                type="file"
                accept=".xlsx,.xls,.csv,.json,.docx,.txt,.md"
                className="hidden"
                onChange={(e) => void handleFileChange(e)}
              />
              {sourceFileName && (
                <div className="mt-2 flex items-center justify-between border-t border-slate-200 pt-2 text-xs">
                  <span className="font-medium text-slate-700">Berkas: {sourceFileName}</span>
                  <button
                    type="button"
                    onClick={resetImportState}
                    className="text-rose-700 hover:underline"
                  >
                    Hapus
                  </button>
                </div>
              )}
            </div>

            {parseError && (
              <div className="flex items-start gap-2 rounded-md border border-rose-200 bg-rose-50 p-3 text-xs text-rose-800">
                <AlertCircle className="mt-0.5 h-4 w-4 shrink-0" />
                <span>{parseError}</span>
              </div>
            )}

            {parsedRows.length > 0 && (
              <div className="space-y-2.5">
                <div className="flex flex-wrap items-center justify-between gap-2 text-xs">
                  <div className="flex flex-wrap items-center gap-3 text-slate-700">
                    <span>
                      Terbaca: <strong>{parsedRows.length}</strong> baris
                    </span>
                    <span className="text-emerald-700">
                      Dipilih: <strong>{selectedCount}</strong>
                    </span>
                    {errorCount > 0 && (
                      <span className="text-rose-700">
                        Galat: <strong>{errorCount}</strong>
                      </span>
                    )}
                  </div>
                  {parsedRows.some((r) => r.isExample) && (
                    <label className="inline-flex cursor-pointer items-center gap-1.5 text-slate-700">
                      <input
                        type="checkbox"
                        checked={skipExampleRows}
                        onChange={(e) => handleToggleSkipExamples(e.target.checked)}
                      />
                      Lewati baris &quot;Contoh:&quot;
                    </label>
                  )}
                </div>

                <div className="max-h-64 overflow-auto rounded-md border border-slate-200">
                  <table className="w-full text-left text-xs">
                    <thead className="sticky top-0 bg-slate-100 text-slate-700">
                      <tr>
                        <th className="w-9 px-2.5 py-2 text-center">Pilih</th>
                        <th className="px-2.5 py-2">Baris</th>
                        <th className="px-2.5 py-2">Judul Rencana</th>
                        <th className="px-2.5 py-2">Mapel / Kelas</th>
                        <th className="px-2.5 py-2">Sem / TP</th>
                        <th className="px-2.5 py-2">Status</th>
                      </tr>
                    </thead>
                    <tbody className="divide-y divide-slate-200 bg-white">
                      {parsedRows.map((row, idx) => {
                        const checked = selectedIndices.has(idx);
                        const disabled = row.validation === 'error';
                        return (
                          <tr
                            key={`${row.rowNumber}-${idx}`}
                            className={disabled ? 'bg-rose-50/60' : checked ? 'bg-blue-50/40' : ''}
                          >
                            <td className="px-2.5 py-2 text-center">
                              <input
                                type="checkbox"
                                checked={checked}
                                disabled={disabled}
                                onChange={() => toggleRow(idx)}
                              />
                            </td>
                            <td className="px-2.5 py-2 tabular-nums text-slate-500">{row.rowNumber}</td>
                            <td className="px-2.5 py-2 font-medium text-slate-900">
                              <div>{String(row.payload.title || '(tanpa judul)')}</div>
                              <div className="mt-0.5 text-[11px] font-normal text-slate-500">
                                {row.message}
                              </div>
                            </td>
                            <td className="px-2.5 py-2 text-slate-700">
                              <div>{row.subjectLabel}</div>
                              <div className="text-[11px] text-slate-500">Kelas {row.classLabel}</div>
                            </td>
                            <td className="px-2.5 py-2 text-slate-700 tabular-nums">
                              <div>{String(row.payload.semester || 'Ganjil')}</div>
                              <div className="text-[11px] text-slate-500">{row.matchedTpCount} TP</div>
                            </td>
                            <td className="px-2.5 py-2">
                              {row.validation === 'error' ? (
                                <span className="inline-flex items-center gap-1 text-rose-700">
                                  <AlertCircle className="h-3.5 w-3.5" /> Galat
                                </span>
                              ) : row.validation === 'warning' ? (
                                <span className="inline-flex items-center gap-1 text-amber-700">
                                  <AlertCircle className="h-3.5 w-3.5" /> Periksa
                                </span>
                              ) : (
                                <span className="inline-flex items-center gap-1 text-emerald-700">
                                  <CheckCircle2 className="h-3.5 w-3.5" /> Siap
                                </span>
                              )}
                            </td>
                          </tr>
                        );
                      })}
                    </tbody>
                  </table>
                </div>

                <div className="flex justify-end gap-2 pt-2">
                  <Button variant="secondary" size="sm" onClick={handleClose}>
                    Batal
                  </Button>
                  <Button
                    size="sm"
                    disabled={importing || selectedCount === 0}
                    onClick={() => void handleConfirmImport()}
                  >
                    {importing ? (
                      <Loader2 className="h-3.5 w-3.5 animate-spin" />
                    ) : (
                      <Upload className="h-3.5 w-3.5" />
                    )}
                    Impor {selectedCount} Rencana
                  </Button>
                </div>
              </div>
            )}
          </div>
        )}

        {/* EXPORT TAB */}
        {tab === 'ekspor' && (
          <div className="space-y-3">
            <p className="text-xs text-slate-600">
              Tersedia <strong>{plans.length}</strong> dokumen Rencana Pembelajaran Mendalam yang siap diekspor.
            </p>
            <div className="grid gap-3 sm:grid-cols-3">
              <div className="flex flex-col justify-between rounded-lg border border-slate-200 bg-slate-50/60 p-4">
                <div>
                  <div className="flex items-center gap-2 text-sm font-semibold text-slate-900">
                    <FileSpreadsheet className="h-4 w-4 text-emerald-700" />
                    Ekspor Excel (.xlsx)
                  </div>
                  <p className="mt-1.5 text-xs text-slate-600">
                    Struktur kolom identik dengan template sehingga dapat langsung diedit di Excel lalu diimpor ulang.
                  </p>
                </div>
                <Button
                  size="sm"
                  className="mt-4 w-full justify-center"
                  disabled={plans.length === 0}
                  onClick={() => {
                    exportLearningPlansToExcel(plans, lookups);
                    notify(`${plans.length} rencana diekspor ke Excel.`);
                  }}
                >
                  <Download className="h-3.5 w-3.5" /> Unduh .xlsx
                </Button>
              </div>

              <div className="flex flex-col justify-between rounded-lg border border-slate-200 bg-slate-50/60 p-4">
                <div>
                  <div className="flex items-center gap-2 text-sm font-semibold text-slate-900">
                    <FileJson className="h-4 w-4 text-blue-700" />
                    Cadangan JSON (.json)
                  </div>
                  <p className="mt-1.5 text-xs text-slate-600">
                    Arsip terstruktur penuh untuk cadangan antar perangkat atau pemulihan cepat melalui menu Impor.
                  </p>
                </div>
                <Button
                  variant="secondary"
                  size="sm"
                  className="mt-4 w-full justify-center"
                  disabled={plans.length === 0}
                  onClick={() => {
                    exportLearningPlansToJson(plans, lookups);
                    notify(`${plans.length} rencana diekspor ke JSON.`);
                  }}
                >
                  <Download className="h-3.5 w-3.5" /> Unduh .json
                </Button>
              </div>

              <div className="flex flex-col justify-between rounded-lg border border-slate-200 bg-slate-50/60 p-4">
                <div>
                  <div className="flex items-center gap-2 text-sm font-semibold text-slate-900">
                    <FileText className="h-4 w-4 text-rose-700" />
                    Rekap PDF (.pdf)
                  </div>
                  <p className="mt-1.5 text-xs text-slate-600">
                    Tabel ringkas seluruh rencana pembelajaran (judul, mapel, kelas, semester, JP, dan jumlah TP) siap cetak.
                  </p>
                </div>
                <Button
                  variant="secondary"
                  size="sm"
                  className="mt-4 w-full justify-center"
                  disabled={plans.length === 0}
                  onClick={() => {
                    exportLearningPlansSummaryPdf(plans, lookups);
                    notify('Rekap PDF Rencana Pembelajaran berhasil diunduh.');
                  }}
                >
                  <Download className="h-3.5 w-3.5" /> Unduh .pdf
                </Button>
              </div>
            </div>
          </div>
        )}
      </div>
    </Modal>
  );
}
