import { jsPDF } from 'jspdf';
import DOMPurify from 'dompurify';
import mammoth from 'mammoth';
import * as XLSX from 'xlsx';
import { getDriveAccessToken } from '../lib/firebase.ts';

export class DriveAuthError extends Error {
  constructor(message = 'Sesi akses Google Drive berakhir atau belum terhubung. Silakan hubungkan kembali.') {
    super(message);
    this.name = 'DriveAuthError';
  }
}

export interface DriveFileItem {
  id: string;
  name: string;
  mimeType: string;
  size?: string;
  modifiedTime?: string;
  webViewLink?: string;
  parents?: string[];
}

export interface DriveFolderListing {
  folderId: string;
  folderName: string;
  files: DriveFileItem[];
}

export interface LoadedDriveDocument {
  file: DriveFileItem;
  kind: 'editable_text' | 'pdf' | 'unsupported';
  textContent: string;
  pdfBlobUrl?: string;
  canDirectExportPdf: boolean;
  sourceNote: string;
}

const MIME_FOLDER = 'application/vnd.google-apps.folder';
const MIME_GDOC = 'application/vnd.google-apps.document';
const MIME_GSHEET = 'application/vnd.google-apps.spreadsheet';
const MIME_GSLIDES = 'application/vnd.google-apps.presentation';
const MIME_DOCX = 'application/vnd.openxmlformats-officedocument.wordprocessingml.document';
const MIME_XLSX = 'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet';
const MIME_XLS = 'application/vnd.ms-excel';
const MIME_PDF = 'application/pdf';

export function isDriveFolder(file: DriveFileItem): boolean {
  return file.mimeType === MIME_FOLDER;
}

export function isGoogleWorkspaceExportable(mimeType: string): boolean {
  return mimeType === MIME_GDOC || mimeType === MIME_GSHEET || mimeType === MIME_GSLIDES;
}

export function getDriveFileTypeLabel(mimeType: string, name: string): string {
  if (mimeType === MIME_FOLDER) return 'Folder';
  if (mimeType === MIME_GDOC) return 'Google Docs';
  if (mimeType === MIME_GSHEET) return 'Google Sheets';
  if (mimeType === MIME_GSLIDES) return 'Google Slides';
  if (mimeType === MIME_PDF || name.toLowerCase().endsWith('.pdf')) return 'PDF';
  if (mimeType === MIME_DOCX || name.toLowerCase().endsWith('.docx')) return 'Word (.docx)';
  if (mimeType === MIME_XLSX || mimeType === MIME_XLS || /\.(xlsx|xls)$/i.test(name)) return 'Excel';
  if (mimeType.startsWith('text/') || /\.(txt|md|csv)$/i.test(name)) return 'Teks';
  if (mimeType.startsWith('image/')) return 'Gambar';
  return 'Berkas';
}

export function formatDriveSize(size?: string): string {
  const bytes = Number(size);
  if (!Number.isFinite(bytes) || bytes <= 0) return '-';
  if (bytes < 1024) return `${bytes} B`;
  if (bytes < 1024 * 1024) return `${(bytes / 1024).toFixed(1)} KB`;
  return `${(bytes / (1024 * 1024)).toFixed(2)} MB`;
}

function requireToken(explicitToken?: string | null): string {
  const token = explicitToken ?? getDriveAccessToken();
  if (!token) throw new DriveAuthError();
  return token;
}

async function driveFetch(url: string, token: string): Promise<Response> {
  const res = await fetch(url, {
    headers: { Authorization: `Bearer ${token}` },
  });
  if (res.status === 401) {
    throw new DriveAuthError('Token Google Drive kedaluwarsa. Klik "Hubungkan Google Drive" untuk memperbarui akses.');
  }
  if (res.status === 403) {
    let reason = '';
    try {
      const json = (await res.json()) as { error?: { message?: string } };
      reason = json.error?.message || '';
    } catch {
      reason = '';
    }
    throw new Error(
      reason
        ? `Akses ditolak Google Drive: ${reason}`
        : 'Akun Google Anda belum memiliki izin untuk membuka folder atau berkas ini.'
    );
  }
  if (res.status === 404) {
    throw new Error('Folder atau berkas Google Drive tidak ditemukan. Pastikan tautan benar dan akun Anda memiliki akses.');
  }
  if (!res.ok) {
    throw new Error(`Permintaan Google Drive gagal (HTTP ${res.status}).`);
  }
  return res;
}

