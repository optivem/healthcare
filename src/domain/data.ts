// The invented sample data of the demo (docs/requirements.md). Only src/mocks/seed.ts imports this file;
// screens read it through GET /api/clinic. All people, values and dates are invented. Not medical advice.
import type {
  Actor, AuditEntry, ClinicDb, Flag, Lab, Patient, RuleVersion, Scan, ScanPicture, Severity, StageId, Summary, Text, Treatment, Visit,
} from "./types";
import { nextTasks } from "./constants";

const T = (en: string, sr: string): Text => ({ en, sr });
const at = (date: string, time: string) => `${date}T${time}Z`;
const C: Actor = "clinician";

// ---- Patients ----------------------------------------------------------------------------------------------------

/** The date each patient entered each stage; the last one is the current stage and its start (REQ-PATH-1). */
const STAGE_HISTORY: Record<string, [StageId, string][]> = {
  p1: [[1, "2026-12-01"]],
  p2: [[1, "2026-11-20"], [2, "2026-11-21"]],
  p3: [[1, "2026-11-02"], [2, "2026-11-03"], [3, "2026-11-13"]],
  p4: [[1, "2026-10-26"], [2, "2026-10-27"], [3, "2026-11-10"], [4, "2026-11-17"]],
  p5: [[1, "2026-07-20"], [2, "2026-07-21"], [3, "2026-07-28"], [4, "2026-07-31"], [5, "2026-08-03"]],
  p6: [[1, "2026-06-30"], [2, "2026-07-01"], [3, "2026-07-11"], [4, "2026-07-15"], [5, "2026-07-16"]],
  p7: [[1, "2026-02-16"], [2, "2026-02-17"], [3, "2026-02-24"], [4, "2026-02-27"], [5, "2026-03-02"], [6, "2026-08-24"]],
};

