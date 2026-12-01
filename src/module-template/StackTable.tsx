import type { HTMLAttributes, ReactNode } from "react";
import { Link } from "react-router-dom";
import { useTranslation } from "react-i18next";
import { ChevronRight, type LucideIcon } from "lucide-react";

export type StackRole = "party" | "amount" | "status" | "date" | "note" | "act";

export interface StackColumn {
  label: string;
  /** Role in the phone card layout (below 480px): party first, amount and status/date on the next lines, a full-width note, actions last. */
  role?: StackRole;
  className?: string;
}

/** What leads a row (decorative, the name is in the party cell): a line icon, initials or a small thumbnail. */
export type StackLead = { icon: LucideIcon } | { initials: string } | { thumb: ReactNode };

export interface StackRow {
  key: string;
  cells: ReactNode[];
  /** Opt-in: a leading icon / initials / thumbnail. */
  lead?: StackLead;
  /** Opt-in: the row opens this route; a chevron link is added (on phones it covers the whole row). */
  to?: string;
  /** Accessible name of the chevron link (default "Open"); say what opens, e.g. the row's name. */
  openLabel?: string;
  className?: string;
  /** Extra attributes for the row, e.g. { "data-testid": "apply-luka", "data-late": "true" }. */
  attrs?: HTMLAttributes<HTMLTableRowElement> & Record<`data-${string}`, string | number | boolean | undefined>;
}

/** Initials of a name for a row lead: "Miloš Petrović" -> "MP", "Ana T." -> "AT". */
export const initialsOf = (name: string) =>
  name.split(/[\s.-]+/).filter(Boolean).slice(0, 2).map((w) => w[0]!.toLocaleUpperCase()).join("");

function Lead({ lead }: { lead: StackLead }) {
  if ("icon" in lead) return <span className="st-ava" aria-hidden="true"><lead.icon /></span>;
  if ("initials" in lead) return <span className="st-ava" aria-hidden="true">{lead.initials}</span>;
  return <span className="st-ava thumb" aria-hidden="true">{lead.thumb}</span>;
}

/**
 * Table that turns into one card per row on phones; columns without a role go into a "More details" disclosure.
 * `footer` is a totals row: one cell per column (null leaves it empty); on phones it stays one card.
 * Rich rows (opt-in per row): `lead`, `to` / `openLabel`. A table with them puts the status chip on the right on phones.
 * `layout="list"` keeps the stacked rows at every width (for a list inside a narrow card).
 */
export function StackTable({ columns, rows, className = "", footer, layout = "table" }: { columns: StackColumn[]; rows: StackRow[]; className?: string; footer?: ReactNode[]; layout?: "table" | "list" }) {
  const { t } = useTranslation();
  const more = columns.map((c, i) => ({ c, i })).filter(({ c }) => !c.role);
  const hasLead = rows.some((r) => r.lead);
  const hasNav = rows.some((r) => r.to);
  const cls = ["stack-table", hasLead || hasNav ? "st-rich" : "", hasLead ? "st-lead" : "", hasNav ? "st-nav" : "", layout === "list" ? "st-list" : "", className].filter(Boolean).join(" ");
  const cellCls = (c: StackColumn) => [c.role ? `st-${c.role}` : "st-more", c.className].filter(Boolean).join(" ");
  return (
    <table className={cls}>
      <thead>
        <tr>
          {hasLead && <td className="st-lead" />}
          {columns.map((c, i) => <th key={i} className={c.className}>{c.label}</th>)}
          {hasNav && <th className="st-open"><span className="sr-only">{t("template.open")}</span></th>}
        </tr>
      </thead>
      <tbody>
        {rows.map((r) => (
          <tr key={r.key} className={r.className} {...r.attrs}>
            {hasLead && <td className="st-lead">{r.lead && <Lead lead={r.lead} />}</td>}
            {r.cells.map((cell, i) => <td key={i} data-label={columns[i].label} className={cellCls(columns[i])}>{cell}</td>)}
            {more.length > 0 && (
              <td className="st-more-cell">
                <details><summary>{t("template.moreDetails")}</summary>
                  <dl>{more.map(({ c, i }) => <div key={i} className="contents"><dt>{c.label}</dt><dd>{r.cells[i]}</dd></div>)}</dl>
                </details>
              </td>
            )}
            {hasNav && (
              <td className="st-open">
                {r.to && <Link to={r.to} className="st-open-link" aria-label={r.openLabel ?? t("template.open")}><ChevronRight aria-hidden="true" /></Link>}
              </td>
            )}
          </tr>
        ))}
      </tbody>
      {footer && (
        <tfoot>
          <tr>
            {hasLead && <td className="st-lead" />}
            {footer.map((cell, i) => <td key={i} data-label={columns[i].label} className={cellCls(columns[i])}>{cell}</td>)}
            {hasNav && <td className="st-open" />}
          </tr>
        </tfoot>
      )}
    </table>
  );
}
