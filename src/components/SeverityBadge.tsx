import { useTranslation } from "react-i18next";
import { Info, OctagonAlert, TriangleAlert } from "lucide-react";
import type { Severity } from "@/domain/types";

const ICON = { info: Info, warning: TriangleAlert, urgent: OctagonAlert } as const;

/** A flag's severity as an icon and a word, never colour alone (REQ-CW-6). */
export function SeverityBadge({ severity, testId = "flag-severity" }: { severity: Severity; testId?: string }) {
  const { t } = useTranslation();
  const Icon = ICON[severity];
  return (
    <span className={`sev sev-${severity}`} data-testid={testId} data-severity={severity}>
      <Icon aria-hidden="true" />{t(`severity.${severity}`)}
    </span>
  );
}
