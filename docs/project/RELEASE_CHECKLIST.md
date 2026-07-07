# Vaelor — Release Checklist

> Supersedes `docs/release/launch-checklist.md`, `play-store-checklist.md`, and
> `release-readiness.md` for **current status** (those files are historical audits from
> ~2026-06-26 and are now stale — keep them as historical record, don't delete them, but
> don't trust their checkmarks). This file reflects verified code state as of 2026-07-07
> (HEAD `a6cd739`). `[ENG]` = repository work, `[OPS]` = founder/Console work, `[LEGAL]` =
> counsel review. Firebase/Play/RevenueCat Console state cannot be verified from code —
> those items are marked and must be confirmed by the user directly.

## Stage 0 — Foundation (all DONE)

- [x] [ENG] Android native project generated and building (`android/`, Capacitor)
- [x] [ENG] Package identity set: `applicationId com.vaelor.app`, `versionCode 1`, `versionName "1.0"`, `targetSdk 36`, `minSdk 24`
- [x] [ENG] `package.json` real `name`("vaelor")/`version`("0.2.0") — no longer the `react-example`/`0.0.0` placeholder
- [x] [ENG] Adaptive icons + themed icon (Android 13+) generated from brand art
- [x] [ENG] CAMERA permission declared in `AndroidManifest.xml`, justified for barcode scanning only
- [x] [ENG] Native Google Sign-In wired (web `signInWithPopup` unchanged; native uses `@capacitor-firebase/authentication`)
- [x] [ENG] Release signing **config** wired in `android/app/build.gradle` to read a gitignored `keystore.properties` (falls back to debug signing if absent)
- [ ] [OPS] **`android/keystore.properties` itself is absent from this checkout** (only `keystore.properties.example` is present); `vaelor-upload.jks` exists locally (generated 2026-07-04). A release build run from this checkout right now would silently sign with debug, not the upload key. Confirm the credentials file exists wherever the actual release build runs, or recreate it from the example + the backed-up password (see [ROADMAP.md](ROADMAP.md) Status Snapshot discrepancy note)
- [x] [ENG] `firestore.rules` grants owner access to `mealTemplates` and `dailyUsage` subcollections
- [x] [ENG] Verbose `console.*` stripped from production builds (`vite.config.ts` esbuild `drop`)
- [x] [ENG] JS bundle code-split (521→301 KB gzip initial load)

## Stage 1 — In-app compliance UI

- [x] [ENG] Terms + Privacy acceptance gate before Google Sign-In (legal-agreement tick)
- [x] [ENG] Age affirmation gate (18+) at onboarding
- [ ] [ENG] **Verify** the legal-agreement tick separately and unambiguously covers *health-data* consent, not just general Terms — `docs/legal/compliance-checklist.md` requires this to be unbundled from a single "I agree." Check the actual onboarding UI copy, not just that a gate exists.
- [ ] [ENG] Confirm the Medical Disclaimer is surfaced at onboarding (a reachable in-app link exists via Legal pages; onboarding-time surfacing is unconfirmed)
- [x] [ENG] In-app links to Privacy Policy / Terms (`/legal/privacy`, `/legal/terms`, plus `/profile/legal`)
- [x] [ENG] In-app Delete Account flow (full deletion, with re-authentication)

## Stage 2 — Publish legal + security posture

- [ ] [LEGAL] Fill every `[BRACKET]` placeholder in all six `docs/legal/*.md` files (privacy-policy, terms-of-service, medical-disclaimer, subscription-policy, refund-policy, contact-grievance-policy) and remove the "DRAFT" status banner — **these render live to end users**, see [ARCHITECTURE.md](ARCHITECTURE.md) §10
- [ ] [LEGAL] Counsel review of all six documents
- [ ] [OPS] Name a real Grievance Officer with a working email and postal address
- [ ] [OPS] Host Privacy Policy + Terms at stable public URLs *(may already be satisfied by the in-app `/legal/*` routes if Play accepts an in-app URL — confirm with Play's current policy)*
- [ ] [OPS — Unknown, Console] Enable Firebase App Check (Play Integrity provider)
- [ ] [OPS — Unknown, Console] Restrict the Firebase web API key (HTTP referrer / app restrictions)
- [ ] [OPS — Unknown, Console] Confirm Firestore region and disclose it for the DPDP cross-border-transfer clause
- [ ] [OPS — Unknown, Console] **Deploy `firestore.rules` to production and verify** — the repo copy is correct, but live deployment status cannot be confirmed from code (see [KNOWN_BUGS.md](KNOWN_BUGS.md) B6)
- [ ] [OPS — **confirmed not done**, founder-reported 2026-07-04] Register **both** the upload-key SHA-1 and the Play App Signing SHA-1 fingerprints on the Firebase Android app, then re-download `google-services.json` — without this, Play-distributed builds get `DEVELOPER_ERROR` at sign-in (see [KNOWN_BUGS.md](KNOWN_BUGS.md) B1). **Current sprint's active task.**

## Stage 3 — Play Console setup

- [ ] [OPS — **confirmed not done**, founder-reported 2026-07-04] Create app in Play Console; package name `com.vaelor.app`; category Health & Fitness. **Current sprint's active task.**
- [ ] [OPS] Refresh `docs/legal/data-inventory.md` against current code (it predates the 2026-07-03 monetization/`dailyUsage` work) **before** filling the Data Safety form from it
- [ ] [OPS] Complete Data Safety form
- [ ] [OPS] Complete Content Rating (IARC) questionnaire
- [ ] [OPS] Publish an account-deletion request URL in the Play listing
- [ ] [OPS] Store assets: 512×512 icon, 1024×500 feature graphic, ≥2 phone screenshots, short/long description matching actual app behavior (deterministic analytics, no AI, no wearables, no community — per `docs/legal/compliance-checklist.md`)

## Stage 4 — Monetization go-live (only if shipping Vaelor Plus purchases at launch)

- [ ] [OPS — **confirmed not done**, founder-reported 2026-07-04: "RevenueCat dashboard not configured"] Set `VITE_REVENUECAT_API_KEY_ANDROID`; create `vaelor_plus_monthly`/`vaelor_plus_yearly` products in Play Console, attach to a RevenueCat offering, link the `vaelor_plus` entitlement. **Current sprint's active task.**
- [ ] [ENG/OPS] Smoke-test a real sandbox purchase end-to-end (explicitly flagged unverified by the implementing commit — see [KNOWN_BUGS.md](KNOWN_BUGS.md) B2)
- [ ] [LEGAL] Version the Subscription Policy and Refund Policy from `0.1 (reserved)` to `1.0` and publish, with in-purchase auto-renewal disclosure
- [ ] [ENG] Lock entitlement writes to a trusted RevenueCat webhook (Cloud Function) before trusting `subscriptionTier: 'premium'` for anything revenue-bearing — currently client-writable (see [DECISIONS.md](DECISIONS.md) D5)
- *(If launching without paid purchases live, skip this stage — the 45-day app-granted trial and free tier work fully without it, per [DECISIONS.md](DECISIONS.md) D8.)*

## Stage 5 — Pre-submission QA

- [ ] [QA] Run the full `docs/release/qa-checklist.md` manual pass on ≥2 physical devices (one ≤5.5", one ≥6.5") plus a desktop browser — no evidence this has been executed and recorded
- [ ] [ENG] `npm run lint` (tsc --noEmit) clean
- [ ] [ENG] `npm run build` succeeds
- [ ] [QA] Accessibility spot-check (tap targets ≥44px, screen-reader labels on key controls) — flagged as a gap with no audit evidence

## Stage 6 — Roll out by track

- [ ] Internal Testing → Closed Testing → Open Testing → Production, resolving policy feedback at each gate
- [ ] Staged rollout at Production (10% → 50% → 100%) with crash/ANR monitoring; halt and re-promote the previous AAB on regression (Play App Signing allows safe re-uploads)

## What blocks *any* Play track today

From the above, the items with no code-level fix available — i.e. genuinely blocking regardless of further engineering work — are: **Stage 2's legal content/counsel review**, and the **Console-only unknowns** (App Check, rules deployment confirmation, SHA-1 fingerprint registration, Data Safety form). Everything else in Stage 0–1 is verified done in code.
