# Vaelor — Capacitor Migration: Phased Execution Plan

> Implementation blueprint for the approved Capacitor strategy
> (`docs/android/android-packaging-architecture.md`). **No code is implemented here.**
> Each milestone is its own branch → PR → merge, independently reviewable and reversible.
>
> **Operating model:** Every milestone branches off `main`, lands behind a green
> `npm run lint` + `npm run build`, and is **additive** — the Vercel web app keeps
> shipping the same `dist/` throughout, so any milestone can be reverted with zero web
> impact. The only milestone that edits shared web code is **M5 (native auth)**, and it
> does so behind a `Capacitor.isNativePlatform()` branch so the web path never breaks.

---

## Milestones

### M1 — Capacitor core install & configuration
- **Objective:** Add Capacitor to the repo and configure it against the existing Vite build. No `android/` yet.
- **Files Expected:** `capacitor.config.ts` (new); `package.json` (deps + scripts); `package-lock.json`.
- **Repository Changes:** add `@capacitor/core`, `@capacitor/cli` (dev); `capacitor.config.ts` with `appId: "com.vaelor.app"`, `appName: "Vaelor"`, `webDir: "dist"`, `android.androidScheme: "https"`; add scripts `build:android`, `cap:sync`; fix `package.json` `name → vaelor`, `version → 0.2.0` (packaging is pre-1.0 — see Versioning note in M12).
- **Dependencies:** none (first milestone).
- **Estimated Risk:** Low.
- **Rollback Strategy:** revert the merge; deletes config + deps only; web untouched.
- **Validation Steps:** `npm install`; `npm run build`; `npx cap --version`; `npx cap sync` is a no-op (no platforms yet) but config resolves.
- **Exit Criteria:** Capacitor CLI resolves config; lint + build green.
- **Blocking Issues:** none.
- **Estimated Duration:** 0.5 day.
- **Commit Name:** `feat(android): add capacitor core + config`
- **Branch Name:** `feat/android-capacitor-core`

### M2 — Android project generation
- **Objective:** Generate the native `android/` Gradle project and confirm the existing SPA loads in the WebView shell.
- **Files Expected:** `android/**` (Gradle project, `MainActivity`, manifest, default resources); `.gitignore` updates.
- **Repository Changes:** add `@capacitor/android`; `npx cap add android`; `npx cap sync android`; `.gitignore`: ignore `android/build/`, `android/app/build/`, `android/.gradle/`, `android/local.properties`, `*.jks`/`*.keystore`, `keystore.properties`, `android/app/google-services.json`.
- **Dependencies:** M1.
- **Estimated Risk:** Low–Medium (first device run).
- **Rollback Strategy:** revert merge → delete `android/` + dep; web untouched.
- **Validation Steps:** `npm run build && npx cap sync android`; open in Android Studio; run on emulator + 1 physical device; app launches and renders the dashboard; basic navigation works.
- **Exit Criteria:** SPA loads and is navigable inside the native shell on a real device.
- **Blocking Issues:** asset paths under `https://localhost` scheme — if any absolute-path asset 404s, set Vite `base: "./"` and re-sync.
- **Estimated Duration:** 0.5–1 day.
- **Commit Name:** `feat(android): generate native android project`
- **Branch Name:** `feat/android-project`
- **➤ Go/No-Go GNG-1 here.**

### M3 — App identity, icons & splash (branding)
- **Objective:** Brand the shell — app label, adaptive icons, OLED splash. Can run in parallel with M4+.
- **Files Expected:** `android/app/src/main/res/mipmap-*`, `mipmap-anydpi-v26/*`, `values/strings.xml`, `values/colors.xml`, `values-v31/styles.xml`, `drawable/splash.xml`; `capacitor.config.ts` (SplashScreen plugin).
- **Repository Changes:** add `@capacitor/splash-screen`, `@capacitor/status-bar`; adaptive icon (transparent foreground mark + `#000000` background + monochrome); Android-12 SplashScreen on `#000000`; `app_name = "Vaelor"`.
- **Dependencies:** M2.
- **Estimated Risk:** Low.
- **Rollback Strategy:** revert merge → default icons/splash return; functionally inert.
- **Validation Steps:** build + run; verify launcher icon (incl. themed icon on Android 13), splash background = OLED black, status bar dark, label "Vaelor".
- **Exit Criteria:** branded icon + splash on a real device, no white flash.
- **Blocking Issues:** need a transparent-foreground export of the logo (`public/vaelor-logo.png` may be opaque).
- **Estimated Duration:** 1 day.
- **Commit Name:** `feat(android): adaptive icons + OLED splash`
- **Branch Name:** `feat/android-branding`

