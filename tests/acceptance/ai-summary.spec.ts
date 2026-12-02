// Acceptance tests of the AI record summary: REQ-AI-1 .. REQ-AI-4.
// They are written against the UI that is still to be built and fail until the screens exist.
//
// TEST ID CONTRACT, patient record /patients/:id (clinician):
//   summary-panel           the AI summary section
//   summary-status          data-status = none | draft | approved | rejected | outdated; text "Draft, not yet approved" while a draft
//   summary-text            the summary text, sentence by sentence (REQ-AI-4)
//   summary-sentence        one per sentence; data-sources = the ids of the record entries behind it, space-separated
//   summary-source          a button (44px) in a sentence, one per entry behind it; data-entry = the entry id; tapping it scrolls to the entry
//   summary-sentence-edited shown in a sentence the clinician changed: it has no linked entry
//   Record entries a source points at: lab-row / scan-row / dose-row have id "entry-<entryId>" and data-entry; visits and treatments
//   in the timeline (timeline-entry) have id "tl-<entryId>". The entry shown by a source has data-highlighted="true".
//   summary-confidence      e.g. "82%"
//   summary-approve         approve as is
//   summary-edit            opens the editor; summary-edit-text (textarea) and summary-edit-save ("Save and approve")
//   summary-reject          opens the reject form; summary-reject-reason (input) and summary-reject-confirm (disabled while the reason is empty)
//   summary-request-draft   ask the AI for a new draft (shown when there is none, it was rejected or it is outdated)
//   summary-outdated        notice shown when a record entry is newer than the summary
//   The AI never changes the record: only the clinician's buttons above change anything.
// Audit (/audit): audit-entry data-kind summary-drafted | summary-approved | summary-edited | summary-rejected, data-patient, audit-what, audit-after.
// Patient view (/my-pathway): pathway-summary / pathway-no-summary, see patient-view.spec.ts.
import { expect, test } from '@playwright/test';
import { addVisit, asClinician, asPatient, openRecord, seed } from './helpers';

test('[REQ-AI-1] the AI drafts a summary marked draft, with the entries it used and a confidence', async ({ page }) => {
  await openRecord(page, 'p4');
  await expect(page.getByTestId('summary-status')).toHaveAttribute('data-status', 'draft');
  await expect(page.getByTestId('summary-status')).toContainText('Draft, not yet approved');
  await expect(page.getByTestId('summary-text')).not.toBeEmpty();
  expect(await page.getByTestId('summary-source').count()).toBeGreaterThan(0);
  await expect(page.getByTestId('summary-confidence')).toContainText('82');
});

test('[REQ-AI-2] the clinician approves the draft and the decision is logged', async ({ page }) => {
  await openRecord(page, 'p4');
  await page.getByTestId('summary-approve').click();
  await expect(page.getByTestId('summary-status')).toHaveAttribute('data-status', 'approved');
  await asClinician(page, '/audit');
  await expect(page.locator('[data-testid="audit-entry"][data-kind="summary-approved"][data-patient="p4"]')).toHaveCount(1);
});

test('[REQ-AI-2] the clinician edits the draft, then approves it; the edit is logged', async ({ page }) => {
  await openRecord(page, 'p4');
  await page.getByTestId('summary-edit').click();
  await page.getByTestId('summary-edit-text').fill('Your thyroid is underactive. Your doctor will explain the treatment on 2 December.');
  await page.getByTestId('summary-edit-save').click();
  await expect(page.getByTestId('summary-status')).toHaveAttribute('data-status', 'approved');
  await expect(page.getByTestId('summary-text')).toContainText('underactive');
  await asClinician(page, '/audit');
  await expect(page.locator('[data-testid="audit-entry"][data-kind="summary-edited"][data-patient="p4"]')).toHaveCount(1);
  await asPatient(page, 'p4');
  await expect(page.getByTestId('pathway-summary')).toContainText('underactive');
});

