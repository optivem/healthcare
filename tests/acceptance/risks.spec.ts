// Acceptance tests of the risk register on the requirements page: REQ-RISK-1.
//
// TEST ID CONTRACT
// Requirements page, /requirements (clinician and patient):
//   risk-register        the hazards section
//   risk-disclaimer      says this is not a certification, only the shape of the evidence
//   hazard-item          one per hazard of docs/risks.md, in order; id = data-hazard = HAZ-n, data-severity = high | medium | low
//     hazard-severity    the severity as text
//     hazard-text        the hazard in the page's language
//     hazard-control     a link (44px) to a controlling requirement: href = #REQ-…, data-req, data-tests = its number of tests
//   requirement items    li[data-req] with id = REQ-…; req-hazards lists req-hazard links (data-hazard) to the hazards it controls
import fs from 'node:fs';
import path from 'node:path';
import { expect, test } from '@playwright/test';
import { asClinician } from './helpers';

/** The hazards as written in docs/risks.md: ID, severity, English and Serbian text, controlling requirements. */
const hazards = (() => {
  const list: { id: string; severity: string; text: string; sr: string; controls: string[] }[] = [];
  for (const line of fs.readFileSync(path.resolve(process.cwd(), 'docs/risks.md'), 'utf8').split(/\r?\n/)) {
    const h = /^-\s+\*\*(HAZ-\d+)\*\*\s+(.*)/.exec(line);
    if (h) { list.push({ id: h[1], severity: '', text: h[2].trim(), sr: '', controls: [] }); continue; }
    const sub = /^\s+-\s+(Severity|Controls|SR):\s*(.*)/.exec(line);
    const hz = list.at(-1);
    if (!sub || !hz) continue;
    if (sub[1] === 'Severity') hz.severity = sub[2].trim();
    else if (sub[1] === 'Controls') hz.controls = sub[2].split(',').map((x) => x.trim());
    else hz.sr = sub[2].trim();
  }
  return list;
})();

test('[REQ-RISK-1] the requirements page lists every hazard with its severity and the tested requirements that control it', async ({ page }) => {
  expect(hazards.length).toBeGreaterThanOrEqual(8);
  await asClinician(page, '/requirements');
  await expect(page.getByTestId('risk-disclaimer')).toContainText('This is not a certification');
  await expect(page.getByTestId('risk-disclaimer')).toContainText('shape of the evidence');
  const items = page.getByTestId('hazard-item');
  await expect(items).toHaveCount(hazards.length);
  for (const [i, hz] of hazards.entries()) {
    const item = items.nth(i);
    await expect(item).toHaveAttribute('data-hazard', hz.id);
    await expect(item).toHaveAttribute('data-severity', hz.severity);
    await expect(item.getByTestId('hazard-severity')).toHaveText(`Severity: ${hz.severity}`);
    await expect(item.getByTestId('hazard-text')).toHaveText(hz.text);
    const controls = item.getByTestId('hazard-control');
    await expect(controls).toHaveCount(hz.controls.length);
    for (const [k, id] of hz.controls.entries()) {
      await expect(controls.nth(k)).toHaveAttribute('data-req', id);
      await expect(controls.nth(k)).toHaveAttribute('href', `#${id}`);
      expect(Number(await controls.nth(k).getAttribute('data-tests'))).toBeGreaterThan(0);
      // The requirement names the hazard back.
      await expect(page.locator(`li[data-req="${id}"]`).getByTestId('req-hazard').and(page.locator(`[data-hazard="${hz.id}"]`))).toHaveCount(1);
    }
  }
});

test('[REQ-RISK-1] a controlling requirement link jumps to that requirement and its tests', async ({ page }) => {
  await asClinician(page, '/requirements');
  const hz = hazards.find((h) => h.controls.includes('REQ-PV-3'))!;
  await page.locator(`[data-testid="hazard-item"][data-hazard="${hz.id}"]`).locator('[data-testid="hazard-control"][data-req="REQ-PV-3"]').click();
  await expect(page).toHaveURL(/#REQ-PV-3$/);
  const req = page.locator('#REQ-PV-3');
  await expect(req).toBeInViewport();
  await expect(req.locator('.req-tests li').first()).toBeVisible();
});

for (const theme of ['light', 'dark'] as const) {
  test(`[REQ-RISK-1] in Serbian at 360px the hazards fit with no horizontal scroll and 44px links (${theme})`, async ({ page }) => {
    await page.setViewportSize({ width: 360, height: 800 });
    await page.goto(`/requirements?role=patient&patient=p1&lang=sr&theme=${theme}`);
    await expect(page.getByTestId('risk-disclaimer')).toContainText('Ово није сертификација');
    const first = page.getByTestId('hazard-item').first();
    await expect(first.getByTestId('hazard-text')).toHaveText(hazards[0].sr);
    await expect(first.getByTestId('hazard-severity')).toContainText('Тежина');
    for (const link of await page.getByTestId('hazard-control').all()) {
      const box = (await link.boundingBox())!;
      expect(box.height).toBeGreaterThanOrEqual(44);
      expect(box.width).toBeGreaterThanOrEqual(44);
      expect(box.x + box.width).toBeLessThanOrEqual(360);
    }
    expect(await page.evaluate(() => document.documentElement.scrollWidth - document.documentElement.clientWidth)).toBeLessThanOrEqual(0);
  });
}