### M4 — Firebase native integration (Firestore in the shell)
- **Objective:** Wire Firebase into the native build so Firestore reads/writes work inside the WebView (auth still web-popup at this stage; expected to fail on device until M5).
- **Files Expected:** `android/app/google-services.json` (gitignored/CI-injected); `android/build.gradle` + `android/app/build.gradle` (google-services plugin, Firebase BoM); `gradle.properties`.
- **Repository Changes:** register the Android app in the Firebase project (OPS); apply `com.google.gms.google-services`; add Firebase Android BoM.
- **Dependencies:** M2.
- **Estimated Risk:** Medium (Gradle + Firebase config).
- **Rollback Strategy:** revert merge → removes gradle plugin + config; web Firestore unaffected.
- **Validation Steps:** build succeeds with google-services; on device, Firestore read/write works for an already-authenticated session (e.g. via a temporary test path or web-authenticated token); confirm `projectId` matches.
- **Exit Criteria:** Firestore operations succeed from the native shell.
- **Blocking Issues:** `google-services.json` must match `applicationId com.vaelor.app`; SHA-1/SHA-256 fingerprints registered (also needed by M5).
- **Estimated Duration:** 1 day.
- **Commit Name:** `feat(android): firebase native integration`
- **Branch Name:** `feat/android-firebase`

### M5 — Native Google Authentication (critical)
- **Objective:** Replace `signInWithPopup` on native with native Google Sign-In; keep web popup unchanged.
- **Files Expected:** `src/utils/firebase.ts` (platform-branched sign-in); a small auth helper; `android/app/build.gradle` (auth plugin); `capacitor.config.ts`.
- **Repository Changes:** add `@capacitor-firebase/authentication`; introduce one sign-in entry point — `Capacitor.isNativePlatform()` → `FirebaseAuthentication.signInWithGoogle()` → `signInWithCredential(GoogleAuthProvider.credential(idToken))`; web path stays `signInWithPopup`.
- **Dependencies:** M4 (and SHA fingerprints registered).
- **Estimated Risk:** **High** — the single riskiest step (the `signInWithPopup`-in-WebView incompatibility this whole plan accounts for).
- **Rollback Strategy:** revert merge → web keeps popup (never changed); native simply loses sign-in again. Because the change is platform-guarded, **web is never broken**.
- **Validation Steps:** native: tap sign-in → Google account chooser → returns to app authenticated → `users/{uid}` syncs; web: popup still works; sign-out works; token persists across relaunch.
- **Exit Criteria:** Google sign-in works **natively on device** and **still works on web**; Firestore syncs post-login.
- **Blocking Issues:** OAuth client + SHA-1/256 in Firebase/Google Cloud; web client ID wired to the native plugin.
- **Estimated Duration:** 2–3 days.
- **Commit Name:** `feat(android): native google sign-in (web popup preserved)`
- **Branch Name:** `feat/android-native-auth`
- **➤ Go/No-Go GNG-2 here (decisive).**

### M6 — Camera permission & runtime
- **Objective:** Ensure camera works in the WebView for barcode scanning.
- **Files Expected:** `android/app/src/main/AndroidManifest.xml` (CAMERA permission + optional `uses-feature`); possibly `capacitor.config.ts`.
- **Repository Changes:** declare `android.permission.CAMERA`; ensure runtime permission prompt fires; keep `getUserMedia` path (no native camera plugin required yet).
- **Dependencies:** M2.
- **Estimated Risk:** Low–Medium.
- **Rollback Strategy:** revert merge → manifest permission removed; web camera unaffected.
- **Validation Steps:** open scanner → OS permission prompt → grant → live feed; deny → existing "Camera permission denied" error shows; app stays usable.
- **Exit Criteria:** camera opens on device after grant; denial handled gracefully.
- **Blocking Issues:** WebView `getUserMedia` requires the manifest permission + a permission-request bridge.
- **Estimated Duration:** 0.5 day.
- **Commit Name:** `feat(android): camera permission + runtime`
- **Branch Name:** `feat/android-camera`

