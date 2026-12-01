import { Fragment, type ReactNode } from "react";
import { useTranslation } from "react-i18next";
import { useApi } from "@/lib/useApi";

/** Short message shown instead of a blank page when an API call failed. */
export function ApiError() {
  const { t } = useTranslation();
  return <main><p className="guard" role="alert">{t("shell.apiError")}</p></main>;
}

/** Grey placeholder of a page (title, KPI tiles, a card) while the data loads; announced to screen readers as busy. */
export function ApiSkeleton() {
  const { t } = useTranslation();
  return (
    <main className="skel" aria-busy="true" data-testid="skeleton">
      <span className="sr-only" role="status">{t("shell.loading")}</span>
      <div aria-hidden="true">
        <span className="skel-line eyebrow" />
        <span className="skel-line title" />
        <span className="skel-line" />
        <span className="skel-line short" />
        <div className="skel-tiles">{[0, 1, 2, 3].map((i) => <span key={i} className="skel-block" />)}</div>
        <span className="skel-block tall" />
      </div>
    </main>
  );
}

/**
 * Loads a screen's data from the API, shows a skeleton while loading and an error message when the call fails.
 * The children are remounted after the demo data was reset, so local state restarts from the seed.
 */
export function ApiScreen<T>({ load, children }: { load: () => Promise<T>; children: (data: T) => ReactNode }) {
  const { data, error, rev } = useApi(load);
  if (error) return <ApiError />;
  if (data === null) return <ApiSkeleton />;
  return <Fragment key={rev}>{children(data)}</Fragment>;
}
