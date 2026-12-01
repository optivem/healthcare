// The AI record summary (REQ-AI-*). The text is pre-written and template-generated in the browser: no real AI call.
// The AI only drafts; every decision is the clinician's and is logged. A patient only ever sees the approved version.
import { REFERENCE_RANGE, TODAY } from "@/domain/constants";
import type { ClinicDb, Summary, SummarySentence, Text } from "@/domain/types";
import { T, nextId, withAudit } from "@/lib/clinicOps";
import { dosesOf, entryIdsOf, flagsOfPatient, labsOf, patientOf, scansOf, visitsOf } from "./logic";

export type SummaryStatus = "none" | "draft" | "approved" | "rejected" | "outdated";

const ofPatient = (db: ClinicDb, id: string) => db.summaries.filter((s) => s.patientId === id);

/** The newest summary of the patient (the one being worked on). */
export const currentSummary = (db: ClinicDb, id: string): Summary | undefined => ofPatient(db, id).at(-1);
/** The newest approved summary: the only one a patient sees (REQ-PV-3, REQ-AI-3). */
export const approvedSummary = (db: ClinicDb, id: string): Summary | undefined => ofPatient(db, id).filter((s) => s.status === "approved").at(-1);

/** A summary is out of date when the record has an entry it did not use. */
export const isOutdated = (db: ClinicDb, s: Summary): boolean => entryIdsOf(db, s.patientId).some((e) => !s.usedEntries.includes(e));

export function summaryStatus(db: ClinicDb, id: string): SummaryStatus {
  const s = currentSummary(db, id);
  if (!s) return "none";
  if (s.status === "rejected") return "rejected";
  return isOutdated(db, s) ? "outdated" : s.status;
}

/** Template-generated draft, sentence by sentence, each with the record entries it came from (REQ-AI-4). */
export function draftSentences(db: ClinicDb, id: string): SummarySentence[] {
  const p = patientOf(db, id);
  const lab = labsOf(db, id)[0];
  const scan = scansOf(db, id)[0];
  const dose = dosesOf(db, id)[0];
  const visit = visitsOf(db, id).at(-1); // the first visit: the symptoms
  const out: SummarySentence[] = [];
  const say = (en: string, sr: string, sources: (string | undefined)[]) => out.push({ text: T(en, sr), sources: sources.filter((x): x is string => !!x) });
  if (lab) {
    if (lab.tsh > REFERENCE_RANGE.tsh.max) say("Your blood test shows that your thyroid is working more slowly than it should.", "Ваша анализа крви показује да штитаста жлезда ради спорије него што би требало.", [lab.id, visit?.id]);
    else if (lab.tsh < REFERENCE_RANGE.tsh.min) say("Your blood test shows that your thyroid hormone level is a little high.", "Ваша анализа крви показује да је ниво хормона штитасте жлезде благо повишен.", [lab.id]);
    else say("Your thyroid hormone levels are in the healthy range.", "Нивои хормона штитасте жлезде су у здравом опсегу.", [lab.id]);
  }
  if (dose) say(`You take levothyroxine, ${dose.doseUg} µg a day.`, `Узимате левотироксин, ${dose.doseUg} µg дневно.`, [dose.id]);
  if (scan) {
    if (scan.nodules.length) say("The ultrasound found a nodule that your doctor will talk to you about.", "Ултразвук је открио чвор о којем ће разговарати са лекаром.", [scan.id]);
    else say("The ultrasound found no nodules.", "Ултразвук није открио чворове.", [scan.id]);
  }
  if (p) say(p.next.plain.en, p.next.plain.sr, []);
  return out;
}

const joined = (sentences: readonly SummarySentence[]): Text => T(sentences.map((s) => s.text.en).join(" "), sentences.map((s) => s.text.sr).join(" "));

/** Template-generated draft text in both languages, from the latest labs, scan, dose and the next step. */
export const draftText = (db: ClinicDb, id: string): Text => joined(draftSentences(db, id));

/** The sentences of a summary; an old summary without them is one sentence with every entry it used. */
export const sentencesOf = (s: Summary): SummarySentence[] => s.sentences ?? [{ text: s.text, sources: s.usedEntries }];

