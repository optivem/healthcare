import { useEffect } from "react";
import { useTranslation } from "react-i18next";

/** Sets the browser tab title to "<page> · <company>". */
export function usePageTitle(title: string) {
  const { t } = useTranslation();
  const company = t("company");
  useEffect(() => {
    document.title = `${title} · ${company}`;
  }, [title, company]);
}
