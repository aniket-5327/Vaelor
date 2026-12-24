# Vaelor — Privacy Policy

**Effective date:** August 1, 2026 · **Version:** 1.0

This document describes the data practices of the Vaelor application ("Vaelor",
"we", "us") as implemented in its first public release. It is written to match the
app's actual behavior. For privacy, support, or grievance inquiries, contact us at
`vaelorlabs.dev@gmail.com`.

---

## 1. Who we are

Vaelor is operated by Aniket Ray, trading as Vaelorlabs, a sole proprietorship based in
Kolkata, West Bengal, India. For privacy questions, contact our Grievance Officer
(Section 13).

## 2. Scope

This policy applies to the Vaelor mobile/web application distributed via Google Play.
Vaelor is a physique, nutrition, and recovery **tracking and analytics** tool.

## 3. What we collect

We collect only what the app needs to function:

**a. Account information (via Google Sign-In).** When you sign in with Google, we
receive your **name, email address, and a Google account identifier (uid)**. We also
generate and store an **8-digit unique account identifier (Vaelor ID)** associated
with your account. We do not receive your Google password.

**b. Profile and onboarding details you enter.** First name, goal, gender, age,
height, weight, body-fat percentage, activity level, training experience, selected
frustrations, and desired physique style. These are used to compute your estimates.

**c. Tracking data you log.** Food/nutrition entries (name and calories/protein/
carbs/fats), sleep entries (duration and quality rating), bodyweight entries, workout
logs (exercises, sets, reps, weights), and custom meal and workout templates you create —
each with a timestamp.

**d. Derived analytics.** Estimates we calculate **on your device** from the above
(e.g. TDEE, FFMI, recovery and adherence scores). These calculations are
**deterministic formulas — Vaelor does not use artificial intelligence**.

**e. Anonymous usage telemetry.** When you search the food database, we may record
the search text and result count to improve the database. **These records contain no
identifier and are not linked to your account.**

**f. Barcode lookups (currently paused).** Online packaged-food barcode lookups and
shared barcode cache reads/writes via Open Food Facts are currently disabled in Vaelor.
No scanned barcode numbers are transmitted to Open Food Facts in this release.