/** Split an edited text into sentences. A sentence left as the AI wrote it (in either language) keeps its sources; a rewritten one has none (REQ-AI-4). */
export function editedSentences(s: Summary, text: string): SummarySentence[] {
  const norm = (x: string) => x.replace(/\s+/g, " ").trim();
  const old = sentencesOf(s);
  return text.trim().split(/(?<=[.!?])\s+/).map(norm).filter(Boolean).map((line) => {
    const same = old.find((o) => norm(o.text.en) === line || norm(o.text.sr) === line);
    return { text: T(line, line), sources: same ? same.sources : [] };
  });
}

/** Confidence in percent: lower when part of the record is missing or flags are open. */
export function draftConfidence(db: ClinicDb, id: string): number {
  const missing = [labsOf(db, id).length, scansOf(db, id).length, dosesOf(db, id).length].filter((n) => !n).length;
  const open = flagsOfPatient(db, id).filter((f) => f.status === "open").length;
  return Math.max(55, 94 - 6 * missing - 3 * open);
}

/** The AI drafts a new summary from the whole record. It changes nothing else. */
export function requestDraft(db: ClinicDb, id: string): ClinicDb {
  const sentences = draftSentences(db, id);
  const summary: Summary = {
    id: nextId(`s-${id}-`, db.summaries.map((s) => s.id)), patientId: id, status: "draft", text: joined(sentences), sentences,
    usedEntries: entryIdsOf(db, id), confidence: draftConfidence(db, id), draftedOn: TODAY,
  };
  return withAudit({ ...db, summaries: [...db.summaries, summary] }, [{ by: "ai", kind: "summary-drafted", patientId: id, what: T("Summary drafted", "Нацрт резимеа направљен"), after: "draft" }]);
}

const decide = (db: ClinicDb, summaryId: string, f: (s: Summary) => Summary): ClinicDb => ({ ...db, summaries: db.summaries.map((s) => (s.id === summaryId && s.status === "draft" ? f(s) : s)) });
const open = (db: ClinicDb, summaryId: string) => db.summaries.find((s) => s.id === summaryId && s.status === "draft");

export function approveSummary(db: ClinicDb, summaryId: string): ClinicDb {
  const s = open(db, summaryId);
  if (!s) return db;
  return withAudit(decide(db, summaryId, (x) => ({ ...x, status: "approved", decidedOn: TODAY, decidedBy: "clinician" })),
    [{ by: "clinician", kind: "summary-approved", patientId: s.patientId, what: T("Summary approved", "Резиме одобрен"), before: "draft", after: "approved" }]);
}

/** Edit, then approve: both the edit and the approval are logged. The edited text is used in both languages; untouched sentences keep their sources. */
export function editAndApprove(db: ClinicDb, summaryId: string, text: string): ClinicDb {
  const s = open(db, summaryId);
  if (!s || !text.trim()) return db;
  const t = text.trim();
  return withAudit(decide(db, summaryId, (x) => ({ ...x, text: T(t, t), sentences: editedSentences(x, t), edited: true, status: "approved", decidedOn: TODAY, decidedBy: "clinician" })), [
    { by: "clinician", kind: "summary-edited", patientId: s.patientId, what: T("Summary edited", "Резиме измењен"), before: s.text.en, after: t },
    { by: "clinician", kind: "summary-approved", patientId: s.patientId, what: T("Summary approved (edited)", "Резиме одобрен (измењен)"), before: "draft", after: "approved" },
  ]);
}

export function rejectSummary(db: ClinicDb, summaryId: string, reason: string): ClinicDb {
  const s = open(db, summaryId);
  if (!s || !reason.trim()) return db;
  return withAudit(decide(db, summaryId, (x) => ({ ...x, status: "rejected", decidedOn: TODAY, decidedBy: "clinician", rejectReason: reason.trim() })),
    [{ by: "clinician", kind: "summary-rejected", patientId: s.patientId, what: T("Summary rejected", "Резиме одбијен"), before: "draft", after: `rejected: ${reason.trim()}` }]);
}
