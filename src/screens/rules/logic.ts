// Versioned clinical rules (REQ-RULE-*): which version applies on a date, which flags a new result raises, why (REQ-CW-7), publishing a new version.
// Pure functions over the clinic database. Thresholds are invented and simplified; not medical advice.
import { REFERENCE_RANGE, SEVERITIES, TODAY } from "@/domain/constants";
import type { ClinicDb, DateStr, Flag, Lab, RuleId, RuleVersion, Scan, Severity, Treatment } from "@/domain/types";
import { T, addDays, nextId, withAudit } from "@/lib/clinicOps";

export const RULE_IDS: readonly RuleId[] = ["TSH-HIGH", "TSH-LOW-TREATED", "FT4-LOW", "NODULE-SIZE", "LABS-OVERDUE"];

export const versionsOf = (rules: readonly RuleVersion[], ruleId: RuleId) =>
  rules.filter((r) => r.ruleId === ruleId).sort((a, b) => b.version - a.version);

/** The version valid on `date`: the one with the latest valid-from that is not after the date (REQ-RULE-2). */
export function versionAt(rules: readonly RuleVersion[], ruleId: RuleId, date: DateStr): RuleVersion | undefined {
  return rules
    .filter((r) => r.ruleId === ruleId && r.validFrom <= date)
    .sort((a, b) => b.validFrom.localeCompare(a.validFrom) || b.version - a.version)[0];
}

/** A threshold as shown: TSH to one decimal (4.0), everything else without a trailing zero (12, 3.5). */
export const formatThreshold = (n: number, unit: RuleVersion["unit"]) => (unit === "mIU/L" ? n.toFixed(1) : String(Number(n.toFixed(2))));

export type FlagSpec = Omit<Flag, "id">;

// ---- Rule evaluation: one pure check per rule, used both to raise flags and to explain them (REQ-CW-7) ----------------

/** The rules that check a lab result, a scan and a dose change. */
export const LAB_RULES: readonly RuleId[] = ["TSH-HIGH", "TSH-LOW-TREATED", "FT4-LOW"];

/** The record entry a rule looks at: a lab result, a scan, or a dose change checked as of a date (LABS-OVERDUE). */
export type CheckedEntry =
  | { kind: "lab"; lab: Lab }
  | { kind: "scan"; scan: Scan }
  | { kind: "dose"; dose: Treatment; asOf: DateStr };

/** An extra condition a rule needs besides its threshold, with whether it holds. */
export type Condition =
  | { key: "onDose"; met: boolean }
  | { key: "tshAboveRange"; met: boolean; tsh: number; max: number }
  | { key: "tirads"; met: boolean; tirads: number | null }
  | { key: "noLab"; met: boolean; from: DateStr; until: DateStr };

/** One rule version applied to one entry: the value it compares, whether the comparison with the threshold holds,
 *  the extra conditions, and whether the rule raises a flag (all of them hold). */
export interface RuleCheck { rule: RuleVersion; value: number; met: boolean; conditions: Condition[]; raises: boolean }

/** How a rule version compares a value with its threshold. "within": the value (weeks passed) has reached the window. */
export function compare(op: RuleVersion["op"], value: number, threshold: number): boolean {
  if (op === "above") return value > threshold;
  if (op === "below") return value < threshold;
  return value >= threshold;
}

const daysBetween = (from: DateStr, to: DateStr) => Math.round((Date.parse(`${to}T00:00:00Z`) - Date.parse(`${from}T00:00:00Z`)) / 86_400_000);
const onDose = (db: ClinicDb, patientId: string, date: DateStr) => db.treatments.some((t) => t.patientId === patientId && t.doseUg !== undefined && t.date <= date);

