// Acceptance tests of the versioned clinical rules and the audit trail: REQ-RULE-1 .. REQ-RULE-4, REQ-AUD-1.
// They are written against the UI that is still to be built and fail until the screens exist.
//
// TEST ID CONTRACT
// Rules, /rules (clinician):
//   rules-disclaimer        "simplified thresholds, not medical advice"
//   rule-row-<ruleId>-v<n>  one row per rule version, e.g. rule-row-TSH-HIGH-v2; children rule-id, rule-version ("v2"),
//                           rule-threshold (e.g. "4.0"), rule-valid-from (ISO), rule-published-by (name)
//   publish-rule-<ruleId>   button per rule opening the "publish a new version" form
//   publish-threshold, publish-valid-from, publish-save     the form (valid-from is a date input)
//   NO rule-edit / rule-delete: versions are never edited
// Patient record flags (/patients/:id): flag-item (data-rule, data-version, data-status) with flag-rule, flag-version ("v1"),
//   flag-value, flag-threshold, flag-date; record forms add-lab, lab-date, lab-tsh, lab-ft4, lab-save (see pathway.spec.ts)
// Audit trail, /audit (clinician):
//   audit-entry             one per entry, newest first; data-kind = rule-published | flag-raised | flag-acknowledged | stage-changed |
//                           record-entry | summary-drafted | summary-approved | summary-edited | summary-rejected;
//                           data-patient (id or empty), data-rule (rule ID or empty), data-version (number or empty);
//                           children audit-time, audit-by, audit-what, audit-before, audit-after
//   audit-filter-patient    select: "" (all) or a patient id; audit-filter-rule   select: "" (all) or a rule ID
// Severity (REQ-RULE-5): rule-severity on each version row and publish-severity (select: info | warning | urgent) in the publish form;
//   flag-item has data-severity and a child flag-severity (icon and word); urgent-banner at the top of the record while an urgent flag is
//   open; patient-urgent in the patient list row; audit-severity on flag-raised and rule-published entries.
import { expect, test } from '@playwright/test';
import { addLab, advance, asClinician, auditEntries, flagsOf, openRecord, publishRule } from './helpers';

test('[REQ-RULE-1] a rule has an ID, a version, a threshold, a valid-from date and who published it', async ({ page }) => {
  await asClinician(page, '/rules');
  await expect(page.getByTestId('rules-disclaimer')).toBeVisible();
  const v1 = page.getByTestId('rule-row-TSH-HIGH-v1');
  await expect(v1.getByTestId('rule-id')).toHaveText('TSH-HIGH');
  await expect(v1.getByTestId('rule-version')).toHaveText('v1');
  await expect(v1.getByTestId('rule-threshold')).toContainText('4.5');
  await expect(v1.getByTestId('rule-valid-from')).toHaveText('2025-01-01');
  await expect(v1.getByTestId('rule-published-by')).toContainText('Marković');
  const v2 = page.getByTestId('rule-row-TSH-HIGH-v2');
  await expect(v2.getByTestId('rule-threshold')).toContainText('4.0');
  await expect(v2.getByTestId('rule-valid-from')).toHaveText('2026-10-01');
  for (const id of ['TSH-LOW-TREATED', 'FT4-LOW', 'NODULE-SIZE', 'LABS-OVERDUE']) await expect(page.getByTestId(`rule-row-${id}-v1`)).toBeVisible();
});

test('[REQ-RULE-1] versions are never edited: a change publishes a new version', async ({ page }) => {
  await asClinician(page, '/rules');
  await expect(page.getByTestId('rule-edit')).toHaveCount(0);
  await expect(page.getByTestId('rule-delete')).toHaveCount(0);
  await publishRule(page, 'TSH-HIGH', 3.5, '2026-12-01');
  const v3 = page.getByTestId('rule-row-TSH-HIGH-v3');
  await expect(v3.getByTestId('rule-threshold')).toContainText('3.5');
  await expect(v3.getByTestId('rule-valid-from')).toHaveText('2026-12-01');
  await expect(page.getByTestId('rule-row-TSH-HIGH-v1').getByTestId('rule-threshold')).toContainText('4.5'); // unchanged
  await expect(page.getByTestId('rule-row-TSH-HIGH-v2').getByTestId('rule-threshold')).toContainText('4.0');
});

