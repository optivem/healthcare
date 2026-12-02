// "Who looked at my record" (REQ-PV-6): the patient's own audit entries that a person on the care team made by looking at or
// deciding on the record. Rules, flags, rule versions, AI drafts and the patient's own answers never appear here.
import type { Actor, AuditEntry, ClinicDb, DateTimeStr } from "@/domain/types";

export type AccessKind = "record-viewed" | "summary-approved" | "stage-changed";
const ACCESS_KINDS: readonly AuditEntry["kind"][] = ["record-viewed", "summary-approved", "stage-changed"];

export interface AccessItem {
  id: string;
  kind: AccessKind;
  at: DateTimeStr;
  by: Actor;
  /** For a stage change: the stage the patient moved to. */
  stage?: number;
}

/** The patient's own access entries, newest first (the audit trail is already newest first). Only people, never the AI or the system. */
export const accessLog = (db: ClinicDb, patientId: string): AccessItem[] =>
  db.audit
    .filter((a) => a.patientId === patientId && ACCESS_KINDS.includes(a.kind) && a.by !== "ai" && a.by !== "system")
    .map((a) => ({ id: a.id, kind: a.kind as AccessKind, at: a.at, by: a.by, ...(a.kind === "stage-changed" ? { stage: Number(a.after) } : {}) }));
