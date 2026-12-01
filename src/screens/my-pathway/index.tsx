import { Check, Circle, CircleDot, CircleHelp, Eye } from "lucide-react";
import { useTranslation } from "react-i18next";
import { STAGES } from "@/domain/constants";
import { langOf } from "@/i18n";
import { PageFoot } from "@/components/PageFoot";
import { EmptyState } from "@/module-template/EmptyState";
import { PageHead } from "@/module-template/PageHead";
import { ResponsibleAiNote } from "@/module-template/ResponsibleAiNote";
import { moduleRoutes } from "@/module-template/moduleRoutes";
import { ClinicScreen } from "@/lib/useClinic";
import { useRole } from "@/lib/useRole";
import { stageState } from "@/screens/patients/logic";
import { approvedSummary } from "@/screens/patients/summary";
import type { ClinicDb, Patient } from "@/domain/types";
import { Button } from "@/components/ui/button";
import { accessLog, answerOf, answerTask, tasksOf, type TaskAnswerValue } from "./logic";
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
                    <p className="pw-next-text" data-testid="pathway-next">{p.next.plain[lang]}</p>
                    <Tasks db={db} p={p} canAnswer={role === "patient"} onAnswer={(task, a) => update((d) => answerTask(d, p.id, task, a))} />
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
                        <p className="pw-summary" data-testid="pathway-summary">{summary.text[lang]}</p>
                        {summary.decidedOn && <p className="inline-note">{t("summaryDate", { date: summary.decidedOn })}</p>}
                      </>
                    ) : <p data-testid="pathway-no-summary">{t("noSummary")}</p>}
                  </section>
                  <AccessLog db={db} patientId={p.id} />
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

/** The next step and its preparation as tasks the patient marks "I understand" or "I have questions" (REQ-PV-5). */
function Tasks({ db, p, canAnswer, onAnswer }: { db: ClinicDb; p: Patient; canAnswer: boolean; onAnswer: (task: string, a: TaskAnswerValue) => void }) {
  const { t, i18n } = useTranslation("my-pathway");
  const lang = langOf(i18n.language);
  return (
    <>
      <h4 className="pw-tasks-h">{t("tasks.title")}</h4>
      <ol className="pw-tasks" data-testid="pathway-tasks">
        {tasksOf(p).map((task) => {
          const answer = answerOf(db, p.id, task.key);
          return (
            <li key={task.key} data-testid="pathway-task" data-kind={task.kind} data-answer={answer ?? ""}>
              <p className="pw-task-text"><b>{t(`tasks.${task.kind}`)}:</b> <span data-testid="pathway-task-text">{task.kind === "step" ? t("tasks.stepText", { date: task.date }) : task.text[lang]}</span></p>
              <div className="pw-task-answers" role="group" aria-label={t("tasks.answerLabel")}>
                <Button variant={answer === "understood" ? "ok" : "default"} aria-pressed={answer === "understood"} disabled={!canAnswer}
                  data-testid="task-understood" onClick={() => onAnswer(task.key, "understood")}><Check aria-hidden="true" />{t("tasks.understood")}</Button>
                <Button variant={answer === "questions" ? "primary" : "default"} aria-pressed={answer === "questions"} disabled={!canAnswer}
                  data-testid="task-questions" onClick={() => onAnswer(task.key, "questions")}><CircleHelp aria-hidden="true" />{t("tasks.questions")}</Button>
              </div>
              {answer && <p className="inline-note" data-testid="task-answer-note">{t(`tasks.after.${answer}`)}</p>}
            </li>
          );
        })}
      </ol>
    </>
  );
}

/** Who looked at or changed the patient's record, from the audit trail: who, what, when. Never flags, rules or drafts (REQ-PV-6). */
function AccessLog({ db, patientId }: { db: ClinicDb; patientId: string }) {
  const { t } = useTranslation("my-pathway");
  const { who } = useRole();
  const rows = accessLog(db, patientId);
  return (
    <section className="card" aria-labelledby="pw-log-h" data-testid="access-log">
      <h3 id="pw-log-h"><Eye className="pw-h-ico" aria-hidden="true" />{t("log.title")}</h3>
      <p className="muted small">{t("log.lead")}</p>
      {rows.length === 0 ? <p data-testid="access-none">{t("log.none")}</p> : (
        <ol className="pw-log">
          {rows.map((a) => (
            <li key={a.id} data-testid="access-entry" data-kind={a.kind}>
              <span className="pw-log-what" data-testid="access-what">{t(`log.kind.${a.kind}`)}</span>
              <span className="muted small" data-testid="access-who">{who(a.by)}</span>
              <time className="mono small" data-testid="access-when" dateTime={a.at}>{a.at.slice(0, 10)} {a.at.slice(11, 16)}</time>
            </li>
          ))}
        </ol>
      )}
    </section>
  );
}
