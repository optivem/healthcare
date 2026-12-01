// The shapes of the clinic's data. Everything is invented; see docs/requirements.md.

/** A text shown in the viewer's language: English and Serbian (Cyrillic). */
export interface Text { en: string; sr: string }

export type StageId = 1 | 2 | 3 | 4 | 5 | 6;
/** ISO date, `YYYY-MM-DD`. */
export type DateStr = string;
/** ISO date and time, `YYYY-MM-DDTHH:mm:ssZ`. */
export type DateTimeStr = string;
/** Who did something: the clinician, the patient, the AI assistant or the system (a rule raising a flag). */
export type Actor = "clinician" | "patient" | "ai" | "system";

export interface Patient {
  id: string;            // p1 .. p7
  name: Text;
  age: number;
  /** Current stage and the date it began (REQ-PATH-1). */
  stage: StageId;
  stageSince: DateStr;
  /** What happens next and when (patient list, patient view); `prep` is what the patient does before it (REQ-PV-5). */
  next: { date: DateStr; text: Text; plain: Text; prep?: Text };
  /** The sample story in one line (docs/requirements.md). */
  story: Text;
}

export interface Visit { id: string; patientId: string; date: DateStr; by: Actor; notes: Text }
export interface Lab { id: string; patientId: string; date: DateStr; by: Actor; tsh: number; ft4: number }
export interface Nodule { sizeMm: number; tirads: 1 | 2 | 3 | 4 | 5 }
export interface Scan { id: string; patientId: string; date: DateStr; by: Actor; nodules: Nodule[]; findings: Text }
export type TreatmentKind = "start" | "dose" | "watch" | "biopsy";
/** `doseUg` is micrograms of levothyroxine per day (start, dose). */
export interface Treatment { id: string; patientId: string; date: DateStr; by: Actor; kind: TreatmentKind; doseUg?: number; note: Text }

/** How a flag is shown and sorted (REQ-RULE-5): urgent flags get a banner on the record and sort first in the patient list. */
export type Severity = "info" | "warning" | "urgent";

export type RuleId = "TSH-HIGH" | "TSH-LOW-TREATED" | "FT4-LOW" | "NODULE-SIZE" | "LABS-OVERDUE";
/** One immutable version of a rule (REQ-RULE-1). `threshold` is the number the rule compares with; `unit` is shown next to it. */
export interface RuleVersion {
  ruleId: RuleId;
  version: number;
  threshold: number;
  unit: "mIU/L" | "pmol/L" | "mm" | "weeks";
  /** "above" | "below" | "atLeast" | "within": how the threshold is compared. */
  op: "above" | "below" | "atLeast" | "within";
  /** Severity of the flags this version raises (REQ-RULE-5). */
  severity: Severity;
  validFrom: DateStr;
  publishedBy: Actor;
  publishedOn: DateStr;
  title: Text;
  description: Text;
}

export type FlagStatus = "open" | "acknowledged";
/** A flag records the rule ID and version that raised it, the value and the threshold (REQ-RULE-3). It is never changed by a later rule version (REQ-RULE-4). */
export interface Flag {
  id: string;
  patientId: string;
  ruleId: RuleId;
  version: number;
  value: number;
  threshold: number;
  unit: RuleVersion["unit"];
  /** The severity of the rule version that raised it; a later version never changes it (REQ-RULE-5). */
  severity: Severity;
  /** The id of the lab / scan / treatment entry that raised it. */
  entryId: string;
  date: DateStr;
  status: FlagStatus;
  ack?: { at: DateTimeStr; by: Actor; note: string };
}

export type SummaryStatus = "draft" | "approved" | "rejected";
/** One sentence of a summary and the record entries behind it (REQ-AI-4). A sentence the clinician rewrote has no sources. */
export interface SummarySentence { text: Text; sources: string[] }
/** The AI's plain-language summary of a record (REQ-AI-*). `usedEntries` are record entry ids. A patient only ever sees `approved`. */
export interface Summary {
  id: string;
  patientId: string;
  status: SummaryStatus;
  text: Text;
  /** The same text, sentence by sentence, each with the entries it came from (REQ-AI-4). */
  sentences?: SummarySentence[];
  usedEntries: string[];
  confidence: number;     // percent
  draftedOn: DateStr;
  decidedOn?: DateStr;
  decidedBy?: Actor;
  edited?: boolean;
  rejectReason?: string;
}

export type AuditKind =
  | "rule-published" | "flag-raised" | "flag-acknowledged" | "stage-changed" | "record-entry"
  | "summary-drafted" | "summary-approved" | "summary-edited" | "summary-rejected"
  | "record-viewed" | "task-understood" | "task-questions" | "questions-answered";
export interface AuditEntry {
  id: string;
  at: DateTimeStr;
  by: Actor;
  kind: AuditKind;
  patientId?: string;
  ruleId?: RuleId;
  ruleVersion?: number;
  severity?: Severity;
  what: Text;
  before?: string;
  after?: string;
}

/** A patient's answer to one of their tasks (REQ-PV-5), or the clinician marking the questions answered. `task` is `<next date>:step|prep`. */
export interface TaskAnswer {
  id: string;
  patientId: string;
  task: string;
  answer: "understood" | "questions" | "answered";
  at: DateTimeStr;
  by: Actor;
}

/** The whole mutable database of the demo: seeded from data.ts, kept in localStorage, replaced as one document by PUT /api/clinic. */
export interface ClinicDb {
  patients: Patient[];
  visits: Visit[];
  labs: Lab[];
  scans: Scan[];
  treatments: Treatment[];
  rules: RuleVersion[];
  flags: Flag[];
  summaries: Summary[];
  answers: TaskAnswer[];
  audit: AuditEntry[];
}
