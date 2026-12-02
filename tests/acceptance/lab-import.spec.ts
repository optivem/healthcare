// Acceptance tests of the lab file import: REQ-LAB-1 .. REQ-LAB-4.
//
// TEST ID CONTRACT
// Lab import, /lab-import (clinician; a patient gets access-denied):
//   import-file             <input type="file"> (CSV) inside the 44px "Choose a CSV file" label (.li-pick)
//   import-sample           button: loads public/samples/lab-results.csv; import-sample-link   link to download it
//   import-preview          the preview (nothing saved yet); children:
//     import-file-name        the file name; import-file-error   the whole file cannot be read (no rows)
//     import-counts           data-valid, data-rejected
//     import-row              one card per data row; data-line (line in the file, header = 1), data-patient, data-status = valid | error
//       import-row-status, import-row-patient, import-row-date, import-row-tsh,
//       import-row-ft4          data-converted = true when the unit was converted (e.g. ng/dL -> pmol/L)
//       import-row-error        one per error; data-code = unknownPatient | missingValue | unknownUnit | impossibleValue | duplicate,
//                               data-field = patient | date | tsh | ft4
//     import-save             saves the valid rows (disabled when there are none); import-cancel
//   import-result           after saving; data-saved, data-rejected
//     import-result-row       one per saved row; data-patient, data-lab; child import-result-link (to the record's labs)
//     import-result-flag      a flag the row raised; data-rule, data-version, data-severity
// Patient record, /patients/:id: lab-row has a child lab-row-source (data-file) when the result came from a lab file.
// Audit trail, /audit: audit-entry data-kind = lab-import for the import itself.
import { expect, test, type Page } from '@playwright/test';
import { asClinician, asPatient, auditEntries, flagsOf, openRecord, seed } from './helpers';

const SAMPLE = 'lab-results.csv';
const row = (page: Page, line: number) => page.locator(`[data-testid="import-row"][data-line="${line}"]`);
const errorsOf = (page: Page, line: number) => row(page, line).getByTestId('import-row-error');

async function loadSample(page: Page) {
  await asClinician(page, '/lab-import');
  await page.getByTestId('import-sample').click();
  await expect(page.getByTestId('import-preview')).toBeVisible();
}
async function importSample(page: Page) {
  await loadSample(page);
  await page.getByTestId('import-save').click();
  await expect(page.getByTestId('import-result')).toBeVisible();
}
const upload = (page: Page, name: string, text: string) =>
  page.getByTestId('import-file').setInputFiles({ name, mimeType: 'text/csv', buffer: Buffer.from(text, 'utf8') });

test('[REQ-LAB-1] the sample file is previewed row by row: matched patients, converted units and the errors of each row, nothing saved yet', async ({ page }) => {
  await loadSample(page);
  await expect(page.getByTestId('import-file-name')).toHaveText(SAMPLE);
  await expect(page.getByTestId('import-row')).toHaveCount(10);
  await expect(page.getByTestId('import-counts')).toHaveAttribute('data-valid', '4');
  await expect(page.getByTestId('import-counts')).toHaveAttribute('data-rejected', '6');

  // Valid: matched to the invented patient, free T4 converted from ng/dL to pmol/L.
  const p1 = row(page, 2);
  await expect(p1).toHaveAttribute('data-status', 'valid');
  await expect(p1.getByTestId('import-row-patient')).toContainText('Ana Petrović');
  await expect(p1.getByTestId('import-row-ft4')).toHaveAttribute('data-converted', 'true');
  await expect(p1.getByTestId('import-row-ft4')).toContainText('1.1 ng/dL');
  await expect(p1.getByTestId('import-row-ft4')).toContainText('14.2 pmol/L');
  await expect(row(page, 3).getByTestId('import-row-ft4')).toHaveAttribute('data-converted', 'false');
  for (const line of [2, 3, 4, 5]) await expect(errorsOf(page, line)).toHaveCount(0);

  // One row of each error type.
  await expect(row(page, 6)).toHaveAttribute('data-status', 'error');
  await expect(errorsOf(page, 6)).toHaveAttribute('data-code', 'unknownPatient');
  await expect(row(page, 6).getByTestId('import-row-patient')).toContainText('No patient with this ID');
  await expect(errorsOf(page, 7)).toHaveAttribute('data-code', 'missingValue');
  await expect(errorsOf(page, 7)).toHaveAttribute('data-field', 'tsh');
  await expect(errorsOf(page, 8)).toHaveAttribute('data-code', 'impossibleValue');
  await expect(errorsOf(page, 8)).toHaveAttribute('data-field', 'tsh');
  await expect(errorsOf(page, 9)).toHaveAttribute('data-code', 'duplicate'); // p7 already has a result on 2026-08-24
  await expect(errorsOf(page, 10)).toHaveAttribute('data-code', 'duplicate'); // the same p3 row twice in the file
  await expect(errorsOf(page, 11)).toHaveAttribute('data-code', 'unknownUnit');
  await expect(page.getByTestId('import-save')).toBeEnabled();

  // Nothing is saved by the preview.
  await asClinician(page, '/audit');
  await expect(auditEntries(page, 'lab-import')).toHaveCount(0);
  await openRecord(page, 'p1');
  await expect(page.getByTestId('lab-row')).toHaveCount(0);
});

