// Fixed reference facts of the demo (not stored, not mutable). Screens may import these directly.
import type { NextTask, Severity, StageId, Text } from "./types";

/** The demo's "today"; sample dates are relative to it. */
export const TODAY = "2026-12-01";

export const REFERENCE_RANGE = {
  tsh: { min: 0.4, max: 4.0, unit: "mIU/L" },
  ft4: { min: 12, max: 22, unit: "pmol/L" },
} as const;

/** Weeks between a dose change and the next lab (REQ-PATH-3). */
export const FOLLOW_UP_WEEKS = 6;

export interface StageDef { id: StageId; name: Text; doneWhen: Text; plain: Text }

/** The six pathway stages (docs/requirements.md). `plain` is the calm wording for the patient. */
export const STAGES: readonly StageDef[] = [
  { id: 1, name: { en: "First visit", sr: "Први преглед" }, doneWhen: { en: "Symptoms and history recorded.", sr: "Симптоми и анамнеза су унети." }, plain: { en: "We talk about how you feel and your history.", sr: "Разговарамо о томе како се осећате и о вашој историји." } },
  { id: 2, name: { en: "Lab tests", sr: "Лабораторијске анализе" }, doneWhen: { en: "TSH and free T4 results are in.", sr: "Резултати ТСХ и слободног Т4 су стигли." }, plain: { en: "A blood test shows how your thyroid is working.", sr: "Анализа крви показује како ради ваша штитаста жлезда." } },
  { id: 3, name: { en: "Thyroid ultrasound", sr: "Ултразвук штитасте жлезде" }, doneWhen: { en: "Scan recorded.", sr: "Налаз ултразвука је унет." }, plain: { en: "A painless scan looks at the thyroid.", sr: "Безболан преглед ултразвуком прегледа штитасту жлезду." } },
  { id: 4, name: { en: "Treatment decision", sr: "Одлука о лечењу" }, doneWhen: { en: "Clinician records the decision.", sr: "Лекар уноси одлуку." }, plain: { en: "Your doctor decides the next step with you.", sr: "Ваш лекар са вама одлучује о следећем кораку." } },
  { id: 5, name: { en: "Follow-up", sr: "Контрола" }, doneWhen: { en: "Two follow-ups in a row in range, no dose change.", sr: "Две узастопне контроле у опсегу, без промене дозе." }, plain: { en: "Regular blood tests check that the dose suits you.", sr: "Редовне анализе крви проверавају да ли вам доза одговара." } },
  { id: 6, name: { en: "Stable", sr: "Стабилно стање" }, doneWhen: { en: "Annual review from here on.", sr: "Од сада годишња контрола." }, plain: { en: "Things are steady; one check-up a year.", sr: "Стање је стабилно; једна контрола годишње." } },
];

export const DISCLAIMER: Text = {
  en: "Demo with invented people and simplified thresholds. Not medical advice.",
  sr: "Демо са измишљеним особама и поједностављеним границама. Није медицински савет.",
};

/** The name of a stage (English and Serbian). */
export const stageName = (n: number): Text => STAGES.find((s) => s.id === n)?.name ?? { en: "", sr: "" };

/** Flag severities, most pressing first (REQ-CW-6). */
export const SEVERITIES: readonly Severity[] = ["urgent", "warning", "info"];
/** The severity of a rule version or flag saved before severities existed. */
export const DEFAULT_SEVERITY: Severity = "warning";

/** The to-do list of a next step (REQ-PV-5): the step itself in plain words, then any preparation. Ids are unique per patient and date. */
export const nextTasks = (patientId: string, date: string, plain: Text, prep: readonly Text[] = []): NextTask[] => [
  { id: `${patientId}-${date}-step`, kind: "step", text: plain },
  ...prep.map((text, i): NextTask => ({ id: `${patientId}-${date}-prep${i + 1}`, kind: "prep", text })),
];
