import { useId, useState, type ReactNode } from "react";
import { useTranslation } from "react-i18next";
import { CircleHelp } from "lucide-react";
import { langOf } from "@/i18n";
import { Button } from "@/components/ui/button";
import { formatThreshold, type Condition, type Explanation, type RuleCheck } from "@/screens/rules/logic";
import { withDates } from "@/module-template/DateText";

/** A "Why?" toggle (44px) that opens the step-by-step explanation below it (REQ-CW-7). Clinician only: the record is not shown to a patient. */
export function WhyToggle({ testId, children }: { testId: string; children: ReactNode }) {
  const { t } = useTranslation("patients");
  const [open, setOpen] = useState(false);
  const id = useId();
  return (
    <div className="why">
      <Button className="why-btn" data-testid={testId} aria-expanded={open} aria-controls={id} onClick={() => setOpen((o) => !o)}>
        <CircleHelp aria-hidden="true" />{t(open ? "why.hide" : "why.button")}
      </Button>
      {open && <div id={id} className="why-panel" data-testid={`${testId}-panel`}>{children}</div>}
    </div>
  );
}

const Answer = ({ yes }: { yes: boolean }) => {
  const { t } = useTranslation("patients");
  return <b className="tag info">{t(yes ? "why.yes" : "why.no")}</b>;
};

/** One rule, explained step by step: input, rule version, comparison, extra conditions, result, and today's version if it is newer. */
export function WhySteps({ ex }: { ex: Explanation }) {
  const { t, i18n } = useTranslation("patients");
  const lang = langOf(i18n.language);
  const { at, current, entry } = ex;
  const v = at.rule;
  const fmt = (n: number) => formatThreshold(n, v.unit);
  const input = entry.kind === "lab"
    ? t("why.input.lab", { name: t(ex.ruleId === "FT4-LOW" ? "labs.ft4" : "labs.tsh"), value: fmt(at.value), unit: v.unit, date: entry.lab.date })
    : entry.kind === "scan"
      ? (entry.scan.nodules.length ? t("why.input.scan", { value: fmt(at.value), date: entry.scan.date }) : t("why.input.noNodules", { date: entry.scan.date }))
      : t("why.input.dose", { value: at.value, from: entry.dose.date, date: entry.asOf });
  const raised = !!ex.flag;
  const ruleName = `${v.ruleId} v${v.version}`;
  return (
    <section className="why-check" data-testid="why-check" data-rule={ex.ruleId} data-version={v.version} aria-label={ruleName}>
      <ol className="why-steps">
        <li data-testid="why-input"><span className="why-k">{t("why.step.input")}</span><span>{withDates(input)}</span></li>
        <li data-testid="why-rule">
          <span className="why-k">{t("why.step.rule")}</span>
          <span>
            <b className="mono">{ruleName}</b> {v.title[lang]}.{" "}
            {withDates(ex.validTo ? t("why.validRange", { date: ex.date, from: v.validFrom, to: ex.validTo }) : t("why.validOpen", { date: ex.date, from: v.validFrom }))}
          </span>
        </li>
        <Comparison check={at} testId="why-compare" />
        {at.conditions.map((c) => <ConditionStep key={c.key} c={c} />)}
        <li data-testid="why-result" data-raises={at.raises} data-flag={raised}>
          <span className="why-k">{t("why.step.result")}</span>
          <span>{raised ? t("why.result.flag", { rule: ruleName }) : at.raises ? t("why.result.met", { rule: ruleName }) : t("why.result.none", { rule: ruleName })}</span>
        </li>
        {current && (
          <li className="why-current" data-testid="why-current" data-version={current.rule.version} data-raises={current.raises}>
            <span className="why-k">{t("why.step.current")}</span>
            <span>
              {withDates(t(current.raises ? "why.current.raise" : "why.current.none", { rule: `${current.rule.ruleId} v${current.rule.version}`, from: current.rule.validFrom }))}{" "}
              <span className="why-inline"><ComparisonText check={current} /> <Answer yes={current.met} /></span>{" "}
              <span className="muted">{t(raised ? "why.current.keepFlag" : "why.current.keep", { rule: ruleName })}</span>
            </span>
          </li>
        )}
      </ol>
    </section>
  );
}

function ComparisonText({ check }: { check: RuleCheck }) {
  const { t } = useTranslation("patients");
  const { rule: v } = check;
  return <>{t(`why.cmp.${v.op}`, { value: formatThreshold(check.value, v.unit), threshold: formatThreshold(v.threshold, v.unit), unit: v.unit })}</>;
}

function Comparison({ check, testId }: { check: RuleCheck; testId: string }) {
  const { t } = useTranslation("patients");
  return (
    <li data-testid={testId} data-met={check.met}>
      <span className="why-k">{t("why.step.compare")}</span>
      <span><ComparisonText check={check} /> <Answer yes={check.met} /></span>
    </li>
  );
}

function ConditionStep({ c }: { c: Condition }) {
  const { t } = useTranslation("patients");
  const text = c.key === "tshAboveRange" ? t("why.cond.tshAboveRange", { tsh: formatThreshold(c.tsh, "mIU/L"), max: formatThreshold(c.max, "mIU/L") })
    : c.key === "tirads" ? (c.tirads === null ? t("why.cond.tiradsNone") : t("why.cond.tirads", { tirads: c.tirads }))
    : c.key === "noLab" ? t("why.cond.noLab", { from: c.from, until: c.until })
    : t("why.cond.onDose");
  return (
    <li data-testid="why-condition" data-key={c.key} data-met={c.met}>
      <span className="why-k">{t("why.step.condition")}</span>
      <span>{withDates(text)} <Answer yes={c.met} /></span>
    </li>
  );
}
