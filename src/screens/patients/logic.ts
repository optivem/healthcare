// The pathway and the longitudinal record (REQ-PATH-*): stage-done checks, the next stage with the reason it is blocked,
// follow-up repeats, and the record newest first. Pure functions over the clinic database; every change only appends.
import { FOLLOW_UP_WEEKS, REFERENCE_RANGE, TODAY, nextTasks } from "@/domain/constants";
import type { Actor, AuditEntry, ClinicDb, DateStr, Flag, Lab, NextTask, Patient, Scan, StageId, TaskAnswer, Text, Treatment, TreatmentKind, Visit } from "@/domain/types";
import { T, addDays, nextId, withAudit } from "@/lib/clinicOps";
import { flagsForLab, flagsForOverdue, flagsForScan, raiseFlags } from "@/screens/rules/logic";

const byDateDesc = <E extends { date: DateStr }>(a: E, b: E) => b.date.localeCompare(a.date);

export const patientOf = (db: ClinicDb, id: string): Patient | undefined => db.patients.find((p) => p.id === id);
export const labsOf = (db: ClinicDb, id: string): Lab[] => db.labs.filter((l) => l.patientId === id).sort(byDateDesc);
export const scansOf = (db: ClinicDb, id: string): Scan[] => db.scans.filter((s) => s.patientId === id).sort(byDateDesc);
export const visitsOf = (db: ClinicDb, id: string): Visit[] => db.visits.filter((v) => v.patientId === id).sort(byDateDesc);
export const treatmentsOf = (db: ClinicDb, id: string): Treatment[] => db.treatments.filter((t) => t.patientId === id).sort(byDateDesc);
/** Dose entries (start or change), newest first. */
export const dosesOf = (db: ClinicDb, id: string): Treatment[] => treatmentsOf(db, id).filter((t) => t.doseUg !== undefined);
export const flagsOfPatient = (db: ClinicDb, id: string): Flag[] => db.flags.filter((f) => f.patientId === id);
export const openFlagCount = (db: ClinicDb, id: string) => db.flags.filter((f) => f.patientId === id && f.status === "open").length;
/** Open urgent flags of a patient, newest first (REQ-CW-6). */
export const urgentOpenFlags = (db: ClinicDb, id: string): Flag[] =>
  db.flags.filter((f) => f.patientId === id && f.status === "open" && f.severity === "urgent").sort(byDateDesc);

export const inRange = (tsh: number) => tsh >= REFERENCE_RANGE.tsh.min && tsh <= REFERENCE_RANGE.tsh.max;
/** Where a TSH value lies against the reference range. */
export const tshState = (tsh: number): "high" | "low" | "ok" => (tsh > REFERENCE_RANGE.tsh.max ? "high" : tsh < REFERENCE_RANGE.tsh.min ? "low" : "ok");

/** The ids of every record entry of a patient (what an AI summary can use). */
export const entryIdsOf = (db: ClinicDb, id: string): string[] =>
  [...visitsOf(db, id), ...labsOf(db, id), ...scansOf(db, id), ...treatmentsOf(db, id)].map((e) => e.id);

/** Patient list order: patients with an open urgent flag first (REQ-CW-6), then most open flags, then the earliest next date (REQ-CW-1). */
export const sortPatients = (db: ClinicDb): Patient[] => {
  const urgent = (id: string) => (urgentOpenFlags(db, id).length ? 1 : 0);
  return [...db.patients].sort((a, b) => urgent(b.id) - urgent(a.id) || openFlagCount(db, b.id) - openFlagCount(db, a.id) || a.next.date.localeCompare(b.next.date));
};

export type StageState = "done" | "current" | "upcoming";
export const stageState = (p: Patient, n: StageId): StageState => (n < p.stage ? "done" : n === p.stage ? "current" : "upcoming");

// ---- Is the current stage done? -----------------------------------------------------------------------------------------

export type Missing = "visit" | "labs" | "scan" | "decision" | "followups";

/** Two follow-ups in a row with TSH in range and no dose change: the two latest labs after the latest treatment entry are in range. */
export function followUpsDone(db: ClinicDb, id: string): boolean {
  const last = treatmentsOf(db, id)[0]?.date ?? "";
  const after = labsOf(db, id).filter((l) => l.date > last);
  return after.length >= 2 && after.slice(0, 2).every((l) => inRange(l.tsh));
}

