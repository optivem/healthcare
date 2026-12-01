// Inline SVG drawings: the TSH / free T4 trend with the reference band, and the invented ultrasound schematic. Tokens only, so light and dark both work.
import { useTranslation } from "react-i18next";
import { REFERENCE_RANGE } from "@/domain/constants";
import type { Lab, Scan } from "@/domain/types";
import { langOf } from "@/i18n";

const W = 320, H = 140, L = 36, R = 12, TOP = 22, B = 24;
const ms = (d: string) => Date.parse(`${d}T00:00:00Z`);

interface SeriesProps { name: string; unit: string; points: { date: string; value: number }[]; min: number; max: number; ariaLabel: string; band: string; digits: number }

function Series({ name, unit, points, min, max, ariaLabel, band, digits }: SeriesProps) {
  const vals = points.map((p) => p.value);
  const lo = Math.min(min, ...vals), hi = Math.max(max, ...vals);
  const pad = (hi - lo) * 0.12 || 1;
  const y = (v: number) => TOP + (1 - (v - (lo - pad)) / (hi - lo + 2 * pad)) * (H - TOP - B);
  const t0 = ms(points[0].date), t1 = ms(points.at(-1)!.date);
  const x = (d: string) => (t1 === t0 ? (L + W - R) / 2 : L + ((ms(d) - t0) / (t1 - t0)) * (W - L - R));
  const path = points.map((p) => `${x(p.date)},${y(p.value)}`).join(" ");
  return (
    <svg className="chart" viewBox={`0 0 ${W} ${H}`} role="img" aria-label={ariaLabel}>
      <text x={L} y={13} fontSize="11" fontWeight="700" fill="var(--t-ink)">{name} ({unit})</text>
      <rect x={L} y={y(max)} width={W - L - R} height={y(min) - y(max)} fill="var(--t-success-bg)" stroke="var(--t-success)" strokeDasharray="4 3" strokeWidth="1" />
      <text x={L - 4} y={y(max) + 4} fontSize="10" textAnchor="end" fill="var(--t-muted)">{max}</text>
      <text x={L - 4} y={y(min) + 4} fontSize="10" textAnchor="end" fill="var(--t-muted)">{min}</text>
      <text x={W - R - 3} y={y(max) - 3} fontSize="9" textAnchor="end" fill="var(--t-success)">{band}</text>
      {points.length > 1 && <polyline points={path} fill="none" stroke="var(--t-primary)" strokeWidth="2" />}
      {points.map((p) => {
        const out = p.value < min || p.value > max;
        return (
          <g key={p.date + p.value}>
            {out
              ? <rect x={x(p.date) - 4.5} y={y(p.value) - 4.5} width="9" height="9" transform={`rotate(45 ${x(p.date)} ${y(p.value)})`} fill="var(--t-warn)" stroke="var(--t-ink)" strokeWidth="1" />
              : <circle cx={x(p.date)} cy={y(p.value)} r="4" fill="var(--t-surface)" stroke="var(--t-primary)" strokeWidth="2" />}
            <text x={x(p.date)} y={y(p.value) - 8} fontSize="10" textAnchor="middle" fill="var(--t-ink)">{p.value.toFixed(digits)}</text>
          </g>
        );
      })}
      <text x={L} y={H - 6} fontSize="10" fill="var(--t-muted)">{points[0].date}</text>
      {points.length > 1 && <text x={W - R} y={H - 6} fontSize="10" textAnchor="end" fill="var(--t-muted)">{points.at(-1)!.date}</text>}
    </svg>
  );
}

/** TSH and free T4 over time, oldest to newest, each with its reference band drawn. */
export function LabTrend({ labs }: { labs: Lab[] }) {
  const { t } = useTranslation("patients");
  const sorted = [...labs].sort((a, b) => a.date.localeCompare(b.date));
  const { tsh, ft4 } = REFERENCE_RANGE;
  return (
    <div className="lab-trend" data-testid="lab-trend">
      <Series name={t("labs.tsh")} unit={tsh.unit} min={tsh.min} max={tsh.max} digits={1} band={t("labs.band")}
        ariaLabel={t("labs.trend", { name: t("labs.tsh") })} points={sorted.map((l) => ({ date: l.date, value: l.tsh }))} />
      <Series name={t("labs.ft4")} unit={ft4.unit} min={ft4.min} max={ft4.max} digits={1} band={t("labs.band")}
        ariaLabel={t("labs.trend", { name: t("labs.ft4") })} points={sorted.map((l) => ({ date: l.date, value: l.ft4 }))} />
    </div>
  );
}

/** An invented ultrasound schematic: the two thyroid lobes, the windpipe and each nodule drawn to size, with its findings. */
export function ScanImage({ scan }: { scan: Scan }) {
  const { t, i18n } = useTranslation("patients");
  const findings = scan.findings[langOf(i18n.language)];
  const spots = [{ x: 78, y: 92 }, { x: 162, y: 96 }, { x: 120, y: 74 }];
  return (
    <svg className="scan-img" viewBox="0 0 240 170" role="img" aria-label={t("scans.image", { findings })} data-testid="scan-image">
      <rect width="240" height="170" rx="8" fill="var(--t-chrome)" />
      <path d="M120 6 L 228 150 Q 120 176 12 150 Z" fill="var(--t-chrome-active)" opacity=".55" />
      <ellipse cx="78" cy="94" rx="40" ry="28" fill="var(--t-chrome-muted)" opacity=".55" />
      <ellipse cx="162" cy="96" rx="40" ry="28" fill="var(--t-chrome-muted)" opacity=".55" />
      <rect x="104" y="82" width="32" height="18" rx="6" fill="var(--t-chrome-muted)" opacity=".55" />
      <circle cx="120" cy="124" r="10" fill="var(--t-chrome)" stroke="var(--t-chrome-muted)" strokeWidth="2" />
      {scan.nodules.map((n, i) => {
        const s = spots[i % spots.length];
        return (
          <g key={i}>
            <circle cx={s.x} cy={s.y} r={Math.max(5, n.sizeMm * 1.2)} fill="none" stroke="var(--t-accent)" strokeWidth="2.5" strokeDasharray="5 3" />
            <text x={s.x} y={s.y + Math.max(5, n.sizeMm * 1.2) + 13} fontSize="11" textAnchor="middle" fill="var(--t-chrome-ink)">{t("scans.nodule", { mm: n.sizeMm, n: n.tirads })}</text>
          </g>
        );
      })}
      {scan.nodules.length === 0 && <text x="120" y="150" fontSize="11" textAnchor="middle" fill="var(--t-chrome-ink)">{findings}</text>}
    </svg>
  );
}
