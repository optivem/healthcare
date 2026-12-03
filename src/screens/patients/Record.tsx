import { useEffect, useRef, useState, type FormEvent } from "react";
import { Link, useLocation, useParams } from "react-router-dom";
import { useTranslation } from "react-i18next";
import { ArrowLeft, Check, ChevronRight, MessageCircleQuestion, OctagonAlert } from "lucide-react";
import { REFERENCE_RANGE, STAGES, TODAY, stageName } from "@/domain/constants";
import type { ClinicDb, Flag, Patient } from "@/domain/types";
import { langOf } from "@/i18n";
import { PageFoot } from "@/components/PageFoot";
import { Button } from "@/components/ui/button";
import { EmptyState } from "@/module-template/EmptyState";
import { PageHead } from "@/module-template/PageHead";
import { ResponsibleAiNote } from "@/module-template/ResponsibleAiNote";
import { withDates } from "@/module-template/DateText";
import { ClinicScreen } from "@/lib/useClinic";
import { useRole } from "@/lib/useRole";
import { SeverityBadge } from "@/components/SeverityBadge";
import { explainFlag, explainLab, formatThreshold, severityRank } from "@/screens/rules/logic";
import { LabTrend, ScanImage } from "./charts";
import { ScanPictures } from "./ScanPictures";
import { SummaryPanel } from "./SummaryPanel";
import { WhySteps, WhyToggle } from "./Why";
import {
  acknowledgeFlag, adjustDose, advance, dosesOf, flagsOfPatient, labsOf, missingFor, openFlagCount, patientOf, questionsOf, recordDecision, recordLab,
  recordScan, recordVisit, resolveQuestion, scansOf, stageState, timeline, urgentOpenFlags, viewRecord, type DecisionKind,
} from "./logic";

type Form = "visit" | "lab" | "scan" | "decision" | "dose" | null;
type Update = (f: (db: ClinicDb) => ClinicDb) => void;

/** The clinician's record of one patient: stage and next stage, flags, AI summary, labs, scans, doses and the longitudinal timeline. */
export function PatientRecord() {
  const { id = "" } = useParams();
  return (
    <ClinicScreen>
      {({ db, update }) => (
        <>
          <main>
            {patientOf(db, id) ? <Record db={db} id={id} update={update} /> : <NotFound />}
          </main>
          <PageFoot />
        </>
      )}
    </ClinicScreen>
  );
}

function NotFound() {
  const { t } = useTranslation("patients");
  return (
    <>
      <PageHead slug="patients" />
      <EmptyState pending title={t("record.notFound")} action={<Link className="btn" to="/patients">{t("record.back")}</Link>} />
    </>
  );
}

