# Vaelor — Android Packaging Architecture (Design Blueprint)

> Engineering design document for the Android packaging milestone. **No code is
> implemented here.** This is the decision record + migration plan the milestone will
> execute against.
>
> **Baseline (from the repo):** React 19 + Vite 6 + TypeScript SPA; Firebase Auth
> (**`signInWithPopup`** Google only — confirmed `src/utils/firebase.ts:529`) + Firestore
> web SDK; `html5-qrcode` barcode scanning via `getUserMedia`; OpenFoodFacts `fetch`;
> localStorage persistence; deterministic engine (no AI); subscription tier model
> scaffolded (`free|trial|premium`, `src/utils/subscription.ts`) for future Play Billing
> → RevenueCat; PWA was deliberately removed (`public/sw.js` tombstone); deployed on
> Vercel; **no backend / no Cloud Functions**.

---

## 1. Decision factors specific to Vaelor

Three roadmap items decide everything: **RevenueCat-backed Play Billing**, **Health
Connect**, and **future AI / camera meal scanning**. All three need a **native Android
runtime** (a bridge to platform APIs). A pure web shell cannot reach them. This is the
hinge of the whole evaluation.

Two existing facts add weight:
- **`signInWithPopup`** does **not** work inside an Android System WebView. Any WebView
  approach must change the auth flow to native Google Sign-In (`signInWithCredential`).
  A full-Chrome shell (TWA) keeps popup working.
- **The PWA was intentionally removed** for stale-cache reasons. Any TWA path must
  re-introduce a service worker + web manifest — re-opening the problem that was killed.

---

## 2. Approach comparison

Legend: ✅ strong · 🟡 workable/with effort · ❌ blocked or a dead-end for the roadmap.

| Dimension | Capacitor | TWA / Bubblewrap | React Native | Flutter | Native wrapper |
|---|---|---|---|---|---|
| **Architecture** | Native Gradle app hosting a WebView that loads bundled `dist/`; JS↔native via plugins. Existing app runs unchanged | Thin app launching the live URL in full Chrome (Custom Tab), verified by Digital Asset Links; needs an installable PWA | Full UI rewrite in RN; reuse TS logic only | Full rewrite in Dart; **nothing reusable** (different language) | Hand-rolled WebView+bridge, or fully native rewrite |
| **Dev effort** | 🟡 Low–Moderate (wrap `dist/`; fix auth; icons/splash) ~1–2 wk | ✅ Lowest *if a PWA existed* — but must re-add manifest+SW+assetlinks | ❌ Very high (rewrite all screens) — months | ❌ Highest (rewrite UI **and** port engine to Dart) | 🟡 Moderate (custom) but you rebuild Capacitor badly |
| **Maintainability** | ✅ One web codebase; mature Ionic ecosystem; shell rarely changes | 🟡 Simple shell but couples Play to live web + re-adds removed SW | 🟡 Separate codebase diverges from web | ❌ Third language/stack; engine duplicated | ❌ Bespoke glue, no ecosystem |
| **Performance** | ✅ Good for analytics/forms/charts (modern WebView) | ✅ Excellent (full Chrome) | ✅ Excellent native | ✅ Excellent native | WebView=Capacitor / native=RN |
| **Play Billing** | ✅ Native via plugins | 🟡 Digital Goods + Payment Request only (Chrome 88+, constrained) | ✅ First-class | ✅ First-class | 🟡 Hand-bridged |
| **RevenueCat** | ✅ Official `@revenuecat/purchases-capacitor` (native Play Billing) | ❌ **No Play Billing via TWA** — only RC Web Billing/Stripe | ✅ Flagship support | ✅ `purchases_flutter` | 🟡 Hand-bridged |
| **Health Connect** | ✅ Via plugin (community or thin custom) | ❌ No native access | ✅ `react-native-health-connect` | ✅ `health` / health_connect | 🟡 Hand-bridged |
| **Camera** | ✅ `@capacitor/camera` or keep `getUserMedia` | ✅ full-Chrome `getUserMedia` | ✅ vision-camera | ✅ camera plugin | 🟡 |
| **Barcode scanning** | ✅ Keep `html5-qrcode`, or upgrade to native `@capacitor-mlkit/barcode-scanning` (faster, offline) | ✅ `html5-qrcode` works | ✅ ML Kit | ✅ mobile_scanner | 🟡 |
| **Firebase** | ✅ Firestore web SDK works; Auth via `@capacitor-firebase/authentication` (one change) | ✅ popup + web SDK work as-is (best case) | ✅ `@react-native-firebase` | ✅ FlutterFire | 🟡 |
| **Offline** | ✅ existing localStorage; can add native storage | 🟡 tied to PWA SW caching (the thing you removed) | ✅ MMKV/AsyncStorage | ✅ | 🟡 |
| **Future AI** | ✅ native ML Kit / on-device via plugin, or cloud | ❌ web-only; no native ML | ✅ native | ✅ native | 🟡 |