test('[REQ-AI-2] the clinician rejects the draft with a reason; the rejection is logged and the patient sees nothing', async ({ page }) => {
  await openRecord(page, 'p4');
  await page.getByTestId('summary-reject').click();
  await expect(page.getByTestId('summary-reject-confirm')).toBeDisabled(); // a reason is required
  await page.getByTestId('summary-reject-reason').fill('Too vague about the next step.');
  await page.getByTestId('summary-reject-confirm').click();
  await expect(page.getByTestId('summary-status')).toHaveAttribute('data-status', 'rejected');
  await expect(page.getByTestId('summary-request-draft')).toBeVisible();
  await asClinician(page, '/audit');
  const entry = page.locator('[data-testid="audit-entry"][data-kind="summary-rejected"][data-patient="p4"]');
  await expect(entry).toHaveCount(1);
  await expect(entry).toContainText('Too vague about the next step.');
  await asPatient(page, 'p4');
  await expect(page.getByTestId('pathway-summary')).toHaveCount(0);
});

test('[REQ-AI-2] the AI holds no approval right: a patient has no approve, edit or reject controls', async ({ page }) => {
  await asPatient(page, 'p4');
  for (const id of ['summary-approve', 'summary-edit', 'summary-reject', 'summary-request-draft']) await expect(page.getByTestId(id)).toHaveCount(0);
});

test('[REQ-AI-3] only the approved version reaches the patient view', async ({ page }) => {
  await asPatient(page, 'p4');
  await expect(page.getByTestId('pathway-no-summary')).toBeVisible(); // draft exists, not shown
  await asClinician(page, '/patients/p4');
  await page.getByTestId('summary-approve').click();
  await asPatient(page, 'p4');
  await expect(page.getByTestId('pathway-summary')).not.toBeEmpty();
});

test('[REQ-AI-3] a new record entry makes the approved summary out of date and a new draft is needed', async ({ page }) => {
  await openRecord(page, 'p7');
  await expect(page.getByTestId('summary-status')).toHaveAttribute('data-status', 'approved');
  await addVisit(page, 'Annual check-up booked; no new symptoms.');
  await expect(page.getByTestId('summary-status')).toHaveAttribute('data-status', 'outdated');
  await expect(page.getByTestId('summary-outdated')).toBeVisible();
  await page.getByTestId('summary-request-draft').click();
  await expect(page.getByTestId('summary-status')).toHaveAttribute('data-status', 'draft');
  await expect(page.getByTestId('summary-status')).toContainText('Draft, not yet approved');
});

test('[REQ-AI-4] each sentence of the draft carries the record entries behind it; still a draft with a confidence', async ({ page }) => {
  await openRecord(page, 'p4');
  await expect(page.getByTestId('summary-status')).toContainText('Draft, not yet approved');
  await expect(page.getByTestId('summary-confidence')).toContainText('82');
  const sentences = page.getByTestId('summary-sentence');
  await expect(sentences).toHaveCount(3);
  await expect(sentences.nth(0)).toContainText('thyroid is working more slowly');
  await expect(sentences.nth(0).getByTestId('summary-source')).toHaveCount(2);
  await expect(sentences.nth(0).locator('[data-testid="summary-source"][data-entry="p4-lab-1"]')).toContainText('Lab 2026-11-09');
  await expect(sentences.nth(1)).toHaveAttribute('data-sources', 'p4-scan-1');
  await expect(sentences.nth(1).getByTestId('summary-source')).toHaveText('Ultrasound 2026-11-16');
});

test('[REQ-AI-4] tapping a source jumps to and highlights that lab, scan or visit in the record', async ({ page }) => {
  await openRecord(page, 'p4');
  await page.locator('[data-testid="summary-source"][data-entry="p4-lab-1"]').first().click();
  const lab = page.locator('#entry-p4-lab-1');
  await expect(lab).toHaveAttribute('data-testid', 'lab-row');
  await expect(lab).toHaveAttribute('data-highlighted', 'true');
  await expect(lab).toBeInViewport();
  await page.locator('[data-testid="summary-source"][data-entry="p4-scan-1"]').click();
  const scan = page.locator('#entry-p4-scan-1');
  await expect(scan).toHaveAttribute('data-highlighted', 'true');
  await expect(scan).toBeInViewport();
  await expect(lab).not.toHaveAttribute('data-highlighted', 'true'); // one entry at a time
  await page.locator('[data-testid="summary-source"][data-entry="p4-visit-1"]').first().click();
  const visit = page.locator('#tl-p4-visit-1');
  await expect(visit).toHaveAttribute('data-kind', 'visit');
  await expect(visit).toHaveAttribute('data-highlighted', 'true');
  await expect(visit).toBeInViewport();
});