export async function listDriveFolder(folderId: string, explicitToken?: string | null): Promise<DriveFolderListing> {
  const token = requireToken(explicitToken);
  const safeId = folderId.replace(/[^a-zA-Z0-9_-]/g, '');
  if (!safeId) throw new Error('ID folder Google Drive tidak valid.');

  const metaUrl = `https://www.googleapis.com/drive/v3/files/${encodeURIComponent(
    safeId
  )}?fields=id,name,mimeType&supportsAllDrives=true`;

  const q = encodeURIComponent(`'${safeId}' in parents and trashed = false`);
  const listUrl = `https://www.googleapis.com/drive/v3/files?q=${q}&fields=files(id,name,mimeType,size,modifiedTime,webViewLink,parents)&pageSize=200&orderBy=folder,name&supportsAllDrives=true&includeItemsFromAllDrives=true`;

  let folderName = 'Folder Google Drive';
  try {
    const metaRes = await driveFetch(metaUrl, token);
    const meta = (await metaRes.json()) as { name?: string };
    if (meta.name) folderName = meta.name;
  } catch (err) {
    if (err instanceof DriveAuthError) throw err;
    // keep default folder label if metadata fails but listing might work
  }

  const listRes = await driveFetch(listUrl, token);
  const data = (await listRes.json()) as { files?: DriveFileItem[] };
  return {
    folderId: safeId,
    folderName,
    files: data.files ?? [],
  };
}

export async function exportDriveFileAsPdfBlob(file: DriveFileItem, explicitToken?: string | null): Promise<Blob> {
  const token = requireToken(explicitToken);
  if (isGoogleWorkspaceExportable(file.mimeType)) {
    const url = `https://www.googleapis.com/drive/v3/files/${encodeURIComponent(
      file.id
    )}/export?mimeType=application/pdf`;
    const res = await driveFetch(url, token);
    return res.blob();
  }
  if (file.mimeType === MIME_PDF || file.name.toLowerCase().endsWith('.pdf')) {
    const url = `https://www.googleapis.com/drive/v3/files/${encodeURIComponent(
      file.id
    )}?alt=media&supportsAllDrives=true`;
    const res = await driveFetch(url, token);
    return res.blob();
  }
  throw new Error('Berkas ini bukan Google Docs/Sheets/Slides atau PDF. Edit terlebih dahulu lalu konversi ke PDF dari editor.');
}

function csvToReadableText(csv: string): string {
  const wb = XLSX.read(csv, { type: 'string' });
  const parts: string[] = [];
  for (const name of wb.SheetNames) {
    const sheet = wb.Sheets[name];
    const rows = XLSX.utils.sheet_to_json<string[]>(sheet, { header: 1, defval: '' });
    if (rows.length === 0) continue;
    parts.push(`=== Sheet: ${name} ===`);
    for (const row of rows.slice(0, 250)) {
      const line = row.map((cell) => String(cell ?? '').trim()).filter(Boolean).join(' | ');
      if (line) parts.push(line);
    }
  }
  return parts.join('\n');
}

