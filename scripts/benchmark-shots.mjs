// Our own screens for the UI benchmark (docs/ui-benchmark.md): English, light, at 390px (phone) and 1280px (desktop), first screen only.
// Usage: npm run benchmark-shots [-- <baseUrl>]   (default: local preview at http://localhost:4173)
// A fifth entry scrolls that data-testid to the top first, so the shot shows it.
// Output: docs/ui-benchmark/<width>/<nn>-<name>.png
// Set PW_CHROMIUM to a Chromium binary when Playwright's own browser is not installed.
import { chromium } from "@playwright/test";
import { mkdirSync } from "node:fs";

const base = process.argv[2] ?? "http://localhost:4173";
const SHOTS = [
  ["clinician", "p4", "/patients", "patient-list"],
  ["clinician", "p4", "/patients/p4", "record-flags-ai-draft"],
  ["clinician", "p4", "/patients/p5", "record-labs-trend", "lab-trend"],
  ["clinician", "p4", "/rules", "versioned-rules"],
  ["clinician", "p4", "/audit", "audit-trail"],
  ["patient", "p3", "/my-pathway", "patient-my-pathway"],
];
const VIEWPORTS = [
  { width: 390, height: 844, deviceScaleFactor: 2 },
  { width: 1280, height: 800, deviceScaleFactor: 1 },
];

const browser = await chromium.launch(process.env.PW_CHROMIUM ? { executablePath: process.env.PW_CHROMIUM } : {});
for (const vp of VIEWPORTS) {
  const dir = `docs/ui-benchmark/${vp.width}`;
  mkdirSync(dir, { recursive: true });
  for (const [i, [role, patient, path, name, scrollTo]] of SHOTS.entries()) {
    const ctx = await browser.newContext({ viewport: { width: vp.width, height: vp.height }, deviceScaleFactor: vp.deviceScaleFactor, colorScheme: "light" });
    const page = await ctx.newPage();
    await page.goto(`${base}${path}?lang=en&theme=light&role=${role}&patient=${patient}`, { waitUntil: "networkidle" });
    if (scrollTo) await page.getByTestId(scrollTo).evaluate((el) => window.scrollTo(0, el.getBoundingClientRect().top + window.scrollY - 120));
    await page.waitForTimeout(500);
    const file = `${dir}/${String(i + 1).padStart(2, "0")}-${name}.png`;
    await page.screenshot({ path: file });
    console.log(file);
    await ctx.close();
  }
}
await browser.close();
