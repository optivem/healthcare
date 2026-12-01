// Shared helpers of the acceptance tests. Each test runs in a fresh browser context, so the demo always starts from the sample data
// (docs/requirements.md). The roles and the patient are set with ?role=clinician|patient&patient=p1..p7; the language is English.
//
// SHELL test ids (already built): role-select-side, patient-select-side (desktop bar, tests run at 1280px), lang-en, lang-sr,
// theme-toggle, reset-demo.
import { expect, type Locator, type Page } from '@playwright/test';
import { seedClinic } from '../../src/domain/data';
import { STAGES, TODAY } from '../../src/domain/constants';

export { TODAY };
export const seed = seedClinic();
export const stageName = (n: number) => STAGES.find((s) => s.id === n)!.name.en;

const q = '&lang=en&theme=light';
/** Open a path as the clinician (Dr. Jelena Marković). */
export async function asClinician(page: Page, path = '/patients') {
  await page.goto(`${path}?role=clinician${q}`);
}
/** Open a path as one of the sample patients; the default path is the patient's own pathway. */
export async function asPatient(page: Page, patientId: string, path = '/my-pathway') {
  await page.goto(`${path}?role=patient&patient=${patientId}${q}`);
}
/** The clinician's record of a patient: /patients/<id>. */
export const openRecord = (page: Page, patientId: string) => asClinician(page, `/patients/${patientId}`);

/** The flags on the open record with the given rule ID (`flag-item` has data-rule, data-version, data-status). */
export const flagsOf = (page: Page, ruleId: string): Locator => page.locator(`[data-testid="flag-item"][data-rule="${ruleId}"]`);

/** Record a lab result on the open record. `date` defaults to today (the form's own default). */
export async function addLab(page: Page, v: { tsh: number; ft4: number; date?: string }) {
  await page.getByTestId('add-lab').click();
  if (v.date) await page.getByTestId('lab-date').fill(v.date);
  await page.getByTestId('lab-tsh').fill(String(v.tsh));
  await page.getByTestId('lab-ft4').fill(String(v.ft4));
  await page.getByTestId('lab-save').click();
}
/** Record an ultrasound scan: nodules with size and TI-RADS, or "no nodules" (omit `nodule`). */
export async function addScan(page: Page, nodule?: { sizeMm: number; tirads: number }) {
  await page.getByTestId('add-scan').click();
  if (nodule) {
    await page.getByTestId('scan-nodule-mm').fill(String(nodule.sizeMm));
    await page.getByTestId('scan-tirads').selectOption(String(nodule.tirads));
  } else {
    await page.getByTestId('scan-none').check();
  }
  await page.getByTestId('scan-save').click();
}
/** Record the treatment decision of stage 4: levothyroxine with a dose, watch and wait, or biopsy referral. */
export async function addDecision(page: Page, kind: 'levothyroxine' | 'watch' | 'biopsy', doseUg?: number) {
  await page.getByTestId('add-decision').click();
  await page.getByTestId('decision-kind').selectOption(kind);
  if (doseUg !== undefined) await page.getByTestId('decision-dose').fill(String(doseUg));
  await page.getByTestId('decision-save').click();
}
/** Record a visit with notes. */
export async function addVisit(page: Page, notes: string) {
  await page.getByTestId('add-visit').click();
  await page.getByTestId('visit-notes').fill(notes);
  await page.getByTestId('visit-save').click();
}
/** Follow-up: change the dose (keeps the patient in Follow-up and schedules the next lab). */
export async function adjustDose(page: Page, doseUg: number) {
  await page.getByTestId('adjust-dose').click();
  await page.getByTestId('decision-dose').fill(String(doseUg));
  await page.getByTestId('decision-save').click();
}
/** Move the patient to the next stage (the button must be enabled). */
export async function advance(page: Page) {
  await expect(page.getByTestId('advance-stage')).toBeEnabled();
  await page.getByTestId('advance-stage').click();
}
/** Publish a new version of a rule on /rules. */
export async function publishRule(page: Page, ruleId: string, threshold: number, validFrom: string) {
  await page.getByTestId(`publish-rule-${ruleId}`).click();
  await page.getByTestId('publish-threshold').fill(String(threshold));
  await page.getByTestId('publish-valid-from').fill(validFrom);
  await page.getByTestId('publish-save').click();
}
/** Audit entries on /audit (`audit-entry` has data-kind, data-patient, data-rule, data-version). */
export const auditEntries = (page: Page, kind?: string): Locator =>
  page.locator(`[data-testid="audit-entry"]${kind ? `[data-kind="${kind}"]` : ''}`);
