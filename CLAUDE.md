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

**0. TIME-BOXED, DO BEFORE 2026-08-06 — write `.agents/SPEC_RECIPE.md`.**
Added 2026-08-05. Every task in `.agents/READY_TASKS.md` was specced by hand in
a Claude Code session, and that access ends 2026-08-06. Without a written
procedure, nobody writes the next spec and the loop stops.

The procedure is mechanical, not a judgement call, which is why it can be
handed over: (1) write a throwaway probe test that calls the target and dumps
JSON to scratch, (2) run it, read the real numbers, delete the probe, (3) build
the fixture table from what it printed — never from arithmetic, (4) find every
threshold in the source and add a row either side of it, (5) pick one mutation
per behaviour group and verify each `file:line` with `sed`, (6) write acceptance
as fixed headings plus those mutations, LAST in the document, (7) where measured
output disagreed with the code's own comments, that is a finding to report, not
a bug to fix.

Steps 2 and 4 produced every non-obvious result found on 2026-08-05: the 4501
that should be 4500, the macro sum of 1199 against a target of 1200, weight 81
classifying as "Average" through floating point, the FFMI mutation surviving a
complete band table, and the recovery score falling 85 → 50 when a user logged
one perfect meal day. None of that came from being clever; it came from running
the code and reading the output.

Acceptance for this item: Antigravity writes the next task spec FROM the recipe,
and it is reviewed the same way its code is. What does not transfer — which file
to target next, and whether a surprising number is a defect or the design —
stays with the repo owner and is roughly ten minutes per task.

1. ~~**Runtime-verify the release build under R8.**~~ **CLOSED 2026-08-04** —
   verified on a physical Xiaomi 2201116PI, wireless debugging, release APK
   built from `f52843f` (`minifyEnabled true`, `shrinkResources true`) and
   signed with the real upload key (`apksigner` SHA-256
   `99bce23e…a3ebf`, matching `MainActivity.java`; installed package carried
   no `DEBUGGABLE` flag, so the strict signature path really ran). Two full
   app sessions including a genuine force-stop (`stopped=true`, new PID).
   Log evidence:

       I FirebaseApp: Device unlocked: initializing all Firebase APIs for app [DEFAULT]
       I FirebaseInitProvider: FirebaseApp initialization successful
       D Capacitor: Starting BridgeActivity
       I VaelorSecurity: App signature integrity verified successfully.

   Google Sign-In completed, a 4-meal template wrote to Firestore, and both
   the session and the data survived the cold start with correct totals.
   `ClassNotFoundException` / `NoSuchMethodException` / `NoSuchFieldException`
   / `Unable to instantiate` / `FATAL`: **zero occurrences** across both
   sessions. R8 did not break reflection here.

   Scope limit: this was a **sideloaded, upload-key-signed** APK. It says
   nothing about a Play-distributed build, which Google re-signs — see B8 in
   `KNOWN_BUGS.md`.
2. **Verify the entitlement chain end-to-end on device.**
   `getCachedPaidEntitlementVerification()` is now wired into all six gating
   call sites and compiles, but no one has watched a real purchase actually
   unlock a real feature. Given how many entitlement bugs were confirmed real
   on 2026-08-01 (promo grant erased on every launch, stub user documents,
   live verification never wired to any UI), "it compiles" is weak evidence.

   SPLIT (2026-08-04): the earlier instruction here was just "use RevenueCat
   sandbox," which contradicted the "Blocked, not scheduled" paragraph below.
   Google Play sandbox purchases require the app uploaded to a Play track and
   the tester registered under Play Console → Settings → License testing; a
   sideloaded APK is invisible to Play Billing, returns no products, and can
   start no purchase. That half is blocked, same bank-account chain as
   everything else Play Console. Consistent with `KNOWN_BUGS.md` B2 and
   `ROADMAP.md`'s current-highest-priority row.

   2a. ~~Doable now, no store account.~~ **CLOSED 2026-08-04** in the same
   device session as priority 1. The SDK started, authenticated with its own
   backend over the network, and returned a specific, well-formed domain
   error:

       E [Purchases] - ERROR: Error fetching offerings - PurchasesError(
       code=ConfigurationError, underlyingErrorMessage=You have configured the
       SDK with a Play Store API key, but there are no Play Store products
       registered in the RevenueCat dashboard for your offerings.

   That is the *expected* result (it restates 2b) and it is positive evidence:
   reaching a parsed, named error requires the SDK's classes to be intact.
   R8 damage produces a crash or `ClassNotFoundException`, not a diagnostic.
   Reproduced identically on a cold start.

   2b. Blocked on Play Console: real product fetch, purchase UI, and the
   purchase→entitlement→unlock→Firestore path against Google billing.

   2c. Possible unblock, UNVERIFIED — RevenueCat "Test Store" advertises
   purchase testing with no Play Console and no App Store account
   (https://www.revenuecat.com/docs/test-and-launch/sandbox/test-store). If it
   works as described it closes most of 2b: a purchase completes and the
   entitlement actually unlocks a feature, which is the thing nobody has
   watched happen. It would still not exercise Google Play Billing. Nobody has
   tried it here — read the docs before planning around it.
3. **Crash resilience and silent-failure handling.** Every bug found on
   2026-08-01 failed silently — no crash, no error, just wrong behaviour. That
   is this codebase's actual failure mode, and the hardest to detect after
   launch with no backend and no error reporting. Audit where failures
   currently vanish (swallowed catches, ignored promise rejections,
   `|| true`-style fallbacks that mask real errors).
4. Audit the food database for quality. CORRECTION (2026-08-04): the earlier
   note here said the database "could not be located." That was wrong. It is
   `src/utils/niDatabase.ts` — 1,272 lines, `NI_DATABASE: NIFood[]`, 1,154
   entries, macros per 100 g, many with USDA audit notes in comments. The
   44-line `src/utils/recentFoods.ts` sitting beside it is a recents list, not
   the database. The "add Indian gym-food entries" half is also largely done:
   720 of the 1,154 entries (62%) are `category: "Indian"`. Remaining real
   work is quality, not coverage — a case-insensitive exact-name check found
   zero duplicates, but near-duplicates (`Roti`/`Chapati`, cooked vs raw
   weights) and macro accuracy were NOT checked and are where errors would be.
5. Audit repository for duplicate files and duplicate code paths. Cleanup
   only, no user impact — lowest priority.

Blocked, not scheduled: anything requiring Google Play Console (including the
`PLAY_APP_SIGNING_SHA256` placeholder in `MainActivity.java`) is blocked on
developer-account verification, which is blocked on a bank account. Do not
plan around it.

Do not prioritize feature expansion ahead of these items unless explicitly instructed.