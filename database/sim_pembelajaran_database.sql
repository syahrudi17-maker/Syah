-- =====================================================================
-- SIM-PEMBELAJARAN (PostgreSQL 15+)
-- Sistem Informasi Manajemen Perangkat Pembelajaran Guru
-- Skema Referensi Lengkap (UUID Primary Keys, FK, Index, Check, Trigger)
-- Catatan: Berkas sim_pembelajaran_database.sql asli tidak ditemukan di
-- workspace, sehingga skema ini disusun mengikuti spesifikasi Master Prompt.
-- =====================================================================

CREATE EXTENSION IF NOT EXISTS "pgcrypto";

CREATE OR REPLACE FUNCTION set_updated_at()
RETURNS TRIGGER AS $$
BEGIN
  NEW.updated_at = NOW();
  RETURN NEW;
END;
$$ LANGUAGE plpgsql;

-- ===================== MASTER DATA =====================

CREATE TABLE schools (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  name VARCHAR(200) NOT NULL,
  npsn VARCHAR(30) UNIQUE,
  education_level VARCHAR(40) NOT NULL,
  address TEXT,
  city VARCHAR(120),
  province VARCHAR(120),
  principal_name VARCHAR(150),
  principal_nip VARCHAR(50),
  timezone VARCHAR(60) NOT NULL DEFAULT 'Asia/Jakarta',
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE TABLE roles (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  code VARCHAR(40) NOT NULL UNIQUE,
  name VARCHAR(100) NOT NULL,
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE TABLE users (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  school_id UUID NOT NULL REFERENCES schools(id) ON DELETE RESTRICT,
  name VARCHAR(150) NOT NULL,
  email VARCHAR(200) NOT NULL UNIQUE,
  password_hash TEXT NOT NULL,
  is_active BOOLEAN NOT NULL DEFAULT TRUE,
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE TABLE user_roles (
  user_id UUID NOT NULL REFERENCES users(id) ON DELETE CASCADE,
  role_id UUID NOT NULL REFERENCES roles(id) ON DELETE CASCADE,
  PRIMARY KEY (user_id, role_id)
);

CREATE TABLE teacher_profiles (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  user_id UUID NOT NULL UNIQUE REFERENCES users(id) ON DELETE CASCADE,
  nip VARCHAR(50) UNIQUE,
  nuptk VARCHAR(50),
  specialty VARCHAR(120),
  phone VARCHAR(40),
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE TABLE academic_years (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  school_id UUID NOT NULL REFERENCES schools(id) ON DELETE CASCADE,
  label VARCHAR(40) NOT NULL,
  start_date DATE NOT NULL,
  end_date DATE NOT NULL CHECK (end_date > start_date),
  is_active BOOLEAN NOT NULL DEFAULT FALSE,
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  UNIQUE (school_id, label)
);

CREATE TABLE semesters (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  academic_year_id UUID NOT NULL REFERENCES academic_years(id) ON DELETE CASCADE,
  name VARCHAR(20) NOT NULL CHECK (name IN ('Ganjil', 'Genap')),
  start_date DATE NOT NULL,
  end_date DATE NOT NULL CHECK (end_date > start_date),
  effective_weeks INT NOT NULL DEFAULT 18 CHECK (effective_weeks > 0),
  is_active BOOLEAN NOT NULL DEFAULT FALSE,
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  UNIQUE (academic_year_id, name)
);

CREATE TABLE subjects (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  school_id UUID NOT NULL REFERENCES schools(id) ON DELETE CASCADE,
  code VARCHAR(30) NOT NULL,
  name VARCHAR(150) NOT NULL,
  group_name VARCHAR(80),
  phase VARCHAR(10) NOT NULL CHECK (phase IN ('A','B','C','D','E','F')),
  weekly_hours INT NOT NULL DEFAULT 2 CHECK (weekly_hours >= 0),
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  UNIQUE (school_id, code)
);

CREATE TABLE classes (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  school_id UUID NOT NULL REFERENCES schools(id) ON DELETE CASCADE,
  academic_year_id UUID NOT NULL REFERENCES academic_years(id) ON DELETE CASCADE,
  name VARCHAR(60) NOT NULL,
  grade_level VARCHAR(20) NOT NULL,
  phase VARCHAR(10) NOT NULL CHECK (phase IN ('A','B','C','D','E','F')),
  homeroom_teacher_id UUID REFERENCES users(id) ON DELETE SET NULL,
  capacity INT NOT NULL DEFAULT 32 CHECK (capacity > 0),
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  UNIQUE (academic_year_id, name)
);

CREATE TABLE students (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  school_id UUID NOT NULL REFERENCES schools(id) ON DELETE CASCADE,
  nis VARCHAR(40) NOT NULL,
  nisn VARCHAR(40),
  full_name VARCHAR(150) NOT NULL,
  gender CHAR(1) NOT NULL CHECK (gender IN ('L','P')),
  status VARCHAR(20) NOT NULL DEFAULT 'aktif' CHECK (status IN ('aktif','mutasi','lulus')),
  notes TEXT,
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  UNIQUE (school_id, nis)
);

CREATE TABLE class_enrollments (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  class_id UUID NOT NULL REFERENCES classes(id) ON DELETE CASCADE,
  student_id UUID NOT NULL REFERENCES students(id) ON DELETE CASCADE,
  enrolled_at DATE NOT NULL DEFAULT CURRENT_DATE,
  is_active BOOLEAN NOT NULL DEFAULT TRUE,
  UNIQUE (class_id, student_id)
);

CREATE TABLE teaching_assignments (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  teacher_id UUID NOT NULL REFERENCES users(id) ON DELETE CASCADE,
  subject_id UUID NOT NULL REFERENCES subjects(id) ON DELETE CASCADE,
  class_id UUID NOT NULL REFERENCES classes(id) ON DELETE CASCADE,
  academic_year_id UUID NOT NULL REFERENCES academic_years(id) ON DELETE CASCADE,
  UNIQUE (teacher_id, subject_id, class_id, academic_year_id)
);

-- ===================== KURIKULUM (CP, TP, ATP) =====================

CREATE TABLE curriculum_versions (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  code VARCHAR(40) NOT NULL UNIQUE,
  name VARCHAR(150) NOT NULL,
  effective_year VARCHAR(20),
  is_active BOOLEAN NOT NULL DEFAULT FALSE,
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE TABLE learning_outcomes (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  subject_id UUID NOT NULL REFERENCES subjects(id) ON DELETE RESTRICT,
  curriculum_version_id UUID REFERENCES curriculum_versions(id) ON DELETE SET NULL,
  code VARCHAR(40) NOT NULL,
  phase VARCHAR(10) NOT NULL,
  element VARCHAR(150) NOT NULL,
  description TEXT NOT NULL,
  status VARCHAR(20) NOT NULL DEFAULT 'aktif' CHECK (status IN ('aktif','arsip')),
  created_by UUID REFERENCES users(id),
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE TABLE learning_objectives (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  learning_outcome_id UUID NOT NULL REFERENCES learning_outcomes(id) ON DELETE RESTRICT,
  subject_id UUID NOT NULL REFERENCES subjects(id) ON DELETE RESTRICT,
  code VARCHAR(40) NOT NULL,
  phase VARCHAR(10) NOT NULL,
  grade_level VARCHAR(20) NOT NULL,
  semester VARCHAR(20) CHECK (semester IN ('Ganjil','Genap')),
  description TEXT NOT NULL,
  jp_allocation INT NOT NULL DEFAULT 0 CHECK (jp_allocation >= 0),
  sequence_order INT NOT NULL DEFAULT 1,
  status VARCHAR(20) NOT NULL DEFAULT 'aktif' CHECK (status IN ('aktif','arsip')),
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE TABLE learning_paths (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  subject_id UUID NOT NULL REFERENCES subjects(id) ON DELETE RESTRICT,
  academic_year_id UUID REFERENCES academic_years(id) ON DELETE SET NULL,
  phase VARCHAR(10) NOT NULL,
  grade_level VARCHAR(20) NOT NULL,
  title VARCHAR(200) NOT NULL,
  notes TEXT,
  status VARCHAR(20) NOT NULL DEFAULT 'aktif' CHECK (status IN ('draft','aktif','arsip')),
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE TABLE learning_path_items (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  learning_path_id UUID NOT NULL REFERENCES learning_paths(id) ON DELETE CASCADE,
  learning_objective_id UUID NOT NULL REFERENCES learning_objectives(id) ON DELETE CASCADE,
  sequence_order INT NOT NULL,
  UNIQUE (learning_path_id, learning_objective_id)
);

-- ===================== KALDIK, PROTA, PROSEM =====================

CREATE TABLE school_calendars (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  school_id UUID NOT NULL REFERENCES schools(id) ON DELETE CASCADE,
  academic_year_id UUID NOT NULL REFERENCES academic_years(id) ON DELETE CASCADE,
  name VARCHAR(150) NOT NULL,
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE TABLE calendar_events (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  calendar_id UUID NOT NULL REFERENCES school_calendars(id) ON DELETE CASCADE,
  semester VARCHAR(20) CHECK (semester IN ('Ganjil','Genap')),
  title VARCHAR(200) NOT NULL,
  event_type VARCHAR(30) NOT NULL CHECK (event_type IN ('efektif','libur','kegiatan','ujian')),
  start_date DATE NOT NULL,
  end_date DATE NOT NULL CHECK (end_date >= start_date),
  is_effective_day BOOLEAN NOT NULL DEFAULT TRUE,
  description TEXT
);

CREATE TABLE annual_programs (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  academic_year_id UUID NOT NULL REFERENCES academic_years(id) ON DELETE CASCADE,
  subject_id UUID NOT NULL REFERENCES subjects(id) ON DELETE RESTRICT,
  class_id UUID NOT NULL REFERENCES classes(id) ON DELETE RESTRICT,
  title VARCHAR(200) NOT NULL,
  total_jp INT NOT NULL DEFAULT 0,
  notes TEXT,
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE TABLE semester_programs (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  annual_program_id UUID REFERENCES annual_programs(id) ON DELETE SET NULL,
  subject_id UUID NOT NULL REFERENCES subjects(id) ON DELETE RESTRICT,
  class_id UUID NOT NULL REFERENCES classes(id) ON DELETE RESTRICT,
  semester VARCHAR(20) NOT NULL CHECK (semester IN ('Ganjil','Genap')),
  title VARCHAR(200) NOT NULL,
  total_jp INT NOT NULL DEFAULT 0,
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE TABLE program_objectives (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  annual_program_id UUID REFERENCES annual_programs(id) ON DELETE CASCADE,
  semester_program_id UUID REFERENCES semester_programs(id) ON DELETE CASCADE,
  learning_objective_id UUID NOT NULL REFERENCES learning_objectives(id) ON DELETE CASCADE,
  planned_month VARCHAR(30),
  planned_weeks VARCHAR(40),
  allocated_jp INT NOT NULL DEFAULT 0 CHECK (allocated_jp >= 0)
);

-- ===================== RENCANA PEMBELAJARAN MENDALAM =====================

CREATE TABLE learning_plans (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  teacher_id UUID NOT NULL REFERENCES users(id),
  academic_year_id UUID REFERENCES academic_years(id),
  subject_id UUID NOT NULL REFERENCES subjects(id),
  class_id UUID NOT NULL REFERENCES classes(id),
  learning_outcome_id UUID REFERENCES learning_outcomes(id),
  learning_path_id UUID REFERENCES learning_paths(id),
  title VARCHAR(220) NOT NULL,
  phase VARCHAR(10) NOT NULL,
  semester VARCHAR(20) NOT NULL CHECK (semester IN ('Ganjil','Genap')),
  time_allocation VARCHAR(80),
  student_characteristics TEXT,
  material_summary TEXT,
  initial_competency TEXT,
  learning_needs TEXT,
  pedagogical_practice TEXT,
  learning_environment TEXT,
  digital_technology TEXT,
  learning_partnership TEXT,
  exp_understand TEXT,
  exp_apply TEXT,
  exp_reflect TEXT,
  assessment_diagnostic TEXT,
  assessment_formative TEXT,
  assessment_summative TEXT,
  references_text TEXT,
  teacher_reflection TEXT,
  student_reflection TEXT,
  enrichment TEXT,
  remedial TEXT,
  revision_number INT NOT NULL DEFAULT 1,
  status VARCHAR(20) NOT NULL DEFAULT 'draft' CHECK (status IN ('draft','final','arsip')),
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE TABLE learning_plan_objectives (
  learning_plan_id UUID NOT NULL REFERENCES learning_plans(id) ON DELETE CASCADE,
  learning_objective_id UUID NOT NULL REFERENCES learning_objectives(id) ON DELETE CASCADE,
  PRIMARY KEY (learning_plan_id, learning_objective_id)
);

CREATE TABLE learning_activities (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  learning_plan_id UUID NOT NULL REFERENCES learning_plans(id) ON DELETE CASCADE,
  phase_type VARCHAR(20) NOT NULL CHECK (phase_type IN ('awal','inti','penutup')),
  duration_minutes INT DEFAULT 0,
  teacher_activity TEXT,
  student_activity TEXT,
  sequence_order INT NOT NULL DEFAULT 1
);

-- ===================== MEDIA PEMBELAJARAN =====================

CREATE TABLE media_categories (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  name VARCHAR(80) NOT NULL UNIQUE
);

CREATE TABLE media_files (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  category_id UUID REFERENCES media_categories(id),
  subject_id UUID REFERENCES subjects(id),
  owner_id UUID NOT NULL REFERENCES users(id),
  title VARCHAR(200) NOT NULL,
  file_type VARCHAR(10) NOT NULL CHECK (file_type IN ('PDF','DOCX','XLSX','PPTX','JPG','PNG','MP4','LINK')),
  storage_path_or_url TEXT NOT NULL,
  file_size_kb INT DEFAULT 0,
  description TEXT,
  status VARCHAR(20) NOT NULL DEFAULT 'aktif' CHECK (status IN ('aktif','arsip')),
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE TABLE media_tags (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  name VARCHAR(60) NOT NULL UNIQUE
);

CREATE TABLE media_file_tags (
  media_file_id UUID NOT NULL REFERENCES media_files(id) ON DELETE CASCADE,
  media_tag_id UUID NOT NULL REFERENCES media_tags(id) ON DELETE CASCADE,
  PRIMARY KEY (media_file_id, media_tag_id)
);

CREATE TABLE learning_plan_media (
  learning_plan_id UUID NOT NULL REFERENCES learning_plans(id) ON DELETE CASCADE,
  media_file_id UUID NOT NULL REFERENCES media_files(id) ON DELETE CASCADE,
  PRIMARY KEY (learning_plan_id, media_file_id)
);

-- ===================== JADWAL, JURNAL, PRESENSI =====================

CREATE TABLE teaching_schedules (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  teacher_id UUID NOT NULL REFERENCES users(id),
  subject_id UUID NOT NULL REFERENCES subjects(id),
  class_id UUID NOT NULL REFERENCES classes(id),
  academic_year_id UUID REFERENCES academic_years(id),
  semester VARCHAR(20) CHECK (semester IN ('Ganjil','Genap')),
  day_of_week VARCHAR(20) NOT NULL CHECK (day_of_week IN ('Senin','Selasa','Rabu','Kamis','Jumat','Sabtu')),
  start_time TIME NOT NULL,
  end_time TIME NOT NULL CHECK (end_time > start_time),
  room VARCHAR(80),
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE TABLE teaching_sessions (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  schedule_id UUID REFERENCES teaching_schedules(id) ON DELETE SET NULL,
  subject_id UUID NOT NULL REFERENCES subjects(id),
  class_id UUID NOT NULL REFERENCES classes(id),
  learning_plan_id UUID REFERENCES learning_plans(id) ON DELETE SET NULL,
  session_date DATE NOT NULL,
  meeting_number INT DEFAULT 1,
  topic VARCHAR(200),
  status VARCHAR(20) NOT NULL DEFAULT 'terjadwal' CHECK (status IN ('terjadwal','terlaksana','ditunda','batal')),
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE TABLE teaching_journals (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  session_id UUID REFERENCES teaching_sessions(id) ON DELETE SET NULL,
  teacher_id UUID NOT NULL REFERENCES users(id),
  subject_id UUID NOT NULL REFERENCES subjects(id),
  class_id UUID NOT NULL REFERENCES classes(id),
  learning_plan_id UUID REFERENCES learning_plans(id) ON DELETE SET NULL,
  journal_date DATE NOT NULL,
  material TEXT NOT NULL,
  realized_minutes INT NOT NULL DEFAULT 0 CHECK (realized_minutes >= 0),
  obstacles TEXT,
  reflection TEXT,
  follow_up TEXT,
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE TABLE journal_activities (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  journal_id UUID NOT NULL REFERENCES teaching_journals(id) ON DELETE CASCADE,
  phase_type VARCHAR(20) NOT NULL CHECK (phase_type IN ('awal','inti','penutup')),
  description TEXT NOT NULL
);

CREATE TABLE attendance_sessions (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  teaching_session_id UUID REFERENCES teaching_sessions(id) ON DELETE SET NULL,
  class_id UUID NOT NULL REFERENCES classes(id),
  subject_id UUID NOT NULL REFERENCES subjects(id),
  attendance_date DATE NOT NULL,
  recorded_by UUID REFERENCES users(id),
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE TABLE student_attendances (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  attendance_session_id UUID NOT NULL REFERENCES attendance_sessions(id) ON DELETE CASCADE,
  student_id UUID NOT NULL REFERENCES students(id) ON DELETE CASCADE,
  status VARCHAR(20) NOT NULL CHECK (status IN ('hadir','sakit','izin','alpa','terlambat')),
  notes TEXT,
  updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  UNIQUE (attendance_session_id, student_id)
);

-- ===================== ASESMEN & KKTP =====================

CREATE TABLE assessment_instruments (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  teacher_id UUID NOT NULL REFERENCES users(id),
  subject_id UUID NOT NULL REFERENCES subjects(id),
  class_id UUID NOT NULL REFERENCES classes(id),
  learning_plan_id UUID REFERENCES learning_plans(id) ON DELETE SET NULL,
  title VARCHAR(220) NOT NULL,
  assessment_type VARCHAR(30) NOT NULL CHECK (assessment_type IN ('diagnostik','formatif','sumatif','observasi','proyek','praktik','portofolio')),
  weight NUMERIC(5,2) NOT NULL DEFAULT 0 CHECK (weight >= 0 AND weight <= 100),
  max_score NUMERIC(6,2) NOT NULL DEFAULT 100 CHECK (max_score > 0),
  blueprint TEXT,
  indicators TEXT,
  rubric TEXT,
  status VARCHAR(20) NOT NULL DEFAULT 'draft' CHECK (status IN ('draft','aktif','selesai')),
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE TABLE instrument_objectives (
  instrument_id UUID NOT NULL REFERENCES assessment_instruments(id) ON DELETE CASCADE,
  learning_objective_id UUID NOT NULL REFERENCES learning_objectives(id) ON DELETE CASCADE,
  PRIMARY KEY (instrument_id, learning_objective_id)
);

CREATE TABLE assessment_items (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  instrument_id UUID NOT NULL REFERENCES assessment_instruments(id) ON DELETE CASCADE,
  item_number INT NOT NULL,
  prompt TEXT NOT NULL,
  max_points NUMERIC(6,2) NOT NULL DEFAULT 1
);

CREATE TABLE assessment_rubrics (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  instrument_id UUID NOT NULL REFERENCES assessment_instruments(id) ON DELETE CASCADE,
  criterion VARCHAR(200) NOT NULL
);

CREATE TABLE rubric_levels (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  rubric_id UUID NOT NULL REFERENCES assessment_rubrics(id) ON DELETE CASCADE,
  label VARCHAR(80) NOT NULL,
  min_score NUMERIC(6,2) NOT NULL,
  max_score NUMERIC(6,2) NOT NULL,
  description TEXT
);

CREATE TABLE assessment_sessions (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  instrument_id UUID NOT NULL REFERENCES assessment_instruments(id) ON DELETE CASCADE,
  session_date DATE NOT NULL
);

CREATE TABLE assessment_results (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  instrument_id UUID NOT NULL REFERENCES assessment_instruments(id) ON DELETE CASCADE,
  student_id UUID NOT NULL REFERENCES students(id) ON DELETE CASCADE,
  learning_objective_id UUID REFERENCES learning_objectives(id) ON DELETE SET NULL,
  score NUMERIC(6,2) NOT NULL CHECK (score >= 0),
  feedback TEXT,
  evaluated_at DATE NOT NULL DEFAULT CURRENT_DATE,
  UNIQUE (instrument_id, student_id)
);

CREATE TABLE assessment_item_scores (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  result_id UUID NOT NULL REFERENCES assessment_results(id) ON DELETE CASCADE,
  item_id UUID NOT NULL REFERENCES assessment_items(id) ON DELETE CASCADE,
  points NUMERIC(6,2) NOT NULL DEFAULT 0
);

CREATE TABLE learning_plan_assessments (
  learning_plan_id UUID NOT NULL REFERENCES learning_plans(id) ON DELETE CASCADE,
  instrument_id UUID NOT NULL REFERENCES assessment_instruments(id) ON DELETE CASCADE,
  PRIMARY KEY (learning_plan_id, instrument_id)
);

CREATE TABLE kktp_criteria (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  learning_objective_id UUID NOT NULL REFERENCES learning_objectives(id) ON DELETE CASCADE,
  subject_id UUID NOT NULL REFERENCES subjects(id),
  class_id UUID NOT NULL REFERENCES classes(id),
  approach VARCHAR(30) NOT NULL CHECK (approach IN ('interval_nilai','rubrik','deskripsi_kriteria')),
  threshold_score NUMERIC(6,2) NOT NULL CHECK (threshold_score >= 0 AND threshold_score <= 100),
  indicators TEXT,
  rubric_summary TEXT,
  intervention_note TEXT,
  version INT NOT NULL DEFAULT 1,
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE TABLE student_objective_mastery (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  student_id UUID NOT NULL REFERENCES students(id) ON DELETE CASCADE,
  learning_objective_id UUID NOT NULL REFERENCES learning_objectives(id) ON DELETE CASCADE,
  latest_score NUMERIC(6,2),
  mastery_status VARCHAR(30) NOT NULL CHECK (mastery_status IN ('tuntas','perlu_bimbingan','remedial','pengayaan')),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  UNIQUE (student_id, learning_objective_id)
);

CREATE TABLE mastery_evaluations (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  kktp_criterion_id UUID NOT NULL REFERENCES kktp_criteria(id) ON DELETE CASCADE,
  learning_objective_id UUID NOT NULL REFERENCES learning_objectives(id) ON DELETE CASCADE,
  student_id UUID NOT NULL REFERENCES students(id) ON DELETE CASCADE,
  score NUMERIC(6,2) NOT NULL,
  threshold_used NUMERIC(6,2) NOT NULL,
  mastery_status VARCHAR(30) NOT NULL CHECK (mastery_status IN ('tuntas','perlu_bimbingan','remedial','pengayaan')),
  follow_up TEXT,
  evaluated_date DATE NOT NULL DEFAULT CURRENT_DATE,
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

-- ===================== SISTEM & AUDIT =====================

CREATE TABLE generated_documents (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  owner_id UUID NOT NULL REFERENCES users(id),
  module_name VARCHAR(80) NOT NULL,
  format VARCHAR(10) NOT NULL CHECK (format IN ('PDF','DOCX','XLSX')),
  storage_path TEXT NOT NULL,
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE TABLE activity_logs (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  actor_id UUID REFERENCES users(id) ON DELETE SET NULL,
  module_name VARCHAR(80) NOT NULL,
  action VARCHAR(120) NOT NULL,
  detail TEXT,
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE TABLE app_settings (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  school_id UUID NOT NULL REFERENCES schools(id) ON DELETE CASCADE,
  setting_key VARCHAR(100) NOT NULL,
  setting_value JSONB NOT NULL DEFAULT '{}'::jsonb,
  UNIQUE (school_id, setting_key)
);

-- Indexes
CREATE INDEX idx_tp_cp ON learning_objectives(learning_outcome_id);
CREATE INDEX idx_schedules_day ON teaching_schedules(day_of_week, teacher_id);
CREATE INDEX idx_attendance_student ON student_attendances(student_id);
CREATE INDEX idx_results_instrument ON assessment_results(instrument_id, student_id);
CREATE INDEX idx_mastery_objective ON mastery_evaluations(learning_objective_id, student_id);
CREATE INDEX idx_audit_module ON activity_logs(module_name, created_at DESC);

-- Triggers
CREATE TRIGGER trg_schools_updated BEFORE UPDATE ON schools FOR EACH ROW EXECUTE FUNCTION set_updated_at();
CREATE TRIGGER trg_users_updated BEFORE UPDATE ON users FOR EACH ROW EXECUTE FUNCTION set_updated_at();
CREATE TRIGGER trg_learning_plans_updated BEFORE UPDATE ON learning_plans FOR EACH ROW EXECUTE FUNCTION set_updated_at();
CREATE TRIGGER trg_teaching_journals_updated BEFORE UPDATE ON teaching_journals FOR EACH ROW EXECUTE FUNCTION set_updated_at();
CREATE TRIGGER trg_kktp_updated BEFORE UPDATE ON kktp_criteria FOR EACH ROW EXECUTE FUNCTION set_updated_at();
