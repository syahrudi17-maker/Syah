import { useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { GraduationCap, LogIn, ShieldCheck, Users } from 'lucide-react';
import { useAuth } from '../contexts/AuthContext.tsx';
import { ErrorBanner } from '../components/ui/Primitives.tsx';

export function LoginPage() {
  const { signInWithGoogle, authError } = useAuth();
  const navigate = useNavigate();
  const [portal, setPortal] = useState<'guru' | 'siswa'>('guru');
  const [loading, setLoading] = useState(false);

  const handleLogin = async () => {
    setLoading(true);
    try {
      await signInWithGoogle(portal);
      if (portal === 'siswa') {
        navigate('/ujian-siswa');
      }
    } catch {
      // handled by context
    } finally {
      setLoading(false);
    }
  };

  return (
    <div className="grid min-h-screen bg-slate-50 lg:grid-cols-2">
      {/* Left: Visual Academic Campus Panel */}
      <div className="relative hidden overflow-hidden bg-[#0f1f3a] lg:flex lg:flex-col lg:justify-between">
        <img
          src="/src/assets/images/school_campus_hero_1797684917426.jpg"
          alt="Lingkungan sekolah modern SIM-Pembelajaran"
          referrerPolicy="no-referrer"
          className="absolute inset-0 h-full w-full object-cover opacity-55"
        />
        <div className="absolute inset-0 bg-gradient-to-t from-[#0a1426]/95 via-[#0f1f3a]/60 to-[#0f1f3a]/40" />
        <div className="relative z-10 p-10">
          <div className="flex items-center gap-2.5 text-white">
            <GraduationCap className="h-7 w-7 text-blue-300" />
            <span className="text-lg font-semibold tracking-tight">SIM-Pembelajaran</span>
          </div>
        </div>
        <div className="relative z-10 p-10 text-white">
          <h1 className="max-w-lg text-3xl font-semibold leading-tight tracking-tight [text-wrap:balance]">
            Satu ekosistem terintegrasi untuk pembelajaran, LKPD, dan ujian berbasis LaTeX.
          </h1>
          <p className="mt-4 max-w-lg text-sm leading-relaxed text-slate-200">
            Dilengkapi dua pintu masuk terpisah: Portal Guru &amp; Admin untuk manajemen perangkat ajar, serta Portal Ujian Siswa khusus peserta terpilih.
          </p>
          <div className="mt-6 flex flex-wrap items-center gap-x-4 gap-y-1 text-xs text-slate-300">
            <span>Kurikulum Nasional</span>
            <span aria-hidden="true">·</span>
            <span>LKPD Otomatis &amp; PDF</span>
            <span aria-hidden="true">·</span>
            <span>5 Jenis Soal &amp; LaTeX</span>
            <span aria-hidden="true">·</span>
            <span>Asia/Jakarta</span>
          </div>
        </div>
      </div>

      {/* Right: Dual Portal Sign-In Panel */}
      <div className="flex items-center justify-center p-6 sm:p-10">
        <div className="w-full max-w-md rounded-lg border border-slate-200 bg-white p-8">
          <div className="mb-6 flex items-center gap-2.5 text-[#0f1f3a] lg:hidden">
            <GraduationCap className="h-6 w-6 text-blue-700" />
            <span className="text-base font-semibold tracking-tight">SIM-Pembelajaran</span>
          </div>

          {/* Portal Switcher */}
          <div className="mb-6 grid grid-cols-2 gap-1 rounded-lg bg-slate-100 p-1">
            <button
              type="button"
              onClick={() => setPortal('guru')}
              className={`inline-flex items-center justify-center gap-1.5 rounded-md py-2 text-xs font-semibold transition-colors ${
                portal === 'guru' ? 'bg-white text-[#0f1f3a] shadow-sm' : 'text-slate-600 hover:text-slate-900'
              }`}
            >
              <ShieldCheck className="h-3.5 w-3.5" /> Portal Guru / Admin
            </button>
            <button
              type="button"
              onClick={() => setPortal('siswa')}
              className={`inline-flex items-center justify-center gap-1.5 rounded-md py-2 text-xs font-semibold transition-colors ${
                portal === 'siswa' ? 'bg-white text-emerald-800 shadow-sm' : 'text-slate-600 hover:text-slate-900'
              }`}
            >
              <Users className="h-3.5 w-3.5" /> Portal Ujian Siswa
            </button>
          </div>

          {portal === 'guru' ? (
            <>
              <h2 className="text-2xl font-semibold tracking-tight text-slate-900">
                Masuk Guru &amp; Admin
              </h2>
              <p className="mt-2 text-sm text-slate-600">
                Gunakan akun Google resmi sekolah untuk mengelola perangkat pembelajaran, LKPD, bank soal, sesi ujian, dan rekap penilaian.
              </p>
            </>
          ) : (
            <>
              <h2 className="text-2xl font-semibold tracking-tight text-slate-900">
                Masuk Ujian Siswa
              </h2>
              <p className="mt-2 text-sm text-slate-600">
                Gunakan akun Google siswa yang sudah didaftarkan oleh admin/guru soal untuk mengakses ujian aktif yang ditetapkan kepada Anda.
              </p>
            </>
          )}

          {authError && (
            <div className="mt-4">
              <ErrorBanner message={authError} />
            </div>
          )}

          <button
            type="button"
            onClick={() => void handleLogin()}
            disabled={loading}
            className={`mt-6 flex w-full items-center justify-center gap-2.5 rounded-md px-4 py-2.5 text-sm font-medium text-white transition-colors disabled:opacity-60 ${
              portal === 'guru'
                ? 'bg-blue-700 hover:bg-blue-800'
                : 'bg-emerald-700 hover:bg-emerald-800'
            }`}
          >
            <LogIn className="h-4 w-4" />
            {loading
              ? 'Menghubungkan...'
              : portal === 'guru'
              ? 'Masuk Guru / Admin dengan Google'
              : 'Masuk Ujian Siswa dengan Google'}
          </button>

          <div className="mt-6 border-t border-slate-200 pt-5">
            <div className="flex items-start gap-2.5 text-xs text-slate-600">
              <ShieldCheck
                className={`mt-0.5 h-4 w-4 shrink-0 ${
                  portal === 'guru' ? 'text-blue-700' : 'text-emerald-700'
                }`}
              />
              <p className="leading-relaxed">
                {portal === 'guru'
                  ? 'Akses data dipisahkan secara ketat per peran (Administrator & Guru). Setiap perubahan penting dicatat otomatis pada log audit sistem.'
                  : 'Hanya siswa dengan email Google yang dipilih oleh admin soal yang dapat membuka dan mengerjakan ujian. Jawaban dikirim langsung dengan pengaman satu kali kumpul.'}
              </p>
            </div>
          </div>
        </div>
      </div>
    </div>
  );
}
