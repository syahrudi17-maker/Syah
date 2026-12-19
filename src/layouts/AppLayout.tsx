import { useState, type ReactNode } from 'react';
import { Link, useLocation } from 'react-router-dom';
import {
  BarChart3,
  BookOpen,
  CalendarDays,
  CalendarRange,
  CheckSquare,
  ClipboardCheck,
  Database,
  FileCheck2,
  FileText,
  FolderOpen,
  GraduationCap,
  HardDrive,
  LayoutDashboard,
  LogOut,
  Menu,
  NotebookPen,
  Settings,
  Target,
  X,
} from 'lucide-react';
import { useAuth } from '../contexts/AuthContext.tsx';
import { cn } from '../utils/format.ts';

interface NavGroup {
  label: string;
  items: Array<{ to: string; label: string; icon: React.ComponentType<{ className?: string }> }>;
}

const NAV_GROUPS: NavGroup[] = [
  {
    label: 'Utama',
    items: [{ to: '/', label: 'Dashboard', icon: LayoutDashboard }],
  },
  {
    label: 'Perangkat Kurikulum',
    items: [
      { to: '/kurikulum', label: 'CP, TP, ATP', icon: BookOpen },
      { to: '/program', label: 'Kaldik, Prota, Prosem', icon: CalendarRange },
      { to: '/rencana', label: 'Rencana Pembelajaran', icon: FileText },
      { to: '/drive', label: 'Dokumen Google Drive', icon: HardDrive },
    ],
  },
  {
    label: 'Pelaksanaan',
    items: [
      { to: '/jadwal', label: 'Jadwal Mengajar', icon: CalendarDays },
      { to: '/jurnal', label: 'Jurnal Harian Guru', icon: NotebookPen },
      { to: '/presensi', label: 'Presensi Harian Siswa', icon: CheckSquare },
      { to: '/media', label: 'Media Pembelajaran', icon: FolderOpen },
    ],
  },
  {
    label: 'Penilaian',
    items: [
      { to: '/asesmen', label: 'Penilaian & Asesmen', icon: ClipboardCheck },
      { to: '/ujian', label: 'Bank Soal & Ujian', icon: FileCheck2 },
      { to: '/kktp', label: 'KKTP', icon: Target },
    ],
  },
  {
    label: 'Laporan & Pengaturan',
    items: [
      { to: '/laporan', label: 'Laporan & Ekspor', icon: BarChart3 },
      { to: '/master', label: 'Master Data', icon: Database },
      { to: '/pengaturan', label: 'Profil & Pengaturan', icon: Settings },
    ],
  },
];

const ROUTE_TITLES: Record<string, string> = {
  '/': 'Dashboard',
  '/kurikulum': 'CP, TP, ATP',
  '/program': 'Kaldik, Prota, Prosem',
  '/rencana': 'Rencana Pembelajaran Mendalam',
  '/jadwal': 'Jadwal Mengajar',
  '/jurnal': 'Jurnal Harian Guru',
  '/presensi': 'Presensi Harian Siswa',
  '/media': 'Media Pembelajaran',
  '/drive': 'Dokumen Google Drive & Sinkronisasi TP/ATP',
  '/asesmen': 'Penilaian & Asesmen',
  '/ujian': 'Bank Soal & Ujian Online',
  '/kktp': 'KKTP',
  '/laporan': 'Laporan Pembelajaran',
  '/master': 'Master Data Sekolah',
  '/pengaturan': 'Profil & Pengaturan Akun',
};

