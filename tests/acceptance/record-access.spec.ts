// Acceptance tests of "Who looked at my record" on the patient view: REQ-PV-6.
//
// TEST ID CONTRACT, /my-pathway (role=patient&patient=<id>):
//   pathway-access          the card "Who looked at my record"
//   pathway-access-item     one entry, newest first; data-kind = record-viewed | summary-approved | stage-changed
//     access-what           what happened, in plain words ("Looked at your record", "Approved a summary for you", "Moved you to the stage: …")
//     access-who            who did it, name and role ("Dr. Jelena Marković (Clinician)")
//     access-when           date and time (YYYY-MM-DD HH:mm)
//   pathway-access-empty    shown instead when there is nothing yet
//   pathway-access-more     "Show all (n)" / "Show fewer" when there are more than 5 entries (44px tap target)
// Audit (/audit): opening a record (/patients/<id>) as the clinician adds one audit-entry data-kind = record-viewed, data-patient = <id>,
//   once per visit, not on every re-render.
// Saved state: localStorage "healthcare-demo:v1" = { version: 1, data: { clinic } }.
import { expect, test, type Page } from '@playwright/test';
import { addVisit, asClinician, asPatient, auditEntries, openRecord, seed, stageName, TODAY } from './helpers';

const items = (page: Page) => page.getByTestId('pathway-access-item');
const ACCESS = ['record-viewed', 'summary-approved', 'stage-changed'];
const CLINICIAN = 'Dr. Jelena Marković (Clinician)';

/** How many audit entries of a kind and patient are saved (the mock API keeps the database in localStorage). */
const saved = (page: Page, kind: string, id: string) => page.evaluate(([k, pid]) => {
  const s = JSON.parse(localStorage.getItem('healthcare-demo:v1') ?? 'null');
  return s ? (s.data.clinic.audit as { kind: string; patientId?: string }[]).filter((a) => a.kind === k && a.patientId === pid).length : 0;
}, [kind, id]);
const savedViews = (page: Page, id: string) => saved(page, 'record-viewed', id);
const seedViews = (id: string) => seed.audit.filter((a) => a.kind === 'record-viewed' && a.patientId === id).length;

test('[REQ-PV-6] the patient sees who looked at the record, what they did and when', async ({ page }) => {
  await asPatient(page, 'p7');
  const card = page.getByTestId('pathway-access');
  await expect(card).toContainText('Who looked at my record');
  await expect(items(page).first()).toBeVisible();
  for (const kind of ['summary-approved', 'stage-changed']) {
    const e = page.locator(`[data-testid="pathway-access-item"][data-kind="${kind}"]`).first();
    await expect(e.getByTestId('access-who')).toHaveText(CLINICIAN);
    await expect(e.getByTestId('access-when')).toHaveText(/^\d{4}-\d{2}-\d{2} \d{2}:\d{2}$/);
  }
  await expect(page.locator('[data-testid="pathway-access-item"][data-kind="summary-approved"]').getByTestId('access-what')).toHaveText('Approved a summary for you');
  await page.getByTestId('pathway-access-more').click();
  const kinds = await items(page).evaluateAll((els) => els.map((e) => e.getAttribute('data-kind')));
  const expected = seed.audit.filter((a) => a.patientId === 'p7' && ACCESS.includes(a.kind));
  expect(kinds).toEqual(expected.map((a) => a.kind));
  await expect(page.locator('[data-testid="pathway-access-item"][data-kind="stage-changed"]').first().getByTestId('access-what'))
    .toHaveText(`Moved you to the stage: ${stageName(6)}`);
  await expect(page.locator('[data-testid="pathway-access-item"][data-kind="record-viewed"]').getByTestId('access-what')).toHaveText('Looked at your record');
});

