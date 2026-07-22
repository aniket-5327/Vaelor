# Vaelor — Known Bugs

> Living list. Add newly discovered bugs with root cause; remove entries once fixed
> (the fix + date moves to [CHANGELOG.md](CHANGELOG.md), not left here). Reconstructed
> retroactively on 2026-07-07 from git history + direct code inspection — see method
> note at the bottom.

## Open

### B1 — Android release build may fail native Google Sign-In (`DEVELOPER_ERROR`, code 10)
**Root cause:** Native Google Sign-In authenticates by package name + app-signing SHA-1 certificate fingerprint registered on the Firebase Android app. Play App Signing re-signs the app with a *different* key than the local upload key, so **two** SHA-1 fingerprints must both be registered in Firebase, and `google-services.json` must be re-downloaded after adding them. Per `docs/android/release-signing.md`: "The existing `google-services.json` currently only carries the debug SHA-1." A local `google-services.json` is present in the working tree (gitignored) but its fingerprint contents cannot be verified from the repository.
**Impact:** Testers on a Play-distributed build (Internal/Closed testing or later) get `DEVELOPER_ERROR` at sign-in and cannot log in, even though sign-in works on a local debug build.
**Status:** Confirmed unresolved (founder-reported 2026-07-04: "Firebase release SHA not registered") — Console-side fix required (Firebase Console fingerprint registration), not a code change. This is the current sprint's active blocker — see [ROADMAP.md](ROADMAP.md) "Highest-priority next task," Track A.

### B2 — Vaelor Plus purchase button non-functional until RevenueCat dashboard is configured
**Root cause:** Not a code bug — **confirmed by direct trace on 2026-07-07** (`VaelorPlusSection.tsx handlePurchase` → `revenuecat.ts getVaelorPlusPackages`/`purchaseVaelorPlus` → `App.tsx applyCustomerInfo` → `firebase.ts updateSubscriptionState` → Firestore): every link in the purchase chain is fully implemented and correctly wired, not a stub. The button no-ops today because `REVENUECAT_CONFIGURED` (`revenuecat.ts`) is `false` — `VITE_REVENUECAT_API_KEY_ANDROID` is unset, so `getVaelorPlusPackages()` returns `{monthly: null, yearly: null}` and the UI shows "Vaelor Plus isn't available for purchase yet." Separately, `initRevenueCat` only runs on native (`Capacitor.isNativePlatform()`), so this can never be exercised in a browser preview regardless of configuration.
**Impact:** No purchase can succeed until the RevenueCat dashboard + Play Console products exist and the API key is wired into a native build. Once that's done, the purchase→entitlement→Firestore path itself has no known code gap — it still needs a live sandbox smoke test to confirm (untested, not un-built).
**Status:** Open — pure Console/OPS + native-build work, zero engineering required for the button itself. Full phased roadmap in [RELEASE_CHECKLIST.md](RELEASE_CHECKLIST.md) Stage 4. See also [DECISIONS.md](DECISIONS.md) D5 (entitlement trust boundary — a separate, deferred decision, not part of this bug) and D8.

### B3 — Legal documents (Privacy Policy, Terms of Service) contain unfilled placeholders
**Root cause:** `docs/legal/*.md` is rendered verbatim, live, to end users at `/legal/privacy` and `/legal/terms` (see [ARCHITECTURE.md](ARCHITECTURE.md) §10) — it is not just internal documentation. The files still carry a "**Status: DRAFT for review by qualified counsel before publication**" banner and unfilled `[BRACKET]` placeholders (`[LEGAL_ENTITY_NAME]`, `[GRIEVANCE_OFFICER_NAME]`, `[GRIEVANCE_EMAIL]`, `[EFFECTIVE_DATE]`, `[MINIMUM_AGE]`, etc.) — confirmed by the commit that hosted them (`e711e0e`): "Infrastructure only — legal document content is intentionally left verbatim... pending a dedicated legal pass. Only the `[CONTACT_EMAIL]`/`[GRIEVANCE_EMAIL]` placeholders are substituted at render time with the support inbox."
**Impact:** Real users can currently view a Privacy Policy / Terms of Service that says "DRAFT" and contains literal bracket placeholders. This blocks any public Play Store track.
**Status:** Open. Not an engineering task — needs counsel review + real entity/officer/address/jurisdiction values filled in `docs/legal/*.md` (all six documents, not just Privacy/Terms). See [RELEASE_CHECKLIST.md](RELEASE_CHECKLIST.md).

### B4 — `foodLogs` / `sleepLogs` / `weightLogs` have no server-side field validation
**Root cause:** Firestore rules for these three collections only check ownership (`auth.uid == resource.data.userId`); unlike `barcodeCache`, there are no `is number`/range checks on the log fields themselves. Confirmed directly in `firestore.rules`.
**Impact:** A compromised or buggy client could write malformed data (wrong types, out-of-range values) to a user's own logs — bounded blast radius (can only corrupt the attacker's own account) but no defense-in-depth.
**Status:** Open, low urgency (tracked as M4 in `docs/release/post-launch-roadmap.md`).

### B5 — Food database has no enforced category taxonomy
**Root cause:** `NIFood.category` in `src/utils/niDatabase.ts` is a free-form `string`, not an enum. 664 entries currently use 11 observed category strings with no compile-time protection against typos or near-duplicate names.
**Impact:** Directly blocks CLAUDE.md priority #2 ("audit food database quality and remove duplicates/useless entries") — duplicate/near-duplicate detection is currently a manual, textual exercise. Some entries already carry inline `// AUDIT NOTE` comments from a prior partial pass.
**Status:** Open — repository priority, not yet scheduled.