test("[REQ-RULE-2] p5's TSH 4.3 on 2026-09-15 was checked by v1 (> 4.5) and raised no flag", async ({ page }) => {
  await openRecord(page, 'p5');
  await expect(flagsOf(page, 'TSH-HIGH')).toHaveCount(0);
  await expect(flagsOf(page, 'TSH-LOW-TREATED')).toHaveCount(1); // the latest TSH 0.2 is flagged by v2
  await expect(flagsOf(page, 'TSH-LOW-TREATED').getByTestId('flag-version')).toHaveText('v2');
});

test('[REQ-RULE-2] the same TSH 4.3 is checked by the version valid on the result date', async ({ page }) => {
  await openRecord(page, 'p1');
  await addLab(page, { tsh: 4.3, ft4: 15, date: '2026-09-15' }); // v1 was valid: 4.3 is not above 4.5
  await expect(flagsOf(page, 'TSH-HIGH')).toHaveCount(0);
  await addLab(page, { tsh: 4.3, ft4: 15, date: '2026-10-15' }); // v2 was valid: 4.3 is above 4.0
  await expect(flagsOf(page, 'TSH-HIGH')).toHaveCount(1);
  await expect(flagsOf(page, 'TSH-HIGH').getByTestId('flag-version')).toHaveText('v2');
});

test("[REQ-RULE-2] p6's TSH 6.2 flag from July stays on v1", async ({ page }) => {
  await openRecord(page, 'p6');
  const flag = flagsOf(page, 'TSH-HIGH');
  await expect(flag).toHaveCount(1);
  await expect(flag).toHaveAttribute('data-version', '1');
  await expect(flag.getByTestId('flag-version')).toHaveText('v1');
  await expect(flag.getByTestId('flag-value')).toContainText('6.2');
  await expect(flag.getByTestId('flag-threshold')).toContainText('4.5');
  await expect(flag.getByTestId('flag-date')).toHaveText('2026-07-10');
});

test('[REQ-RULE-3] a flag records the rule ID and version that raised it, the value and the threshold', async ({ page }) => {
  await openRecord(page, 'p1');
  await addLab(page, { tsh: 8, ft4: 10 }); // today: TSH-HIGH v2 and FT4-LOW v1
  const high = flagsOf(page, 'TSH-HIGH');
  await expect(high.getByTestId('flag-rule')).toHaveText('TSH-HIGH');
  await expect(high.getByTestId('flag-version')).toHaveText('v2');
  await expect(high.getByTestId('flag-value')).toContainText('8');
  await expect(high.getByTestId('flag-threshold')).toContainText('4.0');
  const low = flagsOf(page, 'FT4-LOW');
  await expect(low.getByTestId('flag-version')).toHaveText('v1');
  await expect(low.getByTestId('flag-value')).toContainText('10');
  await expect(low.getByTestId('flag-threshold')).toContainText('12');
});

test('[REQ-RULE-4] publishing a new version does not change existing flags', async ({ page }) => {
  await asClinician(page, '/rules');
  await publishRule(page, 'TSH-HIGH', 3.5, '2026-12-01');
  await openRecord(page, 'p6');
  const flag = flagsOf(page, 'TSH-HIGH');
  await expect(flag).toHaveCount(1);
  await expect(flag.getByTestId('flag-version')).toHaveText('v1');
  await expect(flag.getByTestId('flag-threshold')).toContainText('4.5');
  await openRecord(page, 'p4');
  await expect(flagsOf(page, 'TSH-HIGH').getByTestId('flag-version')).toHaveText('v2');
  await openRecord(page, 'p1'); // new results use the new version from its valid-from date
  await addLab(page, { tsh: 3.8, ft4: 15 });
  await expect(flagsOf(page, 'TSH-HIGH').getByTestId('flag-version')).toHaveText('v3');
});

