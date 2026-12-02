// Acceptance tests of "Why?" on flags and lab results: REQ-CW-7.
//
// TEST ID CONTRACT
// Patient record, /patients/:id (clinician):
//   flag-item               as in clinician.spec.ts; child flag-why (button, 44px, aria-expanded) opens flag-why-panel
//   lab-row                 as in clinician.spec.ts; child lab-why (button, 44px, aria-expanded) opens lab-why-panel
//   inside a panel: why-check (data-rule, data-version = the version that applied on the date), one per rule explained
//                   (one under a flag, one per lab rule under a lab result: TSH-HIGH, TSH-LOW-TREATED, FT4-LOW), each with steps
//     why-input             the value, unit, date and which result
//     why-rule              rule ID and version, and the dates it is valid
//     why-compare           the comparison with the threshold; data-met = true | false
//     why-condition         any other condition of the rule; data-key = onDose | tshAboveRange | tirads | noLab, data-met
//     why-result            data-raises = true | false, data-flag = true when a flag was raised
//     why-current           only when a newer version applies today: data-version, data-raises
// Patient view, /my-pathway: no flag-why, no lab-why.
import { expect, test } from '@playwright/test';
import { asPatient, flagsOf, openRecord, seed } from './helpers';

test('[REQ-CW-7] "Why?" on a flag shows the input, the rule version valid on that date, the comparison and the result', async ({ page }) => {
  await openRecord(page, 'p2');
  const flag = flagsOf(page, 'TSH-HIGH');
  await expect(flag.getByTestId('flag-why')).toHaveAttribute('aria-expanded', 'false');
  await flag.getByTestId('flag-why').click();
  await expect(flag.getByTestId('flag-why')).toHaveAttribute('aria-expanded', 'true');
  const panel = flag.getByTestId('flag-why-panel');
  const check = panel.getByTestId('why-check');
  await expect(check).toHaveCount(1);
  await expect(check).toHaveAttribute('data-rule', 'TSH-HIGH');
  await expect(check).toHaveAttribute('data-version', '2');
  await expect(check.getByTestId('why-input')).toContainText('TSH 7.8 mIU/L');
  await expect(check.getByTestId('why-input')).toContainText('lab result of 2026-11-27');
  await expect(check.getByTestId('why-rule')).toContainText('TSH-HIGH v2');
  await expect(check.getByTestId('why-rule')).toContainText('2026-11-27');
  await expect(check.getByTestId('why-compare')).toContainText('Is 7.8 mIU/L above 4.0 mIU/L?');
  await expect(check.getByTestId('why-compare')).toHaveAttribute('data-met', 'true');
  await expect(check.getByTestId('why-result')).toHaveAttribute('data-flag', 'true');
  await expect(check.getByTestId('why-current')).toHaveCount(0);
  await flag.getByTestId('flag-why').click();
  await expect(panel).toHaveCount(0);
});

test('[REQ-CW-7] a flag raised by an older version also shows what the current version would say, and the flag stays as it was', async ({ page }) => {
  await openRecord(page, 'p6');
  const flag = flagsOf(page, 'TSH-HIGH');
  await flag.getByTestId('flag-why').click();
  const check = flag.getByTestId('why-check');
  await expect(check).toHaveAttribute('data-version', '1');
  await expect(check.getByTestId('why-rule')).toContainText('until 2026-10-01');
  await expect(check.getByTestId('why-compare')).toContainText('Is 6.2 mIU/L above 4.5 mIU/L?');
  const current = check.getByTestId('why-current');
  await expect(current).toHaveAttribute('data-version', '2');
  await expect(current).toHaveAttribute('data-raises', 'true');
  await expect(current).toContainText('The flag stays TSH-HIGH v1');
  await expect(flag).toHaveAttribute('data-version', '1');
  await expect(flag.getByTestId('flag-threshold')).toHaveText('4.5 mIU/L');
});

