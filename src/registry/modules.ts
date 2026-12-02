// Every module of the app, once, grouped by area (sidebar and home follow this order).
// Titles live in src/locales/common/{en,sr}.json under modules.<slug>, area names under areas.<area>.
// Every module is a React screen served from src/screens/<slug>/ at the URL /<slug>; "home" is "/".
// `roles`: who sees the module in the navigation (a patient never sees the clinic area).
import { ClipboardList, House, FileSearch, FileUp, HeartPulse, Info, Route, Scale, Stethoscope, Users, type LucideIcon } from "lucide-react";

export type Area = "clinic" | "patient" | "about";

export interface ModuleEntry { slug: string; area: Area; icon: LucideIcon; roles: readonly ("clinician" | "patient")[] }

export const MODULES: readonly ModuleEntry[] = [
  { slug: "patients", area: "clinic", icon: Users, roles: ["clinician"] },
  { slug: "lab-import", area: "clinic", icon: FileUp, roles: ["clinician"] },
  { slug: "rules", area: "clinic", icon: Scale, roles: ["clinician"] },
  { slug: "audit", area: "clinic", icon: FileSearch, roles: ["clinician"] },
  { slug: "my-pathway", area: "patient", icon: Route, roles: ["patient"] },
  { slug: "requirements", area: "about", icon: ClipboardList, roles: ["clinician", "patient"] },
];

export const AREAS: readonly Area[] = ["clinic", "patient", "about"];

/** The icon of each area (sidebar group titles, drawer, bottom bar) and of the home page. */
export const AREA_ICONS: Record<Area, LucideIcon> = { clinic: Stethoscope, patient: HeartPulse, about: Info };
export const HOME_ICON: LucideIcon = House;
