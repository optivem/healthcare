// Lab file import (REQ-LAB-*): read a CSV of lab results, match each row to a patient, check and convert the units, find the errors
// of each row, then save only the valid rows as lab entries by "lab import". Pure functions over the clinic database.
// Limits and conversions are simplified and invented; not medical advice.
import { TODAY } from "@/domain/constants";
import type { ClinicDb, DateStr, Flag } from "@/domain/types";
import { T, withAudit } from "@/lib/clinicOps";
import { recordLab } from "@/screens/patients/logic";

/** The columns a lab file must have (first line), in any order. */
export const COLUMNS = ["patient_id", "date", "tsh", "tsh_unit", "ft4", "ft4_unit"] as const;
type Column = (typeof COLUMNS)[number];

/** 1 ng/dL of free T4 is 12.871 pmol/L. */
export const FT4_NGDL_TO_PMOL = 12.871;

/** The units the import accepts, with the factor to the unit the record keeps (TSH mIU/L, free T4 pmol/L). Matched without case. */
export const UNITS = {
  tsh: { "miu/l": 1, "mu/l": 1, "µiu/ml": 1, "uiu/ml": 1 } as Record<string, number>,
  ft4: { "pmol/l": 1, "ng/dl": FT4_NGDL_TO_PMOL } as Record<string, number>,
};

/** Values outside these limits (in the record's units) cannot be a real result. */
export const LIMITS = { tsh: { min: 0, max: 100 }, ft4: { min: 0.1, max: 100 } };

export type ErrorCode = "unknownPatient" | "missingValue" | "unknownUnit" | "impossibleValue" | "duplicate";
export type Field = "patient" | "date" | "tsh" | "ft4";
export interface RowError { code: ErrorCode; field: Field }

/** One measured value of a row: as written in the file, and in the record's unit when it could be read. */
export interface Measure { raw: string; unit: string; value?: number; converted: boolean }

/** One row of the file as previewed: `line` is its line in the file (the header is line 1). Valid = no errors. */
export interface PreviewRow { line: number; patientId: string; date: DateStr; tsh: Measure; ft4: Measure; errors: RowError[] }

export interface Preview { file: string; rows: PreviewRow[]; fileError?: "empty" | "columns" }

export const isValid = (r: PreviewRow) => r.errors.length === 0;

const round1 = (n: number) => Math.round(n * 10) / 10;

/** Splits one CSV line on commas; a value in double quotes may hold a comma ("" is a quote). */
function cells(line: string): string[] {
  const out: string[] = [];
  let cur = "", quoted = false;
  for (let i = 0; i < line.length; i++) {
    const c = line[i];
    if (quoted) {
      if (c === '"' && line[i + 1] === '"') { cur += '"'; i++; }
      else if (c === '"') quoted = false;
      else cur += c;
    } else if (c === '"') quoted = true;
    else if (c === ",") { out.push(cur.trim()); cur = ""; }
    else cur += c;
  }
  out.push(cur.trim());
  return out;
}

const realDate = (s: string) => /^\d{4}-\d{2}-\d{2}$/.test(s) && new Date(`${s}T00:00:00Z`).toISOString().slice(0, 10) === s;

function measure(kind: "tsh" | "ft4", raw: string, unitRaw: string, errors: RowError[]): Measure {
  const unit = unitRaw.trim();
  const m: Measure = { raw, unit, converted: false };
  if (raw === "" || unit === "") { errors.push({ code: "missingValue", field: kind }); return m; }
  const factor = UNITS[kind][unit.toLowerCase()];
  if (factor === undefined) { errors.push({ code: "unknownUnit", field: kind }); return m; }
  const n = /^-?\d+(\.\d+)?$/.test(raw.replace(",", ".")) ? Number(raw.replace(",", ".")) : NaN;
  const value = round1(n * factor);
  if (!Number.isFinite(n) || value < LIMITS[kind].min || value > LIMITS[kind].max) { errors.push({ code: "impossibleValue", field: kind }); return m; }
  return { ...m, value: kind === "tsh" ? Number(n.toFixed(2)) : value, converted: factor !== 1 };
}

/** Reads a lab file and checks every row against the clinic database; changes nothing (REQ-LAB-1). */
export function previewFile(db: ClinicDb, file: string, text: string): Preview {
  const lines = text.replace(/^﻿/, "").split(/\r?\n/).map((l, i) => ({ l, line: i + 1 })).filter((x) => x.l.trim() !== "");
  if (lines.length === 0) return { file, rows: [], fileError: "empty" };
  const head = cells(lines[0].l).map((h) => h.toLowerCase());
  const col = Object.fromEntries(COLUMNS.map((c) => [c, head.indexOf(c)])) as Record<Column, number>;
  if (COLUMNS.some((c) => col[c] < 0)) return { file, rows: [], fileError: "columns" };
  const seen = new Set<string>();
  const rows = lines.slice(1).map(({ l, line }): PreviewRow => {
    const c = cells(l);
    const get = (k: Column) => c[col[k]] ?? "";
    const errors: RowError[] = [];
    const patientId = get("patient_id");
    const date = get("date");
    if (patientId === "") errors.push({ code: "missingValue", field: "patient" });
    else if (!db.patients.some((p) => p.id === patientId)) errors.push({ code: "unknownPatient", field: "patient" });
    if (date === "") errors.push({ code: "missingValue", field: "date" });
    else if (!realDate(date) || date > TODAY) errors.push({ code: "impossibleValue", field: "date" });
    const tsh = measure("tsh", get("tsh"), get("tsh_unit"), errors);
    const ft4 = measure("ft4", get("ft4"), get("ft4_unit"), errors);
    // One result per patient and day: already in the record, or an earlier row of this file that will be saved.
    if (errors.length === 0) {
      const key = `${patientId}|${date}`;
      if (seen.has(key) || db.labs.some((x) => x.patientId === patientId && x.date === date)) errors.push({ code: "duplicate", field: "date" });
      else seen.add(key);
    }
    return { line, patientId, date, tsh, ft4, errors };
  });
  return { file, rows };
}

export interface ImportResult { file: string; saved: { line: number; patientId: string; labId: string; flags: Flag[] }[]; rejected: number }

/** Saves the valid rows of a preview: each becomes a lab entry by "lab import" with the file name, the rules valid on the result's date
 *  run and raise flags (REQ-LAB-2). The import itself goes into the audit trail with the file, rows saved and rows rejected (REQ-LAB-3). */
export function applyImport(db: ClinicDb, preview: Preview): { db: ClinicDb; result: ImportResult } {
  let next = db;
  const saved: ImportResult["saved"] = [];
  for (const r of preview.rows.filter(isValid)) {
    const labs = next.labs.length, flags = next.flags.length;
    next = recordLab(next, r.patientId, { date: r.date, tsh: r.tsh.value!, ft4: r.ft4.value! }, preview.file);
    saved.push({ line: r.line, patientId: r.patientId, labId: next.labs[labs]?.id ?? "", flags: next.flags.slice(flags) });
  }
  const rejected = preview.rows.length - saved.length;
  next = withAudit(next, [{
    by: "clinician", kind: "lab-import",
    what: T(`Lab file ${preview.file} imported: ${saved.length} rows saved, ${rejected} rejected`, `Датотека налаза ${preview.file} увезена: сачувано редова ${saved.length}, одбијено ${rejected}`),
    after: `${preview.file}: ${saved.length} saved, ${rejected} rejected`,
  }]);
  return { db: next, result: { file: preview.file, saved, rejected } };
}
