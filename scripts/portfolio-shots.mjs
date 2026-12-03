// Portfolio screenshots: per role, light theme, 500px wide, full page, EN and SR.
// Usage: npm run portfolio-shots [-- <baseUrl>]   (default: local preview at http://localhost:4173)
// Output: docs/portfolio/<lang>/<nn>-<role>-<name>.png
import { chromium } from "@playwright/test";
import { mkdirSync } from "node:fs";

const base = process.argv[2] ?? "http://localhost:4173";
// [role, patient, path, name, optional selector to click before the shot]
const SHOTS = [
  ["clinician", "p4", "/", "home"],
  ["clinician", "p4", "/patients", "patient-list"],
  ["clinician", "p4", "/patients/p4", "record-flags-ai-draft"],
  ["clinician", "p4", "/patients/p5", "record-labs-trend"],
  ["clinician", "p4", "/patients/p3", "record-ultrasound"],
  ["clinician", "p4", "/rules", "versioned-rules"],
  ["clinician", "p4", "/audit", "audit-trail"],
  ["clinician", "p4", "/lab-import", "lab-import-preview", "[data-testid=import-sample]"],
  ["clinician", "p4", "/requirements", "requirements-traceability"],
  ["patient", "p7", "/my-pathway", "my-pathway-stable"],
  ["patient", "p3", "/my-pathway", "my-pathway-in-progress"],
];

const browser = await chromium.launch();
for (const lang of ["en", "sr"]) {
  const dir = `docs/portfolio/${lang}`;
  mkdirSync(dir, { recursive: true });
  for (const [i, [role, patient, path, name, click]] of SHOTS.entries()) {
    const ctx = await browser.newContext({ viewport: { width: 500, height: 900 }, deviceScaleFactor: 2, colorScheme: "light" });
    const page = await ctx.newPage();
    await page.goto(`${base}${path}?lang=${lang}&theme=light&role=${role}&patient=${patient}`, { waitUntil: "networkidle" });
    // Full-page shots: fixed phone bars would land mid-image, so hide the bottom bar and keep sticky actions in place.
    await page.addStyleTag({ content: ".bottombar{display:none!important}.shell{padding-bottom:0!important;--bottombar-h:0px!important}.sticky-action.on{position:static!important}" });
    // Optional click before the shot (e.g. load the sample lab file so the import preview shows).
    if (click) await page.click(click);
    await page.waitForTimeout(500);
    const file = `${dir}/${String(i + 1).padStart(2, "0")}-${role}-${name}.png`;
    await page.screenshot({ path: file, fullPage: true });
    console.log(file);
    await ctx.close();
  }
}
await browser.close();
