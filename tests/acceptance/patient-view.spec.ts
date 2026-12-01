// Acceptance tests of the patient view: REQ-PV-1 .. REQ-PV-4.
// They are written against the UI that is still to be built and fail until the screens exist.
//
// TEST ID CONTRACT, /my-pathway (role=patient&patient=<id>):
//   pathway-patient-name    the patient's own name (English), e.g. "Ana Petrović"
//   pathway-stage-1 .. 6    the six stages in calm wording; data-state = done | current | upcoming
//   pathway-next            what comes next and when, in plain language (Patient.next.plain in src/domain/data.ts)
//   pathway-summary         the approved plain-language summary text (only when one is approved)
//   pathway-no-summary      shown instead when there is no approved summary yet
//   pathway-tasks           the to-do list under "What comes next" (REQ-PV-5): pathway-task per task (data-kind = prep | step,
//                           data-answer = "" | understood | questions) with pathway-task-text, task-understood and task-questions buttons
//   access-log              who looked at the record (REQ-PV-6): access-entry (data-kind) with access-what, access-who, access-when
// Clinician side of the tasks: patient-questions in the patient list row; record-questions card with record-question per task and
//   questions-answered (button) on the record; audit kinds task-understood, task-questions, questions-answered, record-viewed.
//   The view has NO flag-item, no rule IDs (TSH-HIGH, ...), no summary-approve/-edit/-reject, no draft text.
// Access control:
//   A patient who opens /patients or /patients/<other id> sees no patient list and no other patient's data:
//   render test id access-denied (or redirect to /my-pathway). The nav has no "Patients" link for a patient.
// Clinician record (for the approval step): summary-approve, see ai-summary.spec.ts.
import { expect, test } from '@playwright/test';
import { asClinician, asPatient, openRecord, seed } from './helpers';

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

test('[REQ-PV-5] the next step and its preparation are tasks the patient can answer', async ({ page }) => {
  await asPatient(page, 'p4');
  const tasks = page.getByTestId('pathway-task');
  await expect(tasks).toHaveCount(2);
  await expect(tasks.nth(0)).toHaveAttribute('data-kind', 'prep');
  await expect(tasks.nth(0).getByTestId('pathway-task-text')).toContainText('list of the medicines');
  await expect(tasks.nth(1)).toHaveAttribute('data-kind', 'step');
  await tasks.nth(0).getByTestId('task-understood').click();
  await expect(tasks.nth(0)).toHaveAttribute('data-answer', 'understood');
  await page.reload();
  await expect(page.getByTestId('pathway-task').nth(0)).toHaveAttribute('data-answer', 'understood'); // saved
  for (const b of await page.locator('.pw-task-answers button').all()) expect((await b.boundingBox())!.height).toBeGreaterThanOrEqual(44);
});

test('[REQ-PV-5] "I have questions" reaches the clinician\'s list and record; both answers are logged with who and when', async ({ page }) => {
  await asPatient(page, 'p3');
  await page.getByTestId('pathway-task').nth(0).getByTestId('task-questions').click();
  await page.getByTestId('pathway-task').nth(1).getByTestId('task-understood').click();
  await asClinician(page, '/patients');
  await expect(page.getByTestId('patient-row-p3').getByTestId('patient-questions')).toBeVisible();
  await expect(page.getByTestId('patient-row-p1').getByTestId('patient-questions')).toHaveCount(0);
  await openRecord(page, 'p3');
  await expect(page.getByTestId('record-question')).toHaveCount(1);
  await expect(page.getByTestId('record-question')).toContainText('questions you have about the scan');
  await page.getByTestId('questions-answered').click();
  await expect(page.getByTestId('record-questions')).toHaveCount(0);
  await asClinician(page, '/audit');
  await page.getByTestId('audit-filter-patient').selectOption('p3');
  for (const kind of ['task-questions', 'task-understood']) {
    const e = page.locator(`[data-testid="audit-entry"][data-kind="${kind}"]`);
    await expect(e).toHaveCount(1);
    await expect(e.getByTestId('audit-by')).toHaveText('Patient');
    await expect(e.getByTestId('audit-time')).not.toBeEmpty();
  }
  await expect(page.locator('[data-testid="audit-entry"][data-kind="questions-answered"] [data-testid="audit-by"]')).toContainText('Marković');
});

test('[REQ-PV-5] the tasks never show a flag, a rule or a draft', async ({ page }) => {
  await asPatient(page, 'p4');
  const text = await page.getByTestId('pathway-tasks').innerText();
  for (const word of ['TSH-HIGH', 'FT4-LOW', 'flag', 'draft', 'working more slowly']) expect(text).not.toContain(word);
});

test('[REQ-PV-6] the patient sees who opened or changed their record, and when', async ({ page }) => {
  await asClinician(page, '/patients/p2'); // the clinician opens the record today
  await expect(page.getByTestId('record-timeline')).toBeVisible();
  await asPatient(page, 'p2');
  const first = page.getByTestId('access-entry').first();
  await expect(first).toHaveAttribute('data-kind', 'record-viewed');
  await expect(first.getByTestId('access-what')).toHaveText('Opened your record');
  await expect(first.getByTestId('access-who')).toContainText('Dr. Jelena Marković');
  await expect(first.getByTestId('access-who')).toContainText('Clinician');
  await expect(first.getByTestId('access-when')).toContainText('2026-12-01');
  await expect(page.locator('[data-testid="access-entry"][data-kind="stage-changed"]').first()).toBeVisible();
});

test('[REQ-PV-6] the access log shows only the patient\'s own entries, with no rules, flags or drafts', async ({ page }) => {
  await asPatient(page, 'p4');
  await expect(page.getByTestId('access-entry').first()).toBeVisible(); // wait for the data before reading the entries
  const kinds = await page.getByTestId('access-entry').evaluateAll((els) => els.map((e) => e.getAttribute('data-kind')));
  expect(kinds.length).toBeGreaterThan(0);
  for (const k of kinds) expect(['record-viewed', 'record-entry', 'stage-changed', 'summary-approved', 'questions-answered']).toContain(k);
  const text = await page.getByTestId('access-log').innerText();
  for (const word of ['TSH-HIGH', 'FT4-LOW', 'v1', 'v2', 'Draft', 'drafted', 'AI assistant', 'System']) expect(text).not.toContain(word);
  await asClinician(page, '/patients/p7');
  await expect(page.getByTestId('record-timeline')).toBeVisible();
  await asPatient(page, 'p4');
  await expect(page.locator('[data-testid="access-entry"] [data-testid="access-when"]').first()).not.toContainText('2026-12-01'); // p7's view is not in p4's log
});