test('[REQ-AI-4] a dose source highlights the dose, and a new draft links every sentence', async ({ page }) => {
  await openRecord(page, 'p7');
  await addVisit(page, 'Annual check-up booked; no new symptoms.');
  await page.getByTestId('summary-request-draft').click();
  await expect(page.getByTestId('summary-status')).toHaveAttribute('data-status', 'draft');
  for (const s of await page.getByTestId('summary-sentence').all()) expect(await s.getByTestId('summary-source').count()).toBeGreaterThan(0);
  await page.locator('[data-testid="summary-source"][data-entry="p7-tr-2"]').first().click();
  const dose = page.locator('#entry-p7-tr-2');
  await expect(dose).toHaveAttribute('data-testid', 'dose-row');
  await expect(dose).toHaveAttribute('data-highlighted', 'true');
  await expect(dose).toBeInViewport();
});

test('[REQ-AI-4] an edited summary keeps the sources of the sentences left unchanged', async ({ page }) => {
  await openRecord(page, 'p4');
  await page.getByTestId('summary-edit').click();
  await page.getByTestId('summary-edit-text').fill('Your thyroid is underactive. The ultrasound found no nodules.');
  await page.getByTestId('summary-edit-save').click();
  await expect(page.getByTestId('summary-status')).toHaveAttribute('data-status', 'approved');
  const sentences = page.getByTestId('summary-sentence');
  await expect(sentences).toHaveCount(2);
  await expect(sentences.nth(0).getByTestId('summary-source')).toHaveCount(0);
  await expect(sentences.nth(0).getByTestId('summary-sentence-edited')).toBeVisible();
  await expect(sentences.nth(1)).toHaveAttribute('data-sources', 'p4-scan-1');
  await sentences.nth(1).getByTestId('summary-source').click();
  await expect(page.locator('#entry-p4-scan-1')).toHaveAttribute('data-highlighted', 'true');
});

for (const theme of ['light', 'dark'] as const) {
  test(`[REQ-AI-4] source chips are 44px tap targets in Serbian at 360px with no horizontal scroll (${theme})`, async ({ page }) => {
    await page.setViewportSize({ width: 360, height: 800 });
    await page.goto(`/patients/p4?role=clinician&lang=sr&theme=${theme}`);
    await expect(page.getByTestId('summary-status')).toHaveText('Нацрт, још није одобрен');
    const chips = page.getByTestId('summary-source');
    await expect(chips.first()).toBeVisible();
    await expect(page.locator('[data-testid="summary-source"][data-entry="p4-scan-1"]')).toContainText('2026-11-16');
    for (const c of await chips.all()) expect((await c.boundingBox())!.height).toBeGreaterThanOrEqual(44);
    expect(await page.evaluate(() => document.documentElement.scrollWidth - document.documentElement.clientWidth)).toBeLessThanOrEqual(0);
    await page.locator('[data-testid="summary-source"][data-entry="p4-scan-1"]').click();
    await expect(page.locator('#entry-p4-scan-1')).toBeInViewport();
  });
}

test('[REQ-AI-4] saved demo data without sentences loads as one sentence backed by every entry used', async ({ page }) => {
  const old = JSON.parse(JSON.stringify(seed)) as { summaries: Record<string, unknown>[] };
  for (const s of old.summaries) delete s.sentences;
  await page.addInitScript((data) => {
    if (!localStorage.getItem('healthcare-demo:v1')) localStorage.setItem('healthcare-demo:v1', JSON.stringify({ version: 1, data: { clinic: data } }));
  }, old);
  await openRecord(page, 'p4');
  await expect(page.getByTestId('summary-sentence')).toHaveCount(1);
  await expect(page.getByTestId('summary-sentence')).toHaveAttribute('data-sources', 'p4-visit-1 p4-lab-1 p4-scan-1');
  await expect(page.getByTestId('summary-status')).toHaveAttribute('data-status', 'draft');
});