/** What is still missing before the patient can leave the current stage; null when the stage is done (or there is no next stage). */
export function missingFor(db: ClinicDb, p: Patient): Missing | null {
  switch (p.stage) {
    case 1: return visitsOf(db, p.id).length ? null : "visit";
    case 2: return labsOf(db, p.id).length ? null : "labs";
    case 3: return scansOf(db, p.id).length ? null : "scan";
    case 4: return treatmentsOf(db, p.id).length ? null : "decision";
    case 5: return followUpsDone(db, p.id) ? null : "followups";
    default: return null;
  }
}

// ---- Changes (each returns a new database; nothing is deleted or overwritten) ---------------------------------------------

const upPatient = (db: ClinicDb, id: string, f: (p: Patient) => Patient): ClinicDb => ({ ...db, patients: db.patients.map((p) => (p.id === id ? f(p) : p)) });

const plainDate = (date: DateStr, en: string, sr: string): Patient["next"]["plain"] => T(en.replace("{d}", date), sr.replace("{d}", date));

type NextBase = Omit<Patient["next"], "tasks">;
/** A next step with its to-do list: the step in plain words, then any preparation (REQ-PV-5). */
const withTasks = (id: string, n: NextBase, prep: Text[] = []): Patient["next"] => ({ ...n, tasks: nextTasks(id, n.date, n.plain, prep) });

/** What happens next after entering a stage (plain wording for the patient), with what to prepare. */
function nextFor(id: string, stage: StageId): Patient["next"] {
  switch (stage) {
    case 2: { const d = addDays(TODAY, 2); return withTasks(id, { date: d, text: T("Blood test: TSH and free T4", "Анализа крви: ТСХ и слободни Т4"), plain: plainDate(d, "A blood test on {d}.", "Анализа крви {d}.") },
      [T("No need to eat beforehand.", "Није потребно да будете на гладно.")]); }
    case 3: { const d = addDays(TODAY, 3); return withTasks(id, { date: d, text: T("Thyroid ultrasound", "Ултразвук штитасте жлезде"), plain: plainDate(d, "A short, painless ultrasound of your neck on {d}.", "Кратак, безболан ултразвук врата {d}.") }); }
    case 4: { const d = addDays(TODAY, 7); return withTasks(id, { date: d, text: T("Treatment decision visit", "Преглед за одлуку о лечењу"), plain: plainDate(d, "A visit on {d} to talk about the results and what to do next.", "Преглед {d} да разговарамо о налазима и следећем кораку.") },
      [T("Write down any questions you want to ask at the visit.", "Запишите питања која желите да поставите на прегледу.")]); }
    case 5: return followUpNext(id);
    default: { const d = addDays(TODAY, 365); return withTasks(id, { date: d, text: T("Annual review", "Годишња контрола"), plain: plainDate(d, "Your yearly check-up on {d}.", "Ваша годишња контрола {d}.") },
      [T("Have a blood test (TSH) about a week before your yearly check-up.", "Урадите анализу крви (ТСХ) отприлике недељу дана пре годишње контроле.")]); }
  }
}
const followUpNext = (id: string): Patient["next"] => {
  const d = addDays(TODAY, FOLLOW_UP_WEEKS * 7);
  return withTasks(id, { date: d, text: T("Follow-up lab (TSH)", "Контролна анализа (ТСХ)"), plain: plainDate(d, "A blood test on {d} to see how your dose is working.", "Анализа крви {d} да видимо како делује ваша доза.") },
    [T("On the morning of the blood test, take your tablet after the blood is taken.", "Ујутру на дан анализе попијте таблету тек након вађења крви.")]);
};

/** Moves the patient to the next stage, only when the current one is done. */
export function advance(db: ClinicDb, id: string): ClinicDb {
  const p = patientOf(db, id);
  if (!p || p.stage >= 6 || missingFor(db, p)) return db;
  const stage = (p.stage + 1) as StageId;
  return withAudit(
    upPatient(db, id, (x) => ({ ...x, stage, stageSince: TODAY, next: nextFor(id, stage) })),
    [{ by: "clinician", kind: "stage-changed", patientId: id, what: T("Stage changed", "Промена фазе"), before: String(p.stage), after: String(stage) }],
  );
}