/** `prep`: what the patient does before the next step; with the step itself it makes the patient's to-do list (REQ-PV-5). */
const PEOPLE: { id: string; name: Text; age: number; next: Omit<Patient["next"], "tasks">; prep: Text[]; story: Text }[] = [
  { id: "p1", name: T("Ana Petrović", "Ана Петровић"), age: 34,
    next: { date: "2026-12-03", text: T("Blood test: TSH and free T4", "Анализа крви: ТСХ и слободни Т4"), plain: T("A blood test on 3 December. No need to eat beforehand.", "Анализа крви 3. децембра. Није потребно да будете на гладно.") },
    prep: [T("Bring the lab request you got at today's visit.", "Понесите упут за анализе који сте добили на данашњем прегледу.")],
    story: T("Tiredness and weight gain; first visit today, labs ordered.", "Умор и повећање телесне тежине; први преглед данас, анализе су заказане.") },
  { id: "p2", name: T("Milica Jovanović", "Милица Јовановић"), age: 41,
    next: { date: "2026-12-04", text: T("Thyroid ultrasound", "Ултразвук штитасте жлезде"), plain: T("A short, painless ultrasound of your neck on 4 December.", "Кратак, безболан ултразвук врата 4. децембра.") },
    prep: [T("Nothing to prepare. A top that leaves your neck free makes it easier.", "Није потребна припрема. Лакше је ако обучете горњи део одеће који оставља врат слободним.")],
    story: T("TSH 7.8, free T4 13.1. Ultrasound booked.", "ТСХ 7.8, слободни Т4 13.1. Ултразвук је заказан.") },
  { id: "p3", name: T("Jovana Ilić", "Јована Илић"), age: 52,
    next: { date: "2026-12-08", text: T("Treatment decision visit", "Преглед за одлуку о лечењу"), plain: T("A visit on 8 December to talk about the scan and what to do next.", "Преглед 8. децембра да разговарамо о налазу и следећем кораку.") },
    prep: [T("Write down any questions you want to ask at the visit.", "Запишите питања која желите да поставите на прегледу.")],
    story: T("TSH 3.1; scan shows a 14 mm TI-RADS 4 nodule.", "ТСХ 3.1; ултразвук показује чвор од 14 mm, TI-RADS 4.") },
  { id: "p4", name: T("Marko Nikolić", "Марко Николић"), age: 47,
    next: { date: "2026-12-02", text: T("Treatment decision with the clinician", "Одлука о лечењу са лекаром"), plain: T("A visit on 2 December where your doctor explains the results and the plan.", "Преглед 2. децембра на којем ће вам лекар објаснити налазе и план.") },
    prep: [T("Bring a list of any medicines you take.", "Понесите списак лекова које узимате.")],
    story: T("TSH 12.4, free T4 9.8. AI summary draft waiting for approval.", "ТСХ 12.4, слободни Т4 9.8. Нацрт AI резимеа чека одобрење.") },
  { id: "p5", name: T("Ivana Stojanović", "Ивана Стојановић"), age: 29,
    next: { date: "2026-12-15", text: T("Review dose; follow-up lab", "Преглед дозе; контролна анализа"), plain: T("A check-up on 15 December to see whether your dose still suits you.", "Контрола 15. децембра да видимо да ли вам доза и даље одговара.") },
    prep: [T("Have the blood test a few days before the check-up. On that morning, take your tablet after the blood is taken.", "Урадите анализу крви неколико дана пре контроле. Тог јутра попијте таблету тек након вађења крви.")],
    story: T("On levothyroxine 50 → 75 µg. Latest TSH 0.2.", "На левотироксину 50 → 75 µg. Последњи ТСХ 0.2.") },
  { id: "p6", name: T("Dragana Pavlović", "Драгана Павловић"), age: 63,
    next: { date: "2026-12-03", text: T("Follow-up lab (TSH overdue)", "Контролна анализа (ТСХ касни)"), plain: T("A blood test on 3 December to check how the new dose is working.", "Анализа крви 3. децембра да проверимо како делује нова доза.") },
    prep: [T("On the morning of the blood test, take your tablet after the blood is taken.", "Ујутру на дан анализе попијте таблету тек након вађења крви.")],
    story: T("Dose changed 2026-09-20, no TSH since.", "Доза промењена 2026-09-20, од тада нема ТСХ.") },
  { id: "p7", name: T("Stefan Đorđević", "Стефан Ђорђевић"), age: 38,
    next: { date: "2027-09-15", text: T("Annual review", "Годишња контрола"), plain: T("Your yearly check-up in September 2027.", "Ваша годишња контрола у септембру 2027.") },
    prep: [T("Have a blood test (TSH) about a week before your yearly check-up.", "Урадите анализу крви (ТСХ) отприлике недељу дана пре годишње контроле.")],
    story: T("Two in-range follow-ups on 75 µg; annual review 2027-09.", "Две контроле у опсегу на 75 µg; годишња контрола 2027-09.") },
];

const patients = (): Patient[] => PEOPLE.map(({ prep, ...p }) => {
  const last = STAGE_HISTORY[p.id].at(-1)!;
  return { ...p, stage: last[0], stageSince: last[1], next: { ...p.next, tasks: nextTasks(p.id, p.next.date, p.next.plain, prep) } };
});

// ---- Record entries ----------------------------------------------------------------------------------------------

const visits = (): Visit[] => [
  { id: "p1-visit-1", patientId: "p1", date: "2026-12-01", by: C, notes: T("Tiredness and weight gain for three months. No other illness. Labs ordered.", "Умор и повећање тежине три месеца. Без других болести. Анализе су заказане.") },
  { id: "p2-visit-1", patientId: "p2", date: "2026-11-20", by: C, notes: T("Tiredness, dry skin, feeling cold.", "Умор, сува кожа, осећај хладноће.") },
  { id: "p3-visit-1", patientId: "p3", date: "2026-11-02", by: C, notes: T("Neck swelling noticed, mild tiredness.", "Примећен оток на врату, блажи умор.") },
  { id: "p4-visit-1", patientId: "p4", date: "2026-10-26", by: C, notes: T("Tiredness, constipation, weight gain over six months.", "Умор, затвор и повећање тежине током шест месеци.") },
  { id: "p5-visit-1", patientId: "p5", date: "2026-07-20", by: C, notes: T("Tiredness and feeling cold; mother has a thyroid condition.", "Умор и осећај хладноће; мајка има болест штитасте жлезде.") },
  { id: "p6-visit-1", patientId: "p6", date: "2026-06-30", by: C, notes: T("Tiredness, slow thinking, dry skin.", "Умор, успорено мишљење, сува кожа.") },
  { id: "p7-visit-1", patientId: "p7", date: "2026-02-16", by: C, notes: T("Tiredness and hair thinning.", "Умор и проређивање косе.") },
];