export async function loadDriveFileContent(
  file: DriveFileItem,
  explicitToken?: string | null
): Promise<LoadedDriveDocument> {
  const token = requireToken(explicitToken);
  const nameLower = file.name.toLowerCase();

  // Google Docs
  if (file.mimeType === MIME_GDOC) {
    const url = `https://www.googleapis.com/drive/v3/files/${encodeURIComponent(
      file.id
    )}/export?mimeType=text/plain`;
    const res = await driveFetch(url, token);
    const text = await res.text();
    return {
      file,
      kind: 'editable_text',
      textContent: text,
      canDirectExportPdf: true,
      sourceNote: 'Diekspor langsung dari Google Docs sebagai teks yang dapat diedit, dicek TP/ATP, dan dikonversi ke PDF.',
    };
  }

  // Google Sheets
  if (file.mimeType === MIME_GSHEET) {
    const url = `https://www.googleapis.com/drive/v3/files/${encodeURIComponent(
      file.id
    )}/export?mimeType=text/csv`;
    const res = await driveFetch(url, token);
    const csv = await res.text();
    return {
      file,
      kind: 'editable_text',
      textContent: csvToReadableText(csv),
      canDirectExportPdf: true,
      sourceNote: 'Diimpor dari Google Sheets ke format teks tabel agar mudah diedit, diperiksa sinkronisasi TP/ATP, dan dicetak ke PDF.',
    };
  }

  // Google Slides
  if (file.mimeType === MIME_GSLIDES) {
    const url = `https://www.googleapis.com/drive/v3/files/${encodeURIComponent(
      file.id
    )}/export?mimeType=text/plain`;
    const res = await driveFetch(url, token);
    const text = await res.text();
    return {
      file,
      kind: 'editable_text',
      textContent: text,
      canDirectExportPdf: true,
      sourceNote: 'Diekspor dari Google Slides sebagai teks per slide; Anda dapat mengunduh PDF asli dari Drive atau mengedit sebelum dikonversi.',
    };
  }

  // Native PDF
  if (file.mimeType === MIME_PDF || nameLower.endsWith('.pdf')) {
    const url = `https://www.googleapis.com/drive/v3/files/${encodeURIComponent(
      file.id
    )}?alt=media&supportsAllDrives=true`;
    const res = await driveFetch(url, token);
    const blob = await res.blob();
    const pdfBlobUrl = URL.createObjectURL(new Blob([blob], { type: 'application/pdf' }));
    return {
      file,
      kind: 'pdf',
      textContent: '',
      pdfBlobUrl,
      canDirectExportPdf: true,
      sourceNote: 'Pratinjau PDF asli dari Google Drive. Anda dapat mengunduhnya atau menempelkan teksnya untuk cek sinkronisasi TP/ATP.',
    };
  }

  // Word .docx
  if (file.mimeType === MIME_DOCX || nameLower.endsWith('.docx')) {
    const url = `https://www.googleapis.com/drive/v3/files/${encodeURIComponent(
      file.id
    )}?alt=media&supportsAllDrives=true`;
    const res = await driveFetch(url, token);
    const buffer = await res.arrayBuffer();
    const parsed = await mammoth.extractRawText({ arrayBuffer: buffer });
    return {
      file,
      kind: 'editable_text',
      textContent: parsed.value || '',
      canDirectExportPdf: false,
      sourceNote: 'Isi dokumen Word (.docx) berhasil dibaca untuk diedit, dicek sinkronisasi TP/ATP & Kaldik, lalu dikonversi ke PDF.',
    };
  }

  // Excel .xlsx / .xls
  if (file.mimeType === MIME_XLSX || file.mimeType === MIME_XLS || /\.(xlsx|xls)$/i.test(nameLower)) {
    const url = `https://www.googleapis.com/drive/v3/files/${encodeURIComponent(
      file.id
    )}?alt=media&supportsAllDrives=true`;
    const res = await driveFetch(url, token);
    const buffer = await res.arrayBuffer();
    const wb = XLSX.read(buffer, { type: 'array' });
    const parts: string[] = [];
    for (const name of wb.SheetNames) {
      const sheet = wb.Sheets[name];
      const rows = XLSX.utils.sheet_to_json<string[]>(sheet, { header: 1, defval: '' });
      if (rows.length === 0) continue;
      parts.push(`=== Sheet: ${name} ===`);
      for (const row of rows.slice(0, 250)) {
        const line = row.map((cell) => String(cell ?? '').trim()).filter(Boolean).join(' | ');
        if (line) parts.push(line);
      }
    }
    return {
      file,
      kind: 'editable_text',
      textContent: parts.join('\n'),
      canDirectExportPdf: false,
      sourceNote: 'Isi spreadsheet Excel berhasil dibaca agar dapat diedit, dicek sinkronisasi TP/ATP & Kaldik, lalu dikonversi ke PDF.',
    };
  }

  // Plain text / Markdown / CSV
  if (file.mimeType.startsWith('text/') || /\.(txt|md|csv)$/i.test(nameLower)) {
    const url = `https://www.googleapis.com/drive/v3/files/${encodeURIComponent(
      file.id
    )}?alt=media&supportsAllDrives=true`;
    const res = await driveFetch(url, token);
    const text = await res.text();
    return {
      file,
      kind: 'editable_text',
      textContent: text,
      canDirectExportPdf: false,
      sourceNote: 'Berkas teks dibuka langsung di editor.',
    };
  }

  return {
    file,
    kind: 'unsupported',
    textContent: '',
    canDirectExportPdf: false,
    sourceNote: 'Format berkas ini tidak dapat diedit langsung di browser. Buka melalui Google Drive untuk melihat atau mengunduhnya.',
  };
}

