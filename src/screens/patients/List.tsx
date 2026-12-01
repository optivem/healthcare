import { Link } from "react-router-dom";
import { useTranslation } from "react-i18next";
import { langOf } from "@/i18n";
import { PageHead } from "@/module-template/PageHead";
import { ResponsibleAiNote } from "@/module-template/ResponsibleAiNote";
import { StackTable } from "@/module-template/StackTable";
import { ClinicScreen } from "@/lib/useClinic";
import { CircleHelp, LineChart } from "lucide-react";
import { REFERENCE_RANGE, stageName } from "@/domain/constants";
import { SeverityTag } from "@/module-template/SeverityTag";
import { openQuestions } from "@/screens/my-pathway/logic";
import { labsOf, openFlagCount, rangeState, sortPatients, urgentOpenFlags } from "./logic";

/** The clinician's patient list: urgent flags first, then most open flags, then the earliest next date (REQ-CW-1, REQ-RULE-5).
 *  Each row shows the last TSH and links to the record's lab trend (REQ-CW-5), and whether the patient has questions (REQ-PV-5). */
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
                  { label: t("list.tsh"), role: "amount" },
                  { label: t("list.stage"), role: "status" },
                  { label: t("list.date"), role: "date" },
                  { label: t("list.next"), role: "note" },
                  { label: t("list.flags"), role: "act" },
                ]}
                rows={sortPatients(db).map((p) => {
                  const n = openFlagCount(db, p.id);
                  const urgent = urgentOpenFlags(db, p.id).length;
                  const questions = openQuestions(db, p).length > 0;
                  const lab = labsOf(db, p.id)[0];
                  const st = lab && rangeState(lab.tsh, REFERENCE_RANGE.tsh);
                  return {
                    key: p.id,
                    attrs: { "data-testid": `patient-row-${p.id}` },
                    cells: [
                      <span key="n" className="pl-who">
                        <Link className="pl-link" to={`/patients/${p.id}`} data-testid={`patient-link-${p.id}`}><span data-testid="patient-name">{p.name[lang]}</span></Link>
                        <span className="muted small">{t("list.age")} <span data-testid="patient-age">{p.age}</span></span>
                      </span>,
                      lab && st ? (
                        <Link key="t" className="pl-tsh" to={`/patients/${p.id}#labs`} data-testid={`patient-tsh-link-${p.id}`}
                          aria-label={t("list.tshLink", { value: lab.tsh.toFixed(1), unit: REFERENCE_RANGE.tsh.unit, status: t(`labs.${st}`), name: p.name[lang] })}>
                          <LineChart aria-hidden="true" />
                          <span><b data-testid="patient-tsh">{lab.tsh.toFixed(1)}</b> <small>{REFERENCE_RANGE.tsh.unit}</small></span>
                          <span className={`tag ${st === "ok" ? "ok" : "warn"}`} data-testid="patient-tsh-status" data-status={st}>{t(`labs.${st}`)}</span>
                        </Link>
                      ) : <span key="t" className="muted small" data-testid="patient-tsh-none">{t("list.noTsh")}</span>,
                      <span key="s" className="tag info" data-testid="patient-stage">{stageName(p.stage)[lang]}</span>,
                      <span key="d" data-testid="patient-next-date">{p.next.date}</span>,
                      <span key="x" data-testid="patient-next">{p.next.text[lang]}</span>,
                      <span key="f" className="pl-marks">
                        <span className={`tag ${n ? "warn" : "ok"}`}><b data-testid="patient-flags">{n}</b>&nbsp;{t("list.flagsWord")}</span>
                        {urgent > 0 && <SeverityTag severity="urgent" testId="patient-urgent" />}
                        {questions && <span className="tag info pl-q" data-testid="patient-questions"><CircleHelp aria-hidden="true" />{t("questions.badge")}</span>}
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
