# Vaelor — Pre-Launch Compliance Checklist (Google Play, India-first)

> Living checklist. `[x]` = satisfied by current implementation. `[ ]` = action required
> before public launch. Each item notes who owns it (ENG = repository, OPS = founder/console).

## Google Play Data Safety form — mapping

Declare exactly what `docs/legal/data-inventory.md` lists. Do not over- or under-declare.

- [x] **Personal info → Name, Email address** — collected, via Google Sign-In. (ENG)
- [x] **Health & fitness** — collected (weight, body-fat, food, sleep, goals). (ENG)
- [x] **App activity → in-app search** — collected but **anonymous** (no user link). Declare as collected, not linked to identity. (ENG)
- [x] **Data is encrypted in transit** — Firestore/Auth use TLS. (ENG)
- [ ] **Data deletion** — provide an in-app "Erase All Data" control **and** an account-deletion request URL/email (see below). (ENG + OPS)
- [x] **No data sold.** (OPS to confirm in form)
- [x] **No ads / no advertising ID.** (ENG — none integrated)

## Account & data deletion (Play requirement for account-creation apps)

- [x] In-app **content reset**: "Erase All Data" wipes all logs, templates, and resets the profile (`eraseUserCloudData`). Account stays active by design.
- [ ] **Full account + email deletion**: offered via Grievance Officer email (Play accepts an out-of-band request mechanism). Document the request address and a ≤30-day SLA. (OPS)
- [ ] Publish a **deletion request URL** in the Play listing (can be the contact page describing the email flow). (OPS)
- [~] Future enhancement: in-app one-tap account deletion (purge `users` doc + Auth user). Tracked as a roadmap item; not required if the request flow is documented.

## India — DPDP Act 2023 / SPDI Rules 2011

- [ ] **Grievance Officer** named with a real person + working email in the Privacy Policy; ≤30-day response. (OPS)
- [ ] **Explicit consent for health/sensitive data** captured at onboarding (separate, unambiguous — not bundled into a single "I agree"). (ENG — onboarding consent step)
- [ ] **Cross-border transfer notice** — Firestore region is set in the Firebase Console (cannot be read from code). Verify region and disclose it. (OPS)
- [ ] **Age assurance** — `age` is collected but not gated. Add a minimum-age affirmation at onboarding and state the minimum age in the ToS. (ENG + OPS)

## GDPR (only if EU users are in scope)

- [ ] Legal basis (consent for health data), data-subject rights (access/rectification/erasure/portability), and an EEA section in the Privacy Policy. (OPS/counsel)
- [x] **No automated decision-making (Art. 22)** — analysis is deterministic; state this plainly and do **not** add AI clauses until AI ships. (ENG)

## Messaging accuracy (store listing + in-app)

- [x] No "AI-powered" / Gemini claims in `metadata.json`. (ENG — fixed)
- [x] README states "no external AI API required". (ENG)
- [x] Premium card no longer claims premium is "Active" for everyone. (ENG — fixed)
- [ ] Store listing copy reviewed to match: deterministic analytics, no AI, no wearables, no Health Connect, no community. (OPS)

## Security hygiene

- [x] Firestore rules scope user data to owner; `searchAnalytics` write-only; dead `recoveryMetrics` rule removed. (ENG)
- [ ] **Firebase App Check** enabled + **API key restrictions** (the web API key in `firebase-applet-config.json` is public by design but should be locked to your domains/app). (OPS)
- [ ] Confirm Firestore **production** rules are deployed (`firebase deploy --only firestore:rules`) — rules in repo ≠ rules live. (OPS)

## Documents to publish before launch

- [ ] Privacy Policy (see `docs/legal/privacy-policy.md`)
- [ ] Terms of Service
- [ ] Medical / Health Disclaimer
- [ ] Subscription Policy *(publish when billing ships; v1 has no paid product)*
- [ ] Refund Policy *(same)*
- [ ] Contact & Grievance Policy