test('[REQ-LAB-1] an uploaded file: a future date is impossible, a wrong header is refused, a file without valid rows cannot be saved', async ({ page }) => {
  await asClinician(page, '/lab-import');
  await upload(page, 'my-lab.csv', 'patient_id,date,tsh,tsh_unit,ft4,ft4_unit\np3,2027-01-05,2.0,mIU/L,15.0,pmol/L\np3,2026-11-29,abc,mIU/L,15.0,pmol/L\n');
  await expect(page.getByTestId('import-file-name')).toHaveText('my-lab.csv');
  await expect(errorsOf(page, 2)).toHaveAttribute('data-field', 'date');
  await expect(errorsOf(page, 2)).toHaveAttribute('data-code', 'impossibleValue');
  await expect(errorsOf(page, 3)).toHaveAttribute('data-code', 'impossibleValue');
  await expect(page.getByTestId('import-save')).toBeDisabled();

  await upload(page, 'wrong.csv', 'id,when,value\np3,2026-11-29,2.0\n');
  await expect(page.getByTestId('import-file-error')).toContainText('patient_id, date, tsh, tsh_unit, ft4, ft4_unit');
  await expect(page.getByTestId('import-row')).toHaveCount(0);
  await expect(page.getByTestId('import-save')).toBeDisabled();
});

