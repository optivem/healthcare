import { Fragment, type ReactNode } from "react";

const ISO_DATE = /\d{4}-\d{2}-\d{2}/g;

/**
 * Dates never wrap mid-date: a date shown on its own gets the `date` class (`white-space: nowrap`, src/styles/base.css);
 * a sentence with dates in it (translated text, record text) goes through `withDates`, which wraps every ISO date in that class.
 * The text itself is unchanged.
 */
export function withDates(text: string): ReactNode {
  const parts: ReactNode[] = [];
  let last = 0;
  for (const m of text.matchAll(ISO_DATE)) {
    const i = m.index ?? 0;
    if (i > last) parts.push(text.slice(last, i));
    parts.push(<span key={i} className="date">{m[0]}</span>);
    last = i + m[0].length;
  }
  if (last === 0) return text;
  if (last < text.length) parts.push(text.slice(last));
  return <Fragment>{parts}</Fragment>;
}
