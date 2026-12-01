// Acceptance tests of the patient view: REQ-PV-1 .. REQ-PV-4.
// They are written against the UI that is still to be built and fail until the screens exist.
//
// TEST ID CONTRACT, /my-pathway (role=patient&patient=<id>):
//   pathway-patient-name    the patient's own name (English), e.g. "Ana Petrović"
//   pathway-stage-1 .. 6    the six stages in calm wording; data-state = done | current | upcoming
//   pathway-next            what comes next and when, in plain language (Patient.next.plain in src/domain/data.ts)
//   pathway-summary         the approved plain-language summary text (only when one is approved)
//   pathway-no-summary      shown instead when there is no approved summary yet
//   The view has NO flag-item, no rule IDs (TSH-HIGH, ...), no summary-approve/-edit/-reject, no draft text.
// Access control:
//   A patient who opens /patients or /patients/<other id> sees no patient list and no other patient's data:
//   render test id access-denied (or redirect to /my-pathway). The nav has no "Patients" link for a patient.
// Clinician record (for the approval step): summary-approve, see ai-summary.spec.ts.
import { expect, test } from '@playwright/test';
import { asClinician, asPatient, seed } from './helpers';

test('[REQ-PV-1] the patient sees the six stages, where they are and what comes next', async ({ page }) => {
  await asPatient(page, 'p3');
  for (let n = 1; n <= 6; n++) await expect(page.getByTestId(`pathway-stage-${n}`)).toBeVisible();
  for (const n of [1, 2]) await expect(page.getByTestId(`pathway-stage-${n}`)).toHaveAttribute('data-state', 'done');
  await expect(page.getByTestId('pathway-stage-3')).toHaveAttribute('data-state', 'current');
  for (const n of [4, 5, 6]) await expect(page.getByTestId(`pathway-stage-${n}`)).toHaveAttribute('data-state', 'upcoming');
  const p3 = seed.patients.find((p) => p.id === 'p3')!;
  await expect(page.getByTestId('pathway-next')).toContainText(p3.next.plain.en);
});

test('[REQ-PV-1] every patient sees their own current stage', async ({ page }) => {
  const stage: Record<string, number> = { p1: 1, p2: 2, p3: 3, p4: 4, p5: 5, p6: 5, p7: 6 };
  for (const p of seed.patients) {
    await asPatient(page, p.id);
    await expect(page.getByTestId(`pathway-stage-${stage[p.id]}`)).toHaveAttribute('data-state', 'current');
  }
});

test('[REQ-PV-2] no raw flags and no rule names in the patient view', async ({ page }) => {
  for (const id of ['p4', 'p5', 'p6']) { // patients with open flags
    await asPatient(page, id);
    await expect(page.getByTestId('pathway-next')).toBeVisible();
    await expect(page.getByTestId('flag-item')).toHaveCount(0);
    const text = await page.locator('main').innerText();
    for (const rule of ['TSH-HIGH', 'TSH-LOW-TREATED', 'FT4-LOW', 'NODULE-SIZE', 'LABS-OVERDUE']) expect(text).not.toContain(rule);
    expect(text).not.toMatch(/\bv[12]\b/);
  }
});

test('[REQ-PV-3] the patient sees the approved summary and never a draft', async ({ page }) => {
  await asPatient(page, 'p7'); // approved
  await expect(page.getByTestId('pathway-summary')).toContainText('75 µg');
  await asPatient(page, 'p4'); // only a draft exists
  await expect(page.getByTestId('pathway-summary')).toHaveCount(0);
  await expect(page.getByTestId('pathway-no-summary')).toBeVisible();
  await expect(page.locator('main')).not.toContainText('working more slowly'); // the draft's text
  await expect(page.locator('main')).not.toContainText(/draft/i);
});

test('[REQ-PV-3] once the clinician approves the draft, the patient sees it', async ({ page }) => {
  await asClinician(page, '/patients/p4');
  await page.getByTestId('summary-approve').click();
  await asPatient(page, 'p4');
  await expect(page.getByTestId('pathway-summary')).toContainText('working more slowly');
  await expect(page.getByTestId('pathway-no-summary')).toHaveCount(0);
});

test('[REQ-PV-4] a patient sees only their own record', async ({ page }) => {
  await asPatient(page, 'p1');
  await expect(page.getByTestId('pathway-patient-name')).toHaveText('Ana Petrović');
  await expect(page.locator('.sidebar .nav').getByRole('link', { name: 'Patients' })).toHaveCount(0);
  for (const path of ['/patients', '/patients/p2']) {
    await asPatient(page, 'p1', path);
    await expect(page.getByTestId('patient-list')).toHaveCount(0);
    await expect(page.getByTestId('record-timeline')).toHaveCount(0);
    await expect(page.locator('main')).not.toContainText('Milica'); // main: the role picker in the top bar lists every sample patient
    await expect(page.locator('main')).not.toContainText('Marko Nikolić');
  }
});

test('[REQ-PV-4] switching the patient switches the whole view', async ({ page }) => {
  await asPatient(page, 'p1');
  await page.getByTestId('deskbar').getByTestId('patient-select-side').selectOption('p6');
  await expect(page.getByTestId('pathway-patient-name')).toHaveText('Dragana Pavlović');
  await expect(page.locator('main')).not.toContainText('Ana Petrović'); // main: the patient picker lists every sample patient
});
