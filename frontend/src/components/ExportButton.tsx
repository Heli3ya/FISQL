import { Download } from 'lucide-react';
import type { Lang } from '../types';

export interface ExcelColumn<T> {
  header: string;
  value: (row: T) => string | number | boolean | null | undefined;
}

/**
 * Escape XML special characters safely.
 */
function xmlEscape(str: string): string {
  return str
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;')
    .replace(/'/g, '&apos;')
    .replace(/[\x00-\x08\x0B\x0C\x0E-\x1F]/g, '');
}

/**
 * Neutralize Excel/CSV Formula Injection (CWE-1236) on string cells.
 */
function sanitizeString(raw: string): string {
  const cleaned = raw.replace(/\r?\n/g, ' ').trim();
  return /^[=+\-@\t\r]/.test(cleaned) ? `'${cleaned}` : cleaned;
}

function colLetter(index: number): string {
  let name = '';
  let n = index + 1;
  while (n > 0) {
    const rem = (n - 1) % 26;
    name = String.fromCharCode(65 + rem) + name;
    n = Math.floor((n - 1) / 26);
  }
  return name;
}

function isIdentifierLike(value: string): boolean {
  // Preserve leading zeros & prevent scientific notation on national codes, mobiles, Sayadi codes
  return /^\d+$/.test(value) && (value.startsWith('0') || value.length >= 10);
}

/**
 * Tiny pure-TypeScript CRC32 + uncompressed PKZIP builder for genuine OOXML (.xlsx) files.
 */
const CRC_TABLE = (() => {
  const t = new Uint32Array(256);
  for (let i = 0; i < 256; i++) {
    let c = i;
    for (let k = 0; k < 8; k++) c = (c & 1) ? (0xedb88320 ^ (c >>> 1)) : (c >>> 1);
    t[i] = c >>> 0;
  }
  return t;
})();

function crc32(bytes: Uint8Array): number {
  let crc = 0xffffffff;
  for (let i = 0; i < bytes.length; i++) crc = CRC_TABLE[(crc ^ bytes[i]) & 0xff] ^ (crc >>> 8);
  return (crc ^ 0xffffffff) >>> 0;
}

function buildZip(files: { name: string; content: string }[]): Blob {
  const encoder = new TextEncoder();
  const parts: Uint8Array[] = [];
  const central: Uint8Array[] = [];
  let offset = 0;

  for (const file of files) {
    const nameBytes = encoder.encode(file.name);
    const dataBytes = encoder.encode(file.content);
    const crc = crc32(dataBytes);

    const local = new Uint8Array(30 + nameBytes.length);
    const lv = new DataView(local.buffer);
    lv.setUint32(0, 0x04034b50, true);
    lv.setUint16(4, 20, true);
    lv.setUint16(6, 0x0800, true); // UTF-8 filename flag
    lv.setUint16(8, 0, true); // STORE (no compression)
    lv.setUint16(10, 0, true);
    lv.setUint16(12, 0x5421, true);
    lv.setUint32(14, crc, true);
    lv.setUint32(18, dataBytes.length, true);
    lv.setUint32(22, dataBytes.length, true);
    lv.setUint16(26, nameBytes.length, true);
    lv.setUint16(28, 0, true);
    local.set(nameBytes, 30);

    parts.push(local, dataBytes);

    const ch = new Uint8Array(46 + nameBytes.length);
    const cv = new DataView(ch.buffer);
    cv.setUint32(0, 0x02014b50, true);
    cv.setUint16(4, 20, true);
    cv.setUint16(6, 20, true);
    cv.setUint16(8, 0x0800, true);
    cv.setUint16(10, 0, true);
    cv.setUint16(12, 0, true);
    cv.setUint16(14, 0x5421, true);
    cv.setUint32(16, crc, true);
    cv.setUint32(20, dataBytes.length, true);
    cv.setUint32(24, dataBytes.length, true);
    cv.setUint16(28, nameBytes.length, true);
    cv.setUint16(30, 0, true);
    cv.setUint16(32, 0, true);
    cv.setUint16(34, 0, true);
    cv.setUint16(36, 0, true);
    cv.setUint32(38, 0, true);
    cv.setUint32(42, offset, true);
    ch.set(nameBytes, 46);
    central.push(ch);

    offset += local.length + dataBytes.length;
  }

  const centralSize = central.reduce((s, a) => s + a.length, 0);
  const eocd = new Uint8Array(22);
  const ev = new DataView(eocd.buffer);
  ev.setUint32(0, 0x06054b50, true);
  ev.setUint16(4, 0, true);
  ev.setUint16(6, 0, true);
  ev.setUint16(8, files.length, true);
  ev.setUint16(10, files.length, true);
  ev.setUint32(12, centralSize, true);
  ev.setUint32(16, offset, true);
  ev.setUint16(20, 0, true);

  return new Blob([...parts, ...central, eocd] as BlobPart[], {
    type: 'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet',
  });
}

function exportToExcelXlsx<T>(
  filenameBase: string,
  columns: ExcelColumn<T>[],
  rows: T[],
  lang: Lang
): boolean {
  if (!rows.length) return false;
  const isRtl = lang === 'fa';
  const align = isRtl ? 'right' : 'left';

  // Compute safe auto column widths (in Excel character units)
  const colWidths = columns.map((col) => {
    let maxLen = col.header.length;
    for (const r of rows) {
      const v = col.value(r);
      const s = v === null || v === undefined ? '' : String(v);
      if (s.length > maxLen) maxLen = s.length;
    }
    return Math.min(48, Math.max(12, maxLen + 5));
  });

  const colsXml = colWidths
    .map((w, i) => `<col min="${i + 1}" max="${i + 1}" width="${w}" customWidth="1"/>`)
    .join('');

  // Header row (style 1: FiSQL navy fill, bold white, centered)
  const headerCells = columns
    .map((col, idx) => `<c r="${colLetter(idx)}1" s="1" t="inlineStr"><is><t>${xmlEscape(sanitizeString(col.header))}</t></is></c>`)
    .join('');
  const rowXmls: string[] = [`<row r="1" ht="26" customHeight="1">${headerCells}</row>`];

  rows.forEach((row, rIdx) => {
    const excelRow = rIdx + 2;
    const zebra = rIdx % 2 === 1;
    const cells = columns
      .map((col, cIdx) => {
        const ref = `${colLetter(cIdx)}${excelRow}`;
        const raw = col.value(row);
        if (raw === null || raw === undefined || raw === '') {
          return `<c r="${ref}" s="${zebra ? 3 : 2}" t="inlineStr"><is><t></t></is></c>`;
        }
        if (typeof raw === 'boolean') {
          const label = lang === 'fa' ? (raw ? 'بله' : 'خیر') : (raw ? 'Yes' : 'No');
          return `<c r="${ref}" s="${zebra ? 3 : 2}" t="inlineStr"><is><t>${label}</t></is></c>`;
        }
        if (typeof raw === 'number' && Number.isFinite(raw)) {
          const isLargeId = Math.abs(raw) >= 1_000_000_000;
          if (isLargeId) {
            return `<c r="${ref}" s="${zebra ? 3 : 2}" t="inlineStr"><is><t>${xmlEscape(String(raw))}</t></is></c>`;
          }
          // Style 4/5: crisp thousand-separated number
          return `<c r="${ref}" s="${zebra ? 5 : 4}"><v>${raw}</v></c>`;
        }
        const text = sanitizeString(String(raw));
        if (isIdentifierLike(text)) {
          return `<c r="${ref}" s="${zebra ? 3 : 2}" t="inlineStr"><is><t>${xmlEscape(text)}</t></is></c>`;
        }
        return `<c r="${ref}" s="${zebra ? 3 : 2}" t="inlineStr"><is><t>${xmlEscape(text)}</t></is></c>`;
      })
      .join('');
    rowXmls.push(`<row r="${excelRow}" ht="21" customHeight="1">${cells}</row>`);
  });

  const lastCol = colLetter(Math.max(0, columns.length - 1));
  const lastRow = rows.length + 1;
  const sheetTitle = xmlEscape(filenameBase.slice(0, 31).replace(/[\\/?*[\]:]/g, '_'));

  const contentTypes =
    `<?xml version="1.0" encoding="UTF-8" standalone="yes"?>` +
    `<Types xmlns="http://schemas.openxmlformats.org/package/2006/content-types">` +
    `<Default Extension="rels" ContentType="application/vnd.openxmlformats-package.relationships+xml"/>` +
    `<Default Extension="xml" ContentType="application/xml"/>` +
    `<Override PartName="/xl/workbook.xml" ContentType="application/vnd.openxmlformats-officedocument.spreadsheetml.sheet.main+xml"/>` +
    `<Override PartName="/xl/worksheets/sheet1.xml" ContentType="application/vnd.openxmlformats-officedocument.spreadsheetml.worksheet+xml"/>` +
    `<Override PartName="/xl/styles.xml" ContentType="application/vnd.openxmlformats-officedocument.spreadsheetml.styles+xml"/>` +
    `</Types>`;

  const rootRels =
    `<?xml version="1.0" encoding="UTF-8" standalone="yes"?>` +
    `<Relationships xmlns="http://schemas.openxmlformats.org/package/2006/relationships">` +
    `<Relationship Id="rId1" Type="http://schemas.openxmlformats.org/officeDocument/2006/relationships/officeDocument" Target="xl/workbook.xml"/>` +
    `</Relationships>`;

  const workbookXml =
    `<?xml version="1.0" encoding="UTF-8" standalone="yes"?>` +
    `<workbook xmlns="http://schemas.openxmlformats.org/spreadsheetml/2006/main" xmlns:r="http://schemas.openxmlformats.org/officeDocument/2006/relationships">` +
    `<sheets><sheet name="${sheetTitle}" sheetId="1" r:id="rId1"/></sheets>` +
    `</workbook>`;

  const workbookRels =
    `<?xml version="1.0" encoding="UTF-8" standalone="yes"?>` +
    `<Relationships xmlns="http://schemas.openxmlformats.org/package/2006/relationships">` +
    `<Relationship Id="rId1" Type="http://schemas.openxmlformats.org/officeDocument/2006/relationships/worksheet" Target="worksheets/sheet1.xml"/>` +
    `<Relationship Id="rId2" Type="http://schemas.openxmlformats.org/officeDocument/2006/relationships/styles" Target="styles.xml"/>` +
    `</Relationships>`;

  const stylesXml =
    `<?xml version="1.0" encoding="UTF-8" standalone="yes"?>` +
    `<styleSheet xmlns="http://schemas.openxmlformats.org/spreadsheetml/2006/main">` +
    `<fonts count="2">` +
      `<font><sz val="11"/><color rgb="FF141E2E"/><name val="Tahoma"/></font>` +
      `<font><b/><sz val="11"/><color rgb="FFFFFFFF"/><name val="Tahoma"/></font>` +
    `</fonts>` +
    `<fills count="4">` +
      `<fill><patternFill patternType="none"/></fill>` +
      `<fill><patternFill patternType="gray125"/></fill>` +
      `<fill><patternFill patternType="solid"><fgColor rgb="FF0F2544"/></patternFill></fill>` +
      `<fill><patternFill patternType="solid"><fgColor rgb="FFF1F6FA"/></patternFill></fill>` +
    `</fills>` +
    `<borders count="2">` +
      `<border><left/><right/><top/><bottom/><diagonal/></border>` +
      `<border>` +
        `<left style="thin"><color rgb="FFD5E0EA"/></left>` +
        `<right style="thin"><color rgb="FFD5E0EA"/></right>` +
        `<top style="thin"><color rgb="FFD5E0EA"/></top>` +
        `<bottom style="thin"><color rgb="FFD5E0EA"/></bottom>` +
        `<diagonal/>` +
      `</border>` +
    `</borders>` +
    `<cellStyleXfs count="1"><xf numFmtId="0" fontId="0" fillId="0" borderId="0"/></cellStyleXfs>` +
    `<cellXfs count="6">` +
      `<xf numFmtId="0" fontId="0" fillId="0" borderId="0" xfId="0"/>` +
      `<xf numFmtId="0" fontId="1" fillId="2" borderId="1" xfId="0" applyFont="1" applyFill="1" applyBorder="1" applyAlignment="1"><alignment horizontal="center" vertical="center" readingOrder="${isRtl ? 2 : 1}"/></xf>` +
      `<xf numFmtId="49" fontId="0" fillId="0" borderId="1" xfId="0" applyNumberFormat="1" applyBorder="1" applyAlignment="1"><alignment horizontal="${align}" vertical="center" readingOrder="${isRtl ? 2 : 1}"/></xf>` +
      `<xf numFmtId="49" fontId="0" fillId="3" borderId="1" xfId="0" applyNumberFormat="1" applyFill="1" applyBorder="1" applyAlignment="1"><alignment horizontal="${align}" vertical="center" readingOrder="${isRtl ? 2 : 1}"/></xf>` +
      `<xf numFmtId="3" fontId="0" fillId="0" borderId="1" xfId="0" applyNumberFormat="1" applyBorder="1" applyAlignment="1"><alignment horizontal="center" vertical="center"/></xf>` +
      `<xf numFmtId="3" fontId="0" fillId="3" borderId="1" xfId="0" applyNumberFormat="1" applyFill="1" applyBorder="1" applyAlignment="1"><alignment horizontal="center" vertical="center"/></xf>` +
    `</cellXfs>` +
    `</styleSheet>`;

  const sheetXml =
    `<?xml version="1.0" encoding="UTF-8" standalone="yes"?>` +
    `<worksheet xmlns="http://schemas.openxmlformats.org/spreadsheetml/2006/main">` +
    `<dimension ref="A1:${lastCol}${lastRow}"/>` +
    `<sheetViews><sheetView tabSelected="1" rightToLeft="${isRtl ? 1 : 0}" workbookViewId="0"/></sheetViews>` +
    `<sheetFormatPr defaultRowHeight="20"/>` +
    `<cols>${colsXml}</cols>` +
    `<sheetData>${rowXmls.join('')}</sheetData>` +
    `<autoFilter ref="A1:${lastCol}${lastRow}"/>` +
    `</worksheet>`;

  const blob = buildZip([
    { name: '[Content_Types].xml', content: contentTypes },
    { name: '_rels/.rels', content: rootRels },
    { name: 'xl/workbook.xml', content: workbookXml },
    { name: 'xl/_rels/workbook.xml.rels', content: workbookRels },
    { name: 'xl/styles.xml', content: stylesXml },
    { name: 'xl/worksheets/sheet1.xml', content: sheetXml },
  ]);

  const url = URL.createObjectURL(blob);
  const stamp = new Intl.DateTimeFormat('en-CA', { timeZone: 'Asia/Tehran', year: 'numeric', month: '2-digit', day: '2-digit' }).format(new Date());
  const a = document.createElement('a');
  a.href = url;
  a.download = `${filenameBase}_${stamp}_${lang}.xlsx`;
  document.body.appendChild(a);
  a.click();
  document.body.removeChild(a);
  setTimeout(() => URL.revokeObjectURL(url), 1000);
  return true;
}

interface ExportButtonProps<T> {
  filename: string;
  columns: ExcelColumn<T>[];
  rows: T[];
  lang: Lang;
  label?: string;
  disabled?: boolean;
  onExported?: (count: number) => void;
  className?: string;
}

export function ExportButton<T>({
  filename,
  columns,
  rows,
  lang,
  label,
  disabled = false,
  onExported,
  className = '',
}: ExportButtonProps<T>) {
  const isEmpty = !rows.length;
  const text = label || (lang === 'fa' ? 'خروجی اکسل' : 'Export Excel');
  return (
    <button
      type="button"
      disabled={disabled || isEmpty}
      onClick={() => {
        const ok = exportToExcelXlsx(filename, columns, rows, lang);
        if (ok && onExported) onExported(rows.length);
      }}
      title={isEmpty ? (lang === 'fa' ? 'داده‌ای برای خروجی وجود ندارد' : 'No rows to export') : text}
      className={`glass-panel px-3 py-1.5 rounded-xl text-xs font-semibold inline-flex items-center gap-1.5 text-emerald-300 border border-emerald-400/25 hover:bg-emerald-500/15 disabled:opacity-45 disabled:cursor-not-allowed transition cursor-pointer shrink-0 ${className}`}
    >
      <Download className="w-3.5 h-3.5 shrink-0" />
      <span>{text}</span>
    </button>
  );
}
