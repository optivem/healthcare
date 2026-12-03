// Acceptance tests of the patient's next-step to-do list: REQ-PV-5; the clinician resolving a question: REQ-CW-8.
//
// TEST ID CONTRACT, /my-pathway (role=patient&patient=<id>):
//   pathway-tasks           the to-do list of the next step
//   pathway-task            one task; data-task = task id, data-kind = step | prep, data-answer = "" | understood | questions
//     pathway-next          (inside the step task) the next step in plain language (Patient.next.plain)
//     pathway-task-text     (inside a preparation task) what to do before the step
//     task-understand       button "I understand" (aria-pressed when chosen; disabled for the clinician's preview)
//     task-questions        button "I have questions"
//     task-answer-note      calm confirmation once answered ("talked through" once the clinician resolved the question)
//   pathway-task data-resolved = true | false   true when the clinician marked the question as talked through
// Patient list (/patients, clinician):
//   patient-row-<id> > patient-questions   shown only when the patient has questions about a task of the next step
// Record (/patients/<id>, clinician):
//   record-tasks            the patient's to-do with answers; record-task (data-task, data-answer, data-resolved) > record-task-answer,
//                           record-task-resolved (who and when the question was talked through)
//   record-questions        shown only when the patient has open questions; lists the tasks
//     record-question       one open question (data-task) > question-resolve   button "Talked through" (44px), clinician only
// Audit (/audit): audit-entry data-kind = task-understood | task-questions | question-resolved, data-patient, audit-by, audit-time, audit-after.
// Saved state: localStorage "healthcare-demo:v1" = { version: 1, data: { clinic } }; a patient without next.tasks loads with one task.
import { expect, test, type Page } from '@playwright/test';
import { asClinician, asPatient, auditEntries, openRecord, seed, TODAY } from './helpers';

const tasks = (page: Page) => page.getByTestId('pathway-task');

test('[REQ-PV-5] the next step and its preparation are shown as tasks in plain words', async ({ page }) => {
  await asPatient(page, 'p7');
  const p7 = seed.patients.find((p) => p.id === 'p7')!;
  await expect(tasks(page)).toHaveCount(p7.next.tasks.length);
  await expect(tasks(page).first()).toHaveAttribute('data-kind', 'step');
  await expect(tasks(page).first().getByTestId('pathway-next')).toHaveText(p7.next.plain.en);
  const prep = tasks(page).nth(1);
  await expect(prep).toHaveAttribute('data-kind', 'prep');
  await expect(prep.getByTestId('pathway-task-text')).toContainText('blood test');
  for (const k of await tasks(page).all()) {
    await expect(k).toHaveAttribute('data-answer', '');
    await expect(k.getByTestId('task-understand')).toHaveText('I understand');
    await expect(k.getByTestId('task-questions')).toHaveText('I have questions');
  }
});

test('[REQ-PV-5] "I understand" is kept and logged in the audit trail with who and when', async ({ page }) => {
  await asPatient(page, 'p1');
  const step = tasks(page).first();
  await step.getByTestId('task-understand').click();
  await expect(step).toHaveAttribute('data-answer', 'understood');
  await expect(step.getByTestId('task-understand')).toHaveAttribute('aria-pressed', 'true');
  await expect(step.getByTestId('task-answer-note')).toBeVisible();
  await asPatient(page, 'p1');
  await expect(tasks(page).first()).toHaveAttribute('data-answer', 'understood');

  await asClinician(page, '/patients');
  await expect(page.getByTestId('patient-row-p1').getByTestId('patient-questions')).toHaveCount(0);
  await asClinician(page, '/audit');
  const e = auditEntries(page, 'task-understood');
  await expect(e).toHaveCount(1);
  await expect(e).toHaveAttribute('data-patient', 'p1');
  await expect(e.getByTestId('audit-by')).toHaveText('Patient');
  await expect(e.getByTestId('audit-time')).toContainText(TODAY);
  await expect(e.getByTestId('audit-after')).toHaveText('understood');
});

