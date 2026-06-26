# Vaelor — Launch Checklist

> Ordered path from "web SPA" to "live on Google Play". `[ENG]` = repository work,
> `[OPS]` = founder/console work, `[LEGAL]` = counsel. Nothing here adds product
> features — it packages and compliance-gates what already exists.

## Stage 0 — Land the cleanup

- [ ] [ENG] Merge `chore/production-readiness-legal` → `main` (review PR first).
- [ ] [OPS] Deploy Firestore rules to prod: `firebase deploy --only firestore:rules`; verify in Console.

## Stage 1 — Android packaging (the gating milestone)

Decide ONE wrapper:

- [ ] [ENG] **Option A — TWA (Bubblewrap):** re-introduce a proper PWA `manifest.webmanifest` (name, icons, theme, display), host `/.well-known/assetlinks.json` (Digital Asset Links), generate the project with Bubblewrap. Note: the PWA was intentionally removed (see `public/sw.js`); a controlled, minimal manifest can be re-added without re-introducing the stale-cache problem.
- [ ] [ENG] **Option B — Capacitor:** wrap the existing `dist/` SPA; no PWA needed; gives a native shell, manifest, icons, splash, and a clean path to Play Billing later.
- [ ] [ENG] Set **applicationId** (e.g. `com.vaelor.app`), **versionCode/versionName**, app label "Vaelor".
- [ ] [ENG] Add **adaptive icons** (foreground/background, all densities) + **splash screen**.
- [ ] [ENG] Declare only the **camera** permission in the Android manifest; justify in Data Safety.

## Stage 2 — In-app compliance UI (policy blockers)

- [ ] [ENG] **Terms + Privacy acceptance** gate before account creation (links to published URLs).
- [ ] [ENG] **Explicit health-data consent** step in onboarding (separate, unbundled).
- [ ] [ENG] **Age affirmation / gate** at onboarding; state minimum age in ToS.
- [ ] [ENG] Surface the **Medical Disclaimer** in onboarding and a reachable in-app link.
- [ ] [ENG] In-app links to Privacy Policy, Terms, and a **Delete Account** path (or a clearly labeled request flow).

## Stage 3 — Publish legal + security posture

- [ ] [LEGAL] Fill `[BRACKET]` values in all 6 docs; counsel review.
- [ ] [OPS] Host Privacy Policy + Terms at stable public URLs.
- [ ] [OPS] Name a real **Grievance Officer** + working email.
- [ ] [OPS] Enable **Firebase App Check** (Play Integrity provider) + **API key restrictions**.
- [ ] [OPS] Confirm **Firestore region** for the cross-border clause.

## Stage 4 — Play Console setup

- [ ] [OPS] Create app; set package name, default language, category (Health & Fitness).
- [ ] [OPS] Complete **Data Safety** form from `docs/legal/data-inventory.md`.
- [ ] [OPS] **Content rating** questionnaire (IARC).
- [ ] [OPS] **Account deletion URL** in the listing.
- [ ] [OPS] Store assets: icon (512), feature graphic (1024×500), ≥2 phone screenshots, short/long description.
- [ ] [OPS] Set **target SDK** to the current Play minimum in the Android build.

## Stage 5 — Pre-submission QA

- [ ] [QA] Run `docs/release/qa-checklist.md` on ≥2 physical devices.
- [ ] [ENG] Gate verbose `console.*` behind `import.meta.env.DEV`.
- [ ] [ENG] Set real `version` + app `name` in `package.json`.

## Stage 6 — Roll out by track

- [ ] Internal Testing → Closed Testing → Open Testing → Production, fixing policy feedback at each gate.
