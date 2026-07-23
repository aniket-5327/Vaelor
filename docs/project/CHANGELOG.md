# Vaelor — Changelog

> User-facing summary of completed work, generated from git history on 2026-07-07.
> Vaelor has not yet had a public release or a tagged version — this changelog groups
> work by development phase and date rather than release version, since `0.2.0`
> (the only version bump so far) denotes "Android packaging complete," not a shipped
> release. Once the app reaches Play Store Production, switch to versioned entries
> (`## [1.0.0] - YYYY-MM-DD`) going forward and keep this historical section below.

## [Unreleased] — working toward v1.0.0 public launch

### Added
- A new "Training" tab (between Nutrition and Progress): search a workout from a curated exercise database, log sets performed against a computed Recommended Sets number (with a plain-English "why" explainer), and save training-day templates (e.g. "Chest Day," max 10). Syncs to the cloud the same way food logs and meal templates do.
- Vaelor Plus subscription: a 45-day free trial granted automatically at signup (no card required), trial-activation and trial-expiry screens, a dedicated `/profile/premium` upgrade page, and daily usage limits for the free tier (food logging, barcode scanning). Recovery, Weekly Report, and Meal Templates are gated behind Vaelor Plus.
- Native Android app: installable app icon, OLED-dark splash screen, native Google Sign-In, camera permission for barcode scanning, release signing.
- In-app Legal & Support section with hosted Privacy Policy and Terms of Service pages, a legal-agreement gate before sign-in, and a full in-app "Delete Account" flow.
- Responsive desktop/tablet layout (previously mobile-only), rolled out across the dashboard and Recovery screen.

### Changed
- Recovery and Weekly Report redesigned; Sleep Engine and Consistency cards resized and repositioned next to the recovery-score ring.
- Nutrition and Progress screens unified around a single orange/gold visual identity; duplicate modal titles removed.
- Daily Performance heading and progress ring redesigned.
- Legal documents (Privacy Policy, Terms, Medical Disclaimer, Contact & Grievance, Refund, Subscription policies) now name the real operating entity, address, and Grievance Officer instead of placeholder brackets; minimum age set to 18; support/grievance inbox changed to `vaelorlabs.dev@gmail.com`; the Terms' liability cap set to "INR 1,000 or the amount you paid us in the prior 12 months, whichever is greater." The Privacy Policy's data-residency section now states Cloud Firestore data stays in Mumbai, India (confirmed via the Firebase CLI) instead of a generic "may be outside India" hedge. Only the effective date remains open, pending an actual launch date. Documents remain marked DRAFT pending qualified-counsel review.
- Removed the separate "I confirm I am 18 years of age or older" checkbox from sign-up; the minimum age is now stated only in the Privacy Policy/Terms, not actively gated in the UI.

### Fixed
- A crash where returning to the app after a new deploy (with an already-open tab) could permanently break lazy-loaded screens, because the browser tried to fetch JS chunks from the previous build that no longer existed. The app now retries once and auto-reloads.
- Weekly snapshots could silently stop generating if no new log was written that hour; now refreshed on an hourly tick regardless of log activity.
- A brief flash of the bare dashboard before the requested Nutrition/Barcode screen opened.
- A successful Vaelor Plus purchase could leave a user still shown as free-tier; purchase/restore now correctly updates subscription state.
- Meal templates could log duplicate or delayed entries when logging a multi-item template; template sync now reconciles local-only templates and surfaces sync failures.
- Nutrition and Training tabs had no desktop width cap (unlike Dashboard/Progress/Recovery/Weekly Report), so their action buttons stretched edge-to-edge on wide screens with large empty gaps; both now match the same responsive cap and arrange into a 2-column grid from tablet width up.
- The Vaelor Plus upgrade screen showed a "45-day free trial, no charge" promise to users whose trial had already ended, directly above a Subscribe button that charges them immediately; the disclaimer now only appears for users who haven't used a trial yet.
- A user who logged out and back in during the same app session would silently appear unsubscribed even with an active Vaelor Plus entitlement, because the app's own re-init tracking disagreed with the RevenueCat SDK's one-shot configuration state; login now always correctly re-points the SDK at the current account.
- Firestore rules allowed a signed-in user to rewrite one of their own log documents' owner field to a different account's ID; updates now keep the original owner fixed, matching how new documents are already validated.
- "Erase All Data" and "Delete Account" left workout logs and saved workout templates behind in the cloud after both were introduced; both flows now remove them along with everything else.
- Training's cloud sync (logging, templates, and their deletion) had been silently failing against the live database since it shipped, because the security rules it needs were never deployed — confirmed against the actual production rules and deployed.
- Only the Android debug keystore's SHA-1 was ever registered with Firebase (not the real upload-key one, despite it having been believed done); registered the real fingerprint and refreshed `google-services.json`. The Play App Signing fingerprint still can't be added until the app exists in Play Console.
- Set the legal documents' effective date to August 1, 2026 (the target closed-testing start date) — the last remaining placeholder across all six `docs/legal/*.md` files. Content is now fully filled in; only qualified-counsel review remains before the DRAFT status can come down.