const recorded = (db: ClinicDb, id: string, entryId: string, en: string, sr: string, by: Actor = "clinician"): ClinicDb =>
  withAudit(db, [{ by, kind: "record-entry", patientId: id, what: T(en, sr), after: entryId }]);
/** After any new entry: a dose change may have gone without a TSH for too long. */
const finish = (db: ClinicDb, id: string): ClinicDb => raiseFlags(db, flagsForOverdue(db, id));
const idFor = (kind: "visit" | "lab" | "scan" | "tr", id: string, taken: readonly string[]) => nextId(`${id}-${kind}-`, taken);

export function recordVisit(db: ClinicDb, id: string, notes: string): ClinicDb {
  const entry: Visit = { id: idFor("visit", id, db.visits.map((v) => v.id)), patientId: id, date: TODAY, by: "clinician", notes: T(notes.trim(), notes.trim()) };
  return finish(recorded({ ...db, visits: [...db.visits, entry] }, id, entry.id, "Visit recorded", "Унет преглед"), id);
}

/** A new lab result (TSH mIU/L, free T4 pmol/L); the rules valid on its date run and raise flags. With `file` it comes from a lab file
 *  import: the entry and its audit line are by "lab-import" and keep the file name (REQ-LAB-2). */
export function recordLab(db: ClinicDb, id: string, v: { date: DateStr; tsh: number; ft4: number }, file?: string): ClinicDb {
  const by: Actor = file ? "lab-import" : "clinician";
  const entry: Lab = { id: idFor("lab", id, db.labs.map((l) => l.id)), patientId: id, date: v.date, by, tsh: v.tsh, ft4: v.ft4, ...(file ? { file } : {}) };
  const next = file
    ? recorded({ ...db, labs: [...db.labs, entry] }, id, entry.id, `Lab result imported from ${file}: TSH ${v.tsh}, free T4 ${v.ft4}`, `Налаз увезен из ${file}: ТСХ ${v.tsh}, слободни Т4 ${v.ft4}`, by)
    : recorded({ ...db, labs: [...db.labs, entry] }, id, entry.id, `Lab result recorded: TSH ${v.tsh}, free T4 ${v.ft4}`, `Унет налаз: ТСХ ${v.tsh}, слободни Т4 ${v.ft4}`);
  return finish(raiseFlags(next, flagsForLab(next, entry)), id);
}

export function recordScan(db: ClinicDb, id: string, nodule?: { sizeMm: number; tirads: 1 | 2 | 3 | 4 | 5 }): ClinicDb {
  const findings: Text = nodule
    ? T(`One nodule, ${nodule.sizeMm} mm, TI-RADS ${nodule.tirads}.`, `Један чвор, ${nodule.sizeMm} mm, TI-RADS ${nodule.tirads}.`)
    : T("No nodules.", "Без чворова.");
  const entry: Scan = { id: idFor("scan", id, db.scans.map((s) => s.id)), patientId: id, date: TODAY, by: "clinician", nodules: nodule ? [nodule] : [], findings };
  const next = recorded({ ...db, scans: [...db.scans, entry] }, id, entry.id, "Ultrasound recorded", "Унет ултразвучни налаз");
  return finish(raiseFlags(next, flagsForScan(next, entry)), id);
}

export type DecisionKind = "levothyroxine" | "watch" | "biopsy";

function addTreatment(db: ClinicDb, id: string, kind: TreatmentKind, doseUg: number | undefined, note: Text): ClinicDb {
  const entry: Treatment = { id: idFor("tr", id, db.treatments.map((t) => t.id)), patientId: id, date: TODAY, by: "clinician", kind, ...(doseUg !== undefined ? { doseUg } : {}), note };
  return recorded({ ...db, treatments: [...db.treatments, entry] }, id, entry.id, `Treatment recorded: ${note.en}`, `Унето лечење: ${note.sr}`);
}

