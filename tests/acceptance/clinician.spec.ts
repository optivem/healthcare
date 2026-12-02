// Acceptance tests of the clinician workspace: REQ-CW-1 .. REQ-CW-3.
// They are written against the UI that is still to be built and fail until the screens exist.
//
// TEST ID CONTRACT
// Patient list, /patients (clinician):
//   patient-list            the list (table or cards)
//   patient-row-<id>        one row per patient, in display order (p1 .. p7), link inside: patient-link-<id> -> /patients/<id>
//   inside a row: patient-name, patient-age (digits), patient-stage (stage name), patient-next (text) and patient-next-date (ISO),
//                 patient-flags (number of open flags),
//                 patient-tsh-link-<id> (last TSH, -> /patients/<id>#labs) with patient-tsh (value, one decimal) and
//                 patient-tsh-status (data-state = high | low | ok), or patient-tsh-none when there is no lab yet
// Patient record, /patients/:id:
//   record-timeline / timeline-entry (data-kind = visit | lab | scan | treatment | stage-change | flag | summary), as in pathway.spec.ts
//   lab-trend               trend chart of TSH and free T4 (svg or canvas), with the reference range drawn
//   labs                    the lab card (id="labs"), holds lab-trend
//   reference-range         text with the ranges, e.g. "TSH 0.4–4.0 mIU/L, free T4 12–22 pmol/L"
//   lab-row                 one per lab result; children lab-date, lab-tsh-value, lab-ft4-value
//   scan-row                one per scan; children scan-date, scan-findings (nodule size and "TI-RADS 4", or "No nodules"), scan-image
//   dose-row                one per dose entry; children dose-value, dose-date
//   flag-item               one per flag; data-rule, data-version, data-status = open | acknowledged; children:
//                           flag-rule (rule ID), flag-version ("v2"), flag-value ("12.4"), flag-threshold ("4.0"), flag-date (ISO),
//                           flag-status, flag-note (input), flag-ack (button, disabled while the note is empty)
import { expect, test } from '@playwright/test';
import { asClinician, flagsOf, openRecord, seed } from './helpers';

const openFlags = (id: string) => seed.flags.filter((f) => f.patientId === id && f.status === 'open').length;

test('[REQ-CW-1] the patient list shows name, age, stage, next step with date and open flags', async ({ page }) => {
  await asClinician(page, '/patients');
  await expect(page.getByTestId('patient-list')).toBeVisible();
  for (const p of seed.patients) {
    const row = page.getByTestId(`patient-row-${p.id}`);
    await expect(row.getByTestId('patient-name')).toContainText(p.name.en);
    await expect(row.getByTestId('patient-age')).toContainText(String(p.age));
    await expect(row.getByTestId('patient-stage')).not.toBeEmpty();
    await expect(row.getByTestId('patient-next')).not.toBeEmpty();
    await expect(row.getByTestId('patient-next-date')).toHaveText(p.next.date);
    await expect(row.getByTestId('patient-flags')).toHaveText(String(openFlags(p.id)));
  }
  await expect(page.getByTestId('patient-row-p4').getByTestId('patient-flags')).toHaveText('2');
  await expect(page.getByTestId('patient-row-p1').getByTestId('patient-flags')).toHaveText('0');
});

test('[REQ-CW-1] the list is sorted by open flags, then by next date', async ({ page }) => {
  const expected = [...seed.patients]
    .sort((a, b) => openFlags(b.id) - openFlags(a.id) || a.next.date.localeCompare(b.next.date))
    .map((p) => p.id);
  await asClinician(page, '/patients');
  await expect(page.getByTestId('patient-list')).toBeVisible(); // wait for the data before reading the order
  const ids = await page.locator('[data-testid^="patient-row-"]').evaluateAll((els) => els.map((e) => (e.getAttribute('data-testid') ?? '').replace('patient-row-', '')));
  expect(ids).toEqual(expected); // p4, p6, p2, p3, p5, p1, p7
});

test('[REQ-CW-1] a row opens the patient record', async ({ page }) => {
  await asClinician(page, '/patients');
  await page.getByTestId('patient-link-p3').click();
  await expect(page).toHaveURL(/\/patients\/p3$/);
  await expect(page.getByTestId('record-timeline')).toBeVisible();
});

const lastLab = (id: string) => [...seed.labs].filter((l) => l.patientId === id).sort((a, b) => b.date.localeCompare(a.date))[0];
const tshState = (tsh: number) => (tsh > 4.0 ? 'high' : tsh < 0.4 ? 'low' : 'ok');

test('[REQ-CW-4] each row shows the last TSH with its range status', async ({ page }) => {
  await asClinician(page, '/patients');
  await expect(page.getByTestId('patient-list')).toBeVisible();
  for (const p of seed.patients) {
    const row = page.getByTestId(`patient-row-${p.id}`);
    const lab = lastLab(p.id);
    if (!lab) {
      await expect(row.getByTestId('patient-tsh-none')).toBeVisible();
      continue;
    }
    await expect(row.getByTestId('patient-tsh')).toHaveText(lab.tsh.toFixed(1));
    await expect(row.getByTestId('patient-tsh-status')).toHaveAttribute('data-state', tshState(lab.tsh));
  }
  await expect(page.getByTestId('patient-row-p2').getByTestId('patient-tsh-status')).toHaveText('High');
  await expect(page.getByTestId('patient-row-p5').getByTestId('patient-tsh-status')).toHaveText('Low');
  await expect(page.getByTestId('patient-row-p7').getByTestId('patient-tsh-status')).toHaveText('In range');
});

