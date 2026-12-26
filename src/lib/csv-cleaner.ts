export type CsvDelimiter = "," | ";" | "\t" | "|";

export type HeaderCaseMode = "keep" | "title" | "snake" | "lower" | "upper";
export type ColumnTextCase = "keep" | "lower" | "upper" | "title";
export type ColumnFormatter = "none" | "number" | "date-iso" | "email" | "phone";
export type ColumnValidator =
  | "none"
  | "required"
  | "email"
  | "number"
  | "phone"
  | "url";

export interface ParsedCsvDataset {
  headers: string[];
  rows: string[][];
  detectedDelimiter: CsvDelimiter;
  hadBom: boolean;
}

export interface CsvGlobalRules {
  trimWhitespace: boolean;
  collapseSpaces: boolean;
  stripInvisibleChars: boolean;
  removeEmptyRows: boolean;
  removeEmptyColumns: boolean;
  deduplicate: boolean;
  dedupeColumn: "__all__" | number;
  dedupeKeep: "first" | "last";
  dedupeCaseInsensitive: boolean;
  standardizeNulls: boolean;
  nullReplacement: string;
  headerCase: HeaderCaseMode;
  findText: string;
  replaceText: string;
  findColumn: "__all__" | number;
  findCaseSensitive: boolean;
}

export interface CsvColumnRule {
  sourceIndex: number;
  originalName: string;
  outputName: string;
  included: boolean;
  textCase: ColumnTextCase;
  formatter: ColumnFormatter;
  validator: ColumnValidator;
}

export interface CleanedRow {
  sourceRowIndex: number;
  cells: string[];
  originalCells: string[];
  changedCols: number[];
  errorCols: Record<number, string>;
}

export interface CleaningStats {
  originalRowCount: number;
  cleanedRowCount: number;
  originalColCount: number;
  cleanedColCount: number;
  duplicatesRemoved: number;
  emptyRowsRemoved: number;
  emptyColsRemoved: number;
  cellsTrimmed: number;
  nullsStandardized: number;
  cellsFormatted: number;
  cellsReplaced: number;
  totalCellsModified: number;
  rowsModified: number;
  validationErrorCount: number;
  rowsWithErrors: number;
}

export interface CleanedCsvResult {
  headers: string[];
  activeColumnRules: CsvColumnRule[];
  rows: CleanedRow[];
  stats: CleaningStats;
}

export const DEFAULT_GLOBAL_RULES: CsvGlobalRules = {
  trimWhitespace: true,
  collapseSpaces: true,
  stripInvisibleChars: true,
  removeEmptyRows: true,
  removeEmptyColumns: false,
  deduplicate: true,
  dedupeColumn: "__all__",
  dedupeKeep: "first",
  dedupeCaseInsensitive: true,
  standardizeNulls: true,
  nullReplacement: "",
  headerCase: "keep",
  findText: "",
  replaceText: "",
  findColumn: "__all__",
  findCaseSensitive: false,
};

export const SAMPLE_MESSY_CSV = `  Full Name , Email Address , Phone , Company , Invoice Amount , Issue Date , Status , Unused Notes
  Ali   Raza ,  ALI.RAZA@GMAIL.COM , +92 (300) 123-4567 ,  BrightTech Labs , "PKR 45,000" , 12/25/2026 , Paid ,
Sara Khan,sara.khan@studio.pk,0321-9988776,PixelCraft Studio,"$1,250.00",2026/12/20,Pending,
  Ali   Raza ,  ali.raza@gmail.com , +92 (300) 123-4567 ,  BrightTech Labs , "PKR 45,000" , 12/25/2026 , Paid ,
,,,,,,
Bilal Ahmed,bilal-at-invalid-email,0333 4455667,N/A,Rs 18500,20-Dec-2026,Overdue,
  Ayesha Tariq , ayesha@novadigital.co , +92 345 7788990 , Nova Digital , "PKR 92,400.50" , 2026-12-18 , Paid ,
Hamza Malik,hamza.malik@apex.io,NULL,Apex Solutions,0,12-15-2026,Draft,
Usman Farooq,usman@cloudworks.pk,0301-5544332,CloudWorks,"PKR 32,000",2026-12-22,Paid,
Sara Khan,sara.khan@studio.pk,0321-9988776,PixelCraft Studio,"$1,250.00",2026/12/20,Pending,
Zainab Noor,zainab@verve.design,0312 6677889,Verve Design,"PKR 64,000",Dec 24 2026,Paid,
`;

