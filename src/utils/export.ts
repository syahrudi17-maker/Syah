import * as XLSX from 'xlsx';
import jsPDF from 'jspdf';
import autoTable from 'jspdf-autotable';

export interface ExportTableConfig {
  title: string;
  subtitle?: string;
  fileName: string;
  columns: string[];
  rows: Array<Array<string | number>>;
  meta?: Array<{ label: string; value: string }>;
}

export function exportToExcel(config: ExportTableConfig): void {
  const wb = XLSX.utils.book_new();
  const sheetRows: Array<Array<string | number>> = [];

  sheetRows.push([config.title]);
  if (config.subtitle) sheetRows.push([config.subtitle]);
  if (config.meta && config.meta.length > 0) {
    sheetRows.push([]);
    for (const m of config.meta) {
      sheetRows.push([m.label, m.value]);
    }
  }
  sheetRows.push([]);
  sheetRows.push(config.columns);
  for (const r of config.rows) {
    sheetRows.push(r);
  }

  const ws = XLSX.utils.aoa_to_sheet(sheetRows);
  XLSX.utils.book_append_sheet(wb, ws, 'Laporan');
  XLSX.writeFile(wb, `${config.fileName}.xlsx`);
}

export function exportToPdf(config: ExportTableConfig): void {
  const doc = new jsPDF({ orientation: config.columns.length > 6 ? 'landscape' : 'portrait' });
  doc.setFontSize(14);
  doc.setTextColor(15, 31, 58);
  doc.text(config.title, 14, 16);

  let y = 23;
  if (config.subtitle) {
    doc.setFontSize(10);
    doc.setTextColor(71, 85, 105);
    doc.text(config.subtitle, 14, y);
    y += 6;
  }

  if (config.meta && config.meta.length > 0) {
    doc.setFontSize(9);
    doc.setTextColor(51, 65, 85);
    for (const m of config.meta) {
      doc.text(`${m.label}: ${m.value}`, 14, y);
      y += 5;
    }
    y += 2;
  }

  autoTable(doc, {
    startY: y,
    head: [config.columns],
    body: config.rows.map((r) => r.map((v) => String(v))),
    styles: { fontSize: 8.5, cellPadding: 2.5 },
    headStyles: { fillColor: [15, 31, 58], textColor: 255 },
    alternateRowStyles: { fillColor: [248, 250, 252] },
  });

  doc.save(`${config.fileName}.pdf`);
}

function escapeHtml(text: string): string {
  return text
    .replaceAll('&', '&amp;')
    .replaceAll('<', '&lt;')
    .replaceAll('>', '&gt;')
    .replaceAll('"', '&quot;')
    .replaceAll("'", '&#39;');
}

export function exportDocumentAsDoc(title: string, sections: Array<{ heading: string; body: string }>, fileName: string, meta: Array<{ label: string; value: string }> = []): void {
  const metaHtml = meta
    .map(
      (m) =>
        `<tr><td style="padding:4px 8px;font-weight:600;width:220px;border:1px solid #cbd5e1;background:#f8fafc;">${escapeHtml(m.label)}</td><td style="padding:4px 8px;border:1px solid #cbd5e1;">${escapeHtml(m.value)}</td></tr>`
    )
    .join('');

  const sectionsHtml = sections
    .map(
      (s) =>
        `<h2 style="color:#0f1f3a;font-size:13pt;margin-top:16pt;margin-bottom:6pt;border-bottom:1px solid #cbd5e1;padding-bottom:3pt;">${escapeHtml(s.heading)}</h2><p style="white-space:pre-wrap;line-height:1.5;font-size:10.5pt;">${escapeHtml(s.body || '-')}</p>`
    )
    .join('');

  const html = `<!DOCTYPE html><html lang="id"><head><meta charset="utf-8"><title>${escapeHtml(title)}</title></head><body style="font-family:Calibri,Arial,sans-serif;color:#0f172a;padding:24px;"><h1 style="color:#0f1f3a;font-size:16pt;margin-bottom:8pt;">${escapeHtml(title)}</h1>${metaHtml ? `<table style="border-collapse:collapse;width:100%;margin-bottom:16pt;font-size:10pt;">${metaHtml}</table>` : ''}${sectionsHtml}</body></html>`;

  const blob = new Blob([html], { type: 'application/msword' });
  const url = URL.createObjectURL(blob);
  const a = document.createElement('a');
  a.href = url;
  a.download = `${fileName}.doc`;
  document.body.appendChild(a);
  a.click();
  document.body.removeChild(a);
  URL.revokeObjectURL(url);
}