/** The treatment decision of stage 4: levothyroxine with a dose, watch and wait, or a biopsy referral. */
export function recordDecision(db: ClinicDb, id: string, kind: DecisionKind, doseUg?: number): ClinicDb {
  if (kind === "levothyroxine") {
    if (!doseUg || doseUg <= 0) return db;
    return finish(addTreatment(db, id, "start", doseUg, T(`Start levothyroxine ${doseUg} µg.`, `Почетак левотироксина ${doseUg} µg.`)), id);
  }
  return finish(kind === "watch"
    ? addTreatment(db, id, "watch", undefined, T("Watch and wait.", "Пратити и чекати."))
    : addTreatment(db, id, "biopsy", undefined, T("Referred for biopsy.", "Упућен на биопсију.")), id);
}

/** Follow-up: a dose change keeps the patient in Follow-up and schedules the next lab FOLLOW_UP_WEEKS later (REQ-PATH-3). */
export function adjustDose(db: ClinicDb, id: string, doseUg: number): ClinicDb {
  const p = patientOf(db, id);
  if (!p || p.stage !== 5 || !(doseUg > 0)) return db;
  const next = addTreatment(db, id, "dose", doseUg, T(`Dose changed to ${doseUg} µg.`, `Доза промењена на ${doseUg} µg.`));
  return finish(upPatient(next, id, (x) => ({ ...x, next: followUpNext(id) })), id);
}

/** Acknowledge a flag with a note (the flag keeps its rule, version, value and threshold). */
export function acknowledgeFlag(db: ClinicDb, flagId: string, note: string): ClinicDb {
  const f = db.flags.find((x) => x.id === flagId);
  if (!f || f.status !== "open" || !note.trim()) return db;
  return withAudit(
    { ...db, flags: db.flags.map((x) => (x.id === flagId ? { ...x, status: "acknowledged" as const, ack: { at: `${TODAY}T12:00:00Z`, by: "clinician" as Actor, note: note.trim() } } : x)) },
    [{ by: "clinician", kind: "flag-acknowledged", patientId: f.patientId, ruleId: f.ruleId, ruleVersion: f.version, severity: f.severity,
       what: T(`Flag ${f.ruleId} v${f.version} acknowledged`, `Ознака ${f.ruleId} в${f.version} потврђена`), before: "open", after: `acknowledged: ${note.trim()}` }],
  );
}

/** The clinician opened the record: logged once per visit with who and when, so the patient can see who looked at it (REQ-PV-6). */
export function viewRecord(db: ClinicDb, id: string, by: Actor = "clinician"): ClinicDb {
  if (!patientOf(db, id)) return db;
  return withAudit(db, [{ by, kind: "record-viewed", patientId: id, what: T("Record viewed", "Картон прегледан") }]);
}

// ---- The patient's next-step tasks (REQ-PV-5) -------------------------------------------------------------------------------

/** The patient answers one task of their next step: "I understand" or "I have questions". The answer keeps who and when and goes
 *  into the audit trail; answering again (the other answer) is logged too. Answering the same way twice changes nothing, except that
 *  "I have questions" after the clinician talked it through opens a new question (REQ-CW-8). */
export function answerTask(db: ClinicDb, id: string, taskId: string, value: TaskAnswer, by: Actor = "patient"): ClinicDb {
  const p = patientOf(db, id);
  const task = p?.next.tasks.find((x) => x.id === taskId);
  if (!p || !task || (task.answer?.value === value && !task.answer.resolved)) return db;
  const withEntry = withAudit(db, [{
    by, kind: value === "understood" ? "task-understood" : "task-questions", patientId: id,
    what: value === "understood"
      ? T(`"I understand": ${task.text.en}`, `„Разумем“: ${task.text.sr}`)
      : T(`"I have questions": ${task.text.en}`, `„Имам питања“: ${task.text.sr}`),
    before: task.answer?.value ?? "—", after: value,
  }]);
  const answer = { value, at: withEntry.audit[0].at, by };
  return upPatient(withEntry, id, (x) => ({ ...x, next: { ...x.next, tasks: x.next.tasks.map((k) => (k.id === taskId ? { ...k, answer } : k)) } }));
}

/** The tasks of a patient's next step the patient has open questions about (patient list and record); talked-through ones are left out. */
export const questionsOf = (p: Patient): NextTask[] => (p.next.tasks ?? []).filter((k) => k.answer?.value === "questions" && !k.answer.resolved);

