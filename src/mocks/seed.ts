// Seed data of the mock API. The clinic database (src/domain/data.ts) is imported here and only here;
// screens get it from GET /api/clinic. The viewer's changes are stored whole (storage.ts).
import { seedClinic } from "@/domain/data";
import type { ClinicDb } from "@/domain/types";

export const isObj = (v: unknown): v is Record<string, unknown> => typeof v === "object" && v !== null && !Array.isArray(v);

/** Slices that hold a viewer's saved state; `null` = nothing saved yet, the API answers with the seed. */
export const STATE_SLUGS = ["clinic"] as const;
export type StateSlug = (typeof STATE_SLUGS)[number];

export type Db = { clinic: ClinicDb | null };

const isClinic = (v: unknown): v is ClinicDb =>
  isObj(v) && ["patients", "visits", "labs", "scans", "treatments", "rules", "flags", "summaries", "answers", "audit"].every((k) => Array.isArray(v[k]));

/** `seed` builds the empty state; `valid` rejects stored data of the wrong shape (then the seed is used). */
export const SLICES: { [K in StateSlug]: { seed: () => Db[K]; valid: (v: unknown) => boolean } } = {
  clinic: { seed: () => null, valid: (v) => v === null || isClinic(v) },
};

export const seedDb = (): Db => ({ clinic: SLICES.clinic.seed() });

/** The sample database for GET /api/clinic while nothing is saved. */
export const clinicSeed = (): ClinicDb => seedClinic();
