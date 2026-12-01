// Small pure helpers shared by the screens that change the clinic database: dates, ids, and appending to the audit trail.
import { TODAY } from "@/domain/constants";
import type { AuditEntry, ClinicDb, DateStr, DateTimeStr, Text } from "@/domain/types";

export const T = (en: string, sr: string): Text => ({ en, sr });

/** `date` plus `days` days, as an ISO date. */
export function addDays(date: DateStr, days: number): DateStr {
  const d = new Date(`${date}T00:00:00Z`);
  d.setUTCDate(d.getUTCDate() + days);
  return d.toISOString().slice(0, 10);
}

/** A time for the next audit entry: one second after the newest entry, never earlier than midday of the demo's today. */
export function nextStamp(audit: readonly AuditEntry[]): DateTimeStr {
  const floor = `${TODAY}T12:00:00Z`;
  const max = audit.reduce((m, a) => (a.at > m ? a.at : m), floor);
  const d = new Date(max);
  d.setUTCSeconds(d.getUTCSeconds() + 1);
  return d.toISOString().replace(".000Z", "Z");
}

/** The next free id with this prefix, e.g. `nextId("f", ["f1", "f7"])` is `f8`. */
export function nextId(prefix: string, ids: readonly string[]): string {
  const max = ids.reduce((m, id) => (id.startsWith(prefix) ? Math.max(m, Number(id.slice(prefix.length)) || 0) : m), 0);
  return `${prefix}${max + 1}`;
}

export type NewAudit = Omit<AuditEntry, "id" | "at">;

/** Append audit entries (given oldest first); the trail stays newest first. Nothing is ever removed or changed. */
export function withAudit(db: ClinicDb, entries: readonly NewAudit[]): ClinicDb {
  let audit = db.audit;
  for (const e of entries) {
    audit = [{ ...e, id: nextId("a", audit.map((a) => a.id)), at: nextStamp(audit) }, ...audit];
  }
  return { ...db, audit };
}
