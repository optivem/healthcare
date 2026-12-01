import { useEffect, useState, type FormEvent } from "react";
import { Link, useLocation, useParams } from "react-router-dom";
import { useTranslation } from "react-i18next";
import { ArrowLeft, CircleHelp, OctagonAlert } from "lucide-react";
import { REFERENCE_RANGE, STAGES, TODAY, stageName } from "@/domain/constants";
import type { ClinicDb, Flag, Patient } from "@/domain/types";
import { langOf } from "@/i18n";
import { PageFoot } from "@/components/PageFoot";
import { Button } from "@/components/ui/button";
import { EmptyState } from "@/module-template/EmptyState";
import { PageHead } from "@/module-template/PageHead";
import { SeverityTag } from "@/module-template/SeverityTag";
import { ResponsibleAiNote } from "@/module-template/ResponsibleAiNote";
import { ClinicScreen } from "@/lib/useClinic";
import { useRole } from "@/lib/useRole";
import { formatThreshold } from "@/screens/rules/logic";
import { LabTrend, ScanImage } from "./charts";
import { SummaryPanel } from "./SummaryPanel";
import { markQuestionsAnswered, openQuestions } from "@/screens/my-pathway/logic";
import {
  acknowledgeFlag, adjustDose, advance, dosesOf, flagsOfPatient, labsOf, logView, missingFor, openFlagCount, patientOf, rangeState, recordDecision, recordLab,
  recordScan, recordVisit, scansOf, sortFlags, stageState, timeline, urgentOpenFlags, type DecisionKind,
} from "./logic";

