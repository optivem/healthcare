export type Source = "ai" | "auto" | "manual";

/** Where a line came from: an AI suggestion, an automatic rule or manual work. The label is always shown, colour is extra. */
export function SourceBadge({ source, label }: { source: Source; label: string }) {
  return <span className={`tag src-${source}`}>{label}</span>;
}
