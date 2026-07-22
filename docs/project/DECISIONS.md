# Vaelor — Engineering Decisions

> Architectural decisions with evidence in the repository — code, commit messages, or
> design docs under `docs/`. Reconstructed retroactively on 2026-07-07 from git history
> and `docs/android/*`; future decisions should be appended here at the time they're made,
> not reconstructed later. Never overwrite an entry — if a decision is reversed, add a new
> entry that supersedes it and link back.

---

## D1 — Deterministic engine instead of an AI/Gemini backend

**Decision:** Remove the Gemini-based analysis backend (an Express server + Gemini API proxy that shipped in the initial repository upload) and replace it with a fully deterministic, client-side calculation engine (`src/utils/bioCalculators.ts` + related modules).

**Evidence:** `a967932`/`501c58f` (2026-05-31) — the initial upload included a `server.ts` Express/Gemini proxy. `1df58e3` "feat: replace Gemini analysis pipeline with deterministic fallback engine", `efb230a` "chore: remove Gemini backend infrastructure and simplify app to deterministic analysis engine", `fe3bcf4` "chore: final post-gemini cleanup" (all 2026-06-07).

**Why:** Not recorded in commit bodies beyond "simplify app to deterministic analysis engine" — but the outcome is now a hard architectural constraint documented in CLAUDE.md: "Deterministic analysis engine / No Gemini / No backend server / No Express / No server-side API routes." Health/fitness estimates from an opaque LLM also raise Play Health & Fitness Policy and GDPR Art. 22 (automated decision-making) exposure that a transparent formula-based engine avoids — this is stated explicitly in `docs/legal/compliance-checklist.md`: "No automated decision-making (Art. 22) — analysis is deterministic; state this plainly and do not add AI clauses until AI ships."

**Status:** Permanent as of this writing. `server.ts` no longer exists in the working tree. A legacy type name (`GeminiAnalysisPayload` in `types.ts`) survives as a naming artifact only — no functional Gemini code path remains. See [KNOWN_BUGS.md](KNOWN_BUGS.md) for the rename backlog item.

**How to apply:** Do not reintroduce any LLM/AI call into the analysis path without treating it as a new, separate feature milestone (F2 in [ROADMAP.md](ROADMAP.md)) — it requires new legal disclosure (accuracy disclaimer, training-data disclosure, opt-out, GDPR Art. 22 notice) per `docs/release/post-launch-roadmap.md`.

---

## D2 — Capacitor chosen over TWA, React Native, and Flutter for Android packaging

**Decision:** Package the existing React/Vite/Firebase SPA for Android using **Capacitor** (native Gradle app + WebView + JS↔native plugin bridge), not a Trusted Web Activity, a React Native rewrite, or a Flutter rewrite.

**Evidence:** Full comparative analysis in `docs/android/android-packaging-architecture.md` §2–3; executed via a 12-milestone plan in `docs/android/capacitor-migration-plan.md` (M1–M12); implemented in commits `fb05608` (M1, capacitor core), `2423b38` (M2, native android/ project), `89fa161` (M3, native Google Sign-In).

