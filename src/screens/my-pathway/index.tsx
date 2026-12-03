import { useState } from "react";
import { Check, Circle, CircleDot, Eye, FileCheck, MessageCircleQuestion, MoveRight } from "lucide-react";
import { useTranslation } from "react-i18next";
import { STAGES, stageName } from "@/domain/constants";
import { Button } from "@/components/ui/button";
import { langOf } from "@/i18n";
import { PageFoot } from "@/components/PageFoot";
import { EmptyState } from "@/module-template/EmptyState";
import { PageHead } from "@/module-template/PageHead";
import { ResponsibleAiNote } from "@/module-template/ResponsibleAiNote";
import { moduleRoutes } from "@/module-template/moduleRoutes";
import { ClinicScreen } from "@/lib/useClinic";
import { useRole } from "@/lib/useRole";
import type { ClinicDb, NextTask, TaskAnswer } from "@/domain/types";
import { answerTask, stageState } from "@/screens/patients/logic";
import { approvedSummary } from "@/screens/patients/summary";
import { accessLog, type AccessKind } from "./logic";
import { withDates } from "@/module-template/DateText";
import "./style.css";

const ICON = { done: Check, current: CircleDot, upcoming: Circle } as const;

/** The patient's own pathway: six stages, the next step in plain words and the approved summary. Never flags, rule names or drafts. */
export default function MyPathwayScreen() {
  return moduleRoutes("my-pathway", <MyPathway />);
}

function MyPathway() {
  const { t, i18n } = useTranslation("my-pathway");
  const lang = langOf(i18n.language);
  const { role, patientId } = useRole();
  return (
    <ClinicScreen>
      {({ db, update }) => {
        const p = db.patients.find((x) => x.id === patientId);
        const summary = approvedSummary(db, patientId);
        return (
          <>
            <main>
              <PageHead slug="my-pathway" lead={t("lead")} />
              <ResponsibleAiNote small>{t("guard")}</ResponsibleAiNote>
              {role === "clinician" && <p className="inline-note">{t("preview")}</p>}
              {!p ? <EmptyState pending title={t("notFound")} /> : (
                <>
                  <h2 className="hero" data-testid="pathway-patient-name">{p.name[lang]}</h2>
                  <section className="card pw-next" aria-labelledby="pw-next-h">
                    <h3 id="pw-next-h">{t("next")}</h3>
                    <p className="muted small">{t("tasks.lead")}</p>
                    <ul className="pw-tasks" data-testid="pathway-tasks">
                      {(p.next.tasks.length ? p.next.tasks : [{ id: "step", kind: "step" as const, text: p.next.plain }]).map((k) => (
                        <TaskItem key={k.id} task={k} readOnly={role !== "patient"}
                          onAnswer={(value) => update((d) => answerTask(d, p.id, k.id, value))} />
                      ))}
                    </ul>
                  </section>
                  <section className="card" aria-labelledby="pw-stages-h">
                    <h3 id="pw-stages-h">{t("stages")}</h3>
                    <ol className="pw-stages">
                      {STAGES.map((s) => {
                        const state = stageState(p, s.id);
                        const Icon = ICON[state];
                        return (
                          <li key={s.id} data-testid={`pathway-stage-${s.id}`} data-state={state}>
                            <span className="pw-ico" aria-hidden="true"><Icon /></span>
                            <div>
                              <b>{s.id}. {s.name[lang]}</b> <span className="pw-state">{t(`state.${state}`)}</span>
                              <p>{s.plain[lang]}</p>
                            </div>
                          </li>
                        );
                      })}
                    </ol>
                  </section>
                  <section className="card" aria-labelledby="pw-sum-h">
                    <h3 id="pw-sum-h">{t("summary")}</h3>
                    {summary ? (
                      <>
                        <p className="pw-summary" data-testid="pathway-summary">{withDates(summary.text[lang])}</p>
                        {summary.decidedOn && <p className="inline-note">{withDates(t("summaryDate", { date: summary.decidedOn }))}</p>}
                      </>
                    ) : <p data-testid="pathway-no-summary">{t("noSummary")}</p>}
                  </section>
                  <AccessCard db={db} patientId={p.id} />
                </>
              )}
            </main>
            <PageFoot />
          </>
        );
      }}
    </ClinicScreen>
  );
}

