/*
 * Branded PDF documents (payslips, reports, statements, vouchers), generated in the browser.
 * jsPDF is loaded on demand so it never weighs on the main bundle.
 * Documents are in English: the built-in PDF fonts have no Urdu glyphs.
 */
import type { jsPDF } from 'jspdf';
import type { UserOptions } from 'jspdf-autotable';

export interface PdfCompany {
  name: string;
  /** data: URL; PNG/JPEG are drawn, anything else falls back to an initial badge. */
  logoUrl?: string;
  primaryColor: string;
  address?: string;
  phone?: string;
  email?: string;
  ntn?: string;
}

export interface PdfDoc {
  doc: jsPDF;
  /** Draw a table; returns the y after it. */
  table: (options: UserOptions) => number;
  /** Current y cursor below the header. */
  y: number;
  margin: number;
  width: number;
  rgb: [number, number, number];
}

export const MARGIN = 40;

export function hexToRgb(hex: string): [number, number, number] {
  const m = /^#?([0-9a-f]{6})$/i.exec(hex.trim());
  const n = m?.[1] ? parseInt(m[1], 16) : 0x4f46e5;
  return [(n >> 16) & 255, (n >> 8) & 255, n & 255];
}

/** `PKR 12,345` (whole rupees) or `12,345.50` with `decimals`. */
export function pdfMoney(n: number, decimals = 0): string {
  const s = Math.abs(n).toLocaleString('en-US', {
    minimumFractionDigits: decimals,
    maximumFractionDigits: decimals,
  });
  return `${n < 0 ? '-' : ''}PKR ${s}`;
}

export function pdfAmount(n: number): string {
  if (n === 0) return '-';
  return n.toLocaleString('en-US', { minimumFractionDigits: 2, maximumFractionDigits: 2 });
}

const MONTHS = ['Jan', 'Feb', 'Mar', 'Apr', 'May', 'Jun', 'Jul', 'Aug', 'Sep', 'Oct', 'Nov', 'Dec'];

/** `2026-09-03` → `03 Sep 2026` (fixed 3-letter months, so table columns never wrap). */
export function pdfDate(iso: string): string {
  const [y = 1970, m = 1, d = 1] = iso.slice(0, 10).split('-').map(Number);
  return `${String(d).padStart(2, '0')} ${MONTHS[m - 1] ?? ''} ${y}`;
}

export function pdfPeriod(period: string): string {
  const [y = 1970, m = 1] = period.split('-').map(Number);
  return new Date(y, m - 1, 1).toLocaleDateString('en-GB', { month: 'long', year: 'numeric' });
}

/** Start a branded A4 document: colour band, logo, company details and the title block. */
export async function createPdf(
  company: PdfCompany,
  title: string,
  subtitle?: string,
  orientation: 'portrait' | 'landscape' = 'portrait',
): Promise<PdfDoc> {
  const [{ jsPDF }, { autoTable }] = await Promise.all([
    import('jspdf'),
    import('jspdf-autotable'),
  ]);
  const doc = new jsPDF({ unit: 'pt', format: 'a4', orientation });
  const width = doc.internal.pageSize.getWidth();
  const rgb = hexToRgb(company.primaryColor);

  doc.setFillColor(...rgb);
  doc.rect(0, 0, width, 6, 'F');

  // Logo or initial badge
  const logo = company.logoUrl ?? '';
  const format = logo.startsWith('data:image/png')
    ? 'PNG'
    : /^data:image\/jpe?g/.test(logo)
      ? 'JPEG'
      : null;
  if (format) {
    try {
      doc.addImage(logo, format, MARGIN, 26, 40, 40);
    } catch {
      /* fall back below */
    }
  } else {
    doc.setFillColor(...rgb);
    doc.roundedRect(MARGIN, 26, 40, 40, 8, 8, 'F');
    doc.setTextColor(255, 255, 255);
    doc.setFont('helvetica', 'bold');
    doc.setFontSize(20);
    doc.text(company.name.charAt(0).toUpperCase(), MARGIN + 20, 52, { align: 'center' });
  }

  doc.setTextColor(17, 24, 39);
  doc.setFont('helvetica', 'bold');
  doc.setFontSize(15);
  doc.text(company.name, MARGIN + 52, 40);
  doc.setFont('helvetica', 'normal');
  doc.setFontSize(8.5);
  doc.setTextColor(100, 116, 139);
  const details = [
    company.address,
    [company.phone, company.email].filter(Boolean).join('  ·  '),
    company.ntn ? `NTN: ${company.ntn}` : '',
  ].filter(Boolean) as string[];
  details.forEach((line, i) => doc.text(line, MARGIN + 52, 54 + i * 11));

  doc.setTextColor(...rgb);
  doc.setFont('helvetica', 'bold');
  doc.setFontSize(16);
  doc.text(title.toUpperCase(), width - MARGIN, 42, { align: 'right' });
  if (subtitle) {
    doc.setFont('helvetica', 'normal');
    doc.setFontSize(9.5);
    doc.setTextColor(71, 85, 105);
    doc.text(subtitle, width - MARGIN, 57, { align: 'right' });
  }
  doc.setDrawColor(226, 232, 240);
  doc.line(MARGIN, 92, width - MARGIN, 92);

  const pdf: PdfDoc = {
    doc,
    y: 108,
    margin: MARGIN,
    width,
    rgb,
    table: (options) => {
      autoTable(doc, {
        margin: { left: MARGIN, right: MARGIN, bottom: 50 },
        styles: { font: 'helvetica', fontSize: 9, cellPadding: 5, textColor: [30, 41, 59] },
        headStyles: { fillColor: rgb, textColor: [255, 255, 255], fontStyle: 'bold' },
        alternateRowStyles: { fillColor: [248, 250, 252] },
        ...options,
      });
      const last = (doc as unknown as { lastAutoTable?: { finalY: number } }).lastAutoTable;
      pdf.y = (last?.finalY ?? pdf.y) + 16;
      return pdf.y;
    },
  };
  return pdf;
}