/** Applies one rule version to one entry (REQ-RULE-2). Pure: changes nothing. */
export function checkRule(db: ClinicDb, v: RuleVersion, entry: CheckedEntry): RuleCheck {
  const conditions: Condition[] = [];
  let value = 0;
  if (entry.kind === "lab") {
    const { lab } = entry;
    value = v.ruleId === "FT4-LOW" ? lab.ft4 : lab.tsh;
    if (v.ruleId === "TSH-LOW-TREATED") conditions.push({ key: "onDose", met: onDose(db, lab.patientId, lab.date) });
    if (v.ruleId === "FT4-LOW") conditions.push({ key: "tshAboveRange", met: lab.tsh > REFERENCE_RANGE.tsh.max, tsh: lab.tsh, max: REFERENCE_RANGE.tsh.max });
  } else if (entry.kind === "scan") {
    // The largest nodule with TI-RADS 4 or 5, or the largest nodule when none has.
    const bySize = [...entry.scan.nodules].sort((a, b) => b.sizeMm - a.sizeMm);
    const n = bySize.find((x) => x.tirads >= 4) ?? bySize[0];
    value = n?.sizeMm ?? 0;
    conditions.push({ key: "tirads", met: !!n && n.tirads >= 4, tirads: n?.tirads ?? null });
  } else {
    const { dose, asOf } = entry;
    const until = addDays(dose.date, v.threshold * 7);
    value = Math.floor(daysBetween(dose.date, asOf) / 7);
    const answered = db.labs.some((l) => l.patientId === dose.patientId && l.date > dose.date && l.date <= until);
    conditions.push({ key: "noLab", met: !answered, from: dose.date, until });
  }
  const met = compare(v.op, value, v.threshold);
  return { rule: v, value, met, conditions, raises: met && conditions.every((c) => c.met) };
}

const spec = (patientId: string, v: RuleVersion, value: number, entryId: string, date: DateStr): FlagSpec =>
  ({ patientId, ruleId: v.ruleId, version: v.version, value, threshold: v.threshold, unit: v.unit, severity: v.severity, entryId, date, status: "open" });

/** The flags a new lab result raises, each by the rule version valid on the result's date (REQ-RULE-2, REQ-RULE-3). */
export function flagsForLab(db: ClinicDb, lab: Lab): FlagSpec[] {
  const out: FlagSpec[] = [];
  for (const ruleId of LAB_RULES) {
    const v = versionAt(db.rules, ruleId, lab.date);
    const c = v && checkRule(db, v, { kind: "lab", lab });
    if (v && c?.raises) out.push(spec(lab.patientId, v, c.value, lab.id, lab.date));
  }
  return out;
}

/** A nodule of the rule's size or more with TI-RADS 4 or 5 asks for a biopsy discussion. */
export function flagsForScan(db: ClinicDb, scan: Scan): FlagSpec[] {
  const v = versionAt(db.rules, "NODULE-SIZE", scan.date);
  const c = v && checkRule(db, v, { kind: "scan", scan });
  return v && c?.raises ? [spec(scan.patientId, v, c.value, scan.id, scan.date)] : [];
}

const latestDose = (db: ClinicDb, patientId: string) =>
  db.treatments.filter((t) => t.patientId === patientId && t.doseUg !== undefined).sort((a, b) => b.date.localeCompare(a.date))[0];

/** No TSH within the rule's weeks after the latest dose change: the flag is dated the day the window ended. */
export function flagsForOverdue(db: ClinicDb, patientId: string): FlagSpec[] {
  const dose = latestDose(db, patientId);
  const v = versionAt(db.rules, "LABS-OVERDUE", TODAY);
  if (!dose || !v) return [];
  const c = checkRule(db, v, { kind: "dose", dose, asOf: TODAY });
  return c.raises ? [spec(patientId, v, v.threshold, dose.id, addDays(dose.date, v.threshold * 7))] : [];
}

/** The day after which a version no longer applies: the valid-from of the next version, if any. */
export function validUntil(rules: readonly RuleVersion[], v: RuleVersion): DateStr | undefined {
  return rules.filter((r) => r.ruleId === v.ruleId && r.validFrom > v.validFrom).map((r) => r.validFrom).sort()[0];
}

/** "Why?": how a rule reached its answer for one entry, step by step (REQ-CW-7). `at` is the check by the version that applied on the
 *  entry's date (for a flag: the version that raised it); `current` is what today's version would say, only when it is a different
 *  version. The explanation never changes the flag or the record. */
export interface Explanation {
  ruleId: RuleId;
  entry: CheckedEntry;
  /** The date the rule looked at: the result's date, or the end of the LABS-OVERDUE window. */
  date: DateStr;
  at: RuleCheck;
  validTo?: DateStr;
  current?: RuleCheck;
  flag?: Flag;
}

const entryOf = (db: ClinicDb, flag: Flag): CheckedEntry | undefined => {
  const lab = db.labs.find((l) => l.id === flag.entryId);
  if (lab) return { kind: "lab", lab };
  const scan = db.scans.find((s) => s.id === flag.entryId);
  if (scan) return { kind: "scan", scan };
  const dose = db.treatments.find((t) => t.id === flag.entryId);
  return dose ? { kind: "dose", dose, asOf: flag.date } : undefined;
};