const NULL_PLACEHOLDERS = new Set([
  "n/a",
  "na",
  "null",
  "none",
  "nil",
  "undefined",
  "-",
  "--",
  "?",
  "#n/a",
]);

export function detectDelimiter(rawText: string): CsvDelimiter {
  const sampleLines = rawText
    .replace(/^\uFEFF/, "")
    .split(/\r?\n/)
    .filter((line) => line.trim().length > 0)
    .slice(0, 10);

  if (sampleLines.length === 0) return ",";

  const candidates: CsvDelimiter[] = [",", ";", "\t", "|"];
  let best: CsvDelimiter = ",";
  let bestScore = -1;

  for (const delim of candidates) {
    const counts = sampleLines.map((line) => {
      let inQuotes = false;
      let count = 0;
      for (let i = 0; i < line.length; i++) {
        const ch = line[i];
        if (ch === '"') {
          inQuotes = !inQuotes;
        } else if (ch === delim && !inQuotes) {
          count++;
        }
      }
      return count;
    });

    const nonZero = counts.filter((c) => c > 0);
    if (nonZero.length === 0) continue;

    const avg = nonZero.reduce((a, b) => a + b, 0) / counts.length;
    const consistent = counts.every((c) => c === counts[0]) ? 1.5 : 1;
    const score = avg * consistent;

    if (score > bestScore) {
      bestScore = score;
      best = delim;
    }
  }

  return best;
}

export function parseCsvText(
  rawText: string,
  delimiterOverride?: CsvDelimiter,
  hasHeader = true
): ParsedCsvDataset {
  const hadBom = rawText.startsWith("\uFEFF");
  const text = hadBom ? rawText.slice(1) : rawText;
  const detectedDelimiter = delimiterOverride ?? detectDelimiter(text);

  const matrix: string[][] = [];
  let row: string[] = [];
  let field = "";
  let inQuotes = false;

  for (let i = 0; i < text.length; i++) {
    const ch = text[i];

    if (inQuotes) {
      if (ch === '"') {
        if (text[i + 1] === '"') {
          field += '"';
          i++;
        } else {
          inQuotes = false;
        }
      } else {
        field += ch;
      }
    } else {
      if (ch === '"') {
        inQuotes = true;
      } else if (ch === detectedDelimiter) {
        row.push(field);
        field = "";
      } else if (ch === "\r") {
        if (text[i + 1] === "\n") {
          i++;
        }
        row.push(field);
        matrix.push(row);
        row = [];
        field = "";
      } else if (ch === "\n") {
        row.push(field);
        matrix.push(row);
        row = [];
        field = "";
      } else {
        field += ch;
      }
    }
  }

  if (field.length > 0 || row.length > 0) {
    row.push(field);
    matrix.push(row);
  }

  // Drop trailing blank EOF row created by a final newline
  while (
    matrix.length > 0 &&
    matrix[matrix.length - 1].length === 1 &&
    matrix[matrix.length - 1][0] === ""
  ) {
    matrix.pop();
  }

  if (matrix.length === 0) {
    return {
      headers: [],
      rows: [],
      detectedDelimiter,
      hadBom,
    };
  }

  const maxCols = Math.max(...matrix.map((r) => r.length), 1);
  const normalized = matrix.map((r) => {
    if (r.length === maxCols) return r;
    return [...r, ...Array<string>(maxCols - r.length).fill("")];
  });

  if (hasHeader) {
    const rawHeaders = normalized[0].map((h, idx) => {
      const cleaned = h.trim();
      return cleaned || `Column ${idx + 1}`;
    });
    return {
      headers: rawHeaders,
      rows: normalized.slice(1),
      detectedDelimiter,
      hadBom,
    };
  }

  const generatedHeaders = Array.from(
    { length: maxCols },
    (_, idx) => `Column ${idx + 1}`
  );
  return {
    headers: generatedHeaders,
    rows: normalized,
    detectedDelimiter,
    hadBom,
  };
}

export function buildDefaultColumnRules(headers: string[]): CsvColumnRule[] {
  return headers.map((name, idx) => {
    const lower = name.toLowerCase();
    let formatter: ColumnFormatter = "none";
    let validator: ColumnValidator = "none";

    if (lower.includes("email") || lower.includes("e-mail")) {
      formatter = "email";
      validator = "email";
    } else if (lower.includes("date")) {
      formatter = "date-iso";
    }

    return {
      sourceIndex: idx,
      originalName: name,
      outputName: name,
      included: true,
      textCase: "keep",
      formatter,
      validator,
    };
  });
}