const lab = (n: number, patientId: string, date: string, tsh: number, ft4: number): Lab => ({ id: `${patientId}-lab-${n}`, patientId, date, by: C, tsh, ft4 });
const labs = (): Lab[] => [
  lab(1, "p2", "2026-11-27", 7.8, 13.1),
  lab(1, "p3", "2026-11-12", 3.1, 16.0),
  lab(1, "p4", "2026-11-09", 12.4, 9.8),
  lab(1, "p5", "2026-07-27", 4.4, 12.5), lab(2, "p5", "2026-09-15", 4.3, 14.0), lab(3, "p5", "2026-10-28", 2.2, 16.5), lab(4, "p5", "2026-11-24", 0.2, 19.0),
  lab(1, "p6", "2026-07-10", 6.2, 14.0),
  lab(1, "p7", "2026-02-23", 4.4, 12.8), lab(2, "p7", "2026-04-13", 4.1, 14.5), lab(3, "p7", "2026-06-01", 1.9, 16.0), lab(4, "p7", "2026-08-24", 2.1, 15.8),
];

// Example images from Wikimedia Commons (cropped, metadata stripped); the findings stay invented (REQ-CW-9).
const commons = (file: string, name: string): ScanPicture =>
  ({ src: `/scans/${name}.jpg`, author: "Nevit Dilmen", licence: "CC BY-SA 3.0", source: `https://commons.wikimedia.org/wiki/File:${file}` });
const IMG = {
  nodule1: commons("Thyroid_ultrasound_110321103242_1039200.jpg", "thyroid-nodule-1"),
  nodule2: commons("Thyroid_ultrasound_110302081524_0819480.jpg", "thyroid-nodule-2"),
  normal1: commons("Thyroid_ultrasound_110314142256_1423520.jpg", "thyroid-normal-1"),
  normal2: commons("Thyroid_ultrasound_110304142324_1439030.jpg", "thyroid-normal-2"),
};
const scans = (): Scan[] => [
  { id: "p3-scan-1", patientId: "p3", date: "2026-11-25", by: C, nodules: [{ sizeMm: 14, tirads: 4 }], findings: T("One nodule, 14 mm, TI-RADS 4, right lobe.", "Један чвор, 14 mm, TI-RADS 4, десни режањ."), images: [IMG.nodule1, IMG.nodule2] },
  { id: "p4-scan-1", patientId: "p4", date: "2026-11-16", by: C, nodules: [], findings: T("No nodules. Thyroid slightly enlarged.", "Без чворова. Штитаста жлезда благо увећана."), images: [IMG.normal1] },
  { id: "p5-scan-1", patientId: "p5", date: "2026-07-30", by: C, nodules: [], findings: T("No nodules.", "Без чворова."), images: [IMG.normal2] },
  { id: "p6-scan-1", patientId: "p6", date: "2026-07-14", by: C, nodules: [], findings: T("No nodules.", "Без чворова."), images: [IMG.normal1] },
  { id: "p7-scan-1", patientId: "p7", date: "2026-02-26", by: C, nodules: [], findings: T("No nodules.", "Без чворова."), images: [IMG.normal2] },
];

const tr = (n: number, patientId: string, date: string, kind: Treatment["kind"], doseUg: number, en: string, sr: string): Treatment =>
  ({ id: `${patientId}-tr-${n}`, patientId, date, by: C, kind, doseUg, note: T(en, sr) });