export function AppLayout({ children }: { children: ReactNode }) {
  const { pathname } = useLocation();
  const { profile, user, isAdmin, logout } = useAuth();
  const [sidebarOpen, setSidebarOpen] = useState(false);

  const currentTitle = ROUTE_TITLES[pathname] ?? 'SIM-Pembelajaran';
  const displayName = profile?.displayName || user?.displayName || user?.email || 'Pengguna';
  const avatarSrc = profile?.photoUrl || user?.photoURL || '/src/assets/images/teacher_portrait_default_1797684915360.jpg';

  const navContent = (
    <div className="flex h-full flex-col bg-[#0f1f3a] text-slate-200">
      <div className="flex h-16 items-center justify-between border-b border-white/10 px-5">
        <Link to="/" onClick={() => setSidebarOpen(false)} className="flex items-center gap-2.5 whitespace-nowrap shrink-0">
          <GraduationCap className="h-6 w-6 text-blue-300" />
          <span className="text-base font-semibold tracking-tight text-white">SIM-Pembelajaran</span>
        </Link>
        <button
          type="button"
          onClick={() => setSidebarOpen(false)}
          className="rounded-md p-1 text-slate-300 hover:bg-white/10 lg:hidden"
          aria-label="Tutup menu"
        >
          <X className="h-5 w-5" />
        </button>
      </div>

      <nav className="flex-1 overflow-y-auto px-3 py-4" aria-label="Navigasi utama">
        {NAV_GROUPS.map((group) => (
          <div key={group.label} className="mb-5">
            <div className="mb-1.5 px-3 text-[11px] font-medium tracking-wide text-slate-400">
              {group.label}
            </div>
            <div className="space-y-0.5">
              {group.items.map((item) => {
                const Icon = item.icon;
                const active = pathname === item.to;
                return (
                  <Link
                    key={item.to}
                    to={item.to}
                    onClick={() => setSidebarOpen(false)}
                    className={cn(
                      'flex items-center gap-2.5 rounded-md px-3 py-2 text-sm whitespace-nowrap transition-colors duration-150',
                      active
                        ? 'bg-blue-700 font-medium text-white'
                        : 'text-slate-300 hover:bg-white/10 hover:text-white'
                    )}
                  >
                    <Icon className="h-4 w-4 shrink-0" />
                    <span className="truncate">{item.label}</span>
                  </Link>
                );
              })}
            </div>
          </div>
        ))}
      </nav>

      <div className="border-t border-white/10 p-3">
        <div className="flex items-center gap-2.5 px-2 py-1.5">
          <img
            src={avatarSrc}
            alt={displayName}
            referrerPolicy="no-referrer"
            className="h-9 w-9 rounded-md object-cover bg-slate-700 shrink-0"
          />
          <div className="min-w-0 flex-1">
            <div className="truncate text-sm font-medium text-white">{displayName}</div>
            <div className="truncate text-xs text-slate-400">
              {isAdmin ? 'Administrator' : 'Guru'} · Asia/Jakarta
            </div>
          </div>
        </div>
        <button
          type="button"
          onClick={() => void logout()}
          className="mt-2 flex w-full items-center justify-center gap-2 rounded-md border border-white/15 px-3 py-1.5 text-xs font-medium text-slate-200 hover:bg-white/10"
        >
          <LogOut className="h-3.5 w-3.5" />
          Keluar
        </button>
      </div>
    </div>
  );

  return (
    <div className="flex min-h-screen bg-slate-50">
      {/* Desktop Sidebar */}
      <aside className="no-print hidden lg:fixed lg:inset-y-0 lg:flex lg:w-[260px] lg:flex-col">
        {navContent}
      </aside>

      {/* Mobile Drawer */}
      {sidebarOpen && (
        <div className="no-print fixed inset-0 z-50 flex lg:hidden">
          <div className="fixed inset-0 bg-slate-900/50" onClick={() => setSidebarOpen(false)} />
          <aside className="relative z-10 w-[260px] max-w-[85vw]">{navContent}</aside>
        </div>
      )}

      {/* Main Content */}
      <div className="flex min-w-0 flex-1 flex-col lg:pl-[260px]">
        <header className="no-print sticky top-0 z-30 flex h-16 items-center justify-between gap-4 border-b border-slate-200 bg-white px-4 sm:px-6">
          <div className="flex min-w-0 items-center gap-3">
            <button
              type="button"
              onClick={() => setSidebarOpen(true)}
              className="rounded-md p-2 text-slate-600 hover:bg-slate-100 lg:hidden"
              aria-label="Buka menu navigasi"
            >
              <Menu className="h-5 w-5" />
            </button>
            <div className="flex min-w-0 items-center gap-2 text-sm text-slate-500">
              <span className="hidden whitespace-nowrap sm:inline">SIM-Pembelajaran</span>
              <span className="hidden sm:inline" aria-hidden="true">/</span>
              <span className="truncate font-medium text-slate-900">{currentTitle}</span>
            </div>
          </div>

          <div className="flex items-center gap-3 shrink-0">
            <span className="hidden text-xs text-slate-500 md:inline">
              {isAdmin ? 'Administrator Sekolah' : 'Guru Mata Pelajaran'}
            </span>
            <Link
              to="/rencana"
              className="inline-flex items-center rounded-md bg-blue-700 px-3.5 py-2 text-xs font-medium text-white whitespace-nowrap hover:bg-blue-800"
            >
              Susun Rencana
            </Link>
          </div>
        </header>

        <main className="mx-auto w-full max-w-[1360px] flex-1 p-4 sm:p-6">
          {children}
        </main>
      </div>
    </div>
  );
}
