// The patient's own view: next steps as tasks they answer (REQ-PV-5) and who looked at their record (REQ-PV-6).
// Pure functions over the clinic database. The patient never sees a flag, a rule or a draft.
import type { AuditEntry, AuditKind, ClinicDb, Patient, TaskAnswer, Text } from "@/domain/types";
import { T, nextId, nextStamp, withAudit } from "@/lib/clinicOps";

export type TaskKind = "prep" | "step";
export interface PatientTask { key: string; kind: TaskKind; text: Text; date: string }
export type TaskAnswerValue = "understood" | "questions";

/** The patient's tasks: the preparation (if any), then the next step itself. A task's key holds the next date, so a new next step starts unanswered. */
export function tasksOf(p: Patient): PatientTask[] {
  const out: PatientTask[] = [];
  if (p.next.prep) out.push({ key: `${p.next.date}:prep`, kind: "prep", text: p.next.prep, date: p.next.date });
  out.push({ key: `${p.next.date}:step`, kind: "step", text: p.next.plain, date: p.next.date });
  return out;
}

const answersOf = (db: ClinicDb, patientId: string, task: string): TaskAnswer[] =>
  (db.answers ?? []).filter((a) => a.patientId === patientId && a.task === task);

/** The patient's latest answer to a task, or undefined. */
export function answerOf(db: ClinicDb, patientId: string, task: string): TaskAnswerValue | undefined {
  const last = answersOf(db, patientId, task).filter((a) => a.answer !== "answered").at(-1);
  return last?.answer === "understood" || last?.answer === "questions" ? last.answer : undefined;
}

/** Tasks of the current next step the patient has open questions about: answered "I have questions" and not yet marked answered by the clinician. */
export function openQuestions(db: ClinicDb, p: Patient): PatientTask[] {
  return tasksOf(p).filter((task) => {
    const list = answersOf(db, p.id, task.key);
    const asked = list.map((a, i) => (a.answer === "questions" ? i : -1)).filter((i) => i >= 0).at(-1) ?? -1;
    return asked >= 0 && answerOf(db, p.id, task.key) === "questions" && !list.slice(asked + 1).some((a) => a.answer === "answered");
  });
}

/** The patient answers a task; logged with who and when. */
export function answerTask(db: ClinicDb, patientId: string, task: string, answer: TaskAnswerValue): ClinicDb {
  if (answerOf(db, patientId, task) === answer) return db;
  const list = db.answers ?? [];
  const entry: TaskAnswer = { id: nextId("t", list.map((a) => a.id)), patientId, task, answer, at: nextStamp(db.audit), by: "patient" };
  return withAudit({ ...db, answers: [...list, entry] }, [{
    by: "patient", kind: answer === "understood" ? "task-understood" : "task-questions", patientId,
    what: answer === "understood" ? T("Patient: I understand", "Пацијент: Разумем") : T("Patient: I have questions", "Пацијент: Имам питања"),
    after: task,
  }]);
}

/** The clinician has answered the patient's questions (e.g. by phone); logged. */
export function markQuestionsAnswered(db: ClinicDb, p: Patient): ClinicDb {
  const open = openQuestions(db, p);
  if (!open.length) return db;
  let list = db.answers ?? [];
  for (const task of open) list = [...list, { id: nextId("t", list.map((a) => a.id)), patientId: p.id, task: task.key, answer: "answered", at: nextStamp(db.audit), by: "clinician" }];
  return withAudit({ ...db, answers: list }, [{ by: "clinician", kind: "questions-answered", patientId: p.id, what: T("Patient's questions answered", "Одговорено на питања пацијента"), after: open.map((x) => x.key).join(", ") }]);
}

/** What the patient's access log shows: who looked at or changed their record. No flags, rules or drafts (REQ-PV-6). */
export const ACCESS_KINDS: readonly AuditKind[] = ["record-viewed", "record-entry", "stage-changed", "summary-approved", "questions-answered"];

/** The newest entries of the patient's own access log (only their own, only by someone else). */
export function accessLog(db: ClinicDb, patientId: string, limit = 8): AuditEntry[] {
  return db.audit.filter((a) => a.patientId === patientId && a.by !== "patient" && ACCESS_KINDS.includes(a.kind)).slice(0, limit);
}
