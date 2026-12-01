// Acceptance tests of the pathway stages: REQ-PATH-1 .. REQ-PATH-4.
// They are written against the UI that is still to be built and fail until the screens exist.
//
// TEST ID CONTRACT (patient record, /patients/:id, clinician):
//   record-stage            current stage name, e.g. "Thyroid ultrasound"
//   record-stage-since      the date the stage began, ISO, e.g. "2026-11-13"
//   stage-step-1 .. 6       the six stages as a stepper; data-state="done" | "current" | "upcoming" (exactly one current)
//   advance-stage           button "Next stage"; disabled until the current stage is done; absent in stage 6 (Stable)
//   advance-missing         text next to the button saying what is missing (names TSH / scan / decision / follow-ups)
//   add-visit, visit-notes, visit-save        form: record a visit
//   add-lab, lab-date, lab-tsh, lab-ft4, lab-save     form: record a lab result (date defaults to today, 2026-12-01)
//   add-scan, scan-nodule-mm, scan-tirads (select 1-5), scan-none (checkbox), scan-save   form: record an ultrasound scan
//   add-decision, decision-kind (levothyroxine | watch | biopsy), decision-dose, decision-save   form: treatment decision
//   adjust-dose             button (follow-up stage) opening the dose form: decision-dose + decision-save
//   next-lab-date           date of the next scheduled lab, ISO
//   dose-row                one per treatment entry with a dose; children dose-value (µg), dose-date
//   record-timeline         the longitudinal record, newest first
//   timeline-entry          one per entry; data-kind = visit | lab | scan | treatment | stage-change | flag | summary,
//                           data-at = ISO date or date-time; children entry-by (who), entry-at (when), entry-text
//   entry-delete / entry-edit   must NOT exist (nothing is deleted or overwritten)
import { expect, test } from '@playwright/test';
import { addDecision, addLab, addScan, addVisit, adjustDose, advance, openRecord, seed, stageName } from './helpers';

const stageOf: Record<string, number> = { p1: 1, p2: 2, p3: 3, p4: 4, p5: 5, p6: 5, p7: 6 };

test('[REQ-PATH-1] every patient is in exactly one stage and the record shows when it began', async ({ page }) => {
  for (const p of seed.patients) {
    await openRecord(page, p.id);
    await expect(page.getByTestId('record-stage'), p.id).toContainText(stageName(stageOf[p.id]));
    await expect(page.getByTestId('record-stage-since'), p.id).toHaveText(p.stageSince);
    await expect(page.locator('[data-testid^="stage-step-"][data-state="current"]'), p.id).toHaveCount(1);
    await expect(page.getByTestId(`stage-step-${stageOf[p.id]}`), p.id).toHaveAttribute('data-state', 'current');
  }
});

test('[REQ-PATH-2] next stage is disabled until labs are in', async ({ page }) => {
  await openRecord(page, 'p1'); // stage 1: the first visit is recorded, so the patient can move on
  await advance(page);
  await expect(page.getByTestId('record-stage')).toContainText('Lab tests');
  await expect(page.getByTestId('advance-stage')).toBeDisabled();
  await expect(page.getByTestId('advance-missing')).toContainText('TSH');
  await addLab(page, { tsh: 2.1, ft4: 15 });
  await expect(page.getByTestId('advance-stage')).toBeEnabled();
  await advance(page);
  await expect(page.getByTestId('record-stage')).toContainText('Thyroid ultrasound');
});

test('[REQ-PATH-2] the ultrasound stage waits until a scan is recorded', async ({ page }) => {
  await openRecord(page, 'p2'); // stage 2 with TSH and free T4 in
  await advance(page);
  await expect(page.getByTestId('record-stage')).toContainText('Thyroid ultrasound');
  await expect(page.getByTestId('advance-stage')).toBeDisabled();
  await expect(page.getByTestId('advance-missing')).toContainText(/scan/i);
  await addScan(page); // "no nodules" counts as recorded
  await expect(page.getByTestId('advance-stage')).toBeEnabled();
});

