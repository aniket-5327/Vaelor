# Vaelor — Architecture

> Source of truth for how the repository is actually built, as observed in code on
> 2026-07-07 (HEAD `a6cd739`). This is a description of what exists, not a design
> proposal. Where something can't be verified from the repository (Firebase Console,
> Play Console, RevenueCat dashboard settings), it is marked **Unknown — Console/manual**.

## 1. Stack

- **React 19 + Vite 6 + TypeScript**, client-only SPA. No SSR.
- **Firebase**: Auth (Google Sign-In only) + Cloud Firestore. No Storage, Functions, Analytics, Crashlytics, or FCM in use.
- **Capacitor 8**: wraps the built `dist/` in a native Android shell (`android/`, `capacitor.config.ts`). Web deploys unchanged to Vercel.
- **RevenueCat** (`@revenuecat/purchases-capacitor`): native-only Play Billing wrapper for the "Vaelor Plus" subscription.
- **No backend server.** No Express, no Cloud Functions, no server-side API routes — this was a deliberate removal, not an original design (see [DECISIONS.md](DECISIONS.md), "Removed the Gemini/Express backend").
- **No AI.** All analysis is deterministic — see §5.
- Styling: Tailwind v4 + a hand-rolled Design System v2 token layer (§6). No component library (no MUI/shadcn/etc).
- Tooling: `tsc --noEmit` is the lint gate (`npm run lint`); no ESLint config present. No test runner is installed (no Jest/Vitest in `package.json`) — there is currently **no automated test suite**.

## 2. Directory Layout

`src/` is intentionally flat — no `features/`, `pages/`, or `hooks/` directory:

```
src/
├── App.tsx            2248 lines — router + nearly all top-level app state (auth, logs, subscription, sync)
├── main.tsx              22 lines — React root, ErrorBoundary wrap, visibility-pause effect
├── types.ts             185 lines — every shared TS type/interface in one file
├── index.css, vite-env.d.ts
├── components/         28 files — every screen + shared UI component, flat
│   ├── Profile/         ProfileDrawer.tsx, EditProfileMenu.tsx, VaelorPlusSection.tsx
│   ├── Legal/            LegalPage.tsx
│   └── Training/         WorkoutSearchSheet.tsx, WorkoutTemplateBuilder.tsx, WorkoutLogModal.tsx (2026-07-07)
├── config/
│   └── legal.ts         SUPPORT_EMAIL + LEGAL_ROUTES constants
├── styles/              7 files — Design System v2 tokens (§6)
└── utils/               19 files, ~4.8k lines — the "engine" + infra layer, no React
```

**Two dead directories exist at the repo root**, separate from `src/`: `components/` (empty except an empty `Profile/` subfolder) and `utils/` (empty). Also `app/applet/` holds three Puppeteer scripts (`run-puppeteer.js`, `pup2.js`, `get-error.js`, wired to `npm run test-pup`) not imported by anything in `src/`. Nothing in `src/` imports from these three locations — they are leftover scaffolding, not live code. Relevant to CLAUDE.md priority "audit repository for duplicate files."

`ProgressScreen.tsx` (2932 lines) and `App.tsx` (2248 lines) are unusually large because of the flat, non-domain-organized structure — see "Architecture debt" (§11).

## 3. Routing

`react-router-dom` v7, `BrowserRouter` in `App.tsx`. All routes are defined in one `<Routes>` block (`App.tsx:2050-2209`).