const treatments = (): Treatment[] => [
  tr(1, "p5", "2026-08-03", "start", 50, "Start levothyroxine 50 µg.", "Почетак левотироксина 50 µg."),
  tr(2, "p5", "2026-09-16", "dose", 75, "Dose raised to 75 µg.", "Доза повећана на 75 µg."),
  tr(1, "p6", "2026-07-16", "start", 50, "Start levothyroxine 50 µg.", "Почетак левотироксина 50 µg."),
  tr(2, "p6", "2026-09-20", "dose", 75, "Dose raised to 75 µg.", "Доза повећана на 75 µg."),
  tr(1, "p7", "2026-03-02", "start", 50, "Start levothyroxine 50 µg.", "Почетак левотироксина 50 µg."),
  tr(2, "p7", "2026-04-14", "dose", 75, "Dose raised to 75 µg.", "Доза повећана на 75 µg."),
];

// ---- Rules (REQ-RULE-1): versions are never edited ------------------------------------------------------------------

// Severities (REQ-CW-6): likely overt hypothyroidism is urgent; the other thresholds warn; an overdue lab is information.
const rv = (ruleId: RuleVersion["ruleId"], version: number, threshold: number, unit: RuleVersion["unit"], op: RuleVersion["op"], severity: Severity, validFrom: string, publishedOn: string, title: Text, description: Text): RuleVersion =>
  ({ ruleId, version, threshold, unit, op, validFrom, publishedBy: C, publishedOn, severity, title, description });
const rules = (): RuleVersion[] => {
  const V1 = ["2025-01-01", "2024-12-20"] as const;
  const V2 = ["2026-10-01", "2026-09-24"] as const;
  return [
    rv("TSH-HIGH", 1, 4.5, "mIU/L", "above", "warning", ...V1, T("TSH above threshold: flag for the doctor", "ТСХ изнад границе: ознака за лекара"), T("TSH above 4.5 mIU/L.", "ТСХ изнад 4.5 mIU/L.")),
    rv("TSH-HIGH", 2, 4.0, "mIU/L", "above", "warning", ...V2, T("TSH above threshold: flag for the doctor", "ТСХ изнад границе: ознака за лекара"), T("TSH above 4.0 mIU/L.", "ТСХ изнад 4.0 mIU/L.")),
    rv("TSH-LOW-TREATED", 1, 0.1, "mIU/L", "below", "warning", ...V1, T("TSH below threshold on levothyroxine: possible over-treatment", "ТСХ испод границе на левотироксину: могуће прекомерно лечење"), T("TSH below 0.1 mIU/L while on levothyroxine.", "ТСХ испод 0.1 mIU/L током терапије левотироксином.")),
    rv("TSH-LOW-TREATED", 2, 0.3, "mIU/L", "below", "warning", ...V2, T("TSH below threshold on levothyroxine: possible over-treatment", "ТСХ испод границе на левотироксину: могуће прекомерно лечење"), T("TSH below 0.3 mIU/L while on levothyroxine.", "ТСХ испод 0.3 mIU/L током терапије левотироксином.")),
    rv("FT4-LOW", 1, 12, "pmol/L", "below", "urgent", ...V1, T("Free T4 low with TSH above range: likely overt hypothyroidism", "Низак слободни Т4 уз ТСХ изнад опсега: вероватан манифестни хипотироидизам"), T("Free T4 below 12 pmol/L with TSH above range.", "Слободни Т4 испод 12 pmol/L уз ТСХ изнад опсега.")),
    rv("NODULE-SIZE", 1, 10, "mm", "atLeast", "warning", ...V1, T("Nodule 10 mm or more with TI-RADS 4 or 5: discuss biopsy", "Чвор од 10 mm или већи са TI-RADS 4 или 5: разговор о биопсији"), T("Nodule of at least 10 mm with TI-RADS 4 or 5.", "Чвор од најмање 10 mm са TI-RADS 4 или 5.")),
    rv("LABS-OVERDUE", 1, 8, "weeks", "within", "info", ...V1, T("No TSH within 8 weeks after a dose change: overdue follow-up", "Нема ТСХ у року од 8 недеља након промене дозе: касни контрола"), T("No TSH within 8 weeks after a dose change.", "Нема ТСХ у року од 8 недеља након промене дозе.")),
  ];
};

