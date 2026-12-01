import { Suspense, useEffect, useState } from "react";
import { Link, Outlet, useLocation } from "react-router-dom";
import { useTranslation } from "react-i18next";
import { Menu, X } from "lucide-react";
import { Dialog, DialogClose, DialogContent, DialogTitle } from "@/components/ui/dialog";
import { applyTheme, saveTheme, type Theme } from "@/lib/prefs";
import { RoleProvider, useRole } from "@/lib/useRole";
import { resetDemoData } from "@/lib/api";
import { AREAS, AREA_ICONS, HOME_ICON, MODULES, type Area } from "@/registry/modules";
import { Nav } from "./Nav";
import { Toggles } from "./Toggles";
import { RolePicker } from "./RolePicker";

function Brand() {
  const { t } = useTranslation();
  return (
    <Link to="/" className="brand">
      <span className="brand-mark" aria-hidden="true" />
      <span className="brand-name brand-full">{t("company")}</span>
      <span className="brand-name brand-short" aria-hidden="true">{t("companyShort")}</span>
    </Link>
  );
}

/**
 * App shell: top bar + menu drawer on phones; from 900px a left sidebar with the navigation and a slim bar at the top right of the
 * content with the role picker and the language / theme switch. The role is shared through RoleProvider.
 */
export function Shell({ initialTheme }: { initialTheme: Theme }) {
  return <RoleProvider><ShellInner initialTheme={initialTheme} /></RoleProvider>;
}

function ShellInner({ initialTheme }: { initialTheme: Theme }) {
  const { role } = useRole();
  const { t } = useTranslation();
  const [theme, setThemeState] = useState<Theme>(initialTheme);
  const [open, setOpen] = useState(false);
  const [focusArea, setFocusArea] = useState<Area | undefined>();
  const { pathname } = useLocation();

  const setTheme = (next: Theme) => {
    saveTheme(next);
    applyTheme(next);
    setThemeState(next);
  };

  useEffect(() => setOpen(false), [pathname]);

  const slug = pathname.split("/")[1] ?? "";
  const currentArea = MODULES.find((m) => m.slug === slug)?.area;
  const onHome = pathname === "/";

  return (
    <div className="shell">
      <header className="topbar">
        <Dialog open={open} onOpenChange={setOpen}>
          <button
            type="button"
            className="icon-btn"
            aria-label={t("shell.menu")}
            aria-expanded={open}
            onClick={() => { setFocusArea(undefined); setOpen(true); }}
            data-testid="menu-button"
          >
            <Menu aria-hidden="true" />
          </button>
          <DialogContent className="drawer" overlayClassName="drawer-backdrop" aria-describedby={undefined}>
            <div className="drawer-head">
              <DialogTitle className="brand-name">{t("company")}</DialogTitle>
              <DialogClose className="icon-btn" aria-label={t("shell.closeMenu")}><X aria-hidden="true" /></DialogClose>
            </div>
            <Nav onNavigate={() => setOpen(false)} focusArea={focusArea} />
          </DialogContent>
        </Dialog>
        <Brand />
        <RolePicker variant="compact" />
        <Toggles theme={theme} setTheme={setTheme} />
      </header>

      <aside className="sidebar">
        <div className="sidebar-brand"><Brand /></div>
        <Nav />
      </aside>

      <div className="content">
        <div className="deskbar" data-testid="deskbar">
          <RolePicker variant="full" />
          <Toggles theme={theme} setTheme={setTheme} />
        </div>
        <Suspense fallback={null}><Outlet /></Suspense>
        <div className="reset-row">
          <button type="button" className="btn ghost" data-testid="reset-demo" onClick={() => void resetDemoData()}>{t("shell.reset")}</button>
        </div>
      </div>

      <nav className="bottombar" aria-label={t("shell.areas")} data-testid="bottombar">
        <Link to="/" className="bb-tab" aria-current={onHome ? "page" : undefined} data-testid="bb-home">
          <HOME_ICON aria-hidden="true" /><span>{t("shell.home")}</span>
        </Link>
        {AREAS.filter((a) => MODULES.some((m) => m.area === a && m.roles.includes(role))).map((a) => {
          const Icon = AREA_ICONS[a];
          return (
            <button
              key={a}
              type="button"
              className="bb-tab"
              aria-current={currentArea === a ? "true" : undefined}
              data-testid={`bb-${a}`}
              onClick={() => { setFocusArea(a); setOpen(true); }}
            >
              <Icon aria-hidden="true" /><span>{t(`areas.${a}`)}</span>
            </button>
          );
        })}
      </nav>
    </div>
  );
}
