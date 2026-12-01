import { Link } from "react-router-dom";
import { useTranslation } from "react-i18next";
import { langOf } from "@/i18n";
import { PageHead } from "@/module-template/PageHead";
import { ResponsibleAiNote } from "@/module-template/ResponsibleAiNote";
import { StackTable } from "@/module-template/StackTable";
import { ClinicScreen } from "@/lib/useClinic";
import { stageName } from "@/domain/constants";
import { openFlagCount, sortPatients } from "./logic";

/** The clinician's patient list: most open flags first, then the earliest next date (REQ-CW-1). */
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
                  { label: t("list.flags"), role: "act" },
                ]}
                rows={sortPatients(db).map((p) => {
                  const n = openFlagCount(db, p.id);
                  return {
                    key: p.id,
                    attrs: { "data-testid": `patient-row-${p.id}` },
                    cells: [
                      <Link key="n" className="pl-link" to={`/patients/${p.id}`} data-testid={`patient-link-${p.id}`}><span data-testid="patient-name">{p.name[lang]}</span></Link>,
                      <span key="a" data-testid="patient-age">{p.age}</span>,
                      <span key="s" className="tag info" data-testid="patient-stage">{stageName(p.stage)[lang]}</span>,
                      <span key="d" data-testid="patient-next-date">{p.next.date}</span>,
                      <span key="x" data-testid="patient-next">{p.next.text[lang]}</span>,
                      <span key="f" className={`tag ${n ? "warn" : "ok"}`}><b data-testid="patient-flags">{n}</b>&nbsp;{t("list.flagsWord")}</span>,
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
