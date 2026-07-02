# Vaelor — Android Release Signing & Play App Signing

How to produce a signed, uploadable Vaelor AAB and keep Google Sign-In working
in production. Applies to closed testing and public release.

## 1. Generate your upload keystore (one time)

```
keytool -genkeypair -v \
  -keystore vaelor-upload.jks \
  -keyalg RSA -keysize 2048 -validity 10000 \
  -alias vaelor-upload
```

- Choose a strong password; store it in a password manager.
- **Back up `vaelor-upload.jks`.** If lost, you must request an upload-key reset
  from Google Play support (only possible because Play App Signing holds the real
  app signing key — see §4).
- Never commit the keystore or its password. `*.jks` and `keystore.properties`
  are gitignored.

## 2. Wire credentials (one time)

Copy `android/keystore.properties.example` → `android/keystore.properties` and
fill in `storeFile`, `storePassword`, `keyAlias`, `keyPassword`.

`android/app/build.gradle` loads this file and applies it to the `release`
signing config. If the file is absent, release builds fall back to **debug**
signing (so a fresh clone / CI still assembles) — a debug-signed build is **not**
uploadable to Play; you must have `keystore.properties` present to ship.

## 3. Build the release bundle

```
# from repo root
npm run build
npx cap sync android
cd android
./gradlew :app:bundleRelease      # -> android/app/build/outputs/bundle/release/app-release.aab
```

Play requires an **AAB** (`bundleRelease`), not an APK. Verify it's signed with
your upload key:
```
jarsigner -verify -verbose -certs app-release.aab
```

## 4. Play App Signing + Firebase SHA-1 (CRITICAL for Google Sign-In)

Vaelor's **only** auth is native Google Sign-In, which authenticates by
package name + app signing SHA-1. With Play App Signing, Google **re-signs** your
app with a key different from your upload key, so **two** certificates are in play:

| Certificate | Where to find its SHA-1 |
|---|---|
| **Upload key** | `keytool -list -v -keystore vaelor-upload.jks -alias vaelor-upload` |
| **Play App Signing key** | Play Console → your app → Setup → App integrity → App signing |

**Both SHA-1 fingerprints must be registered** on the Firebase Android app
(`com.vaelor.app`), then re-download `google-services.json`:

1. Firebase Console → Project Settings → your Android app → **Add fingerprint**
   → add the upload-key SHA-1 **and** the Play App Signing SHA-1.
2. Download the updated `google-services.json` → replace `android/app/google-services.json`.
3. `npx cap sync android` and rebuild.

If this is skipped, testers on the Play build get `DEVELOPER_ERROR` (code 10) at
sign-in and **cannot log in**, even though it works on your debug device. The
existing `google-services.json` currently only carries the **debug** SHA-1.

## 5. Checklist before uploading a closed-testing build

- [ ] `keystore.properties` present and correct
- [ ] `bundleRelease` produces a signed `app-release.aab`
- [ ] Upload-key SHA-1 **and** Play App Signing SHA-1 both in Firebase
- [ ] `google-services.json` re-downloaded after adding fingerprints, then `cap sync`
- [ ] Signed build installs and Google Sign-In succeeds for a **second** account
