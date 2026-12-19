import { useState } from 'react';
import { Link } from 'react-router-dom';
import { useQueryClient } from '@tanstack/react-query';
import { CalendarCheck2, Download, FolderOpen, Image as ImageIcon, Pencil, Plus, Trash2 } from 'lucide-react';
import {
  useAcademicYears,
  useAnnualPrograms,
  useCalendarEvents,
  useClasses,
  useCrudMutations,
  useLearningObjectives,
  useSemesterPrograms,
  useSubjects,
} from '../../hooks/useSchoolData.ts';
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
  inputCls,
  selectCls,
  textareaCls,
} from '../../components/ui/Primitives.tsx';
import { exportToExcel, exportToPdf } from '../../utils/export.ts';
import { MONTHS_GANJIL, MONTHS_GENAP, formatDateIndo } from '../../utils/format.ts';
import { syncKaldikSman10ToFirestore } from '../../services/kaldikSyncService.ts';
import {
  KALDIK_SMAN10_EVENTS,
  KALDIK_SMAN10_IMAGE_URL,
  KALDIK_SMAN10_META,
  KALDIK_SMAN10_MONTHS,
} from '../../data/kaldikSman10Data.ts';
import type { SemesterAllocation } from '../../types/index.ts';

type Tab = 'kaldik' | 'prota' | 'prosem';

