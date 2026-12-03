import { useState } from "react";
import { useTranslation } from "react-i18next";
import { SEVERITIES, TODAY } from "@/domain/constants";
import type { ClinicDb, RuleId, RuleVersion, Severity } from "@/domain/types";
import { langOf } from "@/i18n";
import { AccessDenied } from "@/components/AccessDenied";
import { SeverityBadge } from "@/components/SeverityBadge";
import { Button } from "@/components/ui/button";
import { PageHead } from "@/module-template/PageHead";
import { ResponsibleAiNote } from "@/module-template/ResponsibleAiNote";
import { StackTable } from "@/module-template/StackTable";
import { moduleRoutes } from "@/module-template/moduleRoutes";
import { ClinicScreen } from "@/lib/useClinic";
import { useRole } from "@/lib/useRole";
import { RULE_IDS, formatThreshold, publishError, publishRule, versionsOf } from "./logic";
import { withDates } from "@/module-template/DateText";
import "./style.css";

/** The versioned clinical rules: every version with its threshold, valid-from date and publisher; a clinician publishes a new version, never edits one. */
export default function RulesScreen() {
  const { role } = useRole();
  if (role !== "clinician") return <AccessDenied slug="rules" />;
  return moduleRoutes("rules", <Rules />);
}

function Rules() {
  const { t } = useTranslation("rules");
  const common = useTranslation().t;
  return (
    <ClinicScreen>
      {({ db, update }) => (
        <>
          <main>
            <PageHead slug="rules" lead={t("lead")} />
            <ResponsibleAiNote small>{t("guard")}</ResponsibleAiNote>
            <p className="disclaimer" data-testid="rules-disclaimer">{t("disclaimer")}</p>
            <p className="inline-note rules-never">{t("never")}</p>
            {RULE_IDS.map((id) => <RuleCard key={id} db={db} ruleId={id} update={(f) => update(f)} />)}
          </main>
          <footer className="page-foot">{common("footer")}</footer>
        </>
      )}
    </ClinicScreen>
  );
}

function RuleCard({ db, ruleId, update }: { db: ClinicDb; ruleId: RuleId; update: (f: (db: ClinicDb) => ClinicDb) => void }) {
  const { t, i18n } = useTranslation("rules");
  const lang = langOf(i18n.language);
  const common = useTranslation().t;
  const { who } = useRole();
  const versions = versionsOf(db.rules, ruleId);
  const latest = versions[0];
  const [open, setOpen] = useState(false);
  const [threshold, setThreshold] = useState("");
  const [validFrom, setValidFrom] = useState<string>(TODAY);
  const [severity, setSeverity] = useState<Severity>(latest.severity);
  const th = threshold.trim() === "" ? NaN : Number(threshold);
  const err = open ? publishError(db, ruleId, th, validFrom) : null;
  const show = (v: RuleVersion) => (v.op === "within" ? `${t("op.within")} ${formatThreshold(v.threshold, v.unit)} ${t("unit.weeks")}` : `${t(`op.${v.op}`)} ${formatThreshold(v.threshold, v.unit)} ${v.unit}`);
  return (
    <section className="card" aria-labelledby={`r-${ruleId}`}>
      <div className="card-top">
        <h2 className="as-h3" id={`r-${ruleId}`}><span className="mono">{ruleId}</span></h2>
        <Button data-testid={`publish-rule-${ruleId}`} onClick={() => { setThreshold(String(latest.threshold)); setValidFrom(TODAY); setSeverity(latest.severity); setOpen(true); }}>{t("publish.open")}</Button>
      </div>
      <p className="muted">{latest.title[lang]}</p>
      {open && (
        <form className="form rule-form" onSubmit={(e) => { e.preventDefault(); if (!err) { update((d) => publishRule(d, ruleId, th, validFrom, severity)); setOpen(false); } }}>
          <div className="form-row">
            <label className="field"><span>{t("publish.threshold", { unit: latest.unit })}</span><input type="number" step="any" inputMode="decimal" data-testid="publish-threshold" value={threshold} onChange={(e) => setThreshold(e.target.value)} /></label>
            <label className="field"><span>{t("publish.validFrom")}</span><input type="date" data-testid="publish-valid-from" value={validFrom} onChange={(e) => setValidFrom(e.target.value)} /></label>
            <label className="field"><span>{common("severity.label")}</span>
              <select data-testid="publish-severity" value={severity} onChange={(e) => setSeverity(e.target.value as Severity)}>
                {SEVERITIES.map((s) => <option key={s} value={s}>{common(`severity.${s}`)}</option>)}
              </select>
            </label>
          </div>
          {err === "threshold" && <p className="form-error">{t("publish.errorThreshold")}</p>}
          {err === "date" && <p className="form-error">{withDates(t("publish.errorDate", { date: versions.map((v) => v.validFrom).sort().at(-1) }))}</p>}
          <div className="btn-row">
            <Button variant="primary" type="submit" data-testid="publish-save" disabled={!!err}>{t("publish.save")}</Button>
            <Button type="button" variant="no" onClick={() => setOpen(false)}>{common("cancel")}</Button>
          </div>
        </form>
      )}
      <StackTable
        columns={[
          { label: t("col.id"), role: "party" },
          { label: t("col.version"), role: "status" },
          { label: t("col.threshold"), role: "amount" },
          { label: common("severity.label"), role: "note", className: "rule-sev" },
          { label: t("col.validFrom"), role: "date" },
          { label: t("col.by"), role: "note" },
        ]}
        rows={versions.map((v) => ({
          key: String(v.version),
          attrs: { "data-testid": `rule-row-${v.ruleId}-v${v.version}` },
          cells: [
            <span key="i" className="mono" data-testid="rule-id">{v.ruleId}</span>,
            <span key="v" className="tag info" data-testid="rule-version">v{v.version}</span>,
            <span key="t" data-testid="rule-threshold">{show(v)}</span>,
            <SeverityBadge key="s" severity={v.severity} testId="rule-severity" />,
            <span key="d" className="date" data-testid="rule-valid-from">{v.validFrom}</span>,
            <span key="b" data-testid="rule-published-by">{who(v.publishedBy)}</span>,
          ],
        }))}
      />
    </section>
  );
}