- **Lazy loading**: `IntroSequenceScreen`, `OnboardingFlow`, `AnalysisScreen`, `Legal/LegalPage` are lazy at the top level; within the tab shell, `NutritionScreen`, `ProgressScreen`, `WeeklyReportScreen`, `RecoveryScreen` are lazy (only `ResultsDashboard`/Dashboard ships eager, for first paint). All lazy imports go through a custom `src/utils/lazyWithRetry.ts` instead of raw `React.lazy` — it catches a failed dynamic import caused by a stale content-hashed chunk (old tab open across a new deploy), does one auto-reload guarded by a `sessionStorage` flag, then re-throws on a second failure. This exists specifically to fix the stale-chunk crash bug (see [KNOWN_BUGS.md](KNOWN_BUGS.md)).
- **Route table**: `/` (Welcome), `/intro`, `/onboarding`, `/analyzing`, `/trial-activation`, `/trial-expired`, `/profile-setup` all render dedicated screens. `/dashboard`, `/nutrition`, `/progress`, `/recovery`, `/weekly-report`, `/profile`, `/settings`, `/account`, `/about`, `/profile/edit`, `/profile/logout_confirm`, `/profile/settings`, `/profile/account`, `/profile/about`, `/profile/legal`, `/profile/premium` all render the same `MainAppScreen` tree — the active tab/section is derived from the pathname, not a distinct route component. `/preview-*` mirrors the app routes with mock data for dev/QA, gated by an `isDevEnvironment` check. `*` → redirect to `/`.
- **`/legal/privacy` and `/legal/terms`** are handled as a special early return **before** the `<Routes>` tree mounts at all (`App.tsx:~1984`), so App Store/Play Store reviewers get an unauthenticated, instantly-loading page outside the normal auth/loading gate. Note: `/profile/legal` (inside the authed tree) and `/legal/privacy`+`/legal/terms` (the early-return branch) both render `LegalPage`, but via two separate code paths — minor duplication worth consolidating if touched again.
- **`LuxuryDeviceShell.tsx`** (mounted once in `App.tsx`, wraps every route) branches on `useLocation().pathname.startsWith('/preview-')`: `/preview-*` renders the original phone-bezel mockup chassis (capped `md:max-w-[420px]`, fake status/home bars) unchanged at every viewport, used for dev/QA screenshots. All other routes render a chrome-free shell — full-bleed on mobile (identical to the old universal behavior below 768px), fluid on tablet, capped/centered at `xl:max-w-[1600px]` on desktop (1280px+). Added 2026-07-18 (desktop/tablet responsive layout); see §6 for how page content adapts within it.

## 4. State Management

**No React Context, no Redux/Zustand — zero global state library.** All top-level state (`user`, onboarding `answers`, `aiAnalysis`, `subscriptionState`, food/sleep/weight logs, `weeklySnapshots`, meal `templates`, sync status) lives in `useState`/`useRef`/`useEffect` inside `App.tsx`'s `AppInner` component and is **prop-drilled** through `StandardAppScreen` → `MainAppScreen` → tab screens. Several `useState` initializers read straight from `localStorage` at mount, so localStorage functions as a lightweight rehydration layer rather than a formal cache. Screen-local UI state (modals, form fields, tabs) uses ordinary component-local `useState` inside individual screens.

This is atypical for an app this size and is the main scaling risk if more screens/state are added — see §11.

## 5. Firebase Integration

