export interface BaseDoc {
  id: string;
  ownerId: string;
  createdAt?: unknown;
  updatedAt?: unknown;
}

export interface UserProfile {
  uid: string;
  displayName: string;
  email: string;
  nip?: string;
  nuptk?: string;
  role: 'admin' | 'guru' | 'siswa';
  specialty?: string;
  phone?: string;
  schoolId?: string;
  photoUrl?: string;
  createdAt?: unknown;
  updatedAt?: unknown;
}

export interface School extends BaseDoc {
  name: string;
  npsn?: string;
  educationLevel: string;
  address?: string;
  city?: string;
  province?: string;
  principalName?: string;
  principalNip?: string;
  timezone: string;
}

export interface AcademicYear extends BaseDoc {
  label: string;
  startDate: string;
  endDate: string;
  isActive: boolean;
}

export interface Semester extends BaseDoc {
  academicYearId: string;
  name: 'Ganjil' | 'Genap';
  startDate?: string;
  endDate?: string;
  effectiveWeeks?: number;
  isActive: boolean;
}

export interface Subject extends BaseDoc {
  code: string;
  name: string;
  groupName?: string;
  phase: string;
  weeklyHours?: number;
}

export interface SchoolClass extends BaseDoc {
  name: string;
  gradeLevel: string;
  phase: string;
  academicYearId?: string;
  homeroomTeacher?: string;
  capacity?: number;
}

export interface Student extends BaseDoc {
  nis: string;
  nisn?: string;
  fullName: string;
  gender: 'L' | 'P';
  classId: string;
  status: 'aktif' | 'mutasi' | 'lulus';
  email?: string;
  notes?: string;
}

export interface CurriculumVersion extends BaseDoc {
  code: string;
  name: string;
  effectiveYear?: string;
  isActive: boolean;
}

export interface LearningOutcome extends BaseDoc {
  code: string;
  subjectId: string;
  curriculumVersionId?: string;
  phase: string;
  element: string;
  description: string;
  status: 'aktif' | 'arsip';
}

export interface LearningObjective extends BaseDoc {
  cpId: string;
  subjectId: string;
  code: string;
  phase: string;
  gradeLevel: string;
  semester?: 'Ganjil' | 'Genap';
  description: string;
  jpAllocation?: number;
  sequenceOrder?: number;
  status: 'aktif' | 'arsip';
}

export interface LearningPath extends BaseDoc {
  subjectId: string;
  academicYearId?: string;
  phase: string;
  gradeLevel: string;
  title: string;
  objectiveIds: string[];
  notes?: string;
  status: 'draft' | 'aktif' | 'arsip';
}

export interface CalendarEvent extends BaseDoc {
  academicYearId?: string;
  semester?: 'Ganjil' | 'Genap';
  title: string;
  eventType: 'efektif' | 'libur' | 'kegiatan' | 'ujian';
  startDate: string;
  endDate: string;
  isEffectiveDay: boolean;
  description?: string;
}

export interface AnnualProgram extends BaseDoc {
  academicYearId?: string;
  subjectId: string;
  classId: string;
  title: string;
  totalJp: number;
  objectiveIds: string[];
  notes?: string;
}

export interface SemesterAllocation {
  objectiveId: string;
  jp: number;
  month: string;
  weeks: string;
}

export interface SemesterProgram extends BaseDoc {
  annualProgramId?: string;
  subjectId: string;
  classId: string;
  semester: 'Ganjil' | 'Genap';
  title: string;
  allocations: SemesterAllocation[];
  totalJp: number;
}

export type MediaFileType = 'PDF' | 'DOCX' | 'XLSX' | 'PPTX' | 'JPG' | 'PNG' | 'MP4' | 'LINK';

export interface MediaFile extends BaseDoc {
  title: string;
  category: string;
  fileType: MediaFileType;
  url: string;
  fileName?: string;
  fileSizeKb?: number;
  tags?: string[];
  subjectId?: string;
  description?: string;
  status: 'aktif' | 'arsip';
}

