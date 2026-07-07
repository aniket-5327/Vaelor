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
| Blockers | Play Console app not created · RevenueCat dashboard not configured · Firebase release SHA not registered (see [KNOWN_BUGS.md](KNOWN_BUGS.md) B1) · upload keystore generated ✅ **but see nuance below — `keystore.properties` itself is absent from this checkout** |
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

**Discrepancy found (repo checked 2026-07-07, per skill rule 19 — repo wins, documented here rather than silently overwritten):**
`android/keystore.properties` does not exist in this working tree — only `android/keystore.properties.example` (the template) is present. `vaelor-upload.jks` does exist (file dated 2026-07-04, consistent with "keystore generated" on that date). So the **upload key itself was generated**, but the **credentials file that wires it into the Gradle release build was not carried into this checkout** (it's correctly gitignored, so this could simply mean it exists on a different machine, or was never copied here — not that it was lost). Per `android/app/build.gradle`'s documented fallback, `./gradlew :app:bundleRelease` run from this checkout right now would silently **sign with debug**, not the upload key — not uploadable to Play as-is. **Ask the user to confirm** whether `keystore.properties` exists on whichever machine will actually run the release build, or whether it needs to be recreated from `keystore.properties.example` + the backed-up password (per `docs/android/release-signing.md` §2).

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

## Newly discovered work (found during this audit, not in the original checklists)

- **Refresh `docs/legal/data-inventory.md`** — it was written before the 2026-07-03 monetization build-out (`dailyUsage` subcollection, RevenueCat, trial fields) and no longer fully describes what's actually collected/stored. Needed before the Play Data Safety form (C7) can be filled accurately.
- **Repo hygiene**: delete or account for the two dead root-level directories (`components/`, `utils/`) and the orphaned `app/applet/` Puppeteer scripts — see [KNOWN_BUGS.md](KNOWN_BUGS.md) "Repo hygiene." Matches CLAUDE.md priority "audit repository for duplicate files and duplicate code paths."
- **Food database audit** (CLAUDE.md priority #2) — 664 entries, partially audited via inline comments only; no enum/structured category system exists to support systematic dedup. See [ARCHITECTURE.md](ARCHITECTURE.md) §8 and [KNOWN_BUGS.md](KNOWN_BUGS.md) B5.
- **B99c965 rules deployment verification** — the `mealTemplates`/`dailyUsage` subcollection Firestore rule fix needs a confirmed `firebase deploy --only firestore:rules` in production; cannot be verified from the repo.
- **Google Sign-In SHA-1 fingerprint registration** for the Play App Signing key — required before any Play-distributed build can authenticate; see [KNOWN_BUGS.md](KNOWN_BUGS.md) B1.

## Highest-priority next task

**Two parallel-track priorities are active — neither supersedes the other, they gate different things:**

### Track A — Active sprint task (per founder, 2026-07-04): Configure Play Console + RevenueCat Dashboard
Concrete next steps, all Console/OPS work, not engineering:
1. Create the app in Play Console (package `com.vaelor.app`, category Health & Fitness).
2. Register both the upload-key SHA-1 **and** the Play App Signing SHA-1 on the Firebase Android app, then re-download `google-services.json` — without this, Play-distributed builds fail native Google Sign-In with `DEVELOPER_ERROR` (see [KNOWN_BUGS.md](KNOWN_BUGS.md) B1).
3. Configure the RevenueCat dashboard and wire the API key in — **full 5-phase roadmap (dashboard setup → key wiring → native device testing → entitlement trust-boundary decision → legal versioning) is in [RELEASE_CHECKLIST.md](RELEASE_CHECKLIST.md) Stage 4**, expanded 2026-07-07 after confirming by direct code trace that the purchase button/handler/persistence chain has no engineering gap — the block is 100% Console configuration + native testing.

This is what's needed to get a build into **Closed Testing** — it does not by itself clear the bar for public Production.

### Track B — Still open, gates public Production regardless of Track A: finalize legal documents (C5 / B3)
**Fill `docs/legal/*.md`'s `[BRACKET]` placeholders and remove the DRAFT banner** — because:
1. It blocks Production specifically (a real Privacy Policy URL and accurate Data Safety declaration are Play requirements at that track).
2. It is **pure content work, not engineering** — legal entity name, a real Grievance Officer name/email, an effective date, a minimum age, and counsel review are content decisions for the user/founder, not something to fabricate.
3. It can proceed fully in parallel with Track A; neither blocks the other.

**Do not treat Track A as having replaced Track B.** The founder's 2026-07-04 status snapshot names Track A as the current sprint focus (reasonable — it's what's needed to get any build in front of testers), but Track B remains an open, unstarted requirement for the `1.0.0` public-launch bar per CLAUDE.md's "Repository Priorities" (Stability → Data quality → Verification → Performance → New features).
