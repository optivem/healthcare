// Locale-aware numbers and dates for every figure on screen.
import { useTranslation } from "react-i18next";
import { localeOf } from "@/i18n";

const cache = new Map<string, Intl.NumberFormat>();
const nf = (locale: string, min: number, max: number) => {
  const k = `${locale}|${min}|${max}`;
  let f = cache.get(k);
  if (!f) { f = new Intl.NumberFormat(locale, { minimumFractionDigits: min, maximumFractionDigits: max }); cache.set(k, f); }
  return f;
};

/** Whole numbers and counts. */
export const formatInt = (n: number, locale: string) => nf(locale, 0, 0).format(n);
/** A measured value with its unit: 7.8 mIU/L, 13.1 pmol/L. One decimal by default. */
export const formatUnit = (n: number, unit: string, locale: string, digits = 1) => `${nf(locale, digits, digits).format(n)} ${unit}`;

/** The formatters bound to the active language. Dates stay ISO (`2026-12-01`) in every language so they read the same everywhere. */
export function useFormat() {
  const { i18n } = useTranslation();
  const locale = localeOf(i18n.language);
  return {
    locale,
    int: (n: number) => formatInt(n, locale),
    unit: (n: number, unit: string, digits?: number) => formatUnit(n, unit, locale, digits),
  };
}