export interface LoadedDriveTemplate {
  file: DriveFileItem;
  sanitizedHtml: string;
  plainText: string;
}

export function sanitizeTemplateHtml(rawHtml: string): string {
  return DOMPurify.sanitize(rawHtml, {
    USE_PROFILES: { html: true },
    FORBID_TAGS: ['script', 'iframe', 'object', 'embed', 'style', 'form', 'input', 'button', 'meta', 'link', 'base'],
    FORBID_ATTR: ['onerror', 'onload', 'onclick', 'onmouseover', 'onfocus', 'onblur', 'action', 'formaction'],
    ALLOW_DATA_ATTR: false,
  });
}

function extractBodyInnerHtml(html: string): string {
  try {
    const parser = new DOMParser();
    const doc = parser.parseFromString(html, 'text/html');
    return doc.body?.innerHTML || html;
  } catch {
    return html;
  }
}

export function isRpmTemplateCompatible(file: DriveFileItem): boolean {
  const nameLower = file.name.toLowerCase();
  return (
    file.mimeType === MIME_GDOC ||
    file.mimeType === MIME_DOCX ||
    nameLower.endsWith('.docx') ||
    file.mimeType === 'text/html' ||
    nameLower.endsWith('.html')
  );
}

/**
 * Mengambil isi berkas Google Docs atau Word (.docx) beserta struktur HTML
 * (tabel, border, judul, daftar, blok tanda tangan) yang sudah disanitasi aman.
 */
export async function loadDriveFileAsTemplate(
  file: DriveFileItem,
  explicitToken?: string | null
): Promise<LoadedDriveTemplate> {
  const token = requireToken(explicitToken);
  const nameLower = file.name.toLowerCase();

  if (file.mimeType === MIME_GDOC) {
    const [htmlRes, textRes] = await Promise.all([
      driveFetch(
        `https://www.googleapis.com/drive/v3/files/${encodeURIComponent(file.id)}/export?mimeType=text/html`,
        token
      ),
      driveFetch(
        `https://www.googleapis.com/drive/v3/files/${encodeURIComponent(file.id)}/export?mimeType=text/plain`,
        token
      ),
    ]);
    const rawHtml = extractBodyInnerHtml(await htmlRes.text());
    const plainText = await textRes.text();
    return {
      file,
      sanitizedHtml: sanitizeTemplateHtml(rawHtml),
      plainText,
    };
  }

  if (file.mimeType === MIME_DOCX || nameLower.endsWith('.docx')) {
    const url = `https://www.googleapis.com/drive/v3/files/${encodeURIComponent(
      file.id
    )}?alt=media&supportsAllDrives=true`;
    const res = await driveFetch(url, token);
    const buffer = await res.arrayBuffer();
    const [htmlResult, textResult] = await Promise.all([
      mammoth.convertToHtml({ arrayBuffer: buffer }),
      mammoth.extractRawText({ arrayBuffer: buffer }),
    ]);
    return {
      file,
      sanitizedHtml: sanitizeTemplateHtml(htmlResult.value || ''),
      plainText: textResult.value || '',
    };
  }

  if (file.mimeType === 'text/html' || nameLower.endsWith('.html')) {
    const url = `https://www.googleapis.com/drive/v3/files/${encodeURIComponent(
      file.id
    )}?alt=media&supportsAllDrives=true`;
    const res = await driveFetch(url, token);
    const rawHtml = await res.text();
    const parser = new DOMParser();
    const doc = parser.parseFromString(rawHtml, 'text/html');
    return {
      file,
      sanitizedHtml: sanitizeTemplateHtml(doc.body?.innerHTML || rawHtml),
      plainText: doc.body?.textContent || '',
    };
  }

  throw new Error('Template RPM harus berupa berkas Google Docs atau Word (.docx).');
}

export function triggerBlobDownload(blob: Blob, fileName: string): void {
  const url = URL.createObjectURL(blob);
  const a = document.createElement('a');
  a.href = url;
  a.download = fileName;
  document.body.appendChild(a);
  a.click();
  document.body.removeChild(a);
  setTimeout(() => URL.revokeObjectURL(url), 4000);
}

