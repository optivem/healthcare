import type { ReactNode } from "react";

/** A comparison under the value: "▲ 12% vs plan". `good` says whether the change is good news (colours the arrow and figure). */
export interface KpiDelta { value: ReactNode; vs: string; good?: boolean; dir?: "up" | "down" }

export interface Kpi {
  label: string;
  value: ReactNode;
  /** Unit next to the value (€, h, Ω, ms, days). */
  unit?: string;
  delta?: KpiDelta;
  /** Without a delta the tone shows as a thin top edge; with one it colours the comparison. The big number stays in ink. */
  tone?: "good" | "warn" | "ai";
}

/** KPI tiles: label above, value with its unit, an optional comparison. */
export function KpiTiles({ items }: { items: Kpi[] }) {
  return (
    <div className="kpis">
      {items.map((k) => (
        <div key={k.label} className={`kpi ${k.tone ?? ""}`}>
          <span>{k.value}{k.unit && <span className="kpi-unit">{k.unit}</span>}</span>
          <small>{k.label}</small>
          {k.delta && (
            <p className="kpi-delta">
              <b className={k.delta.good === undefined ? undefined : k.delta.good ? "good" : "bad"}>
                {k.delta.dir && <span aria-hidden="true">{k.delta.dir === "up" ? "▲ " : "▼ "}</span>}{k.delta.value}
              </b>{" "}{k.delta.vs}
            </p>
          )}
        </div>
      ))}
    </div>
  );
}
