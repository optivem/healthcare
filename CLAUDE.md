# Healthcare

Phone-first demo app "Ultrasound & Lab Follow-up" ("Праћење ултразвука и лабораторије"): following patients through ultrasound and lab results at an invented clinic, "Дијагностички центар" (Diagnostic Centre), with thyroid follow-up as the one example pathway. The clinician works the patient list, record, rules and audit trail; the patient sees a calm view of their own pathway; the AI drafts a summary, a person decides.

Vite + React + TypeScript, React Router, i18next (English default, Serbian Cyrillic), Tailwind 4 + Radix + shadcn-style `src/components/ui/`, Mock Service Worker for the demo API. What it must do: [`docs/requirements.md`](docs/requirements.md). Architecture and shared parts: [`docs/components.md`](docs/components.md). Constraints for every screen: [`docs/demo-constraints.md`](docs/demo-constraints.md). Live demo: https://healthcare.optivem.com.

This repo follows the demo-app standard in [optivem/demo](https://github.com/optivem/demo#the-demo-app-standard).

## Rules

- **Work on `main` only.** No feature branches, no pull requests.
- **Commit with `gh optivem commit`.** It commits and pushes straight to `main`; never force-push. The push is the deploy.
- **Backlog in GitHub issues.** New ideas, follow-ups and checks go into issues in `optivem/healthcare` (`gh issue create`), never files under `plans/`. The repo is public, so issues never name a real clinic, person or patient.
- **Never name a real clinic, person or patient.** All data is invented: names, lab values, scan findings, dates. Scan images are free-licence example images (`public/scans/`, credits in `CREDITS.md`), anonymised with metadata stripped, never of a named patient, and labelled "Example image".
- **Not medical advice.** Thresholds are simplified and the screen says so.
- **AI suggests, a person decides.**
  - Every AI draft is marked "Draft, not yet approved" and shows the record entries it used and its confidence.
  - Every decision (approve, edit, reject, acknowledge a flag, stage change, rule publication) is logged with who and when.
  - The AI never changes a record, never approves its own summary, and a patient never sees a draft.
- **Every requirement has an ID and a test.** A test title starts with `[REQ-…]`. After adding or renaming tests run `npm run trace` and commit `docs/traceability.md` and `src/domain/traceability.json`.

## Architecture

- **Screens:** one folder per screen, `src/screens/<slug>/` with `index.tsx`, optional `data.ts`, `logic.ts`, `style.css`, `i18n/en.json` and `i18n/sr.json` (namespace = folder name). Folders are discovered as routes (`src/router-data.ts`); `home` is `/`.
- **Registry:** `src/registry/modules.ts` lists every screen with its area (`clinic`, `patient`, `about`) and the roles that see it.
- **Data:** a screen never imports `src/domain/data.ts`; it reads `GET /api/clinic` through `api` and saves the whole new database with `PUT /api/clinic`. Types and constants (`TODAY`, `STAGES`, reference range) come from `src/domain/types.ts` and `constants.ts`. MSW answers in the browser (`src/mocks/`) and keeps state in localStorage.
- **Shared parts:** use `src/module-template/` before writing a new component.
- **Strings:** shared ones in `src/locales/common/{en,sr}.json`, the rest in the screen's JSON. Both languages, always. Serbian in Cyrillic.

## Conventions

- Phone first: design at 360px, then widen. Tap targets at least 44px. No horizontal scroll at 360px.
- Phones (< 900px): top bar with a menu drawer, plus a bottom bar (Home plus the areas of the role). Desktop (>= 900px): left sidebar.
- Colours: soft teal and blue, one warm amber accent. Use only the `--t-*` tokens in `src/styles/theme.css`; every screen must work in light and dark.
- Language, theme, role and patient are stored in localStorage and can be set with `?lang=en|sr&theme=light|dark&role=clinician|patient&patient=p1..p7`. With nothing saved the app opens in English, light, as the clinician.
- Acceptance tests use the `data-testid` contract written at the top of each file in `tests/acceptance/`.

## Gate before every push

`npm run build` (runs `scripts/check-i18n.mjs`, then `tsc` and `vite build`) and `npm run test:smoke` must pass; once the screens are built, `npm run test:acceptance` must pass too.