/** Key/value grid in two columns (e.g. employee details). */
export function infoGrid(pdf: PdfDoc, rows: readonly [string, string][]): void {
  const { doc, margin, width } = pdf;
  const colW = (width - margin * 2) / 2;
  doc.setFontSize(9);
  rows.forEach(([k, v], i) => {
    const x = margin + (i % 2) * colW;
    const y = pdf.y + Math.floor(i / 2) * 16;
    doc.setFont('helvetica', 'normal');
    doc.setTextColor(100, 116, 139);
    doc.text(k, x, y);
    doc.setFont('helvetica', 'bold');
    doc.setTextColor(15, 23, 42);
    doc.text(v || '-', x + 95, y);
  });
  pdf.y += Math.ceil(rows.length / 2) * 16 + 8;
}

/** A highlighted total line (e.g. Net pay). */
export function totalBox(pdf: PdfDoc, label: string, value: string, note?: string): void {
  const { doc, margin, width, rgb } = pdf;
  const h = note ? 46 : 34;
  doc.setFillColor(rgb[0], rgb[1], rgb[2]);
  doc.roundedRect(margin, pdf.y, width - margin * 2, h, 6, 6, 'F');
  doc.setTextColor(255, 255, 255);
  doc.setFont('helvetica', 'bold');
  doc.setFontSize(12);
  doc.text(label, margin + 14, pdf.y + 21);
  doc.setFontSize(14);
  doc.text(value, width - margin - 14, pdf.y + 22, { align: 'right' });
  if (note) {
    doc.setFont('helvetica', 'normal');
    doc.setFontSize(8.5);
    doc.text(note, margin + 14, pdf.y + 36);
  }
  pdf.y += h + 18;
}

export function signatures(pdf: PdfDoc, labels: readonly string[]): void {
  const { doc, margin, width } = pdf;
  const y = Math.max(pdf.y + 40, doc.internal.pageSize.getHeight() - 110);
  const w = (width - margin * 2) / labels.length;
  doc.setDrawColor(148, 163, 184);
  doc.setFontSize(8.5);
  doc.setFont('helvetica', 'normal');
  doc.setTextColor(100, 116, 139);
  labels.forEach((l, i) => {
    const x = margin + i * w;
    doc.line(x + 10, y, x + w - 20, y);
    doc.text(l, x + 10, y + 12);
  });
}

/** Footer on every page, then save. */
export function finish(
  pdf: PdfDoc,
  fileName: string,
  footnote = 'Computer-generated document.',
): void {
  const { doc, margin, width } = pdf;
  const pages = doc.getNumberOfPages();
  const h = doc.internal.pageSize.getHeight();
  const stamp = new Date().toLocaleString('en-GB', { dateStyle: 'medium', timeStyle: 'short' });
  for (let p = 1; p <= pages; p++) {
    doc.setPage(p);
    doc.setDrawColor(226, 232, 240);
    doc.line(margin, h - 34, width - margin, h - 34);
    doc.setFont('helvetica', 'normal');
    doc.setFontSize(7.5);
    doc.setTextColor(148, 163, 184);
    doc.text(`${footnote} Generated ${stamp} · WorkHub`, margin, h - 22);
    doc.text(`Page ${p} of ${pages}`, width - margin, h - 22, { align: 'right' });
  }
  doc.save(fileName.replace(/[^\w.-]+/g, '_'));
}
