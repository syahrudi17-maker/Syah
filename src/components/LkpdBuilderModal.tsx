import { useEffect, useState } from 'react';
import { Download, Eye, FileEdit, Plus, Printer, Save, Trash2 } from 'lucide-react';
import { Button, Field, Modal, inputCls, selectCls } from './ui/Primitives.tsx';
import { LatexField, MathText } from './MathText.tsx';
import { downloadLkpdAsPdf } from '../utils/lkpdGenerator.ts';
import type { LkpdActivityItem, LkpdDocument, SchoolClass, Subject } from '../types/index.ts';

export type LkpdDraft = Omit<LkpdDocument, 'id' | 'ownerId' | 'createdAt' | 'updatedAt'>;

export function LkpdBuilderModal({
  open,
  initialDraft,
  editId,
  subjects,
  classes,
  saving,
  onSave,
  onClose,
}: {
  open: boolean;
  initialDraft: LkpdDraft | null;
  editId: string | null;
  subjects: Subject[];
  classes: SchoolClass[];
  saving: boolean;
  onSave: (draft: LkpdDraft, id: string | null) => Promise<void>;
  onClose: () => void;
}) {
  const [mode, setMode] = useState<'edit' | 'preview'>('edit');
  const [draft, setDraft] = useState<LkpdDraft | null>(initialDraft);

  useEffect(() => {
    if (open && initialDraft) {
      setDraft(initialDraft);
      setMode('edit');
    }
  }, [open, initialDraft]);

  if (!open || !draft) return null;

  const subjectName = subjects.find((s) => s.id === draft.subjectId)?.name ?? '-';
  const className = classes.find((c) => c.id === draft.classId)?.name ?? '-';

  const updateActivity = (idx: number, patch: Partial<LkpdActivityItem>) => {
    setDraft((prev) => {
      if (!prev) return prev;
      const next = [...prev.activities];
      next[idx] = { ...next[idx], ...patch };
      return { ...prev, activities: next };
    });
  };

  const addActivity = () => {
    setDraft((prev) => {
      if (!prev || prev.activities.length >= 15) return prev;
      return {
        ...prev,
        activities: [
          ...prev.activities,
          {
            title: `Aktivitas ${prev.activities.length + 1}`,
            prompt: '',
            answerLines: 5,
          },
        ],
      };
    });
  };

  const removeActivity = (idx: number) => {
    setDraft((prev) => {
      if (!prev) return prev;
      return { ...prev, activities: prev.activities.filter((_, i) => i !== idx) };
    });
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    await onSave(draft, editId);
  };

  return (
    <Modal
      open={open}
      title={editId ? 'Ubah & Ekspor LKPD' : 'Generator LKPD Otomatis'}
      onClose={onClose}
      wide
    >
      <div className="space-y-4">
        <div className="no-print flex flex-wrap items-center justify-between gap-2 border-b border-slate-200 pb-3">
          <div className="flex items-center gap-1 rounded-md bg-slate-100 p-1">
            <button
              type="button"
              onClick={() => setMode('edit')}
              className={`inline-flex items-center gap-1.5 rounded px-3 py-1 text-xs font-medium ${
                mode === 'edit' ? 'bg-white text-slate-900 shadow-sm' : 'text-slate-600 hover:text-slate-900'
              }`}
            >
              <FileEdit className="h-3.5 w-3.5" /> Edit LKPD
            </button>
            <button
              type="button"
              onClick={() => setMode('preview')}
              className={`inline-flex items-center gap-1.5 rounded px-3 py-1 text-xs font-medium ${
                mode === 'preview' ? 'bg-white text-slate-900 shadow-sm' : 'text-slate-600 hover:text-slate-900'
              }`}
            >
              <Eye className="h-3.5 w-3.5" /> Pratinjau &amp; PDF
            </button>
          </div>
          <div className="flex flex-wrap items-center gap-2">
            <Button
              variant="secondary"
              size="sm"
              onClick={() => downloadLkpdAsPdf(draft, { subjectName, className })}
            >
              <Download className="h-3.5 w-3.5" /> Unduh PDF
            </Button>
            <Button
              variant="secondary"
              size="sm"
              onClick={() => {
                setMode('preview');
                setTimeout(() => window.print(), 150);
              }}
            >
              <Printer className="h-3.5 w-3.5" /> Cetak / PDF (LaTeX)
            </Button>
          </div>
        </div>

        {mode === 'edit' ? (
          <form onSubmit={(e) => void handleSubmit(e)} className="max-h-[68vh] space-y-4 overflow-y-auto pr-1">
            <Field label="Judul LKPD" required>
              <input
                className={inputCls}
                required
                maxLength={220}
                value={draft.title}
                onChange={(e) => setDraft({ ...draft, title: e.target.value })}
              />
            </Field>

            <div className="grid gap-3 sm:grid-cols-3">
              <Field label="Mata Pelajaran">
                <select
                  className={selectCls}
                  value={draft.subjectId || ''}
                  onChange={(e) => setDraft({ ...draft, subjectId: e.target.value })}
                >
                  <option value="">Umum</option>
                  {subjects.map((s) => (
                    <option key={s.id} value={s.id}>{s.name}</option>
                  ))}
                </select>
              </Field>
              <Field label="Kelas">
                <select
                  className={selectCls}
                  value={draft.classId || ''}
                  onChange={(e) => {
                    const cls = classes.find((c) => c.id === e.target.value);
                    setDraft({
                      ...draft,
                      classId: e.target.value,
                      phase: cls?.phase || draft.phase,
                    });
                  }}
                >
                  <option value="">Semua / Pilih</option>
                  {classes.map((c) => (
                    <option key={c.id} value={c.id}>{c.name}</option>
                  ))}
                </select>
              </Field>
              <Field label="Alokasi Waktu">
                <input
                  className={inputCls}
                  value={draft.timeAllocation || ''}
                  onChange={(e) => setDraft({ ...draft, timeAllocation: e.target.value })}
                />
              </Field>
              <Field label="Nama Sekolah">
                <input
                  className={inputCls}
                  value={draft.schoolName || ''}
                  onChange={(e) => setDraft({ ...draft, schoolName: e.target.value })}
                />
              </Field>
              <Field label="Guru Pengampu">
                <input
                  className={inputCls}
                  value={draft.teacherName || ''}
                  onChange={(e) => setDraft({ ...draft, teacherName: e.target.value })}
                />
              </Field>
              <Field label="Status">
                <select
                  className={selectCls}
                  value={draft.status}
                  onChange={(e) => setDraft({ ...draft, status: e.target.value as 'draft' | 'final' })}
                >
                  <option value="draft">Draf</option>
                  <option value="final">Final</option>
                </select>
              </Field>
            </div>

            <LatexField
              label="A. Tujuan Pembelajaran"
              required
              rows={3}
              compact
              value={draft.learningObjectives}
              onChange={(val) => setDraft({ ...draft, learningObjectives: val })}
            />

            <LatexField
              label="B. Petunjuk Belajar"
              required
              rows={4}
              compact
              value={draft.instructions}
              onChange={(val) => setDraft({ ...draft, instructions: val })}
            />

            <LatexField
              label="C. Ringkasan / Eksplorasi Materi"
              required
              rows={4}
              value={draft.materialSummary}
              onChange={(val) => setDraft({ ...draft, materialSummary: val })}
              hint="Mendukung pengetikan langsung kode LaTeX ($...$ atau $$...$$)."
            />

            <div className="space-y-3 rounded-lg border border-slate-200 bg-slate-50/70 p-3.5">
              <div className="flex items-center justify-between">
                <h4 className="text-xs font-semibold text-slate-900">
                  D. Aktivitas &amp; Soal LKPD ({draft.activities.length})
                </h4>
                <Button variant="secondary" size="sm" onClick={addActivity}>
                  <Plus className="h-3.5 w-3.5" /> Tambah Aktivitas
                </Button>
              </div>
              {draft.activities.map((act, idx) => (
                <div key={idx} className="space-y-2 rounded-md border border-slate-200 bg-white p-3">
                  <div className="flex flex-wrap items-center gap-2">
                    <input
                      className={`${inputCls} flex-1`}
                      value={act.title}
                      onChange={(e) => updateActivity(idx, { title: e.target.value })}
                      placeholder="Judul aktivitas"
                    />
                    <label className="flex items-center gap-1.5 text-[11px] text-slate-600">
                      Baris jawab:
                      <input
                        type="number"
                        min={2}
                        max={10}
                        className="w-14 rounded border border-slate-300 px-2 py-1 text-xs"
                        value={act.answerLines}
                        onChange={(e) =>
                          updateActivity(idx, { answerLines: Math.min(Math.max(Number(e.target.value) || 4, 2), 10) })
                        }
                      />
                    </label>
                    {draft.activities.length > 1 && (
                      <button
                        type="button"
                        onClick={() => removeActivity(idx)}
                        className="p-1 text-slate-400 hover:text-rose-700"
                        aria-label="Hapus aktivitas"
                      >
                        <Trash2 className="h-4 w-4" />
                      </button>
                    )}
                  </div>
                  <LatexField
                    label={`Instruksi / Soal Aktivitas ${idx + 1}`}
                    rows={3}
                    compact
                    value={act.prompt}
                    onChange={(val) => updateActivity(idx, { prompt: val })}
                  />
                </div>
              ))}
            </div>

            <LatexField
              label="E. Refleksi Peserta Didik"
              required
              rows={3}
              compact
              value={draft.reflectionPrompt}
              onChange={(val) => setDraft({ ...draft, reflectionPrompt: val })}
            />

            <Field label="Catatan Penilaian">
              <input
                className={inputCls}
                value={draft.assessmentNote || ''}
                onChange={(e) => setDraft({ ...draft, assessmentNote: e.target.value })}
              />
            </Field>

            <div className="flex justify-end gap-2 border-t border-slate-200 pt-3">
              <Button variant="secondary" onClick={onClose}>Batal</Button>
              <Button type="submit" disabled={saving}>
                <Save className="h-4 w-4" /> {saving ? 'Menyimpan...' : 'Simpan ke Arsip LKPD'}
              </Button>
            </div>
          </form>
        ) : (
          <div className="print-only-sheet max-h-[68vh] overflow-y-auto rounded-md border border-slate-300 bg-white p-8 text-slate-900 shadow-inner">
            <div className="border-y-2 border-[#0f1f3a] py-3 text-center">
              <p className="text-xs font-semibold uppercase tracking-wider text-[#0f1f3a]">
                {draft.schoolName || 'LEMBAR KERJA PESERTA DIDIK (LKPD)'}
              </p>
              <h2 className="mt-1 text-lg font-bold text-[#0f1f3a]">{draft.title}</h2>
            </div>

            <div className="mt-4 grid grid-cols-2 gap-x-6 gap-y-1.5 rounded border border-slate-300 bg-slate-50/70 p-3 text-xs">
              <div><strong>Mata Pelajaran:</strong> {subjectName}</div>
              <div><strong>Kelas / Fase:</strong> {className}{draft.phase ? ` / Fase ${draft.phase}` : ''}</div>
              <div><strong>Guru Pengampu:</strong> {draft.teacherName || '-'}</div>
              <div><strong>Alokasi Waktu:</strong> {draft.timeAllocation || '-'}</div>
              <div className="pt-1"><strong>Nama Siswa:</strong> ________________________</div>
              <div className="pt-1"><strong>No. Absen / Tgl:</strong> ______ / ______________</div>
            </div>

            {draft.mediaUrl && (
              <p className="mt-3 text-[11px] text-blue-700 break-all">
                <strong>Sumber Media:</strong> {draft.mediaTitle || draft.mediaUrl} — {draft.mediaUrl}
              </p>
            )}

            <section className="mt-5">
              <h3 className="bg-[#0f1f3a] px-3 py-1 text-xs font-semibold uppercase tracking-wide text-white">
                A. Tujuan Pembelajaran
              </h3>
              <div className="mt-2 text-xs leading-relaxed">
                <MathText text={draft.learningObjectives} />
              </div>
            </section>

            <section className="mt-4">
              <h3 className="bg-[#0f1f3a] px-3 py-1 text-xs font-semibold uppercase tracking-wide text-white">
                B. Petunjuk Belajar
              </h3>
              <div className="mt-2 text-xs leading-relaxed">
                <MathText text={draft.instructions} />
              </div>
            </section>

            <section className="mt-4">
              <h3 className="bg-[#0f1f3a] px-3 py-1 text-xs font-semibold uppercase tracking-wide text-white">
                C. Ringkasan Materi
              </h3>
              <div className="mt-2 text-xs leading-relaxed">
                <MathText text={draft.materialSummary} />
              </div>
            </section>

            <section className="mt-4 space-y-4">
              <h3 className="bg-[#0f1f3a] px-3 py-1 text-xs font-semibold uppercase tracking-wide text-white">
                D. Aktivitas &amp; Lembar Kerja
              </h3>
              {draft.activities.map((act, idx) => (
                <div key={idx} className="break-inside-avoid">
                  <p className="text-xs font-bold text-slate-900">{act.title}</p>
                  <div className="mt-1 text-xs leading-relaxed">
                    <MathText text={act.prompt} />
                  </div>
                  <div className="mt-2 space-y-5 pt-2">
                    {Array.from({ length: Math.min(Math.max(act.answerLines || 4, 2), 10) }).map((_, li) => (
                      <div key={li} className="border-b border-slate-300" />
                    ))}
                  </div>
                </div>
              ))}
            </section>

            <section className="mt-5 break-inside-avoid">
              <h3 className="bg-[#0f1f3a] px-3 py-1 text-xs font-semibold uppercase tracking-wide text-white">
                E. Refleksi Peserta Didik
              </h3>
              <div className="mt-2 text-xs leading-relaxed">
                <MathText text={draft.reflectionPrompt} />
              </div>
            </section>

            {draft.assessmentNote && (
              <p className="mt-4 border-t border-slate-200 pt-2 text-[11px] italic text-slate-600">
                Catatan Penilaian: {draft.assessmentNote}
              </p>
            )}
          </div>
        )}
      </div>
    </Modal>
  );
}
