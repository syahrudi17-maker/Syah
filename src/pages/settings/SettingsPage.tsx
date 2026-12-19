import { useState, useEffect } from 'react';
import { Save } from 'lucide-react';
import { useAuth } from '../../contexts/AuthContext.tsx';
import { useToast } from '../../contexts/ToastContext.tsx';
import { Button, Field, PageHeader, Panel, inputCls } from '../../components/ui/Primitives.tsx';

export function SettingsPage() {
  const { profile, user, isAdmin, updateProfileData } = useAuth();
  const { notify } = useToast();
  const [saving, setSaving] = useState(false);

  const [displayName, setDisplayName] = useState('');
  const [nip, setNip] = useState('');
  const [nuptk, setNuptk] = useState('');
  const [specialty, setSpecialty] = useState('');
  const [phone, setPhone] = useState('');

  useEffect(() => {
    setDisplayName(profile?.displayName || user?.displayName || '');
    setNip(profile?.nip || '');
    setNuptk(profile?.nuptk || '');
    setSpecialty(profile?.specialty || '');
    setPhone(profile?.phone || '');
  }, [profile, user]);

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setSaving(true);
    try {
      await updateProfileData({ displayName, nip, nuptk, specialty, phone });
      notify('Profil guru berhasil diperbarui.');
    } catch (err) {
      notify(err instanceof Error ? err.message : 'Gagal memperbarui profil.', 'error');
    } finally {
      setSaving(false);
    }
  };

  return (
    <div className="space-y-6">
      <PageHeader
        title="Profil & Pengaturan Akun"
        subtitle="Identitas ini digunakan otomatis pada Rencana Pembelajaran Mendalam, Jurnal Harian, dan ekspor laporan."
      />

      <div className="grid gap-6 lg:grid-cols-3">
        <Panel className="p-6 lg:col-span-2">
          <h2 className="mb-4 text-sm font-semibold text-slate-900">Data Profil Pendidik</h2>
          <form onSubmit={(e) => void handleSubmit(e)} className="space-y-4">
            <div className="grid gap-4 sm:grid-cols-2">
              <Field label="Nama Lengkap & Gelar" required>
                <input className={inputCls} required value={displayName} onChange={(e) => setDisplayName(e.target.value)} />
              </Field>
              <Field label="Email Akun (Google)">
                <input className={inputCls} disabled value={user?.email || ''} />
              </Field>
              <Field label="NIP">
                <input className={inputCls} value={nip} onChange={(e) => setNip(e.target.value)} placeholder="Contoh: 198501012010011005" />
              </Field>
              <Field label="NUPTK">
                <input className={inputCls} value={nuptk} onChange={(e) => setNuptk(e.target.value)} />
              </Field>
              <Field label="Bidang Studi / Keahlian">
                <input className={inputCls} value={specialty} onChange={(e) => setSpecialty(e.target.value)} placeholder="Contoh: Informatika" />
              </Field>
              <Field label="Nomor Telepon">
                <input className={inputCls} value={phone} onChange={(e) => setPhone(e.target.value)} />
              </Field>
            </div>
            <div className="flex justify-end border-t border-slate-200 pt-4">
              <Button type="submit" disabled={saving}>
                <Save className="h-4 w-4" />
                {saving ? 'Menyimpan...' : 'Simpan Profil'}
              </Button>
            </div>
          </form>
        </Panel>

        <Panel className="p-6">
          <h2 className="mb-3 text-sm font-semibold text-slate-900">Informasi Akses & Sistem</h2>
          <dl className="space-y-3 text-sm">
            <div>
              <dt className="text-xs text-slate-500">Peran Pengguna</dt>
              <dd className="font-medium text-slate-900">{isAdmin ? 'Administrator Sekolah' : 'Guru Mata Pelajaran'}</dd>
            </div>
            <div>
              <dt className="text-xs text-slate-500">Zona Waktu</dt>
              <dd className="font-mono text-slate-900">Asia/Jakarta (WIB)</dd>
            </div>
            <div>
              <dt className="text-xs text-slate-500">Arsitektur Skema Referensi</dt>
              <dd className="text-xs text-slate-600 leading-relaxed">
                Berkas skema PostgreSQL 15+ (<code className="font-mono">database/sim_pembelajaran_database.sql</code>) dan spesifikasi REST API Laravel tersedia di repositori proyek untuk kebutuhan deployment produksi mandiri.
              </dd>
            </div>
          </dl>
        </Panel>
      </div>
    </div>
  );
}
