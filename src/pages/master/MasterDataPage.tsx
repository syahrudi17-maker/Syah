import { useRef, useState } from 'react';
import { useQueryClient } from '@tanstack/react-query';
import { Download, FileSpreadsheet, Pencil, Plus, Search, Trash2, Upload } from 'lucide-react';
import {
  useAcademicYears,
  useActivityLogs,
  useClasses,
  useCrudMutations,
  useCurriculumVersions,
  useSchools,
  useSemesters,
  useStudents,
  useSubjects,
} from '../../hooks/useSchoolData.ts';
import { useToast } from '../../contexts/ToastContext.tsx';
import { batchCreateStudents } from '../../services/firestoreService.ts';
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
} from '../../components/ui/Primitives.tsx';
import { formatTimestampIndo } from '../../utils/format.ts';
import {
  downloadStudentTemplateExcel,
  parseStudentExcel,
  type ParsedStudentRow,
} from '../../utils/excelImport.ts';

type TabKey = 'sekolah' | 'tahun' | 'mapel' | 'kelas' | 'siswa' | 'kurikulum' | 'audit';

export function MasterDataPage() {
  const [tab, setTab] = useState<TabKey>('sekolah');
  const { notify } = useToast();
  const qc = useQueryClient();

  const schoolsQ = useSchools();
  const yearsQ = useAcademicYears();
  const semestersQ = useSemesters();
  const subjectsQ = useSubjects();
  const classesQ = useClasses();
  const studentsQ = useStudents();
  const versionsQ = useCurriculumVersions();
  const logsQ = useActivityLogs();

  const schoolMut = useCrudMutations('schools', 'Master Sekolah');
  const yearMut = useCrudMutations('academic_years', 'Tahun Ajaran');
  const semMut = useCrudMutations('semesters', 'Semester');
  const subMut = useCrudMutations('subjects', 'Mata Pelajaran');
  const clsMut = useCrudMutations('classes', 'Kelas');
  const stuMut = useCrudMutations('students', 'Siswa');
  const verMut = useCrudMutations('curriculum_versions', 'Versi Kurikulum');

  const [modalOpen, setModalOpen] = useState(false);
  const [editId, setEditId] = useState<string | null>(null);
  const [formKind, setFormKind] = useState<'sekolah' | 'tahun' | 'semester' | 'mapel' | 'kelas' | 'siswa' | 'kurikulum'>('sekolah');
  const [form, setForm] = useState<Record<string, string | number | boolean>>({});
  const [confirmDel, setConfirmDel] = useState<{ kind: string; id: string; label: string } | null>(null);

  // Student filters & Excel import state
  const [studentSearch, setStudentSearch] = useState('');
  const [studentClassFilter, setStudentClassFilter] = useState('');
  const [importModalOpen, setImportModalOpen] = useState(false);
  const [importFallbackClassId, setImportFallbackClassId] = useState('');
  const [importRows, setImportRows] = useState<ParsedStudentRow[]>([]);
  const [importFileName, setImportFileName] = useState('');
  const [parsingExcel, setParsingExcel] = useState(false);
  const [importingStudents, setImportingStudents] = useState(false);
  const fileInputRef = useRef<HTMLInputElement | null>(null);

  const openForm = (kind: typeof formKind, initial: Record<string, string | number | boolean> = {}, id: string | null = null) => {
    setFormKind(kind);
    setEditId(id);
    setForm(initial);
    setModalOpen(true);
  };

  const handleSave = async (e: React.FormEvent) => {
    e.preventDefault();
    try {
      const mutMap = {
        sekolah: schoolMut,
        tahun: yearMut,
        semester: semMut,
        mapel: subMut,
        kelas: clsMut,
        siswa: stuMut,
        kurikulum: verMut,
      };
      const mut = mutMap[formKind];
      const payload = { ...form };
      if (formKind === 'mapel' || formKind === 'kelas' || formKind === 'semester') {
        if (payload.weeklyHours !== undefined) payload.weeklyHours = Number(payload.weeklyHours);
        if (payload.capacity !== undefined) payload.capacity = Number(payload.capacity);
        if (payload.effectiveWeeks !== undefined) payload.effectiveWeeks = Number(payload.effectiveWeeks);
      }
      if (editId) {
        await mut.update.mutateAsync({ id: editId, data: payload, detail: `Memperbarui ${formKind} (${String(payload.name || payload.label || payload.fullName || payload.code || '')})` });
        notify('Data berhasil diperbarui.');
      } else {
        await mut.create.mutateAsync({ data: payload, detail: `Menambah ${formKind} (${String(payload.name || payload.label || payload.fullName || payload.code || '')})` });
        notify('Data berhasil ditambahkan.');
      }
      setModalOpen(false);
    } catch (err) {
      notify(err instanceof Error ? err.message : 'Gagal menyimpan data.', 'error');
    }
  };

  const handleDelete = async () => {
    if (!confirmDel) return;
    try {
      const mutMap: Record<string, typeof schoolMut> = {
        sekolah: schoolMut,
        tahun: yearMut,
        semester: semMut,
        mapel: subMut,
        kelas: clsMut,
        siswa: stuMut,
        kurikulum: verMut,
      };
      await mutMap[confirmDel.kind].remove.mutateAsync({ id: confirmDel.id, detail: `Menghapus ${confirmDel.label}` });
      notify('Data berhasil dihapus.');
      setConfirmDel(null);
    } catch (err) {
      notify(err instanceof Error ? err.message : 'Gagal menghapus data.', 'error');
    }
  };

  const classMap = new Map((classesQ.data ?? []).map((c) => [c.id, c.name]));
  const yearMap = new Map((yearsQ.data ?? []).map((y) => [y.id, y.label]));

  const filteredStudents = (studentsQ.data ?? [])
    .filter((st) => {
      if (studentClassFilter && st.classId !== studentClassFilter) return false;
      const q = studentSearch.trim().toLowerCase();
      if (!q) return true;
      return (
        st.fullName.toLowerCase().includes(q) ||
        st.nis.toLowerCase().includes(q) ||
        (st.nisn || '').toLowerCase().includes(q)
      );
    })
    .sort((a, b) => a.fullName.localeCompare(b.fullName));

  const validImportRows = importRows.filter((r) => r.validation === 'valid');
  const dupImportCount = importRows.filter((r) => r.validation === 'duplicate').length;
  const errImportCount = importRows.filter((r) => r.validation === 'error').length;

  const openImportModal = () => {
    setImportRows([]);
    setImportFileName('');
    setImportFallbackClassId(classesQ.data?.[0]?.id ?? '');
    setImportModalOpen(true);
  };

  const handleExcelFileChange = async (file: File | undefined) => {
    if (!file) return;
    if (file.size > 5 * 1024 * 1024) {
      notify('Ukuran berkas maksimal 5 MB.', 'error');
      return;
    }
    setParsingExcel(true);
    setImportFileName(file.name);
    try {
      const parsed = await parseStudentExcel(
        file,
        classesQ.data ?? [],
        studentsQ.data ?? [],
        importFallbackClassId
      );
      setImportRows(parsed);
      if (parsed.length === 0) {
        notify('Tidak ditemukan baris data siswa pada berkas.', 'error');
      }
    } catch (err) {
      setImportRows([]);
      notify(err instanceof Error ? err.message : 'Gagal membaca berkas Excel.', 'error');
    } finally {
      setParsingExcel(false);
    }
  };

  const handleConfirmImportStudents = async () => {
    if (validImportRows.length === 0) {
      notify('Tidak ada baris siswa valid untuk diimpor.', 'error');
      return;
    }
    setImportingStudents(true);
    try {
      const written = await batchCreateStudents(
        validImportRows.map((r) => ({
          nis: r.nis,
          nisn: r.nisn,
          fullName: r.fullName,
          gender: r.gender,
          classId: r.classId,
          status: r.status,
          email: r.email,
          notes: r.notes,
        }))
      );
      await qc.invalidateQueries({ queryKey: ['students'] });
      await qc.invalidateQueries({ queryKey: ['activity_logs'] });
      notify(`Berhasil mengimpor ${written} data siswa${dupImportCount > 0 ? ` (${dupImportCount} duplikat dilewati)` : ''}.`);
      setImportModalOpen(false);
      setImportRows([]);
    } catch (err) {
      notify(err instanceof Error ? err.message : 'Gagal mengimpor data siswa.', 'error');
    } finally {
      setImportingStudents(false);
    }
  };

  const tabs: Array<{ key: TabKey; label: string }> = [
    { key: 'sekolah', label: 'Sekolah' },
    { key: 'tahun', label: 'Tahun & Semester' },
    { key: 'mapel', label: 'Mata Pelajaran' },
    { key: 'kelas', label: 'Kelas' },
    { key: 'siswa', label: 'Siswa' },
    { key: 'kurikulum', label: 'Versi Kurikulum' },
    { key: 'audit', label: 'Log Audit' },
  ];

  return (
    <div className="space-y-5">
      <PageHeader
        title="Master Data Sekolah"
        subtitle="Sumber data tunggal (Single Source of Truth) untuk seluruh sembilan modul SIM-Pembelajaran."
      />

      <div className="flex flex-wrap items-center gap-1 rounded-lg bg-slate-100 p-1">
        {tabs.map((t) => (
          <button
            key={t.key}
            type="button"
            onClick={() => setTab(t.key)}
            className={`rounded-md px-3 py-1.5 text-xs font-medium whitespace-nowrap transition-colors ${
              tab === t.key ? 'bg-white text-slate-900 shadow-sm' : 'text-slate-600 hover:text-slate-900'
            }`}
          >
            {t.label}
          </button>
        ))}
      </div>

      {/* Sekolah */}
      {tab === 'sekolah' && (
        <Panel className="p-5">
          <div className="mb-4 flex items-center justify-between">
            <h2 className="text-sm font-semibold text-slate-900">Identitas Sekolah</h2>
            <Button
              size="sm"
              onClick={() => {
                const s = schoolsQ.data?.[0];
                openForm(
                  'sekolah',
                  s
                    ? { name: s.name, npsn: s.npsn || '', educationLevel: s.educationLevel, address: s.address || '', city: s.city || '', province: s.province || '', principalName: s.principalName || '', principalNip: s.principalNip || '', timezone: s.timezone }
                    : { name: '', npsn: '', educationLevel: 'SMA', address: '', city: '', province: '', principalName: '', principalNip: '', timezone: 'Asia/Jakarta' },
                  s?.id ?? null
                );
              }}
            >
              {schoolsQ.data?.[0] ? <Pencil className="h-4 w-4" /> : <Plus className="h-4 w-4" />}
              {schoolsQ.data?.[0] ? 'Ubah Identitas' : 'Tambah Sekolah'}
            </Button>
          </div>
          {schoolsQ.isLoading ? (
            <LoadingState rows={3} />
          ) : !schoolsQ.data?.length ? (
            <EmptyState title="Belum ada data sekolah" description="Tambahkan identitas sekolah agar otomatis tercantum pada Rencana Pembelajaran dan laporan." />
          ) : (
            <dl className="grid gap-4 sm:grid-cols-2 lg:grid-cols-3 text-sm">
              <div><dt className="text-xs text-slate-500">Nama Sekolah</dt><dd className="mt-0.5 font-medium text-slate-900">{schoolsQ.data[0].name}</dd></div>
              <div><dt className="text-xs text-slate-500">NPSN</dt><dd className="mt-0.5 font-mono tabular-nums text-slate-900">{schoolsQ.data[0].npsn || '-'}</dd></div>
              <div><dt className="text-xs text-slate-500">Jenjang</dt><dd className="mt-0.5 text-slate-900">{schoolsQ.data[0].educationLevel}</dd></div>
              <div><dt className="text-xs text-slate-500">Kepala Sekolah</dt><dd className="mt-0.5 text-slate-900">{schoolsQ.data[0].principalName || '-'}</dd></div>
              <div><dt className="text-xs text-slate-500">NIP Kepala Sekolah</dt><dd className="mt-0.5 font-mono tabular-nums text-slate-900">{schoolsQ.data[0].principalNip || '-'}</dd></div>
              <div><dt className="text-xs text-slate-500">Zona Waktu</dt><dd className="mt-0.5 text-slate-900">{schoolsQ.data[0].timezone}</dd></div>
              <div className="sm:col-span-2 lg:col-span-3"><dt className="text-xs text-slate-500">Alamat</dt><dd className="mt-0.5 text-slate-900">{[schoolsQ.data[0].address, schoolsQ.data[0].city, schoolsQ.data[0].province].filter(Boolean).join(', ') || '-'}</dd></div>
            </dl>
          )}
        </Panel>
      )}

      {/* Tahun & Semester */}
      {tab === 'tahun' && (
        <div className="grid gap-6 lg:grid-cols-2">
          <Panel className="overflow-hidden">
            <div className="flex items-center justify-between border-b border-slate-200 px-5 py-3.5">
              <h2 className="text-sm font-semibold text-slate-900">Tahun Ajaran</h2>
              <Button size="sm" onClick={() => openForm('tahun', { label: '2026/2027', startDate: '2026-07-13', endDate: '2027-06-25', isActive: true })}>
                <Plus className="h-4 w-4" /> Tambah
              </Button>
            </div>
            <div className="overflow-x-auto">
              <table className="w-full text-left text-sm">
                <thead className="border-b border-slate-200 bg-slate-50 text-xs text-slate-600">
                  <tr><th className="px-4 py-2.5">Tahun</th><th className="px-4 py-2.5">Rentang</th><th className="px-4 py-2.5">Status</th><th className="px-4 py-2.5 text-right">Aksi</th></tr>
                </thead>
                <tbody className="divide-y divide-slate-200">
                  {(yearsQ.data ?? []).map((y) => (
                    <tr key={y.id} className="hover:bg-slate-50">
                      <td className="px-4 py-2.5 font-mono font-medium tabular-nums">{y.label}</td>
                      <td className="px-4 py-2.5 font-mono text-xs tabular-nums text-slate-600">{y.startDate} – {y.endDate}</td>
                      <td className="px-4 py-2.5"><StatusText status={y.isActive ? 'aktif' : 'arsip'} /></td>
                      <td className="px-4 py-2.5 text-right">
                        <button type="button" onClick={() => openForm('tahun', { label: y.label, startDate: y.startDate, endDate: y.endDate, isActive: y.isActive }, y.id)} className="p-1 text-slate-500 hover:text-blue-700" aria-label="Edit"><Pencil className="h-4 w-4" /></button>
                        <button type="button" onClick={() => setConfirmDel({ kind: 'tahun', id: y.id, label: y.label })} className="ml-1 p-1 text-slate-500 hover:text-rose-700" aria-label="Hapus"><Trash2 className="h-4 w-4" /></button>
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          </Panel>

          <Panel className="overflow-hidden">
            <div className="flex items-center justify-between border-b border-slate-200 px-5 py-3.5">
              <h2 className="text-sm font-semibold text-slate-900">Semester</h2>
              <Button size="sm" onClick={() => openForm('semester', { academicYearId: yearsQ.data?.[0]?.id ?? '', name: 'Ganjil', startDate: '2026-07-13', endDate: '2026-12-19', effectiveWeeks: 18, isActive: true })}>
                <Plus className="h-4 w-4" /> Tambah
              </Button>
            </div>
            <div className="overflow-x-auto">
              <table className="w-full text-left text-sm">
                <thead className="border-b border-slate-200 bg-slate-50 text-xs text-slate-600">
                  <tr><th className="px-4 py-2.5">Semester</th><th className="px-4 py-2.5">Tahun Ajaran</th><th className="px-4 py-2.5 text-right">Minggu</th><th className="px-4 py-2.5 text-right">Aksi</th></tr>
                </thead>
                <tbody className="divide-y divide-slate-200">
                  {(semestersQ.data ?? []).map((s) => (
                    <tr key={s.id} className="hover:bg-slate-50">
                      <td className="px-4 py-2.5 font-medium">{s.name} · <StatusText status={s.isActive ? 'aktif' : 'arsip'} /></td>
                      <td className="px-4 py-2.5 font-mono text-xs tabular-nums text-slate-600">{yearMap.get(s.academicYearId) ?? '-'}</td>
                      <td className="px-4 py-2.5 text-right font-mono tabular-nums">{s.effectiveWeeks ?? 18}</td>
                      <td className="px-4 py-2.5 text-right">
                        <button type="button" onClick={() => openForm('semester', { academicYearId: s.academicYearId, name: s.name, startDate: s.startDate || '', endDate: s.endDate || '', effectiveWeeks: s.effectiveWeeks ?? 18, isActive: s.isActive }, s.id)} className="p-1 text-slate-500 hover:text-blue-700" aria-label="Edit"><Pencil className="h-4 w-4" /></button>
                        <button type="button" onClick={() => setConfirmDel({ kind: 'semester', id: s.id, label: s.name })} className="ml-1 p-1 text-slate-500 hover:text-rose-700" aria-label="Hapus"><Trash2 className="h-4 w-4" /></button>
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          </Panel>
        </div>
      )}

      {/* Mapel */}
      {tab === 'mapel' && (
        <Panel className="overflow-hidden">
          <div className="flex items-center justify-between border-b border-slate-200 px-5 py-3.5">
            <h2 className="text-sm font-semibold text-slate-900">Daftar Mata Pelajaran</h2>
            <Button size="sm" onClick={() => openForm('mapel', { code: '', name: '', groupName: 'Mata Pelajaran Umum', phase: 'E', weeklyHours: 3 })}>
              <Plus className="h-4 w-4" /> Tambah Mapel
            </Button>
          </div>
          <div className="overflow-x-auto">
            <table className="w-full text-left text-sm">
              <thead className="border-b border-slate-200 bg-slate-50 text-xs text-slate-600">
                <tr><th className="px-4 py-2.5">Kode</th><th className="px-4 py-2.5">Nama Mata Pelajaran</th><th className="px-4 py-2.5">Kelompok</th><th className="px-4 py-2.5">Fase</th><th className="px-4 py-2.5 text-right">JP/Minggu</th><th className="px-4 py-2.5 text-right">Aksi</th></tr>
              </thead>
              <tbody className="divide-y divide-slate-200">
                {(subjectsQ.data ?? []).map((sub) => (
                  <tr key={sub.id} className="hover:bg-slate-50">
                    <td className="px-4 py-2.5 font-mono text-xs font-medium">{sub.code}</td>
                    <td className="px-4 py-2.5 font-medium text-slate-900">{sub.name}</td>
                    <td className="px-4 py-2.5 text-slate-600">{sub.groupName || '-'}</td>
                    <td className="px-4 py-2.5">Fase {sub.phase}</td>
                    <td className="px-4 py-2.5 text-right font-mono tabular-nums">{sub.weeklyHours ?? 0}</td>
                    <td className="px-4 py-2.5 text-right">
                      <button type="button" onClick={() => openForm('mapel', { code: sub.code, name: sub.name, groupName: sub.groupName || '', phase: sub.phase, weeklyHours: sub.weeklyHours ?? 2 }, sub.id)} className="p-1 text-slate-500 hover:text-blue-700" aria-label="Edit"><Pencil className="h-4 w-4" /></button>
                      <button type="button" onClick={() => setConfirmDel({ kind: 'mapel', id: sub.id, label: sub.name })} className="ml-1 p-1 text-slate-500 hover:text-rose-700" aria-label="Hapus"><Trash2 className="h-4 w-4" /></button>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </Panel>
      )}

      {/* Kelas */}
      {tab === 'kelas' && (
        <Panel className="overflow-hidden">
          <div className="flex items-center justify-between border-b border-slate-200 px-5 py-3.5">
            <h2 className="text-sm font-semibold text-slate-900">Rombongan Belajar / Kelas</h2>
            <Button size="sm" onClick={() => openForm('kelas', { name: '', gradeLevel: '10', phase: 'E', academicYearId: yearsQ.data?.[0]?.id ?? '', homeroomTeacher: '', capacity: 32 })}>
              <Plus className="h-4 w-4" /> Tambah Kelas
            </Button>
          </div>
          <div className="overflow-x-auto">
            <table className="w-full text-left text-sm">
              <thead className="border-b border-slate-200 bg-slate-50 text-xs text-slate-600">
                <tr><th className="px-4 py-2.5">Kelas</th><th className="px-4 py-2.5">Tingkat / Fase</th><th className="px-4 py-2.5">Wali Kelas</th><th className="px-4 py-2.5 text-right">Kapasitas</th><th className="px-4 py-2.5 text-right">Aksi</th></tr>
              </thead>
              <tbody className="divide-y divide-slate-200">
                {(classesQ.data ?? []).map((cls) => (
                  <tr key={cls.id} className="hover:bg-slate-50">
                    <td className="px-4 py-2.5 font-medium text-slate-900">{cls.name}</td>
                    <td className="px-4 py-2.5 text-slate-600">Kelas {cls.gradeLevel} · Fase {cls.phase}</td>
                    <td className="px-4 py-2.5 text-slate-600">{cls.homeroomTeacher || '-'}</td>
                    <td className="px-4 py-2.5 text-right font-mono tabular-nums">{cls.capacity ?? 32}</td>
                    <td className="px-4 py-2.5 text-right">
                      <button type="button" onClick={() => openForm('kelas', { name: cls.name, gradeLevel: cls.gradeLevel, phase: cls.phase, academicYearId: cls.academicYearId || '', homeroomTeacher: cls.homeroomTeacher || '', capacity: cls.capacity ?? 32 }, cls.id)} className="p-1 text-slate-500 hover:text-blue-700" aria-label="Edit"><Pencil className="h-4 w-4" /></button>
                      <button type="button" onClick={() => setConfirmDel({ kind: 'kelas', id: cls.id, label: cls.name })} className="ml-1 p-1 text-slate-500 hover:text-rose-700" aria-label="Hapus"><Trash2 className="h-4 w-4" /></button>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </Panel>
      )}

      {/* Siswa */}
      {tab === 'siswa' && (
        <Panel className="overflow-hidden">
          <div className="flex flex-col gap-3 border-b border-slate-200 px-5 py-3.5 sm:flex-row sm:items-center sm:justify-between">
            <div>
              <h2 className="text-sm font-semibold text-slate-900">Data Master Siswa</h2>
              <p className="text-xs text-slate-500 tabular-nums">
                Menampilkan {filteredStudents.length} dari {studentsQ.data?.length ?? 0} siswa terdaftar
              </p>
            </div>
            <div className="flex flex-wrap items-center gap-2">
              <Button
                variant="secondary"
                size="sm"
                onClick={() => downloadStudentTemplateExcel(classesQ.data ?? [])}
              >
                <Download className="h-4 w-4" /> Template Excel
              </Button>
              <Button variant="secondary" size="sm" onClick={openImportModal}>
                <Upload className="h-4 w-4" /> Impor Excel
              </Button>
              <Button
                size="sm"
                onClick={() =>
                  openForm('siswa', {
                    nis: '',
                    nisn: '',
                    fullName: '',
                    gender: 'L',
                    classId: studentClassFilter || classesQ.data?.[0]?.id || '',
                    status: 'aktif',
                    email: '',
                    notes: '',
                  })
                }
              >
                <Plus className="h-4 w-4" /> Tambah Siswa
              </Button>
            </div>
          </div>

          <div className="flex flex-wrap items-center gap-2 border-b border-slate-200 bg-slate-50/70 px-5 py-3">
            <div className="relative min-w-[200px] flex-1 max-w-sm">
              <Search className="pointer-events-none absolute top-2.5 left-2.5 h-4 w-4 text-slate-400" />
              <input
                type="search"
                placeholder="Cari nama siswa, NIS, atau NISN..."
                value={studentSearch}
                onChange={(e) => setStudentSearch(e.target.value)}
                className="w-full rounded-md border border-slate-300 bg-white py-1.5 pr-3 pl-8 text-sm focus:border-blue-600 focus:outline-none"
              />
            </div>
            <select
              value={studentClassFilter}
              onChange={(e) => setStudentClassFilter(e.target.value)}
              className="rounded-md border border-slate-300 bg-white px-3 py-1.5 text-sm focus:border-blue-600 focus:outline-none"
            >
              <option value="">Semua Kelas</option>
              {(classesQ.data ?? []).map((c) => (
                <option key={c.id} value={c.id}>{c.name}</option>
              ))}
            </select>
          </div>

          <div className="overflow-x-auto">
            {filteredStudents.length === 0 ? (
              <div className="p-6">
                <EmptyState
                  title="Belum ada data siswa yang cocok"
                  description="Unduh template Excel, isi data siswa sesuai kelas terdaftar, lalu unggah menggunakan tombol Impor Excel atau tambah manual."
                  action={
                    <div className="flex flex-wrap justify-center gap-2">
                      <Button variant="secondary" size="sm" onClick={() => downloadStudentTemplateExcel(classesQ.data ?? [])}>
                        <Download className="h-4 w-4" /> Unduh Template Excel
                      </Button>
                      <Button size="sm" onClick={openImportModal}>
                        <Upload className="h-4 w-4" /> Impor Excel
                      </Button>
                    </div>
                  }
                />
              </div>
            ) : (
              <table className="w-full text-left text-sm">
                <thead className="border-b border-slate-200 bg-slate-50 text-xs text-slate-600">
                  <tr>
                    <th className="px-4 py-2.5">No</th>
                    <th className="px-4 py-2.5">NIS / NISN</th>
                    <th className="px-4 py-2.5">Nama Lengkap</th>
                    <th className="px-4 py-2.5">L/P</th>
                    <th className="px-4 py-2.5">Kelas</th>
                    <th className="px-4 py-2.5">Email Ujian</th>
                    <th className="px-4 py-2.5">Status</th>
                    <th className="px-4 py-2.5 text-right">Aksi</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-200">
                  {filteredStudents.map((st, idx) => (
                    <tr key={st.id} className="hover:bg-slate-50">
                      <td className="px-4 py-2.5 font-mono text-xs tabular-nums text-slate-500">{idx + 1}</td>
                      <td className="px-4 py-2.5 font-mono text-xs tabular-nums">{st.nis}{st.nisn ? ` / ${st.nisn}` : ''}</td>
                      <td className="px-4 py-2.5 font-medium text-slate-900">{st.fullName}</td>
                      <td className="px-4 py-2.5">{st.gender}</td>
                      <td className="px-4 py-2.5">{classMap.get(st.classId) ?? '-'}</td>
                      <td className="px-4 py-2.5 font-mono text-xs text-slate-600">{st.email || '-'}</td>
                      <td className="px-4 py-2.5"><StatusText status={st.status} /></td>
                      <td className="px-4 py-2.5 text-right">
                        <button type="button" onClick={() => openForm('siswa', { nis: st.nis, nisn: st.nisn || '', fullName: st.fullName, gender: st.gender, classId: st.classId, status: st.status, email: st.email || '', notes: st.notes || '' }, st.id)} className="p-1 text-slate-500 hover:text-blue-700" aria-label="Edit"><Pencil className="h-4 w-4" /></button>
                        <button type="button" onClick={() => setConfirmDel({ kind: 'siswa', id: st.id, label: st.fullName })} className="ml-1 p-1 text-slate-500 hover:text-rose-700" aria-label="Hapus"><Trash2 className="h-4 w-4" /></button>
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            )}
          </div>
        </Panel>
      )}

      {/* Versi Kurikulum */}
      {tab === 'kurikulum' && (
        <Panel className="overflow-hidden">
          <div className="flex items-center justify-between border-b border-slate-200 px-5 py-3.5">
            <h2 className="text-sm font-semibold text-slate-900">Versi Kurikulum Nasional</h2>
            <Button size="sm" onClick={() => openForm('kurikulum', { code: 'KM-2025', name: '', effectiveYear: '2025', isActive: true })}>
              <Plus className="h-4 w-4" /> Tambah Versi
            </Button>
          </div>
          <div className="overflow-x-auto">
            <table className="w-full text-left text-sm">
              <thead className="border-b border-slate-200 bg-slate-50 text-xs text-slate-600">
                <tr><th className="px-4 py-2.5">Kode</th><th className="px-4 py-2.5">Nama Kurikulum</th><th className="px-4 py-2.5">Tahun</th><th className="px-4 py-2.5">Status</th><th className="px-4 py-2.5 text-right">Aksi</th></tr>
              </thead>
              <tbody className="divide-y divide-slate-200">
                {(versionsQ.data ?? []).map((v) => (
                  <tr key={v.id} className="hover:bg-slate-50">
                    <td className="px-4 py-2.5 font-mono text-xs font-medium">{v.code}</td>
                    <td className="px-4 py-2.5 font-medium text-slate-900">{v.name}</td>
                    <td className="px-4 py-2.5 font-mono tabular-nums">{v.effectiveYear || '-'}</td>
                    <td className="px-4 py-2.5"><StatusText status={v.isActive ? 'aktif' : 'arsip'} /></td>
                    <td className="px-4 py-2.5 text-right">
                      <button type="button" onClick={() => openForm('kurikulum', { code: v.code, name: v.name, effectiveYear: v.effectiveYear || '', isActive: v.isActive }, v.id)} className="p-1 text-slate-500 hover:text-blue-700" aria-label="Edit"><Pencil className="h-4 w-4" /></button>
                      <button type="button" onClick={() => setConfirmDel({ kind: 'kurikulum', id: v.id, label: v.name })} className="ml-1 p-1 text-slate-500 hover:text-rose-700" aria-label="Hapus"><Trash2 className="h-4 w-4" /></button>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </Panel>
      )}

      {/* Audit Log */}
      {tab === 'audit' && (
        <Panel className="overflow-hidden">
          <div className="border-b border-slate-200 px-5 py-3.5">
            <h2 className="text-sm font-semibold text-slate-900">Riwayat Audit Aktivitas Sistem</h2>
          </div>
          <div className="overflow-x-auto">
            <table className="w-full text-left text-sm">
              <thead className="border-b border-slate-200 bg-slate-50 text-xs text-slate-600">
                <tr><th className="px-4 py-2.5">Waktu (WIB)</th><th className="px-4 py-2.5">Modul</th><th className="px-4 py-2.5">Aksi</th><th className="px-4 py-2.5">Detail</th><th className="px-4 py-2.5">Pengguna</th></tr>
              </thead>
              <tbody className="divide-y divide-slate-200">
                {(logsQ.data ?? []).map((l) => (
                  <tr key={l.id} className="hover:bg-slate-50">
                    <td className="px-4 py-2.5 font-mono text-xs tabular-nums text-slate-500 whitespace-nowrap">{formatTimestampIndo(l.createdAt)}</td>
                    <td className="px-4 py-2.5 font-medium text-slate-800">{l.module}</td>
                    <td className="px-4 py-2.5 text-slate-700">{l.action}</td>
                    <td className="px-4 py-2.5 text-slate-600">{l.detail}</td>
                    <td className="px-4 py-2.5 font-mono text-xs text-slate-500">{l.actorEmail}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </Panel>
      )}

      {/* Dynamic Form Modal */}
      <Modal
        open={modalOpen}
        title={`${editId ? 'Ubah' : 'Tambah'} Data ${formKind}`}
        onClose={() => setModalOpen(false)}
      >
        <form onSubmit={(e) => void handleSave(e)} className="space-y-4">
          {formKind === 'sekolah' && (
            <>
              <Field label="Nama Sekolah" required><input className={inputCls} required value={String(form.name ?? '')} onChange={(e) => setForm({ ...form, name: e.target.value })} /></Field>
              <div className="grid gap-3 sm:grid-cols-2">
                <Field label="NPSN"><input className={inputCls} value={String(form.npsn ?? '')} onChange={(e) => setForm({ ...form, npsn: e.target.value })} /></Field>
                <Field label="Jenjang" required>
                  <select className={selectCls} value={String(form.educationLevel ?? 'SMA')} onChange={(e) => setForm({ ...form, educationLevel: e.target.value })}>
                    <option value="SD">SD / MI</option><option value="SMP">SMP / MTs</option><option value="SMA">SMA / MA</option><option value="SMK">SMK / MAK</option>
                  </select>
                </Field>
                <Field label="Nama Kepala Sekolah"><input className={inputCls} value={String(form.principalName ?? '')} onChange={(e) => setForm({ ...form, principalName: e.target.value })} /></Field>
                <Field label="NIP Kepala Sekolah"><input className={inputCls} value={String(form.principalNip ?? '')} onChange={(e) => setForm({ ...form, principalNip: e.target.value })} /></Field>
                <Field label="Kota / Kabupaten"><input className={inputCls} value={String(form.city ?? '')} onChange={(e) => setForm({ ...form, city: e.target.value })} /></Field>
                <Field label="Provinsi"><input className={inputCls} value={String(form.province ?? '')} onChange={(e) => setForm({ ...form, province: e.target.value })} /></Field>
              </div>
              <Field label="Alamat"><input className={inputCls} value={String(form.address ?? '')} onChange={(e) => setForm({ ...form, address: e.target.value })} /></Field>
            </>
          )}

          {formKind === 'tahun' && (
            <>
              <Field label="Label Tahun Ajaran" required><input className={inputCls} required placeholder="2026/2027" value={String(form.label ?? '')} onChange={(e) => setForm({ ...form, label: e.target.value })} /></Field>
              <div className="grid gap-3 sm:grid-cols-2">
                <Field label="Tanggal Mulai" required><input type="date" className={inputCls} required value={String(form.startDate ?? '')} onChange={(e) => setForm({ ...form, startDate: e.target.value })} /></Field>
                <Field label="Tanggal Selesai" required><input type="date" className={inputCls} required value={String(form.endDate ?? '')} onChange={(e) => setForm({ ...form, endDate: e.target.value })} /></Field>
              </div>
              <label className="flex items-center gap-2 text-sm text-slate-700"><input type="checkbox" checked={Boolean(form.isActive)} onChange={(e) => setForm({ ...form, isActive: e.target.checked })} /> Tahun ajaran aktif</label>
            </>
          )}

          {formKind === 'semester' && (
            <>
              <div className="grid gap-3 sm:grid-cols-2">
                <Field label="Tahun Ajaran" required>
                  <select className={selectCls} required value={String(form.academicYearId ?? '')} onChange={(e) => setForm({ ...form, academicYearId: e.target.value })}>
                    <option value="">Pilih tahun ajaran</option>
                    {(yearsQ.data ?? []).map((y) => <option key={y.id} value={y.id}>{y.label}</option>)}
                  </select>
                </Field>
                <Field label="Semester" required>
                  <select className={selectCls} value={String(form.name ?? 'Ganjil')} onChange={(e) => setForm({ ...form, name: e.target.value })}>
                    <option value="Ganjil">Ganjil</option><option value="Genap">Genap</option>
                  </select>
                </Field>
                <Field label="Minggu Efektif"><input type="number" className={inputCls} value={String(form.effectiveWeeks ?? 18)} onChange={(e) => setForm({ ...form, effectiveWeeks: Number(e.target.value) })} /></Field>
              </div>
              <label className="flex items-center gap-2 text-sm text-slate-700"><input type="checkbox" checked={Boolean(form.isActive)} onChange={(e) => setForm({ ...form, isActive: e.target.checked })} /> Semester aktif</label>
            </>
          )}

          {formKind === 'mapel' && (
            <>
              <div className="grid gap-3 sm:grid-cols-2">
                <Field label="Kode" required><input className={inputCls} required value={String(form.code ?? '')} onChange={(e) => setForm({ ...form, code: e.target.value })} /></Field>
                <Field label="Fase" required>
                  <select className={selectCls} value={String(form.phase ?? 'E')} onChange={(e) => setForm({ ...form, phase: e.target.value })}>
                    {['A', 'B', 'C', 'D', 'E', 'F'].map((p) => <option key={p} value={p}>Fase {p}</option>)}
                  </select>
                </Field>
              </div>
              <Field label="Nama Mata Pelajaran" required><input className={inputCls} required value={String(form.name ?? '')} onChange={(e) => setForm({ ...form, name: e.target.value })} /></Field>
              <div className="grid gap-3 sm:grid-cols-2">
                <Field label="Kelompok"><input className={inputCls} value={String(form.groupName ?? '')} onChange={(e) => setForm({ ...form, groupName: e.target.value })} /></Field>
                <Field label="Alokasi JP / Minggu"><input type="number" className={inputCls} value={String(form.weeklyHours ?? 3)} onChange={(e) => setForm({ ...form, weeklyHours: Number(e.target.value) })} /></Field>
              </div>
            </>
          )}

          {formKind === 'kelas' && (
            <>
              <div className="grid gap-3 sm:grid-cols-3">
                <Field label="Nama Kelas" required><input className={inputCls} required placeholder="X-A" value={String(form.name ?? '')} onChange={(e) => setForm({ ...form, name: e.target.value })} /></Field>
                <Field label="Tingkat" required><input className={inputCls} required placeholder="10" value={String(form.gradeLevel ?? '')} onChange={(e) => setForm({ ...form, gradeLevel: e.target.value })} /></Field>
                <Field label="Fase" required>
                  <select className={selectCls} value={String(form.phase ?? 'E')} onChange={(e) => setForm({ ...form, phase: e.target.value })}>
                    {['A', 'B', 'C', 'D', 'E', 'F'].map((p) => <option key={p} value={p}>Fase {p}</option>)}
                  </select>
                </Field>
              </div>
              <div className="grid gap-3 sm:grid-cols-2">
                <Field label="Wali Kelas"><input className={inputCls} value={String(form.homeroomTeacher ?? '')} onChange={(e) => setForm({ ...form, homeroomTeacher: e.target.value })} /></Field>
                <Field label="Kapasitas"><input type="number" className={inputCls} value={String(form.capacity ?? 32)} onChange={(e) => setForm({ ...form, capacity: Number(e.target.value) })} /></Field>
              </div>
            </>
          )}

          {formKind === 'siswa' && (
            <>
              <div className="grid gap-3 sm:grid-cols-2">
                <Field label="NIS" required><input className={inputCls} required value={String(form.nis ?? '')} onChange={(e) => setForm({ ...form, nis: e.target.value })} /></Field>
                <Field label="NISN"><input className={inputCls} value={String(form.nisn ?? '')} onChange={(e) => setForm({ ...form, nisn: e.target.value })} /></Field>
              </div>
              <Field label="Nama Lengkap" required><input className={inputCls} required value={String(form.fullName ?? '')} onChange={(e) => setForm({ ...form, fullName: e.target.value })} /></Field>
              <div className="grid gap-3 sm:grid-cols-3">
                <Field label="Jenis Kelamin" required>
                  <select className={selectCls} value={String(form.gender ?? 'L')} onChange={(e) => setForm({ ...form, gender: e.target.value })}>
                    <option value="L">Laki-laki</option><option value="P">Perempuan</option>
                  </select>
                </Field>
                <Field label="Kelas" required>
                  <select className={selectCls} required value={String(form.classId ?? '')} onChange={(e) => setForm({ ...form, classId: e.target.value })}>
                    <option value="">Pilih kelas</option>
                    {(classesQ.data ?? []).map((c) => <option key={c.id} value={c.id}>{c.name}</option>)}
                  </select>
                </Field>
                <Field label="Status" required>
                  <select className={selectCls} value={String(form.status ?? 'aktif')} onChange={(e) => setForm({ ...form, status: e.target.value })}>
                    <option value="aktif">Aktif</option><option value="mutasi">Mutasi</option><option value="lulus">Lulus</option>
                  </select>
                </Field>
              </div>
              <Field label="Email Google Siswa (opsional)" hint="Digunakan untuk akses Portal Ujian Siswa bila dipilih sebagai peserta ujian.">
                <input
                  type="email"
                  className={inputCls}
                  placeholder="nama.siswa@belajar.id"
                  value={String(form.email ?? '')}
                  onChange={(e) => setForm({ ...form, email: e.target.value.toLowerCase() })}
                />
              </Field>
            </>
          )}

          {formKind === 'kurikulum' && (
            <>
              <div className="grid gap-3 sm:grid-cols-2">
                <Field label="Kode" required><input className={inputCls} required value={String(form.code ?? '')} onChange={(e) => setForm({ ...form, code: e.target.value })} /></Field>
                <Field label="Tahun Berlaku"><input className={inputCls} value={String(form.effectiveYear ?? '')} onChange={(e) => setForm({ ...form, effectiveYear: e.target.value })} /></Field>
              </div>
              <Field label="Nama Kurikulum" required><input className={inputCls} required value={String(form.name ?? '')} onChange={(e) => setForm({ ...form, name: e.target.value })} /></Field>
              <label className="flex items-center gap-2 text-sm text-slate-700"><input type="checkbox" checked={Boolean(form.isActive)} onChange={(e) => setForm({ ...form, isActive: e.target.checked })} /> Versi kurikulum aktif</label>
            </>
          )}

          <div className="flex justify-end gap-2 border-t border-slate-200 pt-4">
            <Button variant="secondary" onClick={() => setModalOpen(false)}>Batal</Button>
            <Button type="submit">Simpan</Button>
          </div>
        </form>
      </Modal>

      {/* Student Excel Import Modal */}
      <Modal
        open={importModalOpen}
        title="Impor Data Siswa dari Excel"
        onClose={() => setImportModalOpen(false)}
        wide
      >
        <div className="space-y-4">
          <div className="flex flex-col gap-3 rounded-lg border border-blue-200 bg-blue-50/60 p-4 sm:flex-row sm:items-center sm:justify-between">
            <div className="flex items-start gap-2.5">
              <FileSpreadsheet className="mt-0.5 h-5 w-5 shrink-0 text-blue-700" />
              <div className="text-xs text-slate-700">
                <p className="font-semibold text-slate-900">Langkah 1 — Gunakan template resmi</p>
                <p className="mt-0.5">
                  Template memuat kolom NIS, NISN, Nama Lengkap, Jenis Kelamin (L/P), Nama Kelas, Status, serta daftar kelas terdaftar pada lembar petunjuk.
                </p>
              </div>
            </div>
            <Button
              variant="secondary"
              size="sm"
              onClick={() => downloadStudentTemplateExcel(classesQ.data ?? [])}
            >
              <Download className="h-4 w-4" /> Unduh Template
            </Button>
          </div>

          <div className="grid gap-3 sm:grid-cols-2">
            <Field label="Kelas Default (opsional)" hint="Digunakan jika kolom Nama Kelas di Excel kosong.">
              <select
                className={selectCls}
                value={importFallbackClassId}
                onChange={(e) => setImportFallbackClassId(e.target.value)}
              >
                <option value="">Wajib cocok dari kolom Nama Kelas</option>
                {(classesQ.data ?? []).map((c) => (
                  <option key={c.id} value={c.id}>{c.name}</option>
                ))}
              </select>
            </Field>
            <Field label="Langkah 2 — Pilih berkas Excel (.xlsx, .xls, .csv)" hint="Maksimal 5 MB.">
              <input
                ref={fileInputRef}
                type="file"
                accept=".xlsx,.xls,.csv"
                onChange={(e) => {
                  const f = e.target.files?.[0];
                  void handleExcelFileChange(f);
                  if (fileInputRef.current) fileInputRef.current.value = '';
                }}
                className="w-full rounded-md border border-slate-300 bg-white px-3 py-1.5 text-xs text-slate-700 file:mr-3 file:rounded file:border-0 file:bg-blue-700 file:px-3 file:py-1 file:text-xs file:font-medium file:text-white hover:file:bg-blue-800"
              />
            </Field>
          </div>

          {parsingExcel && <p className="text-xs text-slate-600">Membaca dan memvalidasi berkas...</p>}

          {importRows.length > 0 && (
            <>
              <div className="flex flex-wrap items-center gap-x-5 gap-y-1 rounded-md border border-slate-200 bg-slate-50 px-4 py-2.5 text-xs tabular-nums">
                <span className="text-slate-600">Berkas: <strong className="text-slate-900">{importFileName}</strong></span>
                <span className="text-emerald-700">Valid: <strong>{validImportRows.length}</strong></span>
                <span className="text-amber-700">Duplikat (dilewati): <strong>{dupImportCount}</strong></span>
                <span className="text-rose-700">Error: <strong>{errImportCount}</strong></span>
              </div>

              <div className="max-h-[45vh] overflow-auto rounded-md border border-slate-200">
                <table className="w-full text-left text-xs">
                  <thead className="sticky top-0 border-b border-slate-200 bg-slate-50 text-slate-600">
                    <tr>
                      <th className="px-3 py-2">Baris</th>
                      <th className="px-3 py-2">NIS</th>
                      <th className="px-3 py-2">Nama Lengkap</th>
                      <th className="px-3 py-2">L/P</th>
                      <th className="px-3 py-2">Kelas</th>
                      <th className="px-3 py-2">Status</th>
                      <th className="px-3 py-2">Validasi</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-slate-200">
                    {importRows.map((r) => (
                      <tr
                        key={`${r.rowNumber}-${r.nis}`}
                        className={
                          r.validation === 'error'
                            ? 'bg-rose-50/50'
                            : r.validation === 'duplicate'
                            ? 'bg-amber-50/40'
                            : ''
                        }
                      >
                        <td className="px-3 py-2 font-mono tabular-nums text-slate-500">{r.rowNumber}</td>
                        <td className="px-3 py-2 font-mono tabular-nums">{r.nis || '-'}</td>
                        <td className="px-3 py-2 font-medium text-slate-900">{r.fullName || '-'}</td>
                        <td className="px-3 py-2">{r.gender}</td>
                        <td className="px-3 py-2">{r.classLabel || '-'}</td>
                        <td className="px-3 py-2 capitalize">{r.status}</td>
                        <td
                          className={`px-3 py-2 font-medium ${
                            r.validation === 'valid'
                              ? 'text-emerald-700'
                              : r.validation === 'duplicate'
                              ? 'text-amber-700'
                              : 'text-rose-700'
                          }`}
                        >
                          {r.message}
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            </>
          )}

          <div className="flex justify-end gap-2 border-t border-slate-200 pt-4">
            <Button variant="secondary" onClick={() => setImportModalOpen(false)}>Batal</Button>
            <Button
              disabled={importingStudents || validImportRows.length === 0}
              onClick={() => void handleConfirmImportStudents()}
            >
              <Upload className="h-4 w-4" />
              {importingStudents
                ? 'Mengimpor...'
                : `Impor ${validImportRows.length} Siswa`}
            </Button>
          </div>
        </div>
      </Modal>

      <ConfirmModal
        open={Boolean(confirmDel)}
        title="Konfirmasi Hapus Data"
        description={`Yakin ingin menghapus "${confirmDel?.label ?? ''}"? Tindakan ini tidak dapat dibatalkan.`}
        onConfirm={() => void handleDelete()}
        onCancel={() => setConfirmDel(null)}
      />
    </div>
  );
}
