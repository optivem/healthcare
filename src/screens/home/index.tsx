import { Link } from "react-router-dom";
import { useTranslation } from "react-i18next";
import { AREA_ICONS, MODULES } from "@/registry/modules";
import { PageHead } from "@/module-template/PageHead";
import { ResponsibleAiNote } from "@/module-template/ResponsibleAiNote";
import { useRole } from "@/lib/useRole";

/** Home: the modules the current role may open, grouped by area. */
export default function HomeScreen() {
  const { t } = useTranslation("home");
  const common = useTranslation().t;
  const { role } = useRole();
  const areas = (["clinic", "patient", "about"] as const).map((a) => ({ area: a, modules: MODULES.filter((m) => m.area === a && m.roles.includes(role)) })).filter((g) => g.modules.length);
  return (
    <>
      <main>
        <PageHead slug="home" lead={t("lead")} />
        <ResponsibleAiNote>{t("guard")}</ResponsibleAiNote>
        {areas.map(({ area, modules }) => {
          const Icon = AREA_ICONS[area];
          return (
            <section key={area} className="tile-group">
              <h2><Icon aria-hidden="true" />{common(`areas.${area}`)}</h2>
              <div className="tiles">
                {modules.map((m) => (
                  <Link key={m.slug} to={`/${m.slug}`} className="tile" data-module={m.slug}>
                    <span className="hm-ico"><m.icon aria-hidden="true" /></span>
                    <span className="tile-text"><b>{common(`modules.${m.slug}`)}</b><small>{t(`desc.${m.slug}`)}</small></span>
                  </Link>
                ))}
              </div>
            </section>
          );
        })}
      </main>
      <footer className="page-foot">{common("footer")}</footer>
    </>
  );
}
