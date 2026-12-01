# Requirements

A demo of one thyroid-care treatment pathway at an invented clinic, "Клиника Тироида" (Thyroid Clinic). All patients, clinicians, lab values, scans and dates are invented. Rule thresholds are simplified and the screens say so: this is not medical advice.

Every requirement has an ID. Every acceptance test names the requirement it proves (`[REQ-…]` in the test title), and `docs/traceability.md` lists requirement → tests.

## Roles

| Role | Invented person | Can |
|---|---|---|
| Clinician | Dr. Jelena Marković, endocrinologist | See every patient, record visits, labs, scans and treatment decisions, move a patient to the next stage, review flags, approve or reject the AI summary, publish a new rule version. |
| Patient | Each of the sample patients | See only their own pathway, what comes next and the approved summary; answer their next-step tasks; see who looked at their record. |
| AI assistant | (not a person) | Drafts a plain-language summary. Holds no approval right and never changes a record. |

The role and the patient are picked in the top bar (`?role=clinician|patient&patient=<id>`), as in the other Optivem demos.

## Pathway stages

| # | Stage | Done when |
|---|---|---|
| 1 | First visit | Symptoms and history recorded. |
| 2 | Lab tests | TSH and free T4 results are in. |
| 3 | Thyroid ultrasound | Scan recorded (nodules with size and TI-RADS category, or "no nodules"). |
| 4 | Treatment decision | Clinician records the decision: start levothyroxine with a dose, watch and wait, or refer for biopsy. |
| 5 | Follow-up | Labs 6–8 weeks after each dose change; the clinician keeps or adjusts the dose. Repeats until the dose is stable. |
| 6 | Stable | Two follow-ups in a row with TSH in range and no dose change; annual review from then on. |

- **REQ-PATH-1** A patient is always in exactly one stage; the record shows the current stage and the date it began.
- **REQ-PATH-2** The clinician moves a patient to the next stage only when the current stage is done (table above). Otherwise the button is disabled and says what is missing.
- **REQ-PATH-3** Follow-up repeats: a dose change keeps the patient in Follow-up and schedules the next lab date (6 weeks later).
- **REQ-PATH-4** Every stage change, record entry and decision is added to one longitudinal record, newest first, with who and when; nothing is deleted or overwritten.

## Clinician workspace

- **REQ-CW-1** Patient list: name, age, current stage, next step with date, number of open flags. Sorted by open flags, then next date.
- **REQ-CW-2** Patient record: timeline of visits, labs (TSH and free T4 with a trend chart and the reference range), ultrasound scans (image and findings), treatment history (dose over time).
- **REQ-CW-3** Open flags on the record, each with the rule, its version, the value that triggered it and the date; the clinician acknowledges a flag with a note.
- **REQ-CW-4** The record's heading is the patient's name and age ("Patients" stays in the breadcrumb). A summary panel shows the stage, open flags, current dose, last TSH and free T4 with their range status and the next date: a sticky side panel beside the record on wide screens (from 1024px), a block at the top on phones.
- **REQ-CW-5** Each patient-list row shows the last TSH with its range status and links to the record opened at the lab trend (44px tap target, a card at 360px).

## Patient view

- **REQ-PV-1** A calm view of the patient's own pathway: the six stages, where they are, what comes next and when.
- **REQ-PV-2** No raw flags and no rule names; next steps in plain language.
- **REQ-PV-3** Shows the approved plain-language summary only. A draft is never shown to the patient.
- **REQ-PV-4** A patient sees only their own record.
- **REQ-PV-5** The next step and its preparation (e.g. a blood test before the visit) are tasks the patient marks "I understand" or "I have questions". "I have questions" shows on the clinician's patient list and record until the clinician marks them answered; every answer is logged with who and when.
- **REQ-PV-6** The patient sees who looked at or changed their record (role and name, what, when), built from the audit trail: only their own entries, no rules, flags or drafts. Opening a record is logged once a day.

## Versioned clinical rules

Simplified, invented thresholds (reference range in this demo: TSH 0.4–4.0 mIU/L, free T4 12–22 pmol/L).

