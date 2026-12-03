// Seed data of the mock API. The clinic database (src/domain/data.ts) is imported here and only here;
// screens get it from GET /api/clinic. The viewer's changes are stored whole (storage.ts).
import { seedClinic } from "@/domain/data";
import { DEFAULT_SEVERITY, SEVERITIES, nextTasks } from "@/domain/constants";
import type { ClinicDb, Severity } from "@/domain/types";

export const isObj = (v: unknown): v is Record<string, unknown> => typeof v === "object" && v !== null && !Array.isArray(v);

/** Slices that hold a viewer's saved state; `null` = nothing saved yet, the API answers with the seed. */
export const STATE_SLUGS = ["clinic"] as const;
export type StateSlug = (typeof STATE_SLUGS)[number];

export type Db = { clinic: ClinicDb | null };

const isClinic = (v: unknown): v is ClinicDb =>
  isObj(v) && ["patients", "visits", "labs", "scans", "treatments", "rules", "flags", "summaries", "audit"].every((k) => Array.isArray(v[k]));

/** `seed` builds the empty state; `valid` rejects stored data of the wrong shape (then the seed is used). */
export const SLICES: { [K in StateSlug]: { seed: () => Db[K]; valid: (v: unknown) => boolean } } = {
  clinic: { seed: () => null, valid: (v) => v === null || isClinic(v) },
};

export const seedDb = (): Db => ({ clinic: SLICES.clinic.seed() });

/** The sample database for GET /api/clinic while nothing is saved. */
export const clinicSeed = (): ClinicDb => seedClinic();

const severityOr = (v: unknown): Severity => (SEVERITIES.includes(v as Severity) ? (v as Severity) : DEFAULT_SEVERITY);
/** State saved before severities existed still loads: a rule version or flag without a severity is a warning (REQ-CW-6). */
export const withSeverities = (db: ClinicDb): ClinicDb => ({
  ...db,
  rules: db.rules.map((r) => ({ ...r, severity: severityOr(r.severity) })),
  flags: db.flags.map((f) => ({ ...f, severity: severityOr(f.severity) })),
});

/** State saved before next-step tasks existed still loads: the next step becomes the patient's only task, not yet answered (REQ-PV-5). */
export const withTasks = (db: ClinicDb): ClinicDb => ({
  ...db,
  patients: db.patients.map((p) => (Array.isArray(p.next?.tasks) ? p : { ...p, next: { ...p.next, tasks: nextTasks(p.id, p.next.date, p.next.plain) } })),
});

/** State saved before summaries had sentences still loads: the whole text is one sentence backed by every entry the summary used (REQ-AI-4). */
export const withSentences = (db: ClinicDb): ClinicDb => ({
  ...db,
  summaries: db.summaries.map((s) => (Array.isArray(s.sentences) ? s : { ...s, sentences: [{ text: s.text, sources: [...(s.usedEntries ?? [])] }] })),
});

/** State saved before scans had images still loads: a sample scan gets its sample images, any other scan keeps the drawing (REQ-CW-9). */
export const withScanImages = (db: ClinicDb): ClinicDb => {
  const images = new Map(clinicSeed().scans.map((s) => [s.id, s.images]));
  return { ...db, scans: db.scans.map((s) => (Array.isArray(s.images) || !images.get(s.id) ? s : { ...s, images: images.get(s.id) })) };
};

/** Saved state in today's shape: fills what older saved demo data lacks, without a schema bump. */
export const withDefaults = (db: ClinicDb): ClinicDb => withScanImages(withSentences(withTasks(withSeverities(db))));
