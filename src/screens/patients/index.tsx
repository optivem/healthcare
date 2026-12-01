import { PlannedScreen } from "@/components/PlannedScreen";
import { moduleRoutes } from "@/module-template/moduleRoutes";

// Builder: /patients is the patient list, /patients/:id the patient record. Both are placeholders for now.
// Test ids to render are listed at the top of tests/acceptance/*.spec.ts.
const plan = ["list", "record", "flags", "advance", "summary"] as const;

export default function PatientsScreen() {
  return moduleRoutes("patients", <PlannedScreen slug="patients" plan={plan} />, { ":id": <PlannedScreen slug="patients" plan={plan} /> });
}