test('[REQ-PV-5] "I have questions" shows on the clinician\'s patient list and record and in the audit trail', async ({ page }) => {
  await asPatient(page, 'p5');
  const prep = tasks(page).nth(1);
  const text = await prep.getByTestId('pathway-task-text').innerText();
  await prep.getByTestId('task-questions').click();
  await expect(prep).toHaveAttribute('data-answer', 'questions');

  await asClinician(page, '/patients');
  await expect(page.getByTestId('patient-row-p5').getByTestId('patient-questions')).toBeVisible();
  for (const id of ['p1', 'p2', 'p3', 'p4', 'p6', 'p7']) await expect(page.getByTestId(`patient-row-${id}`).getByTestId('patient-questions')).toHaveCount(0);

  await openRecord(page, 'p5');
  await expect(page.getByTestId('record-questions')).toContainText(text);
  const answered = page.locator('[data-testid="record-task"][data-answer="questions"]');
  await expect(answered).toHaveCount(1);
  await expect(answered.getByTestId('record-task-answer')).toHaveText('I have questions');
  await expect(answered).toContainText(TODAY);
  await page.setViewportSize({ width: 360, height: 800 });
  for (const path of ['/patients', '/patients/p5']) {
    await asClinician(page, path);
    await expect(page.getByTestId(path === '/patients' ? 'patient-questions' : 'record-questions')).toBeVisible();
    expect(await page.evaluate(() => document.documentElement.scrollWidth - document.documentElement.clientWidth)).toBeLessThanOrEqual(0);
  }
  await page.setViewportSize({ width: 1280, height: 800 });
  await openRecord(page, 'p6');
  await expect(page.getByTestId('record-questions')).toHaveCount(0);

  await asClinician(page, '/audit');
  const e = auditEntries(page, 'task-questions');
  await expect(e).toHaveCount(1);
  await expect(e).toHaveAttribute('data-patient', 'p5');
  await expect(e.getByTestId('audit-by')).toHaveText('Patient');
  await expect(e.getByTestId('audit-what')).toContainText(text);
});

test('[REQ-PV-5] changing an answer is logged too, before and after', async ({ page }) => {
  await asPatient(page, 'p3');
  const step = tasks(page).first();
  await step.getByTestId('task-questions').click();
  await expect(step).toHaveAttribute('data-answer', 'questions');
  await step.getByTestId('task-understand').click();
  await expect(step).toHaveAttribute('data-answer', 'understood');
  await asClinician(page, '/patients');
  await expect(page.getByTestId('patient-row-p3').getByTestId('patient-questions')).toHaveCount(0);
  await asClinician(page, '/audit');
  const changed = auditEntries(page, 'task-understood');
  await expect(changed.getByTestId('audit-before')).toHaveText('questions');
  await expect(changed.getByTestId('audit-after')).toHaveText('understood');
  await expect(auditEntries(page, 'task-questions')).toHaveCount(1);
});

test('[REQ-PV-5] the clinician\'s preview shows the tasks but cannot answer for the patient', async ({ page }) => {
  await asClinician(page, '/my-pathway');
  await expect(tasks(page).first()).toBeVisible();
  for (const b of await page.getByTestId('task-understand').all()) await expect(b).toBeDisabled();
  for (const b of await page.getByTestId('task-questions').all()) await expect(b).toBeDisabled();
});

test('[REQ-PV-5] a new next step brings a new to-do list', async ({ page }) => {
  await asPatient(page, 'p1');
  await tasks(page).first().getByTestId('task-questions').click();
  await expect(tasks(page).first()).toHaveAttribute('data-answer', 'questions');
  await openRecord(page, 'p1');
  await page.getByTestId('advance-stage').click(); // p1 has a visit: First visit is done
  await expect(page.getByTestId('record-questions')).toHaveCount(0);
  await asPatient(page, 'p1');
  for (const k of await tasks(page).all()) await expect(k).toHaveAttribute('data-answer', '');
  await asClinician(page, '/audit');
  await expect(auditEntries(page, 'task-questions')).toHaveCount(1); // the answer stays in the audit trail
});

