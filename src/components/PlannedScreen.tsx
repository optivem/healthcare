import { useTranslation } from "react-i18next";
import { PageHead } from "@/module-template/PageHead";
import { ResponsibleAiNote } from "@/module-template/ResponsibleAiNote";
import { EmptyState } from "@/module-template/EmptyState";

/**
 * A screen that is not built yet: its title and lead, the responsible-AI note, the list of what it will show
 * (keys from the screen's /api data, words from its own namespace) and the "in progress" state.
 */
export function PlannedScreen({ slug, plan }: { slug: string; plan: readonly string[] }) {
  const { t } = useTranslation(slug);
  const common = useTranslation().t;
  return (
    <>
      <main>
        <PageHead slug={slug} lead={t("lead")} />
        <ResponsibleAiNote>{t("guard")}</ResponsibleAiNote>
        <EmptyState pending title={common("placeholder.title")} text={common("placeholder.text")} />
        <section className="card" data-plan={slug}>
          <h2 className="as-h3">{common("placeholder.planTitle")}</h2>
          <ul className="plan-list">{plan.map((k) => <li key={k}>{t(`plan.${k}`)}</li>)}</ul>
        </section>
      </main>
      <footer className="page-foot">{common("footer")}</footer>
    </>
  );
}