// ---- Flags (REQ-RULE-3): each records rule ID, version, value and threshold ---------------------------------------------

/** The flag keeps the severity of the rule version that raised it (REQ-CW-6). */
const flag = (id: string, patientId: string, ruleId: Flag["ruleId"], version: number, value: number, threshold: number, unit: Flag["unit"], entryId: string, date: string): Flag =>
  ({ id, patientId, ruleId, version, value, threshold, unit, severity: rules().find((r) => r.ruleId === ruleId && r.version === version)!.severity, entryId, date, status: "open" });
// p5's TSH 4.3 on 2026-09-15 was checked by TSH-HIGH v1 (> 4.5) and raised no flag; under v2 it would have.
// p6's TSH-HIGH v1 flag stays v1 although v2 was published afterwards.
const flags = (): Flag[] => [
  flag("f1", "p2", "TSH-HIGH", 2, 7.8, 4.0, "mIU/L", "p2-lab-1", "2026-11-27"),
  flag("f2", "p3", "NODULE-SIZE", 1, 14, 10, "mm", "p3-scan-1", "2026-11-25"),
  flag("f3", "p4", "TSH-HIGH", 2, 12.4, 4.0, "mIU/L", "p4-lab-1", "2026-11-09"),
  flag("f4", "p4", "FT4-LOW", 1, 9.8, 12, "pmol/L", "p4-lab-1", "2026-11-09"),
  flag("f5", "p5", "TSH-LOW-TREATED", 2, 0.2, 0.3, "mIU/L", "p5-lab-4", "2026-11-24"),
  flag("f6", "p6", "TSH-HIGH", 1, 6.2, 4.5, "mIU/L", "p6-lab-1", "2026-07-10"),
  flag("f7", "p6", "LABS-OVERDUE", 1, 8, 8, "weeks", "p6-tr-2", "2026-11-15"),
];

// ---- AI summaries (REQ-AI-*) ---------------------------------------------------------------------------------------------

/** A summary sentence and the record entries behind it (REQ-AI-4). */
const sen = (sources: string[], en: string, sr: string) => ({ text: T(en, sr), sources });
/** The summary's whole text is its sentences joined. */
const sentencesText = (s: { text: Text }[]): Text => T(s.map((x) => x.text.en).join(" "), s.map((x) => x.text.sr).join(" "));

const summaries = (): Summary[] => {
  const p4 = [
    sen(["p4-lab-1", "p4-visit-1"],
      "Your blood test shows that your thyroid is working more slowly than it should, which can explain the tiredness and weight gain.",
      "Ваша анализа крви показује да штитаста жлезда ради спорије него што би требало, што може објаснити умор и повећање тежине."),
    sen(["p4-scan-1"], "The ultrasound found no nodules.", "Ултразвук није открио чворове."),
    sen(["p4-visit-1", "p4-lab-1"],
      "Your doctor will explain the options at your visit on 2 December and decide the next step with you.",
      "Лекар ће вам на прегледу 2. децембра објаснити могућности и заједно са вама одлучити о следећем кораку."),
  ];
  const p7 = [
    sen(["p7-lab-3", "p7-lab-4", "p7-tr-2"],
      "Your thyroid hormone levels have been in the healthy range at your last two check-ups on a daily dose of 75 µg.",
      "Нивои хормона штитасте жлезде су на последње две контроле били у здравом опсегу уз дневну дозу од 75 µg."),
    sen(["p7-tr-1", "p7-tr-2"], "Your treatment is steady.", "Лечење је стабилно."),
    sen(["p7-lab-4"], "The next step is a yearly check-up in September 2027.", "Следећи корак је годишња контрола у септембру 2027."),
  ];
  return [
    { id: "s-p4-1", patientId: "p4", status: "draft", confidence: 82, draftedOn: "2026-11-30",
      usedEntries: ["p4-visit-1", "p4-lab-1", "p4-scan-1"], sentences: p4, text: sentencesText(p4) },
    { id: "s-p7-1", patientId: "p7", status: "approved", confidence: 93, draftedOn: "2026-08-25", decidedOn: "2026-08-26", decidedBy: C,
      usedEntries: ["p7-visit-1", "p7-lab-1", "p7-scan-1", "p7-tr-1", "p7-lab-2", "p7-tr-2", "p7-lab-3", "p7-lab-4"], sentences: p7, text: sentencesText(p7) },
  ];
};