**Why:**
- Three future roadmap items — **RevenueCat-backed Play Billing, Health Connect, and native AI/camera features** — all require a real native runtime; a pure web/TWA shell cannot reach them.
- TWA was rejected specifically because it has **no Play Billing via RevenueCat** (only Digital Goods/Payment Request), **no Health Connect access**, and would force re-adding the PWA + service worker that was deliberately removed (see D3) — "throwaway work replaced by Capacitor the moment billing or Health Connect ships."
- React Native / Flutter were rejected as disproportionate: both discard the existing polished React UI, and Flutter would additionally require re-porting the deterministic engine to Dart, risking behavioral drift from the web version.
- Capacitor preserves the entire existing React/Vite/Firebase/UI investment, needs only one contained migration cost (auth flow: `signInWithPopup` doesn't work in an Android WebView, so native Google Sign-In was added behind a `Capacitor.isNativePlatform()` branch — web path never changes).

**Status:** Implemented and shipped (see [ARCHITECTURE.md](ARCHITECTURE.md) §9). Android packaging landed as part of the `v0.2.0` line.

**How to apply:** Any new native-platform capability (Health Connect, native barcode/ML Kit, etc.) should be added as a Capacitor plugin, consistent with this decision — do not introduce a second native runtime or a TWA path alongside it.

---

## D3 — PWA removed permanently; not revisited for Android packaging

**Decision:** The installable Progressive Web App (service worker + web manifest) was built (`40e68c2`, 2026-06-15), then fully removed three days later (`8b28875`, 2026-06-18) due to stale-cache problems, with a follow-up self-destroying service worker (`310ab29`, 2026-06-22) shipped specifically to heal browsers that had already installed the since-deleted PWA.

**Why:** `docs/android/android-packaging-architecture.md` states plainly: "The PWA was intentionally removed for stale-cache reasons. Any TWA path must re-introduce a service worker + web manifest — re-opening the problem that was killed." This is cited as one of the two decisive reasons TWA was rejected in favor of Capacitor (D2).

**Status:** Permanent. No PWA manifest or service worker exists in the current build (`public/sw.js`, per the docs, is a tombstone only).

**How to apply:** Do not re-add a service worker or web app manifest without a specific plan for cache invalidation on deploy — this exact failure mode has already burned a release cycle once. This is unrelated to, and should not be confused with, the *unrelated* lazy-chunk stale-cache bug fixed by `lazyWithRetry.ts` (see [KNOWN_BUGS.md](KNOWN_BUGS.md)) — that fix is for stale JS chunk references after a Vercel deploy, not a service worker.

---

## D4 — Design System v2 is the single canonical styling system

**Decision:** All UI styling routes through token modules in `src/styles/` (`colors`, `typography`, `radii`, `spacing`, `elevation`, `badges`, `buttons`). Raw/ad hoc Tailwind values and a prior `TYPOGRAPHY`/`UI_ELEMENTS` system are banned in user-facing components.

**Evidence:** `6612b19` "DS v2 token foundation" through a 9-phase migration (`a5c23ae`, `de6fc05`, `145579a`, `d07a034`, `ecfc4d2`, `c2fe3a9`, `1edb9e0`, `dee409b`, `36cf953`), formally closed by `d98308e` "post-signoff cleanup" and documented in CLAUDE.md by `2e6c7c6` (all 2026-06-12 → 06-13).

**Why:** Not stated explicitly in commit bodies beyond the migration itself, but the practical effect is a single enforced visual language (OLED-dark-first, Outfit for display type / Inter for body, a 4-step radius scale, 5 semantic color buckets) instead of per-screen hardcoded values.

**Status:** Complete and enforced. Three sanctioned exceptions are documented directly in `typography.ts` (DebugConsole mono/sub-12px, ProgressScreen chart labels, LuxuryDeviceShell bezel radius). See [ARCHITECTURE.md](ARCHITECTURE.md) §6 for the full token API.

**How to apply:** Any new component must import from `src/styles/*`, never hardcode a Tailwind color/spacing/radius value. This is also a standing CLAUDE.md instruction, not just a historical decision.

---

## D5 — Firestore rules are the sole authorization boundary; the client is fully untrusted

**Decision:** All authorization logic lives in `firestore.rules`, not in client code. No custom claims; entitlement (`subscriptionTier`) is a plain Firestore field, not (yet) a trusted-server-verified value.

**Evidence:** `docs/security/threat-model.md` states the trust boundary explicitly: "Client (untrusted) ↔ Firebase (Auth + Firestore). All authz lives in Firestore rules — the client is fully untrusted." T7 in the same doc: "Elevation via forged entitlement (subscriptionTier) — v1 has no gating; nothing trusts the tier... When billing ships, set tier only via a trusted webhook, never client-writable."

**Why:** Consistent with the "no backend" architecture (D1/CLAUDE.md) — there is no server to hold authorization logic, so Firestore's own rule engine is the only enforcement point available.

**Status:** Holds today. `subscriptionTier` is currently written directly by the client for the app-granted 45-day trial (`entitlementSource: 'none'`), which is an accepted risk because a forged "premium" tier only ever gates *app features*, not money — see [ARCHITECTURE.md](ARCHITECTURE.md) §9 for the trial vs. RevenueCat entitlement split.

**How to apply:** **When real Play Billing revenue is on the line** (a RevenueCat-confirmed purchase, `entitlementSource: 'revenuecat'`), entitlement writes must move to a trusted writer (RevenueCat webhook → Cloud Function, or RevenueCat's Firebase integration) and never remain client-writable. This is flagged in `docs/android/android-packaging-architecture.md` §4.8 as "an architectural flag... introduces a serverless function, a deviation from the current 'no backend' principle — a decision for the billing milestone, not the packaging milestone." **This is a decision explicitly deferred, not yet made** — flag it if billing enforcement work begins.

---

## D6 — Web API key committed to the repository is accepted, not a leak

**Decision:** `firebase-applet-config.json` (containing the Firebase web API key) is committed to the repository, and this is treated as acceptable rather than a secret leak.

**Evidence:** `docs/security/firebase-security.md`: "Firebase web API keys are public by design (they identify the project, they are not secrets). Mitigate abuse with: (a) API key restrictions, (b) Firebase App Check, (c) tight Firestore rules (done). Do not attempt to 'hide' the key."

**Why:** Firebase web API keys are not bearer credentials — they identify the project to Google's client SDKs; real protection comes from Firestore rules (D5), API key HTTP-referrer restrictions, and App Check, none of which depend on the key being secret.

**Status:** Current practice. Restrictions/App Check are Console-side configuration — see [RELEASE_CHECKLIST.md](RELEASE_CHECKLIST.md) for open items (cannot be verified from code; ask the user to confirm in Firebase Console per this project's Firebase Rules policy).

**How to apply:** Do not "fix" this by trying to gitignore or rotate the web API key as if it were a secret — that misunderstands the threat model. Real estate-signing keys (`android/keystore.properties`, `*.jks`) **are** true secrets and **are** correctly gitignored — verified: `vaelor-upload.jks` exists locally but is untracked (`*.jks` in `.gitignore`).

---

## D7 — Versioning: 0.2.0 is the packaging track, 1.0.0 is reserved for compliance-complete public launch

**Decision:** `package.json` version `0.2.0` denotes "Android packaging done," not a public release. `1.0.0` is explicitly reserved for the first Play Store production release, gated on both packaging *and* the separate legal/compliance-UI milestone.

**Evidence:** `e39f6b8` "phased Capacitor migration plan (v0.2.0)" — "the Android packaging effort ships as v0.2.0; 1.0.0 is reserved for the compliance-complete public launch (semantic versioning adopted before public release). The packaging milestone is explicitly not the public 1.0."

**Status:** Current version is `0.2.0` (confirmed in `package.json`). No git tags exist for either version.

**How to apply:** Do not bump to `1.0.0` until the compliance-UI/legal-publication items in [RELEASE_CHECKLIST.md](RELEASE_CHECKLIST.md) are closed, independent of whether packaging/feature work is done.

---

## D8 — App-granted trial is separate from RevenueCat; RevenueCat only governs real purchases

**Decision:** The 45-day Vaelor Plus trial is granted by the app itself at onboarding completion (written directly to Firestore, `entitlementSource: 'none'`, no store/RevenueCat involvement, no card required). RevenueCat is only invoked for an actual purchase, and only on native platforms.

**Evidence:** `src/utils/subscription.ts` (`TRIAL_DURATION_DAYS = 45`), `src/utils/revenuecat.ts` header comment, `b852440` "core Vaelor Plus architecture (data model, usage limits, RevenueCat)".

**Why:** Lets every user experience the full feature set for 45 days without requiring Play Store/RevenueCat configuration to be live — consistent with the broader "degrade gracefully when unconfigured" pattern (D1-style fallback, also used for `CLOUD_SYNC_ENABLED`).

**Status:** Implemented (2026-07-03, Phase 11). **Caveat directly from the implementing commit** (`c3921f3`): "a real end-to-end store purchase still requires the RevenueCat/Play Console dashboard setup... and should be smoke-tested on a sandbox track" — architecture is complete, but a live purchase has not been verified against a real store. See [KNOWN_BUGS.md](KNOWN_BUGS.md).

---

## D9 — Barcode scanning stays on `html5-qrcode` (web `getUserMedia`), not native ML Kit

**Decision (currently in effect, not formally closed):** Barcode scanning continues to use the existing `html5-qrcode` web library inside the WebView rather than upgrading to a native `@capacitor-mlkit/barcode-scanning` plugin.

**Evidence:** `docs/android/capacitor-migration-plan.md` M7 describes this as a **validation-only milestone** with an explicit decision point: "Files Expected: likely none (validation-only) if html5-qrcode passes; otherwise `@capacitor-mlkit/barcode-scanning` integration... (separate sub-decision)." `package.json` has no ML Kit dependency today.

**Status:** By default/inertia, not by a recorded explicit decision — the ML Kit path was never taken, but no commit explicitly closes M7 with a "keep html5-qrcode" rationale either.

**How to apply:** Treat this as **open**, not decided. If scan reliability becomes a real user complaint on low-end Android devices, evaluate the ML Kit upgrade rather than assuming the current choice was deliberately validated.

## D10 — Minimum age is 18, enforced only via Privacy Policy text, not a sign-up checkbox

**Decision (2026-07-22):** `WelcomeScreen.tsx`'s separate "I confirm I am 18 years of age or older" checkbox was removed at the founder's explicit request. The legal minimum age itself was set to **18** (not the 16 initially requested) specifically because India's DPDP Act 2023 — the governing law stated in the Terms of Service — defines a "child" as anyone under 18 and requires verifiable parental consent to process a child's data; 16 would have created a direct inconsistency with the app's own stated governing law. The user chose 18 when this was flagged.

**Evidence:** `src/components/WelcomeScreen.tsx` — sign-in is now gated only on the legal-agreement (`agreedToLegal`) checkbox; age is stated only in `docs/legal/privacy-policy.md` §10 and `terms-of-service.md` §1 ("You must be at least 18 years old... By using Vaelor you confirm you meet this requirement").

**Tension flagged, not resolved:** an active age-gate checkbox is a more concrete, Play-Store-review-visible compliance signal than passive policy text alone. Removing it while simultaneously choosing 18 specifically for DPDP alignment pulls in two different directions — this was raised to the founder before implementing and the removal was still requested. Not revisited unless Play Store review or legal counsel flags it.

**How to apply:** Do not silently re-add an age checkbox or silently leave it removed if this comes up again — both are deliberate, already-discussed choices. If Play Console's Data Safety / target-audience declaration flow requires an active in-app age gate, this decision will need revisiting with the founder, not just re-implemented unilaterally.