function toTitleCase(input: string): string {
  return input
    .toLowerCase()
    .replace(/\b([a-z])/g, (m) => m.toUpperCase());
}

function toSnakeCase(input: string): string {
  return input
    .trim()
    .replace(/([a-z0-9])([A-Z])/g, "$1_$2")
    .replace(/[^a-zA-Z0-9]+/g, "_")
    .replace(/^_+|_+$/g, "")
    .toLowerCase();
}

export function formatHeaderName(name: string, mode: HeaderCaseMode): string {
  const trimmed = name.trim().replace(/\s+/g, " ");
  switch (mode) {
    case "title":
      return toTitleCase(trimmed);
    case "snake":
      return toSnakeCase(trimmed) || trimmed;
    case "lower":
      return trimmed.toLowerCase();
    case "upper":
      return trimmed.toUpperCase();
    default:
      return trimmed;
  }
}

function tryFormatIsoDate(value: string): string | null {
  const v = value.trim();
  if (!v) return null;

  // Already YYYY-MM-DD
  const isoMatch = v.match(/^(\d{4})[-/](\d{1,2})[-/](\d{1,2})$/);
  if (isoMatch) {
    const y = Number(isoMatch[1]);
    const m = Number(isoMatch[2]);
    const d = Number(isoMatch[3]);
    if (m >= 1 && m <= 12 && d >= 1 && d <= 31) {
      return `${y}-${String(m).padStart(2, "0")}-${String(d).padStart(2, "0")}`;
    }
  }

  // MM/DD/YYYY or DD/MM/YYYY
  const slashMatch = v.match(/^(\d{1,2})[-/](\d{1,2})[-/](\d{4})$/);
  if (slashMatch) {
    const a = Number(slashMatch[1]);
    const b = Number(slashMatch[2]);
    const y = Number(slashMatch[3]);
    let m = a;
    let d = b;
    if (a > 12 && b <= 12) {
      d = a;
      m = b;
    }
    if (m >= 1 && m <= 12 && d >= 1 && d <= 31) {
      return `${y}-${String(m).padStart(2, "0")}-${String(d).padStart(2, "0")}`;
    }
  }

  // Natural date strings like "20-Dec-2026" or "Dec 24 2026"
  if (/[a-zA-Z]{3,}/.test(v)) {
    const parsed = new Date(v);
    if (!Number.isNaN(parsed.getTime())) {
      const y = parsed.getFullYear();
      const m = String(parsed.getMonth() + 1).padStart(2, "0");
      const d = String(parsed.getDate()).padStart(2, "0");
      return `${y}-${m}-${d}`;
    }
  }

  return null;
}

function applyColumnFormatter(
  value: string,
  formatter: ColumnFormatter
): string {
  if (!value) return value;

  switch (formatter) {
    case "email":
      return value.trim().toLowerCase().replace(/\s+/g, "");
    case "number": {
      const cleaned = value
        .replace(/(PKR|USD|EUR|GBP|AED|SAR|INR|Rs\.?|\$|€|£)/gi, "")
        .replace(/,/g, "")
        .trim();
      if (/^-?\d+(\.\d+)?$/.test(cleaned)) {
        return cleaned;
      }
      return value;
    }
    case "phone": {
      const hasPlus = value.trim().startsWith("+");
      const digits = value.replace(/[^\d]/g, "");
      if (!digits) return value;
      return hasPlus ? `+${digits}` : digits;
    }
    case "date-iso": {
      const iso = tryFormatIsoDate(value);
      return iso ?? value;
    }
    default:
      return value;
  }
}