for (const theme of ['light', 'dark']) {
  test(`[REQ-PV-5] at 360px the answers are 44px tap targets with no horizontal scroll (${theme})`, async ({ page }) => {
    await page.setViewportSize({ width: 360, height: 800 });
    await page.goto(`/my-pathway?role=patient&patient=p5&lang=sr&theme=${theme}`);
    await expect(tasks(page).first()).toBeVisible();
    await expect(tasks(page).first().getByTestId('task-understand')).toHaveText('Разумем');
    await expect(tasks(page).first().getByTestId('task-questions')).toHaveText('Имам питања');
    for (const b of [...await page.getByTestId('task-understand').all(), ...await page.getByTestId('task-questions').all()]) {
      const box = (await b.boundingBox())!;
      expect(box.height).toBeGreaterThanOrEqual(44);
      expect(box.x + box.width).toBeLessThanOrEqual(360);
    }
    expect(await page.evaluate(() => document.documentElement.scrollWidth - document.documentElement.clientWidth)).toBeLessThanOrEqual(0);
  });
}

test('[REQ-PV-5] the patient never sees a flag or a draft next to the tasks', async ({ page }) => {
  await asPatient(page, 'p4'); // open flags and a draft summary
  await tasks(page).first().getByTestId('task-questions').click();
  await expect(tasks(page).first()).toHaveAttribute('data-answer', 'questions');
  await expect(page.getByTestId('flag-item')).toHaveCount(0);
  const text = await page.locator('main').innerText();
  for (const rule of ['TSH-HIGH', 'FT4-LOW']) expect(text).not.toContain(rule);
  expect(text).not.toMatch(/draft/i);
});

test('[REQ-PV-5] demo data saved before tasks existed still loads, with the next step as the only task', async ({ page }) => {
  const old = JSON.parse(JSON.stringify(seed)) as { patients: { next: Record<string, unknown> }[] };
  for (const p of old.patients) delete p.next.tasks;
  await page.addInitScript((data) => {
    if (!localStorage.getItem('healthcare-demo:v1')) localStorage.setItem('healthcare-demo:v1', JSON.stringify({ version: 1, data: { clinic: data } }));
  }, old);
  await asPatient(page, 'p2');
  await expect(tasks(page)).toHaveCount(1);
  await expect(page.getByTestId('pathway-next')).toHaveText(seed.patients.find((p) => p.id === 'p2')!.next.plain.en);
  await tasks(page).first().getByTestId('task-questions').click();
  await asClinician(page, '/patients');
  await expect(page.getByTestId('patient-row-p2').getByTestId('patient-questions')).toBeVisible();
});

