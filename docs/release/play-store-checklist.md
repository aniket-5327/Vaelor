# Vaelor — Google Play Compliance Audit

> Phase 4 of the release milestone. Each row: Requirement · Repository Status · Evidence
> · Required Action · Priority · Blocks Release. "Blocks" = blocks **any** Play track.

| Requirement | Repo Status | Evidence | Required Action | Priority | Blocks? |
|---|---|---|---|---|---|
| **Uploadable app (AAB/APK)** | MISSING | No `android/`, Capacitor, TWA, or PWA manifest | Build an Android wrapper (TWA or Capacitor) | Critical | **YES** |
| **Target SDK** (current Play minimum) | MISSING | No Android build | Set in wrapper's Gradle | Critical | **YES** |
| **Package name / applicationId** | MISSING | npm `react-example`; no applicationId | Set e.g. `com.vaelor.app` | Critical | **YES** |
| **App versioning** | MISSING | `version: 0.0.0`; no versionCode | Set versionCode/Name | Critical | **YES** |
| **Adaptive icons** | MISSING | One PNG (`public/vaelor-logo.png`) | Generate adaptive icon set | Critical | **YES** |
| **Splash screen** | MISSING | `theme-color` meta only | Add Android splash | High | YES |
| **Developer Policy** (no deceptive claims) | PASS | AI/Gemini drift removed (prior milestone) | Keep listing accurate | High | No |
| **Health & Fitness Policy** | PARTIAL | Deterministic, non-medical; disclaimer drafted | Surface disclaimer in-app; no medical claims in listing | High | YES |
| **Medical Guidance** (not a medical device) | PARTIAL | `docs/legal/medical-disclaimer.md` not surfaced | Show disclaimer at onboarding | High | YES |
| **User Data Policy** | PARTIAL | Data minimized; policy unpublished | Publish policy; add in-app link | Critical | **YES** |
| **Data Safety form** | PENDING | `docs/legal/data-inventory.md` maps it | Complete form truthfully | Critical | **YES** |
| **Sensitive data handling** | PARTIAL | Health data; no explicit consent UI | Add consent step | Critical | **YES** |
| **Privacy Policy URL** | MISSING | Draft only, no public URL | Host + link in listing & app | Critical | **YES** |
| **Terms of Service** | PARTIAL | Draft; no in-app acceptance | Publish + acceptance gate | High | YES |
| **Account Deletion** | PARTIAL | In-app reset; full deletion via email; no published URL | Publish deletion URL/flow | Critical | **YES** |
| **Permissions** (declare + justify) | PARTIAL | Camera at runtime; no manifest | Declare camera; justify barcode use | High | YES |
| **Content Rating** (IARC) | PENDING | — | Complete questionnaire | High | YES |
| **Billing / Subscriptions** | N/A (v1) | No paid product; reserved policies | None until billing ships | Low | No |
| **Store Listing** (title/desc) | PENDING | Title "Vaelor — Physique Intelligence" | Write listing; match reality | High | YES |
| **Feature Graphic** (1024×500) | MISSING | None in repo | Create asset | High | YES |
| **Screenshots** (≥2 phone) | MISSING | None in repo | Capture from build | High | YES |
| **App icon (512×512)** | PARTIAL | Logo PNG exists; needs correct sizing | Export 512 icon | High | YES |

## Summary

- **Critical, release-blocking:** Android artifact, target SDK, package id, versioning, adaptive icons, User Data Policy + Data Safety, sensitive-data consent, Privacy Policy URL, account-deletion URL.
- **High (blocks but not "critical-path-first"):** splash, health-policy surfacing, permissions declaration, content rating, store listing + graphics.
- **Not blocking:** billing/subscriptions (v1 is free).
