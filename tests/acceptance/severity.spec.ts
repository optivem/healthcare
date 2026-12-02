// Acceptance tests of flag severity: REQ-CW-6.
//
// TEST ID CONTRACT
// Patient record, /patients/:id (clinician):
//   flag-item               as in clinician.spec.ts, plus data-severity = info | warning | urgent;
//                           child flag-severity (data-severity, the word "Info" | "Warning" | "Urgent" and an svg icon)
//   urgent-banner           only while the patient has an open urgent flag, above the stage card;
//                           children urgent-flag (data-rule, data-version) per open urgent flag, urgent-review (link to the flags card, 44px)
// Patient list, /patients: patient-row-<id> holds patient-urgent (a severity badge, data-severity="urgent") when the patient has an
//   open urgent flag; such patients come first.
// Rules, /rules: rule-row-<ruleId>-v<n> holds rule-severity (data-severity); the publish form has publish-severity (select).
// Audit trail, /audit: audit-entry has data-severity (empty when the entry is not about a rule or flag) and child audit-severity.
// Saved state: localStorage "healthcare-demo:v1" = { version: 1, data: { clinic } }; a rule version or flag without severity loads as warning.
import { expect, test, type Page } from '@playwright/test';
import { TODAY, addLab, asClinician, auditEntries, flagsOf, openRecord, publishRule, seed } from './helpers';

const ack = async (page: Page, ruleId: string, note: string) => {
  const flag = page.locator(`[data-testid="flag-item"][data-rule="${ruleId}"][data-status="open"]`).first();
  await flag.getByTestId('flag-note').fill(note);
  await flag.getByTestId('flag-ack').click();
};

test('[REQ-CW-6] each flag shows the severity of the rule version that raised it, by word and icon', async ({ page }) => {
  await openRecord(page, 'p4');
  const ft4 = flagsOf(page, 'FT4-LOW');
  await expect(ft4).toHaveAttribute('data-severity', 'urgent');
  await expect(ft4.getByTestId('flag-severity')).toHaveText('Urgent');
  await expect(ft4.getByTestId('flag-severity').locator('svg')).toHaveCount(1);
  await expect(flagsOf(page, 'TSH-HIGH').getByTestId('flag-severity')).toHaveText('Warning');
  // The urgent flag is listed first among the open flags.
  await expect(page.getByTestId('flag-item').first()).toHaveAttribute('data-rule', 'FT4-LOW');
  await openRecord(page, 'p6');
  await expect(flagsOf(page, 'LABS-OVERDUE').getByTestId('flag-severity')).toHaveText('Info');
});

for (const theme of ['light', 'dark'] as const) {
  test(`[REQ-CW-6] an urgent open flag shows a banner at the top of the record until it is acknowledged, at 360px (${theme})`, async ({ page }) => {
    await page.setViewportSize({ width: 360, height: 800 });
    await page.goto(`/patients/p4?role=clinician&lang=en&theme=${theme}`);
    const banner = page.getByTestId('urgent-banner');
    await expect(banner).toBeVisible();
    await expect(banner.getByTestId('urgent-flag')).toHaveCount(1);
    await expect(banner.getByTestId('urgent-flag')).toHaveAttribute('data-rule', 'FT4-LOW');
    await expect(banner).toContainText('Urgent');
    expect((await banner.boundingBox())!.y).toBeLessThan((await page.getByTestId('record-stage').boundingBox())!.y);
    expect((await banner.getByTestId('urgent-review').boundingBox())!.height).toBeGreaterThanOrEqual(44);
    expect(await page.evaluate(() => document.documentElement.scrollWidth - document.documentElement.clientWidth)).toBeLessThanOrEqual(0);
    await ack(page, 'FT4-LOW', 'Discussed at the visit.');
    await expect(flagsOf(page, 'FT4-LOW')).toHaveAttribute('data-status', 'acknowledged');
    await expect(banner).toHaveCount(0);
  });
}

test('[REQ-CW-6] a record without an urgent open flag has no banner', async ({ page }) => {
  await openRecord(page, 'p2');
  await expect(page.getByTestId('flag-item')).toHaveCount(1);
  await expect(page.getByTestId('urgent-banner')).toHaveCount(0);
});

test('[REQ-CW-6] a patient with an urgent open flag sorts first in the patient list', async ({ page }) => {
  // p1 gets TSH-HIGH (warning) and FT4-LOW (urgent); with TSH-HIGH acknowledged p1 has one open flag, p6 has two.
  await openRecord(page, 'p1');
  await addLab(page, { tsh: 9.0, ft4: 10 });
  await expect(flagsOf(page, 'FT4-LOW')).toHaveAttribute('data-severity', 'urgent');
  await ack(page, 'TSH-HIGH', 'Seen together with free T4.');
  await expect(flagsOf(page, 'TSH-HIGH')).toHaveAttribute('data-status', 'acknowledged');
  await asClinician(page, '/patients');
  await expect(page.getByTestId('patient-list')).toBeVisible();
  const ids = await page.locator('[data-testid^="patient-row-"]').evaluateAll((els) => els.map((e) => (e.getAttribute('data-testid') ?? '').replace('patient-row-', '')));
  expect(ids.slice(0, 3)).toEqual(['p4', 'p1', 'p6']); // urgent first (p4 has more open flags), then the rest by open flags
  await expect(page.getByTestId('patient-row-p1').getByTestId('patient-flags')).toHaveText('1');
  await expect(page.getByTestId('patient-row-p1').getByTestId('patient-urgent')).toHaveText('Urgent');
  await expect(page.getByTestId('patient-row-p6').getByTestId('patient-urgent')).toHaveCount(0);
});