export interface LearningPlan extends BaseDoc {
  title: string;
  schoolName?: string;
  teacherName?: string;
  academicYearId?: string;
  semester: 'Ganjil' | 'Genap';
  subjectId: string;
  classId: string;
  phase: string;
  timeAllocation?: string;
  cpId?: string;
  atpId?: string;
  objectiveIds?: string[];
  mediaIds?: string[];
  assessmentIds?: string[];
  studentCharacteristics?: string;
  materialSummary?: string;
  initialCompetency?: string;
  learningNeeds?: string;
  pedagogicalPractice?: string;
  learningEnvironment?: string;
  digitalTechnology?: string;
  learningPartnership?: string;
  expUnderstand?: string;
  expApply?: string;
  expReflect?: string;
  activityOpening?: string;
  activityCore?: string;
  activityClosing?: string;
  assessmentDiagnostic?: string;
  assessmentFormative?: string;
  assessmentSummative?: string;
  references?: string;
  teacherReflection?: string;
  studentReflection?: string;
  enrichment?: string;
  remedial?: string;
  revisionNumber?: number;
  status: 'draft' | 'final' | 'arsip';
}

export type DayOfWeek = 'Senin' | 'Selasa' | 'Rabu' | 'Kamis' | 'Jumat' | 'Sabtu';

export interface TeachingSchedule extends BaseDoc {
  subjectId: string;
  classId: string;
  teacherName?: string;
  dayOfWeek: DayOfWeek;
  startTime: string;
  endTime: string;
  room?: string;
  academicYearId?: string;
  semester?: 'Ganjil' | 'Genap';
  notes?: string;
}

export interface TeachingSession extends BaseDoc {
  scheduleId?: string;
  subjectId: string;
  classId: string;
  learningPlanId?: string;
  sessionDate: string;
  startTime?: string;
  endTime?: string;
  meetingNumber?: number;
  topic?: string;
  status: 'terjadwal' | 'terlaksana' | 'ditunda' | 'batal';
}

export interface TeachingJournal extends BaseDoc {
  sessionId?: string;
  subjectId: string;
  classId: string;
  learningPlanId?: string;
  objectiveIds?: string[];
  journalDate: string;
  material: string;
  activityOpening?: string;
  activityCore?: string;
  activityClosing?: string;
  realizedMinutes: number;
  obstacles?: string;
  reflection?: string;
  followUp?: string;
}

export type AttendanceStatus = 'hadir' | 'sakit' | 'izin' | 'alpa' | 'terlambat';

export interface StudentAttendance extends BaseDoc {
  sessionId?: string;
  classId: string;
  subjectId: string;
  studentId: string;
  attendanceDate: string;
  status: AttendanceStatus;
  notes?: string;
}

export type AssessmentType =
  | 'diagnostik'
  | 'formatif'
  | 'sumatif'
  | 'observasi'
  | 'proyek'
  | 'praktik'
  | 'portofolio';

export interface AssessmentInstrument extends BaseDoc {
  title: string;
  type: AssessmentType;
  subjectId: string;
  classId: string;
  learningPlanId?: string;
  objectiveIds?: string[];
  assessmentDate?: string;
  weight: number;
  maxScore: number;
  blueprint?: string;
  indicators?: string;
  questions?: string;
  rubric?: string;
  status: 'draft' | 'aktif' | 'selesai';
}

export interface AssessmentResult extends BaseDoc {
  instrumentId: string;
  subjectId: string;
  classId: string;
  studentId: string;
  objectiveId?: string;
  score: number;
  feedback?: string;
  evaluatedAt?: string;
}

export interface KktpCriterion extends BaseDoc {
  objectiveId: string;
  subjectId: string;
  classId: string;
  approach: 'interval_nilai' | 'rubrik' | 'deskripsi_kriteria';
  thresholdScore: number;
  indicators?: string;
  rubricSummary?: string;
  interventionNote?: string;
  version: number;
}

export interface MasteryEvaluation extends BaseDoc {
  kktpId: string;
  objectiveId: string;
  studentId: string;
  classId: string;
  score: number;
  thresholdUsed: number;
  masteryStatus: 'tuntas' | 'perlu_bimbingan' | 'remedial' | 'pengayaan';
  followUp?: string;
  evaluatedDate?: string;
}

