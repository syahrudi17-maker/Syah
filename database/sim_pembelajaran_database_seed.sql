-- =====================================================================
-- SIM-PEMBELAJARAN — SEED POSTGRESQL 15+
-- Sumber Data: Lampiran Resmi BSKAP Nomor 046/H/KR/Tahun 2025
-- Instansi: SMA Negeri 10 Samarinda (Kalimantan Timur) — TA 2026/2027
-- Penyusun: Syahrudi, S.Pd. (NIP 198207212023211003)
-- Kepala Sekolah: Ni Made Adnyani, S.Ag., M.Pd. (NIP 198508022009032008)
-- Jalankan setelah: database/sim_pembelajaran_database.sql
-- =====================================================================

BEGIN;

-- 1. Sekolah
INSERT INTO schools (id, name, education_level, address, city, province, principal_name, principal_nip, timezone)
VALUES (
  '10000000-0000-4000-8000-000000000001',
  'SMA Negeri 10 Samarinda',
  'SMA',
  'Dinas Pendidikan dan Kebudayaan Provinsi Kalimantan Timur',
  'Samarinda',
  'Kalimantan Timur',
  'Ni Made Adnyani, S.Ag., M.Pd.',
  '198508022009032008',
  'Asia/Makassar'
) ON CONFLICT DO NOTHING;

-- 2. Versi Kurikulum
INSERT INTO curriculum_versions (id, code, name, effective_year, is_active)
VALUES (
  '20000000-0000-4000-8000-000000000001',
  'BSKAP-046-2025',
  'Keputusan BSKAP Nomor 046/H/KR/Tahun 2025',
  '2025',
  TRUE
) ON CONFLICT (code) DO NOTHING;

-- 3. Tahun Ajaran & Semester 2026/2027
INSERT INTO academic_years (id, school_id, label, start_date, end_date, is_active)
VALUES (
  '30000000-0000-4000-8000-000000000001',
  '10000000-0000-4000-8000-000000000001',
  '2026/2027',
  '2026-07-13',
  '2027-07-03',
  TRUE
) ON CONFLICT (school_id, label) DO NOTHING;

INSERT INTO semesters (id, academic_year_id, name, start_date, end_date, effective_weeks, is_active)
VALUES
  ('31000000-0000-4000-8000-000000000001', '30000000-0000-4000-8000-000000000001', 'Ganjil', '2026-07-13', '2026-12-19', 21, TRUE),
  ('31000000-0000-4000-8000-000000000002', '30000000-0000-4000-8000-000000000001', 'Genap', '2027-01-11', '2027-06-19', 14, FALSE)
ON CONFLICT (academic_year_id, name) DO NOTHING;

-- 4. Mata Pelajaran
INSERT INTO subjects (id, school_id, code, name, group_name, phase, weekly_hours)
VALUES
  ('40000000-0000-4000-8000-000000000001', '10000000-0000-4000-8000-000000000001', 'MAT-E', 'Matematika (Fase E)', 'Mata Pelajaran Umum', 'E', 4),
  ('40000000-0000-4000-8000-000000000002', '10000000-0000-4000-8000-000000000001', 'MAT-F', 'Matematika (Fase F)', 'Mata Pelajaran Umum', 'F', 4),
  ('40000000-0000-4000-8000-000000000003', '10000000-0000-4000-8000-000000000001', 'MAT-TL-F', 'Matematika Tingkat Lanjut', 'Mata Pelajaran Pilihan', 'F', 5)
ON CONFLICT (school_id, code) DO NOTHING;