- **Init** (`src/utils/firebase.ts`): config from `VITE_FIREBASE_*` env vars, falling back to the committed `firebase-applet-config.json`. `isFirebaseSetupPlaceholder` detects a missing/placeholder key and sets `CLOUD_SYNC_ENABLED = false`; nearly every Firebase-touching function checks this flag first and no-ops if cloud sync is disabled, so the app runs fully local-only when Firebase isn't configured. This same defensive pattern is repeated for RevenueCat (`REVENUECAT_CONFIGURED`, §9) — a deliberate, repeated project convention.
- **Auth**: Google Sign-In only. Web uses `signInWithPopup`; native (Capacitor) uses `@capacitor-firebase/authentication`'s native account picker → `signInWithCredential`, because `signInWithPopup` cannot complete inside an Android WebView. `capacitor.config.ts` sets `skipNativeAuth: true` so the Firebase JS SDK stays the single source of auth truth on both platforms. Persistence: `browserLocalPersistence` → `inMemoryPersistence` fallback.
- **Sync model**: one-time reads/writes (`getDoc`/`getDocs`/`setDoc`/`addDoc`/`deleteDoc`), **not** real-time `onSnapshot` listeners. On `onAuthStateChanged`, the app fetches the user doc + logs concurrently with 2–3.5s timeouts, merges with local data by id (tombstone-aware dedup), then re-uploads any local-only entries. Firestore is the backup/sync layer; writes are local-first.
- **Data model** (Firestore, per `firestore.rules`):
  | Collection | Owner rule | Notes |
  |---|---|---|
  | `users/{uid}` | `auth.uid == uid` | profile, onboarding answers/analysis, subscription tier/trial fields |
  | `users/{uid}/mealTemplates/{id}` | same (own rule required — doesn't inherit from parent) | |
  | `users/{uid}/dailyUsage/{date}` | same (own rule required) | free-tier daily usage counters (food log / barcode scan caps) |
  | `foodLogs` / `sleepLogs` / `weightLogs` | `auth.uid == resource.data.userId` | top-level, `userId` field on each doc |
  | `searchAnalytics` | create-only, signed-in required | **anonymous** — no `userId` field; read/update/delete denied |
  | `barcodeCache/{barcode}` | any signed-in read; bounded create/update; delete denied | shared cross-user cache; rules enforce format/calorie/macro bounds server-side |
- **Account lifecycle**: `eraseUserCloudData` (in-app "Erase All Data" — wipes logs/templates, keeps the account) vs. `deleteUserAccountData` + `deleteCurrentAuthUser` (full deletion, ordered so the user doc and Auth identity are removed last), plus `reauthenticateWithGoogle` for Firebase's recent-login requirement on deletion.

## 6. Design System v2

Seven token modules under `src/styles/`, composed from each other with no circular deps. This is the **only** allowed styling system per CLAUDE.md — raw hardcoded Tailwind values (`bg-emerald-500`, `p-[10px]`) are banned in user-facing components.

| Module | Exports |
|---|---|
| `colors.ts` | `PALETTE`, `BACKGROUND` (canvas/surface/raised), `SURFACE`, `BORDER` (hairline/default/strong), `TEXT` (primary/secondary/tertiary/disabled), `COLOR` (success/warning/danger/intelligence/**info**/premium, each with text/solid/tint/border/ring/hex — `info`/sky-blue added 2026-07-07 as the Training page's identity color, distinct from Recovery's indigo/`intelligence`), `LEGACY_COLOR_MAP` (maps old ad hoc hues onto the semantic buckets for migration) |
| `typography.ts` | `FONT` (display=Outfit, body=Inter, mono=JetBrains Mono/debug-only), `TYPE` (heading.display/title/section, subheading, body.base/emphasis/secondary, label) |
| `radii.ts` | `RADIUS` (sm/md/lg/full), `CARD_RADIUS`, `CARD_RADIUS_COMPACT`, `BUTTON_RADIUS`, `INPUT_RADIUS`, `CHIP_RADIUS`, `PILL_RADIUS` |
| `spacing.ts` | `SPACE` (base-4 scale), `LAYOUT` (screenGutter, cardPadding, sectionGap, etc.) |
| `elevation.ts` | `ELEVATION` (flat/raised/glow), `BACKDROP` (blur/blurHeavy) |
| `badges.ts` | `badge(variant)`, `statusDot(variant)` |
| `buttons.ts` | `BUTTON_BASE`, `BUTTON_SIZE`, `BUTTON_VARIANT`, `button(variant, size)` |

CLAUDE.md's canonical/allowed list (`COLOR`/`TEXT`/`BORDER`/`BACKGROUND`/`SURFACE`, `FONT`/`TYPE`, `RADIUS`/`CARD_RADIUS`) is a subset of what actually exists — `spacing.ts`, `elevation.ts`, `badges.ts`, `buttons.ts` are real, actively-used modules not named in that list but equally canonical. The deprecated `TYPOGRAPHY`/`UI_ELEMENTS` names do not appear anywhere in `src/styles/` — the migration (closed 2026-06-13, see [DECISIONS.md](DECISIONS.md)) is complete at the definition level. Three sanctioned exceptions to the 12px-minimum/token-only rule are documented in `typography.ts`'s header: `DebugConsole.tsx` (mono, sub-12px), `ProgressScreen.tsx` chart labels, `LuxuryDeviceShell.tsx`'s device-bezel radius.

**Responsive breakpoint convention (added 2026-07-18):** Tailwind v4's default *viewport* breakpoints (`md:`768px, `xl:`1280px) are intentionally **not** used for any layout that must also render correctly inside the `/preview-*` phone mockup — that mockup stays a fixed ~420px box regardless of the real browser viewport, so a `md:grid-cols-2` class would wrongly fire and squeeze a multi-column layout into a phone-width box whenever the mockup is viewed on a desktop monitor (its primary use case). Instead, `Dashboard`/`Progress`/`Recovery`/`WeeklyReport` use Tailwind v4 **container queries** — `@container` is set once on `LuxuryDeviceShell`'s content-wrapping div, and screens use arbitrary-value container variants (`@[768px]:grid-cols-2`, `@[1280px]:grid-cols-4`) so layout responds to the actual rendered width of the app frame, not the raw window. Mobile (`<768px` container width) is untouched in all of these. Any *new* responsive class added to a screen inside the tab shell should follow this same `@[Npx]:` convention, not bare `md:`/`xl:`.

## 7. Deterministic Analysis Engine

No single "engine" folder — several pure-function modules under `src/utils/`, all synchronous, no network or AI calls:

- **`bioCalculators.ts`** — `calculatePhysiqueCore(...)`: BMI, FFMI (+ height-normalized, + category), BMR (Katch-McArdle when body-fat is known, else Mifflin-St Jeor), TDEE, recommended strategy (Cut/Lean Bulk/Recomp/Maintain), target calories, and macro grams. `generatePhysiqueReportFallback(...)` produces the deterministic narrative report (executive summary, biological context, recommendations) that replaced the removed Gemini pipeline — invoked automatically by an "auto-calibrator watchdog" in `App.tsx` whenever `answers` exist but `aiAnalysis` is missing, self-healing corrupted state without any network call.
- **`physiqueClassification.ts` / `physiqueNarratives.ts`** — FFMI/body-fat quadrant classification and its user-facing copy.
- **`recoveryEngine.ts`** — Recovery Score engine: 7-day calibration gate, the main scorer (`computeRecoveryData`), "top action" recommendation facts, and adaptive-target review.
- **`progressDiagnosisEngine.ts` / `progressExplanationEngine.ts`** — companion narrative engines explaining *why* progress is/isn't happening, each with their own confidence rating.
- **`timeTracker.ts`** — local-timezone "adherence day" boundary logic (not UTC) used throughout logging/scoring.
- **`niHelpers.ts`** — unit-scaling math (g/kg/piece/serving) for a food + quantity.

## 8. Food Database

`src/utils/niDatabase.ts` — a single in-source TypeScript file (**not JSON**), exporting `NI_DATABASE: NIFood[]`. **664 entries** as of this audit. Category breakdown: Indian 230, Protein 90, Drinks 80, Snacks 65, FastFood 49, Dairy 35, Vegetables 31, Carbs 27, Fruits 25, Fats 24, Instant 8.

Data-quality notes (relevant to CLAUDE.md priority "audit food database quality"):
- Many entries carry inline `// AUDIT NOTE` comments cross-checking values against USDA-style references — a partial audit has already happened, but as unstructured comments, not a queryable/enforceable format.
- `category` is a free-form `string`, not an enum — no compile-time protection against typos or near-duplicate category names.
- No programmatic dedup — auditing for duplicates today is a manual/textual exercise.

Barcode-sourced food data is **separate** from this file — it comes from the Open Food Facts API (`ProgressScreen.tsx`), cached locally and in the shared Firestore `barcodeCache` collection with server-side range validation.

## 9. Capacitor / Android / RevenueCat

- **Native-platform branching** (`Capacitor.isNativePlatform()`) exists in exactly two places: `src/utils/firebase.ts` (native vs. web Google Sign-In flow) and `src/utils/revenuecat.ts` (RevenueCat is a no-op on web — "not used on web").
- **Barcode scanning** uses `html5-qrcode`'s `Html5Qrcode` class directly (web `getUserMedia`-based), not a native Capacitor camera/barcode plugin. `capacitor.config.ts` serves the native WebView over `https://localhost` specifically so `getUserMedia` works in a secure context.
- **Android project**: `android/` is a full generated Capacitor/Gradle project. `applicationId: com.vaelor.app`, `minSdk 24`, `compileSdk`/`targetSdk 36`, `versionCode 1`, `versionName "1.0"`. Release signing is wired from a gitignored `keystore.properties` (falls back to debug signing if absent — a fresh clone still builds, but a debug-signed build is not uploadable to Play).
- **RevenueCat** (`src/utils/revenuecat.ts`): gated by `REVENUECAT_CONFIGURED = !!VITE_REVENUECAT_API_KEY_ANDROID`. When unconfigured, every exported function (init, get packages, purchase, restore, listener) safely no-ops or returns an explicit "not configured" error — the app runs with the free tier and the app-granted trial fully working either way. The 45-day Vaelor Plus trial (`subscription.ts`) is **app-granted**, written directly to Firestore at onboarding with `entitlementSource: 'none'` — RevenueCat only enters the picture once a user makes a real purchase, at which point a confirmed entitlement maps to `subscriptionTier: 'premium'`, `entitlementSource: 'revenuecat'`.

## 10. Legal / Compliance Surfaces (code-level)

- `src/config/legal.ts` — single source for `SUPPORT_EMAIL` and `LEGAL_ROUTES`.
- `src/components/Legal/LegalPage.tsx` — renders `docs/legal/privacy-policy.md` and `docs/legal/terms-of-service.md` **directly from the docs/ folder** at build time (Vite `?raw` import) through `react-markdown` + `remark-gfm`. This means `docs/legal/*.md` is not just internal documentation — it is the literal, live content shown to end users at `/legal/privacy` and `/legal/terms`. **Those files still contain unfilled `[BRACKET]` placeholders and a "DRAFT" status banner** — see [KNOWN_BUGS.md](KNOWN_BUGS.md) and [RELEASE_CHECKLIST.md](RELEASE_CHECKLIST.md).
- A legal-agreement checkbox gates Google Sign-In on the Welcome screen, and an 18+ age attestation gate exists at onboarding (both added 2026-07-02).

## 11. Architecture Debt (observed, not yet acted on)

- **No global state management** — `App.tsx` functions as a manual root store with deep prop drilling. Workable at current size; a real scaling risk if more screens/state are added.
- **`ProgressScreen.tsx` (2932 lines) is overloaded** — despite the "Progress" name, it hosts the food-logging modal, manual entry, barcode scanner, meal-template manager, *and* the Progress-tab charts. `NutritionScreen.tsx` is a thin hub that delegates into it via a `pendingFlow` handoff through `MainAppScreen`.
- **Two dead directories + an orphaned Puppeteer script folder** at the repo root (§2) — no code references them; safe cleanup candidates pending confirmation they're not someone's in-progress work.
- **No automated tests** — no Jest/Vitest, no test files. `docs/release/post-launch-roadmap.md` (L3) already flags this as a backlog item for `recoveryEngine`/`subscription`/`storageSync`.
- **`GeminiAnalysisPayload` type name** persists in `types.ts`, `App.tsx`, `firebase.ts`, `mockData.ts` — a naming leftover from the removed Gemini pipeline (functionally inert; purely a naming/legibility issue).

## 12. Training

Built 2026-07-08, following every existing pattern exactly rather than inventing new
ones (browser-verified end-to-end — search, log, templates all work).

- **UI**: `TrainingScreen.tsx` (hub, 3 action cards: Search Workout / Workout Templates
  / Recent Workouts) + `components/Training/WorkoutSearchSheet.tsx` (mirrors
  `NISearchBox.tsx`), `WorkoutTemplateBuilder.tsx` (mirrors `TemplateBuilderOverlay`),
  `WorkoutLogModal.tsx` (sets-performed stepper + Recommended Sets + an (i)-button
  explainer sheet, matching the Dashboard's four-metric-card info-modal pattern).
- **Data**: `Exercise`/`WorkoutLog` types in `types.ts` (mirrors `NIFood`/`FoodLog`);
  `WorkoutTemplate`/`WorkoutTemplateItem` co-located in a new `workoutTemplates.ts`
  (mirrors `MealTemplate` living in `templates.ts`, not `types.ts` — kept as a
  **parallel file, not a generalized/shared one**, since `templates.ts`'s validation is
  tightly coupled to meal-item shape and refactoring it wasn't warranted for this pass).
- **Storage**: `workoutLogs` (top-level Firestore collection, `userId` field, mirrors
  `foodLogs`) + `users/{uid}/workoutTemplates` (subcollection, mirrors `mealTemplates`,
  with its own rule block — subcollections don't inherit the parent `/users/{userId}`
  match). Both mirrored to localStorage (`vaelor_workout_logs`,
  `vaelor_workout_templates`) and wired into `App.tsx`'s full fetch/merge/upload-
  reconciliation cycle and every account-switch/logout/erase cache-clear site.
- **Exercise database**: `trainingDatabase.ts`, 409 movements (expanded 2026-07-08 from
  an initial 86 — unlike `niDatabase.ts`, no macro data means no curation cost, so this
  can keep growing into the thousands; see search-gating note below for why that's safe
  UX-wise). No duplicate names (checked).
- **Search UX**: `WorkoutSearchSheet.tsx` shows nothing until 2+ characters are typed
  (mirrors `NISearchBox.tsx`'s exact threshold), *or* a category chip (Chest/Back/
  Shoulders/Arms/Legs/Core/Full Body) is tapped to browse that `muscleGroup`
  alphabetically without typing at all. With a query, results are ranked by match
  quality — name-starts-with beats word-boundary-starts-with beats plain substring,
  tie-broken by shortest name (a proxy for "the canonical exercise" over a specific
  variant) — rather than raw database-insertion order.
- **Engine**: `trainingEngine.ts`'s `computeRecommendedSets()` — deterministic, based on
  onboarding biometrics (training experience, goal, activity level), a progressive nudge
  from the exercise's own logged history, the **Recovery Score** (downward-only safety
  brake: `finalScore < 60` on a real/calibrated/unlocked score → −1 set, never more), and
  **Progress diagnosis** (gates the progressive nudge: an `Intake Off Target` diagnosis
  holds volume steady rather than piling training load on a fueling problem). One-
  directional — reads `RecoveryData`/`ProgressDiagnosisResult`, never modifies
  `recoveryEngine.ts`/`progressDiagnosisEngine.ts` (which is also why the assembly helper
  can safely import from both). With no data supplied it degrades to the biometrics +
  own-history baseline.
- **Recovery/Progress data flow (wired 2026-07-08)**: `trainingEngine.ts`'s
  `computeTrainingContext(answers, biomechanics, foodLogs, sleepLogs, weightLogs)`
  replicates `RecoveryScreen`'s exact input assembly (biomechanics-derived targets +
  strategy + classification → `computeRecoveryData` → `computeAdaptiveTargetReview` →
  `computeProgressDiagnosis`). `MainAppScreen` computes it once in a **guarded** `useMemo`
  (try/catch → null, so a malformed biomechanics never crashes the shell — the helper
  runs above the per-screen error boundary) and passes `recoveryData`/`progressDiagnosis`
  into `TrainingScreen` → `WorkoutLogModal` → `computeRecommendedSets`. Deliberate
  duplication of RecoveryScreen's computation rather than a shared refactor — both are
  pure/deterministic (same inputs → same output), so no consistency risk, and it avoids
  touching the much-iterated RecoveryScreen. `progressDiagnosisEngine` is now pulled into
  the eager bundle (~7 kB) since `MainAppScreen` imports the helper; `recoveryEngine` was
  already eager via `App.tsx`.
- **Plus-gating (wired 2026-07-08)**: `workoutTemplates` and `recommendedSets` are
  enforced, not just declared. Free/expired users see a lock icon on the Workout
  Templates card → tapping opens `LockedFeatureSheet(workoutTemplates)` instead of the
  template flow; and in the log modal the recommended-sets number + (i) explainer are
  replaced by an "Unlock with Vaelor Plus" teaser (the value is still computed and stored
  on the log — only its *display* is gated — so history stays consistent and the
  progressive-overload signal keeps working if they upgrade; the free stepper defaults to
  a neutral 3). **Basic logging stays free**: search → log sets, and Recent Workouts, are
  not gated. Threaded from `MainAppScreen` (`subscriptionState` + `goToVaelorPlus`), which
  is also the single call site so no App.tsx change was needed.
  - *Verification caveat — NOT a product bug:* in the in-app preview pane,
    `LockedFeatureSheet` appears not to dismiss on "Not now"/backdrop. Root cause is the
    pane being a **backgrounded tab** (`document.visibilityState === "hidden"`,
    `hasFocus() === false`), which suspends `requestAnimationFrame`; `AnimatePresence`
    unmounts its child only when the exit animation *completes*, so the sheet stays in the
    DOM forever even though React state correctly flips to `false` (confirmed via fiber).
    The shipped Recovery/Weekly gates behave identically for the same reason. Do not
    "fix" this — see [CLAUDE_MEMORY.md](CLAUDE_MEMORY.md) Session 12. Any AnimatePresence
    exit/unmount assertion is untestable in this pane; verify in a real foreground browser.
- **Delete UI (built 2026-07-22, Session 13)**: `RecentWorkoutsSheet` and `TemplateListSheet`
  (`TrainingScreen.tsx`) both carry a `Trash2` delete affordance per row — single-click for
  logs (mirrors `ProgressScreen`'s food-log delete), inline Cancel/Delete confirm for
  templates (mirrors `ProgressScreen`'s meal-template delete). `App.tsx`'s
  `handleDeleteWorkoutLog`/`handleDeleteWorkoutTemplate` mirror `handleDeleteFoodLog`/
  `handleDeleteTemplate` exactly: tombstone locally (`addToDeletedLogs` /
  `markWorkoutTemplateDeletedLocally`), then best-effort cloud delete. Both the login-time
  "purge tombstoned logs still in cloud" reconciliation and the Workout Template Sync block
  now cover workout data the same way Meal Template Sync always did — see
  [KNOWN_BUGS.md](KNOWN_BUGS.md) B7 for one adjacent gap found but deliberately not fixed
  in the same change (`reconcilePushOnly`'s reconnect/resume path still doesn't touch
  workout data at all, for logs *or* templates, add *or* delete).

## 13. Related Documents

- [DECISIONS.md](DECISIONS.md) — why the architecture looks like this (Capacitor vs. alternatives, Gemini removal, no-backend stance, etc.)
- [ROADMAP.md](ROADMAP.md) — what's built vs. outstanding against the public-launch bar
- [KNOWN_BUGS.md](KNOWN_BUGS.md) — open issues and recently-fixed root causes
- [CLAUDE_MEMORY.md](CLAUDE_MEMORY.md) — session-by-session engineering log
