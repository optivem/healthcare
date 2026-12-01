import i18n from "i18next";
import { initReactI18next } from "react-i18next";
import { applyLang, initialPrefs, saveLang, type Lang } from "@/lib/prefs";

export type { Lang } from "@/lib/prefs";
export const LANGS: Lang[] = ["en", "sr"]; // the order of the switcher
const isLang = (v: unknown): v is Lang => LANGS.includes(v as Lang);

// Namespaces are discovered, so adding a screen needs no edit here:
//   src/locales/<ns>/{en,sr}.json             shared namespaces (common)
//   src/screens/<screen>/i18n/{en,sr}.json    one namespace per screen, named after its folder
const resources: Record<string, Record<string, Record<string, unknown>>> = { en: {}, sr: {} };
const add = (files: Record<string, unknown>, re: RegExp) => {
  for (const [path, mod] of Object.entries(files)) {
    const m = re.exec(path);
    if (m) resources[m[2]][m[1]] = (mod as { default: Record<string, unknown> }).default;
  }
};
add(import.meta.glob("../locales/*/*.json", { eager: true }), /locales\/([^/]+)\/(en|sr)\.json$/);
add(import.meta.glob("../screens/*/i18n/*.json", { eager: true }), /screens\/([^/]+)\/i18n\/(en|sr)\.json$/);

/** Language and theme: ?lang= / ?theme= win over localStorage (see src/lib/prefs.ts). */
export const prefs = initialPrefs();

i18n.use(initReactI18next);
void i18n.init({
  resources,
  lng: prefs.lang,
  fallbackLng: "en",
  defaultNS: "common",
  ns: ["common"],
  interpolation: { escapeValue: false },
  returnNull: false,
});

applyLang(prefs.lang);
i18n.on("languageChanged", (lng) => { if (isLang(lng)) applyLang(lng); });

export function setLang(lng: Lang) {
  saveLang(lng);
  void i18n.changeLanguage(lng);
}

/** Locale for number and date formatting. */
const LOCALE: Record<Lang, string> = { en: "en-GB", sr: "sr-Cyrl-RS" };
export const localeOf = (lng: string) => (isLang(lng) ? LOCALE[lng] : LOCALE.en);
/** The active language as a Lang (English for anything unknown). */
export const langOf = (lng: string): Lang => (isLang(lng) ? lng : "en");

export default i18n;