test('[REQ-CW-8] the clinician marks a question as talked through: logged, off the list, calm for the patient', async ({ page }) => {
  await asPatient(page, 'p5');
  const prep = tasks(page).nth(1);
  const id = await prep.getAttribute('data-task');
  await prep.getByTestId('task-questions').click();
  await expect(prep).toHaveAttribute('data-answer', 'questions');
  await expect(prep).toHaveAttribute('data-resolved', 'false');

  await openRecord(page, 'p5');
  const q = page.getByTestId('record-question');
  await expect(q).toHaveCount(1);
  await expect(q).toHaveAttribute('data-task', id!);
  await expect(q.getByTestId('question-resolve')).toHaveText('Talked through');
  await q.getByTestId('question-resolve').click();
  await expect(page.getByTestId('record-questions')).toHaveCount(0);
  const task = page.locator(`[data-testid="record-task"][data-task="${id}"]`);
  await expect(task).toHaveAttribute('data-resolved', 'true');
  await expect(task.getByTestId('record-task-answer')).toHaveText('Questions talked through');
  await expect(task.getByTestId('record-task-resolved')).toContainText(TODAY);

  await asClinician(page, '/patients');
  await expect(page.getByTestId('patient-row-p5').getByTestId('patient-questions')).toHaveCount(0);
  await asClinician(page, '/audit');
  const e = auditEntries(page, 'question-resolved');
  await expect(e).toHaveCount(1);
  await expect(e).toHaveAttribute('data-patient', 'p5');
  await expect(e.getByTestId('audit-by')).toContainText('Clinician');
  await expect(e.getByTestId('audit-time')).toContainText(TODAY);
  await expect(e.getByTestId('audit-after')).toHaveText('resolved');

  await asPatient(page, 'p5');
  const mine = tasks(page).nth(1);
  await expect(mine).toHaveAttribute('data-resolved', 'true');
  await expect(mine.getByTestId('task-answer-note')).toContainText('talked your questions through');
  await page.goto('/my-pathway?role=patient&patient=p5&lang=sr');
  await expect(tasks(page).nth(1).getByTestId('task-answer-note')).toContainText('прошао кроз ваша питања');
});

test('[REQ-CW-8] asking again after the question was talked through opens a new question', async ({ page }) => {
  await asPatient(page, 'p5');
  const step = tasks(page).first();
  await step.getByTestId('task-questions').click();
  await expect(step).toHaveAttribute('data-answer', 'questions');
  await openRecord(page, 'p5');
  await page.getByTestId('question-resolve').click();
  await expect(page.getByTestId('record-questions')).toHaveCount(0);

  await asPatient(page, 'p5');
  await expect(tasks(page).first()).toHaveAttribute('data-resolved', 'true');
  await tasks(page).first().getByTestId('task-questions').click();
  await expect(tasks(page).first()).toHaveAttribute('data-resolved', 'false');
  await asClinician(page, '/patients');
  await expect(page.getByTestId('patient-row-p5').getByTestId('patient-questions')).toBeVisible();
  await asClinician(page, '/audit');
  await expect(auditEntries(page, 'task-questions')).toHaveCount(2);
});

for (const theme of ['light', 'dark']) {
  test(`[REQ-CW-8] at 360px "Talked through" is a 44px tap target with no horizontal scroll (${theme})`, async ({ page }) => {
    await asPatient(page, 'p5');
    await tasks(page).nth(1).getByTestId('task-questions').click();
    await expect(tasks(page).nth(1)).toHaveAttribute('data-answer', 'questions');
    await page.setViewportSize({ width: 360, height: 800 });
    await page.goto(`/patients/p5?role=clinician&lang=sr&theme=${theme}`);
    const b = page.getByTestId('question-resolve');
    await expect(b).toHaveText('Разјашњено');
    const box = (await b.boundingBox())!;
    expect(box.height).toBeGreaterThanOrEqual(44);
    expect(box.x + box.width).toBeLessThanOrEqual(360);
    expect(await page.evaluate(() => document.documentElement.scrollWidth - document.documentElement.clientWidth)).toBeLessThanOrEqual(0);
  });
}

test('[REQ-CW-8] demo data saved before resolving existed loads an open question as unresolved', async ({ page }) => {
  const old = JSON.parse(JSON.stringify(seed)) as typeof seed;
  const p = old.patients.find((x) => x.id === 'p2')!;
  p.next.tasks[0].answer = { value: 'questions', at: `${TODAY}T10:00:00Z`, by: 'patient' };
  await page.addInitScript((data) => {
    if (!localStorage.getItem('healthcare-demo:v1')) localStorage.setItem('healthcare-demo:v1', JSON.stringify({ version: 1, data: { clinic: data } }));
  }, old);
  await asClinician(page, '/patients');
  await expect(page.getByTestId('patient-row-p2').getByTestId('patient-questions')).toBeVisible();
  await openRecord(page, 'p2');
  await expect(page.getByTestId('question-resolve')).toBeVisible();
});
