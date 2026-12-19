import { useState } from 'react';
import { useQueryClient } from '@tanstack/react-query';
import { ArrowDown, ArrowUp, Database, Download, Pencil, Plus, Printer, Search, Trash2 } from 'lucide-react';
import {
  useAcademicYears,
  useCrudMutations,
  useCurriculumVersions,
  useLearningObjectives,
  useLearningOutcomes,
  useLearningPaths,
  useSubjects,
} from '../../hooks/useSchoolData.ts';
import { useToast } from '../../contexts/ToastContext.tsx';
import { importBskap2025Database } from '../../services/importBskapService.ts';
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

type Tab = 'cp' | 'tp' | 'atp';

export function CurriculumPage() {
  const [tab, setTab] = useState<Tab>('cp');
  const [search, setSearch] = useState('');
  const [filterSubject, setFilterSubject] = useState('');
  const { notify } = useToast();
  const qc = useQueryClient();
  const [importing, setImporting] = useState(false);

  const subjectsQ = useSubjects();
  const versionsQ = useCurriculumVersions();
  const yearsQ = useAcademicYears();
  const cpQ = useLearningOutcomes();
  const tpQ = useLearningObjectives();
  const atpQ = useLearningPaths();

  const cpMut = useCrudMutations('learning_outcomes', 'CP');
  const tpMut = useCrudMutations('learning_objectives', 'TP');
  const atpMut = useCrudMutations('learning_paths', 'ATP');

  const [modalOpen, setModalOpen] = useState(false);
  const [editId, setEditId] = useState<string | null>(null);
  const [form, setForm] = useState<Record<string, unknown>>({});
  const [confirmDel, setConfirmDel] = useState<{ kind: Tab; id: string; label: string } | null>(null);

  const subjectMap = new Map((subjectsQ.data ?? []).map((s) => [s.id, s.name]));
  const cpMap = new Map((cpQ.data ?? []).map((c) => [c.id, c]));
  const tpMap = new Map((tpQ.data ?? []).map((t) => [t.id, t]));

  const q = search.toLowerCase();
  const filteredCp = (cpQ.data ?? []).filter(
    (c) => (!filterSubject || c.subjectId === filterSubject) &&
      (!q || c.code.toLowerCase().includes(q) || c.element.toLowerCase().includes(q) || c.description.toLowerCase().includes(q))
  );
  const filteredTp = (tpQ.data ?? [])
    .filter(
      (t) => (!filterSubject || t.subjectId === filterSubject) &&
        (!q || t.code.toLowerCase().includes(q) || t.description.toLowerCase().includes(q))
    )
    .sort((a, b) => (a.sequenceOrder ?? 0) - (b.sequenceOrder ?? 0));
  const filteredAtp = (atpQ.data ?? []).filter(
    (a) => (!filterSubject || a.subjectId === filterSubject) &&
      (!q || a.title.toLowerCase().includes(q))
  );

  const openCreate = () => {
    setEditId(null);
    const firstSub = filterSubject || subjectsQ.data?.[0]?.id || '';
    if (tab === 'cp') {
      setForm({
        code: '',
        subjectId: firstSub,
        curriculumVersionId: versionsQ.data?.[0]?.id || '',
        phase: 'E',
        element: '',
        description: '',
        status: 'aktif',
      });
    } else if (tab === 'tp') {
      const firstCp = cpQ.data?.find((c) => !firstSub || c.subjectId === firstSub)?.id || cpQ.data?.[0]?.id || '';
      setForm({
        cpId: firstCp,
        subjectId: firstSub,
        code: '',
        phase: 'E',
        gradeLevel: '10',
        semester: 'Ganjil',
        description: '',
        jpAllocation: 4,
        sequenceOrder: (tpQ.data?.length ?? 0) + 1,
        status: 'aktif',
      });
    } else {
      setForm({
        subjectId: firstSub,
        academicYearId: yearsQ.data?.[0]?.id || '',
        phase: 'E',
        gradeLevel: '10',
        title: '',
        objectiveIds: [],
        notes: '',
        status: 'aktif',
      });
    }
    setModalOpen(true);
  };

  const handleSave = async (e: React.FormEvent) => {
    e.preventDefault();
    try {
      const payload = { ...form };
      if (tab === 'tp') {
        payload.jpAllocation = Number(payload.jpAllocation || 0);
        payload.sequenceOrder = Number(payload.sequenceOrder || 1);
      }
      const mut = tab === 'cp' ? cpMut : tab === 'tp' ? tpMut : atpMut;
      const label = String(payload.code || payload.title || '');
      if (editId) {
        await mut.update.mutateAsync({ id: editId, data: payload, detail: `Memperbarui ${tab.toUpperCase()} ${label}` });
        notify(`${tab.toUpperCase()} berhasil diperbarui.`);
      } else {
        await mut.create.mutateAsync({ data: payload, detail: `Menambah ${tab.toUpperCase()} ${label}` });
        notify(`${tab.toUpperCase()} berhasil ditambahkan.`);
      }
      setModalOpen(false);
    } catch (err) {
      notify(err instanceof Error ? err.message : 'Gagal menyimpan data.', 'error');
    }
  };

  const handleDelete = async () => {
    if (!confirmDel) return;
    try {
      const mut = confirmDel.kind === 'cp' ? cpMut : confirmDel.kind === 'tp' ? tpMut : atpMut;
      await mut.remove.mutateAsync({ id: confirmDel.id, detail: `Menghapus ${confirmDel.kind.toUpperCase()} ${confirmDel.label}` });
      notify('Data berhasil dihapus.');
      setConfirmDel(null);
    } catch (err) {
      notify(err instanceof Error ? err.message : 'Gagal menghapus data.', 'error');
    }
  };

  const handleExport = (format: 'pdf' | 'xlsx') => {
    if (tab === 'cp') {
      const cfg = {
        title: 'Dokumen Capaian Pembelajaran (CP)',
        subtitle: 'SIM-Pembelajaran — Perangkat Kurikulum',
        fileName: 'capaian-pembelajaran',
        columns: ['Kode', 'Mata Pelajaran', 'Fase', 'Elemen', 'Deskripsi', 'Status'],
        rows: filteredCp.map((c) => [c.code, subjectMap.get(c.subjectId) ?? '-', c.phase, c.element, c.description, c.status]),
      };
      if (format === 'pdf') exportToPdf(cfg);
      else exportToExcel(cfg);
    } else if (tab === 'tp') {
      const cfg = {
        title: 'Dokumen Tujuan Pembelajaran (TP)',
        subtitle: 'SIM-Pembelajaran — Perangkat Kurikulum',
        fileName: 'tujuan-pembelajaran',
        columns: ['Urut', 'Kode TP', 'Kode CP', 'Mata Pelajaran', 'Kelas/Sem', 'JP', 'Rumusan TP', 'Status'],
        rows: filteredTp.map((t) => [t.sequenceOrder ?? 0, t.code, cpMap.get(t.cpId)?.code ?? '-', subjectMap.get(t.subjectId) ?? '-', `${t.gradeLevel}/${t.semester ?? '-'}`, t.jpAllocation ?? 0, t.description, t.status]),
      };
      if (format === 'pdf') exportToPdf(cfg);
      else exportToExcel(cfg);
    } else {
      const cfg = {
        title: 'Dokumen Alur Tujuan Pembelajaran (ATP)',
        subtitle: 'SIM-Pembelajaran — Perangkat Kurikulum',
        fileName: 'alur-tujuan-pembelajaran',
        columns: ['Judul ATP', 'Mata Pelajaran', 'Fase/Kelas', 'Jumlah TP', 'Urutan TP', 'Status'],
        rows: filteredAtp.map((a) => [a.title, subjectMap.get(a.subjectId) ?? '-', `${a.phase}/${a.gradeLevel}`, a.objectiveIds.length, a.objectiveIds.map((id) => tpMap.get(id)?.code ?? id).join(' → '), a.status]),
      };
      if (format === 'pdf') exportToPdf(cfg);
      else exportToExcel(cfg);
    }
  };

  const selectedObjectiveIds = (form.objectiveIds as string[] | undefined) ?? [];
  const toggleObjective = (id: string) => {
    setForm((prev) => {
      const cur = (prev.objectiveIds as string[] | undefined) ?? [];
      return { ...prev, objectiveIds: cur.includes(id) ? cur.filter((x) => x !== id) : [...cur, id] };
    });
  };
  const moveObjective = (idx: number, dir: -1 | 1) => {
    setForm((prev) => {
      const arr = [...((prev.objectiveIds as string[] | undefined) ?? [])];
      const next = idx + dir;
      if (next < 0 || next >= arr.length) return prev;
      [arr[idx], arr[next]] = [arr[next], arr[idx]];
      return { ...prev, objectiveIds: arr };
    });
  };

  const handleImportBskap = async () => {
    setImporting(true);
    try {
      const res = await importBskap2025Database();
      await qc.invalidateQueries();
      notify(`Impor BSKAP 046/2025 selesai: ${res.inserted} data ditambahkan, ${res.skipped} sudah ada.`);
    } catch (err) {
      notify(err instanceof Error ? err.message : 'Gagal mengimpor database BSKAP 046/2025.', 'error');
    } finally {
      setImporting(false);
    }
  };

  return (
    <div className="space-y-5">
      <PageHeader
        title="CP, TP, dan ATP"
        subtitle="Kelola Capaian Pembelajaran, turunkan menjadi Tujuan Pembelajaran, dan susun Alur Tujuan Pembelajaran."
        actions={
          <>
            <Button variant="secondary" size="sm" onClick={() => void handleImportBskap()} disabled={importing}>
              <Database className="h-4 w-4" /> {importing ? 'Mengimpor...' : 'Impor BSKAP 2025'}
            </Button>
            <Button variant="secondary" size="sm" onClick={() => window.print()}>
              <Printer className="h-4 w-4" /> Cetak
            </Button>
            <Button variant="secondary" size="sm" onClick={() => handleExport('xlsx')}>
              <Download className="h-4 w-4" /> Excel
            </Button>
            <Button variant="secondary" size="sm" onClick={() => handleExport('pdf')}>
              <Download className="h-4 w-4" /> PDF
            </Button>
            <Button size="sm" onClick={openCreate}>
              <Plus className="h-4 w-4" /> Tambah {tab.toUpperCase()}
            </Button>
          </>
        }
      />

      {/* Controls */}
      <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
        <div className="flex items-center gap-1 rounded-lg bg-slate-100 p-1">
          {([
            ['cp', `Capaian Pembelajaran (${cpQ.data?.length ?? 0})`],
            ['tp', `Tujuan Pembelajaran (${tpQ.data?.length ?? 0})`],
            ['atp', `Alur TP (${atpQ.data?.length ?? 0})`],
          ] as Array<[Tab, string]>).map(([key, label]) => (
            <button
              key={key}
              type="button"
              onClick={() => setTab(key)}
              className={`rounded-md px-3 py-1.5 text-xs font-medium whitespace-nowrap transition-colors ${
                tab === key ? 'bg-white text-slate-900 shadow-sm' : 'text-slate-600 hover:text-slate-900'
              }`}
            >
              {label}
            </button>
          ))}
        </div>

        <div className="no-print flex flex-wrap items-center gap-2">
          <div className="relative">
            <Search className="pointer-events-none absolute top-2.5 left-2.5 h-4 w-4 text-slate-400" />
            <input
              type="search"
              placeholder="Cari kode atau uraian..."
              value={search}
              onChange={(e) => setSearch(e.target.value)}
              className="rounded-md border border-slate-300 bg-white py-1.5 pr-3 pl-8 text-sm focus:border-blue-600 focus:outline-none"
            />
          </div>
          <select
            value={filterSubject}
            onChange={(e) => setFilterSubject(e.target.value)}
            className="rounded-md border border-slate-300 bg-white px-3 py-1.5 text-sm focus:border-blue-600 focus:outline-none"
          >
            <option value="">Semua Mata Pelajaran</option>
            {(subjectsQ.data ?? []).map((s) => (
              <option key={s.id} value={s.id}>{s.name}</option>
            ))}
          </select>
        </div>
      </div>

      {/* Tables */}
      {cpQ.isLoading ? (
        <LoadingState />
      ) : tab === 'cp' ? (
        filteredCp.length === 0 ? (
          <EmptyState
            title="Belum ada Capaian Pembelajaran (CP)"
            description="Tambahkan CP berdasarkan mata pelajaran, fase, dan elemen kurikulum."
            action={<Button size="sm" onClick={openCreate}><Plus className="h-4 w-4" /> Tambah CP</Button>}
          />
        ) : (
          <Panel className="overflow-hidden">
            <div className="overflow-x-auto">
              <table className="w-full text-left text-sm">
                <thead className="border-b border-slate-200 bg-slate-50 text-xs text-slate-600">
                  <tr>
                    <th className="px-4 py-2.5">Kode</th>
                    <th className="px-4 py-2.5">Mapel &amp; Fase</th>
                    <th className="px-4 py-2.5">Elemen</th>
                    <th className="px-4 py-2.5">Uraian CP</th>
                    <th className="px-4 py-2.5">Status</th>
                    <th className="no-print px-4 py-2.5 text-right">Aksi</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-200">
                  {filteredCp.map((c) => (
                    <tr key={c.id} className="align-top hover:bg-slate-50">
                      <td className="px-4 py-3 font-mono text-xs font-medium text-slate-900 whitespace-nowrap">{c.code}</td>
                      <td className="px-4 py-3 whitespace-nowrap">
                        <div className="font-medium text-slate-900">{subjectMap.get(c.subjectId) ?? '-'}</div>
                        <div className="text-xs text-slate-500">Fase {c.phase}</div>
                      </td>
                      <td className="px-4 py-3 text-slate-700">{c.element}</td>
                      <td className="max-w-lg px-4 py-3 text-slate-600 leading-relaxed">{c.description}</td>
                      <td className="px-4 py-3"><StatusText status={c.status} /></td>
                      <td className="no-print px-4 py-3 text-right whitespace-nowrap">
                        <button type="button" onClick={() => { setEditId(c.id); setForm({ ...c }); setModalOpen(true); }} className="p-1 text-slate-500 hover:text-blue-700" aria-label="Edit CP"><Pencil className="h-4 w-4" /></button>
                        <button type="button" onClick={() => setConfirmDel({ kind: 'cp', id: c.id, label: c.code })} className="ml-1 p-1 text-slate-500 hover:text-rose-700" aria-label="Hapus CP"><Trash2 className="h-4 w-4" /></button>
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          </Panel>
        )
      ) : tab === 'tp' ? (
        filteredTp.length === 0 ? (
          <EmptyState
            title="Belum ada Tujuan Pembelajaran (TP)"
            description="Turunkan CP menjadi TP terukur lengkap dengan alokasi JP dan urutan penyajian."
            action={<Button size="sm" onClick={openCreate}><Plus className="h-4 w-4" /> Tambah TP</Button>}
          />
        ) : (
          <Panel className="overflow-hidden">
            <div className="overflow-x-auto">
              <table className="w-full text-left text-sm">
                <thead className="border-b border-slate-200 bg-slate-50 text-xs text-slate-600">
                  <tr>
                    <th className="px-4 py-2.5">Urut</th>
                    <th className="px-4 py-2.5">Kode TP</th>
                    <th className="px-4 py-2.5">Rujukan CP</th>
                    <th className="px-4 py-2.5">Rumusan TP</th>
                    <th className="px-4 py-2.5">Kelas/Sem</th>
                    <th className="px-4 py-2.5 text-right">JP</th>
                    <th className="px-4 py-2.5">Status</th>
                    <th className="no-print px-4 py-2.5 text-right">Aksi</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-200">
                  {filteredTp.map((t) => (
                    <tr key={t.id} className="align-top hover:bg-slate-50">
                      <td className="px-4 py-3 font-mono text-xs tabular-nums text-slate-500">{t.sequenceOrder ?? '-'}</td>
                      <td className="px-4 py-3 font-mono text-xs font-medium text-slate-900 whitespace-nowrap">{t.code}</td>
                      <td className="px-4 py-3 text-xs text-slate-600 whitespace-nowrap">
                        <span className="font-mono">{cpMap.get(t.cpId)?.code ?? '-'}</span>
                        <div className="text-slate-500">{subjectMap.get(t.subjectId) ?? '-'}</div>
                      </td>
                      <td className="max-w-lg px-4 py-3 text-slate-700 leading-relaxed">{t.description}</td>
                      <td className="px-4 py-3 text-xs text-slate-600 whitespace-nowrap">Kls {t.gradeLevel} · {t.semester ?? '-'}</td>
                      <td className="px-4 py-3 text-right font-mono tabular-nums">{t.jpAllocation ?? 0}</td>
                      <td className="px-4 py-3"><StatusText status={t.status} /></td>
                      <td className="no-print px-4 py-3 text-right whitespace-nowrap">
                        <button type="button" onClick={() => { setEditId(t.id); setForm({ ...t }); setModalOpen(true); }} className="p-1 text-slate-500 hover:text-blue-700" aria-label="Edit TP"><Pencil className="h-4 w-4" /></button>
                        <button type="button" onClick={() => setConfirmDel({ kind: 'tp', id: t.id, label: t.code })} className="ml-1 p-1 text-slate-500 hover:text-rose-700" aria-label="Hapus TP"><Trash2 className="h-4 w-4" /></button>
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          </Panel>
        )
      ) : filteredAtp.length === 0 ? (
        <EmptyState
          title="Belum ada Alur Tujuan Pembelajaran (ATP)"
          description="Susun urutan TP secara sistematis untuk menjadi dasar Prota, Prosem, dan Rencana Pembelajaran Mendalam."
          action={<Button size="sm" onClick={openCreate}><Plus className="h-4 w-4" /> Tambah ATP</Button>}
        />
      ) : (
        <div className="space-y-4">
          {filteredAtp.map((atp) => {
            const totalJp = atp.objectiveIds.reduce((sum, id) => sum + (tpMap.get(id)?.jpAllocation ?? 0), 0);
            return (
              <Panel key={atp.id} className="p-5">
                <div className="flex flex-col gap-3 sm:flex-row sm:items-start sm:justify-between">
                  <div>
                    <h3 className="text-base font-semibold text-slate-900">{atp.title}</h3>
                    <p className="mt-0.5 text-xs text-slate-500">
                      {subjectMap.get(atp.subjectId) ?? '-'} · Fase {atp.phase} · Kelas {atp.gradeLevel} ·{' '}
                      <span className="font-mono tabular-nums">{atp.objectiveIds.length} TP ({totalJp} JP)</span> ·{' '}
                      <StatusText status={atp.status} />
                    </p>
                  </div>
                  <div className="no-print flex items-center gap-1">
                    <button type="button" onClick={() => { setEditId(atp.id); setForm({ ...atp }); setModalOpen(true); }} className="p-1.5 text-slate-500 hover:text-blue-700" aria-label="Edit ATP"><Pencil className="h-4 w-4" /></button>
                    <button type="button" onClick={() => setConfirmDel({ kind: 'atp', id: atp.id, label: atp.title })} className="p-1.5 text-slate-500 hover:text-rose-700" aria-label="Hapus ATP"><Trash2 className="h-4 w-4" /></button>
                  </div>
                </div>
                {atp.notes && <p className="mt-2 text-sm text-slate-600">{atp.notes}</p>}
                <ol className="mt-4 divide-y divide-slate-200 border-t border-slate-200">
                  {atp.objectiveIds.map((oid, idx) => {
                    const tp = tpMap.get(oid);
                    return (
                      <li key={oid} className="flex items-start gap-3 py-2.5 text-sm">
                        <span className="font-mono text-xs font-medium text-blue-700 tabular-nums">{String(idx + 1).padStart(2, '0')}.</span>
                        <div className="flex-1">
                          <span className="font-mono text-xs font-medium text-slate-900">{tp?.code ?? oid}</span>
                          {tp && <span className="ml-2 text-slate-600">{tp.description}</span>}
                        </div>
                        <span className="font-mono text-xs text-slate-500 tabular-nums whitespace-nowrap">{tp?.jpAllocation ?? 0} JP</span>
                      </li>
                    );
                  })}
                </ol>
              </Panel>
            );
          })}
        </div>
      )}

      {/* Create / Edit Modal */}
      <Modal
        open={modalOpen}
        title={`${editId ? 'Ubah' : 'Tambah'} ${tab === 'cp' ? 'Capaian Pembelajaran' : tab === 'tp' ? 'Tujuan Pembelajaran' : 'Alur Tujuan Pembelajaran'}`}
        onClose={() => setModalOpen(false)}
        wide={tab === 'atp'}
      >
        <form onSubmit={(e) => void handleSave(e)} className="space-y-4">
          {tab === 'cp' && (
            <>
              <div className="grid gap-3 sm:grid-cols-2">
                <Field label="Kode CP" required><input className={inputCls} required placeholder="CP-INF-E-01" value={String(form.code ?? '')} onChange={(e) => setForm({ ...form, code: e.target.value })} /></Field>
                <Field label="Mata Pelajaran" required>
                  <select className={selectCls} required value={String(form.subjectId ?? '')} onChange={(e) => setForm({ ...form, subjectId: e.target.value })}>
                    <option value="">Pilih mata pelajaran</option>
                    {(subjectsQ.data ?? []).map((s) => <option key={s.id} value={s.id}>{s.name}</option>)}
                  </select>
                </Field>
                <Field label="Fase" required>
                  <select className={selectCls} value={String(form.phase ?? 'E')} onChange={(e) => setForm({ ...form, phase: e.target.value })}>
                    {['A', 'B', 'C', 'D', 'E', 'F'].map((p) => <option key={p} value={p}>Fase {p}</option>)}
                  </select>
                </Field>
                <Field label="Versi Kurikulum">
                  <select className={selectCls} value={String(form.curriculumVersionId ?? '')} onChange={(e) => setForm({ ...form, curriculumVersionId: e.target.value })}>
                    <option value="">Pilih versi</option>
                    {(versionsQ.data ?? []).map((v) => <option key={v.id} value={v.id}>{v.name}</option>)}
                  </select>
                </Field>
              </div>
              <Field label="Elemen" required><input className={inputCls} required value={String(form.element ?? '')} onChange={(e) => setForm({ ...form, element: e.target.value })} /></Field>
              <Field label="Uraian Capaian Pembelajaran" required><textarea className={textareaCls} required value={String(form.description ?? '')} onChange={(e) => setForm({ ...form, description: e.target.value })} /></Field>
              <Field label="Status">
                <select className={selectCls} value={String(form.status ?? 'aktif')} onChange={(e) => setForm({ ...form, status: e.target.value })}>
                  <option value="aktif">Aktif</option><option value="arsip">Arsip</option>
                </select>
              </Field>
            </>
          )}

          {tab === 'tp' && (
            <>
              <div className="grid gap-3 sm:grid-cols-2">
                <Field label="Kode TP" required><input className={inputCls} required placeholder="TP-10.1" value={String(form.code ?? '')} onChange={(e) => setForm({ ...form, code: e.target.value })} /></Field>
                <Field label="Mata Pelajaran" required>
                  <select className={selectCls} required value={String(form.subjectId ?? '')} onChange={(e) => setForm({ ...form, subjectId: e.target.value })}>
                    <option value="">Pilih mapel</option>
                    {(subjectsQ.data ?? []).map((s) => <option key={s.id} value={s.id}>{s.name}</option>)}
                  </select>
                </Field>
                <Field label="Rujukan CP" required>
                  <select className={selectCls} required value={String(form.cpId ?? '')} onChange={(e) => setForm({ ...form, cpId: e.target.value })}>
                    <option value="">Pilih CP</option>
                    {(cpQ.data ?? []).map((c) => <option key={c.id} value={c.id}>{c.code} — {c.element}</option>)}
                  </select>
                </Field>
                <Field label="Semester">
                  <select className={selectCls} value={String(form.semester ?? 'Ganjil')} onChange={(e) => setForm({ ...form, semester: e.target.value })}>
                    <option value="Ganjil">Ganjil</option><option value="Genap">Genap</option>
                  </select>
                </Field>
                <Field label="Fase" required>
                  <select className={selectCls} value={String(form.phase ?? 'E')} onChange={(e) => setForm({ ...form, phase: e.target.value })}>
                    {['A', 'B', 'C', 'D', 'E', 'F'].map((p) => <option key={p} value={p}>Fase {p}</option>)}
                  </select>
                </Field>
                <Field label="Kelas" required><input className={inputCls} required placeholder="10" value={String(form.gradeLevel ?? '')} onChange={(e) => setForm({ ...form, gradeLevel: e.target.value })} /></Field>
                <Field label="Alokasi JP"><input type="number" min={0} className={inputCls} value={String(form.jpAllocation ?? 4)} onChange={(e) => setForm({ ...form, jpAllocation: Number(e.target.value) })} /></Field>
                <Field label="Nomor Urut"><input type="number" min={1} className={inputCls} value={String(form.sequenceOrder ?? 1)} onChange={(e) => setForm({ ...form, sequenceOrder: Number(e.target.value) })} /></Field>
              </div>
              <Field label="Rumusan Tujuan Pembelajaran" required><textarea className={textareaCls} required value={String(form.description ?? '')} onChange={(e) => setForm({ ...form, description: e.target.value })} /></Field>
              <Field label="Status">
                <select className={selectCls} value={String(form.status ?? 'aktif')} onChange={(e) => setForm({ ...form, status: e.target.value })}>
                  <option value="aktif">Aktif</option><option value="arsip">Arsip</option>
                </select>
              </Field>
            </>
          )}

          {tab === 'atp' && (
            <>
              <Field label="Judul ATP" required><input className={inputCls} required value={String(form.title ?? '')} onChange={(e) => setForm({ ...form, title: e.target.value })} /></Field>
              <div className="grid gap-3 sm:grid-cols-4">
                <Field label="Mata Pelajaran" required>
                  <select className={selectCls} required value={String(form.subjectId ?? '')} onChange={(e) => setForm({ ...form, subjectId: e.target.value })}>
                    <option value="">Pilih mapel</option>
                    {(subjectsQ.data ?? []).map((s) => <option key={s.id} value={s.id}>{s.name}</option>)}
                  </select>
                </Field>
                <Field label="Fase" required>
                  <select className={selectCls} value={String(form.phase ?? 'E')} onChange={(e) => setForm({ ...form, phase: e.target.value })}>
                    {['A', 'B', 'C', 'D', 'E', 'F'].map((p) => <option key={p} value={p}>Fase {p}</option>)}
                  </select>
                </Field>
                <Field label="Kelas" required><input className={inputCls} required value={String(form.gradeLevel ?? '10')} onChange={(e) => setForm({ ...form, gradeLevel: e.target.value })} /></Field>
                <Field label="Status">
                  <select className={selectCls} value={String(form.status ?? 'aktif')} onChange={(e) => setForm({ ...form, status: e.target.value })}>
                    <option value="draft">Draf</option><option value="aktif">Aktif</option><option value="arsip">Arsip</option>
                  </select>
                </Field>
              </div>
              <div className="grid gap-4 lg:grid-cols-2">
                <div className="rounded-md border border-slate-200 p-3">
                  <p className="mb-2 text-xs font-semibold text-slate-700">Pilih TP yang Termasuk</p>
                  <div className="max-h-56 space-y-1.5 overflow-y-auto">
                    {(tpQ.data ?? []).map((tp) => (
                      <label key={tp.id} className="flex cursor-pointer items-start gap-2 rounded p-1.5 text-xs hover:bg-slate-50">
                        <input
                          type="checkbox"
                          className="mt-0.5"
                          checked={selectedObjectiveIds.includes(tp.id)}
                          onChange={() => toggleObjective(tp.id)}
                        />
                        <span><strong className="font-mono">{tp.code}</strong> — {tp.description}</span>
                      </label>
                    ))}
                  </div>
                </div>
                <div className="rounded-md border border-slate-200 p-3">
                  <p className="mb-2 text-xs font-semibold text-slate-700">Urutan Alur TP Terpilih ({selectedObjectiveIds.length})</p>
                  <div className="max-h-56 space-y-1.5 overflow-y-auto">
                    {selectedObjectiveIds.length === 0 ? (
                      <p className="text-xs text-slate-400">Centang TP dari panel kiri untuk menyusun urutan.</p>
                    ) : (
                      selectedObjectiveIds.map((oid, idx) => (
                        <div key={oid} className="flex items-center justify-between gap-2 rounded border border-slate-200 bg-slate-50 px-2.5 py-1.5 text-xs">
                          <span className="truncate"><strong className="font-mono">{idx + 1}. {tpMap.get(oid)?.code ?? oid}</strong></span>
                          <div className="flex items-center gap-0.5 shrink-0">
                            <button type="button" onClick={() => moveObjective(idx, -1)} className="p-0.5 text-slate-500 hover:text-slate-900" aria-label="Naikkan"><ArrowUp className="h-3.5 w-3.5" /></button>
                            <button type="button" onClick={() => moveObjective(idx, 1)} className="p-0.5 text-slate-500 hover:text-slate-900" aria-label="Turunkan"><ArrowDown className="h-3.5 w-3.5" /></button>
                          </div>
                        </div>
                      ))
                    )}
                  </div>
                </div>
              </div>
              <Field label="Catatan"><textarea className={textareaCls} value={String(form.notes ?? '')} onChange={(e) => setForm({ ...form, notes: e.target.value })} /></Field>
            </>
          )}

          <div className="flex justify-end gap-2 border-t border-slate-200 pt-4">
            <Button variant="secondary" onClick={() => setModalOpen(false)}>Batal</Button>
            <Button type="submit">Simpan</Button>
          </div>
        </form>
      </Modal>

      <ConfirmModal
        open={Boolean(confirmDel)}
        title="Konfirmasi Hapus"
        description={`Yakin ingin menghapus ${confirmDel?.kind.toUpperCase()} "${confirmDel?.label ?? ''}"?`}
        onConfirm={() => void handleDelete()}
        onCancel={() => setConfirmDel(null)}
      />
    </div>
  );
}