export interface EditablePdfOptions {
  title: string;
  schoolName?: string;
  teacherName?: string;
  subjectName?: string;
  className?: string;
  semester?: string;
  academicYear?: string;
  bodyText: string;
  syncNote?: string;
}

export function downloadEditedDocumentAsPdf(opts: EditablePdfOptions): void {
  const doc = new jsPDF({ orientation: 'portrait', unit: 'mm', format: 'a4' });
  const marginX = 16;
  const pageWidth = 210;
  const maxWidth = pageWidth - marginX * 2;
  let y = 16;

  const ensureSpace = (needed: number) => {
    if (y + needed > 282) {
      doc.addPage();
      y = 16;
    }
  };

  // Header
  doc.setFont('helvetica', 'bold');
  doc.setFontSize(10);
  doc.setTextColor(30, 58, 138);
  doc.text((opts.schoolName || 'SMA Negeri 10 Samarinda').toUpperCase(), marginX, y);
  y += 5;

  doc.setFontSize(14);
  doc.setTextColor(15, 23, 42);
  const titleLines = doc.splitTextToSize(opts.title.trim() || 'Dokumen Pembelajaran', maxWidth) as string[];
  doc.text(titleLines, marginX, y);
  y += titleLines.length * 6 + 2;

  doc.setDrawColor(30, 58, 138);
  doc.setLineWidth(0.5);
  doc.line(marginX, y, pageWidth - marginX, y);
  y += 5;

  // Meta grid
  doc.setFont('helvetica', 'normal');
  doc.setFontSize(9);
  doc.setTextColor(71, 85, 105);
  const metaItems = [
    opts.subjectName ? `Mata Pelajaran: ${opts.subjectName}` : '',
    opts.className ? `Kelas: ${opts.className}` : '',
    opts.semester ? `Semester: ${opts.semester}` : '',
    opts.academicYear ? `Tahun Pembelajaran: ${opts.academicYear}` : '',
    opts.teacherName ? `Guru: ${opts.teacherName}` : '',
  ].filter(Boolean);
  if (metaItems.length > 0) {
    const metaLines = doc.splitTextToSize(metaItems.join('  •  '), maxWidth) as string[];
    doc.text(metaLines, marginX, y);
    y += metaLines.length * 4.5 + 3;
  }

  // Body
  doc.setFont('helvetica', 'normal');
  doc.setFontSize(10);
  doc.setTextColor(15, 23, 42);
  const paragraphs = opts.bodyText.replace(/\r\n/g, '\n').split('\n');
  for (const rawLine of paragraphs) {
    const line = rawLine.trimEnd();
    if (!line.trim()) {
      y += 3;
      continue;
    }
    const isHeading = /^(===|#+|\d+\.)/.test(line.trim()) && line.trim().length < 95;
    doc.setFont('helvetica', isHeading ? 'bold' : 'normal');
    const wrapped = doc.splitTextToSize(line, maxWidth) as string[];
    for (const w of wrapped) {
      ensureSpace(6);
      doc.text(w, marginX, y);
      y += 5;
    }
  }

  if (opts.syncNote && opts.syncNote.trim()) {
    y += 4;
    ensureSpace(18);
    doc.setDrawColor(203, 213, 225);
    doc.line(marginX, y, pageWidth - marginX, y);
    y += 5;
    doc.setFont('helvetica', 'bold');
    doc.setFontSize(9.5);
    doc.setTextColor(30, 58, 138);
    doc.text('Catatan Sinkronisasi TP / ATP & Kaldik', marginX, y);
    y += 5;
    doc.setFont('helvetica', 'normal');
    doc.setFontSize(8.5);
    doc.setTextColor(51, 65, 85);
    const noteLines = doc.splitTextToSize(opts.syncNote, maxWidth) as string[];
    for (const w of noteLines) {
      ensureSpace(5);
      doc.text(w, marginX, y);
      y += 4.3;
    }
  }

  const safeFile =
    opts.title
      .toLowerCase()
      .replace(/[^a-z0-9]+/g, '-')
      .replace(/^-+|-+$/g, '')
      .slice(0, 60) || 'dokumen-drive';
  doc.save(`${safeFile}.pdf`);
}
