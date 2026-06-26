# Vaelor — Production Recommendations & Post-Launch Roadmap

> Phase 7. Only **Critical** items block release. Everything else is explicitly optional
> for v1 and sequenced for after launch.

## Critical — must fix before ANY Play track

- C1. **Android packaging** — TWA (Bubblewrap + re-added PWA manifest + Digital Asset Links) or Capacitor wrapper. No upload is possible without this.
- C2. **In-app Terms + Privacy acceptance** gate (links to published URLs).
- C3. **Explicit health-data consent** step in onboarding.
- C4. **Age gate / affirmation** at onboarding.
- C5. **Publish Privacy Policy + Terms** at public URLs; fill `[BRACKET]` values; counsel review.
- C6. **Account-deletion URL/flow** surfaced for Play Data Safety.
- C7. **Data Safety form** completed from `docs/legal/data-inventory.md`.
- C8. **Package identity + versioning + adaptive icons + target SDK** in the wrapper.
- C9. **Merge cleanup branch to `main`; deploy Firestore rules to prod.**

## High — strongly recommended before public (Open/Production) tracks

- H1. Enable **Firebase App Check** + **API key restrictions**.
- H2. Surface **Medical Disclaimer** in onboarding + reachable link.
- H3. **Store listing** copy + **feature graphic** + **screenshots** + 512 icon.
- H4. **Content rating** (IARC) questionnaire.
- H5. Confirm **Firestore region**; document cross-border transfer.
- H6. Gate verbose **`console.*`** behind `import.meta.env.DEV`.
- H7. Set real `name` + `version` in `package.json`.

## Medium — quality / hardening (post-launch ok)

- M1. **Code-split** the ~1.28 MB JS bundle (manual chunks / dynamic imports).
- M2. **Accessibility pass** (labels, focus order, contrast, tap targets).
- M3. **Firestore scheduled exports** (backup) once data volume warrants.
- M4. Per-field rule validation on `foodLogs/sleepLogs/weightLogs`.
- M5. In-app **data export** (portability) for GDPR if EU traction.
- M6. One-time cleanup of any legacy `searchAnalytics` docs carrying `userId`.

## Low — nice-to-have

- L1. Rename internal `GeminiAnalysisPayload` → `PhysiqueAnalysis`.
- L2. Remove the stale "AI Studio" comment in `vite.config.ts`.
- L3. Add lightweight automated tests around `recoveryEngine` / `subscription` / `storageSync`.

## Future — only when the feature actually ships (do NOT pre-build legal/UI)

- F1. **Play Billing → RevenueCat** subscriptions: activate Subscription/Refund policies to v1.0; in-purchase auto-renewal disclosure; lock entitlement writes to a trusted webhook.
- F2. **AI features** (e.g. meal photo analysis): accuracy disclaimer, training-data disclosure, opt-out, GDPR Art. 22 notice.
- F3. **Health Connect / wearables**: Play Health Connect declaration, new consent, expanded data-flow + threat model.
- F4. **Community features**: community guidelines, UGC license + moderation.
