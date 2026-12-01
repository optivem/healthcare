import { useTranslation } from "react-i18next";
import trace from "@/domain/traceability.json";
import { PageFoot } from "@/components/PageFoot";
import { KpiTiles } from "@/module-template/KpiTiles";
import { PageHead } from "@/module-template/PageHead";
import { ResponsibleAiNote } from "@/module-template/ResponsibleAiNote";
import { moduleRoutes } from "@/module-template/moduleRoutes";
import "./style.css";

interface Req { id: string; section: string; text: string; tests: { title: string; file: string }[] }
const requirements = trace.requirements as Req[];

/** Every requirement with the acceptance tests that prove it, from src/domain/traceability.json (made by `npm run trace`). */
export default function RequirementsScreen() {
  return moduleRoutes("requirements", <Requirements />);
}

function Requirements() {
  const { t } = useTranslation("requirements");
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
                <li key={r.id} data-req={r.id}>
                  <div className="req-head">
                    <b className="mono">{r.id}</b>
                    <span className={`tag ${r.tests.length ? "ok" : "warn"}`}>{r.tests.length ? t("tests", { count: r.tests.length }) : t("noTest")}</span>
                  </div>
                  <p>{r.text}</p>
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
