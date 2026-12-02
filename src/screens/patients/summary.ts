// The AI record summary (REQ-AI-*). The text is pre-written and template-generated in the browser: no real AI call.
// The AI only drafts; every decision is the clinician's and is logged. A patient only ever sees the approved version.
import { REFERENCE_RANGE, TODAY } from "@/domain/constants";
import type { ClinicDb, Summary, SummarySentence, Text } from "@/domain/types";
import { T, nextId, withAudit } from "@/lib/clinicOps";
import { dosesOf, entryIdsOf, flagsOfPatient, labsOf, patientOf, scansOf } from "./logic";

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

/** A text split into sentences: after ".", "!" or "?" followed by a space and a capital letter (so "2. децембра" stays whole). */
export const splitSentences = (text: string): string[] => text.trim().split(/(?<=[.!?])\s+(?=\p{Lu})/u).map((x) => x.trim()).filter(Boolean);

/** The newest record entry of the patient: the plan for the next step is based on it. */
function newestEntry(db: ClinicDb, id: string): string | undefined {
  const all = [...db.visits, ...db.labs, ...db.scans, ...db.treatments].filter((e) => e.patientId === id);
  return all.sort((a, b) => b.date.localeCompare(a.date))[0]?.id;
}

/** Template-generated draft, sentence by sentence in both languages, each with the record entries behind it (REQ-AI-4):
 *  the latest lab, dose and scan, and the next step (backed by the newest entry). */
export function draftSentences(db: ClinicDb, id: string): SummarySentence[] {
  const p = patientOf(db, id);
  const lab = labsOf(db, id)[0];
  const scan = scansOf(db, id)[0];
  const dose = dosesOf(db, id)[0];
  const out: SummarySentence[] = [];
  const add = (sources: (string | undefined)[], en: string, sr: string) => out.push({ text: T(en, sr), sources: sources.filter((x): x is string => !!x) });
  if (lab) {
    if (lab.tsh > REFERENCE_RANGE.tsh.max) add([lab.id], "Your blood test shows that your thyroid is working more slowly than it should.", "Ваша анализа крви показује да штитаста жлезда ради спорије него што би требало.");
    else if (lab.tsh < REFERENCE_RANGE.tsh.min) add([lab.id], "Your blood test shows that your thyroid hormone level is a little high.", "Ваша анализа крви показује да је ниво хормона штитасте жлезде благо повишен.");
    else add([lab.id], "Your thyroid hormone levels are in the healthy range.", "Нивои хормона штитасте жлезде су у здравом опсегу.");
  }
  if (dose) add([dose.id], `You take levothyroxine, ${dose.doseUg} µg a day.`, `Узимате левотироксин, ${dose.doseUg} µg дневно.`);
  if (scan) {
    if (scan.nodules.length) add([scan.id], "The ultrasound found a nodule that your doctor will talk to you about.", "Ултразвук је открио чвор о којем ће разговарати са лекаром.");
    else add([scan.id], "The ultrasound found no nodules.", "Ултразвук није открио чворове.");
  }
  if (p) add([newestEntry(db, id)], p.next.plain.en, p.next.plain.sr);
  return out;
}

/** The whole text of the sentences, in both languages. */
export const joinSentences = (s: SummarySentence[]): Text => T(s.map((x) => x.text.en).join(" "), s.map((x) => x.text.sr).join(" "));

/** Template-generated draft text in both languages, from the latest labs, scan, dose and the next step. */
export const draftText = (db: ClinicDb, id: string): Text => joinSentences(draftSentences(db, id));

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
    id: nextId(`s-${id}-`, db.summaries.map((s) => s.id)), patientId: id, status: "draft", text: joinSentences(sentences), sentences,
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

/** The sentences of an edited text: a sentence left as it was (in either language) keeps its sources; a changed or new one has none (REQ-AI-4). */
export function editedSentences(before: SummarySentence[], text: string): SummarySentence[] {
  return splitSentences(text).map((x) => ({
    text: T(x, x),
    sources: [...(before.find((b) => b.text.en.trim() === x || b.text.sr.trim() === x)?.sources ?? [])],
  }));
}

/** Edit, then approve: both the edit and the approval are logged. The edited text is used in both languages. */
export function editAndApprove(db: ClinicDb, summaryId: string, text: string): ClinicDb {
  const s = open(db, summaryId);
  if (!s || !text.trim()) return db;
  const t = text.trim();
  const sentences = editedSentences(s.sentences ?? [], t);
  return withAudit(decide(db, summaryId, (x) => ({ ...x, text: T(t, t), sentences, edited: true, status: "approved", decidedOn: TODAY, decidedBy: "clinician" })), [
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