function explain(db: ClinicDb, v: RuleVersion, entry: CheckedEntry, date: DateStr, flag?: Flag): Explanation {
  const now = versionAt(db.rules, v.ruleId, TODAY);
  return {
    ruleId: v.ruleId, entry, date, flag,
    at: checkRule(db, v, entry),
    validTo: validUntil(db.rules, v),
    current: now && now.version !== v.version ? checkRule(db, now, entry) : undefined,
  };
}

/** Explains a flag by the rule version that raised it, plus the current version when that is newer (REQ-CW-7). */
export function explainFlag(db: ClinicDb, flag: Flag): Explanation | undefined {
  const v = db.rules.find((r) => r.ruleId === flag.ruleId && r.version === flag.version);
  const entry = entryOf(db, flag);
  return v && entry ? explain(db, v, entry, flag.date, flag) : undefined;
}

/** Explains every lab rule for one lab result, each by the version valid on the result's date (REQ-CW-7). */
export function explainLab(db: ClinicDb, lab: Lab): Explanation[] {
  return LAB_RULES.flatMap((ruleId) => {
    const v = versionAt(db.rules, ruleId, lab.date);
    const flag = db.flags.find((f) => f.ruleId === ruleId && f.entryId === lab.id);
    return v ? [explain(db, v, { kind: "lab", lab }, lab.date, flag)] : [];
  });
}

/** Adds the flags (skipping one already raised for the same patient, rule and entry) and logs each in the audit trail. Existing flags are never touched (REQ-RULE-4). */
export function raiseFlags(db: ClinicDb, specs: readonly FlagSpec[]): ClinicDb {
  let next = db;
  for (const s of specs) {
    if (next.flags.some((f) => f.patientId === s.patientId && f.ruleId === s.ruleId && f.entryId === s.entryId)) continue;
    const flag: Flag = { ...s, id: nextId("f", next.flags.map((f) => f.id)) };
    next = withAudit({ ...next, flags: [...next.flags, flag] }, [{
      by: "system", kind: "flag-raised", patientId: s.patientId, ruleId: s.ruleId, ruleVersion: s.version, severity: s.severity,
      what: T(`Flag ${s.ruleId} v${s.version} raised`, `Подигнута ознака ${s.ruleId} в${s.version}`),
      after: `${s.value} ${s.unit} vs ${s.threshold} ${s.unit}`,
    }]);
  }
  return next;
}

/** Can a new version of this rule be valid from `validFrom`? It must start after the latest version (versions are never edited or overlapped). */
export function publishError(db: ClinicDb, ruleId: RuleId, threshold: number, validFrom: DateStr): "threshold" | "date" | null {
  if (!Number.isFinite(threshold) || threshold <= 0) return "threshold";
  const latest = versionsOf(db.rules, ruleId).map((r) => r.validFrom).sort().at(-1) ?? "";
  return validFrom && validFrom > latest ? null : "date";
}

/** Publishes the next version of a rule with its severity (the previous version's unless given). The old versions and every existing flag
 *  stay exactly as they were (REQ-RULE-1, REQ-RULE-4, REQ-CW-6). */
export function publishRule(db: ClinicDb, ruleId: RuleId, threshold: number, validFrom: DateStr, severity?: Severity): ClinicDb {
  const prev = versionsOf(db.rules, ruleId)[0];
  if (!prev || publishError(db, ruleId, threshold, validFrom)) return db;
  const version = prev.version + 1;
  const t = formatThreshold(threshold, prev.unit);
  const next: RuleVersion = {
    ...prev, version, threshold, validFrom, publishedBy: "clinician", publishedOn: TODAY, severity: severity ?? prev.severity,
    description: T(`Threshold ${t} ${prev.unit}.`, `Граница ${t} ${prev.unit}.`),
  };
  return withAudit({ ...db, rules: [...db.rules, next] }, [{
    by: "clinician", kind: "rule-published", ruleId, ruleVersion: version, severity: next.severity,
    what: T(`Rule ${ruleId} v${version} published, valid from ${validFrom}`, `Правило ${ruleId} в${version} објављено, важи од ${validFrom}`),
    before: `v${prev.version}`, after: `v${version}: ${prev.op} ${threshold} ${prev.unit}`,
  }]);
}

/** Rank of a severity: 0 = urgent, the most pressing (REQ-CW-6). */
export const severityRank = (s: Severity) => SEVERITIES.indexOf(s);
