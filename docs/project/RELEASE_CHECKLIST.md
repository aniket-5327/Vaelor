# Vaelor — Release Checklist

> Supersedes `docs/release/launch-checklist.md`, `play-store-checklist.md`, and
> `release-readiness.md` for **current status** (those files are historical audits from
> ~2026-06-26 and are now stale — keep them as historical record, don't delete them, but
> don't trust their checkmarks). This file reflects verified code state as of **2026-07-22**
> (updated after the pre-RevenueCat/Play-Store audit and legal content pass — see
> [CLAUDE_MEMORY.md](CLAUDE_MEMORY.md) Sessions 15-16). `[ENG]` = repository work, `[OPS]` =
> founder/Console work, `[LEGAL]` = counsel review. Firebase/Play/RevenueCat Console state
> cannot be verified from code — those items are marked and must be confirmed by the user
> directly.

## Stage 0 — Foundation (all DONE)

- [x] [ENG] Android native project generated and building (`android/`, Capacitor)
- [x] [ENG] Package identity set: `applicationId com.vaelor.app`, `versionCode 1`, `versionName "1.0"`, `targetSdk 36`, `minSdk 24`
- [x] [ENG] `package.json` real `name`("vaelor")/`version`("0.2.0") — no longer the `react-example`/`0.0.0` placeholder
- [x] [ENG] Adaptive icons + themed icon (Android 13+) generated from brand art
- [x] [ENG] CAMERA permission declared in `AndroidManifest.xml`, justified for barcode scanning only
- [x] [ENG] Native Google Sign-In wired (web `signInWithPopup` unchanged; native uses `@capacitor-firebase/authentication`)
- [x] [ENG] Release signing **config** wired in `android/app/build.gradle` to read a gitignored `keystore.properties` (falls back to debug signing if absent)
- [x] [ENG] `android/keystore.properties` recreated 2026-07-07 (was absent from this checkout — see [CLAUDE_MEMORY.md](CLAUDE_MEMORY.md) Session 6) using the founder-supplied password, and **verified two ways**: `keytool -list` against the real `.jks` succeeded, and a real `./gradlew :app:bundleRelease` was run and its output AAB's embedded certificate (serial `1b268ac0ff2f86e6`) matches the upload keystore exactly — not a debug-signed fallback. A real signable release build now works from this checkout.
- [x] [ENG] `firestore.rules` grants owner access to `mealTemplates`, `workoutTemplates`, and `dailyUsage` subcollections, plus `workoutLogs` — **deployed to production 2026-07-22** (previously only correct in the repo, never live; confirmed via the actual Console rules and fixed, see [KNOWN_BUGS.md](KNOWN_BUGS.md) "Recently Fixed")
- [x] [ENG] Verbose `console.*` stripped from production builds (`vite.config.ts` esbuild `drop`)
- [x] [ENG] JS bundle code-split (521→301 KB gzip initial load)

## Stage 1 — In-app compliance UI

- [x] [ENG] Terms + Privacy acceptance gate before Google Sign-In (legal-agreement tick)
- [x] [ENG] Minimum age (18) stated in Privacy Policy/Terms — **changed 2026-07-22**: the separate in-app age-confirmation checkbox was deliberately removed at the founder's request; age eligibility is now stated in policy text only, not actively gated in the sign-up UI. See [DECISIONS.md](DECISIONS.md) D10 for the tradeoff this accepted.
- [ ] [ENG] **Verify** the legal-agreement tick separately and unambiguously covers *health-data* consent, not just general Terms — `docs/legal/compliance-checklist.md` requires this to be unbundled from a single "I agree." Check the actual onboarding UI copy, not just that a gate exists.
- [ ] [ENG] Confirm the Medical Disclaimer is surfaced at onboarding (a reachable in-app link exists via Legal pages; onboarding-time surfacing is unconfirmed)
- [x] [ENG] In-app links to Privacy Policy / Terms (`/legal/privacy`, `/legal/terms`, plus `/profile/legal`)
- [x] [ENG] In-app Delete Account flow (full deletion, with re-authentication) — **fixed 2026-07-22**: previously left `workoutLogs`/`workoutTemplates` behind (see [KNOWN_BUGS.md](KNOWN_BUGS.md) "Recently Fixed"), now genuinely removes everything

## Stage 2 — Publish legal + security posture

- [x] [ENG/LEGAL] Fill every `[BRACKET]` placeholder in all six `docs/legal/*.md` files — **done 2026-07-22**: entity (Aniket Ray, trading as Vaelorlabs), address (Kolkata, West Bengal, India), Grievance Officer, age (18), jurisdiction, contact email (`vaelorlabs.dev@gmail.com`), liability cap, Firestore data-residency region, and effective date (**August 1, 2026** — the founder-stated closed-testing start date) are all filled with real values. Nothing left to fill in.
- [ ] [LEGAL] Counsel review of all six documents — **the "DRAFT for review by qualified counsel" banner is deliberately still present on every document**; filling in the blanks above is not a substitute for this. Still the real remaining blocker in this stage.
- [x] [OPS] Name a real Grievance Officer with a working email and postal address — Aniket Ray, `vaelorlabs.dev@gmail.com`, Kolkata, West Bengal, India
- [ ] [OPS] Host Privacy Policy + Terms at stable public URLs *(may already be satisfied by the in-app `/legal/*` routes if Play accepts an in-app URL — confirm with Play's current policy)*
- [ ] [OPS — Unknown, Console] Enable Firebase App Check (Play Integrity provider)
- [ ] [OPS — Unknown, Console] Restrict the Firebase web API key (HTTP referrer / app restrictions)
- [x] [OPS] Confirm Firestore region and disclose it for the DPDP cross-border-transfer clause — **done 2026-07-22** via `firebase firestore:databases:get`: `asia-south1` (Mumbai, India), disclosed in `privacy-policy.md` §6
- [x] [OPS] **Deploy `firestore.rules` to production and verify** — **done 2026-07-22**: the live Console rules were confirmed to be missing `workoutLogs`/`workoutTemplates` entirely (Training's cloud sync had been silently failing with `permission-denied` since it shipped), then the current, correct `firestore.rules` was deployed via `firebase deploy --only firestore:rules` and confirmed released. Formerly tracked as B6, now closed.
- [x] [OPS] Register the **upload-key** SHA-1 fingerprint on the Firebase Android app — **done 2026-07-22**: verified via `firebase apps:android:sha:list` that only the debug SHA-1 was registered, registered the real upload-key SHA-1 via `apps:android:sha:create`, re-downloaded `google-services.json` via `apps:sdkconfig` (confirmed both hashes present)
- [ ] [OPS — blocked until Stage 3] Register the **Play App Signing** SHA-1 fingerprint — this key doesn't exist until the app is created in Play Console and a build is uploaded; Google generates it then, visible under Play Console → App integrity → App signing. Re-download `google-services.json` again after adding it. See [KNOWN_BUGS.md](KNOWN_BUGS.md) B1 — without this, any build installed *through* a Play track will still `DEVELOPER_ERROR` at sign-in, even though direct-install/local builds now work.

## Stage 3 — Play Console setup

- [ ] [OPS — **confirmed not done**, founder-reported 2026-07-04] Create app in Play Console; package name `com.vaelor.app`; category Health & Fitness. **Current sprint's active task.**
- [x] [OPS] Refresh `docs/legal/data-inventory.md` against current code — **done 2026-07-22**: added `workoutLogs`, `workoutTemplates`, `dailyUsage` collections, RevenueCat/Play Billing as processors, corrected the stale "always free, no trial" subscriptions section
- [ ] [OPS] Complete Data Safety form
- [ ] [OPS] Complete Content Rating (IARC) questionnaire
- [ ] [OPS] Publish an account-deletion request URL in the Play listing
- [ ] [OPS] Store assets: 512×512 icon, 1024×500 feature graphic, ≥2 phone screenshots, short/long description matching actual app behavior (deterministic analytics, no AI, no wearables, no community — per `docs/legal/compliance-checklist.md`)

## Stage 4 — Monetization go-live (only if shipping Vaelor Plus purchases at launch)

> **Code-level finding (2026-07-07, verified by direct trace, not inferred):** the purchase
> button, its handler, the RevenueCat wrapper, and Firestore entitlement persistence are
> all fully implemented and correctly wired end-to-end (`VaelorPlusSection.tsx` →
> `revenuecat.ts` → `App.tsx applyCustomerInfo` → `firebase.ts updateSubscriptionState`).
> **Nothing below this line is an engineering task except item 4.** The button currently
> no-ops because `REVENUECAT_CONFIGURED` is false (no API key) — see [KNOWN_BUGS.md](KNOWN_BUGS.md) B2.

- [ ] [OPS — **confirmed not done**, founder-reported 2026-07-04: "RevenueCat dashboard not configured"] **Phase 1 — RevenueCat + Play Console dashboard setup. Current sprint's active task:**
  1. Create a RevenueCat project, link it to the Play Console app (needs a Google Play service-account credential so RevenueCat can verify purchases server-side)
  2. Create two Play Console in-app products with **exact IDs** `vaelor_plus_monthly` (₹29/mo) and `vaelor_plus_yearly` (₹299/yr) — hardcoded in `src/utils/subscription.ts`, must match exactly
  3. In RevenueCat: attach both products to an Offering (monthly + annual package), create entitlement `vaelor_plus`, link both products to it
  4. Copy the RevenueCat public Android SDK key (Project Settings → API keys)
- [ ] [ENG] **Phase 2 — Wire the key in:** set `VITE_REVENUECAT_API_KEY_ANDROID` as a build-time secret for the Android release build (no CI pipeline exists yet, per `docs/android/capacitor-migration-plan.md` M11 — this is currently a manual local-build step). No other code change needed; `REVENUECAT_CONFIGURED` flips true automatically once the key is present at build time.
- [ ] [QA] **Phase 3 — Native device testing (cannot be done in a browser preview — `initRevenueCat` is gated on `Capacitor.isNativePlatform()`):**
  1. Build + install on a real Android device (or Play-Store-enabled emulator) with a licensed Play Console tester account
  2. Verify offerings load (not null), purchase sheet opens, a test purchase completes, tier flips to premium **in-app and in Firestore** without a restart, and gated features (Recovery, Weekly Report, Meal Templates) unlock immediately
  3. Test restore-purchases on a second device/reinstall
  4. Test both conversion paths: mid-trial upgrade, and post-trial-expiry purchase
- [ ] [ENG — decision required, not to be built silently] **Phase 4 — Trust boundary:** entitlement writes are currently client-triggered (`updateSubscriptionState` called directly after the RevenueCat SDK response) with no server-side re-verification. Acceptable for sandbox testing; a real risk at scale for actual revenue. Fixing it means a RevenueCat webhook → Cloud Function — the one deliberately-deferred exception to this app's "no backend" rule (see [DECISIONS.md](DECISIONS.md) D5). **Ask the founder whether to accept client-trust risk at launch scale or build the webhook first — do not implement without that decision.**
- [ ] [LEGAL] **Phase 5:** once sandbox-verified, version the Subscription Policy and Refund Policy from `0.1 (reserved)` to `1.0` and publish, with in-purchase auto-renewal disclosure
- *(If launching without paid purchases live, skip this stage — the 45-day app-granted trial and free tier work fully without it, per [DECISIONS.md](DECISIONS.md) D8.)*

## Stage 5 — Pre-submission QA

- [ ] [QA] Run the full `docs/release/qa-checklist.md` manual pass on ≥2 physical devices (one ≤5.5", one ≥6.5") plus a desktop browser — no evidence this has been executed and recorded
- [ ] [ENG] `npm run lint` (tsc --noEmit) clean
- [ ] [ENG] `npm run build` succeeds
- [ ] [QA] Accessibility spot-check (tap targets ≥44px, screen-reader labels on key controls) — flagged as a gap with no audit evidence

## Stage 6 — Roll out by track

- [ ] **Founder-stated target: closed testing begins August 1, 2026**, with 20 testers (per Play Console's requirement for new developer accounts to run a closed test before Production access is granted). Recorded as the effective date on all legal docs (2026-07-22).
- [ ] Internal Testing → Closed Testing → Open Testing → Production, resolving policy feedback at each gate
- [ ] Staged rollout at Production (10% → 50% → 100%) with crash/ANR monitoring; halt and re-promote the previous AAB on regression (Play App Signing allows safe re-uploads)

**Timeline flag (2026-07-22, not verified against live Play Console — confirm the exact current figure there):** Google's new-developer-account policy has historically required a closed test to run a *minimum number of consecutive days* (commonly cited as 14) with active testers before Production access unlocks, separate from the tester-count requirement. If "August 1" means *public Production availability*, that's extremely tight from today (2026-07-22) — Play Console app creation, the Data Safety form, Content Rating, and store assets (Stage 3, none started) plus the second SHA-1 (blocked on that same app creation) would all need to land *before* even starting the closed-testing clock. If "August 1" means *starting* closed testing, that's tight but more realistic. Worth confirming which one is meant before treating Aug 1 as a hard public-launch date.

## What blocks *any* Play track today (updated 2026-07-22)

From the above, the items with no code-level fix available — i.e. genuinely blocking regardless of further engineering work — are now narrower than before:

1. **[OPS] B1's second half — Play App Signing SHA-1** (Stage 2). The upload-key half is done (2026-07-22); this half can't be registered until Play Console app creation generates it (chicken-and-egg with item 3 below). Without it, any build installed *through* a Play track still `DEVELOPER_ERROR`s at sign-in — this remains the practical first blocker to real Play-track testing, just one step closer than before.
2. **[LEGAL] Counsel review + sign-off** on all six legal docs (Stage 2). Content is filled in; the DRAFT banner stays until this happens.
3. **[OPS] Console-only unknowns**: App Check, web API key restriction, Play Console app creation (which also unblocks item 1), Data Safety form, Content Rating questionnaire, store assets (Stage 2-3).
4. **[OPS] RevenueCat + Play Console monetization setup** (Stage 4) — only if shipping paid purchases at launch; the 45-day free trial works fully without it per [DECISIONS.md](DECISIONS.md) D8, so this can be deferred to a post-launch update if desired.
5. **[QA] Stage 5** — no evidence a full manual device QA pass or accessibility spot-check has been run yet.

Everything in Stage 0–1 is verified done in code. Stage 2's engineering-side work (rules deployment, region disclosure, data-inventory refresh, placeholder fill-in) closed out 2026-07-22 — what's left in Stage 2 is Console/legal work only.
