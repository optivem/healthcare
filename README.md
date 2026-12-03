# Healthcare

[![pipeline](https://github.com/optivem/healthcare/actions/workflows/pipeline.yml/badge.svg)](https://github.com/optivem/healthcare/actions/workflows/pipeline.yml)

"Healthcare" ("Здравство"): a phone-first demo web app for following patients through ultrasound and lab results at an invented clinic, "Дијагностички центар" (Diagnostic Centre). The example pathway is thyroid follow-up: stages from first visit to a stable dose, versioned clinical rules that raise flags, an audit trail, a calm patient view and an AI-drafted summary that a clinician approves. English and Serbian Cyrillic. AI suggests, a person decides. All data is invented; this is not medical advice.

Live demo: https://healthcare.optivem.com. Part of [Optivem demos](https://demo.optivem.com). This repo follows the [demo-app standard](https://github.com/optivem/demo#the-demo-app-standard).

Requirements and their IDs: [`docs/requirements.md`](docs/requirements.md). Which acceptance test proves which requirement: [`docs/traceability.md`](docs/traceability.md).

## Develop

```sh
npm install
npm run dev              # dev server
npm run check:i18n       # translations and module registry only
npm run build            # i18n check, type-check and build to dist/
npm run test:smoke       # shell and routes (first time: npx playwright install chromium)
npm run test:acceptance  # one or more tests per requirement
npm run trace            # regenerate docs/traceability.md
```

Set language, theme and who is using the app with a query string, for example `/?lang=sr&theme=dark&role=patient&patient=p4` (`lang` is `en` or `sr`; `role` is `clinician` or `patient`; `patient` is `p1` to `p7`).

## Screens

| Route | Who | What it shows |
|---|---|---|
| `/` | everyone | Home: the screens of the current role |
| `/patients` | clinician | Patient list sorted by open flags, then next date |
| `/patients/:id` | clinician | Record: stage and next stage, flags, AI summary, labs with trend chart, ultrasound images (drawing when a scan has none), doses, timeline |
| `/lab-import` | clinician | Import lab results from a CSV file: preview with per-row checks, save the valid rows |
| `/rules` | clinician | Versioned rules; publish a new version |
| `/audit` | clinician | Every event, filtered by patient and rule |
| `/my-pathway` | patient | The six stages, what comes next, the approved summary |
| `/requirements` | everyone | Requirements and their acceptance tests |

## How it is built

- `src/screens/<slug>/`: one folder per screen, discovered as the route `/<slug>` (`patients` also serves `/patients/:id`).
- `src/registry/modules.ts`: the screens by area (Clinic, Patient, About); sidebar and home follow it.
- `src/domain/`: the data model and the invented sample data.
- `src/mocks/`: Mock Service Worker answers `/api/clinic` in the browser; changes persist in localStorage.
- Tailwind 4, Radix and shadcn-style `src/components/ui/`; theme tokens `--t-*` in `src/styles/theme.css` (light and dark).

Details: [`docs/components.md`](docs/components.md) and [`docs/demo-constraints.md`](docs/demo-constraints.md).

## Deviations from the demo-app standard

- **Mock API:** one `GET/PUT /api/clinic` for the whole clinic record instead of one `/api/<slug>` per screen. The patient list, record, rules, audit trail and patient view all read and change the same patient record (a stage move writes the patient, a flag and an audit entry at once), so one document keeps them consistent. Screens still read it through `src/lib/api.ts` + `useApi`, wrapped by `ClinicScreen` in `src/lib/useClinic.tsx`, and every decision persists in the mock store.
- **Module template:** `src/module-template/` keeps the parts this app shares (`PageHead`, `moduleRoutes`, `EmptyState`, `ResponsibleAiNote`, `StackTable`, `KpiTiles`, `confidence`, `SourceBadge`, `StickyAction`). The generic decision flow (`useDecisions`, `DecisionButtons`, `SuggestionQueue`, `QueueTabs`, `AuditLog`, `ValidationIssue`, `HelpPage`, `CsvExportButton`) is not there: there is one AI suggestion type (the summary), so its approve / edit / reject lives in `src/screens/patients/SummaryPanel.tsx`; decisions are written to the clinic audit trail with `withAudit` in `src/lib/clinicOps.ts` and shown on `/audit`; rule publication has its own form on `/rules`. There is no help page or CSV export.
- **Screen file set** (`index.tsx`, `data.ts`, `logic.ts`, `style.css`, `i18n/`): no screen has a `data.ts`, because all data comes from `/api/clinic` and types and constants from `src/domain/`. `home` has no `logic.ts` or `style.css` (it lists the registry modules of the role); `audit` and `requirements` have no `logic.ts` (`audit` only filters the trail by patient and rule in `index.tsx`, `requirements` shows `src/domain/traceability.json`).
- **Languages:** English (default) and Serbian Cyrillic.
- **Screenshots:** portfolio shots (500px wide) in `docs/portfolio/{en,sr}/`, made by `scripts/portfolio-shots.mjs`; the standard does not ask for screenshots.

## Deploy

Cloudflare Pages: build command `npm run build`, output directory `dist`. `public/_redirects` sends every path to `index.html` for client-side routing, and `public/mockServiceWorker.js` is served as a static file so the mock API works on the live site.
