# Agent Instructions — Vaelor

This file is for any AI coding agent working in this repository (Antigravity,
Codex, Cursor, or otherwise). `CLAUDE.md` in this same directory is the fuller,
canonical ruleset — read it too. This file exists because not every tool is
guaranteed to discover or follow that filename, so the rules that matter most
are restated here directly.

## What this project is

React + Vite SPA, Capacitor-wrapped for Android, Firebase Auth + Firestore,
RevenueCat for subscriptions. **No backend.** No Express, no Cloud Functions,
no server-side API routes. The client talks to Firebase directly. That means
`firestore.rules` is the *only* authorization boundary that exists — there is
no server to double-check anything after the fact.

## The rule that matters most: never claim done without proof

This repo has a real, recent incident where an agent reported "implemented and
verified" on changes that did not compile — `npx tsc --noEmit` only checks the
web bundle, not `AndroidManifest.xml` / `build.gradle` / Java files, and no one
ran a Gradle build before claiming success. The result: a broken `main`, and a
signature-verification feature that would have force-closed the app for every
real user (the hardcoded "SHA-256" constant was 40 hex characters — SHA-1
length — so it could never match a genuine 64-character SHA-256 digest).

So, non-negotiably:
- If you touch `android/`, run `./gradlew :app:compileDebugJavaWithJavac`
  (and `assembleRelease` if the change is release-only, e.g. `minifyEnabled`)
  and show the real output before saying it's done. Debug succeeding proves
  nothing about release — they use different manifests and different R8
  behavior.
- If you touch Firestore reads/writes, state explicitly what happens when the
  target document doesn't exist yet. `setDoc(ref, patch, { merge: true })`
  against a missing doc **creates** it, including from an empty `{}` patch. A
  `setDoc` without `merge: true` **replaces the whole document** — this
  exact mistake once destroyed a real user's profile, subscription tier, and
  account metadata down to two surviving fields.
- If you claim something "persists" or "survives a restart," you tested that
  by actually restarting the process, not by checking it looks right in the
  same session.
- If a hardcoded credential or hash constant is involved, check its byte
  length and algorithm, not just that it's present.
- State every change you made in your summary, including ones that weren't
  explicitly asked for (e.g. flipping `minifyEnabled`). Silent scope creep in
  an unrelated commit is how a broken change ships unreviewed.
- If a function's whole job is to compare new state against existing/previous
  state, check every call site actually passes that previous state in. A
  missing argument doesn't throw — it silently makes the protective branches
  built around it unreachable. This exact mistake let RevenueCat's
  "don't touch a comp/QA account" guard sit dead in the code while a
  console-granted premium account got silently demoted on every launch.
- When two async operations both touch the same piece of state, check which
  one can actually resolve first — don't assume they run in the order they're
  written. Measured on-device: RevenueCat's customer-info callback regularly
  resolved *before* the Firestore profile fetch on a cold launch, so code that
  read "the current cached state" inside that callback was reading a stale
  value, not the one the surrounding code implied.
- A new code path has to be checked against the app's *existing* configuration
  for internal consistency, not just checked to compile. A native
  session-restore function was added that depended on the native Firebase
  Auth SDK holding a signed-in session — but this project's own
  `capacitor.config.ts` sets `skipNativeAuth: true` specifically so that SDK
  is never signed into. The function compiled fine and did nothing.

## Do not extract or use credentials from local tool configs

Do not read OAuth tokens, refresh tokens, or service-account keys out of local
CLI config files (`~/.config/configstore/firebase-tools.json`,
`gcloud` credential stores, etc.) to script direct writes against production
Firestore/GCP. That token carries the signed-in user's real IAM permissions
and bypasses `firestore.rules` entirely — it is not the same thing as writing
through the app, and it is not something to do autonomously or silently.

If a production data change is genuinely needed (e.g. granting a comp/QA
account premium access), the correct path is: tell the user exactly which
Firebase Console field to change and how, or explicitly ask before running
anything that authenticates as them against production. Never assume this
class of action is pre-authorized by a general "fix it" instruction.

## Ask before, don't assume

Firestore rules deploys, git pushes, and any production data mutation are
easy to do and hard to undo. Treat "fix the bug" as authorization to fix the
bug in code — not as blanket authorization to also deploy rules, push to
`main`, or write to production data, unless the user's message plainly covers
that specific action.

**This is now enforced technically, not just as a rule to follow.**
`.agents/hooks/guardrail-pretooluse.sh` denies `run_command` calls that match
`git push`, `firebase deploy`/`firestore:delete`, `git reset --hard`,
`git clean -f`, `checkout|restore .`, `rm -rf`, `del /s /q` — the tool call is
rejected before it executes. **This is a hard block with no in-app approval
path.** If you hit it: do not tell the user "confirm or approve the action" —
there is nothing to click. Tell them plainly that the command was blocked by
design and that to actually run it, they need to run it themselves in a real
terminal, or ask their Claude Code session to run it (both of those still
require the user's own explicit confirmation, per this same rule — the point
is that no AI agent pushes to `main` or touches production unattended, ever,
from any channel). See `.agents/HOOKS_SCHEMA.md` for how this was verified.

## Design System v2

All UI work uses the tokens in `src/styles/colors.ts`, `src/styles/typography.ts`,
`src/styles/radii.ts` (`COLOR`, `TEXT`, `BORDER`, `BACKGROUND`, `SURFACE`,
`FONT`, `TYPE`, `RADIUS`, `CARD_RADIUS`). No raw hex, no raw Tailwind color
utilities, no reintroducing the deprecated `TYPOGRAPHY`/`UI_ELEMENTS`.

## Before every commit

1. `npm run build` (web) — and `./gradlew` build(s) if `android/` changed.
2. `npx tsc --noEmit` — report errors honestly; don't claim clean if it wasn't.
3. State exactly which files changed and why, including incidental changes.
4. Only commit after the above are shown to pass, not assumed to pass.

## Known open risk (as of 2026-08-02)

`android/app/build.gradle` has `minifyEnabled true` for release. A forced,
non-cached `./gradlew :app:assembleRelease` succeeds, and the resulting APK's
real signer cert (`apksigner verify --print-certs`) matches the hardcoded
`UPLOAD_KEY_SHA256` in `MainActivity.java` byte-for-byte — both confirmed on
2026-08-02, not assumed. What's still unverified: Google Sign-In / Firestore /
RevenueCat working correctly at *runtime* under R8 obfuscation. A successful
build does not prove that; R8 can silently break reflection-based code with
no build error. No device or emulator was available to test this. Install the
release APK on a real device and exercise sign-in, a Firestore read/write,
and a RevenueCat call before a Play Store release.
