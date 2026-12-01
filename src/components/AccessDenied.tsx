import { Link } from "react-router-dom";
import { useTranslation } from "react-i18next";
import { Lock } from "lucide-react";
import { EmptyState } from "@/module-template/EmptyState";
import { PageHead } from "@/module-template/PageHead";

/** Shown instead of a clinic screen to a patient: no data of any other person is loaded or rendered. */
export function AccessDenied({ slug }: { slug: string }) {
  const { t } = useTranslation();
  return (
    <>
      <main data-testid="access-denied">
        <PageHead slug={slug} />
        <EmptyState pending icon={Lock} title={t("access.title")} text={t("access.text")} action={<Link className="btn primary" to="/my-pathway">{t("access.link")}</Link>} />
      </main>
      <footer className="page-foot">{t("footer")}</footer>
    </>
  );
}
