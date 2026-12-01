import { useTranslation } from "react-i18next";

/** The footer line of a page: demo, invented data, simplified thresholds, not medical advice. */
export function PageFoot() {
  const { t } = useTranslation();
  return <footer className="page-foot">{t("footer")}</footer>;
}