### B6 — `firestore.rules` fix for `mealTemplates`/`dailyUsage` subcollections: prod deployment unverified
**Root cause:** Not a code bug in the rules file itself (the fix is present and correct in `firestore.rules`) — but the fixing commit (`b99c965`, "grant owner access to users/{uid}/mealTemplates subcollection") explicitly notes the fix requires a **manual** `firebase deploy --only firestore:rules` to take effect, which cannot be confirmed from the repository.
**Impact:** If undeployed, cloud meal-template create/sync/delete and the Delete Account flow would still fail with `permission-denied` in production, even though the source file is correct.
**Status:** Open pending verification — **ask the user to confirm in the Firebase Console** that the live rules match the current `firestore.rules`, per this project's Firebase Rules policy.

### B7 — `reconcilePushOnly` (reconnect/app-resume sync) never touches workout data
**Root cause:** `App.tsx`'s `reconcilePushOnly(uid)` — the push-only reconciliation run on `online`/`appStateChange` reconnect events, distinct from the full pull+push sync that runs at login — only fetches/pushes `foodLogs`/`sleepLogs`/`weightLogs`. It was never extended to `workoutLogs` or `workoutTemplates` when Training was built (Session 9), and discovering that gap while adding workout delete UI (Session 13) didn't make fixing it in-scope for that change. Confirmed by direct read: no `fetchUserWorkoutLogs`/`saveUserWorkoutLog`/`deleteUserWorkoutLog`/workout-template calls appear anywhere in that function.
**Impact:** An offline-created workout log or template — or an offline delete of either — only reconciles to Firestore at the *next full login* (`onAuthStateChanged` firing), not on the earlier reconnect/resume event that food/sleep/weight logs get. Same-session offline edits are never lost (local-first), just delayed in reaching the cloud/other devices until next login.
**Status:** Open, low urgency — narrows an existing gap rather than introduces one (workout data already had zero reconnect-path coverage; only food/sleep/weight ever did). Fix is mechanical (mirror the existing food/sleep/weight blocks) whenever someone picks it up.

## Repo hygiene (not bugs, flagged during this audit)

- **Two dead directories at repo root**: `components/` (empty except an empty `Profile/`) and `utils/` (empty), distinct from `src/components`/`src/utils`. Plus `app/applet/` — three Puppeteer scripts not referenced by `src/`. No code imports any of these; candidates for deletion pending confirmation they aren't in-progress work. See [ARCHITECTURE.md](ARCHITECTURE.md) §11.
- **`GeminiAnalysisPayload` type name** persists in `types.ts`/`App.tsx`/`firebase.ts`/`mockData.ts` as a naming leftover from the removed Gemini backend (see [DECISIONS.md](DECISIONS.md) D1). Functionally inert; cosmetic rename backlog item (L1 in the old `post-launch-roadmap.md`).

## Recently Fixed (for pattern reference — see CHANGELOG.md for the full list)

These are noted here only because they reveal recurring problem areas worth watching for regressions, not because they're still open:

- **Stale-chunk crash on lazy-loaded routes** (`dfdf136`, 2026-07-06) — an already-open tab held content-hashed lazy-chunk references from the previous deploy; once a new Vercel deploy replaced those files, `React.lazy`'s dynamic import rejected and the screen's error boundary caught it permanently. Fixed with `src/utils/lazyWithRetry.ts` (one auto-reload, session-guarded). **Watch for regressions** on any future change to lazy-loading or the build's chunk-naming strategy.
- **Meal Templates duplicate/delayed logging** — a 3-commit chain (`bb4ecf1`, `5e95b05`, `38ee352`, all 2026-06-18) to fully resolve a multi-item template logging every item locally except the last, causing cloud-merge "resurrection" on reopen. **Watch for regressions** if the template logging write path is touched again.
- **Nutrition tab first migration attempt reverted same-day** (`211c4af` → `e6a8f7a`, 2026-06-08) — an architecture approach was tried, found broken, and reverted within hours, then rebuilt differently as the current "launcher hub" pattern (`174a82b`). Documents that the current `NutritionScreen.tsx` → `ProgressScreen.tsx` handoff design is the *second* attempt, not the first.
- **RevenueCat purchase left users gated** (`c3921f3`, 2026-07-03) — a successful purchase showed "Welcome to Vaelor Plus" but left the user gated as free, because the SDK was never configured and no success path updated subscription state. Fixed by wiring init/listener/persistence together.
- **Lapsed-trial users saw a false "no charge" promise on the paid Subscribe button** (`8f06eaf`, 2026-07-22) — `VaelorPlusSection`'s "45-day free trial, no charge" disclaimer was gated on `tier !== "trial"`, true for every free-tier user including one whose trial already expired; that user saw "Subscribe" (an immediate real charge via `handlePurchase`) with a false no-charge claim directly above it. Fixed by gating on the same `hasUsedTrial` flag `nextTrialCtaLabel` already uses. Found during a pre-RevenueCat/Play-Console UX audit, not reported by a user. **Watch for regressions** if trial/subscribe copy or `nextTrialCtaLabel` changes again — the two must never be able to disagree.

## Method Note

This file was reconstructed from git history and direct repository inspection on 2026-07-07, not from a live bug tracker (none exists in this repository). The "Open" section above reflects genuine gaps found by cross-referencing `docs/legal/`, `docs/release/`, `docs/security/`, `docs/android/` against the current code and Firestore rules — it is not exhaustive, since it excludes anything requiring runtime/device testing (per CLAUDE.md, "verify whether an issue is production-only or local-only" — none of the above have been runtime-verified in this pass). Firebase/Play/RevenueCat **Console** state is explicitly marked "cannot be verified from code" wherever it applies, per project policy — do not treat those as confirmed broken, only as unconfirmed.
