import { PlannedScreen } from "@/components/PlannedScreen";
import { moduleRoutes } from "@/module-template/moduleRoutes";

// Placeholder: the screen is built in a later step. Test ids to render are listed at the top of tests/acceptance/*.spec.ts.
export default function AuditScreen() {
  return moduleRoutes("audit", <PlannedScreen slug="audit" plan={["trail", "filters"]} />);
}