**g. Health data processing consent.** In accordance with applicable laws (including India's DPDP Act 2023), Vaelor collects separate, explicit consent before processing your personal health and fitness data (bodyweight, body composition, food/nutrition logs, calories/macros, sleep, workouts, recovery metrics, and derived analytics). Each consent record includes the consent status, version, timestamp, and processing type.

**We do not collect:** precise or background location, contacts, photos or media
files, microphone audio, or any health-sensor/wearable data.

## 4. Camera

Vaelor requests **camera access only** to scan product barcodes when barcode scanning is
enabled. While packaged-food barcode lookup is paused, camera capture for barcode
scanning is not started. When enabled, the camera feed is used on your device to read
the barcode in real time. **No image or video is captured, stored, or transmitted.**

## 5. How we use your data

- To provide the service: store your profile and logs and sync them across your sessions.
- To compute your on-device estimates and tracking insights.
- To maintain and improve the food database (using anonymous search telemetry only).
- To secure the service and respond to your requests.

We do **not** sell your data, use it for advertising, or use it to train any model.

## 6. Where your data is stored

Account and tracking data are stored in **Google Firebase (Authentication and Cloud
Firestore)** and cached on your device's local storage for offline use. Your Cloud
Firestore database is located in **Mumbai, India (`asia-south1`)** — your tracking and
profile data is not transferred outside India by this. Firebase Authentication is a
global Google service and may process sign-in data outside India as part of its
standard operation; by using Vaelor you consent to this where consent is the
applicable basis.

## 7. Third parties we share data with

| Provider | Purpose | Data shared |
|---|---|---|
| Google Firebase (Auth, Firestore) | Authentication and database | Account + tracking data |
| Google Sign-In | Login | Google account authentication |
| Google Play Billing | In-app billing & subscription administration | Google account ID, product transaction details |
| RevenueCat | Subscription entitlement verification & SDK analytics (when configured on native Android) | Firebase UID / App User ID, active subscription status, product IDs, purchase dates, device/OS metadata |
| Google Fonts | Fonts | Standard network info (IP, user-agent) |
| Google Firebase Hosting | App hosting | Standard request logs (IP) |

These providers act as our processors/sub-processors or as independent services for
the limited purposes above. We have no other data-sharing arrangements. Live barcode
lookups via Open Food Facts are currently disabled in the app.

## 8. How long we keep data

We keep your account and tracking data for as long as your account exists. You can
erase all your tracking data at any time in-app (Section 9). Anonymous search
telemetry contains no personal data and is retained to operate and improve verified food
search. Client reads and writes to the shared barcode cache are currently disabled.

To prevent free-trial abuse (repeatedly creating and deleting accounts to claim multiple 45-day trials), an immutable anti-fraud ledger entry containing a normalized key derived from your authenticated email address (`trialClaims`) is retained after account deletion. This record is used solely for fraud prevention and trial eligibility verification.

## 9. Your choices and rights

- **Erase your data:** In the app, **Profile ▸ Erase All Data** permanently deletes
  your logs, meal templates, workout templates, and profile details. Your login remains active so you can
  start fresh.
- **Delete your account entirely** (including your email): in the app, **Profile ▸
  Account Management ▸ Delete Account** permanently deletes your profile, logs, templates,
  and authentication account immediately. If you no longer have the app installed, contact our
  Grievance Officer (Section 13) and we will delete your account record within 30 days. As
  noted in Section 8, an append-only trial redemption record is retained solely for trial-abuse prevention.
- **Access / correct:** you can view and edit your profile in-app, or request a copy
  by contacting us.
- Depending on your location (e.g. India's DPDP Act, or the EU/UK GDPR), you may have
  additional rights to access, correction, erasure, portability, and to withdraw
  consent. To exercise them, contact the Grievance Officer.

## 10. Adults Only (18+) & Children's Privacy

Vaelor is strictly intended for adults **18 years of age and older**. In accordance with
India's Digital Personal Data Protection Act, 2023 (which defines a child as anyone under
18) and applicable global digital-consent rules, Vaelor is not directed to anyone under
18, and we do not knowingly collect, store, or process personal or health data from
anyone under 18. If you believe someone under 18 has provided us with personal data,
please contact us at `vaelorlabs.dev@gmail.com` and we will promptly delete that account
and associated data.

## 11. EEA / UK Residents (GDPR / UK GDPR)

If you are located in the European Economic Area (EEA) or the United Kingdom, the
following additional information applies:

- **Lawful bases:** We process account and service data as necessary to perform our
  contract with you (Art. 6(1)(b)), anonymous search telemetry under our legitimate
  interest in maintaining food search quality (Art. 6(1)(f)), and health/fitness data
  solely on your **explicit consent** (Art. 6(1)(a) and Art. 9(2)(a)).
- **Your rights:** Subject to applicable law, you have the right to access, rectify,
  erase, restrict processing of, or obtain a portable copy of your personal data, to
  object to processing based on legitimate interests, and to withdraw your explicit
  consent at any time (in-app under Profile ▸ Account Management or by emailing
  `vaelorlabs.dev@gmail.com`). Withdrawal does not affect processing performed before
  withdrawal.
- **No automated decision-making:** All estimates and analytics are deterministic
  formulas; Vaelor does not make automated decisions with legal or similarly significant
  effects under Art. 22.
- **Complaints:** You have the right to lodge a complaint with your local data
  protection supervisory authority (or the UK ICO, if in the UK).

## 12. Security

We use industry-standard measures including encrypted transport (TLS) and access
rules that restrict each user's data to their own account. No method of transmission
or storage is perfectly secure.

## 13. Grievance Officer / contact

In accordance with applicable Indian law, our Grievance Officer is:
**Aniket Ray**, email **vaelorlabs.dev@gmail.com**, address
Kolkata, West Bengal, India. We aim to acknowledge and resolve complaints within 30 days.

## 14. Changes

We may update this policy. Material changes will be notified in-app or by updating the
effective date and version above. Continued use after an update constitutes acceptance.