function Record({ db, id, update }: { db: ClinicDb; id: string; update: Update }) {
  const { t, i18n } = useTranslation("patients");
  const lang = langOf(i18n.language);
  const p = patientOf(db, id)!;
  const [form, setForm] = useState<Form>(null);
  const missing = missingFor(db, p);
  const close = () => setForm(null);
  const { hash } = useLocation();
  // A link such as /patients/p5#labs (from the patient list) opens the record scrolled to that card (REQ-CW-4).
  // Opening the record is logged once per visit, not on every re-render; the patient sees it in "Who looked at my record" (REQ-PV-6).
  const viewed = useRef<string | null>(null);
  useEffect(() => {
    if (viewed.current === id) return;
    viewed.current = id;
    update((d) => viewRecord(d, id));
  }, [id, update]);
  useEffect(() => { if (hash) document.getElementById(decodeURIComponent(hash.slice(1)))?.scrollIntoView({ block: "start" }); }, [hash]);
  return (
    <>
      <PageHead slug="patients" tabTitle={p.name[lang]} crumb={<Crumb name={p.name[lang]} />}
        heading={<><span data-testid="record-name">{p.name[lang]}</span> <span className="record-age" data-testid="record-age">{t("record.age", { age: p.age })}</span></>}
        actions={<Link className="btn" to="/patients"><ArrowLeft aria-hidden="true" />{t("record.back")}</Link>} />
      <ResponsibleAiNote small>{t("guard")}</ResponsibleAiNote>
      <UrgentBanner db={db} id={id} />

      <div className="record-layout">
      <RecordPanel db={db} p={p} />
      <div className="record-main">
      <section className="card" aria-labelledby="stage-h">
        <h2 className="as-h3" id="stage-h">{t("record.stage")}</h2>
        <p className="stage-now"><b data-testid="record-stage">{stageName(p.stage)[lang]}</b> <span className="muted">{t("record.since")} <span data-testid="record-stage-since">{p.stageSince}</span></span></p>
        <Stepper p={p} />
        <p className="next-step"><b>{t("record.nextStep")}:</b> {withDates(p.next.text[lang])} · <span className="date">{p.next.date}</span></p>
        <TaskAnswers p={p} update={update} />
        {p.stage === 5 && <p className="next-step"><b>{t("record.nextLab")}:</b> <span className="date" data-testid="next-lab-date">{p.next.date}</span></p>}
        {p.stage < 6 ? (
          <div className="advance-row">
            <Button variant="primary" data-testid="advance-stage" disabled={!!missing} onClick={() => update((d) => advance(d, id))}>{t("record.advance")}</Button>
            {missing && <span className="inline-note" data-testid="advance-missing">{t(`missing.${missing}`)}</span>}
          </div>
        ) : <p className="inline-note">{t("record.stableNote")}</p>}
      </section>

      <FlagsCard db={db} id={id} update={update} />
      <SummaryPanel db={db} patientId={id} update={update} />

      <section className="card" aria-labelledby="act-h">
        <h2 className="as-h3" id="act-h">{t("actions.title")}</h2>
        <div className="btn-row">
          <Button data-testid="add-visit" onClick={() => setForm("visit")}>{t("actions.visit")}</Button>
          <Button data-testid="add-lab" onClick={() => setForm("lab")}>{t("actions.lab")}</Button>
          <Button data-testid="add-scan" onClick={() => setForm("scan")}>{t("actions.scan")}</Button>
          {p.stage === 4 && <Button data-testid="add-decision" onClick={() => setForm("decision")}>{t("actions.decision")}</Button>}
          {p.stage === 5 && <Button data-testid="adjust-dose" onClick={() => setForm("dose")}>{t("actions.dose")}</Button>}
        </div>
        <p className="inline-note">{t("form.append")}</p>
        {form === "visit" && <VisitForm onSave={(n) => { update((d) => recordVisit(d, id, n)); close(); }} onCancel={close} />}
        {form === "lab" && <LabForm onSave={(v) => { update((d) => recordLab(d, id, v)); close(); }} onCancel={close} />}
        {form === "scan" && <ScanForm onSave={(n) => { update((d) => recordScan(d, id, n)); close(); }} onCancel={close} />}
        {(form === "decision" || form === "dose") && (
          <DecisionForm doseOnly={form === "dose"} onCancel={close}
            onSave={(kind, dose) => { update((d) => (form === "dose" ? adjustDose(d, id, dose ?? 0) : recordDecision(d, id, kind, dose))); close(); }} />
        )}
      </section>

      <LabsCard db={db} id={id} />
      <ScansCard db={db} id={id} />
      <DosesCard db={db} id={id} />
      <TimelineCard db={db} id={id} />
      </div>
      </div>
    </>
  );
}

/** Open urgent flags at the top of the record, each with its rule, version, value and date, linking to the flags card (REQ-CW-6). */
function UrgentBanner({ db, id }: { db: ClinicDb; id: string }) {
  const { t, i18n } = useTranslation("patients");
  const lang = langOf(i18n.language);
  const urgent = urgentOpenFlags(db, id);
  if (!urgent.length) return null;
  return (
    <section className="urgent-banner" aria-labelledby="urgent-h" data-testid="urgent-banner">
      <OctagonAlert aria-hidden="true" />
      <div>
        <h2 id="urgent-h">{t("urgent.title")}</h2>
        <ul>
          {urgent.map((f) => (
            <li key={f.id} data-testid="urgent-flag" data-rule={f.ruleId} data-version={f.version}>
              <span className="mono">{f.ruleId} v{f.version}</span>: {db.rules.find((r) => r.ruleId === f.ruleId && r.version === f.version)?.title[lang] ?? ""}
              {" "}({formatThreshold(f.value, f.unit)} {f.unit}, <span className="date">{f.date}</span>)
            </li>
          ))}
        </ul>
        <a href="#flags" data-testid="urgent-review">{t("urgent.review")}</a>
        <p className="muted small">{t("urgent.note")}</p>
      </div>
    </section>
  );
}

