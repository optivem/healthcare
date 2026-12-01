import type { ReactNode } from "react";
import { CircleCheck, Inbox, type LucideIcon } from "lucide-react";

/**
 * One empty / all-clear state: an icon, one sentence, the totals that were decided, the next action.
 * `pending` marks a screen or list that has nothing yet (neutral edge instead of the green all-clear).
 * `icon` is a lucide line icon (decorative); default: a check for all-clear, an empty tray for pending.
 * `action` is the one next step (a Button or Link); `compact` drops the card frame and the heading, for an empty list inside a card.
 */
export function EmptyState({ title, text, totals, action, pending, icon, compact }: { title: string; text?: ReactNode; totals?: { label: string; value: ReactNode }[]; action?: ReactNode; pending?: boolean; icon?: LucideIcon; compact?: boolean }) {
  const Icon = icon ?? (pending ? Inbox : CircleCheck);
  return (
    <div className={`done-card${pending ? " pending" : ""}${compact ? " compact" : ""}`} role="status">
      <span className="done-ico" aria-hidden="true"><Icon /></span>
      <div className="done-body">
        {compact ? <p className="done-title">{title}</p> : <h3>{title}</h3>}
        {text && <p>{text}</p>}
        {totals && totals.length > 0 && <ul className="done-totals">{totals.map((x) => <li key={x.label}>{x.label}: <b>{x.value}</b></li>)}</ul>}
        {action && <div className="done-next">{action}</div>}
      </div>
    </div>
  );
}
