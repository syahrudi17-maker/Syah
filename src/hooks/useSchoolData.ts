import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import {
  createDocRecord,
  deleteDocRecord,
  listActivityLogs,
  listDocs,
  updateDocRecord,
} from '../services/firestoreService.ts';
import type {
  AcademicYear,
  AnnualProgram,
  AssessmentInstrument,
  AssessmentResult,
  CalendarEvent,
  CurriculumVersion,
  ExamAttempt,
  ExamSession,
  KktpCriterion,
  LearningObjective,
  LearningOutcome,
  LearningPath,
  LearningPlan,
  LkpdDocument,
  MasteryEvaluation,
  MediaFile,
  QuestionItem,
  School,
  SchoolClass,
  Semester,
  SemesterProgram,
  Student,
  StudentAttendance,
  Subject,
  TeachingJournal,
  TeachingSchedule,
  TeachingSession,
} from '../types/index.ts';
import { useAuth } from '../contexts/AuthContext.tsx';

export function useCollectionQuery<T extends { id: string }>(
  collectionName: string,
  enabled = true,
  maxItems = 250
) {
  const { user, authReady } = useAuth();
  return useQuery<T[]>({
    queryKey: [collectionName, user?.uid],
    queryFn: () => listDocs<T>(collectionName, [], maxItems),
    enabled: authReady && Boolean(user) && enabled,
    staleTime: 30_000,
  });
}

export function useSchools() { return useCollectionQuery<School>('schools'); }
export function useAcademicYears() { return useCollectionQuery<AcademicYear>('academic_years'); }
export function useSemesters() { return useCollectionQuery<Semester>('semesters'); }
export function useSubjects() { return useCollectionQuery<Subject>('subjects'); }
export function useClasses() { return useCollectionQuery<SchoolClass>('classes'); }
export function useStudents() { return useCollectionQuery<Student>('students', true, 1000); }
export function useCurriculumVersions() { return useCollectionQuery<CurriculumVersion>('curriculum_versions'); }
export function useLearningOutcomes() { return useCollectionQuery<LearningOutcome>('learning_outcomes'); }
export function useLearningObjectives() { return useCollectionQuery<LearningObjective>('learning_objectives'); }
export function useLearningPaths() { return useCollectionQuery<LearningPath>('learning_paths'); }
export function useCalendarEvents() { return useCollectionQuery<CalendarEvent>('calendar_events'); }
export function useAnnualPrograms() { return useCollectionQuery<AnnualProgram>('annual_programs'); }
export function useSemesterPrograms() { return useCollectionQuery<SemesterProgram>('semester_programs'); }
export function useMediaFiles() { return useCollectionQuery<MediaFile>('media_files', true, 1000); }
export function useLearningPlans() { return useCollectionQuery<LearningPlan>('learning_plans'); }
export function useTeachingSchedules() { return useCollectionQuery<TeachingSchedule>('teaching_schedules'); }
export function useTeachingSessions() { return useCollectionQuery<TeachingSession>('teaching_sessions'); }
export function useTeachingJournals() { return useCollectionQuery<TeachingJournal>('teaching_journals'); }
export function useStudentAttendances() { return useCollectionQuery<StudentAttendance>('student_attendances', true, 1000); }
export function useAssessmentInstruments() { return useCollectionQuery<AssessmentInstrument>('assessment_instruments'); }
export function useAssessmentResults() { return useCollectionQuery<AssessmentResult>('assessment_results', true, 1000); }
export function useKktpCriteria() { return useCollectionQuery<KktpCriterion>('kktp_criteria'); }
export function useMasteryEvaluations() { return useCollectionQuery<MasteryEvaluation>('mastery_evaluations'); }
export function useLkpdDocuments() { return useCollectionQuery<LkpdDocument>('lkpd_documents', true, 500); }
export function useQuestions() { return useCollectionQuery<QuestionItem>('questions', true, 1000); }
export function useExamSessions() { return useCollectionQuery<ExamSession>('exam_sessions', true, 200); }
export function useExamAttempts() { return useCollectionQuery<ExamAttempt>('exam_attempts', true, 1000); }

export function useActivityLogs() {
  const { user, authReady } = useAuth();
  return useQuery({
    queryKey: ['activity_logs', user?.uid],
    queryFn: () => listActivityLogs(80),
    enabled: authReady && Boolean(user),
    staleTime: 20_000,
  });
}

export function useCrudMutations(collectionName: string, moduleLabel: string) {
  const qc = useQueryClient();
  const invalidate = () => {
    void qc.invalidateQueries({ queryKey: [collectionName] });
    void qc.invalidateQueries({ queryKey: ['activity_logs'] });
  };

  const create = useMutation({
    mutationFn: (vars: { data: Record<string, unknown>; detail: string }) =>
      createDocRecord(collectionName, vars.data, { module: moduleLabel, action: 'Tambah Data', detail: vars.detail }),
    onSuccess: invalidate,
  });

  const update = useMutation({
    mutationFn: (vars: { id: string; data: Record<string, unknown>; detail: string }) =>
      updateDocRecord(collectionName, vars.id, vars.data, { module: moduleLabel, action: 'Ubah Data', detail: vars.detail }),
    onSuccess: invalidate,
  });

  const remove = useMutation({
    mutationFn: (vars: { id: string; detail: string }) =>
      deleteDocRecord(collectionName, vars.id, { module: moduleLabel, action: 'Hapus Data', detail: vars.detail }),
    onSuccess: invalidate,
  });

  return { create, update, remove, invalidate };
}
