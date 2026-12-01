// Screens are discovered, not registered: every src/screens/<screen>/index.tsx is a route.
// "home" is the root; every other folder name is its URL (/report, /hours, ...), with sub-pages below it (/report/help).
import type { ComponentType } from "react";

type Loader = () => Promise<{ default: ComponentType }>;

const files = import.meta.glob<{ default: ComponentType }>("./screens/*/index.tsx");

export const screens: { slug: string; path: string; load: Loader }[] = Object.entries(files).map(([file, load]) => {
  const slug = /screens\/([^/]+)\/index\.tsx$/.exec(file)![1];
  return { slug, path: slug === "home" ? "/" : `/${slug}/*`, load };
});

export const screenSlugs = screens.map((s) => s.slug);