test('[REQ-CW-6] each rule version carries a severity; a new version may change it and old flags keep theirs', async ({ page }) => {
  await asClinician(page, '/rules');
  await expect(page.getByTestId('rule-row-FT4-LOW-v1').getByTestId('rule-severity')).toHaveText('Urgent');
  await expect(page.getByTestId('rule-row-LABS-OVERDUE-v1').getByTestId('rule-severity')).toHaveText('Info');
  await page.getByTestId('publish-rule-TSH-HIGH').click();
  await expect(page.getByTestId('publish-severity')).toHaveValue('warning'); // the previous version's severity
  await page.getByTestId('publish-severity').selectOption('urgent');
  await page.getByTestId('publish-threshold').fill('4.0');
  await page.getByTestId('publish-valid-from').fill(TODAY);
  await page.getByTestId('publish-save').click();
  await expect(page.getByTestId('rule-row-TSH-HIGH-v3').getByTestId('rule-severity')).toHaveAttribute('data-severity', 'urgent');
  await expect(page.getByTestId('rule-row-TSH-HIGH-v2').getByTestId('rule-severity')).toHaveAttribute('data-severity', 'warning');

  await openRecord(page, 'p2');
  await addLab(page, { tsh: 6.5, ft4: 14 });
  await expect(page.locator('[data-testid="flag-item"][data-rule="TSH-HIGH"][data-version="3"]')).toHaveAttribute('data-severity', 'urgent');
  await expect(page.locator('[data-testid="flag-item"][data-rule="TSH-HIGH"][data-version="2"]')).toHaveAttribute('data-severity', 'warning');
  await expect(page.getByTestId('urgent-banner').getByTestId('urgent-flag')).toHaveAttribute('data-version', '3');
});

test('[REQ-CW-6] the audit trail records the severity of rule publications, raised and acknowledged flags', async ({ page }) => {
  await openRecord(page, 'p4');
  await ack(page, 'FT4-LOW', 'Discussed at the visit.');
  await expect(flagsOf(page, 'FT4-LOW')).toHaveAttribute('data-status', 'acknowledged');
  await asClinician(page, '/rules');
  await publishRule(page, 'NODULE-SIZE', 12, TODAY);
  await asClinician(page, '/audit');
  const raised = auditEntries(page, 'flag-raised').and(page.locator('[data-rule="FT4-LOW"][data-patient="p4"]'));
  await expect(raised).toHaveAttribute('data-severity', 'urgent');
  await expect(raised.getByTestId('audit-severity')).toHaveText('Urgent');
  await expect(auditEntries(page, 'flag-acknowledged').and(page.locator('[data-rule="FT4-LOW"]'))).toHaveAttribute('data-severity', 'urgent');
  await expect(auditEntries(page, 'flag-raised').and(page.locator('[data-rule="LABS-OVERDUE"]'))).toHaveAttribute('data-severity', 'info');
  await expect(auditEntries(page, 'rule-published').and(page.locator('[data-rule="NODULE-SIZE"][data-version="2"]'))).toHaveAttribute('data-severity', 'warning');
  await expect(auditEntries(page, 'stage-changed').first()).toHaveAttribute('data-severity', '');
});

test('[REQ-CW-6] demo data saved before severities existed still loads, as warning', async ({ page }) => {
  const old = JSON.parse(JSON.stringify(seed)) as Record<string, Record<string, unknown>[]>;
  for (const k of ['rules', 'flags', 'audit']) for (const x of old[k]) delete x.severity;
  await page.addInitScript((data) => {
    if (!localStorage.getItem('healthcare-demo:v1')) localStorage.setItem('healthcare-demo:v1', JSON.stringify({ version: 1, data: { clinic: data } }));
  }, old);
  await openRecord(page, 'p4');
  await expect(page.getByTestId('flag-item')).toHaveCount(2);
  for (const f of await page.getByTestId('flag-item').all()) await expect(f).toHaveAttribute('data-severity', 'warning');
  await expect(page.getByTestId('urgent-banner')).toHaveCount(0);
  await asClinician(page, '/rules');
  await expect(page.getByTestId('rule-row-FT4-LOW-v1').getByTestId('rule-severity')).toHaveText('Warning');
});

test('[REQ-CW-6] severity and the banner are in Serbian', async ({ page }) => {
  await page.goto('/patients/p4?role=clinician&lang=sr&theme=dark');
  await expect(flagsOf(page, 'FT4-LOW').getByTestId('flag-severity')).toHaveText('Хитно');
  await expect(flagsOf(page, 'TSH-HIGH').getByTestId('flag-severity')).toHaveText('Упозорење');
  await expect(page.getByTestId('urgent-banner')).toContainText('Хитно');
  await expect(page.getByTestId('urgent-banner')).toContainText('Није медицински савет');
});

test('[REQ-CW-6] the patient never sees flags or their severity', async ({ page }) => {
  await page.goto('/my-pathway?role=patient&patient=p4&lang=en&theme=light');
  await expect(page.locator('main')).toBeVisible();
  await expect(page.getByTestId('urgent-banner')).toHaveCount(0);
  await expect(page.getByTestId('flag-severity')).toHaveCount(0);
  await expect(page.locator('main')).not.toContainText('Urgent');
});
