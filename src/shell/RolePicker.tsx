import { useTranslation } from "react-i18next";
import { langOf } from "@/i18n";
import { PICKER_PATIENTS, ROLES, isPatientId, isRole } from "@/lib/roles";
import { useRole } from "@/lib/useRole";

/** The phone top bar shows the first name only, in full (the full name is in the drawer and on the page). */
const firstName = (name: string) => name.split(/\s+/)[0] ?? name;
const initials = (name: string) => name.split(/[\s.]+/).filter(Boolean).slice(-2).map((w) => w[0] ?? "").join("").replace(/[^\p{L}]/gu, "");

/**
 * Who is using the app: the clinician or a patient (then a second select picks which of the invented patients). Native selects, so phones get their own picker.
 * `compact` (phone top bar): a 44px badge with the person's initials, the role select laid over it, the patient select (first names) next to it.
 * `full` (desktop bar, from 900px): the badge next to visible selects.
 * Test ids: `role-select-top|side`, `patient-select-top|side`.
 */
export function RolePicker({ variant }: { variant: "compact" | "full" }) {
  const { t, i18n } = useTranslation();
  const lang = langOf(i18n.language);
  const { role, setRole, person, label, patientId, setPatientId } = useRole();
  const current = t("role.current", { person, role: label });
  const suffix = variant === "compact" ? "top" : "side";
  const select = (
    <select
      value={role}
      onChange={(e) => { if (isRole(e.target.value)) setRole(e.target.value); }}
      aria-label={variant === "compact" ? current : undefined}
      data-testid={`role-select-${suffix}`}
    >
      {ROLES.map((r) => <option key={r.id} value={r.id}>{r.id === "clinician" ? t("role.option", { person: r.person[lang], role: r.label[lang] }) : r.label[lang]}</option>)}
    </select>
  );
  const patientSelect = role === "patient" && (
    <select
      className="patient-select"
      value={patientId}
      onChange={(e) => { if (isPatientId(e.target.value)) setPatientId(e.target.value); }}
      aria-label={t("role.pickPatient")}
      data-testid={`patient-select-${suffix}`}
    >
      {PICKER_PATIENTS.map((p) => <option key={p.id} value={p.id}>{variant === "compact" ? firstName(p.name[lang]) : p.name[lang]}</option>)}
    </select>
  );
  if (variant === "compact") {
    return (
      <span className="role-group">
        <label className="role-pick compact" title={current} data-current-role={role}>
          <span className="role-badge" aria-hidden="true">{initials(person)}</span>
          {select}
        </label>
        {patientSelect}
      </span>
    );
  }
  return (
    <span className="role-group">
      <label className="role-pick full" title={t("role.pick")} data-current-role={role}>
        <span className="role-badge" aria-hidden="true">{initials(person)}</span>
        <span className="sr-only">{t("role.pick")}</span>
        {select}
      </label>
      {patientSelect}
    </span>
  );
}
