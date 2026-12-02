import { useTranslation } from "react-i18next";
import trace from "@/domain/traceability.json";
import { langOf } from "@/i18n";
import { PageFoot } from "@/components/PageFoot";
import { KpiTiles } from "@/module-template/KpiTiles";
import { PageHead } from "@/module-template/PageHead";
import { ResponsibleAiNote } from "@/module-template/ResponsibleAiNote";
import { moduleRoutes } from "@/module-template/moduleRoutes";
import "./style.css";

interface Req { id: string; section: string; text: string; tests: { title: string; file: string }[]; hazards: string[] }
interface Hazard { id: string; severity: "high" | "medium" | "low"; text: string; sr: string; controls: string[] }
const requirements = trace.requirements as Req[];
const hazards = trace.hazards as Hazard[];
const byId = new Map(requirements.map((r) => [r.id, r]));
const SEVERITY_TONE = { high: "bad", medium: "warn", low: "info" } as const;

/** Every hazard with the requirements that control it, and every requirement with the acceptance tests that prove it,
 *  from src/domain/traceability.json (made by `npm run trace` from docs/risks.md, docs/requirements.md and the tests). */
export default function RequirementsScreen() {
  return moduleRoutes("requirements", <Requirements />);
}

function Requirements() {
  const { t, i18n } = useTranslation("requirements");
  const sr = langOf(i18n.language) === "sr";
  const sections = [...new Set(requirements.map((r) => r.section))];
  const gaps = requirements.filter((r) => r.tests.length === 0);
  const tests = requirements.reduce((n, r) => n + r.tests.length, 0);
  return (
    <>
      <main>
        <PageHead slug="requirements" lead={t("lead")} />
        <ResponsibleAiNote small>{t("guard")}</ResponsibleAiNote>
        <KpiTiles items={[
          { label: t("kpi.requirements"), value: requirements.length },
          { label: t("kpi.covered"), value: requirements.length - gaps.length, tone: "good" },
          { label: t("kpi.gaps"), value: gaps.length, tone: gaps.length ? "warn" : undefined },
          { label: t("kpi.tests"), value: tests },
        ]} />
        <section className="card risk-card" aria-labelledby="risk-h" data-testid="risk-register">
          <h2 className="as-h3" id="risk-h">{t("risks.title", { count: hazards.length })}</h2>
          <p className="risk-disclaimer" data-testid="risk-disclaimer"><b>{t("risks.notCert")}</b> {t("risks.shape")}</p>
          <ul className="risk-list">
            {hazards.map((hz) => (
              <li key={hz.id} id={hz.id} data-testid="hazard-item" data-hazard={hz.id} data-severity={hz.severity}>
                <div className="req-head">
                  <b className="mono">{hz.id}</b>
                  <span className={`tag ${SEVERITY_TONE[hz.severity]}`} data-testid="hazard-severity">{t("risks.severity", { level: t(`risks.level.${hz.severity}`) })}</span>
                </div>
                <p data-testid="hazard-text">{sr ? hz.sr : hz.text}</p>
                <p className="muted small risk-controls-label">{t("risks.controlledBy")}</p>
                <ul className="risk-controls">
                  {hz.controls.map((id) => {
                    const n = byId.get(id)?.tests.length ?? 0;
                    return (
                      <li key={id}>
                        <a href={`#${id}`} className="risk-chip" data-testid="hazard-control" data-req={id} data-tests={n}>
                          <span className="mono">{id}</span> <span className="muted small">{t("tests", { count: n })}</span>
                        </a>
                      </li>
                    );
                  })}
                </ul>
              </li>
            ))}
          </ul>
        </section>
        <p className="inline-note">{t("englishOnly")}</p>
        {gaps.length > 0 && (
          <section className="card req-gaps" aria-labelledby="req-gaps-h">
            <h2 className="as-h3" id="req-gaps-h">{t("gapsTitle")}</h2>
            <ul>{gaps.map((r) => <li key={r.id}><span className="mono">{r.id}</span> {r.text}</li>)}</ul>
          </section>
        )}
        {sections.map((s) => (
          <section className="card" key={s} aria-label={s}>
            <h2 className="as-h3">{s}</h2>
            <ul className="req-list">
              {requirements.filter((r) => r.section === s).map((r) => (
                <li key={r.id} id={r.id} data-req={r.id}>
                  <div className="req-head">
                    <b className="mono">{r.id}</b>
                    <span className={`tag ${r.tests.length ? "ok" : "warn"}`}>{r.tests.length ? t("tests", { count: r.tests.length }) : t("noTest")}</span>
                  </div>
                  <p>{r.text}</p>
                  {r.hazards.length > 0 && (
                    <p className="req-hazards" data-testid="req-hazards">
                      <span className="muted small">{t("risks.controls")}</span>
                      {r.hazards.map((h) => <a key={h} href={`#${h}`} className="risk-chip mono" data-testid="req-hazard" data-hazard={h}>{h}</a>)}
                    </p>
                  )}
                  {r.tests.length > 0 && (
                    <ul className="req-tests">{r.tests.map((x) => <li key={x.title}>{x.title.replace(/^\[REQ-[A-Z]+-\d+\]\s*/, "")} <span className="muted small mono">{x.file.replace("tests/acceptance/", "")}</span></li>)}</ul>
                  )}
                </li>
              ))}
            </ul>
          </section>
        ))}
      </main>
      <PageFoot />
    </>
  );
}