/** The patient's answers to the tasks of the next step (REQ-PV-5): "I have questions" stands out; each answer shows who and when.
 *  The clinician marks each open question as talked through (REQ-CW-8). */
function TaskAnswers({ p, update }: { p: Patient; update: Update }) {
  const { t, i18n } = useTranslation("patients");
  const lang = langOf(i18n.language);
  const { role, who } = useRole();
  const questions = questionsOf(p);
  const answerKey = (a: NonNullable<Patient["next"]["tasks"][number]["answer"]>) => (a.resolved ? "resolved" : a.value);
  return (
    <div className="task-answers" data-testid="record-tasks">
      {questions.length > 0 && (
        <div className="task-questions" data-testid="record-questions">
          <MessageCircleQuestion aria-hidden="true" />
          <div className="task-questions-body">
            <b>{t("tasks.questionsTitle")}</b>
            <ul>
              {questions.map((k) => (
                <li key={k.id} data-testid="record-question" data-task={k.id}>
                  <span>{withDates(k.text[lang])}</span>
                  {role === "clinician" && (
                    <Button data-testid="question-resolve" onClick={() => update((d) => resolveQuestion(d, p.id, k.id))}>
                      <Check aria-hidden="true" />{t("tasks.resolve")}
                    </Button>
                  )}
                </li>
              ))}
            </ul>
          </div>
        </div>
      )}
      <h3 className="as-h3 small-h">{t("tasks.title")}</h3>
      <ul>
        {p.next.tasks.map((k) => (
          <li key={k.id} data-testid="record-task" data-task={k.id} data-answer={k.answer?.value ?? ""} data-resolved={k.answer?.resolved ? "true" : "false"}>
            <span>{withDates(k.text[lang])}</span>{" "}
            <span className={`tag ${k.answer?.value === "understood" || k.answer?.resolved ? "ok" : k.answer ? "info" : ""}`} data-testid="record-task-answer">{t(`tasks.answer.${k.answer ? answerKey(k.answer) : "none"}`)}</span>
            {k.answer && <span className="muted small"> {who(k.answer.by)} · <time dateTime={k.answer.at}>{k.answer.at.slice(0, 10)} {k.answer.at.slice(11, 16)}</time></span>}
            {k.answer?.resolved && <span className="muted small" data-testid="record-task-resolved"> · {t("tasks.resolvedBy", { who: who(k.answer.resolved.by) })} <time dateTime={k.answer.resolved.at}>{k.answer.resolved.at.slice(0, 10)} {k.answer.resolved.at.slice(11, 16)}</time></span>}
          </li>
        ))}
      </ul>
    </div>
  );
}

/** "Patients › <name>": the way back to the list above the record's heading. */
function Crumb({ name }: { name: string }) {
  const { t } = useTranslation("patients");
  return (
    <nav className="eyebrow crumb" aria-label={t("record.crumb")}>
      <Link to="/patients" data-testid="record-breadcrumb">{t("modules.patients", { ns: "common" })}</Link>
      <ChevronRight className="eyebrow-icon" aria-hidden="true" />
      <span aria-current="page">{name}</span>
    </nav>
  );
}

/** The record at a glance: stage, open flags, current dose, last TSH and free T4 with their range status, next date (REQ-CW-5).
 *  A compact block at the top on phones; a sticky side panel from 900px. */