### M7 — Barcode scanning validation
- **Objective:** Validate end-to-end barcode → OpenFoodFacts → nutrition inside the shell; decide whether to keep `html5-qrcode` or upgrade to native ML Kit.
- **Files Expected:** likely **none** (validation-only) if `html5-qrcode` passes; otherwise `@capacitor-mlkit/barcode-scanning` integration in `ProgressScreen.tsx` (separate sub-decision).
- **Repository Changes:** none if web scanner passes; document the decision either way.
- **Dependencies:** M6.
- **Estimated Risk:** Medium (WebView decode reliability varies by device).
- **Rollback Strategy:** validation milestone — nothing to roll back unless ML Kit is added (then revert that merge; `html5-qrcode` remains).
- **Validation Steps:** scan real EAN-13/UPC-A on ≥2 devices; verify L1/L2 cache hits; OpenFoodFacts fetch + 8s abort; "not found" path.
- **Exit Criteria:** reliable scans on target devices; nutrition fills; cache works. Documented keep-vs-ML-Kit decision.
- **Blocking Issues:** if WebView decode is unreliable on low-end devices → ML Kit upgrade becomes a follow-up sub-milestone.
- **Estimated Duration:** 1 day.
- **Commit Name:** `test(android): validate barcode scanning` (or `feat(android): native mlkit barcode` if upgraded)
- **Branch Name:** `feat/android-barcode`

### M8 — Offline validation
- **Objective:** Confirm offline behaviour (local-first logging, sync on reconnect) holds in the native shell.
- **Files Expected:** none (validation-only) unless a gap is found.
- **Repository Changes:** none expected; if needed, add `@capacitor/preferences` as a hardening follow-up (out of scope unless a defect appears).
- **Dependencies:** M2 (M5 for the synced-account case).
- **Estimated Risk:** Low.
- **Rollback Strategy:** validation-only.
- **Validation Steps:** airplane mode → log food/sleep/weight → persists locally → reconnect → merges to Firestore without duplication; kill/relaunch retains state.
- **Exit Criteria:** offline logging + reconnect sync verified on device.
- **Blocking Issues:** none expected (no persistent Firestore cache by design; localStorage works in WebView).
- **Estimated Duration:** 0.5 day.
- **Commit Name:** `test(android): validate offline behaviour`
- **Branch Name:** `feat/android-offline`
- **➤ Go/No-Go GNG-3 here (all core flows on device).**

### M9 — Release signing & Play App Signing
- **Objective:** Configure release signing and produce a signed AAB.
- **Files Expected:** `android/app/build.gradle` (`signingConfigs.release`); `android/keystore.properties` (gitignored); upload keystore (NOT committed).
- **Repository Changes:** wire `signingConfigs` from `keystore.properties`; document `keytool` generation; enroll in Play App Signing.
- **Dependencies:** M2 (independent of M5–M8 mechanically, but a release should follow GNG-3).
- **Estimated Risk:** Medium (keystore loss is high-impact).
- **Rollback Strategy:** revert merge → debug-only builds; keystore retained out-of-repo.
- **Validation Steps:** `./gradlew bundleRelease` produces a signed `.aab`; verify signature; install via bundletool on device.
- **Exit Criteria:** reproducible signed AAB builds locally.
- **Blocking Issues:** keystore + passwords must be backed up (password manager); never committed.
- **Estimated Duration:** 1 day.
- **Commit Name:** `build(android): release signing config`
- **Branch Name:** `feat/android-signing`

### M10 — Internal Testing track
- **Objective:** Upload the signed AAB to Play **Internal Testing** and validate install-from-Play.
- **Files Expected:** none in repo (Play Console + assets are OPS); optional `fastlane/` if automating now.
- **Repository Changes:** none (or CI prep if M11 folded in).
- **Dependencies:** M9; **and** Play Console app created + minimal Data Safety draft.
- **Estimated Risk:** Medium (first Play submission; policy form).
- **Rollback Strategy:** unpublish the internal release; no repo impact.
- **Validation Steps:** upload AAB; add internal testers; install from Play; run `docs/release/qa-checklist.md`; native sign-in works from a Play-installed build.
- **Exit Criteria:** Play-installed build passes the QA checklist on ≥2 devices.
- **Blocking Issues:** target SDK = current Play minimum; package name/versionCode set; google-services SHA includes the Play App Signing key.
- **Estimated Duration:** 1–2 days.
- **Commit Name:** `chore(android): internal testing release notes` (mostly OPS)
- **Branch Name:** `chore/android-internal-testing`
- **➤ Go/No-Go GNG-4 here.**

### M11 — CI/CD pipeline (optional, recommended)
- **Objective:** Automate AAB build + upload.
- **Files Expected:** `.github/workflows/android-release.yml`; `fastlane/` (optional).
- **Repository Changes:** GitHub Actions (JDK 17, Android SDK, decode keystore + `google-services.json` from encrypted secrets, `./gradlew bundleRelease`, upload via Gradle Play Publisher / fastlane supply).
- **Dependencies:** M9.
- **Estimated Risk:** Medium.
- **Rollback Strategy:** revert workflow; local signed builds (M9) remain the fallback.
- **Validation Steps:** CI produces an AAB matching a local build; uploads to Internal track.
- **Exit Criteria:** push-button (or push-triggered) AAB to Internal.
- **Blocking Issues:** secrets management for keystore + service-account JSON.
- **Estimated Duration:** 1–2 days.
- **Commit Name:** `ci(android): automated aab build + play upload`
- **Branch Name:** `ci/android-release-pipeline`