### Performance
- Production JS bundle size cut ~42% on first load (521 → 301 KB gzip) via route/vendor code-splitting.
- Eliminated a recurring background poll that was generating roughly 720 unneeded Firestore reads per active user per hour.
- All `console.*` output and `debugger` statements stripped from production builds.

---

## Development history (reconstructed from commit history, 2026-05-31 → 2026-07-06)

### Phase 12 — Launch polish, performance, responsive layout (2026-07-04 → 07-06)
Dashboard visual polish (logo placement, larger touch targets, richer info modals); a three-part performance pass (Firestore read reduction, bundle code-splitting, animation/lifecycle cleanup); Nutrition/Progress visual unification; desktop/tablet responsive layout; Recovery and Weekly Report redesign; stale-chunk crash fix.

### Phase 11 — Vaelor Plus monetization (2026-07-03)
Full subscription architecture built in a single day: data model, usage limits, RevenueCat wiring, trial activation/expiry screens, feature gating (Recovery/Weekly Report/Meal Templates), daily logging limits, and the premium upgrade page.

### Phase 10 — Compliance, legal, Android/Capacitor migration (2026-06-26 → 07-02)
Legal architecture and Android packaging plan written and executed: Capacitor core added, native Android project generated, native Google Sign-In, hosted Legal & Support pages, in-app Delete Account, legal-agreement sign-in gate, release signing infrastructure, camera permission, 18+ age gate, branded app icon and splash.

### Phase 9 — Meal Templates cloud migration, brand refresh, PWA built then removed (2026-06-15 → 06-22)
Meal templates promoted from local-only to a cloud-backed Firestore entity with conflict resolution and tombstone deletes. New Vaelor logo and brand lock. An installable Progressive Web App was built, then fully removed three days later due to stale-cache problems (see [DECISIONS.md](DECISIONS.md) D3), with a follow-up fix to clean up already-affected browsers.

### Phase 8 — Physique classification + intelligence layer (2026-06-14)
A physique classification system (FFMI × body-fat quadrant) introduced and threaded through the Dashboard, Progress, and Recovery screens; Weekly Reports redesigned around permanent frozen snapshots anchored to journey start date; new diagnosis/explanation engines for "why is/isn't progress happening."

### Phase 7 — Design System v2 migration (2026-06-12 → 06-13)
A complete, phased migration of every screen to a single canonical design-token system (color, typography, radius, spacing, elevation, badges, buttons), replacing ad hoc Tailwind values screen-by-screen, formally signed off and documented in CLAUDE.md.

### Phase 6 — Recovery/Weekly Report scoring consolidation (2026-06-08 → 06-15)
A shared scoring engine extracted for Recovery and Weekly Report; strict-mode TypeScript migration; screen-level error boundaries added; the "Adaptive Target Review" feature iterated through four redesigns into a bottom-sheet modal.

### Phase 5 — Meal Templates, Nutrition tab, food-ecosystem extraction (2026-06-08)
Meal Templates V1 shipped; a dedicated Nutrition tab added; the food/nutrition logic extracted out of `ProgressScreen.tsx` into reusable modules (`niDatabase.ts`, `niHelpers.ts`, `recentFoods.ts`); a Weekly Intelligence Report MVP built.

### Phase 4 — Barcode scanner, shared caching, Gemini removal (2026-06-05 → 06-07)
Production barcode scanning added via Open Food Facts, with a shared Firestore-backed cache and TTL revalidation. **The Gemini-based AI analysis backend was removed entirely** and replaced with the deterministic calculation engine that powers the app today (see [DECISIONS.md](DECISIONS.md) D1).

### Phase 3 — Recovery Engine v2 (2026-06-04)
Recovery scoring rebuilt with a 7-day calibration window, readiness-based unlock, and confidence warnings, followed by a formal production-readiness audit.

### Phase 2 — Nutritional Intelligence database growth + hardening (2026-06-02 → 06-06)
The in-app food database expanded from ~160 to 430+ entries across multiple passes (general foods, Indian regional/fitness foods, fast food); BMR calculation upgraded to Katch-McArdle; several production crash fixes.

### Phase 1 — Food logging V1 + onboarding redesign (2026-06-01)
First version of food logging with the Nutritional Intelligence database; five successive visual redesign passes on the onboarding intro sequence in a single day.

### Phase 0 — Initial upload (2026-05-31)
Repository seeded from an existing build (including an Express/Gemini backend later removed in Phase 4); early physiology-calculation sensitivity fixes.

---

*Food database has grown to 664 entries as of this changelog's writing (2026-07-07); see [ARCHITECTURE.md](ARCHITECTURE.md) §8 for current category breakdown and data-quality notes.*