export function AcademicProgramPage() {
  const [tab, setTab] = useState<Tab>('kaldik');
  const { notify } = useToast();
  const qc = useQueryClient();
  const [syncingKaldik, setSyncingKaldik] = useState(false);
  const [showKaldikImage, setShowKaldikImage] = useState(false);

  const yearsQ = useAcademicYears();
  const subjectsQ = useSubjects();
  const classesQ = useClasses();
  const tpQ = useLearningObjectives();
  const eventsQ = useCalendarEvents();
  const protaQ = useAnnualPrograms();
  const prosemQ = useSemesterPrograms();

  const evMut = useCrudMutations('calendar_events', 'Kaldik');
  const protaMut = useCrudMutations('annual_programs', 'Prota');
  const prosemMut = useCrudMutations('semester_programs', 'Prosem');

  const [modalOpen, setModalOpen] = useState(false);
  const [editId, setEditId] = useState<string | null>(null);
  const [form, setForm] = useState<Record<string, unknown>>({});
  const [allocations, setAllocations] = useState<SemesterAllocation[]>([]);
  const [confirmDel, setConfirmDel] = useState<{ kind: Tab; id: string; label: string } | null>(null);

  const subjectMap = new Map((subjectsQ.data ?? []).map((s) => [s.id, s.name]));
  const classMap = new Map((classesQ.data ?? []).map((c) => [c.id, c.name]));
  const tpMap = new Map((tpQ.data ?? []).map((t) => [t.id, t]));

  const eventLabel: Record<string, string> = {
    efektif: 'Hari Efektif',
    libur: 'Hari Libur',
    kegiatan: 'Kegiatan Sekolah',
    ujian: 'Asesmen / Ujian',
  };

  const openCreate = () => {
    setEditId(null);
    if (tab === 'kaldik') {
      setForm({
        academicYearId: yearsQ.data?.[0]?.id || '',
        semester: 'Ganjil',
        title: '',
        eventType: 'efektif',
        startDate: '2026-07-13',
        endDate: '2026-07-13',
        isEffectiveDay: true,
        description: '',
      });
    } else if (tab === 'prota') {
      setForm({
        academicYearId: yearsQ.data?.[0]?.id || '',
        subjectId: subjectsQ.data?.[0]?.id || '',
        classId: classesQ.data?.[0]?.id || '',
        title: '',
        totalJp: 0,
        objectiveIds: [],
        notes: '',
      });
    } else {
      setForm({
        annualProgramId: protaQ.data?.[0]?.id || '',
        subjectId: subjectsQ.data?.[0]?.id || '',
        classId: classesQ.data?.[0]?.id || '',
        semester: 'Ganjil',
        title: '',
        totalJp: 0,
      });
      setAllocations(
        (tpQ.data ?? []).slice(0, 3).map((t) => ({
          objectiveId: t.id,
          jp: t.jpAllocation ?? 4,
          month: 'Juli',
          weeks: 'M1–M2',
        }))
      );
    }
    setModalOpen(true);
  };

  const handleSave = async (e: React.FormEvent) => {
    e.preventDefault();
    try {
      if (tab === 'kaldik') {
        const payload = { ...form };
        if (editId) {
          await evMut.update.mutateAsync({ id: editId, data: payload, detail: `Ubah agenda kaldik ${String(payload.title)}` });
        } else {
          await evMut.create.mutateAsync({ data: payload, detail: `Tambah agenda kaldik ${String(payload.title)}` });
        }
      } else if (tab === 'prota') {
        const ids = (form.objectiveIds as string[] | undefined) ?? [];
        const totalJp = ids.reduce((s, id) => s + (tpMap.get(id)?.jpAllocation ?? 0), 0);
        const payload: Record<string, unknown> = { ...form, objectiveIds: ids, totalJp };
        if (editId) {
          await protaMut.update.mutateAsync({ id: editId, data: payload, detail: `Ubah Prota ${String(payload.title ?? '')}` });
        } else {
          await protaMut.create.mutateAsync({ data: payload, detail: `Tambah Prota ${String(payload.title ?? '')}` });
        }
      } else {
        const totalJp = allocations.reduce((s, a) => s + Number(a.jp || 0), 0);
        const payload: Record<string, unknown> = { ...form, allocations, totalJp };
        if (editId) {
          await prosemMut.update.mutateAsync({ id: editId, data: payload, detail: `Ubah Prosem ${String(payload.title ?? '')}` });
        } else {
          await prosemMut.create.mutateAsync({ data: payload, detail: `Tambah Prosem ${String(payload.title ?? '')}` });
        }
      }
      notify('Data berhasil disimpan.');
      setModalOpen(false);
    } catch (err) {
      notify(err instanceof Error ? err.message : 'Gagal menyimpan data.', 'error');
    }
  };

  const handleDelete = async () => {
    if (!confirmDel) return;
    try {
      const mut = confirmDel.kind === 'kaldik' ? evMut : confirmDel.kind === 'prota' ? protaMut : prosemMut;
      await mut.remove.mutateAsync({ id: confirmDel.id, detail: `Menghapus ${confirmDel.label}` });
      notify('Data berhasil dihapus.');
      setConfirmDel(null);
    } catch (err) {
      notify(err instanceof Error ? err.message : 'Gagal menghapus data.', 'error');
    }
  };

  const handleExport = (format: 'pdf' | 'xlsx') => {
    const cfg =
      tab === 'kaldik'
        ? {
            title: 'Kalender Pendidikan (Kaldik)',
            fileName: 'kalender-pendidikan',
            columns: ['Kegiatan', 'Jenis', 'Semester', 'Mulai', 'Selesai', 'Efektif'],
            rows: (eventsQ.data ?? []).map((e) => [e.title, eventLabel[e.eventType], e.semester ?? '-', e.startDate, e.endDate, e.isEffectiveDay ? 'Ya' : 'Tidak']),
          }
        : tab === 'prota'
        ? {
            title: 'Program Tahunan (Prota)',
            fileName: 'program-tahunan',
            columns: ['Judul', 'Mata Pelajaran', 'Kelas', 'Jumlah TP', 'Total JP'],
            rows: (protaQ.data ?? []).map((p) => [p.title, subjectMap.get(p.subjectId) ?? '-', classMap.get(p.classId) ?? '-', p.objectiveIds.length, p.totalJp]),
          }
        : {
            title: 'Program Semester (Prosem)',
            fileName: 'program-semester',
            columns: ['Judul', 'Mata Pelajaran', 'Kelas', 'Semester', 'Total JP'],
            rows: (prosemQ.data ?? []).map((p) => [p.title, subjectMap.get(p.subjectId) ?? '-', classMap.get(p.classId) ?? '-', p.semester, p.totalJp]),
          };
    if (format === 'pdf') exportToPdf(cfg);
    else exportToExcel(cfg);
  };

  const handleSyncKaldikSman10 = async () => {
    setSyncingKaldik(true);
    try {
      const res = await syncKaldikSman10ToFirestore();
      await Promise.all([
        qc.invalidateQueries({ queryKey: ['academic_years'] }),
        qc.invalidateQueries({ queryKey: ['semesters'] }),
        qc.invalidateQueries({ queryKey: ['calendar_events'] }),
        qc.invalidateQueries({ queryKey: ['activity_logs'] }),
      ]);
      notify(
        `Kaldik SMAN 10 Samarinda 2026–2027 tersinkron (${res.insertedEvents} agenda baru, ${res.updatedEvents} diperbarui).`
      );
    } catch (err) {
      notify(err instanceof Error ? err.message : 'Gagal menyinkronkan Kaldik SMAN 10 Samarinda.', 'error');
    } finally {
      setSyncingKaldik(false);
    }
  };

  const effectiveCount = (eventsQ.data ?? []).filter((e) => e.isEffectiveDay).length;
  const nonEffectiveCount = (eventsQ.data ?? []).filter((e) => !e.isEffectiveDay).length;
  const monthsForForm = form.semester === 'Genap' ? MONTHS_GENAP : MONTHS_GANJIL;

  return (
    <div className="space-y-5">
      <PageHeader
        title="Kaldik, Prota, dan Prosem"
        subtitle="Kelola Kalender Pendidikan dan turunkan alokasi TP menjadi Program Tahunan serta Program Semester."
        actions={
          <>
            <Button variant="secondary" size="sm" onClick={() => handleExport('xlsx')}><Download className="h-4 w-4" /> Excel</Button>
            <Button variant="secondary" size="sm" onClick={() => handleExport('pdf')}><Download className="h-4 w-4" /> PDF</Button>
            <Button size="sm" onClick={openCreate}><Plus className="h-4 w-4" /> Tambah {tab.toUpperCase()}</Button>
          </>
        }
      />

      <div className="flex flex-wrap items-center justify-between gap-3">
        <div className="flex items-center gap-1 rounded-lg bg-slate-100 p-1">
          {([
            ['kaldik', `Kaldik (${eventsQ.data?.length ?? 0})`],
            ['prota', `Prota (${protaQ.data?.length ?? 0})`],
            ['prosem', `Prosem (${prosemQ.data?.length ?? 0})`],
          ] as Array<[Tab, string]>).map(([k, l]) => (
            <button
              key={k}
              type="button"
              onClick={() => setTab(k)}
              className={`rounded-md px-3 py-1.5 text-xs font-medium whitespace-nowrap ${tab === k ? 'bg-white text-slate-900 shadow-sm' : 'text-slate-600 hover:text-slate-900'}`}
            >
              {l}
            </button>
          ))}
        </div>
        {tab === 'kaldik' && (
          <div className="text-xs text-slate-600 tabular-nums">
            <span className="font-medium text-emerald-700">{effectiveCount} agenda efektif</span>
            <span className="mx-2 text-slate-300">·</span>
            <span className="font-medium text-amber-700">{nonEffectiveCount} libur/non-efektif</span>
          </div>
        )}
      </div>

      {/* Official Kaldik SMAN 10 Samarinda 2026-2027 Sync Card */}
      {tab === 'kaldik' && (
        <Panel className="border-blue-200 bg-blue-50/40 p-4">
          <div className="flex flex-wrap items-start justify-between gap-3">
            <div>
              <h3 className="text-sm font-semibold text-slate-900">
                Kalender Pendidikan Resmi — {KALDIK_SMAN10_META.schoolName} (TA {KALDIK_SMAN10_META.academicYearLabel})
              </h3>
              <p className="mt-0.5 text-xs text-slate-600">
                Ganjil: <strong>{KALDIK_SMAN10_META.effectiveDaysGanjil} hari / {KALDIK_SMAN10_META.effectiveWeeksGanjil} minggu efektif</strong>
                {' · '}
                Genap: <strong>{KALDIK_SMAN10_META.effectiveDaysGenap} hari / {KALDIK_SMAN10_META.effectiveWeeksGenap} minggu efektif</strong>
                {' · '}
                Total: <strong>{KALDIK_SMAN10_META.totalEffectiveDays} hari / {KALDIK_SMAN10_META.totalEffectiveWeeks} minggu efektif</strong>
                {' · '}({KALDIK_SMAN10_EVENTS.length} agenda dari lampiran resmi)
              </p>
              <p className="mt-0.5 text-[11px] text-slate-500">
                Kepala Sekolah: {KALDIK_SMAN10_META.principalName} (NIP {KALDIK_SMAN10_META.principalNip})
              </p>
            </div>
            <div className="flex flex-wrap items-center gap-2">
              <Button variant="secondary" size="sm" onClick={() => setShowKaldikImage(true)}>
                <ImageIcon className="h-3.5 w-3.5" /> Lihat Gambar Kaldik
              </Button>
              <Link
                to="/drive"
                className="inline-flex items-center gap-1.5 rounded-md border border-slate-300 bg-white px-3 py-1.5 text-xs font-medium text-slate-700 hover:bg-slate-50"
              >
                <FolderOpen className="h-3.5 w-3.5" /> Cek Berkas Drive
              </Link>
              <Button size="sm" disabled={syncingKaldik} onClick={() => void handleSyncKaldikSman10()}>
                <CalendarCheck2 className="h-3.5 w-3.5" />
                {syncingKaldik ? 'Menyinkronkan...' : 'Sinkronkan ke Kaldik'}
              </Button>
            </div>
          </div>

          <div className="mt-3 overflow-x-auto rounded-md border border-slate-200 bg-white">
            <table className="w-full text-left text-xs">
              <thead className="border-b border-slate-200 bg-slate-50 text-slate-600">
                <tr>
                  <th className="px-3 py-1.5">Semester</th>
                  <th className="px-3 py-1.5">Bulan</th>
                  <th className="px-3 py-1.5 text-right">Hari Efektif</th>
                  <th className="px-3 py-1.5 text-right">Minggu</th>
                  <th className="px-3 py-1.5">Agenda Utama</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100">
                {KALDIK_SMAN10_MONTHS.map((m) => (
                  <tr key={`${m.month}-${m.year}`} className="hover:bg-slate-50">
                    <td className="px-3 py-1.5 text-slate-600">{m.semester}</td>
                    <td className="px-3 py-1.5 font-medium text-slate-900 whitespace-nowrap">{m.month} {m.year}</td>
                    <td className="px-3 py-1.5 text-right font-mono tabular-nums">{m.effectiveDays}</td>
                    <td className="px-3 py-1.5 text-right font-mono tabular-nums">{m.effectiveWeeks}</td>
                    <td className="px-3 py-1.5 text-slate-600">{m.highlights}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </Panel>
      )}

      {eventsQ.isLoading ? (
        <LoadingState />
      ) : tab === 'kaldik' ? (
        (eventsQ.data?.length ?? 0) === 0 ? (
          <EmptyState title="Belum ada agenda Kaldik" description="Klik tombol Sinkronkan ke Kaldik di atas untuk memuat seluruh agenda resmi SMA Negeri 10 Samarinda 2026–2027, atau tambahkan manual." action={<Button size="sm" onClick={openCreate}><Plus className="h-4 w-4" /> Tambah Agenda</Button>} />
        ) : (
          <Panel className="overflow-hidden">
            <div className="overflow-x-auto">
              <table className="w-full text-left text-sm">
                <thead className="border-b border-slate-200 bg-slate-50 text-xs text-slate-600">
                  <tr><th className="px-4 py-2.5">Tanggal</th><th className="px-4 py-2.5">Kegiatan</th><th className="px-4 py-2.5">Kategori</th><th className="px-4 py-2.5">Semester</th><th className="px-4 py-2.5">Hari Efektif</th><th className="px-4 py-2.5 text-right">Aksi</th></tr>
                </thead>
                <tbody className="divide-y divide-slate-200">
                  {(eventsQ.data ?? []).sort((a, b) => a.startDate.localeCompare(b.startDate)).map((ev) => (
                    <tr key={ev.id} className="hover:bg-slate-50">
                      <td className="px-4 py-2.5 font-mono text-xs tabular-nums text-slate-600 whitespace-nowrap">
                        {formatDateIndo(ev.startDate)}{ev.endDate !== ev.startDate ? ` – ${formatDateIndo(ev.endDate)}` : ''}
                      </td>
                      <td className="px-4 py-2.5">
                        <div className="font-medium text-slate-900">{ev.title}</div>
                        {ev.description && <div className="text-xs text-slate-500">{ev.description}</div>}
                      </td>
                      <td className="px-4 py-2.5 text-xs font-medium text-slate-700">{eventLabel[ev.eventType]}</td>
                      <td className="px-4 py-2.5 text-xs text-slate-600">{ev.semester ?? '-'}</td>
                      <td className="px-4 py-2.5 text-xs font-medium">
                        {ev.isEffectiveDay ? <span className="text-emerald-700">Efektif</span> : <span className="text-rose-700">Non-Efektif</span>}
                      </td>
                      <td className="px-4 py-2.5 text-right whitespace-nowrap">
                        <button type="button" onClick={() => { setEditId(ev.id); setForm({ ...ev }); setModalOpen(true); }} className="p-1 text-slate-500 hover:text-blue-700" aria-label="Edit"><Pencil className="h-4 w-4" /></button>
                        <button type="button" onClick={() => setConfirmDel({ kind: 'kaldik', id: ev.id, label: ev.title })} className="ml-1 p-1 text-slate-500 hover:text-rose-700" aria-label="Hapus"><Trash2 className="h-4 w-4" /></button>
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          </Panel>
        )
      ) : tab === 'prota' ? (
        (protaQ.data?.length ?? 0) === 0 ? (
          <EmptyState title="Belum ada Program Tahunan (Prota)" description="Alokasikan Tujuan Pembelajaran dari Modul CP/TP/ATP ke Program Tahunan." action={<Button size="sm" onClick={openCreate}><Plus className="h-4 w-4" /> Buat Prota</Button>} />
        ) : (
          <div className="space-y-4">
            {(protaQ.data ?? []).map((p) => (
              <Panel key={p.id} className="p-5">
                <div className="flex items-start justify-between gap-4">
                  <div>
                    <h3 className="text-base font-semibold text-slate-900">{p.title}</h3>
                    <p className="mt-0.5 text-xs text-slate-500">
                      {subjectMap.get(p.subjectId) ?? '-'} · Kelas {classMap.get(p.classId) ?? '-'} ·{' '}
                      <span className="font-mono tabular-nums">{p.objectiveIds.length} TP · Total {p.totalJp} JP</span>
                    </p>
                  </div>
                  <div>
                    <button type="button" onClick={() => { setEditId(p.id); setForm({ ...p }); setModalOpen(true); }} className="p-1 text-slate-500 hover:text-blue-700" aria-label="Edit"><Pencil className="h-4 w-4" /></button>
                    <button type="button" onClick={() => setConfirmDel({ kind: 'prota', id: p.id, label: p.title })} className="ml-1 p-1 text-slate-500 hover:text-rose-700" aria-label="Hapus"><Trash2 className="h-4 w-4" /></button>
                  </div>
                </div>
                <ul className="mt-3 divide-y divide-slate-200 border-t border-slate-200 text-sm">
                  {p.objectiveIds.map((oid) => (
                    <li key={oid} className="flex items-center justify-between py-2 gap-3">
                      <span className="text-slate-700"><strong className="font-mono text-xs">{tpMap.get(oid)?.code ?? oid}</strong> — {tpMap.get(oid)?.description ?? ''}</span>
                      <span className="font-mono text-xs tabular-nums text-slate-500 whitespace-nowrap">{tpMap.get(oid)?.jpAllocation ?? 0} JP</span>
                    </li>
                  ))}
                </ul>
              </Panel>
            ))}
          </div>
        )
      ) : (prosemQ.data?.length ?? 0) === 0 ? (
        <EmptyState title="Belum ada Program Semester (Prosem)" description="Distribusikan TP berdasarkan semester, bulan, dan minggu pelaksanaan." action={<Button size="sm" onClick={openCreate}><Plus className="h-4 w-4" /> Buat Prosem</Button>} />
      ) : (
        <div className="space-y-4">
          {(prosemQ.data ?? []).map((ps) => (
            <Panel key={ps.id} className="p-5">
              <div className="flex items-start justify-between gap-4">
                <div>
                  <h3 className="text-base font-semibold text-slate-900">{ps.title}</h3>
                  <p className="mt-0.5 text-xs text-slate-500">
                    {subjectMap.get(ps.subjectId) ?? '-'} · Kelas {classMap.get(ps.classId) ?? '-'} · Semester {ps.semester} ·{' '}
                    <span className="font-mono tabular-nums">Total {ps.totalJp} JP</span>
                  </p>
                </div>
                <div>
                  <button type="button" onClick={() => { setEditId(ps.id); setForm({ annualProgramId: ps.annualProgramId || '', subjectId: ps.subjectId, classId: ps.classId, semester: ps.semester, title: ps.title, totalJp: ps.totalJp }); setAllocations(ps.allocations); setModalOpen(true); }} className="p-1 text-slate-500 hover:text-blue-700" aria-label="Edit"><Pencil className="h-4 w-4" /></button>
                  <button type="button" onClick={() => setConfirmDel({ kind: 'prosem', id: ps.id, label: ps.title })} className="ml-1 p-1 text-slate-500 hover:text-rose-700" aria-label="Hapus"><Trash2 className="h-4 w-4" /></button>
                </div>
              </div>
              <div className="mt-3 overflow-x-auto border-t border-slate-200 pt-2">
                <table className="w-full text-left text-xs">
                  <thead className="text-slate-500"><tr><th className="py-1.5 pr-3">Kode TP</th><th className="py-1.5 pr-3">Bulan</th><th className="py-1.5 pr-3">Minggu</th><th className="py-1.5 text-right">JP</th></tr></thead>
                  <tbody className="divide-y divide-slate-100">
                    {ps.allocations.map((a, idx) => (
                      <tr key={idx}>
                        <td className="py-1.5 pr-3 font-mono font-medium text-slate-900">{tpMap.get(a.objectiveId)?.code ?? a.objectiveId}</td>
                        <td className="py-1.5 pr-3 text-slate-700">{a.month}</td>
                        <td className="py-1.5 pr-3 text-slate-600">{a.weeks}</td>
                        <td className="py-1.5 text-right font-mono tabular-nums">{a.jp}</td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            </Panel>
          ))}
        </div>
      )}

      {/* Modal Form */}
      <Modal open={modalOpen} title={`${editId ? 'Ubah' : 'Tambah'} ${tab.toUpperCase()}`} onClose={() => setModalOpen(false)} wide={tab === 'prosem'}>
        <form onSubmit={(e) => void handleSave(e)} className="space-y-4">
          {tab === 'kaldik' && (
            <>
              <Field label="Judul Agenda" required><input className={inputCls} required value={String(form.title ?? '')} onChange={(e) => setForm({ ...form, title: e.target.value })} /></Field>
              <div className="grid gap-3 sm:grid-cols-2">
                <Field label="Kategori">
                  <select className={selectCls} value={String(form.eventType ?? 'efektif')} onChange={(e) => setForm({ ...form, eventType: e.target.value, isEffectiveDay: e.target.value === 'efektif' })}>
                    <option value="efektif">Hari Efektif</option><option value="libur">Hari Libur</option><option value="kegiatan">Kegiatan Sekolah</option><option value="ujian">Asesmen / Ujian</option>
                  </select>
                </Field>
                <Field label="Semester">
                  <select className={selectCls} value={String(form.semester ?? 'Ganjil')} onChange={(e) => setForm({ ...form, semester: e.target.value })}>
                    <option value="Ganjil">Ganjil</option><option value="Genap">Genap</option>
                  </select>
                </Field>
                <Field label="Tanggal Mulai" required><input type="date" className={inputCls} required value={String(form.startDate ?? '')} onChange={(e) => setForm({ ...form, startDate: e.target.value })} /></Field>
                <Field label="Tanggal Selesai" required><input type="date" className={inputCls} required value={String(form.endDate ?? '')} onChange={(e) => setForm({ ...form, endDate: e.target.value })} /></Field>
              </div>
              <label className="flex items-center gap-2 text-sm text-slate-700">
                <input type="checkbox" checked={Boolean(form.isEffectiveDay)} onChange={(e) => setForm({ ...form, isEffectiveDay: e.target.checked })} />
                Termasuk hari efektif belajar
              </label>
              <Field label="Keterangan"><textarea className={textareaCls} value={String(form.description ?? '')} onChange={(e) => setForm({ ...form, description: e.target.value })} /></Field>
            </>
          )}

          {tab === 'prota' && (
            <>
              <Field label="Judul Program Tahunan" required><input className={inputCls} required value={String(form.title ?? '')} onChange={(e) => setForm({ ...form, title: e.target.value })} /></Field>
              <div className="grid gap-3 sm:grid-cols-2">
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
              </div>
              <div className="rounded-md border border-slate-200 p-3">
                <p className="mb-2 text-xs font-semibold text-slate-700">Pilih Tujuan Pembelajaran (JP dihitung otomatis)</p>
                <div className="max-h-52 space-y-1.5 overflow-y-auto">
                  {(tpQ.data ?? []).map((tp) => {
                    const checked = ((form.objectiveIds as string[] | undefined) ?? []).includes(tp.id);
                    return (
                      <label key={tp.id} className="flex cursor-pointer items-start gap-2 rounded p-1.5 text-xs hover:bg-slate-50">
                        <input
                          type="checkbox"
                          checked={checked}
                          onChange={() => {
                            const cur = (form.objectiveIds as string[] | undefined) ?? [];
                            setForm({ ...form, objectiveIds: checked ? cur.filter((x) => x !== tp.id) : [...cur, tp.id] });
                          }}
                        />
                        <span><strong className="font-mono">{tp.code}</strong> ({tp.jpAllocation ?? 0} JP) — {tp.description}</span>
                      </label>
                    );
                  })}
                </div>
              </div>
              <Field label="Catatan"><textarea className={textareaCls} value={String(form.notes ?? '')} onChange={(e) => setForm({ ...form, notes: e.target.value })} /></Field>
            </>
          )}

          {tab === 'prosem' && (
            <>
              <Field label="Judul Program Semester" required><input className={inputCls} required value={String(form.title ?? '')} onChange={(e) => setForm({ ...form, title: e.target.value })} /></Field>
              <div className="grid gap-3 sm:grid-cols-3">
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
              <div className="space-y-2 rounded-md border border-slate-200 p-3">
                <div className="flex items-center justify-between">
                  <p className="text-xs font-semibold text-slate-700">Distribusi Alokasi TP</p>
                  <Button
                    variant="secondary"
                    size="sm"
                    onClick={() => setAllocations((prev) => [...prev, { objectiveId: tpQ.data?.[0]?.id || '', jp: 4, month: monthsForForm[0], weeks: 'M1' }])}
                  >
                    <Plus className="h-3.5 w-3.5" /> Baris TP
                  </Button>
                </div>
                {allocations.map((a, idx) => (
                  <div key={idx} className="grid gap-2 sm:grid-cols-12">
                    <select className={`${selectCls} sm:col-span-5`} value={a.objectiveId} onChange={(e) => setAllocations((prev) => prev.map((it, i) => (i === idx ? { ...it, objectiveId: e.target.value } : it)))}>
                      <option value="">Pilih TP</option>
                      {(tpQ.data ?? []).map((tp) => <option key={tp.id} value={tp.id}>{tp.code}</option>)}
                    </select>
                    <select className={`${selectCls} sm:col-span-3`} value={a.month} onChange={(e) => setAllocations((prev) => prev.map((it, i) => (i === idx ? { ...it, month: e.target.value } : it)))}>
                      {monthsForForm.map((m) => <option key={m} value={m}>{m}</option>)}
                    </select>
                    <input className={`${inputCls} sm:col-span-2`} placeholder="M1–M2" value={a.weeks} onChange={(e) => setAllocations((prev) => prev.map((it, i) => (i === idx ? { ...it, weeks: e.target.value } : it)))} />
                    <input type="number" className={`${inputCls} sm:col-span-1`} value={a.jp} onChange={(e) => setAllocations((prev) => prev.map((it, i) => (i === idx ? { ...it, jp: Number(e.target.value) } : it)))} />
                    <button type="button" onClick={() => setAllocations((prev) => prev.filter((_, i) => i !== idx))} className="text-rose-600 hover:text-rose-800 sm:col-span-1" aria-label="Hapus baris"><Trash2 className="h-4 w-4" /></button>
                  </div>
                ))}
              </div>
            </>
          )}

          <div className="flex justify-end gap-2 border-t border-slate-200 pt-4">
            <Button variant="secondary" onClick={() => setModalOpen(false)}>Batal</Button>
            <Button type="submit">Simpan</Button>
          </div>
        </form>
      </Modal>

      <Modal
        open={showKaldikImage}
        title="Kalender Pendidikan SMA Negeri 10 Samarinda (2026–2027)"
        onClose={() => setShowKaldikImage(false)}
        wide
      >
        <div className="space-y-3">
          <img
            src={KALDIK_SMAN10_IMAGE_URL}
            alt="Kalender Pendidikan SMA Negeri 10 Samarinda Tahun Pembelajaran 2026-2027"
            className="w-full rounded-md border border-slate-200"
          />
          <div className="flex justify-end gap-2">
            <Button variant="secondary" onClick={() => setShowKaldikImage(false)}>Tutup</Button>
          </div>
        </div>
      </Modal>

      <ConfirmModal
        open={Boolean(confirmDel)}
        title="Konfirmasi Hapus"
        description={`Yakin ingin menghapus "${confirmDel?.label ?? ''}"?`}
        onConfirm={() => void handleDelete()}
        onCancel={() => setConfirmDel(null)}
      />
    </div>
  );
}