/** One to-do of the next step: the step or a preparation, with "I understand" and "I have questions" (REQ-PV-5).
 *  The clinician previewing this view sees the answers but cannot give them. */
function TaskItem({ task, readOnly, onAnswer }: { task: NextTask; readOnly: boolean; onAnswer: (value: TaskAnswer) => void }) {
  const { t, i18n } = useTranslation("my-pathway");
  const lang = langOf(i18n.language);
  const answer = task.answer?.value;
  // A question the care team talked through (REQ-CW-8) shows a calm "talked through" state.
  const resolved = answer === "questions" && !!task.answer?.resolved;
  return (
    <li className="pw-task" data-testid="pathway-task" data-task={task.id} data-kind={task.kind} data-answer={answer ?? ""} data-resolved={resolved ? "true" : "false"}>
      <span className="pw-ico" aria-hidden="true">{answer === "understood" || resolved ? <Check /> : answer === "questions" ? <MessageCircleQuestion /> : <Circle />}</span>
      <div className="pw-task-body">
        <span className="pw-state">{t(`tasks.kind.${task.kind}`)}</span>
        <p className={task.kind === "step" ? "pw-next-text" : "pw-task-text"} data-testid={task.kind === "step" ? "pathway-next" : "pathway-task-text"}>{withDates(task.text[lang])}</p>
        <div className="pw-task-actions" role="group" aria-label={t("tasks.answerLabel")}>
          <Button variant={answer === "understood" ? "primary" : "default"} aria-pressed={answer === "understood"} disabled={readOnly}
            data-testid="task-understand" onClick={() => onAnswer("understood")}>{t("tasks.understand")}</Button>
          <Button variant={answer === "questions" ? "primary" : "default"} aria-pressed={answer === "questions"} disabled={readOnly}
            data-testid="task-questions" onClick={() => onAnswer("questions")}>{t("tasks.questions")}</Button>
        </div>
        {answer && <p className="pw-task-note" data-testid="task-answer-note" aria-live="polite">{t(`tasks.saved.${resolved ? "resolved" : answer}`)}</p>}
      </div>
    </li>
  );
}

const ACCESS_ICON: Record<AccessKind, typeof Eye> = { "record-viewed": Eye, "summary-approved": FileCheck, "stage-changed": MoveRight };
/** How many entries show before "Show all". */
const ACCESS_SHORT = 5;

/** Who looked at my record (REQ-PV-6): who (name and role), what (viewed the record, approved a summary, changed the stage) and when,
 *  from the patient's own audit entries only. No rules, flags or drafts. */
function AccessCard({ db, patientId }: { db: ClinicDb; patientId: string }) {
  const { t, i18n } = useTranslation("my-pathway");
  const lang = langOf(i18n.language);
  const { who } = useRole();
  const [all, setAll] = useState(false);
  const items = accessLog(db, patientId);
  const shown = all ? items : items.slice(0, ACCESS_SHORT);
  return (
    <section className="card" aria-labelledby="pw-access-h" data-testid="pathway-access">
      <h3 id="pw-access-h">{t("access.title")}</h3>
      <p className="muted small">{t("access.lead")}</p>
      {items.length === 0 ? <p data-testid="pathway-access-empty">{t("access.none")}</p> : (
        <ol className="pw-access">
          {shown.map((a) => {
            const Icon = ACCESS_ICON[a.kind];
            return (
              <li key={a.id} className="pw-access-item" data-testid="pathway-access-item" data-kind={a.kind}>
                <span className="pw-ico" aria-hidden="true"><Icon /></span>
                <div className="pw-access-body">
                  <p className="pw-access-what" data-testid="access-what">
                    {a.kind === "stage-changed" ? t("access.what.stage-changed", { stage: stageName(a.stage ?? 0)[lang] }) : t(`access.what.${a.kind}`)}
                  </p>
                  <p className="muted small">
                    <span data-testid="access-who">{who(a.by)}</span>{" · "}
                    <time data-testid="access-when" dateTime={a.at}>{a.at.slice(0, 10)} {a.at.slice(11, 16)}</time>
                  </p>
                </div>
              </li>
            );
          })}
        </ol>
      )}
      {items.length > ACCESS_SHORT && (
        <Button className="pw-access-more" data-testid="pathway-access-more" aria-expanded={all} onClick={() => setAll((x) => !x)}>
          {all ? t("access.less") : t("access.all", { count: items.length })}
        </Button>
      )}
    </section>
  );
}