test('[REQ-RULE-4] the audit trail shows old flags with their old version after a new publication', async ({ page }) => {
  await asClinician(page, '/rules');
  await publishRule(page, 'TSH-HIGH', 3.5, '2026-12-01');
  await asClinician(page, '/audit');
  await expect(page.locator('[data-testid="audit-entry"][data-kind="rule-published"][data-rule="TSH-HIGH"][data-version="3"]')).toHaveCount(1);
  const oldFlag = page.locator('[data-testid="audit-entry"][data-kind="flag-raised"][data-patient="p6"][data-rule="TSH-HIGH"]');
  await expect(oldFlag).toHaveCount(1);
  await expect(oldFlag).toHaveAttribute('data-version', '1');
});

test('[REQ-AUD-1] the audit trail records rule publications, flags, acknowledgements, stage changes and summary decisions', async ({ page }) => {
  await openRecord(page, 'p2');
  await flagsOf(page, 'TSH-HIGH').getByTestId('flag-note').fill('Seen.');
  await flagsOf(page, 'TSH-HIGH').getByTestId('flag-ack').click();
  await advance(page);
  await openRecord(page, 'p4');
  await page.getByTestId('summary-approve').click();
  await asClinician(page, '/rules');
  await publishRule(page, 'FT4-LOW', 11, '2026-12-01');
  await asClinician(page, '/audit');
  for (const kind of ['rule-published', 'flag-raised', 'flag-acknowledged', 'stage-changed', 'summary-approved']) {
    await expect(auditEntries(page, kind).first(), kind).toBeVisible();
  }
  const stage = auditEntries(page, 'stage-changed').filter({ has: page.locator('[data-testid="audit-after"]', { hasText: '3' }) }).first();
  await expect(stage.getByTestId('audit-before')).toHaveText('2');
  await expect(stage.getByTestId('audit-after')).toHaveText('3');
  await expect(stage.getByTestId('audit-by')).toContainText('Marković');
  await expect(stage.getByTestId('audit-time')).not.toBeEmpty();
  await expect(stage.getByTestId('audit-what')).not.toBeEmpty();
  // newest first: the most recent action (the publication) is on top
  await expect(auditEntries(page).first()).toHaveAttribute('data-kind', 'rule-published');
});

test('[REQ-AUD-1] the audit trail filters by patient and by rule', async ({ page }) => {
  await asClinician(page, '/audit');
  await page.getByTestId('audit-filter-patient').selectOption('p6');
  const rows = auditEntries(page);
  expect(await rows.count()).toBeGreaterThan(0);
  for (const patient of await rows.evaluateAll((els) => els.map((e) => e.getAttribute('data-patient')))) expect(patient).toBe('p6');
  await page.getByTestId('audit-filter-patient').selectOption('');
  await page.getByTestId('audit-filter-rule').selectOption('TSH-HIGH');
  const byRule = auditEntries(page);
  expect(await byRule.count()).toBeGreaterThan(0);
  for (const rule of await byRule.evaluateAll((els) => els.map((e) => e.getAttribute('data-rule')))) expect(rule).toBe('TSH-HIGH');
});

test('[REQ-RULE-5] each rule version carries a severity, shown as text and icon', async ({ page }) => {
  await asClinician(page, '/rules');
  await expect(page.getByTestId('rule-row-FT4-LOW-v1').getByTestId('rule-severity')).toHaveAttribute('data-severity', 'urgent');
  await expect(page.getByTestId('rule-row-FT4-LOW-v1').getByTestId('rule-severity')).toHaveText('Urgent');
  await expect(page.getByTestId('rule-row-TSH-HIGH-v2').getByTestId('rule-severity')).toHaveText('Warning');
  await expect(page.getByTestId('rule-row-LABS-OVERDUE-v1').getByTestId('rule-severity')).toHaveText('Info');
  await expect(page.getByTestId('rule-row-FT4-LOW-v1').getByTestId('rule-severity').locator('svg')).toHaveCount(1);
});

