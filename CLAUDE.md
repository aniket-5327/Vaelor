# Vaelor Workflow

## Core Principles

1. Inspect the actual repository before making assumptions.
2. Use code evidence, not speculation.
3. Produce findings before implementation.
4. Prefer deleting complexity over adding complexity.
5. End investigations with a ready-to-paste implementation prompt when action is required.

## Development Workflow

1. Investigate
2. Report findings
3. Create implementation plan
4. Implement
5. Validate (lint/build/runtime)
6. Commit
7. Push

Never skip validation before committing.

## Firebase Rules

- Firebase Console state cannot be verified from code.
- Ask the user to manually verify Firebase Console settings when required.
- Firebase rules, indexes, auth settings, and deployments may require manual checks.

## Vaelor Architecture

- React + Vite SPA
- Firebase Auth
- Firestore
- Deterministic analysis engine
- No Gemini
- No backend server
- No Express
- No server-side API routes

## Design System v2 (Styling)

DS v2 migration is complete. All new UI work must utilize the canonical Design System tokens and helpers.

**Allowed tokens & exports**:
- `COLOR` (from `src/styles/colors`)
- `TEXT` (from `src/styles/colors`)
- `BORDER` (from `src/styles/colors`)
- `BACKGROUND` (from `src/styles/colors`)
- `SURFACE` (from `src/styles/colors`)
- `FONT` (from `src/styles/typography`)
- `TYPE` (from `src/styles/typography`)
- `RADIUS` (from `src/styles/radii`)
- `CARD_RADIUS` (from `src/styles/radii`)

**Banned/Deprecated items**:
- Do not introduce `TYPOGRAPHY` or `UI_ELEMENTS` (fully deprecated).
- Do not introduce alternate styling systems or raw, hardcoded Tailwind values (e.g. `bg-emerald-500` or `p-[10px]`) in user-facing components.

## Investigation Rules

- Search the repository first.
- Trace the complete code path.
- Identify root cause before proposing fixes.
- Verify whether an issue is production-only or local-only.
- Check build impact before deleting files.

## Verification Discipline (mandatory — root-caused from real incidents in this repo)

These exist because every one of them was violated at least once and caused real
damage: a broken build shipped to `main`, a signature check that would have
killed the app for every user, a data-corruption bug that erased a paying
customer's profile and entitlement on every cold launch. "The change looks
correct" and "the change is correct" are different claims — only make the
second one after doing the verification below.

1. **Never report success without independently proving it.** Running the
   relevant build/test command and showing its real output is not optional
   busywork — it is the difference between "should work" and "works." A
   summary of intended changes is not a verification result.
2. **Native/Android changes need a real Gradle build, not just `npm run build`.**
   `npm run build` only proves the web bundle compiles; it says nothing about
   `AndroidManifest.xml`, `build.gradle`, or Java/Kotlin files. Changes to those
   require `npm run android:compile` (and `npm run android:release` specifically
   if the change is release-only, e.g. `minifyEnabled`) before calling it done.

   Run these **from the repo root, in any shell**. Do not invoke `./gradlew`
   directly: it lives in `android/`, `./` is not a PowerShell path prefix, and
   a plain shell has no `JAVA_HOME` (Android Studio sets it only for its own
   child processes). Real transcripts show all three failing in sequence, after
   which the session proceeded without ever building. `scripts/gradle.mjs`
   resolves the JDK and working directory and propagates Gradle's exit code
   unchanged, so a failed build fails the command. "I could not run the build"
   is no longer a reason to skip this step.
3. **A config change gated to `release` must be verified against `release`,
   not inferred from `debug` succeeding.** They use different manifests,
   different ProGuard/R8 behavior, and different signing. Debug passing proves
   nothing about release.
4. **Every Firestore write must be reasoned through for the "document doesn't
   exist yet" case.** `setDoc(ref, patch, { merge: true })` against a missing
   document *creates* it — including from an empty `{}` patch. A `setDoc`
   without `{ merge: true }` replaces the whole document. Before writing,
   state explicitly whether the target document is guaranteed to exist, and
   if not, what happens to its other fields.
