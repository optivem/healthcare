// Who is using the demo: a clinician, or a patient (one of the invented sample patients).
// `?role=clinician|patient&patient=p1..p7` win over localStorage and are saved, so tests and links can set them.
import type { Text } from "@/domain/types";

export interface RoleDef { id: string; person: Text; label: Text; does: Text }

export const ROLES = [
  {
    id: "clinician",
    person: { en: "Dr. Jelena Marković", sr: "Др Јелена Марковић" },
    label: { en: "Clinician", sr: "Лекар" },
    does: { en: "Sees every patient, records visits, labs, scans and decisions, moves patients along the pathway, reviews flags, approves summaries, publishes rule versions.", sr: "Види све пацијенте, уноси прегледе, анализе, налазе и одлуке, води пацијенте кроз ток лечења, прегледа ознаке, одобрава резимее, објављује верзије правила." },
  },
  {
    id: "patient",
    person: { en: "Patient", sr: "Пацијент" },
    label: { en: "Patient", sr: "Пацијент" },
    does: { en: "Sees only their own pathway, what comes next and the approved summary.", sr: "Види само свој ток лечења, шта следи и одобрени резиме." },
  },
] as const satisfies readonly RoleDef[];

export type RoleId = (typeof ROLES)[number]["id"];
export const DEFAULT_ROLE: RoleId = "clinician";
export const DEFAULT_PATIENT = "p1";
const ROLE_KEY = "healthcare.role";
const PATIENT_KEY = "healthcare.patient";

export const isRole = (v: unknown): v is RoleId => ROLES.some((r) => r.id === v);
export const roleDef = (id: RoleId): RoleDef => ROLES.find((r) => r.id === id) ?? ROLES[0];

/** The sample patients for the patient picker (id and name only; the data comes from the API). */
export const PICKER_PATIENTS: { id: string; name: Text }[] = [
  { id: "p1", name: { en: "Ana Petrović", sr: "Ана Петровић" } },
  { id: "p2", name: { en: "Milica Jovanović", sr: "Милица Јовановић" } },
  { id: "p3", name: { en: "Jovana Ilić", sr: "Јована Илић" } },
  { id: "p4", name: { en: "Marko Nikolić", sr: "Марко Николић" } },
  { id: "p5", name: { en: "Ivana Stojanović", sr: "Ивана Стојановић" } },
  { id: "p6", name: { en: "Dragana Pavlović", sr: "Драгана Павловић" } },
  { id: "p7", name: { en: "Stefan Đorđević", sr: "Стефан Ђорђевић" } },
];
export const isPatientId = (v: unknown): v is string => PICKER_PATIENTS.some((p) => p.id === v);

function readQuery(): URLSearchParams {
  try { return new URLSearchParams(window.location.search); } catch { return new URLSearchParams(); }
}

export function initialRole(): RoleId {
  try {
    const q = readQuery().get("role");
    if (isRole(q)) localStorage.setItem(ROLE_KEY, q);
    const stored = localStorage.getItem(ROLE_KEY);
    return isRole(stored) ? stored : DEFAULT_ROLE;
  } catch {
    return DEFAULT_ROLE;
  }
}

export function initialPatient(): string {
  try {
    const q = readQuery().get("patient");
    if (isPatientId(q)) localStorage.setItem(PATIENT_KEY, q);
    const stored = localStorage.getItem(PATIENT_KEY);
    return isPatientId(stored) ? stored : DEFAULT_PATIENT;
  } catch {
    return DEFAULT_PATIENT;
  }
}

export function saveRole(id: RoleId): void { try { localStorage.setItem(ROLE_KEY, id); } catch { /* the choice lasts for this page only */ } }
export function savePatient(id: string): void { try { localStorage.setItem(PATIENT_KEY, id); } catch { /* the choice lasts for this page only */ } }