/** Scroll to a record entry (a lab, scan or dose row, else its timeline entry) and highlight it for a moment (REQ-AI-4). */
export function jumpToEntry(entryId: string) {
  const el = document.getElementById(`entry-${entryId}`) ?? document.getElementById(`tl-${entryId}`);
  if (!el) return;
  const reduce = window.matchMedia?.("(prefers-reduced-motion: reduce)").matches;
  el.scrollIntoView({ behavior: reduce ? "auto" : "smooth", block: "center" });
  el.setAttribute("tabindex", "-1");
  el.focus({ preventScroll: true });
  el.dataset.highlight = "true";
  window.setTimeout(() => { delete el.dataset.highlight; }, 4000);
}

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
  const { hash } = useLocation();
  const p = patientOf(db, id)!;
  const [form, setForm] = useState<Form>(null);
  const missing = missingFor(db, p);
  const close = () => setForm(null);
  // Opening the record is logged once a day for the patient's access log (REQ-PV-6).
  useEffect(() => { update((d) => logView(d, id)); }, [id, update]);
  // A link such as /patients/p4#labs from the patient list opens the record at that section (REQ-CW-5).
  useEffect(() => {
    if (!hash) return;
    document.getElementById(hash.slice(1))?.scrollIntoView({ block: "start" });
  }, [hash, id]);
  return (
    <>
      <PageHead slug="patients" title={p.name[lang]} crumb={<Link to="/patients" data-testid="record-crumb">{t("record.crumb")}</Link>}
        lead={<span data-testid="record-lead">{t("record.age", { age: p.age })} · {stageName(p.stage)[lang]}</span>}
        actions={<Link className="btn" to="/patients"><ArrowLeft aria-hidden="true" />{t("record.back")}</Link>} />
      <ResponsibleAiNote small>{t("guard")}</ResponsibleAiNote>
      <UrgentBanner db={db} id={id} />

      <div className="record-grid">
        <SidePanel db={db} p={p} />
        <div className="record-main">
          <QuestionsCard db={db} p={p} update={update} />
          <section className="card" aria-labelledby="stage-h">
            <h2 className="as-h3" id="stage-h">{t("record.stage")}</h2>
            <p className="stage-now"><b data-testid="record-stage">{stageName(p.stage)[lang]}</b> <span className="muted">{t("record.since")} <span data-testid="record-stage-since">{p.stageSince}</span></span></p>
            <Stepper p={p} />
            <p className="next-step"><b>{t("record.nextStep")}:</b> {p.next.text[lang]} · {p.next.date}</p>
            {p.stage === 5 && <p className="next-step"><b>{t("record.nextLab")}:</b> <span data-testid="next-lab-date">{p.next.date}</span></p>}
            {p.stage < 6 ? (
              <div className="advance-row">
                <Button variant="primary" data-testid="advance-stage" disabled={!!missing} onClick={() => update((d) => advance(d, id))}>{t("record.advance")}</Button>
                {missing && <span className="inline-note" data-testid="advance-missing">{t(`missing.${missing}`)}</span>}
              </div>
            ) : <p className="inline-note">{t("record.stableNote")}</p>}
          </section>

          <FlagsCard db={db} id={id} update={update} />
          <SummaryPanel db={db} patientId={id} update={update} onJump={jumpToEntry} />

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

/** Open urgent flags as a banner at the top of the record (REQ-RULE-5). Text and icon, not colour alone. */
function UrgentBanner({ db, id }: { db: ClinicDb; id: string }) {
  const { t } = useTranslation("patients");
  const urgent = urgentOpenFlags(db, id);
  if (!urgent.length) return null;
  return (
    <div className="urgent-banner" role="status" data-testid="urgent-banner">
      <OctagonAlert aria-hidden="true" />
      <p>
        <b>{t("urgent.title", { count: urgent.length })}</b>{" "}
        {urgent.map((f) => `${f.ruleId} v${f.version} (${formatThreshold(f.value, f.unit)} ${f.unit})`).join(", ")}.{" "}
        <a href="#flags" onClick={(e) => { e.preventDefault(); document.getElementById("flags")?.scrollIntoView({ block: "start" }); }}>{t("urgent.review")}</a>
      </p>
    </div>
  );
}

/** The record at a glance: stage, open flags, current dose, last TSH and free T4 with their range status, next date (REQ-CW-4).
 *  A compact block at the top on phones, a sticky side panel on wide screens. */
function SidePanel({ db, p }: { db: ClinicDb; p: Patient }) {
  const { t, i18n } = useTranslation("patients");
  const lang = langOf(i18n.language);
  const lab = labsOf(db, p.id)[0];
  const dose = dosesOf(db, p.id)[0];
  const open = openFlagCount(db, p.id);
  const urgent = urgentOpenFlags(db, p.id).length;
  const questions = openQuestions(db, p).length;
  const { tsh, ft4 } = REFERENCE_RANGE;
  const val = (v: number, r: { min: number; max: number }, unit: string, testId: string) => {
    const st = rangeState(v, r);
    return <dd data-testid={testId} data-status={st}><b>{v.toFixed(1)}</b> <small>{unit}</small> <span className={`tag ${st === "ok" ? "ok" : "warn"}`}>{t(`labs.${st}`)}</span></dd>;
  };
  return (
    <aside className="card record-side" aria-labelledby="side-h" data-testid="record-side-panel">
      <h2 className="as-h3" id="side-h">{t("side.title")}</h2>
      <dl className="side-facts">
        <div><dt>{t("side.stage")}</dt><dd data-testid="side-stage">{stageName(p.stage)[lang]} <small className="muted">{t("record.since")} {p.stageSince}</small></dd></div>
        <div><dt>{t("side.flags")}</dt>
          <dd data-testid="side-flags" data-open={open} data-urgent={urgent}>
            {open === 0 ? <span className="tag ok">{t("side.noFlags")}</span> : <a href="#flags" className="side-link" onClick={(e) => { e.preventDefault(); document.getElementById("flags")?.scrollIntoView({ block: "start" }); }}>{t("side.openFlags", { count: open })}</a>}
            {urgent > 0 && <> <SeverityTag severity="urgent" testId="side-urgent" /></>}
          </dd>
        </div>
        <div><dt>{t("side.dose")}</dt><dd data-testid="side-dose">{dose ? <><b>{dose.doseUg} µg</b> <small>{t("treatment.perDay")}</small></> : <span className="muted">{t("side.noDose")}</span>}</dd></div>
        {lab ? (
          <>
            <div><dt>{t("side.tsh", { date: lab.date })}</dt>{val(lab.tsh, tsh, tsh.unit, "side-tsh")}</div>
            <div><dt>{t("side.ft4")}</dt>{val(lab.ft4, ft4, ft4.unit, "side-ft4")}</div>
          </>
        ) : <div><dt>{t("side.labs")}</dt><dd className="muted" data-testid="side-tsh" data-status="none">{t("labs.none")}</dd></div>}
        <div><dt>{t("side.next")}</dt><dd data-testid="side-next"><b className="mono">{p.next.date}</b> {p.next.text[lang]}</dd></div>
        {questions > 0 && <div><dt>{t("side.questions")}</dt><dd><span className="tag info" data-testid="side-questions"><CircleHelp aria-hidden="true" />{t("questions.badge")}</span></dd></div>}
      </dl>
    </aside>
  );
}

/** The patient answered "I have questions" to a task of their next step (REQ-PV-5); the clinician marks them answered. */
function QuestionsCard({ db, p, update }: { db: ClinicDb; p: Patient; update: Update }) {
  const { t, i18n } = useTranslation("patients");
  const lang = langOf(i18n.language);
  const open = openQuestions(db, p);
  if (!open.length) return null;
  return (
    <section className="card questions-card" aria-labelledby="q-h" data-testid="record-questions">
      <h2 className="as-h3" id="q-h"><CircleHelp aria-hidden="true" />{t("questions.title")}</h2>
      <ul className="q-list">
        {open.map((task) => <li key={task.key} data-testid="record-question">{task.text[lang]}</li>)}
      </ul>
      <p className="inline-note">{t("questions.note")}</p>
      <Button variant="primary" data-testid="questions-answered" onClick={() => update((d) => markQuestionsAnswered(d, p))}>{t("questions.done")}</Button>
    </section>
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
  const flags = sortFlags(flagsOfPatient(db, id));
  return (
    <section className="card" aria-labelledby="flags-h" id="flags">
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
  return (
    <li className={`flag-item ${open ? "open" : "acked"} sev-${f.severity}`} data-testid="flag-item" data-rule={f.ruleId} data-version={f.version} data-status={f.status} data-severity={f.severity}>
      <div className="flag-head">
        <b className="mono" data-testid="flag-rule">{f.ruleId}</b>
        <span className="tag info" data-testid="flag-version">v{f.version}</span>
        <SeverityTag severity={f.severity} testId="flag-severity" />
        <span className={`tag ${open ? "warn" : "ok"}`} data-testid="flag-status">{t(open ? "flags.open" : "flags.acknowledged")}</span>
      </div>
      <p className="flag-title">{title}</p>
      <dl className="flag-facts">
        <div><dt>{t("flags.value")}</dt><dd data-testid="flag-value">{formatThreshold(f.value, f.unit)} {f.unit}</dd></div>
        <div><dt>{t("flags.threshold")}</dt><dd data-testid="flag-threshold">{formatThreshold(f.threshold, f.unit)} {f.unit}</dd></div>
        <div><dt>{t("flags.date")}</dt><dd data-testid="flag-date">{f.date}</dd></div>
      </dl>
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
  const state = (v: number, min: number, max: number) => rangeState(v, { min, max });
  return (
    <section className="card" aria-labelledby="labs-h" id="labs">
      <h2 className="as-h3" id="labs-h">{t("labs.title")}</h2>
      <p className="muted small" data-testid="reference-range">
        {t("labs.range", { tshMin: tsh.min.toFixed(1), tshMax: tsh.max.toFixed(1), tshUnit: tsh.unit, ft4Min: ft4.min, ft4Max: ft4.max, ft4Unit: ft4.unit })}
      </p>
      {labs.length === 0 ? <p className="muted">{t("labs.none")}</p> : (
        <>
          <LabTrend labs={labs} />
          <ul className="lab-list">
            {labs.map((l) => (
              <li key={l.id} id={`entry-${l.id}`} className="jump-target" data-testid="lab-row">
                <span className="mono" data-testid="lab-row-date">{l.date}</span>
                <span>{t("labs.tsh")} <b data-testid="lab-tsh-value">{l.tsh.toFixed(1)}</b> <small>{tsh.unit}</small> <span className={`tag ${state(l.tsh, tsh.min, tsh.max) === "ok" ? "ok" : "warn"}`}>{t(`labs.${state(l.tsh, tsh.min, tsh.max)}`)}</span></span>
                <span>{t("labs.ft4")} <b data-testid="lab-ft4-value">{l.ft4.toFixed(1)}</b> <small>{ft4.unit}</small> <span className={`tag ${state(l.ft4, ft4.min, ft4.max) === "ok" ? "ok" : "warn"}`}>{t(`labs.${state(l.ft4, ft4.min, ft4.max)}`)}</span></span>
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
              <li key={s.id} id={`entry-${s.id}`} className="jump-target" data-testid="scan-row">
                <ScanImage scan={s} />
                <div>
                  <p className="mono" data-testid="scan-date">{s.date}</p>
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
            <li key={d.id} id={`entry-${d.id}`} className="jump-target" data-testid="dose-row"><b data-testid="dose-value">{d.doseUg} µg</b> <small>{t("treatment.perDay")}</small> <span className="mono" data-testid="dose-date">{d.date}</span></li>
          ))}
        </ul>
      )}
    </section>
  );
}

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
          <li key={it.kind + it.key} id={`tl-${it.key}`} className="jump-target" data-testid="timeline-entry" data-kind={it.kind} data-at={it.at}>
            <div className="tl-head">
              <span className="tag info">{t(`timeline.kind.${it.kind}`)}</span>
              <span className="mono" data-testid="entry-at">{it.at.length > 10 ? `${it.at.slice(0, 10)} ${it.at.slice(11, 16)}` : it.at}</span>
              <span className="muted small" data-testid="entry-by">{who(it.by)}</span>
            </div>
            <p data-testid="entry-text">{text(it)}</p>
          </li>
        ))}
      </ol>
    </section>
  );
}