export interface ActivityLog {
  id: string;
  ownerId: string;
  actorEmail: string;
  module: string;
  action: string;
  detail: string;
  createdAt?: unknown;
}

/* ============================================================================
 * LKPD (Lembar Kerja Peserta Didik)
 * ============================================================================ */

export interface LkpdActivityItem {
  title: string;
  prompt: string;
  answerLines: number;
}

export interface LkpdDocument extends BaseDoc {
  title: string;
  mediaId?: string;
  mediaTitle?: string;
  mediaUrl?: string;
  subjectId?: string;
  classId?: string;
  phase?: string;
  teacherName?: string;
  schoolName?: string;
  timeAllocation?: string;
  learningObjectives: string;
  instructions: string;
  materialSummary: string;
  activities: LkpdActivityItem[];
  reflectionPrompt: string;
  assessmentNote?: string;
  status: 'draft' | 'final';
}

/* ============================================================================
 * Bank Soal (5 Jenis + LaTeX)
 * ============================================================================ */

export type QuestionType =
  | 'pilihan_ganda'
  | 'pilihan_ganda_kompleks'
  | 'isian_singkat'
  | 'pilihan_kategori'
  | 'menjodohkan';

export interface QuestionOption {
  key: string; // 'A' | 'B' | 'C' | 'D' | 'E'
  text: string;
}

export interface CategoryStatement {
  id: string;
  text: string;
  correctCategory: string;
}

export interface MatchingPair {
  id: string;
  premise: string;
  response: string;
}

export interface MultipleChoicePayload {
  options: QuestionOption[];
  correctKey: string;
}

export interface ComplexChoicePayload {
  options: QuestionOption[];
  correctKeys: string[];
}

export interface ShortAnswerPayload {
  acceptedAnswers: string[];
  caseSensitive?: boolean;
}

export interface CategoryChoicePayload {
  categories: string[];
  statements: CategoryStatement[];
}

export interface MatchingPayload {
  pairs: MatchingPair[];
}

export type QuestionPayload =
  | MultipleChoicePayload
  | ComplexChoicePayload
  | ShortAnswerPayload
  | CategoryChoicePayload
  | MatchingPayload;

export interface QuestionItem extends BaseDoc {
  subjectId?: string;
  objectiveId?: string;
  topic?: string;
  difficulty: 'mudah' | 'sedang' | 'sulit';
  type: QuestionType;
  stem: string;
  points: number;
  explanation?: string;
  payloadJson: string;
}

/* ============================================================================
 * Ujian Online & Portal Siswa
 * ============================================================================ */

export interface ExamSession extends BaseDoc {
  title: string;
  examCode: string;
  subjectId?: string;
  classId?: string;
  durationMinutes: number;
  startAt?: string;
  endAt?: string;
  instructions?: string;
  status: 'draft' | 'aktif' | 'selesai';
  shuffleQuestions: boolean;
  showResultToStudent: boolean;
  allowedEmails: string[];
  allowedStudentCount: number;
  questionCount: number;
  totalPoints: number;
}

export interface ExamPaperItem extends BaseDoc {
  examId: string;
  sourceQuestionId?: string;
  orderIndex: number;
  type: QuestionType;
  stem: string;
  points: number;
  publicPayloadJson: string;
}

export interface ExamParticipant extends BaseDoc {
  examId: string;
  studentId: string;
  nis: string;
  fullName: string;
  className: string;
  email: string;
}

export interface QuestionGradeDetail {
  questionId: string;
  earned: number;
  maxPoints: number;
  isCorrect: boolean;
  correctSummary?: string;
}

export interface ExamAttempt extends BaseDoc {
  examId: string;
  examTitle: string;
  examCode: string;
  studentUid: string;
  studentEmail: string;
  studentName: string;
  studentNis?: string;
  answersJson: string;
  submittedAt: string;
  status: 'submitted' | 'graded';
  score: number;
  maxScore: number;
  breakdownJson?: string;
}