5. **A hardcoded credential/hash constant must have its byte length and
   algorithm checked, not just its presence.** A SHA-1 fingerprint pasted into
   a SHA-256 comparison compiles fine and fails 100% of the time at runtime.
6. **Disclose every change in a commit, not just the one that was asked for.**
   Bundling an unrelated, higher-risk change (enabling minification, changing
   a signing config) into a commit titled for something else is how a
   reviewer — human or AI — approves something they never actually saw.
7. **"Persists across a restart" is a claim that requires an actual restart to
   test.** Session-only state can look identical to durably-persisted state
   right up until the process is killed. Force-stop and relaunch (or the
   equivalent for the platform) before claiming persistence works.
8. **When investigating unexplained behavior, prefer a real read of the
   actual runtime state (device logs, direct document reads) over a second
   plausible-sounding theory.** Two wrong theories in a row is a sign to stop
   guessing and go get evidence, not to guess a third time.

## Before Every Commit

Confirm:

- npm run build passes
- No new TypeScript errors introduced
- No dead imports remain
- No duplicate implementations created
- Existing functionality remains intact

## Prompt Format

Use concise prompts:

Role
Objective
Instructions
Avoid long narrative prompts unless explicitly requested.
## Commit Policy

Before every commit:

1. Run `npm run build`
2. Run `npm run lint`
3. Report validation results
4. Summarize changed files
5. Provide the proposed commit message
6. Commit only after validation

Never commit code that has not been validated.

If lint errors exist:
- Determine whether they are pre-existing or introduced by the current changes.
- Do not claim success without explicitly reporting them.

## Repository Priorities

Priority order:

1. Stability
2. Data quality
3. Verification
4. Performance
5. New features

When making recommendations:

- Prefer fixing production issues before adding features.
- Prefer reducing complexity before introducing new systems.
- Prefer deleting dead code before adding new code.
- Verify existing implementations before creating replacements.
- Avoid duplicate code paths.

Current Vaelor priorities (revised 2026-08-01):

1. **Runtime-verify the release build under R8.** `minifyEnabled true` compiles
   and packages cleanly, but obfuscation breaks reflection-based code with no
   build error — and Firebase Auth, Firestore and RevenueCat all use
   reflection. A successful `assembleRelease` is NOT evidence these work. Test
   by installing a release APK on a real device and exercising sign-in,
   Firestore read/write, and RevenueCat. Does not require Play Console.
2. **Verify the entitlement chain end-to-end on device.**
   `getCachedPaidEntitlementVerification()` is now wired into all six gating
   call sites and compiles, but no one has watched a real purchase actually
   unlock a real feature. Given how many entitlement bugs were confirmed real
   on 2026-08-01 (promo grant erased on every launch, stub user documents,
   live verification never wired to any UI), "it compiles" is weak evidence.
   Use RevenueCat sandbox.
3. **Crash resilience and silent-failure handling.** Every bug found on
   2026-08-01 failed silently — no crash, no error, just wrong behaviour. That
   is this codebase's actual failure mode, and the hardest to detect after
   launch with no backend and no error reporting. Audit where failures
   currently vanish (swallowed catches, ignored promise rejections,
   `|| true`-style fallbacks that mask real errors).
4. Audit the food database for quality/duplicates, then add high-value Indian
   gym-food entries. NOTE: as of 2026-08-01 the food database could not be
   located — only `src/utils/recentFoods.ts` (44 lines) exists at the expected
   paths. Establish what and where it actually is before planning work on it.
5. Audit repository for duplicate files and duplicate code paths. Cleanup
   only, no user impact — lowest priority.

Blocked, not scheduled: anything requiring Google Play Console (including the
`PLAY_APP_SIGNING_SHA256` placeholder in `MainActivity.java`) is blocked on
developer-account verification, which is blocked on a bank account. Do not
plan around it.

Do not prioritize feature expansion ahead of these items unless explicitly instructed.