import { BrowserRouter, Navigate, Route, Routes, useLocation } from 'react-router-dom';
import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import { ErrorBoundary } from './components/ErrorBoundary.tsx';
import { AuthProvider, useAuth } from './contexts/AuthContext.tsx';
import { ToastProvider } from './contexts/ToastContext.tsx';
import { AppLayout } from './layouts/AppLayout.tsx';
import { LoginPage } from './pages/LoginPage.tsx';
import { DashboardPage } from './pages/dashboard/DashboardPage.tsx';
import { CurriculumPage } from './pages/curriculum/CurriculumPage.tsx';
import { AcademicProgramPage } from './pages/academic-program/AcademicProgramPage.tsx';
import { LearningPlanPage } from './pages/learning-plan/LearningPlanPage.tsx';
import { SchedulePage } from './pages/schedule/SchedulePage.tsx';
import { JournalPage } from './pages/journal/JournalPage.tsx';
import { AttendancePage } from './pages/attendance/AttendancePage.tsx';
import { MediaPage } from './pages/media/MediaPage.tsx';
import { DriveWorkspacePage } from './pages/drive/DriveWorkspacePage.tsx';
import { AssessmentPage } from './pages/assessment/AssessmentPage.tsx';
import { QuestionBankExamPage } from './pages/exam/QuestionBankExamPage.tsx';
import { StudentExamPortalPage } from './pages/exam/StudentExamPortalPage.tsx';
import { KktpPage } from './pages/kktp/KktpPage.tsx';
import { ReportsPage } from './pages/reports/ReportsPage.tsx';
import { MasterDataPage } from './pages/master/MasterDataPage.tsx';
import { SettingsPage } from './pages/settings/SettingsPage.tsx';

const queryClient = new QueryClient({
  defaultOptions: {
    queries: {
      retry: 1,
      refetchOnWindowFocus: false,
    },
  },
});

function AppRoutes() {
  const { user, profile, isAdmin, authReady } = useAuth();
  const location = useLocation();

  if (!authReady) {
    return (
      <div className="flex min-h-screen items-center justify-center bg-slate-50 text-sm text-slate-600">
        Memuat sesi SIM-Pembelajaran...
      </div>
    );
  }

  // Dedicated Student Exam Portal route works independently for both signed-out and signed-in users
  if (location.pathname.startsWith('/ujian-siswa')) {
    return <StudentExamPortalPage />;
  }

  if (!user) {
    return <LoginPage />;
  }

  // Enforce strict portal separation: users with 'siswa' role only access the Exam Portal
  if (!isAdmin && profile?.role === 'siswa') {
    return <Navigate to="/ujian-siswa" replace />;
  }

  return (
    <AppLayout>
      <Routes>
        <Route path="/" element={<DashboardPage />} />
        <Route path="/kurikulum" element={<CurriculumPage />} />
        <Route path="/program" element={<AcademicProgramPage />} />
        <Route path="/rencana" element={<LearningPlanPage />} />
        <Route path="/jadwal" element={<SchedulePage />} />
        <Route path="/jurnal" element={<JournalPage />} />
        <Route path="/presensi" element={<AttendancePage />} />
        <Route path="/media" element={<MediaPage />} />
        <Route path="/drive" element={<DriveWorkspacePage />} />
        <Route path="/asesmen" element={<AssessmentPage />} />
        <Route path="/ujian" element={<QuestionBankExamPage />} />
        <Route path="/kktp" element={<KktpPage />} />
        <Route path="/laporan" element={<ReportsPage />} />
        <Route path="/master" element={<MasterDataPage />} />
        <Route path="/pengaturan" element={<SettingsPage />} />
        <Route path="*" element={<Navigate to="/" replace />} />
      </Routes>
    </AppLayout>
  );
}

export default function App() {
  return (
    <ErrorBoundary>
      <QueryClientProvider client={queryClient}>
        <AuthProvider>
          <ToastProvider>
            <BrowserRouter>
              <AppRoutes />
            </BrowserRouter>
          </ToastProvider>
        </AuthProvider>
      </QueryClientProvider>
    </ErrorBoundary>
  );
}
