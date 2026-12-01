# Healthcare

A phone-first demo web app for one thyroid-care treatment pathway at an invented clinic, "Клиника Тироида" (Thyroid Clinic): stages from first visit to a stable dose, versioned clinical rules that raise flags, an audit trail, a calm patient view and an AI-drafted summary that a clinician approves. English and Serbian Cyrillic. AI suggests, a person decides. All data is invented; this is not medical advice.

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
| `/patients/:id` | clinician | Record: stage and next stage, flags, AI summary, labs with trend chart, ultrasound drawings, doses, timeline |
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

Everything else in the [standard](https://github.com/optivem/demo#the-demo-app-standard) is met. These differ on purpose:

| Standard | Here | Why |
|---|---|---|
| Mock API serves `/api/<slug>`, one per screen | One `GET`/`PUT /api/clinic` for the whole clinic record | The patients, rules, audit and patient screens all read and change the same patient record (a new result raises flags by the rule version valid on its date; an approval writes the summary and the audit trail). One document keeps those changes consistent; the client computes each change and saves the whole record. See [`docs/components.md`](docs/components.md#data-and-api). |
| `src/module-template/` has `useDecisions`, audit log, decision buttons, suggestion queue and tabs, validation message, help page and CSV export | `PageHead`, `moduleRoutes`, `EmptyState`, `ResponsibleAiNote`, `StackTable`, `KpiTiles`, `confidence`, `SourceBadge`, `StickyAction` | There is no queue of AI suggestions per module. The one AI output (the summary draft) has its own approve, edit and reject flow in `src/screens/patients/SummaryPanel.tsx`, the audit trail is its own screen (`/audit`) over the shared record, and rules have their own versioned publish flow. The generic parts were dropped rather than kept unused. There is no CSV export and no help page. |
| Each screen folder has `index.tsx`, `data.ts`, `logic.ts`, `style.css`, `i18n/` | `index.tsx` and `i18n/` always; `logic.ts` where a screen has rules of its own (`patients`, `rules`); `style.css` everywhere but `home` | No screen has its own seed: all data comes from `/api/clinic`, with the seed in `src/domain/data.ts` and `src/mocks/seed.ts`. `home` only renders registry tiles with shared styles. |
| Languages | English and Serbian Cyrillic | The invented clinic is Serbian-speaking; English is the default. |
| Screenshots | `docs/portfolio/{en,sr}/` at 500px (`npm run portfolio-shots`) | Portfolio shots per role. The hub's 1280×800 card image lives in `optivem/demo` (`public/screens/healthcare.jpg`). |

## Deploy

Cloudflare Pages: build command `npm run build`, output directory `dist`. `public/_redirects` sends every path to `index.html` for client-side routing, and `public/mockServiceWorker.js` is served as a static file so the mock API works on the live site.
