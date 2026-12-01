import { useLayoutEffect, useRef, useState, type ReactNode } from "react";
import { useTranslation } from "react-i18next";
import { AREA_ICONS, MODULES } from "@/registry/modules";
import { usePageTitle } from "@/lib/usePageTitle";

/**
 * The page header of a screen: its area as an eyebrow, the module title as the page's one <h1>, a lead and optional actions. Below 900px the lead shows one line with a More/Less toggle.
 * The title comes from `common:modules.<slug>`, the same words as the sidebar; it also sets the browser tab title.
 * A detail page passes its own `title` (e.g. the patient's name) and a `crumb` back to the list, shown after the area in the eyebrow.
 */
export function PageHead({ slug, lead, actions, title: own, crumb }: { slug: string; lead?: ReactNode; actions?: ReactNode; title?: string; crumb?: ReactNode }) {
  const { t } = useTranslation();
  const moduleTitle = t(`modules.${slug}`);
  const title = own ?? moduleTitle;
  const area = MODULES.find((m) => m.slug === slug)?.area;
  const [open, setOpen] = useState(false);
  // The toggle only appears when the one-line lead is actually cut off.
  const leadRef = useRef<HTMLParagraphElement>(null);
  const [clipped, setClipped] = useState(false);
  useLayoutEffect(() => {
    const el = leadRef.current;
    if (!el || open) return;
    const check = () => setClipped(el.scrollHeight > el.clientHeight + 1);
    check();
    const ro = new ResizeObserver(check);
    ro.observe(el);
    return () => ro.disconnect();
  }, [open, lead]);
  usePageTitle(own ? `${own} · ${moduleTitle}` : title);
  return (
    <header className="page-head">
      <div className="page-head-text">
        {area && (() => { const Icon = AREA_ICONS[area]; return <div className="eyebrow"><Icon className="eyebrow-icon" aria-hidden="true" />{t(`areas.${area}`)}{crumb && <><span aria-hidden="true">›</span><span className="crumb">{crumb}</span></>}</div>; })()}
        <h1>{title}</h1>
        {lead && (
          <div className={`lead-wrap${open ? " open" : ""}`}>
            <p className="lead" ref={leadRef}>{lead}</p>
            {(clipped || open) && <button type="button" className="lead-toggle" aria-expanded={open} onClick={() => setOpen(!open)}>
              {t(open ? "leadLess" : "leadMore")}
            </button>}
          </div>
        )}
      </div>
      {actions && <div className="page-head-actions">{actions}</div>}
    </header>
  );
}
