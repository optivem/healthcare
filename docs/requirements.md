# Requirements

"Ultrasound & Lab Follow-up" ("Праћење ултразвука и лабораторије") is a demo of following patients through ultrasound and lab results at an invented clinic, "Дијагностички центар" (Diagnostic Centre). Its one example pathway is thyroid follow-up (stages, TSH / free T4, TI-RADS rules). All patients, clinicians, lab values, scan findings and dates are invented; scan images are credited free-licence example images. Rule thresholds are simplified and the screens say so: this is not medical advice.

Every requirement has an ID. Every acceptance test names the requirement it proves (`[REQ-…]` in the test title), and `docs/traceability.md` lists requirement → tests.

## Roles

| Role | Invented person | Can |
|---|---|---|
| Clinician | Dr. Jelena Marković, endocrinologist | See every patient, record visits, labs, scans and treatment decisions, move a patient to the next stage, review flags, approve or reject the AI summary, publish a new rule version. |
| Patient | Each of the sample patients | See only their own pathway, what comes next and the approved summary; answer each next-step task with "I understand" or "I have questions". |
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

- **REQ-CW-1** Patient list: name, age, current stage, next step with date, number of open flags. Sorted by open flags, then next date (patients with an urgent open flag first, REQ-CW-6).
- **REQ-CW-2** Patient record: timeline of visits, labs (TSH and free T4 with a trend chart and the reference range), ultrasound scans (image and findings), treatment history (dose over time).
- **REQ-CW-3** Open flags on the record, each with the rule, its version, the value that triggered it and the date; the clinician acknowledges a flag with a note.
- **REQ-CW-4** Each patient-list row shows the last TSH with its range status (high, low, in range) and links to the record scrolled to the lab trend; a patient without labs shows "No TSH yet".
- **REQ-CW-5** The record's heading is the patient's name and age, with "Patients" in the breadcrumb. A summary panel shows the stage, open flags, current dose, last TSH and free T4 with their range status, and the next date: a compact block at the top on phones, a side panel that stays in view while scrolling from 900px.
- **REQ-CW-6** Every flag has a severity (info, warning or urgent): each rule version carries one and a flag keeps the severity of the version that raised it. Severity is shown by text and icon, not colour alone. An urgent open flag shows a banner at the top of the record and puts the patient first in the patient list. The rules screen shows each version's severity, the audit trail records it, and saved demo data without a severity loads as "warning".
- **REQ-CW-7** Every flag has a "Why?" control that shows, step by step and in plain words, how the rule reached it: the input (value, unit, date and which result), the rule ID and the version valid on that date, the comparison with the threshold and any other condition, and the result. Each lab result has the same "Why?" for every lab rule, so a result that raised no flag is explained too. When a newer version applies today, it also shows what that version would say, without changing the flag or the result. The explanation reuses the rule evaluation that raises flags; the patient view shows no rules. The control is a 44px tap target and works at 360px with no horizontal scroll.
- **REQ-CW-8** On the record the clinician marks a patient's question ("I have questions", REQ-PV-5) as talked through, one task at a time (44px tap target, no horizontal scroll at 360px). It is logged in the audit trail with who and when, kept on the answer, and the patient no longer shows as having questions on the patient list or the record. The patient sees a calm "talked through" state instead of the open question; tapping "I have questions" again, or a new next step, opens a new question. Saved demo data without this field loads as unresolved. English and Serbian.
- **REQ-CW-9** A scan on the record shows its ultrasound images: one or more free-licence example images, labelled "Example image" with the author, licence and a link to the source (credits in `public/scans/CREDITS.md`; no patient data in the image or its metadata). Tapping an image opens it full screen, with pinch zoom and pan on phones, wheel zoom with a mouse, and zoom in / out / reset buttons (44px tap targets); Esc or the close button closes it. A scan without an image shows the drawing instead. Saved demo data without images loads with the sample images for the sample scans. Works at 360px with no horizontal scroll; English and Serbian.

## Lab import

Results arrive from the lab as a file (CSV), not typed by hand. A sample file with invented patients is in `public/samples/lab-results.csv`.

