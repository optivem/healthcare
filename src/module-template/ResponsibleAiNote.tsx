import type { ReactNode } from "react";

/** The "responsible AI" note at the top of a screen: the AI suggests, a person decides. */
export function ResponsibleAiNote({ children, small, className = "" }: { children: ReactNode; small?: boolean; className?: string }) {
  return <div className={`guard ${small ? "small" : ""} ${className}`.trim()}>{children}</div>;
}
