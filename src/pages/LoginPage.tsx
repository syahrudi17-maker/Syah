import { useState } from 'react';
import { GraduationCap, LogIn, ShieldCheck } from 'lucide-react';
import { useAuth } from '../contexts/AuthContext.tsx';
import { ErrorBanner } from '../components/ui/Primitives.tsx';

export function LoginPage() {
  const { signInWithGoogle, authError } = useAuth();
  const [loading, setLoading] = useState(false);

  const handleLogin = async () => {
    setLoading(true);
    try {
      await signInWithGoogle();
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
            Satu ekosistem terintegrasi untuk perangkat pembelajaran guru.
          </h1>
          <p className="mt-4 max-w-lg text-sm leading-relaxed text-slate-200">
            Kelola CP, TP, ATP, Kaldik, Prota, Prosem, Rencana Pembelajaran Mendalam, Jadwal Mengajar, Jurnal Harian, Daftar Hadir, Media, Asesmen, dan KKTP dalam satu basis data terpadu.
          </p>
          <div className="mt-6 flex flex-wrap items-center gap-x-4 gap-y-1 text-xs text-slate-300">
            <span>Kurikulum Nasional</span>
            <span aria-hidden="true">·</span>
            <span>9 Modul Terhubung</span>
            <span aria-hidden="true">·</span>
            <span>Ekspor PDF, DOCX, XLSX</span>
            <span aria-hidden="true">·</span>
            <span>Asia/Jakarta</span>
          </div>
        </div>
      </div>

      {/* Right: Sign-In Panel */}
      <div className="flex items-center justify-center p-6 sm:p-10">
        <div className="w-full max-w-md rounded-lg border border-slate-200 bg-white p-8">
          <div className="mb-6 flex items-center gap-2.5 text-[#0f1f3a] lg:hidden">
            <GraduationCap className="h-6 w-6 text-blue-700" />
            <span className="text-base font-semibold tracking-tight">SIM-Pembelajaran</span>
          </div>

          <h2 className="text-2xl font-semibold tracking-tight text-slate-900">
            Masuk ke Akun Sekolah
          </h2>
          <p className="mt-2 text-sm text-slate-600">
            Gunakan akun Google resmi sekolah untuk mengakses perangkat pembelajaran, kelas, jurnal harian, dan rekap penilaian Anda.
          </p>

          {authError && (
            <div className="mt-4">
              <ErrorBanner message={authError} />
            </div>
          )}

          <button
            type="button"
            onClick={() => void handleLogin()}
            disabled={loading}
            className="mt-6 flex w-full items-center justify-center gap-2.5 rounded-md bg-blue-700 px-4 py-2.5 text-sm font-medium text-white transition-colors hover:bg-blue-800 disabled:opacity-60"
          >
            <LogIn className="h-4 w-4" />
            {loading ? 'Menghubungkan...' : 'Masuk dengan Google'}
          </button>

          <div className="mt-6 border-t border-slate-200 pt-5">
            <div className="flex items-start gap-2.5 text-xs text-slate-600">
              <ShieldCheck className="mt-0.5 h-4 w-4 shrink-0 text-blue-700" />
              <p className="leading-relaxed">
                Akses data dipisahkan secara ketat per peran (Administrator &amp; Guru). Setiap perubahan penting dicatat otomatis pada log audit sistem.
              </p>
            </div>
          </div>
        </div>
      </div>
    </div>
  );
}