test('[REQ-PATH-2] the treatment decision stage waits until the clinician records the decision', async ({ page }) => {
  await openRecord(page, 'p4');
  await expect(page.getByTestId('advance-stage')).toBeDisabled();
  await expect(page.getByTestId('advance-missing')).toContainText(/decision/i);
  await addDecision(page, 'levothyroxine', 50);
  await advance(page);
  await expect(page.getByTestId('record-stage')).toContainText('Follow-up');
});

test('[REQ-PATH-2] follow-up cannot move to stable before two in-range follow-ups in a row; stable is the last stage', async ({ page }) => {
  await openRecord(page, 'p5'); // latest TSH 0.2 is out of range
  await expect(page.getByTestId('advance-stage')).toBeDisabled();
  await expect(page.getByTestId('advance-missing')).toContainText(/follow-up/i);
  await openRecord(page, 'p7');
  await expect(page.getByTestId('record-stage')).toContainText('Stable');
  await expect(page.getByTestId('advance-stage')).toHaveCount(0);
});

test('[REQ-PATH-3] a dose change keeps the patient in follow-up and schedules the next lab 6 weeks later', async ({ page }) => {
  await openRecord(page, 'p5');
  await adjustDose(page, 100);
  await expect(page.getByTestId('record-stage')).toContainText('Follow-up');
  await expect(page.getByTestId('next-lab-date')).toHaveText('2027-01-12'); // 2026-12-01 + 6 weeks
  const doses = page.getByTestId('dose-row').getByTestId('dose-value');
  await expect(doses).toHaveCount(3);
  await expect(doses.first()).toContainText('100');
});

test('[REQ-PATH-4] visits and stage changes join one record, newest first, with who and when', async ({ page }) => {
  await openRecord(page, 'p2');
  const entries = page.getByTestId('record-timeline').getByTestId('timeline-entry');
  await expect(entries.first()).toBeVisible(); // wait for the record to load before counting
  const before = await entries.count();
  await addVisit(page, 'Feeling a little better.');
  await expect(entries).toHaveCount(before + 1);
  await expect(entries.first()).toHaveAttribute('data-kind', 'visit');
  await expect(entries.first().getByTestId('entry-by')).toContainText('Marković');
  await expect(entries.first().getByTestId('entry-at')).not.toBeEmpty();
  await advance(page);
  await expect(entries).toHaveCount(before + 2);
  await expect(entries.first()).toHaveAttribute('data-kind', 'stage-change');
  const dates = (await entries.evaluateAll((els) => els.map((e) => (e.getAttribute('data-at') ?? '').slice(0, 10))));
  expect(dates, 'newest first').toEqual([...dates].sort().reverse());
});

test('[REQ-PATH-4] nothing is deleted or overwritten', async ({ page }) => {
  await openRecord(page, 'p5');
  const entries = page.getByTestId('record-timeline').getByTestId('timeline-entry');
  const before = await entries.getByTestId('entry-text').allTextContents();
  await adjustDose(page, 100);
  const after = await entries.getByTestId('entry-text').allTextContents();
  for (const text of before) expect(after).toContain(text);
  await expect(page.getByTestId('dose-row').getByTestId('dose-value').filter({ hasText: '50' })).toHaveCount(1);
  await expect(page.getByTestId('dose-row').getByTestId('dose-value').filter({ hasText: '75' })).toHaveCount(1);
  await expect(page.getByTestId('entry-delete')).toHaveCount(0);
  await expect(page.getByTestId('entry-edit')).toHaveCount(0);
});

test('[REQ-PATH-4] a stage change survives a reload (the record is kept)', async ({ page }) => {
  await openRecord(page, 'p3');
  await advance(page);
  await page.reload();
  await expect(page.getByTestId('record-stage')).toContainText('Treatment decision');
  await expect(page.getByTestId('record-stage-since')).toHaveText('2026-12-01');
});