function RecordPanel({ db, p }: { db: ClinicDb; p: Patient }) {
  const { t, i18n } = useTranslation("patients");
  const lang = langOf(i18n.language);
  const last = labsOf(db, p.id)[0];
  const dose = dosesOf(db, p.id)[0];
  const flags = openFlagCount(db, p.id);
  const { tsh, ft4 } = REFERENCE_RANGE;
  const state = (v: number, min: number, max: number) => (v > max ? "high" : v < min ? "low" : "ok");
  const value = (name: "tsh" | "ft4", v: number, r: { min: number; max: number; unit: string }) => {
    const st = state(v, r.min, r.max);
    return (
      <dd>
        <b data-testid={`panel-${name}`}>{v.toFixed(1)}</b> <small>{r.unit}</small>{" "}
        <span className={`tag ${st === "ok" ? "ok" : "warn"}`} data-testid={`panel-${name}-status`} data-state={st}>{t(`labs.${st}`)}</span>
      </dd>
    );
  };
  return (
    <aside className="record-panel card" aria-labelledby="panel-h" data-testid="record-panel">
      <h2 className="as-h3" id="panel-h">{t("panel.title")}</h2>
      <dl className="panel-facts">
        <div><dt>{t("panel.stage")}</dt><dd data-testid="panel-stage">{stageName(p.stage)[lang]}</dd></div>
        <div><dt>{t("panel.flags")}</dt><dd><span className={`tag ${flags ? "warn" : "ok"}`} data-testid="panel-flags">{flags}</span></dd></div>
        <div><dt>{t("panel.dose")}</dt>{dose
          ? <dd data-testid="panel-dose">{dose.doseUg} µg <small>{t("treatment.perDay")}</small></dd>
          : <dd className="muted" data-testid="panel-dose-none">{t("panel.noDose")}</dd>}</div>
        <div><dt>{t("panel.tsh")}</dt>{last ? value("tsh", last.tsh, tsh) : <dd className="muted" data-testid="panel-tsh-none">{t("panel.noLabs")}</dd>}</div>
        <div><dt>{t("panel.ft4")}</dt>{last ? value("ft4", last.ft4, ft4) : <dd className="muted" data-testid="panel-ft4-none">{t("panel.noLabs")}</dd>}</div>
        <div className="panel-next"><dt>{t("panel.next")}</dt><dd><span data-testid="panel-next-date" className="mono date">{p.next.date}</span> <span className="muted">{withDates(p.next.text[lang])}</span></dd></div>
      </dl>
    </aside>
  );
}

function Stepper({ p }: { p: Patient }) {
  const { t, i18n } = useTranslation("patients");
  const lang = langOf(i18n.language);
  const glyph = { done: "✓", current: "●", upcoming: "○" } as const;
  return (
    <ol className="stepper">
      {STAGES.map((s) => {
        const state = stageState(p, s.id);
        return (
          <li key={s.id} data-testid={`stage-step-${s.id}`} data-state={state} aria-current={state === "current" ? "step" : undefined}>
            <i aria-hidden="true">{glyph[state]}</i>{s.id}. {s.name[lang]}<span className="sr-only"> ({t(`state.${state}`)})</span>
          </li>
        );
      })}
    </ol>
  );
}

// ---- Forms --------------------------------------------------------------------------------------------------------

const num = (s: string) => (s.trim() === "" ? NaN : Number(s));

function VisitForm({ onSave, onCancel }: { onSave: (notes: string) => void; onCancel: () => void }) {
  const { t } = useTranslation("patients");
  const [notes, setNotes] = useState("");
  const submit = (e: FormEvent) => { e.preventDefault(); if (notes.trim()) onSave(notes); };
  return (
    <form className="form" onSubmit={submit}>
      <label className="field"><span>{t("form.notes")}</span><textarea data-testid="visit-notes" value={notes} onChange={(e) => setNotes(e.target.value)} /></label>
      <div className="btn-row">
        <Button variant="primary" type="submit" data-testid="visit-save" disabled={!notes.trim()}>{t("form.save")}</Button>
        <Button type="button" variant="no" onClick={onCancel}>{t("form.cancel")}</Button>
      </div>
    </form>
  );
}

function LabForm({ onSave, onCancel }: { onSave: (v: { date: string; tsh: number; ft4: number }) => void; onCancel: () => void }) {
  const { t } = useTranslation("patients");
  const [date, setDate] = useState<string>(TODAY);
  const [tsh, setTsh] = useState("");
  const [ft4, setFt4] = useState("");
  const ok = !!date && num(tsh) >= 0 && num(ft4) >= 0;
  return (
    <form className="form" onSubmit={(e) => { e.preventDefault(); if (ok) onSave({ date, tsh: num(tsh), ft4: num(ft4) }); }}>
      <label className="field"><span>{t("form.date")}</span><input type="date" data-testid="lab-date" value={date} onChange={(e) => setDate(e.target.value)} /></label>
      <div className="form-row">
        <label className="field"><span>{t("form.tsh")}</span><input type="number" step="any" min="0" inputMode="decimal" data-testid="lab-tsh" value={tsh} onChange={(e) => setTsh(e.target.value)} /></label>
        <label className="field"><span>{t("form.ft4")}</span><input type="number" step="any" min="0" inputMode="decimal" data-testid="lab-ft4" value={ft4} onChange={(e) => setFt4(e.target.value)} /></label>
      </div>
      <div className="btn-row">
        <Button variant="primary" type="submit" data-testid="lab-save" disabled={!ok}>{t("form.save")}</Button>
        <Button type="button" variant="no" onClick={onCancel}>{t("form.cancel")}</Button>
      </div>
    </form>
  );
}