test('[REQ-RULE-5] urgent open flags show a banner on the record and sort first in the patient list', async ({ page }) => {
  await openRecord(page, 'p4');
  await expect(page.getByTestId('urgent-banner')).toContainText('FT4-LOW');
  await expect(flagsOf(page, 'FT4-LOW')).toHaveAttribute('data-severity', 'urgent');
  await expect(flagsOf(page, 'FT4-LOW').getByTestId('flag-severity')).toHaveText('Urgent');
  await expect(flagsOf(page, 'TSH-HIGH').getByTestId('flag-severity')).toHaveText('Warning');
  await expect(page.getByTestId('flag-item').first()).toHaveAttribute('data-rule', 'FT4-LOW'); // the most serious open flag first
  await asClinician(page, '/patients');
  await expect(page.locator('[data-testid^="patient-row-"]').first()).toHaveAttribute('data-testid', 'patient-row-p4');
  await expect(page.getByTestId('patient-row-p4').getByTestId('patient-urgent')).toBeVisible();
  await openRecord(page, 'p2');
  await expect(page.getByTestId('urgent-banner')).toHaveCount(0); // a warning only
});

test('[REQ-RULE-5] a new urgent flag moves its patient to the top; acknowledging it removes the banner', async ({ page }) => {
  await openRecord(page, 'p1');
  await addLab(page, { tsh: 9.5, ft4: 8 }); // TSH-HIGH v2 (warning) and FT4-LOW v1 (urgent)
  await expect(page.getByTestId('urgent-banner')).toBeVisible();
  await asClinician(page, '/patients');
  await expect(page.getByTestId('patient-list')).toBeVisible(); // wait for the data before reading the order
  const ids = await page.locator('[data-testid^="patient-row-"]').evaluateAll((els) => els.map((e) => e.getAttribute('data-testid')));
  expect(ids.slice(0, 2).sort()).toEqual(['patient-row-p1', 'patient-row-p4']); // both have one urgent flag
  await openRecord(page, 'p1');
  await flagsOf(page, 'FT4-LOW').getByTestId('flag-note').fill('Called the patient; treatment visit booked.');
  await flagsOf(page, 'FT4-LOW').getByTestId('flag-ack').click();
  await expect(page.getByTestId('urgent-banner')).toHaveCount(0);
});

test('[REQ-RULE-5] a flag keeps the severity of the version that raised it; the audit trail records it', async ({ page }) => {
  await asClinician(page, '/rules');
  await page.getByTestId('publish-rule-TSH-HIGH').click();
  await page.getByTestId('publish-threshold').fill('4.0');
  await page.getByTestId('publish-valid-from').fill('2026-12-01');
  await page.getByTestId('publish-severity').selectOption('urgent');
  await page.getByTestId('publish-save').click();
  await expect(page.getByTestId('rule-row-TSH-HIGH-v3').getByTestId('rule-severity')).toHaveText('Urgent');
  await openRecord(page, 'p2'); // raised by v2 before v3 was published
  await expect(flagsOf(page, 'TSH-HIGH')).toHaveAttribute('data-severity', 'warning');
  await openRecord(page, 'p1');
  await addLab(page, { tsh: 5, ft4: 15 }); // checked by v3 today
  await expect(flagsOf(page, 'TSH-HIGH').getByTestId('flag-version')).toHaveText('v3');
  await expect(flagsOf(page, 'TSH-HIGH')).toHaveAttribute('data-severity', 'urgent');
  await asClinician(page, '/audit');
  await expect(auditEntries(page, 'flag-raised').first().getByTestId('audit-severity')).toHaveText('Urgent');
  await expect(auditEntries(page, 'rule-published').first().getByTestId('audit-severity')).toHaveText('Urgent');
});
