# Vaelor — Release Readiness Assessment

> Verification + release-readiness audit for the first Google Play release. Evidence
> from the repository only. Verified against branch `chore/production-readiness-legal`
> (HEAD `1e08ac3`). Validation at audit time: `npm run lint` clean, `npm run build` success.

## TL;DR

**Vaelor is a deployable web SPA, but it is NOT releasable to Google Play yet.**
The single decisive blocker: **there is no Android artifact and no PWA manifest** —
nothing can be uploaded to the Play Console. Secondary blockers: no in-app Terms /
consent / age UI, legal docs unpublished, and the cleanup branch is not merged to `main`.

## Phase 1 — Previous milestone verification

| Item | State |
|---|---|
| `src/utils/subscription.ts` present, tier model in use | ✅ Confirmed |
| `recoveryMetrics` removed from `firestore.rules` | ✅ Confirmed (0 occurrences) |
| `searchAnalytics` anonymous (no userId) | ✅ Confirmed |
| AI/Gemini messaging removed (`metadata.json`, strings) | ✅ Confirmed |
| `firebase-blueprint.json` matches real schema | ✅ Confirmed |
| Legal/security docs present under `/docs` | ✅ Confirmed |
| Lint + build | ✅ Clean / success — no regressions |
| **Merged to `main`?** | ❌ **No — still on branch `chore/production-readiness-legal`** |

No regressions. Previous work is correct and left unmodified.

## Phase 2 — Release readiness matrix

| Category | Status | Evidence / note |
|---|---|---|
| Authentication | READY | Google Sign-In, persistence, fallbacks, error capture (`firebase.ts`) |
| Firestore | READY | Owner-scoped CRUD, offline safeguards |
| Security Rules | PARTIAL | Correct & consistent, but **not deployed to prod** and not on `main` |
| Error Handling | READY | `ErrorBoundary`, `ScreenErrorBoundary`, `handleFirestoreError`, defensive IO |
| Offline Behaviour | READY | Local-first, `navigator.onLine` guards, localStorage fallback |
| Performance | PARTIAL | Works; single ~1.28 MB JS chunk (>500 kB warning); only scanner is lazy |
| Accessibility | PARTIAL | No a11y audit evidence; custom dark controls — needs review |
| Responsive UI | READY | Mobile-first, `LuxuryDeviceShell`, viewport meta |
| Navigation | READY | `react-router-dom` v7 routes |
| Loading States | READY | `AnalysisScreen` stages, lazy scanner, lookup spinners |
| Empty States | READY | Calibration/locked + no-data handling in engine |
| Error States | READY | authError, cameraError, productNotFound, timeouts, sync errors |
| Input Validation | READY | `clean*` bounds (weight 20–500, sleep 30–960m), template validation |
| Local Storage | READY | `safeSetItem` quota-safe, tombstones, cleared on logout/erase |
| Caching | READY | L1/L2 barcode cache, recent foods, merge logic |
| Logging | PARTIAL | Verbose `console.*` shipped to prod; gate behind DEV |
| Anonymous Analytics | READY | `searchAnalytics` anonymized |
| Privacy Compliance | PARTIAL | Inventory done; **policy not published or linked in-app** |
| Medical Disclaimer | PARTIAL | Drafted; **not surfaced in onboarding/app** |
| Terms Acceptance | BLOCKED | **No acceptance UI anywhere** |
| Consent Flow | BLOCKED | **No health/sensitive-data consent step** |
| Age Verification | BLOCKED | Age collected but **no gate/affirmation** |
| Subscription Readiness | READY | v1 free; tier model accurate (`free`) |
| Play Billing Readiness | N/A (v1) | No paid product; architecture prepared for future |
| Firebase Configuration | PARTIAL | Functional; App Check off, key unrestricted, region unconfirmed |
| Secrets Management | PARTIAL | Web keys committed (public by design) but unrestricted; no real secret leaked |
| Build Configuration | PARTIAL | Vite build ok; pkg `name: react-example`, `version: 0.0.0` |
| Release Configuration | BLOCKED | No versioning, no Android release/signing config |
| Play Integrity | BLOCKED | No Android project to host it |
| Firebase App Check | PARTIAL | Not initialized in client; recommended pre-launch |
| Backup Strategy | PARTIAL | No Firestore scheduled exports (OPS/console) |
| Account Deletion | PARTIAL | In-app data reset; full account deletion via grievance email (not in-app) |
| Data Export | PARTIAL | No in-app portability export; provide on request |
| Barcode Scanner | READY | Lazy `html5-qrcode`, abort/timeout, camera error handling |
| OpenFoodFacts | READY | 8s timeout, abort, cache, defensive parse + range checks |
| Permissions | PARTIAL | Camera at runtime (web); no Android manifest perms |
| Manifest | BLOCKED | **No Android manifest AND no PWA web manifest** |
| Adaptive Icons | BLOCKED | Single PNG only; no adaptive icon set / mipmaps |
| Splash Screen | BLOCKED | No Android splash; only `theme-color` meta |
| Versioning | BLOCKED | `0.0.0`; no versionCode/versionName |
| Package Name | BLOCKED | npm `react-example`; no Android applicationId |
| App Name | PARTIAL | Title/metadata say "Vaelor"; no Android label |
| Play Store Assets | N/A (repo) | Console-side; feature graphic/screenshots/icon required, none in repo |
| Future AI placeholders | READY | Correctly absent from user-facing surfaces |
| Future Health Connect placeholders | N/A | Correctly absent |

## Headline blockers (must clear before any Play track)

1. **No Android artifact / no PWA manifest** — cannot upload an AAB. Decide TWA (Bubblewrap, requires re-adding a PWA manifest + Digital Asset Links) vs. Capacitor (wraps the SPA directly). This is the next milestone.
2. **No in-app Terms acceptance, consent, or age gate** — Play User Data + Health policies and DPDP require these.
3. **Legal documents unpublished** — privacy policy URL is mandatory for the Play listing and Data Safety form.
4. **Cleanup branch not merged to `main`.**
