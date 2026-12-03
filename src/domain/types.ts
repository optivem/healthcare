// The shapes of the clinic's data. Everything is invented; see docs/requirements.md.

/** A text shown in the viewer's language: English and Serbian (Cyrillic). */
export interface Text { en: string; sr: string }

export type StageId = 1 | 2 | 3 | 4 | 5 | 6;
/** ISO date, `YYYY-MM-DD`. */
export type DateStr = string;
/** ISO date and time, `YYYY-MM-DDTHH:mm:ssZ`. */
export type DateTimeStr = string;
/** Who did something: the clinician, the patient, the AI assistant, the system (a rule raising a flag) or a lab file import (REQ-LAB-2). */
export type Actor = "clinician" | "patient" | "ai" | "system" | "lab-import";

export interface Patient {
  id: string;            // p1 .. p7
  name: Text;
  age: number;
  /** Current stage and the date it began (REQ-PATH-1). */
  stage: StageId;
  stageSince: DateStr;
  /** What happens next and when (patient list, patient view); `tasks` are the step and its preparation as a to-do list (REQ-PV-5). */
  next: { date: DateStr; text: Text; plain: Text; tasks: NextTask[] };
  /** The sample story in one line (docs/requirements.md). */
  story: Text;
}

/** The patient's answer to one next-step task (REQ-PV-5). */
export type TaskAnswer = "understood" | "questions";
/** One to-do of the patient's next step: the step itself or a preparation for it, in plain words. A new next step brings new tasks. */
export interface NextTask {
  id: string;
  kind: "step" | "prep";
  text: Text;
  /** The patient's latest answer with who and when; every answer is also in the audit trail. `resolved` is set when the clinician
   *  marks "I have questions" as talked through (REQ-CW-8); missing means still open. A new answer starts without it. */
  answer?: { value: TaskAnswer; at: DateTimeStr; by: Actor; resolved?: { at: DateTimeStr; by: Actor } };
}

export interface Visit { id: string; patientId: string; date: DateStr; by: Actor; notes: Text }
/** A lab result; TSH in mIU/L, free T4 in pmol/L. `file` is the lab file it was imported from (by "lab-import", REQ-LAB-2). */
export interface Lab { id: string; patientId: string; date: DateStr; by: Actor; tsh: number; ft4: number; file?: string }
export interface Nodule { sizeMm: number; tirads: 1 | 2 | 3 | 4 | 5 }
/** A free-licence example ultrasound image (public/scans/, credits in public/scans/CREDITS.md): never of a named patient. */
export interface ScanPicture { src: string; author: string; licence: string; source: string }
/** `images` missing or empty: the record shows the drawing instead (REQ-CW-9). */
export interface Scan { id: string; patientId: string; date: DateStr; by: Actor; nodules: Nodule[]; findings: Text; images?: ScanPicture[] }
export type TreatmentKind = "start" | "dose" | "watch" | "biopsy";
/** `doseUg` is micrograms of levothyroxine per day (start, dose). */
export interface Treatment { id: string; patientId: string; date: DateStr; by: Actor; kind: TreatmentKind; doseUg?: number; note: Text }

export type RuleId = "TSH-HIGH" | "TSH-LOW-TREATED" | "FT4-LOW" | "NODULE-SIZE" | "LABS-OVERDUE";
/** How pressing a flag is (REQ-CW-6). Each rule version carries one; a flag keeps the severity of the version that raised it. */
export type Severity = "info" | "warning" | "urgent";
/** One immutable version of a rule (REQ-RULE-1). `threshold` is the number the rule compares with; `unit` is shown next to it. */
export interface RuleVersion {
  ruleId: RuleId;
  version: number;
  threshold: number;
  unit: "mIU/L" | "pmol/L" | "mm" | "weeks";
  /** "above" | "below" | "atLeast" | "within": how the threshold is compared. */
  op: "above" | "below" | "atLeast" | "within";
  validFrom: DateStr;
  publishedBy: Actor;
  publishedOn: DateStr;
  /** The severity of every flag this version raises (REQ-CW-6). */
  severity: Severity;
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
  /** Copied from the rule version that raised it; a later version never changes it (REQ-CW-6). */
  severity: Severity;
  /** The id of the lab / scan / treatment entry that raised it. */
  entryId: string;
  date: DateStr;
  status: FlagStatus;
  ack?: { at: DateTimeStr; by: Actor; note: string };
}

export type SummaryStatus = "draft" | "approved" | "rejected";
/** One sentence of a summary with the ids of the record entries behind it (REQ-AI-4). A sentence the clinician changed has no sources. */
export interface SummarySentence { text: Text; sources: string[] }
/** The AI's plain-language summary of a record (REQ-AI-*). `usedEntries` are record entry ids. A patient only ever sees `approved`. */
export interface Summary {
  id: string;
  patientId: string;
  status: SummaryStatus;
  /** The whole text: the sentences joined. */
  text: Text;
  /** The text sentence by sentence, each with its sources (REQ-AI-4). */
  sentences: SummarySentence[];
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
  | "task-understood" | "task-questions" | "question-resolved" | "record-viewed" | "lab-import";
export interface AuditEntry {
  id: string;
  at: DateTimeStr;
  by: Actor;
  kind: AuditKind;
  patientId?: string;
  ruleId?: RuleId;
  ruleVersion?: number;
  /** The severity of the rule version or flag the entry is about (REQ-CW-6). */
  severity?: Severity;
  what: Text;
  before?: string;
  after?: string;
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
  audit: AuditEntry[];
}
