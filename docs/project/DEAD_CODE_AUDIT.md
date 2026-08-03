# Dead Code & Unused Module Audit Report (Re-verified)

Re-verified audit of the Vaelor codebase for candidate duplicate files, dead code, unreferenced modules under `src/`, and orphaned assets.

## Audit Findings Table (Re-verified)

| Path | Why it appears unused | Runtime-resolution check performed | Verdict | Reason |
| :--- | :--- | :--- | :--- | :--- |
| `src/components/MainAppLayout.tsx` | Claimed unused in initial pass. **INCORRECT**. | Re-verified with `git grep "MainAppLayout"`. Imported on line 4 of `src/components/MainAppScreen.tsx` (`import { MainAppLayout } from "./MainAppLayout";`) and rendered on lines 285 and 481. | **KEEP** | **Crucial layout component.** Actively wraps `MainAppScreen`. Initial audit claim was false. |
| `run-puppeteer.js` | Root script unreferenced by `package.json`. | Checked `package.json` (`"test-pup": "node app/applet/run-puppeteer.js"`), Vite config, build scripts. Not imported or executed. Compared directly with `app/applet/run-puppeteer.js`: root script is 48 lines (includes `requestfailed` listener), whereas `app/applet/run-puppeteer.js` is 46 lines (logs `GOTO_RESPONSE` and `BODY` text). | **DELETE** | Unreferenced root variant script. Note: not a byte-for-byte duplicate of `app/applet/run-puppeteer.js`. |
| `image.png` | Orphaned root image file. | Checked `index.html`, `src/`, CSS background properties, asset loaders, build scripts. Not referenced anywhere. | **DELETE** | Unreferenced root image artifact. |
| `yarn.cjs` | Unused package manager script. | Checked build scripts, `package.json`, Vite config, CI setup. Project exclusively uses `npm`. | **DELETE** | Leftover Yarn package manager file. |
| `yarn.lock` | Unused package manager lockfile. | Checked build scripts, `package.json`, Vite config, CI setup. Project exclusively uses `package-lock.json`. | **DELETE** | Leftover Yarn lockfile. |
| `task.md` | Completed scratch checklist file at repo root. | Checked build scripts and code imports. Zero runtime or code dependency. | **DELETE** | Completed task checklist file. |
| `components/` (root empty dir) | Empty root directory containing empty `Profile/` subfolder. | Checked `vite.config.ts`, `tsconfig.json`, and module resolution. App components resolve from `src/components`. | **DELETE** | Scaffolding artifact left at root before `src/` migration. |
| `utils/` (root empty dir) | Empty root directory. | Checked `vite.config.ts`, `tsconfig.json`, and module resolution. App utils resolve from `src/utils`. | **DELETE** | Scaffolding artifact left at root before `src/` migration. |
| `public/sw.js` | Service Worker tombstone file. | Checked `vercel.json` rewrite rules, `docs/project/DECISIONS.md`, and `docs/release/risk-register.md`. | **KEEP** | Essential self-destroying tombstone required at runtime to unregister legacy PWAs for returning web users. |
| `firebase-applet-config.json` | Web Firebase API configuration file. | Checked `src/utils/firebase.ts` line 1 (`import firebaseConfigImport from "../../firebase-applet-config.json"`). | **KEEP** | Directly imported as fallback Firebase configuration when environment variables are absent. |
| `firebase-blueprint.json` | Firestore schema blueprint file. | Checked project documentation and release readiness checks (`docs/release/release-readiness.md`). | **KEEP** | Canonical Firestore schema blueprint reference. |
| `app/applet/run-puppeteer.js` | Puppeteer test runner script. | Checked `package.json` (`"test-pup": "node app/applet/run-puppeteer.js"`). | **KEEP** | Wired directly to `npm run test-pup` npm script. |
| `app/applet/pup2.js` & `get-error.js` | Diagnostic Puppeteer helper scripts. | Checked `docs/project/ARCHITECTURE.md`. | **KEEP** | Part of the test-pup diagnostic suite. |
| `src/components/TrialActivationScreen.tsx` | Trial activation UI. | Checked `src/App.tsx` and subscription flow handlers. | **KEEP** | Active component imported in `src/App.tsx`. |
| `src/components/TrialExpiryScreen.tsx` | Trial expiry UI. | Checked `src/App.tsx` and `src/utils/subscription.ts`. | **KEEP** | Active component imported in `src/App.tsx`. |
| `src/components/NumericInput.tsx` | Touch input control. | Checked `EditProfileMenu.tsx` and `ProgressScreen.tsx`. | **KEEP** | Active UI control component. |
| `src/components/TemplateBuilder.tsx` | Meal template builder. | Checked `ProgressScreen.tsx` and `TrainingScreen.tsx`. | **KEEP** | Active feature component. |
| `src/components/TopNavigation.tsx` | Dashboard top bar navigation. | Checked `MainAppScreen.tsx`. | **KEEP** | Active navigation component. |
| `src/components/LockedFeatureSheet.tsx` | Paywall / tier lock sheet. | Checked `MainAppScreen.tsx`, `ProgressScreen.tsx`, `TrainingScreen.tsx`. | **KEEP** | Active feature gating sheet. |
| `src/components/UsageLimitSheet.tsx` | Usage quota sheet. | Checked `App.tsx` and `ProgressScreen.tsx`. | **KEEP** | Active quota management sheet. |

---

## Re-verification Summary

- **Total Items Audited**: 20
- **Corrected Deletions**: 7 items (`run-puppeteer.js`, `image.png`, `yarn.cjs`, `yarn.lock`, `task.md`, root `components/` dir, root `utils/` dir).
- **Items Retained (KEEP)**: 13 items (including `src/components/MainAppLayout.tsx`).