-- 5. Capaian Pembelajaran (12 CP Resmi BSKAP 046/2025)
INSERT INTO learning_outcomes (id, subject_id, curriculum_version_id, code, phase, element, description, status)
VALUES
  ('50000000-0000-4000-8000-000000000001', '40000000-0000-4000-8000-000000000001', '20000000-0000-4000-8000-000000000001', 'CP-MAT-E-5.1', 'E', 'Bilangan', 'Menggeneralisasi sifat-sifat bilangan berpangkat (termasuk bilangan pangkat pecahan), dan menggunakannya untuk menyelesaikan masalah.', 'aktif'),
  ('50000000-0000-4000-8000-000000000002', '40000000-0000-4000-8000-000000000001', '20000000-0000-4000-8000-000000000001', 'CP-MAT-E-5.2', 'E', 'Aljabar dan Fungsi', 'Menyelesaikan masalah yang berkaitan dengan sistem pertidaksamaan linear dua variabel; Menyelesaikan masalah yang berkaitan dengan persamaan dan fungsi kuadrat (termasuk akar imajiner), serta persamaan eksponensial (berbasis/bilangan pokok sama) dan fungsi eksponensial.', 'aktif'),
  ('50000000-0000-4000-8000-000000000003', '40000000-0000-4000-8000-000000000001', '20000000-0000-4000-8000-000000000001', 'CP-MAT-E-5.3', 'E', 'Geometri', 'Mengaplikasikan perbandingan trigonometri (sinus, cosinus, tangen) dari sudut lancip.', 'aktif'),
  ('50000000-0000-4000-8000-000000000004', '40000000-0000-4000-8000-000000000001', '20000000-0000-4000-8000-000000000001', 'CP-MAT-E-5.4', 'E', 'Analisis Data dan Peluang', 'Merepresentasikan dan menginterpretasi data dengan cara menentukan jangkauan kuartil dan interkuartil; membuat dan menginterpretasi diagram box plot dan menggunakannya untuk membandingkan himpunan data; menentukan dan menggunakan box plot, histogram dan dot plot sesuai natur data; menggunakan diagram pencar untuk menyelidiki hubungan dua variabel numerik; serta mengevaluasi laporan statistika di media.', 'aktif'),
  ('50000000-0000-4000-8000-000000000005', '40000000-0000-4000-8000-000000000002', '20000000-0000-4000-8000-000000000001', 'CP-MAT-F-6.1', 'F', 'Bilangan', 'Menjelaskan barisan dan deret (aritmetika dan geometri), menerapkannya pada masalah bunga tunggal dan majemuk, memodelkan pinjaman dan investasi dengan bunga majemuk dan anuitas.', 'aktif'),
  ('50000000-0000-4000-8000-000000000006', '40000000-0000-4000-8000-000000000002', '20000000-0000-4000-8000-000000000001', 'CP-MAT-F-6.2', 'F', 'Aljabar dan Fungsi', 'Menentukan fungsi invers, komposisi fungsi, dan transformasi fungsi untuk memodelkan situasi dunia nyata menggunakan fungsi linear, kuadrat, dan eksponensial.', 'aktif'),
  ('50000000-0000-4000-8000-000000000007', '40000000-0000-4000-8000-000000000002', '20000000-0000-4000-8000-000000000001', 'CP-MAT-F-6.3', 'F', 'Geometri', 'Menerapkan, mengidentifikasi dan menjelaskan hubungan antara unsur-unsur lingkaran untuk menyelesaikan masalah.', 'aktif'),
  ('50000000-0000-4000-8000-000000000008', '40000000-0000-4000-8000-000000000002', '20000000-0000-4000-8000-000000000001', 'CP-MAT-F-6.4', 'F', 'Analisis Data dan Peluang', 'Melakukan penyelidikan statistika untuk asosiasi dua variabel kategorikal/numerikal, best fit linear, frekuensi harapan kejadian majemuk, kejadian saling bebas/lepas, dan peluang bersyarat menggunakan permutasi dan kombinasi.', 'aktif'),
  ('50000000-0000-4000-8000-000000000009', '40000000-0000-4000-8000-000000000003', '20000000-0000-4000-8000-000000000001', 'CP-MAT-TL-1', 'F', 'Aljabar dan Fungsi', 'Melakukan operasi aritmetika dan faktorisasi polinomial, operasi matriks dan transformasi geometri, fungsi dan identitas trigonometri, serta berbagai fungsi lanjutan untuk memodelkan fenomena.', 'aktif'),
  ('50000000-0000-4000-8000-000000000010', '40000000-0000-4000-8000-000000000003', '20000000-0000-4000-8000-000000000001', 'CP-MAT-TL-2', 'F', 'Geometri', 'Menyatakan vektor bidang datar dan operasi aljabarnya, pembuktian geometris dengan vektor, serta persamaan lingkaran, elips, dan garis singgung.', 'aktif'),
  ('50000000-0000-4000-8000-000000000011', '40000000-0000-4000-8000-000000000003', '20000000-0000-4000-8000-000000000001', 'CP-MAT-TL-3', 'F', 'Analisis Data dan Peluang', 'Memahami variabel acak diskrit (distribusi binomial) dan fungsi peluang (distribusi normal), menginterpretasi parameter, dan menghitung nilai harapan.', 'aktif'),
  ('50000000-0000-4000-8000-000000000012', '40000000-0000-4000-8000-000000000003', '20000000-0000-4000-8000-000000000001', 'CP-MAT-TL-4', 'F', 'Kalkulus', 'Memahami laju perubahan dan turunan, menerapkan derivatif untuk kurva/garis singgung/kecepatan/optimasi, memahami integral sebagai antiturunan dan luas, serta teorema dasar kalkulus.', 'aktif')
