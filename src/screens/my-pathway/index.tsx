import { Check, Circle, CircleDot } from "lucide-react";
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
      {({ db }) => {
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