test('[REQ-CW-7] a result checked by v1 that raised no flag is explained, with what v2 would say (p5, TSH 4.3)', async ({ page }) => {
  await openRecord(page, 'p5');
  const row = page.getByTestId('lab-row').filter({ has: page.getByTestId('lab-row-date').getByText('2026-09-15', { exact: true }) });
  await row.getByTestId('lab-why').click();
  const high = row.locator('[data-testid="why-check"][data-rule="TSH-HIGH"]');
  await expect(high).toHaveAttribute('data-version', '1');
  await expect(high.getByTestId('why-compare')).toContainText('Is 4.3 mIU/L above 4.5 mIU/L?');
  await expect(high.getByTestId('why-compare')).toHaveAttribute('data-met', 'false');
  await expect(high.getByTestId('why-result')).toHaveAttribute('data-raises', 'false');
  await expect(high.getByTestId('why-result')).toHaveAttribute('data-flag', 'false');
  await expect(high.getByTestId('why-current')).toHaveAttribute('data-version', '2');
  await expect(high.getByTestId('why-current')).toHaveAttribute('data-raises', 'true');
  await expect(high.getByTestId('why-current')).toContainText('Is 4.3 mIU/L above 4.0 mIU/L?');
  // TSH-LOW-TREATED also needs levothyroxine on that date (started 2026-08-03).
  const low = row.locator('[data-testid="why-check"][data-rule="TSH-LOW-TREATED"]');
  await expect(low.getByTestId('why-condition')).toHaveAttribute('data-key', 'onDose');
  await expect(low.getByTestId('why-condition')).toHaveAttribute('data-met', 'true');
  await expect(row.getByTestId('why-check')).toHaveCount(3);
  // Nothing changed: p5 still has its one flag.
  await expect(page.getByTestId('flag-item')).toHaveCount(1);
});

test('[REQ-CW-7] every sample flag is explained by the version that raised it, with every step holding', async ({ page }) => {
  for (const id of [...new Set(seed.flags.map((f) => f.patientId))]) {
    await openRecord(page, id);
    for (const f of seed.flags.filter((x) => x.patientId === id)) {
      const flag = flagsOf(page, f.ruleId);
      await flag.getByTestId('flag-why').click();
      const check = flag.getByTestId('why-check');
      await expect(check, f.id).toHaveAttribute('data-version', String(f.version));
      await expect(check.getByTestId('why-compare'), f.id).toHaveAttribute('data-met', 'true');
      await expect(check.locator('[data-testid="why-condition"][data-met="false"]'), f.id).toHaveCount(0);
      await expect(check.getByTestId('why-result'), f.id).toHaveAttribute('data-raises', 'true');
    }
  }
});

for (const theme of ['light', 'dark'] as const) {
  test(`[REQ-CW-7] "Why?" is a 44px control and fits 360px with no horizontal scroll (${theme})`, async ({ page }) => {
    await page.setViewportSize({ width: 360, height: 800 });
    await page.goto(`/patients/p4?role=clinician&lang=en&theme=${theme}`);
    for (const rule of ['FT4-LOW', 'TSH-HIGH']) {
      const flag = flagsOf(page, rule);
      const why = flag.getByTestId('flag-why');
      expect((await why.boundingBox())!.height).toBeGreaterThanOrEqual(44);
      await why.click();
      await expect(flag.getByTestId('flag-why-panel')).toBeVisible();
    }
    await expect(flagsOf(page, 'FT4-LOW').getByTestId('why-condition')).toHaveAttribute('data-key', 'tshAboveRange');
    const lab = page.getByTestId('lab-row').first();
    expect((await lab.getByTestId('lab-why').boundingBox())!.height).toBeGreaterThanOrEqual(44);
    await lab.getByTestId('lab-why').click();
    await expect(lab.getByTestId('lab-why-panel')).toBeVisible();
    expect(await page.evaluate(() => document.documentElement.scrollWidth - document.documentElement.clientWidth)).toBeLessThanOrEqual(0);
  });
}

test('[REQ-CW-7] "Why?" is in Serbian', async ({ page }) => {
  await page.goto('/patients/p6?role=clinician&lang=sr&theme=light');
  const flag = flagsOf(page, 'TSH-HIGH');
  await expect(flag.getByTestId('flag-why')).toContainText('Зашто?');
  await flag.getByTestId('flag-why').click();
  await expect(flag.getByTestId('why-compare')).toContainText('Да ли је 6.2 mIU/L изнад 4.5 mIU/L?');
  await expect(flag.getByTestId('why-current')).toContainText('Ознака остаје TSH-HIGH v1');
});

test('[REQ-CW-7] the patient view shows no "Why?" and no rules', async ({ page }) => {
  for (const id of ['p5', 'p6']) {
    await asPatient(page, id);
    await expect(page.getByTestId('flag-why')).toHaveCount(0);
    await expect(page.getByTestId('lab-why')).toHaveCount(0);
    const text = await page.locator('main').innerText();
    expect(text).not.toContain('TSH-HIGH');
  }
});