### M12 — Production AAB + staged rollout
- **Objective:** Promote through Closed/Open to a Production AAB with staged rollout.
- **Files Expected:** none in repo (Console-driven); `versionCode`/`versionName` bumps.
- **Repository Changes:** version bumps only (`0.2.0` line). **Versioning:** the Android packaging effort ships as **v0.2.0**; **`1.0.0` is reserved for the compliance-complete public launch** (semantic versioning adopted before public release). The packaging milestone is explicitly *not* the public 1.0.
- **Dependencies:** M10 (+ M11 if used) **AND the parallel Compliance-UI milestone** (Terms/consent/age + published legal + Data Safety + deletion URL — see below).
- **Estimated Risk:** Medium (policy review).
- **Rollback Strategy:** halt staged rollout; re-promote previous AAB (Play App Signing enables re-upload).
- **Validation Steps:** full Play compliance green; staged rollout 10%→50%→100% with crash/ANR monitoring.
- **Exit Criteria:** live on Production at 100% with no crash-rate regression.
- **Blocking Issues:** **Production is blocked by the Compliance-UI milestone, not just packaging.**
- **Estimated Duration:** gated; 1 day of work + rollout/monitoring window.
- **Commit Name:** `release(android): android packaging release v0.2.0`
- **Branch Name:** `release/android-v0.2.0`
- **➤ Go/No-Go GNG-5 here (final).**

---

## Critical Path

```
M1 → M2 → M4 → M5 → M9 → M10 → M12
```
M5 (native auth) is the highest-risk node and the gate for everything user-facing. M3,
M6, M7, M8 are parallelizable once M2 (and M4 for synced cases) is in. M11 is optional
and parallel after M9. **M12 also depends on the separate Compliance-UI milestone.**

## Dependency Graph

```
M1 (capacitor core)
 └─ M2 (android project)  ──► GNG-1
     ├─ M3 (branding)               [parallel]
     ├─ M4 (firebase native)
     │    └─ M5 (native auth) ──► GNG-2   [CRITICAL]
     ├─ M6 (camera)
     │    └─ M7 (barcode validation)
     └─ M8 (offline validation)
                 (M5+M6+M7+M8) ──► GNG-3
M9 (signing)  [needs M2; release after GNG-3]
 ├─ M10 (internal testing) ──► GNG-4
 └─ M11 (CI/CD) [optional, parallel]
                 M10  +  [Compliance-UI milestone] ──► M12 (production) ──► GNG-5
```

## Milestone Timeline (indicative, solo founder)

| Week | Milestones |
|---|---|
| 1 | M1, M2 (GNG-1), M4, start M5 |
| 2 | finish M5 (GNG-2), M3, M6, M7, M8 (GNG-3) |
| 3 | M9, M10 (GNG-4), optional M11 |
| 4+ | Compliance-UI milestone wrap → M12 staged rollout (GNG-5) |

Rough total packaging effort ≈ **8–12 working days**, plus the parallel Compliance-UI
milestone and Play review windows.

## Go/No-Go checkpoints

- **GNG-1 (after M2):** Does the SPA load and navigate in the native shell on a real device? *No → fix asset/scheme issues before proceeding.*
- **GNG-2 (after M5):** Does native Google sign-in work AND web popup still work, with Firestore sync? *No → this is the make-or-break; resolve OAuth/SHA/plugin before any further investment.*
- **GNG-3 (after M8):** Do auth + camera + barcode + offline + sync all pass on ≥2 devices? *No → fix before signing.*
- **GNG-4 (after M10):** Does a Play-installed Internal build pass the full QA checklist? *No → iterate before public tracks.*
- **GNG-5 (before M12):** Is Play compliance fully green — Data Safety, Privacy URL, account-deletion, Terms/consent/age UI, content rating? *No → Production stays blocked (packaging readiness ≠ policy readiness).*

## Cross-milestone note

Android packaging makes Vaelor **uploadable**; it does **not** by itself make it
**publishable to Production**. The Compliance-UI milestone (in-app Terms acceptance,
health-data consent, age gate, published legal URLs, Data Safety, deletion path — see
`docs/release/launch-checklist.md` and `play-store-checklist.md`) runs in parallel and
**both must be green at GNG-5**. Internal/Closed testing can proceed on packaging alone.
