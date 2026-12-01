import type { CSSProperties } from "react";
import { useTranslation } from "react-i18next";

/** The one confidence scale: 90% and over is high, 70-89% medium, under 70% low. */
export type ConfidenceBand = "high" | "med" | "low";
export const confidenceBand = (c: number): ConfidenceBand => (c >= 90 ? "high" : c >= 70 ? "med" : "low");
const GLYPH = { high: "▲", med: "◆", low: "▼" } as const;

/** Confidence chip: colour + glyph + word, never colour alone. */
export function ConfidenceChip({ value }: { value: number }) {
  const { t } = useTranslation();
  const b = confidenceBand(value);
  return <span className={`band band-${b}`}><i aria-hidden="true">{GLYPH[b]}</i>{t(`template.band.${b}`)}</span>;
}

/** Bar plus "NN% confidence" under the chip, on the same scale as the chip. */
export function ConfidenceMeter({ value, label }: { value: number; label?: string }) {
  const { t } = useTranslation();
  const b = confidenceBand(value);
  return (
    <>
      <div className={`conf ${b === "med" ? "mid" : b}`}><span style={{ "--w": `${value}%` } as CSSProperties} /></div>
      <small>{label ?? t("template.confidence")} {value}%</small>
    </>
  );
}
