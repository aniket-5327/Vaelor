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

**A technical hard-block for this was built and tested working on 2026-08-02**
(`.agents/hooks/guardrail-pretooluse.sh`, `PreToolUse` on `run_command`,
`{"decision":"deny"}`) but was removed the same day at the user's explicit
request: it had no in-app override, so a legitimate push required leaving
the tool entirely, which was worse than the problem it solved. See
`.agents/HOOKS_SCHEMA.md` for the full verification history if reintroducing
something like this — don't rebuild the same no-override version.

## Design System v2

All UI work uses the tokens in `src/styles/colors.ts`, `src/styles/typography.ts`,
`src/styles/radii.ts` (`COLOR`, `TEXT`, `BORDER`, `BACKGROUND`, `SURFACE`,
`FONT`, `TYPE`, `RADIUS`, `CARD_RADIUS`). No raw hex, no raw Tailwind color
utilities, no reintroducing the deprecated `TYPOGRAPHY`/`UI_ELEMENTS`. This
also covers raw arbitrary-bracket utilities that aren't colors —
`rounded-full` instead of `${RADIUS.full}`, `text-[10px]` instead of a real
`TYPE`/`FONT` step. If no existing token matches, say so explicitly instead
of inventing a one-off bracket value.

## A green build is not proof a UI change looks or works right

`tsc`/`npm run build`/a Gradle compile prove the code is syntactically valid.
They cannot catch a control that renders with no visible fill, a broken
layout, or a toggle nobody can see the state of — Tailwind class mistakes
like that compile perfectly and fail silently. This exact thing happened: a
new toggle switch's thumb was styled with `text-*` color utilities and no
`bg-*`/`bg-current`, so it rendered invisible — while a working toggle 280
lines earlier in the *same file* used an explicit `bg-white` thumb that
would have been the obvious thing to copy.
- Before adding a new UI control (toggle, modal, card, form element), search
  the file and nearby components for an existing instance of the same
  pattern first. Match its approach instead of inventing a new one — a
  second, slightly-different implementation of something that already
  exists correctly is itself a defect, not just a style nit.
- After any visual change, actually render it (dev server + browser,
  screenshot or read the DOM) and look at the result. If the screen can't be
  reached in the tool being used (auth-gated, native-only, etc.), say so
  explicitly rather than reporting the change as verified.

## Trace the "user does nothing" path, not just the happy path

A feature that's gated behind a permission, a default-enabled toggle, or an
async check has more than one path through it — the one where the user
interacts, and the one where they never touch anything and the defaults
just apply. Both need to actually work. This exact thing happened: a
notification feature shipped with all three reminders `enabled: true` by
default, but the permission request was wired to fire only from the
toggle's off→on handler — so for any user who never manually flipped a
switch, permission was never requested and nothing was ever scheduled,
while Settings displayed all three as "on." The code was internally
consistent with its own stated rule ("never request permission on cold
launch") and still didn't work, because no path covered the default state.
Before calling a permission/toggle-gated feature done, trace: what happens
if the user installs the app and changes nothing?

## React state updates from UI event handlers can race each other too

The existing async-ordering rule above (RevenueCat vs. Firestore) is about
two *background* operations resolving out of order. The same class of bug
also happens synchronously in the UI: a handler that reads current state
from a closure (`{ ...someState, [key]: newValue }`) and calls `setState`
with it is vulnerable if two instances of that handler can fire before a
render commits — e.g. a user tapping two toggles in quick succession. Each
handler computes its update from the same stale snapshot, and whichever
`setState` call lands last silently overwrites the other's change. Use the
functional updater form (`setState(prev => ({ ...prev, [key]: newValue }))`)
for any state that more than one handler in the same component can touch.

## Don't read state back out of a throwaway setState updater

A functional `setState(prev => ...)` updater is not invoked synchronously at
the call site — React defers it to the render/commit phase. Code shaped like
`let x; setState(prev => { x = prev.foo; return prev; }); use(x)` reads `x`
before the updater has ever run, so `x` is always the pre-update value, not
the "fresh" one it was trying to capture. This exact mistake shipped as a fix
for a *different* bug: a handler tried to read the current toggle state this
way to decide whether to flip it, and because the read always came back as
the initial value, every tap forced the setting to `enabled: true` — the
toggle could never be switched back off. If a handler needs to read current
state to decide on an async side effect (e.g. whether to request a
permission) before committing a change, read it from the render closure
directly instead. Only use the functional-updater form for the actual write,
and compute the toggled/derived value fresh *inside* that updater (`!prev.x`,
not a value computed outside it) so the write itself can't be corrupted by a
concurrent update to unrelated state.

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