ON CONFLICT DO NOTHING;

-- 6. Kalender Pendidikan TA 2026/2027
INSERT INTO school_calendars (id, school_id, academic_year_id, name)
VALUES ('60000000-0000-4000-8000-000000000001', '10000000-0000-4000-8000-000000000001', '30000000-0000-4000-8000-000000000001', 'Kaldik SMA Negeri 10 Samarinda 2026/2027')
ON CONFLICT DO NOTHING;

INSERT INTO calendar_events (id, calendar_id, semester, title, event_type, start_date, end_date, is_effective_day, description)
VALUES
  ('61000000-0000-4000-8000-000000000001', '60000000-0000-4000-8000-000000000001', 'Ganjil', 'Awal Semester I — Bab 1 Eksponen', 'efektif', '2026-07-13', '2026-08-22', TRUE, 'Pekan 1–6'),
  ('61000000-0000-4000-8000-000000000002', '60000000-0000-4000-8000-000000000001', 'Ganjil', 'Bab 2 Logaritma', 'efektif', '2026-08-24', '2026-10-03', TRUE, 'Pekan 7–12'),
  ('61000000-0000-4000-8000-000000000003', '60000000-0000-4000-8000-000000000001', 'Ganjil', 'Tes Kemampuan Akademik (TKA) / Non-KBM', 'kegiatan', '2026-10-19', '2026-10-24', FALSE, 'Pekan 15'),
  ('61000000-0000-4000-8000-000000000004', '60000000-0000-4000-8000-000000000001', 'Ganjil', 'ASAS, Pengolahan Nilai, Rapor & Libur Semester I', 'ujian', '2026-12-14', '2027-01-09', FALSE, 'Pekan 23–26'),
  ('61000000-0000-4000-8000-000000000005', '60000000-0000-4000-8000-000000000001', 'Genap', 'Bab 5 Persamaan & Fungsi Kuadrat', 'efektif', '2027-01-11', '2027-02-27', TRUE, 'Pekan 1–7 Semester II'),
  ('61000000-0000-4000-8000-000000000006', '60000000-0000-4000-8000-000000000001', 'Genap', 'Libur Awal Ramadhan, Nyepi & Idul Fitri', 'libur', '2027-03-01', '2027-04-24', FALSE, 'Pekan 8–16 Semester II'),
  ('61000000-0000-4000-8000-000000000007', '60000000-0000-4000-8000-000000000001', 'Genap', 'Bab 6 Representasi & Interpretasi Data', 'efektif', '2027-04-26', '2027-06-19', TRUE, 'Pekan 17–24 Semester II'),
  ('61000000-0000-4000-8000-000000000008', '60000000-0000-4000-8000-000000000001', 'Genap', 'ASAT, Pengolahan Nilai, Rapor & Libur Akhir Tahun', 'ujian', '2027-06-21', '2027-07-03', FALSE, 'Pekan 25–26 Semester II')
ON CONFLICT DO NOTHING;

COMMIT;
