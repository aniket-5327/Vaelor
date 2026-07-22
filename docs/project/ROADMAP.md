# Vaelor — Roadmap

> Reconstructed 2026-07-07 from `docs/release/post-launch-roadmap.md` (written ~2026-06-26)
> cross-checked against the current codebase (HEAD `a6cd739`, 2026-07-06). **Important:**
> the original `docs/release/*` checklists are now three weeks stale — most of their
> "Critical/blocking" items have since shipped. Status below reflects verified code state,
> not the original documents. Keep this file updated going forward; do not let it drift
> again. Status legend: **DONE** (verified in code) · **PARTIAL** · **OPEN** ·
> **UNKNOWN — Console/manual** (cannot be verified from the repository; ask the user).

## Status Snapshot

> Quick-glance block, kept in sync with the detailed tables below. Update this whenever
> release stage, sprint, or the active blocker set changes — don't let it drift out of
> sync with the rest of this file.

| Field | Value |
|---|---|
| Branch | `main` |
| Current version | `0.2.0` |
| Release stage | Preparing Closed Testing |
| Current sprint | Play Store Preparation |
| Current highest priority | Configure Play Console + RevenueCat Dashboard (see below — this is the **active sprint task**; it does not supersede the separate legal-content blocker, see "Highest-priority next task") |
| Blockers | Play Console app not created · RevenueCat dashboard not configured · Firebase release SHA not registered (see [KNOWN_BUGS.md](KNOWN_BUGS.md) B1) — **upload keystore + `keystore.properties` both confirmed working 2026-07-07** (recreated and verified against a real signed build, see Session 6), no longer a blocker |
| Last completed feature | RevenueCat integration (Phase 11) — note: Phase 12 (dashboard polish, performance pass, responsive layout, Recovery/Weekly Report redesign) has since landed in code and is documented in [CHANGELOG.md](CHANGELOG.md); "last completed feature" for sprint-tracking purposes still refers to the founder-facing monetization milestone |
| Next feature | Play Console configuration |
| Last updated | 2026-07-07 (previous snapshot: 2026-07-04, provided by founder; reconciled against repo state this session) |

## Current release stage

**Pre-launch, v0.2.0, preparing Closed Testing.** Android packaging is code-complete.
Vaelor Plus monetization is code-complete but store-unverified. The remaining gate to a
public Play Store release is almost entirely **legal/compliance content and Console
configuration**, not engineering. `1.0.0` is reserved for the compliance-complete public
launch (see [DECISIONS.md](DECISIONS.md) D7).

**Confirmed by the founder (2026-07-04, direct report — no longer "Unknown — Console/manual"):**
- Play Console app: **not yet created**.
- RevenueCat dashboard: **not yet configured**.
- Firebase release SHA (Play App Signing fingerprint): **not yet registered** — matches [KNOWN_BUGS.md](KNOWN_BUGS.md) B1, previously flagged as unverifiable from code.
- Upload keystore: reported "configured ✅" — **partially contradicted by this checkout**, see nuance below.

