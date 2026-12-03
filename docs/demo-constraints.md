# Demo constraints

Every screen and every issue in this repo follows these constraints. Issues link here instead of repeating them.

- **Static:** no backend. The site is built to static files and served by Cloudflare Pages. The `/api/clinic` calls are answered in the browser by Mock Service Worker (`src/mocks/`); changes are kept in the browser's localStorage and a reset button restores the sample data.
- **Invented data:** the clinic "Дијагностички центар" (Diagnostic Centre), its clinician, patients, lab values, scan findings and dates are made up. Scan images are free-licence example images with credits (`public/scans/CREDITS.md`), anonymised, labelled "Example image" and never of a named patient. The repo is public, so never name a real clinic, person or patient.
- **Phone first:** works at 360px width with no horizontal scroll and 44px tap targets; also checked at 1280px, in light and dark mode.
- **Two languages:** English (default) and Serbian Cyrillic.
- **Responsible AI:** the AI drafts the summary and the clinician decides. Every AI draft is marked "Draft, not yet approved", shows the record entries it used and its confidence, and every decision (approve, edit, reject) is logged with who and when. The AI never changes a record and a patient never sees a draft.
- **Not medical advice:** thresholds are simplified and invented and the screens say so.
- **Traceability:** every requirement in [requirements.md](requirements.md) has an ID; every acceptance test starts with it (`[REQ-…]`); `npm run trace` regenerates [traceability.md](traceability.md).