### Why each non-winner loses
- **TWA:** lowest effort, but a **dead-end** for the actual roadmap — no RevenueCat Play Billing, no Health Connect, no native AI — and it forces re-adding the deliberately-removed PWA. It would be **throwaway work** replaced by Capacitor the moment billing or Health Connect ships.
- **React Native / Flutter:** best native ceiling but **disproportionate** — they discard the polished existing React UI (and Flutter re-ports the deterministic engine to Dart, risking behavior drift). Not justified for an app that is forms, charts, and tracking.
- **Native wrapper:** strictly dominated — a maintained native wrapper *with a plugin ecosystem* **is** Capacitor.

---

## 3. Recommendation — **Capacitor**

Capacitor is the single recommended approach. It **preserves the entire existing
React/Vite/Firebase/UI investment**, produces a **real native Android project** (Gradle,
manifest, signing, icons, splash) for Play, and gives **first-class native plugins** for
the roadmap: RevenueCat Play Billing, Health Connect, ML Kit barcode, and native AI. The
only material migration cost is a **contained auth-flow change** (popup → native Google
Sign-In). It is the lowest-effort path that does **not** become throwaway work.

---

## 4. Migration plan

### 4.1 Repository changes
- **Dependencies (packaging):** `@capacitor/core`, `@capacitor/cli` (dev), `@capacitor/android`, `@capacitor/app`, `@capacitor/splash-screen`, `@capacitor/status-bar`.
- **Dependencies (auth fix):** `@capacitor-firebase/authentication` (native Google Sign-In) + the Firebase Android BoM it requires.
- **Deferred (future milestones, do not add now):** `@revenuecat/purchases-capacitor`, `@capacitor-mlkit/barcode-scanning`, a Health Connect plugin.
- **`capacitor.config.ts`** (repo root): `appId: "com.vaelor.app"`, `appName: "Vaelor"`, `webDir: "dist"`, `android.androidScheme: "https"`, splash config; a dev-only `server.url` for live-reload.
- **`package.json`:** fix `name` → `vaelor`, `version` → `1.0.0`; add scripts `build:android` (`vite build && cap sync android`), `cap:open` (`cap open android`).
- **Vite:** verify asset paths load under the Capacitor `https://localhost` scheme; set `base: "./"` if any absolute-path asset fails (test first).
- **Auth abstraction:** introduce a single sign-in function that branches on `Capacitor.isNativePlatform()` — web keeps `signInWithPopup`; native uses `FirebaseAuthentication.signInWithGoogle()` → `signInWithCredential(GoogleAuthProvider.credential(idToken))`. Firestore web SDK is unchanged on both.
- **`.gitignore`:** track `android/`; ignore `android/build/`, `android/.gradle/`, `android/app/build/`, `android/local.properties`, `keystore.properties`, `*.keystore`/`*.jks`, `android/app/google-services.json` (provide via CI secret).

### 4.2 Directory structure (added)
```
/capacitor.config.ts
/android/
  build.gradle                 (project: AGP, repos)
  settings.gradle
  gradle.properties            (JDK 17, AndroidX, Jetifier)
  gradlew / gradlew.bat / gradle/wrapper/
  keystore.properties          (gitignored)
  app/
    build.gradle               (applicationId, sdks, signingConfigs, google-services)
    google-services.json       (gitignored / CI-injected)
    proguard-rules.pro
    src/main/
      AndroidManifest.xml
      java/com/vaelor/app/MainActivity.java   (extends BridgeActivity)
      res/
        mipmap-anydpi-v26/ic_launcher.xml (+ _round, monochrome)
        mipmap-*/ic_launcher_foreground/background
        values/{strings.xml, styles.xml, colors.xml}
        values-v31/styles.xml   (Android 12+ splash)
        drawable/splash.xml
/docs/android/android-packaging-architecture.md   (this file)
```

### 4.3 Native Android files (key contents)
- **`AndroidManifest.xml`:** `applicationId` via Gradle; `<uses-permission android:name="android.permission.CAMERA"/>` + `<uses-feature android:name="android.hardware.camera" android:required="false"/>`; `INTERNET`; `MainActivity` as launcher; app label `@string/app_name`; **no** Health Connect entries yet.
- **`strings.xml`:** `app_name = "Vaelor"`.
- **`styles.xml` / `values-v31`:** OLED-black splash background `#000000`, splash icon = Vaelor logo; dark status bar.
- **`MainActivity`:** standard Capacitor `BridgeActivity`.

### 4.4 Build system / Gradle
- **AGP** current stable; **Gradle wrapper** matching; **JDK 17**.
- **`compileSdk`/`targetSdk` = 35** (Android 15 — current Play requirement for new apps; re-verify the live minimum at build time).
- **`minSdk` = 24** (Android 7) for reach. **Note:** Health Connect (future) requires API 26+; revisit minSdk when that milestone lands.
- Apply **`com.google.gms.google-services`** plugin for Firebase.
- `versionCode` = monotonic integer (CI build number); `versionName` = `package.json` version.

