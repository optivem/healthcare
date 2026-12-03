# Risk register

**This is not a certification.** It is only the shape of the evidence a medical-device certification would ask for: each hazard, how bad it would be, the requirement that controls it and the tests that prove the control. The demo, its clinic, its patients and its thresholds are invented, and nothing here is medical advice.

`npm run trace` reads this file and writes hazard → requirement → test into `docs/traceability.md` and `src/domain/traceability.json` (shown on `/requirements`). It fails (non-zero exit) when a hazard has no controlling requirement, names an unknown requirement, or names a requirement without a test. `npm run build` runs the same check (`node scripts/trace.mjs --check`, which writes nothing), so a broken chain also stops the build and the deploy.

Format: one `- **HAZ-n** text` line per hazard, then three sub-lines: `Severity:` (high, medium or low), `Controls:` (requirement IDs, comma-separated) and `SR:` (the hazard in Serbian, for the page). IDs are stable: a removed hazard keeps its number retired.

Severity, simplified: **high** could lead to a wrong treatment or a missed one; **medium** could delay care or hide how a decision was made; **low** could confuse or worry a patient.

## Hazards

- **HAZ-1** An imported lab result is filed under the wrong patient, so treatment is decided on someone else's value.
  - Severity: high
  - Controls: REQ-LAB-1, REQ-LAB-2
  - SR: Увезени лабораторијски налаз се упише у картон погрешног пацијента, па се о лечењу одлучује према туђој вредности.
- **HAZ-2** An imported value in another unit (free T4 in ng/dL) is read as the record's unit, or an impossible value is saved, so a flag is raised or missed wrongly.
  - Severity: high
  - Controls: REQ-LAB-1, REQ-LAB-2
  - SR: Увезена вредност у другој јединици (слободни T4 у ng/dL) прочита се као јединица картона, или се сачува немогућа вредност, па се упозорење погрешно подигне или изостане.
- **HAZ-3** A result is checked by the wrong rule version, so a flag is raised or missed by a threshold that did not apply on that date.
  - Severity: high
  - Controls: REQ-RULE-2, REQ-RULE-3, REQ-LAB-2
  - SR: Налаз се провери погрешном верзијом правила, па се упозорење подигне или изостане по прагу који тог дана није важио.
- **HAZ-4** Publishing a new rule version silently rewrites past flags, so the record no longer shows what the clinician saw when deciding.
  - Severity: medium
  - Controls: REQ-RULE-1, REQ-RULE-4
  - SR: Објава нове верзије правила тихо промени стара упозорења, па картон више не показује оно што је лекар видео када је одлучивао.
- **HAZ-5** An urgent flag is lost among other patients and flags, so likely overt hypothyroidism is not seen in time.
  - Severity: high
  - Controls: REQ-CW-6, REQ-CW-1, REQ-CW-3
  - SR: Хитно упозорење се изгуби међу другим пацијентима и упозорењима, па се вероватна изражена хипотиреоза не примети на време.
- **HAZ-6** The clinician cannot see why a flag was raised and acts on it blindly, or misses that a newer rule version would decide differently.
  - Severity: medium
  - Controls: REQ-CW-7, REQ-RULE-3
  - SR: Лекар не види зашто је упозорење подигнуто и поступа на слепо, или не примети да би новија верзија правила одлучила другачије.
- **HAZ-7** An AI draft that no clinician has approved is shown to the patient.
  - Severity: high
  - Controls: REQ-PV-3, REQ-AI-1, REQ-AI-3
  - SR: Нацрт вештачке интелигенције који ниједан лекар није одобрио приказује се пацијенту.
- **HAZ-8** The AI summary states something the record does not support, and the clinician approves it without seeing where each sentence came from.
  - Severity: medium
  - Controls: REQ-AI-4, REQ-AI-2
  - SR: Сажетак вештачке интелигенције тврди нешто што картон не потврђује, а лекар га одобри не видевши одакле долази свака реченица.
- **HAZ-9** A patient sees another patient's record or audit entries.
  - Severity: high
  - Controls: REQ-PV-4, REQ-PV-6
  - SR: Пацијент види туђи картон или туђе записе у дневнику промена.
- **HAZ-10** A patient is moved to the next stage before the current one is done, e.g. a treatment decision without lab results.
  - Severity: medium
  - Controls: REQ-PATH-1, REQ-PATH-2
  - SR: Пацијент пређе у следећу фазу пре него што је тренутна завршена, нпр. одлука о лечењу без лабораторијских налаза.
- **HAZ-11** A follow-up after a dose change is not scheduled or not noticed when overdue, so the new dose is never checked.
  - Severity: medium
  - Controls: REQ-PATH-3, REQ-CW-1
  - SR: Контрола после промене дозе се не закаже или се не примети да касни, па нова доза никад не буде проверена.
- **HAZ-12** A decision cannot be reconstructed afterwards: who did what and when is missing, or an entry was overwritten.
  - Severity: medium
  - Controls: REQ-PATH-4, REQ-AUD-1, REQ-LAB-3
  - SR: Одлука се касније не може реконструисати: недостаје ко је шта урадио и када, или је запис преписан.
- **HAZ-13** A patient is alarmed or confused by raw flags and rule names, or does not understand what to do next.
  - Severity: low
  - Controls: REQ-PV-2, REQ-PV-5, REQ-CW-8
  - SR: Пацијента уплаше или збуне сирова упозорења и називи правила, или не разуме шта треба да уради даље.