/** The clinician marks a patient's question about one task as talked through (REQ-CW-8): kept on the answer with who and when and
 *  logged in the audit trail. Only an open "I have questions" can be resolved; the patient answering again opens a new one. */
export function resolveQuestion(db: ClinicDb, id: string, taskId: string, by: Actor = "clinician"): ClinicDb {
  const p = patientOf(db, id);
  const task = p?.next.tasks.find((x) => x.id === taskId);
  if (!p || !task?.answer || task.answer.value !== "questions" || task.answer.resolved) return db;
  const withEntry = withAudit(db, [{
    by, kind: "question-resolved", patientId: id,
    what: T(`Question talked through: ${task.text.en}`, `Питање разјашњено: ${task.text.sr}`),
    before: "questions", after: "resolved",
  }]);
  const resolved = { at: withEntry.audit[0].at, by };
  return upPatient(withEntry, id, (x) => ({ ...x, next: { ...x.next, tasks: x.next.tasks.map((k) => (k.id === taskId && k.answer ? { ...k, answer: { ...k.answer, resolved } } : k)) } }));
}

// ---- The longitudinal record, newest first (REQ-PATH-4) -----------------------------------------------------------------------

export type TimelineKind = "visit" | "lab" | "scan" | "treatment" | "stage-change" | "flag" | "summary";
export interface TimelineItem {
  key: string;
  kind: TimelineKind;
  /** ISO date, or date and time for entries that come from the audit trail. */
  at: string;
  by: Actor;
  /** Order inside one day: the position in the audit trail (smaller = newer). */
  seq: number;
  text?: Text;
  lab?: { tsh: number; ft4: number };
  stage?: { from: number; to: number };
  flag?: Flag;
}

/** Every visit, lab, scan, treatment, stage change, flag and summary decision of a patient in one list, newest first. */
export function timeline(db: ClinicDb, id: string): TimelineItem[] {
  const audit: AuditEntry[] = db.audit;
  const seqOf = (pred: (a: AuditEntry) => boolean) => { const i = audit.findIndex(pred); return i < 0 ? 1e9 : i; };
  const entrySeq = (entryId: string) => seqOf((a) => a.kind === "record-entry" && a.after === entryId);
  const items: TimelineItem[] = [
    ...visitsOf(db, id).map((v): TimelineItem => ({ key: v.id, kind: "visit", at: v.date, by: v.by, seq: entrySeq(v.id), text: v.notes })),
    ...labsOf(db, id).map((l): TimelineItem => ({ key: l.id, kind: "lab", at: l.date, by: l.by, seq: entrySeq(l.id), lab: { tsh: l.tsh, ft4: l.ft4 } })),
    ...scansOf(db, id).map((s): TimelineItem => ({ key: s.id, kind: "scan", at: s.date, by: s.by, seq: entrySeq(s.id), text: s.findings })),
    ...treatmentsOf(db, id).map((t): TimelineItem => ({ key: t.id, kind: "treatment", at: t.date, by: t.by, seq: entrySeq(t.id), text: t.note })),
    ...flagsOfPatient(db, id).map((f): TimelineItem => ({
      key: f.id, kind: "flag", at: f.date, by: "system", flag: f,
      seq: seqOf((a) => a.kind === "flag-raised" && a.patientId === id && a.ruleId === f.ruleId && a.ruleVersion === f.version && a.after === `${f.value} ${f.unit} vs ${f.threshold} ${f.unit}`),
    })),
  ];
  audit.forEach((a, i) => {
    if (a.patientId !== id) return;
    if (a.kind === "stage-changed") items.push({ key: a.id, kind: "stage-change", at: a.at, by: a.by, seq: i, stage: { from: Number(a.before), to: Number(a.after) } });
    else if (a.kind === "flag-acknowledged" || a.kind.startsWith("summary-")) items.push({ key: a.id, kind: a.kind === "flag-acknowledged" ? "flag" : "summary", at: a.at, by: a.by, seq: i, text: a.what });
  });
  return items.sort((a, b) => b.at.slice(0, 10).localeCompare(a.at.slice(0, 10)) || a.seq - b.seq);
}