### 4.5 Signing
- Generate an **upload keystore**:
  `keytool -genkeypair -v -keystore vaelor-upload.jks -alias vaelor -keyalg RSA -keysize 2048 -validity 9125`
- Reference it via **`keystore.properties`** (gitignored), wired into `signingConfigs.release` in `app/build.gradle`.
- **Enroll in Play App Signing** (Google holds the app signing key; you keep only the upload key — losing the upload key is recoverable via Play support; **back up the keystore + passwords in a password manager**).

### 4.6 Icons
- **Adaptive icon**: `foreground` = transparent Vaelor mark within the 66dp safe zone; `background` = solid OLED black / brand; `monochrome` for Android 13 themed icons.
- Generate densities via Android Studio **Image Asset Studio** from a transparent source (note: `public/vaelor-logo.png` may need a transparent-foreground export).
- Provide the **512×512** Play listing icon separately (OPS).

### 4.7 Splash screen
- **Android 12+ SplashScreen API** (`values-v31/styles.xml`): `windowSplashScreenBackground = #000000`, icon = logo.
- **`@capacitor/splash-screen`** config: `backgroundColor: "#000000"`, short `launchShowDuration`, hide on app ready — matches the existing OLED-first identity.

### 4.8 Play Billing preparation (scaffold only — future milestone)
- Use **`@revenuecat/purchases-capacitor`**; define products + a `premium` entitlement in Play Console + RevenueCat.
- Entitlement truth flows **RevenueCat → Firestore `users/{uid}`** (`subscriptionTier`, `entitlementSource`, trial dates) and is read by the existing **`resolveEffectiveTier()`** in `src/utils/subscription.ts`. No UI/data-model rework needed — the model already exists.
- **Architectural flag:** secure entitlement sync needs a **trusted writer** (RevenueCat webhook → a Firebase Cloud Function, or RevenueCat's Firebase integration). This introduces a **serverless function**, a deviation from the current "no backend" principle — a decision for the billing milestone, **not** the packaging milestone. Entitlement fields must never be client-writable (matches `threat-model.md` T7).

### 4.9 Health Connect preparation (scaffold only — future milestone)
- Will require: `minSdk` ≥ 26, Health Connect permissions + the **Play Console Health Connect declaration**, a Capacitor plugin bridging `androidx.health.connect`, a **new explicit consent** flow, and updates to `data-flow.md` / `threat-model.md` / Privacy Policy. **Do not add manifest entries now** (declaring unused Health Connect permissions triggers Play review questions).

### 4.10 Deployment pipeline
- **Local:** `npm run build:android` → `cap open android` → Android Studio → **Build → Generate Signed Bundle (AAB)** → upload to a Play track.
- **CI (recommended):** GitHub Actions — checkout, JDK 17, Android SDK, inject `google-services.json` + keystore from **encrypted secrets**, `./gradlew bundleRelease`, upload via **Gradle Play Publisher** or **fastlane supply** to the Internal track.
- **Web deploy unchanged:** Vercel keeps shipping the same `dist/`; web and Android share one build. Versioning stays in sync via `package.json`.

### 4.11 Rollback strategy
- **Additive & isolated:** Capacitor lives entirely in `android/` + `capacitor.config.ts` + a guarded auth branch. The Vercel web app is untouched and remains the fallback. Reverting the packaging branch removes Android with **zero** web impact.
- **Play-level:** use **staged rollout** (10% → 50% → 100%); **halt rollout** on crash/ANR spikes; re-promote the previous AAB. Play App Signing allows safe re-uploads.

### 4.12 Risk assessment
| Risk | L | I | Mitigation |
|---|---|---|---|
| Auth flow change (popup→native) regresses sign-in | Med | High | Platform-branch; keep web popup; test native + web before release |
| WebView quirks on old/low-end devices | Med | Med | minSdk 24; test on a low-end device; modern System WebView |
| Play Billing needs a backend webhook (vs "no backend") | Med | Med | Decide in billing milestone; lock entitlement writes to trusted source |
| Keystore loss | Low | High | Play App Signing + keystore/password backup in password manager |
| Camera permission in WebView | Low | Med | Manifest CAMERA + runtime request; or native ML Kit barcode |
| OpenFoodFacts/CORS under `https://localhost` scheme | Low | Low | `androidScheme: "https"`; verify fetch in the wrapper |
| Asset paths break in WebView | Low | Med | Test; set Vite `base` if needed |
| Bundle size (~1.3 MB JS) in WebView | Low | Low | Acceptable; code-split later (post-launch) |

---

## 5. Milestone exit criteria
A signed **AAB** that installs from the Play **Internal** track, signs in with Google
**natively**, reads/writes Firestore, scans a barcode, works offline, shows the
Vaelor-branded icon + OLED splash — with the web app on Vercel **unchanged**. Billing,
Health Connect, and AsyncStorage/native-storage upgrades are explicitly **out of scope**
for this milestone and tracked in `docs/release/post-launch-roadmap.md`.
