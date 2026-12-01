import { PlannedScreen } from "@/components/PlannedScreen";
import { moduleRoutes } from "@/module-template/moduleRoutes";

// Placeholder: the screen is built in a later step. Test ids to render are listed at the top of tests/acceptance/*.spec.ts.
export default function RequirementsScreen() {
  return moduleRoutes("requirements", <PlannedScreen slug="requirements" plan={["list", "gaps"]} />);
}
