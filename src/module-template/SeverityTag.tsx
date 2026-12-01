import { useTranslation } from "react-i18next";
import { Info, OctagonAlert, TriangleAlert } from "lucide-react";
import type { Severity } from "@/domain/types";

const ICON = { info: Info, warning: TriangleAlert, urgent: OctagonAlert } as const;
const TONE = { info: "info", warning: "warn", urgent: "bad" } as const;

/** A flag's or rule's severity (REQ-RULE-5): an icon and the word, never colour alone. Strings: `common:severity.<s>`. */
export function SeverityTag({ severity, testId = "severity" }: { severity: Severity; testId?: string }) {
  const { t } = useTranslation();
  const Icon = ICON[severity];
  return (
    <span className={`tag sev ${TONE[severity]}`} data-testid={testId} data-severity={severity}>
      <Icon aria-hidden="true" />{t(`severity.${severity}`)}
    </span>
  );
}
