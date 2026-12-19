# Spesifikasi Arsitektur Backend Laravel (Modular Monolith) & Kontrak REST API

Dokumen ini melengkapi aplikasi web **SIM-Pembelajaran** yang berjalan langsung di AI Studio (React + TypeScript + Vite + Tailwind + Firebase Auth/Firestore), sebagai cetak biru deployment produksi menggunakan **Laravel 11 + Sanctum + Eloquent ORM + PostgreSQL 15+**.

## 1. Struktur Direktori Backend (`app/Modules/`)

```text
app/
  Modules/
    Auth/               # Login Sanctum, RBAC (Admin/Guru), profil guru
    MasterData/         # schools, academic_years, semesters, subjects, classes, students
    Curriculum/         # CP (learning_outcomes), TP (learning_objectives), ATP (learning_paths)
    AcademicProgram/    # Kaldik, Prota, Prosem
    LearningPlan/       # Rencana Pembelajaran Mendalam (Bagian A–H, revisi, duplikasi)
    TeachingSchedule/   # Jadwal mingguan, deteksi benturan, Pertemuan Aktual
    TeachingJournal/    # Jurnal Harian Guru (tarik otomatis dari Rencana & TP)
    Attendance/         # Daftar Hadir Siswa batch upsert & rekap harian/bulanan/semester
    Assessment/         # 7 jenis instrumen asesmen, kisi-kisi, rubrik, input nilai
    KKTP/               # Kriteria fleksibel per TP & riwayat evaluasi ketercapaian
    LearningMedia/      # Upload metadata & file storage S3/MinIO
    Reporting/          # Generator PDF (DomPDF), DOCX (PhpWord), XLSX (Laravel Excel)
  Shared/               # AuditLogService, BaseResponse, Policies
```

## 2. Kontrak Endpoint REST API (`/api/v1`)

Seluruh endpoint selain `/auth/login` dilindungi middleware `auth:sanctum` dan Laravel Policy sesuai peran (`admin` / `guru`).

| Modul | Method & Endpoint | Fungsi |
| :--- | :--- | :--- |
| Auth | `POST /api/v1/auth/login` | Autentikasi email & password, mengembalikan Sanctum token |
| Auth | `GET /api/v1/auth/me` | Profil & peran pengguna aktif |
| Master Data | `CRUD /api/v1/schools`, `/academic-years`, `/semesters`, `/subjects`, `/classes`, `/students` | Manajemen data induk sekolah |
| Kurikulum | `CRUD /api/v1/learning-outcomes`, `/learning-objectives`, `/learning-paths` | CP, TP, ATP terhubung |
| Program | `CRUD /api/v1/calendar-events`, `/annual-programs`, `/semester-programs` | Kaldik, Prota, Prosem |
| Rencana | `CRUD /api/v1/learning-plans` + `POST /{id}/duplicate` | Rencana Pembelajaran Mendalam A–H |
| Jadwal | `CRUD /api/v1/teaching-schedules` + `POST /{id}/sessions` | Deteksi benturan di `ScheduleService` |
| Jurnal | `CRUD /api/v1/teaching-journals` | Auto-fill dari `learning_plan_id` |
| Presensi | `POST /api/v1/attendances/batch` + `GET /api/v1/attendances/recap` | Transaksi multi-baris (`DB::transaction`) |
| Asesmen | `CRUD /api/v1/assessment-instruments` + `POST /{id}/results/batch` | Instrumen & nilai siswa |
| KKTP | `CRUD /api/v1/kktp-criteria` + `POST /{id}/evaluate` | Hitung ketercapaian per TP (non-universal) |
| Media | `CRUD /api/v1/media-files` | Validasi MIME & penyimpanan storage privat |
| Laporan | `GET /api/v1/reports/{module}/export?format=pdf\|xlsx\|docx` | Ekspor dokumen identitas lengkap |

## 3. Langkah Deployment PostgreSQL 15+ & Laravel

1. Jalankan skema database: `psql -U sim_user -d sim_pembelajaran -f database/sim_pembelajaran_database.sql`.
2. Konfigurasikan `.env` Laravel (`DB_CONNECTION=pgsql`, `DB_HOST`, `DB_PORT=5432`, `DB_DATABASE=sim_pembelajaran`, `SESSION_DOMAIN`, `SANCTUM_STATEFUL_DOMAINS`).
3. Konfigurasikan HTTPS, `APP_DEBUG=false`, rate limiting (`throttle:60,1`), dan backup harian `pg_dump`.
4. Jalankan `npm run build` pada frontend React dan sajikan melalui Nginx / reverse proxy menuju API Laravel.
