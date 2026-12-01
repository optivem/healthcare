import { useTranslation } from "react-i18next";
import { LANGS, setLang, langOf } from "@/i18n";
import type { Theme } from "@/lib/prefs";

/** Language (EN / SR, Latin codes) and light/dark switch, in the top bar and the sidebar footer. Both choices are saved. */
export function Toggles({ theme, setTheme }: { theme: Theme; setTheme: (t: Theme) => void }) {
  const { t, i18n } = useTranslation();
  const lang = langOf(i18n.language);
  return (
    <div className="toggles">
      <div className="segmented" role="group" aria-label={t("shell.language")}>
        {LANGS.map((l) => (
          <button key={l} type="button" aria-pressed={lang === l} onClick={() => setLang(l)} data-testid={`lang-${l}`}>{l.toUpperCase()}</button>
        ))}
      </div>
      <button
        type="button"
        className="icon-btn"
        data-testid="theme-toggle"
        aria-label={`${t("shell.theme")}: ${theme === "dark" ? t("shell.dark") : t("shell.light")}`}
        onClick={() => setTheme(theme === "dark" ? "light" : "dark")}
      >
        {theme === "dark" ? "☾" : "☀"}
      </button>
    </div>
  );
}