| ID | Rule | v1 | v2 (from 2026-10-01) | Severity |
|---|---|---|---|---|
| TSH-HIGH | TSH above threshold → flag for the doctor | > 4.5 mIU/L | > 4.0 mIU/L | warning |
| TSH-LOW-TREATED | TSH below threshold while on levothyroxine → possible over-treatment | < 0.1 mIU/L | < 0.3 mIU/L | warning |
| FT4-LOW | Free T4 below 12 pmol/L with TSH above range → likely overt hypothyroidism | as stated | unchanged | urgent |
| NODULE-SIZE | Nodule ≥ 10 mm with TI-RADS 4 or 5 → discuss biopsy | ≥ 10 mm | unchanged | warning |
| LABS-OVERDUE | No TSH within 8 weeks after a dose change → overdue follow-up | 8 weeks | unchanged | info |

- **REQ-RULE-1** A rule has an ID, a version, a threshold, a valid-from date and who published it. Versions are never edited; a change publishes a new version.
- **REQ-RULE-2** A result is checked by the rule version valid on the result's date.
- **REQ-RULE-3** Every flag records the rule ID and version that raised it, the value and the threshold.
- **REQ-RULE-4** Publishing a new version does not change existing flags; the audit trail shows old flags with their old version.
- **REQ-RULE-5** Each rule version carries a severity (info, warning, urgent) and a flag keeps the severity of the version that raised it. Urgent open flags show a banner at the top of the record and sort first in the patient list. Severity is shown by text and icon, not colour alone, and the audit trail records it.
- **REQ-AUD-1** Audit trail: every rule publication, flag, acknowledgement, stage change and summary decision with time, who, what, before → after. Filter by patient and by rule.

## AI record summary

- **REQ-AI-1** The AI drafts a plain-language summary of the record for the patient, marked **Draft, not yet approved**, with the record entries it used and a confidence.
- **REQ-AI-2** The clinician approves, edits then approves, or rejects with a reason; each decision is logged.
- **REQ-AI-3** Only the approved version reaches the patient view; a new record entry makes the summary out of date and a new draft is needed.
- **REQ-AI-4** Each sentence of a summary carries the record entries behind it; tapping a source scrolls to and highlights that lab, scan, dose or visit in the record. An edited summary keeps the sources of the sentences left untouched.

## Demo constraints

- Static site: no backend; the mock API runs in the browser and keeps changes in localStorage. A reset button restores the sample data.
- Phone first (360px, no horizontal scroll, 44px tap targets); also 1280px; light and dark.
- English (default) and Serbian Cyrillic.
- Never a real person, clinic or patient. Not medical advice.

## Sample patients (invented)

Dates are relative to the demo's "today", 2026-12-01.

| ID | Patient | Age | Stage | Story |
|---|---|---|---|---|
| p1 | Ana Petrović | 34 | First visit | Tiredness and weight gain; first visit today, labs ordered. |
| p2 | Milica Jovanović | 41 | Lab tests | TSH 7.8, free T4 13.1. Flag TSH-HIGH v2. Ultrasound booked. |
| p3 | Jovana Ilić | 52 | Thyroid ultrasound | TSH 3.1; scan shows a 14 mm TI-RADS 4 nodule. Flag NODULE-SIZE v1. |
| p4 | Marko Nikolić | 47 | Treatment decision | TSH 12.4, free T4 9.8. Flags TSH-HIGH v2 and FT4-LOW v1; AI summary draft waiting for approval. |
| p5 | Ivana Stojanović | 29 | Follow-up | On levothyroxine 50 → 75 µg. TSH 4.3 on 2026-09-15 was checked by TSH-HIGH **v1** (> 4.5) and raised no flag; the same value under v2 would. Latest TSH 0.2 flagged by TSH-LOW-TREATED v2. |
| p6 | Dragana Pavlović | 63 | Follow-up | TSH 6.2 on 2026-07-10 flagged by TSH-HIGH **v1** (kept as v1 after v2 was published); dose changed 2026-09-20, no TSH since. Flag LABS-OVERDUE v1. |
| p7 | Stefan Đorđević | 38 | Stable | Two in-range follow-ups on 75 µg; annual review 2027-09. Approved summary visible to the patient. |