- **REQ-LAB-1** The clinician uploads a CSV with the columns `patient_id`, `date`, `tsh`, `tsh_unit`, `ft4`, `ft4_unit` (or uses the sample file) and sees a preview before anything is saved: each row matched to a patient, units checked and converted to the record's units (TSH mIU/L; free T4 pmol/L, ng/dL × 12.871), and the errors of each row: unknown patient, missing value, unknown unit, impossible value (an impossible or future date, a number outside the plausible limits) and duplicate result (the patient already has a result on that date, in the record or earlier in the file).
- **REQ-LAB-2** Only valid rows are saved. Each becomes a lab entry by "lab import" with the file name, shown on the record; the rule versions valid on the result's date run (the same checks as a typed-in result) and the flags appear with their severity. A file with no valid row saves nothing.
- **REQ-LAB-3** The import itself is logged in the audit trail with who and when, the file name, the rows saved and the rows rejected; each saved result and each flag it raised is logged too.
- **REQ-LAB-4** The import works at 360px with no horizontal scroll: the preview is one card per row, the buttons are 44px tap targets; English and Serbian. Only the clinician can import.

## Patient view

- **REQ-PV-1** A calm view of the patient's own pathway: the six stages, where they are, what comes next and when.
- **REQ-PV-2** No raw flags and no rule names; next steps in plain language.
- **REQ-PV-3** Shows the approved plain-language summary only. A draft is never shown to the patient.
- **REQ-PV-4** A patient sees only their own record.
- **REQ-PV-5** The next step and any preparation for it (e.g. a blood test before the visit) are shown as a to-do list in plain words; the patient answers each task "I understand" or "I have questions" (44px tap targets, no horizontal scroll at 360px). "I have questions" shows on the clinician's patient list and record; every answer is logged in the audit trail with who and when. A new next step brings a new list. Saved demo data without tasks loads with the next step as its only task.
- **REQ-PV-6** "Who looked at my record": a short list on the patient view, newest first, built from the patient's own audit entries: who (name and role), what (looked at the record, approved a summary, changed the stage) and when. A clinician opening a record is logged in the audit trail once per visit (not on every re-render) with who and when. Entries about rules, flags, rule versions and AI drafts, and other patients' entries, never appear. 44px tap targets, no horizontal scroll at 360px; English and Serbian.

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
- **REQ-AUD-1** Audit trail: every rule publication, flag, acknowledgement, stage change and summary decision with time, who, what, before → after. Filter by patient and by rule.

## AI record summary

- **REQ-AI-1** The AI drafts a plain-language summary of the record for the patient, marked **Draft, not yet approved**, with the record entries it used and a confidence.
- **REQ-AI-2** The clinician approves, edits then approves, or rejects with a reason; each decision is logged.
- **REQ-AI-3** Only the approved version reaches the patient view; a new record entry makes the summary out of date and a new draft is needed.
- **REQ-AI-4** Each sentence of the summary carries the IDs of the record entries behind it and shows them as source chips; tapping a source scrolls to and highlights that lab, scan, dose or visit in the record. The summary is still marked **Draft, not yet approved** with its confidence. Editing keeps the sources of the sentences left unchanged; a changed or new sentence shows that it has no linked entry. Saved demo data without sentences loads as one sentence backed by all the entries the summary used. Source chips are 44px tap targets, no horizontal scroll at 360px; English and Serbian.

## Risk evidence

The shape of the evidence a medical-device certification would ask for, in a light form: [risks.md](risks.md) lists the hazards. This is not a certification.

- **REQ-RISK-1** The requirements page shows the hazards of `docs/risks.md` next to the requirements: each hazard with its ID, severity (as text), description and the requirements that control it, each linking to that requirement with its number of tests; each requirement names the hazards it controls. The page says clearly that this is not a certification, only the shape of the evidence. `npm run trace` and `npm run build` fail when a hazard has no controlling requirement, names an unknown requirement, or names a requirement without a test. English and Serbian; 44px tap targets, no horizontal scroll at 360px.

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
| p4 | Marko Nikolić | 47 | Treatment decision | TSH 12.4, free T4 9.8. Flags TSH-HIGH v2 and FT4-LOW v1 (urgent); AI summary draft waiting for approval. |
| p5 | Ivana Stojanović | 29 | Follow-up | On levothyroxine 50 → 75 µg. TSH 4.3 on 2026-09-15 was checked by TSH-HIGH **v1** (> 4.5) and raised no flag; the same value under v2 would. Latest TSH 0.2 flagged by TSH-LOW-TREATED v2. |
| p6 | Dragana Pavlović | 63 | Follow-up | TSH 6.2 on 2026-07-10 flagged by TSH-HIGH **v1** (kept as v1 after v2 was published); dose changed 2026-09-20, no TSH since. Flag LABS-OVERDUE v1. |
| p7 | Stefan Đorđević | 38 | Stable | Two in-range follow-ups on 75 µg; annual review 2027-09. Approved summary visible to the patient. |
