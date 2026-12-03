// Unit tests of the rule checks (src/screens/rules/logic.ts): thresholds and the rule version valid on a result's date.
import { describe, expect, test } from "vitest";
import { seedClinic } from "@/domain/data";
import type { Lab, RuleId, Scan } from "@/domain/types";
import { checkRule, flagsForLab, flagsForScan, versionAt } from "@/screens/rules/logic";

const db = seedClinic();
const lab = (patientId: string, date: string, tsh: number, ft4: number): Lab => ({ id: "x-lab", patientId, date, by: "clinician", tsh, ft4 });
const version = (ruleId: RuleId, n: number) => db.rules.find((r) => r.ruleId === ruleId && r.version === n)!;

describe("checkRule", () => {
  test("[REQ-RULE-2] TSH-HIGH v2 raises above 4.0 mIU/L and not at 4.0", () => {
    const v = version("TSH-HIGH", 2);
    expect(checkRule(db, v, { kind: "lab", lab: lab("p1", "2026-12-01", 4.1, 15) })).toMatchObject({ value: 4.1, met: true, raises: true });
    expect(checkRule(db, v, { kind: "lab", lab: lab("p1", "2026-12-01", 4.0, 15) })).toMatchObject({ value: 4.0, met: false, raises: false });
  });

  test("[REQ-RULE-2] TSH-LOW-TREATED raises only for a patient on a dose", () => {
    const v = version("TSH-LOW-TREATED", 2);
    const treated = checkRule(db, v, { kind: "lab", lab: lab("p5", "2026-12-01", 0.2, 19) });
    expect(treated).toMatchObject({ met: true, raises: true, conditions: [{ key: "onDose", met: true }] });
    const untreated = checkRule(db, v, { kind: "lab", lab: lab("p1", "2026-12-01", 0.2, 19) });
    expect(untreated).toMatchObject({ met: true, raises: false, conditions: [{ key: "onDose", met: false }] });
  });

  test("[REQ-RULE-2] FT4-LOW raises only with TSH above the reference range", () => {
    const v = version("FT4-LOW", 1);
    expect(checkRule(db, v, { kind: "lab", lab: lab("p1", "2026-12-01", 5.6, 11) })).toMatchObject({ value: 11, raises: true });
    expect(checkRule(db, v, { kind: "lab", lab: lab("p1", "2026-12-01", 3.0, 11) })).toMatchObject({ value: 11, met: true, raises: false });
  });

  test("[REQ-RULE-2] NODULE-SIZE raises for a nodule of 10 mm or more with TI-RADS 4 or 5", () => {
    const v = version("NODULE-SIZE", 1);
    const scan = (nodules: Scan["nodules"]): Scan => ({ id: "x-scan", patientId: "p3", date: "2026-12-01", by: "clinician", nodules, findings: { en: "", sr: "" } });
    expect(checkRule(db, v, { kind: "scan", scan: scan([{ sizeMm: 10, tirads: 4 }]) }).raises).toBe(true);
    expect(checkRule(db, v, { kind: "scan", scan: scan([{ sizeMm: 9, tirads: 5 }]) }).raises).toBe(false);
    expect(checkRule(db, v, { kind: "scan", scan: scan([{ sizeMm: 20, tirads: 3 }]) }).raises).toBe(false);
    expect(checkRule(db, v, { kind: "scan", scan: scan([{ sizeMm: 20, tirads: 3 }, { sizeMm: 12, tirads: 4 }]) })).toMatchObject({ value: 12, raises: true });
    expect(flagsForScan(db, scan([{ sizeMm: 14, tirads: 4 }]))).toHaveLength(1);
  });
});

describe("rule versions", () => {
  test("[REQ-RULE-2] the version valid on the result's date applies", () => {
    expect(versionAt(db.rules, "TSH-HIGH", "2026-09-30")?.version).toBe(1);
    expect(versionAt(db.rules, "TSH-HIGH", "2026-10-01")?.version).toBe(2);
    expect(versionAt(db.rules, "TSH-HIGH", "2024-12-31")).toBeUndefined();
  });

  test("[REQ-RULE-2] TSH 4.3 raises no flag under v1 (> 4.5) but does under v2 (> 4.0)", () => {
    expect(flagsForLab(db, lab("p1", "2026-09-15", 4.3, 15))).toEqual([]);
    expect(flagsForLab(db, lab("p1", "2026-10-15", 4.3, 15))).toMatchObject([{ ruleId: "TSH-HIGH", version: 2, value: 4.3, threshold: 4.0 }]);
  });

  test("[REQ-RULE-3] a flag records the rule ID, version, value and threshold", () => {
    const [flag] = flagsForLab(db, lab("p1", "2026-12-01", 13.1, 9));
    expect(flag).toMatchObject({ patientId: "p1", ruleId: "TSH-HIGH", version: 2, value: 13.1, threshold: 4.0, unit: "mIU/L", entryId: "x-lab", date: "2026-12-01" });
  });
});
