import { useState } from "react";
import { useTranslation } from "react-i18next";
import { AccessDenied } from "@/components/AccessDenied";
import { SeverityBadge } from "@/components/SeverityBadge";
import { langOf } from "@/i18n";
import { PageHead } from "@/module-template/PageHead";
import { ResponsibleAiNote } from "@/module-template/ResponsibleAiNote";
import { EmptyState } from "@/module-template/EmptyState";
import { moduleRoutes } from "@/module-template/moduleRoutes";
import { ClinicScreen } from "@/lib/useClinic";
import { useRole } from "@/lib/useRole";
import { RULE_IDS } from "@/screens/rules/logic";
import { withDates } from "@/module-template/DateText";
import "./style.css";

/** The audit trail: every event, newest first, filtered by patient and by rule (REQ-AUD-1). Read-only. */
export default function AuditScreen() {
  const { role } = useRole();
  if (role !== "clinician") return <AccessDenied slug="audit" />;
  return moduleRoutes("audit", <Audit />);
}

function Audit() {
  const { t, i18n } = useTranslation("audit");
  const common = useTranslation().t;
  const lang = langOf(i18n.language);
  const { who } = useRole();
  const [patient, setPatient] = useState("");
  const [rule, setRule] = useState("");
  return (
    <ClinicScreen>
      {({ db }) => {
        const rows = db.audit.filter((a) => (!patient || a.patientId === patient) && (!rule || a.ruleId === rule));
        const name = (id?: string) => db.patients.find((p) => p.id === id)?.name[lang];
        return (
          <>
            <main>
              <PageHead slug="audit" lead={t("lead")} />
              <ResponsibleAiNote small>{t("guard")}</ResponsibleAiNote>
              <section className="card">
                <div className="form audit-filters">
                  <div className="form-row">
                    <label className="field"><span>{t("filter.patient")}</span>
                      <select data-testid="audit-filter-patient" value={patient} onChange={(e) => setPatient(e.target.value)}>
                        <option value="">{t("filter.allPatients")}</option>
                        {db.patients.map((p) => <option key={p.id} value={p.id}>{p.name[lang]}</option>)}
                      </select>
                    </label>
                    <label className="field"><span>{t("filter.rule")}</span>
                      <select data-testid="audit-filter-rule" value={rule} onChange={(e) => setRule(e.target.value)}>
                        <option value="">{t("filter.allRules")}</option>
                        {RULE_IDS.map((r) => <option key={r} value={r}>{r}</option>)}
                      </select>
                    </label>
                  </div>
                </div>
                <p className="muted small" aria-live="polite">{t("count", { count: rows.length })}</p>
                {rows.length === 0 && <EmptyState pending compact title={t("none")} />}
                <ol className="audit-list">
                  {rows.map((a) => (
                    <li key={a.id} data-testid="audit-entry" data-kind={a.kind} data-patient={a.patientId ?? ""} data-rule={a.ruleId ?? ""} data-version={a.ruleVersion ?? ""} data-severity={a.severity ?? ""}>
                      <div className="au-head">
                        <span className="tag info">{t(`kind.${a.kind}`)}</span>
                        <time className="mono" data-testid="audit-time" dateTime={a.at}>{a.at.slice(0, 10)} {a.at.slice(11, 16)}</time>
                        <span className="muted small" data-testid="audit-by">{who(a.by)}</span>
                        {a.severity && <SeverityBadge severity={a.severity} testId="audit-severity" />}
                      </div>
                      <p className="au-what" data-testid="audit-what">{withDates(a.what[lang])}</p>
                      {(a.patientId || a.ruleId) && (
                        <p className="au-ctx muted small">
                          {a.patientId && <span>{name(a.patientId)}</span>}
                          {a.ruleId && <span className="mono">{a.ruleId}{a.ruleVersion ? ` v${a.ruleVersion}` : ""}</span>}
                        </p>
                      )}
                      {(a.before !== undefined || a.after !== undefined) && (
                        <p className="au-change">
                          {a.before !== undefined && <><span className="sr-only">{t("before")}: </span><span data-testid="audit-before">{a.before}</span></>}
                          {a.before !== undefined && a.after !== undefined && <span aria-hidden="true"> → </span>}
                          {a.after !== undefined && <><span className="sr-only">{t("after")}: </span><span data-testid="audit-after">{a.after}</span></>}
                        </p>
                      )}
                    </li>
                  ))}
                </ol>
              </section>
            </main>
            <footer className="page-foot">{common("footer")}</footer>
          </>
        );
      }}
    </ClinicScreen>
  );
}
