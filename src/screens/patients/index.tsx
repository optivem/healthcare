import { AccessDenied } from "@/components/AccessDenied";
import { moduleRoutes } from "@/module-template/moduleRoutes";
import { useRole } from "@/lib/useRole";
import "./style.css";
import { PatientList } from "./List";
import { PatientRecord } from "./Record";

/** /patients is the patient list, /patients/:id the patient record. A patient is refused before any data is loaded. */
export default function PatientsScreen() {
  const { role } = useRole();
  if (role !== "clinician") return <AccessDenied slug="patients" />;
  return moduleRoutes("patients", <PatientList />, { ":id": <PatientRecord /> });
}