function ScanForm({ onSave, onCancel }: { onSave: (n?: { sizeMm: number; tirads: 1 | 2 | 3 | 4 | 5 }) => void; onCancel: () => void }) {
  const { t } = useTranslation("patients");
  const [none, setNone] = useState(false);
  const [mm, setMm] = useState("");
  const [tirads, setTirads] = useState("3");
  const ok = none || num(mm) > 0;
  return (
    <form className="form" onSubmit={(e) => { e.preventDefault(); if (ok) onSave(none ? undefined : { sizeMm: num(mm), tirads: Number(tirads) as 1 | 2 | 3 | 4 | 5 }); }}>
      <label className="check"><input type="checkbox" data-testid="scan-none" checked={none} onChange={(e) => setNone(e.target.checked)} />{t("form.noNodules")}</label>
      <div className="form-row">
        <label className="field"><span>{t("form.noduleMm")}</span><input type="number" step="any" min="0" inputMode="decimal" data-testid="scan-nodule-mm" disabled={none} value={mm} onChange={(e) => setMm(e.target.value)} /></label>
        <label className="field"><span>{t("form.tirads")}</span>
          <select data-testid="scan-tirads" disabled={none} value={tirads} onChange={(e) => setTirads(e.target.value)}>{[1, 2, 3, 4, 5].map((n) => <option key={n} value={n}>{n}</option>)}</select>
        </label>
      </div>
      <div className="btn-row">
        <Button variant="primary" type="submit" data-testid="scan-save" disabled={!ok}>{t("form.save")}</Button>
        <Button type="button" variant="no" onClick={onCancel}>{t("form.cancel")}</Button>
      </div>
    </form>
  );
}

function DecisionForm({ doseOnly, onSave, onCancel }: { doseOnly: boolean; onSave: (kind: DecisionKind, dose?: number) => void; onCancel: () => void }) {
  const { t } = useTranslation("patients");
  const [kind, setKind] = useState<DecisionKind>("levothyroxine");
  const [dose, setDose] = useState("");
  const needsDose = doseOnly || kind === "levothyroxine";
  const ok = !needsDose || num(dose) > 0;
  return (
    <form className="form" onSubmit={(e) => { e.preventDefault(); if (ok) onSave(kind, needsDose ? num(dose) : undefined); }}>
      {!doseOnly && (
        <label className="field"><span>{t("form.decision")}</span>
          <select data-testid="decision-kind" value={kind} onChange={(e) => setKind(e.target.value as DecisionKind)}>
            {(["levothyroxine", "watch", "biopsy"] as const).map((k) => <option key={k} value={k}>{t(`form.kind.${k}`)}</option>)}
          </select>
        </label>
      )}
      {needsDose && <label className="field"><span>{t("form.dose")}</span><input type="number" step="any" min="0" inputMode="decimal" data-testid="decision-dose" value={dose} onChange={(e) => setDose(e.target.value)} /></label>}
      <div className="btn-row">
        <Button variant="primary" type="submit" data-testid="decision-save" disabled={!ok}>{t("form.save")}</Button>
        <Button type="button" variant="no" onClick={onCancel}>{t("form.cancel")}</Button>
      </div>
    </form>
  );
}

// ---- Cards --------------------------------------------------------------------------------------------------------

function FlagsCard({ db, id, update }: { db: ClinicDb; id: string; update: Update }) {
  const { t } = useTranslation("patients");
  // Open flags first, the most severe first among them (REQ-CW-6), then newest first.
  const flags = [...flagsOfPatient(db, id)].sort((a, b) => Number(b.status === "open") - Number(a.status === "open")
    || (a.status === "open" ? severityRank(a.severity) - severityRank(b.severity) : 0) || b.date.localeCompare(a.date));
  return (
    <section className="card" id="flags" aria-labelledby="flags-h">
      <h2 className="as-h3" id="flags-h">{t("flags.title")}</h2>
      {flags.length === 0 ? <p className="muted">{t("flags.none")}</p> : (
        <ul className="flag-list">{flags.map((f) => <FlagItem key={f.id} db={db} flag={f} update={update} />)}</ul>
      )}
    </section>
  );
}

