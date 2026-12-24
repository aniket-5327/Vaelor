# Vaelor — Pre-Launch Compliance Checklist (Google Play, India-first)

> Living checklist. `[x]` = satisfied by current implementation. `[ ]` = action required
> before public launch. Each item notes who owns it (ENG = repository, OPS = founder/console).

## Google Play Data Safety form — mapping

Declare exactly what `docs/legal/data-inventory.md` lists. Do not over- or under-declare.

- [x] **Personal info → Name, Email address, User IDs** — collected via Google Sign-In (Firebase UID), generated 8-digit Vaelor ID, and RevenueCat App User ID. (ENG)
- [x] **Financial info → Purchase history** — collected when RevenueCat / Google Play Billing is active. (ENG)
- [x] **Health & fitness** — collected (bodyweight, body fat, food/macro logs, sleep duration & quality, workout logs & templates, goals). (ENG)
- [x] **Device or other IDs** — collected by RevenueCat SDK on native Android for entitlement verification. (ENG)
- [x] **App activity → in-app search** — collected but **anonymous** (no user link). Declare as collected, not linked to identity. (ENG)
- [x] **Data is encrypted in transit** — Firestore/Auth/RevenueCat use TLS. (ENG)
- [x] **Data deletion** — in-app "Erase All Data" control, in-app "Delete Account" modal, and public web deletion URL (`account-deletion.html`). (ENG)
- [x] **No data sold.** (OPS to confirm in form)
- [x] **No ads / no advertising ID.** (ENG — none integrated)

## Account & data deletion (Play requirement for account-creation apps)

- [x] In-app **content reset**: "Erase All Data" wipes all logs, meal templates, workout templates, and resets the profile (`eraseUserCloudData`). Account stays active by design.
- [x] In-app **full account + data deletion**: "Delete Account" (`Profile ▸ Account Management ▸ Delete Account`) completely purges user Firestore doc, logs, templates, snapshots, daily usage, Vaelor ID reservation, and deletes the Firebase Auth user (`deleteUserAccountData` + `deleteCurrentAuthUser`). Warns users regarding active Google Play subscriptions.
- [x] Public **account deletion URL**: `public/account-deletion.html` served at `ACCOUNT_DELETION_URL` (`https://vaelor-physique-intelligence.web.app/account-deletion.html`) with direct instructions and 30-day deletion SLA via `vaelorlabs.dev@gmail.com`. (ENG)

## India — DPDP Act 2023 / SPDI Rules 2011

- [x] **Grievance Officer** named with a real person (Aniket Ray) + working email (`vaelorlabs.dev@gmail.com`) in the Privacy Policy & hosted routes; ≤30-day response. (ENG + OPS)
- [x] **Explicit consent for health/sensitive data** captured at onboarding and synced to Firestore `users/{uid}.healthDataConsent` (with `revokedAt` on withdrawal) plus local storage; health profile writes are gated on active consent. (ENG — rules deployed live on `vaelor-physique-intelligence`)
- [x] **Cross-border transfer notice** — Firestore region (`asia-south1` Mumbai) and Firebase Auth global processing disclosed in Privacy Policy. (ENG)
- [x] **Age assurance (18+)** — 18+ minimum enforced in OnboardingFlow (slider `min="18"`, draft loader, estimator) and EditProfileMenu, and stated in Terms of Service, Privacy Policy, and Medical Disclaimer. (ENG)

## GDPR (only if EU users are in scope)

- [x] Legal basis (explicit consent for health data), data-subject rights (access/rectification/erasure/portability/objection), and a dedicated **EEA / UK Residents (GDPR / UK GDPR)** section in the Privacy Policy. (ENG)
- [x] **No automated decision-making (Art. 22)** — analysis is deterministic; stated plainly in docs and in-app. (ENG)

## Messaging accuracy (store listing + in-app)

- [x] No "AI-powered" / Gemini claims in `metadata.json`. (ENG)
- [x] README states "no external AI API required". (ENG)
- [x] Subscription screen clearly distinguishes in-app 45-day trial from store billing, details auto-renewal and pricing, and links to Google Play subscription management. (ENG)
- [ ] Store listing copy reviewed to match: deterministic analytics, no AI, no wearables, no Health Connect, no community. (OPS)

## Security hygiene

- [x] Firestore rules scope user data to owner; `searchAnalytics` write-only with strict schema/size allowlists; `mealTemplates`/`workoutTemplates`/`weeklySnapshots` owner-only with schema/size validation; `trialClaims` append-only create-only anti-fraud ledger; `vaelorIds` unique reservation with safe retry delete; `barcodeCache` locked closed (`allow read, write: if false;`) while OFF containment is active. (ENG — **deployed live** on `vaelor-physique-intelligence`)
- [ ] Review/delete any pre-containment documents in legacy shared `barcodeCache` collection in Firebase Console. (OPS)
- [ ] **Firebase App Check** enabled + **API key restrictions** in Google Cloud Console. (OPS)
- [x] Confirm Firestore **production** rules are deployed (`firebase deploy --only firestore:rules`) — deployed live to `vaelor-physique-intelligence`. (OPS)
- [ ] Qualified legal counsel review & sign-off on all `docs/legal/*.md` policies before public launch. (OPS)
- [ ] Register Play App Signing SHA-1 in Firebase (B1) and complete RevenueCat Play Store product/sandbox smoke test (B2). (OPS)

## Documents to publish before launch

- [x] Privacy Policy (`docs/legal/privacy-policy.md` / `/legal/privacy`)
- [x] Terms of Service (`docs/legal/terms-of-service.md` / `/legal/terms`)
- [x] Medical / Health Disclaimer (`docs/legal/medical-disclaimer.md` / `/legal/medical-disclaimer`)
- [x] Subscription Policy (`docs/legal/subscription-policy.md` / `/legal/subscription`)
- [x] Refund Policy (`docs/legal/refund-policy.md` / `/legal/refund`)
- [x] Contact & Grievance Policy (`docs/legal/contact-grievance-policy.md` / `/legal/contact`)
- [x] Nutrition Data Sources & Licensing (`docs/legal/data-sources.md` / `/legal/data-sources`)
