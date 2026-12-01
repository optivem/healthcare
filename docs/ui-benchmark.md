# UI benchmark

How this demo compares with five widely used products for chronic-condition care, and which gaps are worth building. Issue [#2](https://github.com/optivem/healthcare/issues/2).

## Purpose

Find where the demo is clearly behind what clinicians and patients already use, in function and in look, and turn that into a short ranked list of issues. The product names here are references only: the app never shows a real product, clinic or person.

## Method

- **Products:** five EHR and patient-portal products with a clinician workspace, a longitudinal record, decision-support alerts, a patient portal and AI-drafted text (listed below).
- **Sources:** public material only: vendor product pages and documentation, health-system user guides, published app-store listings and press. Nobody logged in anywhere and no patient data was used. The vendor sites themselves (epic.com, athenahealth.com, elationhealth.com, docs.oracle.com) could not be opened from the research environment, so some claims rest on the search-engine extracts of those pages; every claim links its source. "Not found" means no public source was found, not that the product lacks it.
- **Copyright:** no vendor screenshots are copied here; follow the links.
- **Ours:** screenshots of our own screens at 390px and 1280px, English, light (`npm run benchmark-shots`), in [`ui-benchmark/`](ui-benchmark/). Researched December 2026.

## The five products

- **Epic**: Hyperspace with the Storyboard sidebar (desktop), Haiku / Canto / Rover (phone, tablet, nursing), MyChart with Care Companion (patient), Art / Emmie (generative AI).
- **Oracle Health** (formerly Cerner): PowerChart and the new Oracle Health EHR, Clinical AI Agent, Patient Portal.
- **athenahealth athenaOne**: athenaClinicals, Clinical Inbox, athenaPatient, Ambient Notes.
- **eClinicalWorks**: V12 EHR, eClinicalTouch (mobile), healow (patient app), Sunoh.ai (ambient notes).
- **Elation Health**: clinical-first EHR, Patient Passport, Note Assist.

## Our screens today

| View | 1280 px | 390 px |
|---|---|---|
| Patient list | ![](ui-benchmark/1280/01-patient-list.png) | ![](ui-benchmark/390/01-patient-list.png) |
| Record: stage, flags, AI draft | ![](ui-benchmark/1280/02-record-flags-ai-draft.png) | ![](ui-benchmark/390/02-record-flags-ai-draft.png) |
| Record: lab trend | ![](ui-benchmark/1280/03-record-labs-trend.png) | ![](ui-benchmark/390/03-record-labs-trend.png) |
| Versioned rules | ![](ui-benchmark/1280/04-versioned-rules.png) | ![](ui-benchmark/390/04-versioned-rules.png) |
| Audit trail | ![](ui-benchmark/1280/05-audit-trail.png) | ![](ui-benchmark/390/05-audit-trail.png) |
| Patient: my pathway | ![](ui-benchmark/1280/06-patient-my-pathway.png) | ![](ui-benchmark/390/06-patient-my-pathway.png) |

## Functionality side by side

✓ = shown in public material, – = not found publicly.

| Feature | Epic | Oracle Health | athenaOne | eClinicalWorks | Elation | **Ours** |
|---|---|---|---|---|---|---|
| Worklist / patient list | ✓ schedules, patient lists on Haiku/Rover [¹](https://www.uchealth.com/en/employees/epic-mobile-apps) | ✓ | ✓ Clinical Inbox, hover to graph [²](https://help.athenahealth.com/Ohelp/Content/C_Clinical_Inbox_PH.htm) | ✓ "Canvas for Care" task queue [³](https://www.healthcareitnews.com/news/eclinicalworks-offers-new-ai-enabled-ehr-tools) | ✓ | **✓ sorted by open flags, then next date** |
| Persistent patient summary beside the record | ✓ Storyboard sidebar [⁴](https://medicine-matters.blogs.hopkinsmedicine.org/?p=13443) | ✓ patient summary [⁵](https://docs.oracle.com/en/industries/health/oracle-health-ehr/ehrfg/summaries.html) | – | ✓ previous note beside current [⁶](https://www.eclinicalworks.com/?p=21667) | ✓ Clinical Profile panel [⁷](https://help.elationhealth.com/articles/clinical-profile-record-patient-medical-history) | **one column; heading reads "Patients", the name is the lead line** |
| Lab trend with reference range | ✓ graphs; range changes plotted separately [⁸](https://www.uwmedicine.org/specialties/laboratory-medicine-and-pathology/clinical-lab-locations/lab-equipment-updates) | ✓ ranges drawn, mixed units refused [⁹](https://www.munsonhealthcare.org/sites/default/files/media/file/Labs%20Component%20Overview.pdf) | ✓ graph view by default [¹⁰](https://help.athenahealth.com/Ohelp/Content/Chart%20Sections/C_Flowsheets_Tab.htm) | ✓ (mobile) | ✓ same vendor + LOINC only [¹¹](https://help.elationhealth.com/articles/Viewing-results-from-lab-interfaces) | **✓ TSH and fT4 charts with range band, flagged points marked** |
| Imaging | ✓ result notifications | ✓ narrative reports | ✓ Results tab | ✓ | – | **✓ schematic ultrasound drawings** |
| Dose history | ✓ (Rover med admin) | – | – | ✓ meds in note | – | **✓ dose list and timeline** |
| Alerts / decision support | ✓ passive banner → navigator → pop-up → hard stop [¹²](https://pmc.ncbi.nlm.nih.gov/articles/PMC8959093) | ✓ Discern alerts persist until cleared [¹³](https://hi.northernlighthealth.org/Education-Library/Newsletters/Clinical-Staff-(1)/2023/Inpatient-Nursing-Clinical-Staff-Newsletter-Novemb.aspx) | ✓ care gaps tied to quality measures, clear when done [¹⁴](https://help.athenahealth.com/Ohelp/Content/Chart%20Sections/C_Quality_Management_Tab.htm) | ✓ PRISMA pre-visit inferences | ✓ care gaps | **✓ flags stay open until acknowledged with a note; one severity** |
| Rule versioning visible to clinicians | – | – (admins configure) | – | – | – | **✓ versions, valid-from, publisher; old flags keep their version** |
| Audit trail visible to users | patient: app access log [¹⁵](https://www.mychart.org/l/en-us/help/app-access-view/) | patient: access log [¹⁶](https://docs.oracle.com/en/industries/health/health-patient-portal/hppug/view-access-logs.html) | staff: portal access history | – | – | **✓ every decision, filter by patient and rule (clinician only)** |
| Patient next steps | ✓ Care Companion to-dos, reminders, "I have questions" [¹⁷](https://wexnermedical.osu.edu/features/myhealth/care-companion) | results with range badge [¹⁸](https://docs.oracle.com/en/industries/health/health-patient-portal/hppug/view-test-results.html) | results released after review, notify or not [¹⁹](https://help.athenahealth.com/Ohelp/Content/Features/aCom_ResultsCall_A.htm) | self-tracked trends (healow) | visit summaries from signed notes [²⁰](https://help.elationhealth.com/articles/elation-patient-passport-an-introduction) | **✓ six stages, "what comes next", approved summary; read-only** |
| AI summary and approval | ✓ chart summaries, drafted replies reviewed before sending [²¹](https://www.epic.com/software/ai/) | ✓ every summary links its sources [⁵](https://docs.oracle.com/en/industries/health/oracle-health-ehr/ehrfg/summaries.html) | ✓ draft note; suggested diagnoses and orders accepted one by one [²²](https://help.athenahealth.com/Ohelp/Content/Features/C_Ambient_Notes_A.htm) | ✓ sectioned draft plus next steps, clinician approves [²³](https://www.techtarget.com/searchhealthit/news/366578049/EHR-Vendor-eClinicalWorks-Taps-AI-Tool-for-Clinical-Documentation) | ✓ structured note, states what it never writes [²⁴](https://help.elationhealth.com/articles/Note-Assist-Guide-FAQ) | **✓ "Draft, not yet approved", entries used, confidence; approve, edit, reject with reason** |
| Confidence shown on AI text | – | – | – | – | – | **✓ chip and meter** |
| Separate phone experience | ✓ Haiku, Canto, Rover | ✓ mobile AI summaries | ✓ provider app | ✓ eClinicalTouch | ✓ Elation Go | **✓ same app, phone first** |

## What each does better than this demo

- **Epic:** graded alert intensity, from a passive yellow navigator header to an interruptive pop-up or hard stop ([source](https://pmc.ncbi.nlm.nih.gov/articles/PMC6924327)); an interactive patient to-do list with reminders and "I understand / I have questions" ([source](https://wexnermedical.osu.edu/features/myhealth/care-companion)); a persistent summary sidebar on the record ([source](https://medicine-matters.blogs.hopkinsmedicine.org/?p=13443)); patients can see who accessed their record ([source](https://www.mychart.org/l/en-us/help/app-access-view/)).
- **Oracle Health:** each AI summary links to the chart entries it came from, on desktop and mobile ([source](https://docs.oracle.com/en/industries/health/oracle-health-ehr/ehrfg/summaries.html)); the patient portal labels AI-generated content with citations ([source](https://hitconsultant.net/2026/08/12/oracle-health-launches-ai-powered-patient-portal-us/)); trend graphs refuse to mix units ([source](https://www.munsonhealthcare.org/sites/default/files/media/file/Labs%20Component%20Overview.pdf)).
- **athenaOne:** a result reaches the patient only after a clinician has reviewed it, with a choice to notify or not ([source](https://help.athenahealth.com/Ohelp/Content/Features/aCom_ResultsCall_A.htm)); the trend graph opens from the worklist row on hover ([source](https://help.athenahealth.com/Ohelp/Content/C_Clinical_Inbox_PH.htm)); AI-suggested diagnoses and orders are accepted or rejected one by one ([source](https://www.athenahealth.com/resources/blog/clinical-ai-across-workflow)).
- **eClinicalWorks:** the AI draft comes in sections with suggested next steps, each for the clinician to approve ([source](https://www.eclinicalworks.com/eclinicalworks-integrates-with-sunoh-ai-a-revolutionary-ai-powered-ambient-listening-technology-developed-by-healow-for-clinical-documentation/)); the previous visit sits next to the current one ([source](https://www.eclinicalworks.com/?p=21667)).
- **Elation:** a clinical profile panel stays beside every note ([source](https://help.elationhealth.com/articles/clinical-profile-record-patient-medical-history)); the AI's scope is stated plainly, including the section it never writes ([source](https://help.elationhealth.com/articles/Note-Assist-Guide-FAQ)).

**Where the demo is ahead:** no public material shows clinicians a rule's versions and which version raised a flag, a confidence level on AI text, or a calm six-stage pathway for the patient. Those stay the demo's differentiators.

## Visual language side by side

| Aspect | Epic | Oracle Health | athenaOne | eClinicalWorks | Elation | **Ours** |
|---|---|---|---|---|---|---|
| Layout and navigation | tabs across the top, Storyboard sidebar on the left | flowsheet grids; new EHR is voice-first | chart tabs, inbox | encounter tab, unified "Canvas" | two panes: profile left, note right | **left sidebar ≥ 900px; top bar, drawer and bottom bar on phones** |
| Density | high | high (grids) | high | high | medium | **low: one card per section, wide margins at 1280px** |
| Flags and alerts | yellow navigator header, banners, pop-ups | colour-coded abnormal and critical values | care-gap alerts | – | – | **amber left border and "Open" badge; one level** |
| Charts | graph a test's history | numeric only, range drawn | graph view by default | – | – | **line with shaded range band, out-of-range points as amber diamonds** |
| Patient-facing tone | friendly task list | value plus range badge | results first on home | app-store style | redesigned, plainer | **calm, plain language, "You are here"** |
| Phone vs desktop | separate apps per role | mobile AI summaries | separate provider and patient apps | separate apps | separate phone app | **one responsive app** |

Own findings from the screenshots: at 1280px the record is a single column and the lab chart sits below the fold; at 390px the patient picker in the top bar cuts the name off ("Jovana…"); the Rules page stacked the same "simplified thresholds" notice twice (fixed with this benchmark).

## Ranked gaps

Impact: how much it improves the demo's story for a clinician or patient (H/M/L). Effort: H/M/L for this codebase. Ranked by impact, then lower effort.

| # | Gap | Seen in | Impact | Effort | Issue |
|---|---|---|---|---|---|
| 1 | Record header with the patient's name and a persistent summary panel (stage, open flags, current dose, last TSH) beside the record on desktop | Epic, Elation, eClinicalWorks | H | M | [#3](https://github.com/optivem/healthcare/issues/3) |
| 2 | Flag severity: info, warning and urgent, with an urgent banner on the record and the patient list | Epic, Oracle Health | H | M | [#4](https://github.com/optivem/healthcare/issues/4) |
| 3 | AI summary sentences that link to the record entries they used (click to jump to the lab, scan or dose) | Oracle Health | H | M | [#5](https://github.com/optivem/healthcare/issues/5) |
| 4 | Patient next steps as a to-do list with "I understand" / "I have questions", logged for the clinician | Epic | H | M | [#6](https://github.com/optivem/healthcare/issues/6) |
| 5 | Patient view: "who looked at my record" from the audit trail | Epic, Oracle Health, athenaOne | M | L | [#7](https://github.com/optivem/healthcare/issues/7) |
| 6 | Open the lab trend from the patient-list row | athenaOne | M | L | [#8](https://github.com/optivem/healthcare/issues/8) |
| 7 | Phone top bar: the patient picker truncates the name at 390px | own finding | L | L | [#9](https://github.com/optivem/healthcare/issues/9) |
| 8 | Accept or reject the AI draft's points one by one | athenaOne, eClinicalWorks | M | H | not filed: whole-draft approve, edit or reject is enough for one summary per record |
| 9 | Release rule for new results to the patient (review first, notify or not) | athenaOne, Elation | M | M | not filed: the patient view already shows only approved content and no raw results |