function FlagItem({ db, flag: f, update }: { db: ClinicDb; flag: Flag; update: Update }) {
  const { t, i18n } = useTranslation("patients");
  const lang = langOf(i18n.language);
  const [note, setNote] = useState("");
  const title = db.rules.find((r) => r.ruleId === f.ruleId && r.version === f.version)?.title[lang] ?? "";
  const open = f.status === "open";
  const why = explainFlag(db, f);
  return (
    <li className={`flag-item ${open ? "open" : "acked"} flag-sev-${f.severity}`} data-testid="flag-item" data-rule={f.ruleId} data-version={f.version} data-status={f.status} data-severity={f.severity}>
      <div className="flag-head">
        <b className="mono" data-testid="flag-rule">{f.ruleId}</b>
        <span className="tag info" data-testid="flag-version">v{f.version}</span>
        <SeverityBadge severity={f.severity} />
        <span className={`tag ${open ? "warn" : "ok"}`} data-testid="flag-status">{t(open ? "flags.open" : "flags.acknowledged")}</span>
      </div>
      <p className="flag-title">{title}</p>
      <dl className="flag-facts">
        <div><dt>{t("flags.value")}</dt><dd data-testid="flag-value">{formatThreshold(f.value, f.unit)} {f.unit}</dd></div>
        <div><dt>{t("flags.threshold")}</dt><dd data-testid="flag-threshold">{formatThreshold(f.threshold, f.unit)} {f.unit}</dd></div>
        <div><dt>{t("flags.date")}</dt><dd className="date" data-testid="flag-date">{f.date}</dd></div>
      </dl>
      {why && <WhyToggle testId="flag-why"><WhySteps ex={why} /><p className="muted small">{t("why.note")}</p></WhyToggle>}
      {open ? (
        <form className="flag-ack" onSubmit={(e) => { e.preventDefault(); if (note.trim()) update((d) => acknowledgeFlag(d, f.id, note)); }}>
          <label className="field form"><span>{t("flags.note")}</span><input type="text" data-testid="flag-note" value={note} onChange={(e) => setNote(e.target.value)} /></label>
          <Button variant="primary" type="submit" data-testid="flag-ack" disabled={!note.trim()}>{t("flags.ack")}</Button>
        </form>
      ) : <p className="inline-note">{t("flags.ackNote", { note: f.ack?.note ?? "" })}</p>}
    </li>
  );
}

function LabsCard({ db, id }: { db: ClinicDb; id: string }) {
  const { t } = useTranslation("patients");
  const labs = labsOf(db, id);
  const { tsh, ft4 } = REFERENCE_RANGE;
  const state = (v: number, min: number, max: number) => (v > max ? "high" : v < min ? "low" : "ok");
  return (
    <section className="card" id="labs" aria-labelledby="labs-h">
      <h2 className="as-h3" id="labs-h">{t("labs.title")}</h2>
      <p className="muted small" data-testid="reference-range">
        {t("labs.range", { tshMin: tsh.min.toFixed(1), tshMax: tsh.max.toFixed(1), tshUnit: tsh.unit, ft4Min: ft4.min, ft4Max: ft4.max, ft4Unit: ft4.unit })}
      </p>
      {labs.length === 0 ? <p className="muted">{t("labs.none")}</p> : (
        <>
          <LabTrend labs={labs} />
          <ul className="lab-list">
            {labs.map((l) => (
              <li key={l.id} id={`entry-${l.id}`} data-testid="lab-row" data-entry={l.id}>
                <span className="mono date" data-testid="lab-row-date">{l.date}</span>
                <span>{t("labs.tsh")} <b data-testid="lab-tsh-value">{l.tsh.toFixed(1)}</b> <small>{tsh.unit}</small> <span className={`tag ${state(l.tsh, tsh.min, tsh.max) === "ok" ? "ok" : "warn"}`}>{t(`labs.${state(l.tsh, tsh.min, tsh.max)}`)}</span></span>
                <span>{t("labs.ft4")} <b data-testid="lab-ft4-value">{l.ft4.toFixed(1)}</b> <small>{ft4.unit}</small> <span className={`tag ${state(l.ft4, ft4.min, ft4.max) === "ok" ? "ok" : "warn"}`}>{t(`labs.${state(l.ft4, ft4.min, ft4.max)}`)}</span></span>
                {l.file && <span className="tag info" data-testid="lab-row-source" data-file={l.file}>{t("labs.imported", { file: l.file })}</span>}
                <WhyToggle testId="lab-why">
                  <p className="why-lead">{t("why.labLead")}</p>
                  {explainLab(db, l).map((ex) => <WhySteps key={ex.ruleId} ex={ex} />)}
                  <p className="muted small">{t("why.note")}</p>
                </WhyToggle>
              </li>
            ))}
          </ul>
        </>
      )}
    </section>
  );
}