function validateCell(value: string, validator: ColumnValidator): string | null {
  const v = value.trim();
  if (validator === "none") return null;

  if (validator === "required") {
    return v.length === 0 ? "Required value is missing" : null;
  }

  if (v.length === 0) return null;

  switch (validator) {
    case "email":
      return /^[^\s@]+@[^\s@]+\.[^\s@]{2,}$/.test(v)
        ? null
        : "Invalid email format";
    case "number": {
      const stripped = v.replace(/,/g, "");
      return /^-?\d+(\.\d+)?$/.test(stripped) ? null : "Expected a numeric value";
    }
    case "phone": {
      const digits = v.replace(/[^\d]/g, "");
      return digits.length >= 7 && digits.length <= 15
        ? null
        : "Invalid phone number";
    }
    case "url":
      return /^https?:\/\/[^\s/$.?#].[^\s]*$/i.test(v)
        ? null
        : "Invalid URL (must start with http:// or https://)";
    default:
      return null;
  }
}

function escapeRegExp(str: string): string {
  return str.replace(/[.*+?^${}()|[\]\\]/g, "\\$&");
}

export function cleanCsvDataset(
  dataset: ParsedCsvDataset,
  globalRules: CsvGlobalRules,
  columnRules: CsvColumnRule[],
  cellOverrides: Record<string, string> = {}
): CleanedCsvResult {
  const stats: CleaningStats = {
    originalRowCount: dataset.rows.length,
    cleanedRowCount: 0,
    originalColCount: dataset.headers.length,
    cleanedColCount: 0,
    duplicatesRemoved: 0,
    emptyRowsRemoved: 0,
    emptyColsRemoved: 0,
    cellsTrimmed: 0,
    nullsStandardized: 0,
    cellsFormatted: 0,
    cellsReplaced: 0,
    totalCellsModified: 0,
    rowsModified: 0,
    validationErrorCount: 0,
    rowsWithErrors: 0,
  };

  if (dataset.headers.length === 0) {
    return {
      headers: [],
      activeColumnRules: [],
      rows: [],
      stats,
    };
  }

  // 1. Determine active columns (user-included + optional removeEmptyColumns)
  let activeRules = columnRules.filter((col) => col.included);

  if (globalRules.removeEmptyColumns) {
    const beforeLen = activeRules.length;
    activeRules = activeRules.filter((col) =>
      dataset.rows.some((r) => (r[col.sourceIndex] ?? "").trim().length > 0)
    );
    stats.emptyColsRemoved = beforeLen - activeRules.length;
  }

  const outputHeaders = activeRules.map((col) =>
    formatHeaderName(col.outputName || col.originalName, globalRules.headerCase)
  );
  stats.cleanedColCount = outputHeaders.length;

  const findRegex =
    globalRules.findText.length > 0
      ? new RegExp(
          escapeRegExp(globalRules.findText),
          globalRules.findCaseSensitive ? "g" : "gi"
        )
      : null;

  // 2. Transform every row & cell
  const transformed: CleanedRow[] = [];

  for (let rIdx = 0; rIdx < dataset.rows.length; rIdx++) {
    const rawRow = dataset.rows[rIdx];
    const cells: string[] = [];
    const originalCells: string[] = [];
    const changedCols: number[] = [];

    for (let outColIdx = 0; outColIdx < activeRules.length; outColIdx++) {
      const colRule = activeRules[outColIdx];
      const rawVal = rawRow[colRule.sourceIndex] ?? "";
      originalCells.push(rawVal);

      const overrideKey = `${rIdx}:${colRule.sourceIndex}`;
      if (overrideKey in cellOverrides) {
        const manualVal = cellOverrides[overrideKey];
        cells.push(manualVal);
        if (manualVal !== rawVal) {
          changedCols.push(outColIdx);
          stats.totalCellsModified++;
        }
        continue;
      }

      let val = rawVal;

      // Invisible characters & control chars
      if (globalRules.stripInvisibleChars) {
        const stripped = val.replace(/[\u200B-\u200D\uFEFF\u0000-\u0008\u000B\u000C\u000E-\u001F\u007F]/g, "");
        if (stripped !== val) {
          val = stripped;
        }
      }

      // Trim & collapse spaces
      if (globalRules.trimWhitespace || globalRules.collapseSpaces) {
        let next = val;
        if (globalRules.trimWhitespace) next = next.trim();
        if (globalRules.collapseSpaces) next = next.replace(/[ \t]{2,}/g, " ");
        if (next !== val) {
          stats.cellsTrimmed++;
          val = next;
        }
      }

      // Standardize NULL / N/A placeholders
      if (
        globalRules.standardizeNulls &&
        val.length > 0 &&
        NULL_PLACEHOLDERS.has(val.trim().toLowerCase())
      ) {
        if (val !== globalRules.nullReplacement) {
          stats.nullsStandardized++;
          val = globalRules.nullReplacement;
        }
      }

      // Find & Replace
      if (
        findRegex &&
        (globalRules.findColumn === "__all__" ||
          globalRules.findColumn === colRule.sourceIndex)
      ) {
        const replaced = val.replace(findRegex, globalRules.replaceText);
        if (replaced !== val) {
          stats.cellsReplaced++;
          val = replaced;
        }
      }

      // Column formatter
      if (colRule.formatter !== "none" && val.length > 0) {
        const formatted = applyColumnFormatter(val, colRule.formatter);
        if (formatted !== val) {
          stats.cellsFormatted++;
          val = formatted;
        }
      }

      // Column text case
      if (colRule.textCase !== "keep" && val.length > 0) {
        let cased = val;
        if (colRule.textCase === "lower") cased = val.toLowerCase();
        else if (colRule.textCase === "upper") cased = val.toUpperCase();
        else if (colRule.textCase === "title") cased = toTitleCase(val);
        if (cased !== val) {
          stats.cellsFormatted++;
          val = cased;
        }
      }

      cells.push(val);
      if (val !== rawVal) {
        changedCols.push(outColIdx);
        stats.totalCellsModified++;
      }
    }

    // Empty row check
    const isEmptyRow = cells.every((c) => c.trim().length === 0);
    if (globalRules.removeEmptyRows && isEmptyRow) {
      stats.emptyRowsRemoved++;
      continue;
    }

    transformed.push({
      sourceRowIndex: rIdx,
      cells,
      originalCells,
      changedCols,
      errorCols: {},
    });
  }

  // 3. Deduplication
  let finalRows = transformed;
  if (globalRules.deduplicate && transformed.length > 1) {
    const dedupeOutColIdx =
      globalRules.dedupeColumn === "__all__"
        ? -1
        : activeRules.findIndex(
            (col) => col.sourceIndex === globalRules.dedupeColumn
          );

    const makeKey = (row: CleanedRow) => {
      const rawKey =
        dedupeOutColIdx >= 0
          ? row.cells[dedupeOutColIdx] ?? ""
          : row.cells.join("\u001F");
      return globalRules.dedupeCaseInsensitive
        ? rawKey.trim().toLowerCase()
        : rawKey.trim();
    };

    if (globalRules.dedupeKeep === "first") {
      const seen = new Set<string>();
      const kept: CleanedRow[] = [];
      for (const row of transformed) {
        const key = makeKey(row);
        if (dedupeOutColIdx >= 0 && key === "") {
          kept.push(row);
          continue;
        }
        if (seen.has(key)) {
          stats.duplicatesRemoved++;
          continue;
        }
        seen.add(key);
        kept.push(row);
      }
      finalRows = kept;
    } else {
      const seen = new Set<string>();
      const keptRev: CleanedRow[] = [];
      for (let i = transformed.length - 1; i >= 0; i--) {
        const row = transformed[i];
        const key = makeKey(row);
        if (dedupeOutColIdx >= 0 && key === "") {
          keptRev.push(row);
          continue;
        }
        if (seen.has(key)) {
          stats.duplicatesRemoved++;
          continue;
        }
        seen.add(key);
        keptRev.push(row);
      }
      finalRows = keptRev.reverse();
    }
  }

  // 4. Validation pass
  for (const row of finalRows) {
    let rowHasError = false;
    for (let outColIdx = 0; outColIdx < activeRules.length; outColIdx++) {
      const validator = activeRules[outColIdx].validator;
      if (validator === "none") continue;
      const err = validateCell(row.cells[outColIdx] ?? "", validator);
      if (err) {
        row.errorCols[outColIdx] = err;
        stats.validationErrorCount++;
        rowHasError = true;
      }
    }
    if (rowHasError) stats.rowsWithErrors++;
    if (row.changedCols.length > 0) stats.rowsModified++;
  }

  stats.cleanedRowCount = finalRows.length;

  return {
    headers: outputHeaders,
    activeColumnRules: activeRules,
    rows: finalRows,
    stats,
  };
}

export function serializeToCsv(
  headers: string[],
  rows: CleanedRow[],
  delimiter: CsvDelimiter = ","
): string {
  const escapeField = (val: string) => {
    const needsQuote =
      val.includes(delimiter) ||
      val.includes('"') ||
      val.includes("\n") ||
      val.includes("\r");
    if (!needsQuote) return val;
    return `"${val.replace(/"/g, '""')}"`;
  };

  const lines = [
    headers.map(escapeField).join(delimiter),
    ...rows.map((r) => r.cells.map(escapeField).join(delimiter)),
  ];
  return lines.join("\r\n");
}

export function serializeToJson(
  headers: string[],
  rows: CleanedRow[]
): string {
  const objects = rows.map((row) => {
    const obj: Record<string, string> = {};
    headers.forEach((header, idx) => {
      obj[header] = row.cells[idx] ?? "";
    });
    return obj;
  });
  return JSON.stringify(objects, null, 2);
}

export async function exportCleanedToExcel(
  headers: string[],
  rows: CleanedRow[],
  baseFileName: string
): Promise<void> {
  const ExcelJS = (await import("exceljs")).default;
  const wb = new ExcelJS.Workbook();
  wb.creator = "InvoiceDesk CSV Cleaner";
  wb.created = new Date();

  const sheet = wb.addWorksheet("Cleaned Data", {
    views: [{ state: "frozen", ySplit: 1 }],
  });

  const headerRow = sheet.addRow(headers);
  headerRow.font = { bold: true, color: { argb: "FFFFFFFF" }, size: 11 };
  headerRow.fill = {
    type: "pattern",
    pattern: "solid",
    fgColor: { argb: "FF1D4ED8" },
  };
  headerRow.alignment = { vertical: "middle", horizontal: "left" };
  headerRow.height = 24;

  for (const row of rows) {
    sheet.addRow(row.cells);
  }

  sheet.columns.forEach((column, idx) => {
    const headerLen = (headers[idx] || "").length;
    const sampleMax = Math.max(
      headerLen,
      ...rows.slice(0, 100).map((r) => (r.cells[idx] || "").length)
    );
    column.width = Math.min(48, Math.max(12, sampleMax + 4));
  });

  const buffer = await wb.xlsx.writeBuffer();
  const blob = new Blob([buffer], {
    type: "application/vnd.openxmlformats-officedocument.spreadsheetml.sheet",
  });
  triggerBlobDownload(blob, `${baseFileName}-cleaned.xlsx`);
}

export function triggerBlobDownload(blob: Blob, filename: string): void {
  const url = URL.createObjectURL(blob);
  const link = document.createElement("a");
  link.href = url;
  link.download = filename;
  document.body.appendChild(link);
  link.click();
  document.body.removeChild(link);
  setTimeout(() => URL.revokeObjectURL(url), 1000);
}

export function buildAuditReportText(
  fileName: string,
  stats: CleaningStats,
  globalRules: CsvGlobalRules
): string {
  const lines = [
    "InvoiceDesk — CSV Cleaner Audit Report",
    "======================================",
    `Source File: ${fileName || "Pasted CSV Data"}`,
    `Generated: ${new Date().toISOString()}`,
    "",
    "Summary",
    "-------",
    `Original Rows:         ${stats.originalRowCount}`,
    `Cleaned Rows:          ${stats.cleanedRowCount}`,
    `Original Columns:      ${stats.originalColCount}`,
    `Cleaned Columns:       ${stats.cleanedColCount}`,
    `Duplicates Removed:    ${stats.duplicatesRemoved}`,
    `Empty Rows Removed:    ${stats.emptyRowsRemoved}`,
    `Empty Columns Removed: ${stats.emptyColsRemoved}`,
    `Cells Trimmed:         ${stats.cellsTrimmed}`,
    `Nulls Standardized:    ${stats.nullsStandardized}`,
    `Cells Formatted:       ${stats.cellsFormatted}`,
    `Find & Replace Edits:  ${stats.cellsReplaced}`,
    `Total Cells Modified:  ${stats.totalCellsModified} (across ${stats.rowsModified} rows)`,
    `Validation Issues:     ${stats.validationErrorCount} (across ${stats.rowsWithErrors} rows)`,
    "",
    "Active Global Rules",
    "-------------------",
    `- Trim Whitespace: ${globalRules.trimWhitespace ? "ON" : "OFF"}`,
    `- Collapse Extra Spaces: ${globalRules.collapseSpaces ? "ON" : "OFF"}`,
    `- Strip Invisible/BOM Chars: ${globalRules.stripInvisibleChars ? "ON" : "OFF"}`,
    `- Remove Empty Rows: ${globalRules.removeEmptyRows ? "ON" : "OFF"}`,
    `- Remove Empty Columns: ${globalRules.removeEmptyColumns ? "ON" : "OFF"}`,
    `- Deduplicate Rows: ${globalRules.deduplicate ? `ON (keep ${globalRules.dedupeKeep})` : "OFF"}`,
    `- Standardize Null Placeholders: ${globalRules.standardizeNulls ? `ON -> "${globalRules.nullReplacement}"` : "OFF"}`,
    `- Header Case Normalization: ${globalRules.headerCase}`,
  ];
  return lines.join("\n");
}