**Discrepancy found and resolved (repo checked 2026-07-07, per skill rule 19 — repo wins, documented here rather than silently overwritten):**
`android/keystore.properties` did not exist in this working tree — only `android/keystore.properties.example` (the template) was present, despite `vaelor-upload.jks` existing (dated 2026-07-04). Searched two other local Vaelor checkouts on this machine (`C:\Users\anike\antigravity\Vaelor` — a disconnected, non-git snapshot frozen at the original 2026-05-31 bootstrap, predates `android/` entirely; and a OneDrive path referenced in `implementation_plan.md`, which doesn't exist on this machine) — neither held the file either. Most likely explanation: it was either never written after the `.jks` was generated, or was removed by an untracked-file-deleting operation (e.g. `git clean -fdx`) at some point, since it's correctly gitignored. **Resolved:** recreated from `keystore.properties.example` using the founder-supplied password, verified against the real keystore via `keytool -list` and a real `./gradlew :app:bundleRelease` (output AAB's certificate fingerprint matches the upload key exactly, not a debug fallback). See [CLAUDE_MEMORY.md](CLAUDE_MEMORY.md) Session 6 for the full investigation.

## Critical path to public launch (Play Store Production track)

| # | Item | Status | Evidence |
|---|---|---|---|
| C1 | Android packaging (native artifact) | **DONE** | `android/` Capacitor project, `applicationId com.vaelor.app`, signing config wired |
| C2 | In-app Terms + Privacy acceptance gate | **DONE** | Legal-agreement tick gates Google Sign-In (`90a1de5`) |
| C3 | Explicit, unbundled health-data consent step | **OPEN / unverified** | The 2026-07-02 gate is a single legal-agreement tick; unclear whether it separately and unambiguously covers *health-data* consent as `docs/legal/compliance-checklist.md` requires ("separate, unambiguous — not bundled into a single 'I agree'"). Needs a direct UI check, not just a commit-message check. |
| C4 | Age gate / affirmation | **DONE** | 18+ age attestation gate at onboarding (`9985adf`) |
| C5 | Publish Privacy Policy + Terms with real values, counsel-reviewed | **OPEN** | Hosted in-app (`e711e0e`) but content is still DRAFT with `[BRACKET]` placeholders — see [KNOWN_BUGS.md](KNOWN_BUGS.md) B3 |
| C6 | Account-deletion path | **DONE** (in-app) / **OPEN** (published URL) | In-app Delete Account flow shipped (`d8361bc`); a public deletion-request URL for the Play listing is a Console/OPS item |
| C7 | Play Data Safety form completed | **OPEN, confirmed** | Cannot be started — Play Console app itself not yet created (confirmed by founder 2026-07-04). Mapping exists in `docs/legal/data-inventory.md`, but **this doc predates the 2026-07-03 monetization work and no longer fully reflects reality** (see below) — refresh it before filling the form |
| C8 | Package identity, versioning, adaptive icons, target SDK | **DONE** | `com.vaelor.app`, versionCode 1/versionName 1.0, targetSdk 36, adaptive icon set (`8cca195`) |
| C9a | Merge compliance/cleanup work to `main` | **DONE** | `1e08ac3` confirmed an ancestor of `main` |
| C9b | Deploy `firestore.rules` to production | **UNKNOWN — Console/manual** | Rules file is correct in-repo; live deployment cannot be verified from code — see [KNOWN_BUGS.md](KNOWN_BUGS.md) B6 |

## High priority (strongly recommended before public tracks)

| # | Item | Status |
|---|---|---|
| H1 | Firebase App Check + API key restrictions | **UNKNOWN — Console/manual** |
| H2 | Medical Disclaimer surfaced in onboarding | **OPEN / unverified** — hosted in Legal pages; not confirmed as a distinct onboarding-time surface |
| H3 | Store listing copy, feature graphic, screenshots, 512 icon | **OPEN** — Console/asset work, not in repo |
| H4 | Content rating (IARC) questionnaire | **UNKNOWN — Console/manual** |
| H5 | Confirm Firestore region for cross-border disclosure | **UNKNOWN — Console/manual** |
| H6 | Gate verbose `console.*` behind DEV | **DONE** | `vite.config.ts` esbuild `drop: ['console','debugger']` on prod builds (`a4da33d`) |
| H7 | Real `name`/`version` in `package.json` | **DONE** | `"name": "vaelor"`, `"version": "0.2.0"` |

## Medium priority (quality/hardening, post-launch acceptable)

| # | Item | Status |
|---|---|---|
| M1 | Code-split the JS bundle | **DONE** | `e6b5941` — initial preloaded JS 521→301 KB gzip (−42%), 4→15 chunks |
| M2 | Accessibility pass | **OPEN** — no evidence of an a11y audit |
| M3 | Firestore scheduled exports (backup) | **UNKNOWN — Console/manual** |
| M4 | Per-field rule validation on `foodLogs`/`sleepLogs`/`weightLogs` | **OPEN** — confirmed absent in current `firestore.rules`; see [KNOWN_BUGS.md](KNOWN_BUGS.md) B4 |
| M5 | In-app data export (GDPR portability) | **OPEN** — no evidence found |
| M6 | Clean up legacy `searchAnalytics` docs carrying `userId` | **UNKNOWN — Console/manual** (data-side, not code) |

## Low priority

| # | Item | Status |
|---|---|---|
| L1 | Rename `GeminiAnalysisPayload` → a non-Gemini name | **OPEN** — still present in 4 files, see [KNOWN_BUGS.md](KNOWN_BUGS.md) |
| L2 | Stale "AI Studio" comment in `vite.config.ts` | **RE-EVALUATE, not a straight removal** — the comment governs a real `DISABLE_HMR` env-var toggle for agentic dev tooling, not leftover AI-product branding; confirm intent before deleting |
| L3 | Automated tests for `recoveryEngine`/`subscription`/`storageSync` | **OPEN** — no test runner installed in the repo at all (not just missing coverage) |

## Future (do not pre-build; build only when the feature actually ships)

| # | Item | Status |
|---|---|---|
| F1 | Play Billing → RevenueCat subscriptions | **CODE-COMPLETE, STORE-UNVERIFIED** — see [KNOWN_BUGS.md](KNOWN_BUGS.md) B2 and [DECISIONS.md](DECISIONS.md) D8. Activating Subscription/Refund policy documents to v1.0 and locking entitlement writes to a trusted webhook (D5) are still pending, gated on a real billing-enforcement decision. |
| F2 | AI features (e.g. meal photo analysis) | Not started — correctly absent from user-facing surfaces |
| F3 | Health Connect / wearables | Not started |
| F4 | Community features | Not started |
| F5 | **Training page** (new tab: search-workout + workout templates + sets-performed-vs-recommended logging, closing the Recovery Engine's blind spot to training load) | **Core feature built 2026-07-07** — search, workout templates (max 10), sets-performed logging, and a `trainingEngine.ts` set-recommendation formula are all implemented and wired end-to-end (Firestore + localStorage, mirroring the food/meal-template patterns). See [ARCHITECTURE.md](ARCHITECTURE.md) §Training and [CLAUDE_MEMORY.md](CLAUDE_MEMORY.md) Session 9 for the full build record. **Recovery/Progress wiring + Plus-gating both closed 2026-07-08** (Session 12): `computeTrainingContext` now assembles real Recovery/Progress data in `MainAppScreen` and feeds `computeRecommendedSets` (Recovery = downward-only brake; Progress `Intake Off Target` gates the progressive nudge), and `workoutTemplates`/`recommendedSets` are behaviorally enforced via `LockedFeatureSheet` (basic logging + Recent Workouts stay free). **Delete UI closed 2026-07-22** (Session 13): delete-workout-log and delete-workout-template are both built, tombstoned, and reconciled on login, mirroring the food-log/meal-template pattern — see [ARCHITECTURE.md](ARCHITECTURE.md) §12. Remaining, deliberately out-of-scope: [KNOWN_BUGS.md](KNOWN_BUGS.md) B7 (reconnect-only push path doesn't cover workout data). *(Note: an apparent "LockedFeatureSheet won't dismiss" issue seen during verification was diagnosed as a backgrounded-preview-tab artifact, not a product bug — see [CLAUDE_MEMORY.md](CLAUDE_MEMORY.md) Session 12. No action needed.)* **Do not ship to production before launch** — same reasoning as before; launch is gated on Console/legal work, not features. This can keep being iterated on in parallel. |

## Newly discovered work (found during this audit, not in the original checklists)

- **Refresh `docs/legal/data-inventory.md`** — it was written before the 2026-07-03 monetization build-out (`dailyUsage` subcollection, RevenueCat, trial fields) and no longer fully describes what's actually collected/stored. Needed before the Play Data Safety form (C7) can be filled accurately.
- **Repo hygiene**: delete or account for the two dead root-level directories (`components/`, `utils/`) and the orphaned `app/applet/` Puppeteer scripts — see [KNOWN_BUGS.md](KNOWN_BUGS.md) "Repo hygiene." Matches CLAUDE.md priority "audit repository for duplicate files and duplicate code paths."
- **Food database audit** (CLAUDE.md priority #2) — 664 entries, partially audited via inline comments only; no enum/structured category system exists to support systematic dedup. See [ARCHITECTURE.md](ARCHITECTURE.md) §8 and [KNOWN_BUGS.md](KNOWN_BUGS.md) B5.
- **B99c965 rules deployment verification** — the `mealTemplates`/`dailyUsage` subcollection Firestore rule fix needs a confirmed `firebase deploy --only firestore:rules` in production; cannot be verified from the repo.
- **Google Sign-In SHA-1 fingerprint registration** for the Play App Signing key — required before any Play-distributed build can authenticate; see [KNOWN_BUGS.md](KNOWN_BUGS.md) B1.

## Highest-priority next task

**Two parallel-track priorities are active — neither supersedes the other, they gate different things:**

### Track A — Active sprint task (per founder, 2026-07-04): Configure Play Console + RevenueCat Dashboard
**Concrete, ordered, ready-to-execute as of 2026-07-07** (Track A's build-signing
sub-blocker is resolved — see Session 6 — so a real signable AAB is sitting at
`android/app/build/outputs/bundle/release/app-release.aab`, ready to upload):

1. Create the app in Play Console (package `com.vaelor.app`, category Health & Fitness) — skip if already done.
2. Upload `android/app/build/outputs/bundle/release/app-release.aab` to the **Internal Testing** track.
3. Add yourself (and any testers) by Google account email under Internal Testing → testers.
4. Register **both** SHA-1 fingerprints on the Firebase Android app (`com.vaelor.app`), then re-download `google-services.json` — without this, Play-distributed builds fail native Google Sign-In with `DEVELOPER_ERROR` (see [KNOWN_BUGS.md](KNOWN_BUGS.md) B1):
   - **Upload-key SHA-1** (already known): `11:88:C1:16:56:52:26:6D:ED:67:59:D1:7F:9B:7E:C9:EB:52:A2:18`
   - **Play App Signing SHA-1** — only visible *after* step 2's upload completes: Play Console → app → Setup → App integrity → App signing.
5. After both fingerprints are added, re-download `google-services.json`, replace `android/app/google-services.json`, `npx cap sync android`, and produce a fresh signed AAB (a Claude session can do this once you hand over the new file).
6. Configure the RevenueCat dashboard and wire the API key in — **full 5-phase roadmap (dashboard setup → key wiring → native device testing → entitlement trust-boundary decision → legal versioning) is in [RELEASE_CHECKLIST.md](RELEASE_CHECKLIST.md) Stage 4**, expanded 2026-07-07 after confirming by direct code trace that the purchase button/handler/persistence chain has no engineering gap — the block is 100% Console configuration + native testing. **This step is independent of steps 1–5 and can run in parallel.**

This is what's needed to get a build into **Closed Testing** — it does not by itself clear the bar for public Production.

### Track B — Still open, gates public Production regardless of Track A: finalize legal documents (C5 / B3)
**Fill `docs/legal/*.md`'s `[BRACKET]` placeholders and remove the DRAFT banner** — because:
1. It blocks Production specifically (a real Privacy Policy URL and accurate Data Safety declaration are Play requirements at that track).
2. It is **pure content work, not engineering** — legal entity name, a real Grievance Officer name/email, an effective date, a minimum age, and counsel review are content decisions for the user/founder, not something to fabricate.
3. It can proceed fully in parallel with Track A; neither blocks the other.

**Do not treat Track A as having replaced Track B.** The founder's 2026-07-04 status snapshot names Track A as the current sprint focus (reasonable — it's what's needed to get any build in front of testers), but Track B remains an open, unstarted requirement for the `1.0.0` public-launch bar per CLAUDE.md's "Repository Priorities" (Stability → Data quality → Verification → Performance → New features).