// ---- Audit trail (REQ-AUD-1), newest first ------------------------------------------------------------------------------

const auditEntries = (db: Omit<ClinicDb, "audit">): AuditEntry[] => {
  const out: Omit<AuditEntry, "id">[] = [];
  for (const r of db.rules) {
    out.push({ at: at(r.publishedOn, "09:00:00"), by: r.publishedBy, kind: "rule-published", ruleId: r.ruleId, ruleVersion: r.version, severity: r.severity,
      what: T(`Rule ${r.ruleId} v${r.version} published, valid from ${r.validFrom}`, `Правило ${r.ruleId} в${r.version} објављено, важи од ${r.validFrom}`),
      before: r.version > 1 ? `v${r.version - 1}` : "—", after: `v${r.version}: ${r.op} ${r.threshold} ${r.unit}` });
  }
  for (const [pid, hist] of Object.entries(STAGE_HISTORY)) {
    hist.slice(1).forEach(([stage, date], i) => out.push({ at: at(date, "10:00:00"), by: C, kind: "stage-changed", patientId: pid,
      what: T("Stage changed", "Промена фазе"), before: String(hist[i][0]), after: String(stage) }));
  }
  const entry = (patientId: string, date: string, id: string, en: string, sr: string) =>
    out.push({ at: at(date, "09:30:00"), by: C, kind: "record-entry", patientId, what: T(en, sr), after: id });
  // The clinician opened the record on the day of the first visit (REQ-PV-6).
  db.visits.forEach((v) => out.push({ at: at(v.date, "09:20:00"), by: C, kind: "record-viewed", patientId: v.patientId, what: T("Record viewed", "Картон прегледан") }));
  db.visits.forEach((v) => entry(v.patientId, v.date, v.id, "Visit recorded", "Унет преглед"));
  db.labs.forEach((l) => entry(l.patientId, l.date, l.id, `Lab result recorded: TSH ${l.tsh}, free T4 ${l.ft4}`, `Унет налаз: ТСХ ${l.tsh}, слободни Т4 ${l.ft4}`));
  db.scans.forEach((s) => entry(s.patientId, s.date, s.id, "Ultrasound recorded", "Унет ултразвучни налаз"));
  db.treatments.forEach((t) => entry(t.patientId, t.date, t.id, `Treatment recorded: ${t.note.en}`, `Унето лечење: ${t.note.sr}`));
  for (const f of db.flags) {
    out.push({ at: at(f.date, "09:45:00"), by: "system", kind: "flag-raised", patientId: f.patientId, ruleId: f.ruleId, ruleVersion: f.version, severity: f.severity,
      what: T(`Flag ${f.ruleId} v${f.version} raised`, `Подигнута ознака ${f.ruleId} в${f.version}`), after: `${f.value} ${f.unit} vs ${f.threshold} ${f.unit}` });
  }
  for (const s of db.summaries) {
    out.push({ at: at(s.draftedOn, "08:00:00"), by: "ai", kind: "summary-drafted", patientId: s.patientId, what: T("Summary drafted", "Нацрт резимеа направљен"), after: "draft" });
    if (s.status === "approved" && s.decidedOn) out.push({ at: at(s.decidedOn, "11:00:00"), by: C, kind: "summary-approved", patientId: s.patientId, what: T("Summary approved", "Резиме одобрен"), before: "draft", after: "approved" });
  }
  out.sort((a, b) => b.at.localeCompare(a.at));
  return out.map((e, i) => ({ id: `a${out.length - i}`, ...e }));
};

/** A fresh copy of the sample database. */
export function seedClinic(): ClinicDb {
  const base = { patients: patients(), visits: visits(), labs: labs(), scans: scans(), treatments: treatments(), rules: rules(), flags: flags(), summaries: summaries() };
  return { ...base, audit: auditEntries(base) };
}
