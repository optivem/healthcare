import { Link } from "react-router-dom";
import { MessageCircleQuestion } from "lucide-react";
import { useTranslation } from "react-i18next";
import { langOf } from "@/i18n";
import { PageHead } from "@/module-template/PageHead";
import { ResponsibleAiNote } from "@/module-template/ResponsibleAiNote";
import { StackTable } from "@/module-template/StackTable";
import { ClinicScreen } from "@/lib/useClinic";
import { REFERENCE_RANGE, stageName } from "@/domain/constants";
import { SeverityBadge } from "@/components/SeverityBadge";
import { labsOf, openFlagCount, questionsOf, sortPatients, tshState, urgentOpenFlags } from "./logic";
import { withDates } from "@/module-template/DateText";

/** The clinician's patient list: urgent flags first (REQ-CW-6), then most open flags, then the earliest next date (REQ-CW-1); the last TSH opens the lab trend (REQ-CW-4);
 *  a patient with questions about their next step is marked (REQ-PV-5). */
export function PatientList() {
  const { t, i18n } = useTranslation("patients");
  const common = useTranslation().t;
  const lang = langOf(i18n.language);
  return (
    <ClinicScreen>
      {({ db }) => (
        <>
          <main>
            <PageHead slug="patients" lead={t("lead")} />
            <ResponsibleAiNote small>{t("guard")}</ResponsibleAiNote>
            <section className="card" data-testid="patient-list">
              <p className="muted small">{t("list.sortNote")}</p>
              <StackTable
                columns={[
                  { label: t("list.name"), role: "party" },
                  { label: t("list.age"), role: "amount" },
                  { label: t("list.stage"), role: "status" },
                  { label: t("list.date"), role: "date" },
                  { label: t("list.next"), role: "note" },
                  { label: t("list.lastTsh"), role: "note", className: "pl-tsh" },
                  { label: t("list.flags"), role: "act" },
                ]}
                rows={sortPatients(db).map((p) => {
                  const n = openFlagCount(db, p.id);
                  const urgent = urgentOpenFlags(db, p.id).length > 0;
                  const last = labsOf(db, p.id)[0];
                  const questions = questionsOf(p).length;
                  const st = last ? tshState(last.tsh) : "ok";
                  return {
                    key: p.id,
                    attrs: { "data-testid": `patient-row-${p.id}` },
                    cells: [
                      <Link key="n" className="pl-link" to={`/patients/${p.id}`} data-testid={`patient-link-${p.id}`}><span data-testid="patient-name">{p.name[lang]}</span></Link>,
                      <span key="a" data-testid="patient-age">{p.age}</span>,
                      <span key="s" className="tag info" data-testid="patient-stage">{stageName(p.stage)[lang]}</span>,
                      <span key="d" className="date" data-testid="patient-next-date">{p.next.date}</span>,
                      <span key="x" className="pl-next">
                        <span data-testid="patient-next">{withDates(p.next.text[lang])}</span>
                        {questions > 0 && <span className="tag info" data-testid="patient-questions"><MessageCircleQuestion aria-hidden="true" />{t("list.questions", { count: questions })}</span>}
                      </span>,
                      last
                        ? <Link key="t" className="pl-tsh-link" to={`/patients/${p.id}#labs`} data-testid={`patient-tsh-link-${p.id}`}>
                            <span>{t("list.tsh")} <b data-testid="patient-tsh">{last.tsh.toFixed(1)}</b> <small>{REFERENCE_RANGE.tsh.unit}</small></span>
                            <span className={`tag ${st === "ok" ? "ok" : "warn"}`} data-testid="patient-tsh-status" data-state={st}>{t(`labs.${st}`)}</span>
                            <span className="sr-only">{t("list.openTrend")}</span>
                          </Link>
                        : <span key="t" className="muted" data-testid="patient-tsh-none">{t("list.noTsh")}</span>,
                      <span key="f" className="pl-flags">
                        <span className={`tag ${n ? "warn" : "ok"}`}><b data-testid="patient-flags">{n}</b>&nbsp;{t("list.flagsWord")}</span>
                        {urgent && <SeverityBadge severity="urgent" testId="patient-urgent" />}
                      </span>,
                    ],
                  };
                })}
              />
            </section>
          </main>
          <footer className="page-foot">{common("footer")}</footer>
        </>
      )}
    </ClinicScreen>
  );
}
