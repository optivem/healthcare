// Versioned clinical rules (REQ-RULE-*): which version applies on a date, which flags a new result raises, publishing a new version.
// Pure functions over the clinic database. Thresholds are invented and simplified; not medical advice.
import { REFERENCE_RANGE, TODAY } from "@/domain/constants";
import type { ClinicDb, DateStr, Flag, Lab, RuleId, RuleVersion, Scan, Severity } from "@/domain/types";
import { T, addDays, nextId, withAudit } from "@/lib/clinicOps";

export const RULE_IDS: readonly RuleId[] = ["TSH-HIGH", "TSH-LOW-TREATED", "FT4-LOW", "NODULE-SIZE", "LABS-OVERDUE"];
export const SEVERITIES: readonly Severity[] = ["info", "warning", "urgent"];
/** Higher is more serious: urgent 2, warning 1, info 0. */
export const severityRank = (s: Severity) => SEVERITIES.indexOf(s);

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

const spec = (patientId: string, v: RuleVersion, value: number, entryId: string, date: DateStr): FlagSpec =>
  ({ patientId, ruleId: v.ruleId, version: v.version, value, threshold: v.threshold, unit: v.unit, severity: v.severity, entryId, date, status: "open" });

/** The flags a new lab result raises, each by the rule version valid on the result's date (REQ-RULE-2, REQ-RULE-3). */
export function flagsForLab(db: ClinicDb, lab: Lab): FlagSpec[] {
  const out: FlagSpec[] = [];
  const high = versionAt(db.rules, "TSH-HIGH", lab.date);
  if (high && lab.tsh > high.threshold) out.push(spec(lab.patientId, high, lab.tsh, lab.id, lab.date));
  const low = versionAt(db.rules, "TSH-LOW-TREATED", lab.date);
  const treated = db.treatments.some((t) => t.patientId === lab.patientId && t.doseUg !== undefined && t.date <= lab.date);
  if (low && treated && lab.tsh < low.threshold) out.push(spec(lab.patientId, low, lab.tsh, lab.id, lab.date));
  const ft4 = versionAt(db.rules, "FT4-LOW", lab.date);
  if (ft4 && lab.ft4 < ft4.threshold && lab.tsh > REFERENCE_RANGE.tsh.max) out.push(spec(lab.patientId, ft4, lab.ft4, lab.id, lab.date));
  return out;
}

/** A nodule of the rule's size or more with TI-RADS 4 or 5 asks for a biopsy discussion. */
export function flagsForScan(db: ClinicDb, scan: Scan): FlagSpec[] {
  const v = versionAt(db.rules, "NODULE-SIZE", scan.date);
  const big = v && scan.nodules.filter((n) => n.sizeMm >= v.threshold && n.tirads >= 4).sort((a, b) => b.sizeMm - a.sizeMm)[0];
  return v && big ? [spec(scan.patientId, v, big.sizeMm, scan.id, scan.date)] : [];
}

/** No TSH within the rule's weeks after the latest dose change: the flag is dated the day the window ended. */
export function flagsForOverdue(db: ClinicDb, patientId: string): FlagSpec[] {
  const dose = db.treatments.filter((t) => t.patientId === patientId && t.doseUg !== undefined).sort((a, b) => b.date.localeCompare(a.date))[0];
  const v = versionAt(db.rules, "LABS-OVERDUE", TODAY);
  if (!dose || !v) return [];
  const deadline = addDays(dose.date, v.threshold * 7);
  if (deadline > TODAY) return [];
  const answered = db.labs.some((l) => l.patientId === patientId && l.date > dose.date && l.date <= deadline);
  return answered ? [] : [spec(patientId, v, v.threshold, dose.id, deadline)];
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

/** Publishes the next version of a rule. The old versions and every existing flag stay exactly as they were (REQ-RULE-1, REQ-RULE-4).
 *  `severity` defaults to the latest version's (REQ-RULE-5). */
export function publishRule(db: ClinicDb, ruleId: RuleId, threshold: number, validFrom: DateStr, severity?: Severity): ClinicDb {
  const prev = versionsOf(db.rules, ruleId)[0];
  if (!prev || publishError(db, ruleId, threshold, validFrom)) return db;
  const version = prev.version + 1;
  const t = formatThreshold(threshold, prev.unit);
  const next: RuleVersion = {
    ...prev, version, threshold, validFrom, severity: severity ?? prev.severity, publishedBy: "clinician", publishedOn: TODAY,
    description: T(`Threshold ${t} ${prev.unit}.`, `Граница ${t} ${prev.unit}.`),
  };
  return withAudit({ ...db, rules: [...db.rules, next] }, [{
    by: "clinician", kind: "rule-published", ruleId, ruleVersion: version, severity: next.severity,
    what: T(`Rule ${ruleId} v${version} published, valid from ${validFrom}`, `Правило ${ruleId} в${version} објављено, важи од ${validFrom}`),
    before: `v${prev.version}`, after: `v${version}: ${prev.op} ${threshold} ${prev.unit}, ${next.severity}`,
  }]);
}