test('[REQ-CW-4] the last TSH opens the record scrolled to the lab trend, as a 44px card line at 360px', async ({ page }) => {
  await page.setViewportSize({ width: 360, height: 800 });
  await asClinician(page, '/patients');
  const link = page.getByTestId('patient-tsh-link-p5');
  const box = await link.boundingBox();
  expect(box!.height).toBeGreaterThanOrEqual(44);
  expect(await page.evaluate(() => document.documentElement.scrollWidth - document.documentElement.clientWidth)).toBeLessThanOrEqual(0);
  await link.click();
  await expect(page).toHaveURL(/\/patients\/p5#labs$/);
  await expect(page.getByTestId('lab-trend')).toBeInViewport();
  expect(await page.evaluate(() => window.scrollY)).toBeGreaterThan(0);
});

test('[REQ-CW-4] the last TSH is labelled in Serbian', async ({ page }) => {
  await page.goto('/patients?role=clinician&lang=sr&theme=dark');
  await expect(page.getByTestId('patient-row-p2').getByTestId('patient-tsh-status')).toHaveText('Високо');
  await expect(page.getByTestId('patient-row-p1').getByTestId('patient-tsh-none')).toHaveText('Још нема ТСХ');
});

test('[REQ-CW-2] the record has a timeline of visits, labs, scans and stage changes', async ({ page }) => {
  await openRecord(page, 'p3');
  await expect(page.getByTestId('timeline-entry').first()).toBeVisible(); // wait for the data before reading the entries
  const kinds = await page.getByTestId('timeline-entry').evaluateAll((els) => [...new Set(els.map((e) => e.getAttribute('data-kind')))]);
  for (const k of ['visit', 'lab', 'scan', 'stage-change']) expect(kinds).toContain(k);
});

test('[REQ-CW-2] labs show TSH and free T4 with a trend chart and the reference range', async ({ page }) => {
  await openRecord(page, 'p5');
  await expect(page.getByTestId('lab-trend')).toBeVisible();
  await expect(page.getByTestId('reference-range')).toContainText('0.4');
  await expect(page.getByTestId('reference-range')).toContainText('4.0');
  await expect(page.getByTestId('reference-range')).toContainText('12');
  await expect(page.getByTestId('reference-range')).toContainText('22');
  await expect(page.getByTestId('lab-row')).toHaveCount(4);
  await expect(page.getByTestId('lab-row').filter({ hasText: '0.2' })).toHaveCount(1);
});

test('[REQ-CW-2] ultrasound scans show an image and the findings', async ({ page }) => {
  await openRecord(page, 'p3');
  const scan = page.getByTestId('scan-row');
  await expect(scan).toHaveCount(1);
  await expect(scan.getByTestId('scan-image')).toBeVisible();
  await expect(scan.getByTestId('scan-findings')).toContainText('14');
  await expect(scan.getByTestId('scan-findings')).toContainText('TI-RADS 4');
});

test('[REQ-CW-2] treatment history shows the dose over time', async ({ page }) => {
  await openRecord(page, 'p5');
  const doses = page.getByTestId('dose-row');
  await expect(doses).toHaveCount(2);
  await expect(doses.filter({ hasText: '50' }).getByTestId('dose-date')).toHaveText('2026-08-03');
  await expect(doses.filter({ hasText: '75' }).getByTestId('dose-date')).toHaveText('2026-09-16');
});

test('[REQ-CW-3] an open flag shows the rule, its version, the triggering value and the date', async ({ page }) => {
  await openRecord(page, 'p4');
  const flag = flagsOf(page, 'TSH-HIGH');
  await expect(flag).toHaveCount(1);
  await expect(flag.getByTestId('flag-rule')).toHaveText('TSH-HIGH');
  await expect(flag.getByTestId('flag-version')).toHaveText('v2');
  await expect(flag.getByTestId('flag-value')).toContainText('12.4');
  await expect(flag.getByTestId('flag-date')).toHaveText('2026-11-09');
  await expect(flag).toHaveAttribute('data-status', 'open');
  await expect(flagsOf(page, 'FT4-LOW').getByTestId('flag-version')).toHaveText('v1');
});

test('[REQ-CW-3] the clinician acknowledges a flag with a note', async ({ page }) => {
  await openRecord(page, 'p2');
  const flag = flagsOf(page, 'TSH-HIGH');
  await expect(flag.getByTestId('flag-ack')).toBeDisabled(); // a note is required
  await flag.getByTestId('flag-note').fill('Repeat TSH after the ultrasound.');
  await flag.getByTestId('flag-ack').click();
  await expect(flag).toHaveAttribute('data-status', 'acknowledged');
  await expect(flag.getByTestId('flag-status')).toContainText(/acknowledged/i);
  await asClinician(page, '/patients');
  await expect(page.getByTestId('patient-row-p2').getByTestId('patient-flags')).toHaveText('0');
});