test('[REQ-LAB-2] only the valid rows are saved, by "lab import" with the file name, and the rules valid on each date raise flags', async ({ page }) => {
  await importSample(page);
  const result = page.getByTestId('import-result');
  await expect(result).toHaveAttribute('data-saved', '4');
  await expect(result).toHaveAttribute('data-rejected', '6');
  const saved = (id: string) => page.locator(`[data-testid="import-result-row"][data-patient="${id}"]`);
  await expect(page.getByTestId('import-result-row')).toHaveCount(4);
  await expect(saved('p1').getByTestId('import-result-flag')).toHaveAttribute('data-rule', 'TSH-HIGH');
  await expect(saved('p1').getByTestId('import-result-flag')).toHaveAttribute('data-version', '2');
  await expect(saved('p4').locator('[data-testid="import-result-flag"][data-rule="FT4-LOW"]')).toHaveAttribute('data-severity', 'urgent');
  await expect(saved('p3').getByTestId('import-result-flag')).toHaveCount(0);
  // TSH 4.3 on 2026-09-10 is checked by TSH-HIGH v1 (> 4.5), the version valid on that date: no flag.
  await expect(saved('p2').getByTestId('import-result-flag')).toHaveCount(0);

  // The record shows the imported result with its source, the converted free T4 and the flag.
  await saved('p1').getByTestId('import-result-link').click();
  await expect(page).toHaveURL(/\/patients\/p1#labs$/);
  const lab = page.getByTestId('lab-row');
  await expect(lab).toHaveCount(1);
  await expect(lab.getByTestId('lab-row-source')).toHaveAttribute('data-file', SAMPLE);
  await expect(lab.getByTestId('lab-row-source')).toContainText('Lab import');
  await expect(lab.getByTestId('lab-tsh-value')).toHaveText('5.6');
  await expect(lab.getByTestId('lab-ft4-value')).toHaveText('14.2');
  await expect(flagsOf(page, 'TSH-HIGH')).toHaveAttribute('data-version', '2');
  await expect(flagsOf(page, 'TSH-HIGH')).toHaveAttribute('data-status', 'open');
  await expect(page.locator('[data-testid="timeline-entry"][data-kind="lab"]').getByTestId('entry-by')).toHaveText('Lab import');

  await openRecord(page, 'p4');
  await expect(page.getByTestId('urgent-banner')).toBeVisible();
  await expect(page.locator('[data-testid="urgent-flag"][data-rule="FT4-LOW"]')).toHaveCount(2);

  // Rejected rows changed nothing.
  await openRecord(page, 'p6');
  await expect(page.getByTestId('lab-row')).toHaveCount(seed.labs.filter((l) => l.patientId === 'p6').length);
  await openRecord(page, 'p5');
  await expect(page.getByTestId('lab-row')).toHaveCount(seed.labs.filter((l) => l.patientId === 'p5').length);

  // Importing the same file again: every row is now a duplicate or an error, nothing can be saved.
  await loadSample(page);
  await expect(page.getByTestId('import-counts')).toHaveAttribute('data-valid', '0');
  for (const line of [2, 3, 4, 5]) await expect(errorsOf(page, line)).toHaveAttribute('data-code', 'duplicate');
  await expect(page.getByTestId('import-save')).toBeDisabled();
});

test('[REQ-LAB-3] the import is in the audit trail with who, when, the file, the rows saved and rejected; each saved result is logged too', async ({ page }) => {
  await importSample(page);
  await asClinician(page, '/audit');
  const entry = auditEntries(page, 'lab-import');
  await expect(entry).toHaveCount(1);
  await expect(entry.getByTestId('audit-what')).toHaveText(`Lab file ${SAMPLE} imported: 4 rows saved, 6 rejected`);
  await expect(entry.getByTestId('audit-by')).toHaveText('Dr. Jelena Marković (Clinician)');
  await expect(entry.getByTestId('audit-time')).toHaveText(/^\d{4}-\d{2}-\d{2} \d{2}:\d{2}$/);
  await expect(auditEntries(page).first()).toHaveAttribute('data-kind', 'lab-import');

  await page.getByTestId('audit-filter-patient').selectOption('p1');
  const p1 = page.locator('[data-testid="audit-entry"][data-kind="record-entry"]').filter({ hasText: SAMPLE });
  await expect(p1).toHaveCount(1);
  await expect(p1.getByTestId('audit-by')).toHaveText('Lab import');
  await expect(page.locator('[data-testid="audit-entry"][data-kind="flag-raised"][data-rule="TSH-HIGH"]')).toHaveCount(1);
});

test('[REQ-LAB-4] at 360px the preview is one card per row, no horizontal scroll, 44px buttons, in Serbian; a patient cannot import', async ({ page }) => {
  await page.setViewportSize({ width: 360, height: 800 });
  await page.goto('/lab-import?role=clinician&lang=sr&theme=dark');
  await expect(page.locator('h1')).toHaveText('Увоз налаза');
  await page.getByTestId('import-sample').click();
  await expect(page.getByTestId('import-row')).toHaveCount(10);
  await expect(errorsOf(page, 6)).toContainText('Непознат пацијент');
  await expect(page.getByTestId('import-save')).toContainText('Сачувај');
  const widths = await page.getByTestId('import-row').evaluateAll((els) => els.map((e) => Math.round(e.getBoundingClientRect().left)));
  expect(new Set(widths).size).toBe(1); // one column of cards
  for (const el of [page.locator('.li-pick'), page.getByTestId('import-sample'), page.getByTestId('import-sample-link'), page.getByTestId('import-save'), page.getByTestId('import-cancel')]) {
    expect((await el.boundingBox())!.height).toBeGreaterThanOrEqual(44);
  }
  expect(await page.evaluate(() => document.documentElement.scrollWidth - document.documentElement.clientWidth)).toBeLessThanOrEqual(0);
  await page.getByTestId('import-save').click();
  await expect(page.getByTestId('import-result')).toBeVisible();
  for (const el of await page.getByTestId('import-result-link').all()) expect((await el.boundingBox())!.height).toBeGreaterThanOrEqual(44);
  expect(await page.evaluate(() => document.documentElement.scrollWidth - document.documentElement.clientWidth)).toBeLessThanOrEqual(0);

  await asPatient(page, 'p1', '/lab-import');
  await expect(page.getByTestId('access-denied')).toBeVisible();
  await expect(page.getByTestId('import-file')).toHaveCount(0);
});
