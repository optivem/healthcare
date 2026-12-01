// Acceptance tests of the AI record summary: REQ-AI-1 .. REQ-AI-3.
// They are written against the UI that is still to be built and fail until the screens exist.
//
// TEST ID CONTRACT, patient record /patients/:id (clinician):
//   summary-panel           the AI summary section
//   summary-status          data-status = none | draft | approved | rejected | outdated; text "Draft, not yet approved" while a draft
//   summary-text            the summary text
//   summary-source          one per record entry the draft used (at least one for a draft)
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
import { addVisit, asClinician, asPatient, openRecord } from './helpers';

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
