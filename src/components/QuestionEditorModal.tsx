import { useEffect, useState } from 'react';
import { Plus, Save, Trash2 } from 'lucide-react';
import { Button, Field, Modal, inputCls, selectCls } from './ui/Primitives.tsx';
import { LatexField, MathText } from './MathText.tsx';
import {
  QUESTION_TYPES,
  QUESTION_TYPE_LABELS,
  createDefaultPayload,
  parseQuestionPayload,
} from '../utils/questionTextImport.ts';
import type {
  CategoryChoicePayload,
  ComplexChoicePayload,
  LearningObjective,
  MatchingPayload,
  MultipleChoicePayload,
  QuestionItem,
  QuestionPayload,
  QuestionType,
  ShortAnswerPayload,
  Subject,
} from '../types/index.ts';

export interface QuestionFormOutput {
  subjectId: string;
  objectiveId: string;
  topic: string;
  difficulty: 'mudah' | 'sedang' | 'sulit';
  type: QuestionType;
  stem: string;
  points: number;
  explanation: string;
  payloadJson: string;
}

export function QuestionEditorModal({
  open,
  initial,
  subjects,
  objectives,
  saving,
  onSave,
  onClose,
}: {
  open: boolean;
  initial: QuestionItem | null;
  subjects: Subject[];
  objectives: LearningObjective[];
  saving: boolean;
  onSave: (data: QuestionFormOutput, editId: string | null) => Promise<void>;
  onClose: () => void;
}) {
  const [subjectId, setSubjectId] = useState('');
  const [objectiveId, setObjectiveId] = useState('');
  const [topic, setTopic] = useState('');
  const [difficulty, setDifficulty] = useState<'mudah' | 'sedang' | 'sulit'>('sedang');
  const [type, setType] = useState<QuestionType>('pilihan_ganda');
  const [stem, setStem] = useState('');
  const [points, setPoints] = useState(10);
  const [explanation, setExplanation] = useState('');
  const [payload, setPayload] = useState<QuestionPayload>(() => createDefaultPayload('pilihan_ganda'));

  useEffect(() => {
    if (!open) return;
    if (initial) {
      setSubjectId(initial.subjectId || '');
      setObjectiveId(initial.objectiveId || '');
      setTopic(initial.topic || '');
      setDifficulty(initial.difficulty);
      setType(initial.type);
      setStem(initial.stem);
      setPoints(initial.points);
      setExplanation(initial.explanation || '');
      setPayload(parseQuestionPayload(initial.type, initial.payloadJson));
    } else {
      setSubjectId(subjects[0]?.id || '');
      setObjectiveId('');
      setTopic('');
      setDifficulty('sedang');
      setType('pilihan_ganda');
      setStem('');
      setPoints(10);
      setExplanation('');
      setPayload(createDefaultPayload('pilihan_ganda'));
    }
  }, [open, initial, subjects]);

  const handleTypeChange = (nextType: QuestionType) => {
    setType(nextType);
    setPayload(createDefaultPayload(nextType));
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    await onSave(
      {
        subjectId,
        objectiveId,
        topic: topic.trim(),
        difficulty,
        type,
        stem: stem.trim(),
        points: Math.max(Number(points || 0), 0),
        explanation: explanation.trim(),
        payloadJson: JSON.stringify(payload),
      },
      initial?.id ?? null
    );
  };

  const filteredObjectives = subjectId
    ? objectives.filter((o) => o.subjectId === subjectId)
    : objectives;

  return (
    <Modal
      open={open}
      title={initial ? 'Ubah Butir Soal' : 'Tambah Butir Soal (Mendukung LaTeX)'}
      onClose={onClose}
      wide
    >
      <form onSubmit={(e) => void handleSubmit(e)} className="max-h-[75vh] space-y-4 overflow-y-auto pr-1">
        <div className="grid gap-3 sm:grid-cols-3">
          <Field label="Jenis Soal" required>
            <select
              className={selectCls}
              value={type}
              onChange={(e) => handleTypeChange(e.target.value as QuestionType)}
            >
              {QUESTION_TYPES.map((t) => (
                <option key={t} value={t}>{QUESTION_TYPE_LABELS[t]}</option>
              ))}
            </select>
          </Field>
          <Field label="Kesulitan">
            <select
              className={selectCls}
              value={difficulty}
              onChange={(e) => setDifficulty(e.target.value as 'mudah' | 'sedang' | 'sulit')}
            >
              <option value="mudah">Mudah</option>
              <option value="sedang">Sedang</option>
              <option value="sulit">Sulit (HOTS)</option>
            </select>
          </Field>
          <Field label="Poin" required>
            <input
              type="number"
              min={1}
              max={1000}
              className={inputCls}
              value={points}
              onChange={(e) => setPoints(Number(e.target.value) || 1)}
            />
          </Field>
          <Field label="Mata Pelajaran">
            <select
              className={selectCls}
              value={subjectId}
              onChange={(e) => {
                setSubjectId(e.target.value);
                setObjectiveId('');
              }}
            >
              <option value="">Umum</option>
              {subjects.map((s) => (
                <option key={s.id} value={s.id}>{s.name}</option>
              ))}
            </select>
          </Field>
          <Field label="Tujuan Pembelajaran (opsional)">
            <select
              className={selectCls}
              value={objectiveId}
              onChange={(e) => setObjectiveId(e.target.value)}
            >
              <option value="">— Opsional —</option>
              {filteredObjectives.map((tp) => (
                <option key={tp.id} value={tp.id}>{tp.code}</option>
              ))}
            </select>
          </Field>
          <Field label="Topik / Materi">
            <input
              className={inputCls}
              placeholder="Misal: Limit Trigonometri"
              value={topic}
              onChange={(e) => setTopic(e.target.value)}
            />
          </Field>
        </div>

        <LatexField
          label="Teks Pertanyaan / Soal"
          required
          rows={3}
          value={stem}
          onChange={setStem}
          hint="Gunakan $...$ untuk rumus inline dan $$...$$ untuk rumus blok tengah."
        />

        {/* Dynamic answer editor per question type */}
        {type === 'pilihan_ganda' && (() => {
          const p = payload as MultipleChoicePayload;
          const opts = p.options ?? [];
          const nextKey = String.fromCharCode(65 + opts.length);
          return (
            <div className="space-y-2.5 rounded-lg border border-slate-200 bg-slate-50/70 p-3.5">
              <div className="flex items-center justify-between">
                <p className="text-xs font-semibold text-slate-900">Opsi Jawaban (Pilih 1 Kunci Benar)</p>
                {opts.length < 5 && (
                  <Button
                    variant="secondary"
                    size="sm"
                    onClick={() =>
                      setPayload({ ...p, options: [...opts, { key: nextKey, text: '' }] })
                    }
                  >
                    <Plus className="h-3.5 w-3.5" /> Tambah Opsi {nextKey}
                  </Button>
                )}
              </div>
              {opts.map((opt, idx) => (
                <div key={opt.key} className="space-y-1 rounded border border-slate-200 bg-white p-2.5">
                  <div className="flex items-center gap-2">
                    <label className="inline-flex cursor-pointer items-center gap-1.5 text-xs font-semibold text-blue-700">
                      <input
                        type="radio"
                        name="pg_correct"
                        checked={p.correctKey === opt.key}
                        onChange={() => setPayload({ ...p, correctKey: opt.key })}
                      />
                      {opt.key}
                    </label>
                    <input
                      className={`${inputCls} flex-1 font-mono text-xs`}
                      required
                      placeholder={`Isi opsi ${opt.key} (mendukung $...$)`}
                      value={opt.text}
                      onChange={(e) => {
                        const next = [...opts];
                        next[idx] = { ...opt, text: e.target.value };
                        setPayload({ ...p, options: next });
                      }}
                    />
                    {opts.length > 2 && (
                      <button
                        type="button"
                        onClick={() => {
                          const next = opts.filter((_, i) => i !== idx);
                          setPayload({
                            options: next,
                            correctKey: next.some((x) => x.key === p.correctKey) ? p.correctKey : next[0].key,
                          });
                        }}
                        className="p-1 text-slate-400 hover:text-rose-700"
                        aria-label="Hapus opsi"
                      >
                        <Trash2 className="h-4 w-4" />
                      </button>
                    )}
                  </div>
                  {/\$|\\\[|\\\(/.test(opt.text) && (
                    <div className="pl-10 text-xs text-slate-800">
                      <MathText text={opt.text} preserveNewlines={false} />
                    </div>
                  )}
                </div>
              ))}
            </div>
          );
        })()}

        {type === 'pilihan_ganda_kompleks' && (() => {
          const p = payload as ComplexChoicePayload;
          const opts = p.options ?? [];
          const nextKey = String.fromCharCode(65 + opts.length);
          const toggleCorrect = (k: string) => {
            const set = new Set(p.correctKeys ?? []);
            if (set.has(k)) set.delete(k);
            else set.add(k);
            setPayload({ ...p, correctKeys: Array.from(set).sort() });
          };
          return (
            <div className="space-y-2.5 rounded-lg border border-slate-200 bg-slate-50/70 p-3.5">
              <div className="flex items-center justify-between">
                <p className="text-xs font-semibold text-slate-900">
                  Opsi Jawaban (Centang Semua Kunci yang Benar)
                </p>
                {opts.length < 5 && (
                  <Button
                    variant="secondary"
                    size="sm"
                    onClick={() =>
                      setPayload({ ...p, options: [...opts, { key: nextKey, text: '' }] })
                    }
                  >
                    <Plus className="h-3.5 w-3.5" /> Tambah Opsi {nextKey}
                  </Button>
                )}
              </div>
              {opts.map((opt, idx) => (
                <div key={opt.key} className="space-y-1 rounded border border-slate-200 bg-white p-2.5">
                  <div className="flex items-center gap-2">
                    <label className="inline-flex cursor-pointer items-center gap-1.5 text-xs font-semibold text-blue-700">
                      <input
                        type="checkbox"
                        checked={(p.correctKeys ?? []).includes(opt.key)}
                        onChange={() => toggleCorrect(opt.key)}
                      />
                      {opt.key}
                    </label>
                    <input
                      className={`${inputCls} flex-1 font-mono text-xs`}
                      required
                      placeholder={`Isi opsi ${opt.key} (mendukung $...$)`}
                      value={opt.text}
                      onChange={(e) => {
                        const next = [...opts];
                        next[idx] = { ...opt, text: e.target.value };
                        setPayload({ ...p, options: next });
                      }}
                    />
                    {opts.length > 2 && (
                      <button
                        type="button"
                        onClick={() => {
                          const next = opts.filter((_, i) => i !== idx);
                          setPayload({
                            options: next,
                            correctKeys: (p.correctKeys ?? []).filter((k) => next.some((x) => x.key === k)),
                          });
                        }}
                        className="p-1 text-slate-400 hover:text-rose-700"
                        aria-label="Hapus opsi"
                      >
                        <Trash2 className="h-4 w-4" />
                      </button>
                    )}
                  </div>
                  {/\$|\\\[|\\\(/.test(opt.text) && (
                    <div className="pl-10 text-xs text-slate-800">
                      <MathText text={opt.text} preserveNewlines={false} />
                    </div>
                  )}
                </div>
              ))}
            </div>
          );
        })()}

        {type === 'isian_singkat' && (() => {
          const p = payload as ShortAnswerPayload;
          return (
            <div className="space-y-2.5 rounded-lg border border-slate-200 bg-slate-50/70 p-3.5">
              <Field
                label="Jawaban yang Diterima (pisahkan alternatif dengan tanda |)"
                required
                hint="Contoh: 8 | delapan | $2^3$"
              >
                <input
                  className={`${inputCls} font-mono text-xs`}
                  required
                  value={(p.acceptedAnswers ?? []).join(' | ')}
                  onChange={(e) =>
                    setPayload({
                      ...p,
                      acceptedAnswers: e.target.value.split('|').map((s) => s.trim()),
                    })
                  }
                />
              </Field>
              <label className="inline-flex cursor-pointer items-center gap-2 text-xs text-slate-700">
                <input
                  type="checkbox"
                  checked={Boolean(p.caseSensitive)}
                  onChange={(e) => setPayload({ ...p, caseSensitive: e.target.checked })}
                />
                Bedakan huruf besar / kecil
              </label>
            </div>
          );
        })()}

        {type === 'pilihan_kategori' && (() => {
          const p = payload as CategoryChoicePayload;
          const categories = p.categories ?? ['Benar', 'Salah'];
          const statements = p.statements ?? [];
          return (
            <div className="space-y-3 rounded-lg border border-slate-200 bg-slate-50/70 p-3.5">
              <Field
                label="Label Kategori (pisahkan dengan |)"
                hint="Contoh: Benar | Salah  atau  Sesuai | Tidak Sesuai"
              >
                <input
                  className={inputCls}
                  value={categories.join(' | ')}
                  onChange={(e) => {
                    const nextCats = e.target.value.split('|').map((s) => s.trim()).filter(Boolean);
                    setPayload({
                      ...p,
                      categories: nextCats.length > 0 ? nextCats : ['Benar', 'Salah'],
                    });
                  }}
                />
              </Field>
              <div className="flex items-center justify-between">
                <p className="text-xs font-semibold text-slate-900">Daftar Pernyataan</p>
                <Button
                  variant="secondary"
                  size="sm"
                  onClick={() =>
                    setPayload({
                      ...p,
                      statements: [
                        ...statements,
                        { id: `st_${Date.now()}`, text: '', correctCategory: categories[0] || 'Benar' },
                      ],
                    })
                  }
                >
                  <Plus className="h-3.5 w-3.5" /> Tambah Pernyataan
                </Button>
              </div>
              {statements.map((st, idx) => (
                <div key={st.id} className="space-y-1 rounded border border-slate-200 bg-white p-2.5">
                  <div className="flex flex-wrap items-center gap-2">
                    <input
                      className={`${inputCls} flex-1 min-w-[200px] font-mono text-xs`}
                      required
                      placeholder={`Pernyataan ${idx + 1} (mendukung $...$)`}
                      value={st.text}
                      onChange={(e) => {
                        const next = [...statements];
                        next[idx] = { ...st, text: e.target.value };
                        setPayload({ ...p, statements: next });
                      }}
                    />
                    <select
                      className="rounded-md border border-slate-300 bg-white px-2.5 py-1.5 text-xs focus:border-blue-600 focus:outline-none"
                      value={st.correctCategory}
                      onChange={(e) => {
                        const next = [...statements];
                        next[idx] = { ...st, correctCategory: e.target.value };
                        setPayload({ ...p, statements: next });
                      }}
                    >
                      {categories.map((cat) => (
                        <option key={cat} value={cat}>{cat}</option>
                      ))}
                    </select>
                    {statements.length > 1 && (
                      <button
                        type="button"
                        onClick={() =>
                          setPayload({ ...p, statements: statements.filter((_, i) => i !== idx) })
                        }
                        className="p-1 text-slate-400 hover:text-rose-700"
                        aria-label="Hapus pernyataan"
                      >
                        <Trash2 className="h-4 w-4" />
                      </button>
                    )}
                  </div>
                  {/\$|\\\[|\\\(/.test(st.text) && (
                    <div className="text-xs text-slate-800">
                      <MathText text={st.text} preserveNewlines={false} />
                    </div>
                  )}
                </div>
              ))}
            </div>
          );
        })()}

        {type === 'menjodohkan' && (() => {
          const p = payload as MatchingPayload;
          const pairs = p.pairs ?? [];
          return (
            <div className="space-y-2.5 rounded-lg border border-slate-200 bg-slate-50/70 p-3.5">
              <div className="flex items-center justify-between">
                <p className="text-xs font-semibold text-slate-900">Pasangan Premis ↔ Jawaban</p>
                <Button
                  variant="secondary"
                  size="sm"
                  onClick={() =>
                    setPayload({
                      ...p,
                      pairs: [...pairs, { id: `p_${Date.now()}`, premise: '', response: '' }],
                    })
                  }
                >
                  <Plus className="h-3.5 w-3.5" /> Tambah Pasangan
                </Button>
              </div>
              {pairs.map((pair, idx) => (
                <div key={pair.id} className="space-y-1 rounded border border-slate-200 bg-white p-2.5">
                  <div className="grid gap-2 sm:grid-cols-[1fr_auto_1fr_auto] sm:items-center">
                    <input
                      className={`${inputCls} font-mono text-xs`}
                      required
                      placeholder={`Premis kiri ${idx + 1} ($...$)`}
                      value={pair.premise}
                      onChange={(e) => {
                        const next = [...pairs];
                        next[idx] = { ...pair, premise: e.target.value };
                        setPayload({ ...p, pairs: next });
                      }}
                    />
                    <span className="hidden text-center text-xs text-slate-400 sm:inline">↔</span>
                    <input
                      className={`${inputCls} font-mono text-xs`}
                      required
                      placeholder={`Pasangan kanan ${idx + 1} ($...$)`}
                      value={pair.response}
                      onChange={(e) => {
                        const next = [...pairs];
                        next[idx] = { ...pair, response: e.target.value };
                        setPayload({ ...p, pairs: next });
                      }}
                    />
                    {pairs.length > 2 && (
                      <button
                        type="button"
                        onClick={() =>
                          setPayload({ ...p, pairs: pairs.filter((_, i) => i !== idx) })
                        }
                        className="p-1 text-slate-400 hover:text-rose-700"
                        aria-label="Hapus pasangan"
                      >
                        <Trash2 className="h-4 w-4" />
                      </button>
                    )}
                  </div>
                  {(/\$|\\\[|\\\(/.test(pair.premise) || /\$|\\\[|\\\(/.test(pair.response)) && (
                    <div className="flex flex-wrap items-center gap-2 text-xs text-slate-800">
                      <MathText text={pair.premise} preserveNewlines={false} />
                      <span className="text-slate-400">↔</span>
                      <MathText text={pair.response} preserveNewlines={false} />
                    </div>
                  )}
                </div>
              ))}
            </div>
          );
        })()}

        <LatexField
          label="Pembahasan / Kunci Penjelasan (opsional)"
          rows={2}
          compact
          value={explanation}
          onChange={setExplanation}
        />

        <div className="flex justify-end gap-2 border-t border-slate-200 pt-3">
          <Button variant="secondary" onClick={onClose}>Batal</Button>
          <Button type="submit" disabled={saving}>
            <Save className="h-4 w-4" /> {saving ? 'Menyimpan...' : 'Simpan Soal'}
          </Button>
        </div>
      </form>
    </Modal>
  );
}