test('[REQ-PV-6] a clinician opening a record is logged once per visit, not on every re-render', async ({ page }) => {
  await openRecord(page, 'p2');
  await expect(page.getByTestId('record-name')).toBeVisible();
  await expect.poll(() => savedViews(page, 'p2')).toBe(seedViews('p2') + 1);
  await addVisit(page, 'Feeling a little better.'); // the record re-renders: no new view
  await page.getByTestId('add-lab').click();
  await expect.poll(() => savedViews(page, 'p2')).toBe(seedViews('p2') + 1);

  await asClinician(page, '/audit');
  await page.getByTestId('audit-filter-patient').selectOption('p2');
  const e = auditEntries(page, 'record-viewed');
  await expect(e).toHaveCount(seedViews('p2') + 1);
  await expect(e.first().getByTestId('audit-by')).toHaveText(CLINICIAN);
  await expect(e.first().getByTestId('audit-time')).toContainText(TODAY);

  await openRecord(page, 'p2'); // a new visit
  await expect(page.getByTestId('record-name')).toBeVisible();
  await expect.poll(() => savedViews(page, 'p2')).toBe(seedViews('p2') + 2);

  await asPatient(page, 'p2');
  const top = items(page).first();
  await expect(top).toHaveAttribute('data-kind', 'record-viewed');
  await expect(top.getByTestId('access-what')).toHaveText('Looked at your record');
  await expect(top.getByTestId('access-who')).toHaveText(CLINICIAN);
  await expect(top.getByTestId('access-when')).toContainText(TODAY);
});

test('[REQ-PV-6] approving a summary and changing the stage show up; drafts, flags and rules never do', async ({ page }) => {
  await openRecord(page, 'p4'); // urgent flags and an AI draft waiting for approval
  await page.getByTestId('summary-approve').click();
  await expect.poll(() => saved(page, 'summary-approved', 'p4')).toBe(1);
  await openRecord(page, 'p1');
  await page.getByTestId('advance-stage').click(); // p1 has a visit: First visit is done
  await expect(page.getByTestId('record-stage')).toHaveText(stageName(2));

  await asPatient(page, 'p4');
  await expect(page.locator('[data-testid="pathway-access-item"][data-kind="summary-approved"]').first().getByTestId('access-what')).toHaveText('Approved a summary for you');
  for (const kind of await items(page).evaluateAll((els) => els.map((e) => e.getAttribute('data-kind')))) expect(ACCESS).toContain(kind);
  const text = await page.getByTestId('pathway-access').innerText();
  for (const word of ['TSH-HIGH', 'FT4-LOW', 'flag', 'rule', 'AI']) expect(text).not.toContain(word);
  expect(text).not.toMatch(/draft/i);

  await asPatient(page, 'p1');
  const top = items(page).first();
  await expect(top).toHaveAttribute('data-kind', 'stage-changed');
  await expect(top.getByTestId('access-what')).toHaveText(`Moved you to the stage: ${stageName(2)}`);
  await expect(top.getByTestId('access-when')).toContainText(TODAY);
});

test('[REQ-PV-6] a patient sees only their own entries', async ({ page }) => {
  await openRecord(page, 'p5'); // a view of another patient's record
  await expect.poll(() => savedViews(page, 'p5')).toBe(seedViews('p5') + 1);
  await asPatient(page, 'p3');
  const own = seed.audit.filter((a) => a.patientId === 'p3' && ACCESS.includes(a.kind));
  await expect(items(page)).toHaveCount(Math.min(own.length, 5));
  if (own.length > 5) await page.getByTestId('pathway-access-more').click();
  await expect(items(page)).toHaveCount(own.length);
});

for (const theme of ['light', 'dark']) {
  test(`[REQ-PV-6] at 360px the list fits with no horizontal scroll and 44px targets, in Serbian (${theme})`, async ({ page }) => {
    await page.setViewportSize({ width: 360, height: 800 });
    await page.goto(`/my-pathway?role=patient&patient=p7&lang=sr&theme=${theme}`);
    await expect(page.getByTestId('pathway-access')).toContainText('Ко је гледао мој картон');
    await expect(items(page)).toHaveCount(5);
    const more = page.getByTestId('pathway-access-more');
    const box = (await more.boundingBox())!;
    expect(box.height).toBeGreaterThanOrEqual(44);
    expect(box.x + box.width).toBeLessThanOrEqual(360);
    await more.click();
    expect(await items(page).count()).toBeGreaterThan(5);
    expect(await page.evaluate(() => document.documentElement.scrollWidth - document.documentElement.clientWidth)).toBeLessThanOrEqual(0);
  });
}
