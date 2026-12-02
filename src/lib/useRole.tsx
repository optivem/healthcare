// The role the demo is being used in (picked in the shell) and, for a patient, which sample patient they are.
import { createContext, useCallback, useContext, useMemo, useState, type ReactNode } from "react";
import { useTranslation } from "react-i18next";
import { langOf } from "@/i18n";
import type { Actor } from "@/domain/types";
import { DEFAULT_PATIENT, DEFAULT_ROLE, PICKER_PATIENTS, ROLES, initialPatient, initialRole, roleDef, savePatient, saveRole, type RoleId } from "./roles";

interface RoleState { role: RoleId; setRole: (id: RoleId) => void; patientId: string; setPatientId: (id: string) => void }

const RoleContext = createContext<RoleState | null>(null);

/** Holds the picked role and patient (localStorage, `?role=` and `?patient=`). Wraps the shell. */
export function RoleProvider({ children }: { children: ReactNode }) {
  const [role, setState] = useState<RoleId>(initialRole);
  const [patientId, setPatient] = useState<string>(initialPatient);
  const setRole = useCallback((id: RoleId) => { saveRole(id); setState(id); }, []);
  const setPatientId = useCallback((id: string) => { savePatient(id); setPatient(id); }, []);
  const value = useMemo(() => ({ role, setRole, patientId, setPatientId }), [role, setRole, patientId, setPatientId]);
  return <RoleContext.Provider value={value}>{children}</RoleContext.Provider>;
}

/**
 * The current role and who the viewer is.
 * - `role`: "clinician" | "patient"; `patientId`: the picked sample patient (meaningful when the role is patient).
 * - `person` / `label`: the invented person and role name in the active language (for a patient, the patient's own name).
 * - `who(actor)`: "Dr. Jelena Marković (Clinician)", "AI assistant", "System", "Lab import", for the audit trail and the record.
 */
export function useRole() {
  const ctx = useContext(RoleContext);
  const { t, i18n } = useTranslation();
  const lang = langOf(i18n.language);
  const role = ctx?.role ?? DEFAULT_ROLE;
  const patientId = ctx?.patientId ?? DEFAULT_PATIENT;
  const def = roleDef(role);
  const patientName = PICKER_PATIENTS.find((p) => p.id === patientId)?.name[lang] ?? def.person[lang];
  const person = role === "patient" ? patientName : def.person[lang];
  const who = (actor?: Actor | string): string | undefined => {
    if (actor === "clinician") return t("role.who", { person: roleDef("clinician").person[lang], role: roleDef("clinician").label[lang] });
    if (actor === "patient") return t("role.patient");
    if (actor === "ai") return t("role.ai");
    if (actor === "system") return t("role.system");
    if (actor === "lab-import") return t("role.labImport");
    return undefined;
  };
  return { role, setRole: ctx?.setRole ?? (() => {}), patientId, setPatientId: ctx?.setPatientId ?? (() => {}), person, label: def.label[lang], who, roles: ROLES };
}