function ScansCard({ db, id }: { db: ClinicDb; id: string }) {
  const { t, i18n } = useTranslation("patients");
  const lang = langOf(i18n.language);
  const scans = scansOf(db, id);
  return (
    <section className="card" aria-labelledby="scans-h">
      <h2 className="as-h3" id="scans-h">{t("scans.title")}</h2>
      {scans.length === 0 ? <p className="muted">{t("scans.none")}</p> : (
        <>
          <ul className="scan-list">
            {scans.map((s) => (
              <li key={s.id} id={`entry-${s.id}`} data-testid="scan-row" data-entry={s.id}>
                {s.images?.length ? <ScanPictures images={s.images} findings={s.findings[lang]} date={s.date} /> : <ScanImage scan={s} />}
                <div>
                  <p className="mono date" data-testid="scan-date">{s.date}</p>
                  <p data-testid="scan-findings">{s.findings[lang]}</p>
                </div>
              </li>
            ))}
          </ul>
          <p className="muted small">{t("scans.note")}</p>
        </>
      )}
    </section>
  );
}

function DosesCard({ db, id }: { db: ClinicDb; id: string }) {
  const { t } = useTranslation("patients");
  const doses = dosesOf(db, id);
  return (
    <section className="card" aria-labelledby="dose-h">
      <h2 className="as-h3" id="dose-h">{t("treatment.title")}</h2>
      {doses.length === 0 ? <p className="muted">{t("treatment.none")}</p> : (
        <ul className="dose-list">
          {doses.map((d) => (
            <li key={d.id} id={`entry-${d.id}`} data-testid="dose-row" data-entry={d.id}><b data-testid="dose-value">{d.doseUg} µg</b> <small>{t("treatment.perDay")}</small> <span className="mono date" data-testid="dose-date">{d.date}</span></li>
          ))}
        </ul>
      )}
    </section>
  );
}

/** Timeline items that are record entries: a summary source can point at them (REQ-AI-4). */
const ENTRY_KINDS: string[] = ["visit", "lab", "scan", "treatment"];

function TimelineCard({ db, id }: { db: ClinicDb; id: string }) {
  const { t, i18n } = useTranslation("patients");
  const lang = langOf(i18n.language);
  const { who } = useRole();
  const items = timeline(db, id);
  const text = (it: (typeof items)[number]) => {
    if (it.lab) return t("timeline.lab", { tsh: it.lab.tsh.toFixed(1), ft4: it.lab.ft4.toFixed(1) });
    if (it.stage) return t("timeline.stage", { from: stageName(it.stage.from)[lang], to: stageName(it.stage.to)[lang] });
    if (it.flag) return t("timeline.flag", { rule: it.flag.ruleId, version: it.flag.version, value: formatThreshold(it.flag.value, it.flag.unit), threshold: formatThreshold(it.flag.threshold, it.flag.unit) });
    return it.text?.[lang] ?? "";
  };
  return (
    <section className="card" aria-labelledby="tl-h">
      <h2 className="as-h3" id="tl-h">{t("timeline.title")}</h2>
      <ol className="timeline" data-testid="record-timeline">
        {items.map((it) => (
          <li key={it.kind + it.key} id={ENTRY_KINDS.includes(it.kind) ? `tl-${it.key}` : undefined} data-testid="timeline-entry" data-kind={it.kind} data-at={it.at}>
            <div className="tl-head">
              <span className="tag info">{t(`timeline.kind.${it.kind}`)}</span>
              <span className="mono date" data-testid="entry-at">{it.at.length > 10 ? `${it.at.slice(0, 10)} ${it.at.slice(11, 16)}` : it.at}</span>
              <span className="muted small" data-testid="entry-by">{who(it.by)}</span>
            </div>
            <p data-testid="entry-text">{withDates(text(it))}</p>
          </li>
        ))}
      </ol>
    </section>
  );
}

