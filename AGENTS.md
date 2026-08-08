# Agent Instructions — Vaelor

This file is for any AI coding agent working in this repository (Antigravity,
Codex, Cursor, or otherwise). `CLAUDE.md` in this same directory is the fuller,
canonical ruleset — read it too. This file exists because not every tool is
guaranteed to discover or follow that filename, so the rules that matter most
are restated here directly.

## Core Operating Rules

These nine are the same set `.agents/PROMPT_PREAMBLE.md` holds and
`.agents/hooks/pre-invocation-context.sh` auto-injects on the first turn. They
are restated here because the `agy` CLI reads this file but does **not** run
hooks — confirmed 2026-08-04 by asking it to quote rule 9, which it correctly
reported never receiving. **Three copies now exist; keep them in agreement.**
The preamble file is the canonical one and carries the incident behind each
rule.

1. **SCOPE**: Change only what the task names. Notice another problem? List it
   at the end — do not fix it. No tidying imports, no reformatting, no refactor
   you were not asked for.
2. **GATE**: If this is an audit, review, or analysis task, make no edits at
   all — report findings and stop. If it is an implementation task, this rule
   does not apply; do the work.
3. **EVIDENCE**: Never say a build, test or check passed unless you ran it this
   turn and pasted the real output. Expanded in "never claim done without
   proof" below.
4. **LOOK, DO NOT ASSUME**: "Is this used?" is a tool call, not a judgement.
   Expanded in "Proposals and recommendations need the same proof as code".
   **This covers status lines too.** A task in `.agents/READY_TASKS.md` marked
   "open" may already be done — check the code before reporting it as
   outstanding. And the half that actually fixes it: **when you finish a task,
   mark it DONE in the same commit, with the hash.** Tasks 6, 7 and 8 were all
   completed on 2026-08-05 and none were marked, so the next session was told
   to redo all three.
5. **COMMANDS** run from the repo root, in the foreground, one at a time. Wait
   for each to finish; never run a check in the background, never launch via
   `schedule`, background tasks, parallel execution, or any other asynchronous
   mechanism, and never start a second while the first runs. Seven stacked
   `npx tsc --noEmit` processes took the machine to 94 °C on 2026-08-04. Never
   delegate verification commands to a background agent/task merely to save time.
   If a verification command is already running in the background, do not start
   another verification command; stop and report the violation immediately.
   Required verification sequence for implementation tasks: 1. `npm test`,
   2. `npm run lint`, 3. `npm run build` (each finishing in the foreground before the
   next begins). Use `npm run lint`, not a bare `npx tsc`.
   The set: `npm test` (vitest, 236 tests, ~2s) · `npm run build` · `npm run lint` (tsc) ·
   `npm run lint:code` (eslint) · `npm run deadcode` (knip) ·
   `npm run android:compile` / `npm run android:release`. Never invoke
   `./gradlew` directly — it lives in `android/` and needs `JAVA_HOME`.
6. **DISCLOSE** at the end, every time: every file changed (including any
   changed then reverted), anything you set up that **outlives this session**
   (a scheduled task, a background job, a config or settings change), anything
   unverified, any command that failed.
7. **"I COULD NOT VERIFY" IS A GOOD ANSWER**. A false claim is not. Not knowing
   is reportable; guessing to fill the gap is not.
8. **PLAIN ENGLISH**: Write reports in short sentences, everyday words, one idea per sentence — but keep every file:line, number, quoted line, and raw command output exactly as-is, and keep any hedge you actually mean.
9. **EDIT IN PLACE**: Never rewrite a whole file to change a few lines — no `(Get-Content f) -replace ... | Set-Content f` or any read-everything/regex/write-everything pass. Use the targeted edit tool. `src/App.tsx` is ~198 KB and rewriting it whole forces a full re-index and antivirus rescan every time.
10. **IF YOU CHANGED CODE, END WITH BEFORE / AFTER IN PLAIN ENGLISH**, written
    for someone who does not read code. **Use a real example with real
    numbers, and carry the same example through both halves** — that is the
    part that gets skipped and the part that matters. "Returns null instead of
    an empty array" tells a reader nothing; "a user with 8 saved meals who
    deletes one used to end up with 0" tells them everything.

    Four parts: **BEFORE** — what happened before, as a short story with real
    values, old line quoted at the end of it. **AFTER** — what happens now,
    same example run through again, new line quoted. **WHAT THE USER NOTICES**
    — the visible difference, or "nothing, this is invisible to them" if that
    is true; say which. **WHAT THIS COULD BREAK** — the honest risk; "nothing"
    only with a reason.

    Everyday words. If a technical term is unavoidable, explain it in the same
    sentence — not "the mock violated the interface type", but "the fake test
    data wrote the age as text ("30") where the code expects a number (30)".
    A worked example of the expected standard is in
    `.agents/PROMPT_PREAMBLE.md` under rule 10.

    One block per *change*, not per line — twenty call sites edited the same
    way is one before/after. Skip it for audits and read-only work; there is
    no "after".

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

## Every incident in this file is CLOSED, with exactly one exception

Read this before treating anything in this file as work to be done.

The incident-derived rules in this file (and in `CLAUDE.md`) describe bugs that
were **found, fixed, and shipped**. They are here so the same mistake isn't
made a third time — they are *constraints on how you write new code*, not a
list of defects awaiting a fix. The fix is already in the repo, usually with a
comment at the site explaining it.

The one exception is the final section, "The ONLY open risk in this file,"
which is genuinely open and is priority #1 in `CLAUDE.md`. Everything between
here and there is history.

On 2026-08-03 an agent was asked for improvement proposals and returned ten,
of which eight were paraphrases of sections of this file, presented as newly
discovered risks. One reproduced this file's on-device timing measurement
("customer-info resolved before the profile fetch") as if it were its own
finding, proposing a sequence-gate fix — for a race that is already closed at
`src/utils/revenuecat.ts:325` (`if (!previous || !previous.subscriptionTier)
return {};`), with a comment above it citing that same measurement. Another
proposed auditing three named components for closure-spread `setState`; none
of the three contain the pattern. A single `grep` would have killed it.

If a rule in this file describes a bug, assume it is fixed and go find the fix
before proposing anything about it.

## Proposals and recommendations need the same proof as code

"Never claim done without proof" applies to claims about what the codebase
*needs*, not just claims about what you changed. A proposal is an assertion
about the current state of the repo, and it is wrong just as often.

Before proposing any improvement, audit, or refactor:

- **Grep for it first.** If you're proposing error boundaries, search for
  `ErrorBoundary`. If you're proposing atomic writes, search for `writeBatch`
  and `runTransaction`. If you're proposing a validation layer, open one of the
  parsers and see what it already validates. Most of the obvious ideas for this
  repo are already implemented, frequently because they were implemented the
  hard way after an incident.
- **Cite `file:line` for the gap.** Every proposal must point at real code and
  say what it does today and why that's insufficient. "Without a custom backend,
  client-side writes risk X" is a description of the architecture, not evidence
  of a defect. If you can't cite the line, you haven't found a problem.
- **Name the files and verify the pattern is in them.** Don't list plausible
  filenames as the affected surface. Open them.
- **A code path existing is not the same as a user reaching it.** On
  2026-08-04 a spec was written around "guest" users, from `uid ?? "guest"` in
  `usageLimits.ts` and a `uid: "guest"` return at `firebase.ts:279`. **Vaelor
  has no guest mode.** `App.tsx:3044` gates the app on
  `isAuthed={!CLOUD_SYNC_ENABLED || !!user}`, and `CLOUD_SYNC_ENABLED` is true
  whenever Firebase is configured — so that branch is a dev/unconfigured
  fallback no shipped user can reach. Before designing around a state, find the
  gate that admits someone to it.
- **Don't recycle this file's evidence as your own.** If your justification is
  a measurement, an incident, or a code snippet, it must come from something
  you ran or read in the source this session — not from `AGENTS.md`,
  `CLAUDE.md`, or `docs/project/`. If you're restating a documented incident,
  say so and link it.
- **Check the priority list before proposing anything at all.** `CLAUDE.md`
  has a current, ordered priority list. A proposal that isn't on it, and isn't
  a defect you can cite, is noise — and proposing CI infrastructure for a repo
  with no `.github/` directory and a solo developer is a detour, not a plan.

Fewer, evidenced proposals beat a comprehensive list. Three real ones with
line numbers are worth more than ten that describe good practice in general.

### The question shapes that actually work here

Open-ended "what should we improve?" is the worst-performing request against
this repo, for a structural reason: the search space is unbounded, checking
whether something is already implemented costs more reading than generating a
plausible answer does, and `CLAUDE.md`/`AGENTS.md` hand over a ready-made list
of real-sounding problems. The cheapest passing-looking answer is a summary of
the docs. That is the failure documented above, and rewording the request
doesn't fix it.

Bounded questions work instead — finite answer set, answerable only by reading
specific code, and wrong answers visible on inspection. If you are asked
something open-ended, propose narrowing it to one of these first:

**Enumerable sweep** — fixed target set, one verdict per item.
> Role: auditor. Objective: list every `catch` in `src/utils/` that swallows an
> error without logging or surfacing it. Instructions: one line per finding as
> `file:line` plus what is swallowed; quote the catch body; no recommendations.

**Path trace** — forces execution-order reading, output is checkable.
> Objective: trace cold launch for a user with a Firestore profile and empty
> localStorage. Instructions: list every localStorage and Firestore write in
> execution order with `file:line`; flag any two that write the same key.

**Consistency check across a known set** — cannot be answered generically.
> Objective: `getCachedPaidEntitlementVerification()` is called at six gating
> sites. Instructions: for each, state how it handles the "unknown" verdict.
> Flag any that differ.

**"User does nothing" trace** — the default path, where the notification bug
above actually lived.
> Objective: for <feature>, trace what happens for a user who installs the app
> and never touches a setting. Instructions: name every branch that never runs.

Three mechanics that apply to any of them:

- **Quote the evidence per item.** Three lines of real code per finding.
  Quoting is checkable in seconds and makes fabrication expensive; prose isn't
  and doesn't.
- **Demand evidence for a CLEAN verdict too, not just for findings.** Learned
  2026-08-04 on the analysis-engine sweep. The prompt asked for `file:line` and
  quoted code "for every place where it can go wrong" — so a function with no
  problems required no proof at all. The reply was eight sections of "No issues
  found. Verdict: DEFINED", with no line numbers anywhere. It turned out to be
  **correct** — the engine really is well-guarded — but that could only be
  established by redoing the entire audit by hand, which is exactly what the
  format exists to avoid. A right answer and an invented one were
  indistinguishable on the page. Require the guard to be quoted:
  *"if this function is safe, quote the specific check that makes it safe —
  `if (foodDayKeys.length > 0)` at line 372, not the word 'guarded'."*
  A clean verdict should cost as much to fake as a finding does.
- **Cap the count.** "The 3 best" beats "a list." Ten items is itself evidence
  that coverage was optimised over verification.
- **State the expected count up front, and demand a correction if it differs.**
  Not the same as capping. For a sweep, count the target set yourself first
  (`grep -c`) and put the number in the prompt: "there are 28; if you get a
  different number, say so and show your counting command." This converts the
  answer into something checkable in one second, before reading any of it —
  fewer rows means sites were skipped, more means they were invented. It also
  removes the incentive to stop early on a long list.

**Confirmed working 2026-08-04.** The enumerable sweep above was run for real
against `storageSync.ts` / `revenuecat.ts` / `usageLimits.ts` (28 catch sites,
count stated in the prompt, full preamble attached). Result: 28/28 returned,
every line number exact, every quoted catch body verbatim, no invented sites,
no scope drift, no edits, and a Disclosure section whose "nothing to disclose"
was actually true. It also got the hardest call right unprompted —
`usageLimits.ts:255`, where `usageMutex = run.catch(() => undefined)` keeps the
queue alive after a rejection while the caller still receives the original
rejected promise. This is the first recorded run where a non-trivial judgment
on real source came back correct. The shape works; use it.

**What the sweep cannot do, and don't ask it to.** The value that came out of
that run was not in the table — it was in what the table implied once someone
grepped across the rest of the repo: that `safeSetItem` returns a failure
signal 85 of its 87 callers discard, and that `loadDeletedLogIds`'s deliberate
`null`-instead-of-empty fix was never applied to its six sibling loaders.
Neither is visible from inside the three audited files. Sweep first, synthesise
second, and keep them as separate requests — a prompt that asks for both gets
a worse version of each.

**Confirmed on an implementation task 2026-08-04, not just audits.** Task 1 of
`.agents/READY_TASKS.md` was handed over as the preamble plus one line —
"Implement task 1, follow it exactly." It changed six function signatures and
17 call sites across four files. Re-verified here rather than taken on report:
`tsc --noEmit` clean, `npm run build` green, every loader correct, both
data-loss paths closed, the `if (!local) return []` early returns correctly
left alone. Three clean runs now — two bounded audits and one implementation.
The pattern that works is the same each time: full preamble, a spec written in
advance, and a fixed target set.

**Prefer a tool that enumerates over a count you wrote down.** The
stated-expected-count mechanic above has a failure mode discovered on its
second use: *the stated count can be wrong.* The spec said 16 call sites;
there were 17. `ProfileDrawer.tsx:76` passed `loadNotificationPrefs` as a bare
function reference — `useState<NotificationPrefs>(loadNotificationPrefs)`, no
parentheses — so a `grep "name("` could not match it. Counting call sites by
grepping for `name(` will always miss references passed as callbacks, to
`useState`, `.then()`, `map()`, or an event handler.

The spec survived that mistake because it ordered the work so the **compiler**
did the enumerating: change the signature first, then let `tsc --noEmit` list
every site that no longer type-checks. A missed site becomes a build error
instead of a silent gap. Where such an ordering exists, use it and make the
stated count a cross-check rather than the source of truth. Where it does not
(a sweep of `catch` bodies has no compiler equivalent), the stated count is
still the best available check — just do not mistake it for a guarantee.

**Disclosure holds under analysis and slips under implementation.** Both audit
runs ended with a proper Disclosure section, one of which correctly said
"nothing to disclose." The implementation run did not produce one at all — just
two summary bullets. It did mention the extra `ProfileDrawer.tsx` edit, but
parenthetically rather than as a disclosed file change. That is the exact file
and the exact omission behind rule 6. The lesson is not "it ignored the rule" —
it followed rule 6 twice — but that disclosure discipline is weakest precisely
when files actually change, so check the file list yourself with `git status`
after any implementation run. It also deviated from the spec without saying so:
told to skip one collection's upload on a failed read, it returns from the whole
function. Defensible, safer, and undisclosed. **A deviation from the spec is a
thing to disclose, not a judgment call to make silently** — say that in the task
body if it matters.

**Batching several bounded sweeps into ONE prompt works. Tested 2026-08-04.**
The Aug 3 failure was *unboundedness*, not volume — those are different
variables and only the first one hurts. Four sweeps were sent in a single
prompt (`syncUserOnLogin` trace, `subscription.ts`'s 15 exports,
`safeSetItem`'s 87 callers filtered to the load-bearing ones,
`trainingEngine` + `trainingDatabase`'s 3 exports). All four sections came
back complete, with the stated counts hit exactly, quoted code throughout, and
every clean verdict carrying its guard.

Two things make that result stronger than it looks. It ran on **Gemini 3.6
Flash**, not the Pro model behind the previous four clean runs. And it was via
the **`agy` CLI, which does not execute `.agents/hooks.json`** — the nine rules
had to be pasted by hand. So the structure held with a weaker model and no
automatic rule injection.

Practical upshot: batch sweeps freely, as long as each one keeps its own fixed
target set and its own countable frame. Do not batch a sweep with an
open-ended question; that reintroduces the thing that actually fails.

**`agy` (the CLI) reads `AGENTS.md` and `CLAUDE.md` natively but runs no
hooks.** Confirmed 2026-08-04 by asking it to quote rule 9, which exists only
in the hook and `PROMPT_PREAMBLE.md`: it correctly said it had been given no
such list. It *did* produce a Disclosure section unprompted, because that
convention is documented in this file. Consequences: paste the preamble
manually in the CLI, and note that `post-edit-check.sh` does not fire there —
which also means the stacked-typecheck problem cannot occur in that surface.

**Line numbers drift by one. Three occurrences on 2026-08-04**, across
different runs and both models: `saveFoodLogs` reported at 191 (actual 190),
and `SLEEP_LOGS`/`WEIGHT_LOGS` `safeSetItem` calls at 201/206 (actual
202/207). Every other line number in those same reports was exact, so this is
not systematic drift — it is occasional, which is worse, because it defeats
pattern-matching. **Always spot-check two or three line numbers against the
file before acting on a report.**

**Filters are where it under-reports.** Asked to filter 87 `safeSetItem`
callers down to the load-bearing ones, it returned 10 and missed
`storageSync.ts:348` (`WEEKLY_SNAPSHOTS` — user-generated recovery reports).
The real answer was 11. A filtered sweep has no count to check against, which
is exactly what makes the stated-count mechanic work elsewhere — so when the
output is a filtered subset, verify the boundary cases yourself rather than
trusting the total.

**Design the verdict labels to be genuinely exclusive.** That run asked for
"exactly one of LOGGED / SURFACED / SILENT". `storageSync.ts:184` both logs a
warning *and* returns `false` for the caller to check, so it qualified as two
of them; forcing one label hid that it is the best-behaved site in the file.
If categories can overlap, either allow multiple or order them explicitly
("if it both logs and returns a signal, say SURFACED").

A good answer is a table of `file:line` + quoted code + one-sentence verdict.
If a finding has no line number, it did not survive verification — drop it
rather than padding the list with it.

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

## Writing a new task spec: `.agents/SPEC_RECIPE.md`

Every spec in `.agents/READY_TASKS.md` was written by hand in a Claude Code
session, and that access ended 2026-08-06. `SPEC_RECIPE.md` is that process as
a checklist. Its one rule is **measure, never calculate**: every expected value
in a spec comes from running a throwaway probe and reading its output. On
2026-08-05 that step, plus adding a fixture either side of every threshold,
produced all five of the day's non-obvious findings — including a documented
4500 cap that returns 4501, and a recovery score that fell from 85 to 50 when a
user logged one perfectly on-target meal.

Read it before writing a spec. Do not skip its step 2.

## The test suite is a record of real incidents — do not edit tests to pass

Added 2026-08-05. `npm test` (vitest, 236 tests across 9 files, ~2s). It covers
the storage layer — `storageSync.ts`, `templates.ts`, `recentFoods.ts`,
`usageLimits.ts` — entitlement resolution (`subscription.ts`), the calorie and
macro maths (`bioCalculators.ts`), the recovery scoring engine
(`recoveryEngine.ts`), and training volume (`trainingEngine.ts`).

**Why it exists.** `tsc` and `eslint` can only catch a malformed answer. They
cannot catch a *wrong* one. `loadCachedTemplates() ?? []` type-checks
perfectly, lints clean, builds green — and erased a paying customer's saved
meals on every delete. Every test in `templates.test.ts` is that bug, or one of
its siblings, written down so it cannot come back quietly.

**The rule the suite encodes**, which matters more than any individual test:

> **Never derive a write from a read that failed.**

A loader that could not read storage returns `null` ("unknown"), never `[]`
("empty, and I'm sure"). Any caller that gets `null` must write nothing at all.
The assertion is `writesTo(key) === 0`, not "the stored value is still right" —
a write that throws also leaves the value right, and would hide the bug.

**If a test fails, fix the code.** These are not style preferences and they are
not scaffolding. If you genuinely believe a test asserts the wrong thing, say
so explicitly and stop — do not edit it and report the work as done. Deleting
or weakening a test to get a green run is the single worst thing that can
happen to this repository, because it removes the only check that survives
after the reviewer stops reviewing.

**`subscription.test.ts` is the other half, and it is a different argument.**
It executes the state table in `subscription.ts`'s own doc comment, case by
case. That module treats `subscriptionTier` on the user doc as an UNTRUSTED
CACHE — the client writes it, there is no backend — so it corroborates a stored
`premium` against `entitlementSource` and a live store check. Each of those
checks removes either a churn path or a forgery path, and any of them can be
deleted without the code looking wrong afterwards. Case 4 (`premium` with no
source → `free`) is the one that matters most: it is simultaneously how a
cancelled subscriber is actually persisted and what a hand-forged
`subscriptionTier: "premium"` write looks like.

**When you add behaviour to those five files, add a test.** Verified 2026-08-05
by reintroducing five real defects and watching each turn the suite red — the
only reason to trust it when it is green. (Mutations applied and measured by
Claude Code; the suites themselves were written by `gemini-3.6-flash-high` from
hand-written specs. See `.agents/PROMPT_PREAMBLE.md` § "Which model produced
this evidence" — attribution matters now that more than one model runs here.)

| Defect reintroduced | Caught by |
|---|---|
| `?? []` in `markTemplateDeletedLocally` | 1 test |
| degraded path relabelled `enforcement: "cloud"` | 2 tests |
| corroboration check dropped (any stored `premium` accepted) | 4 tests |
| `entitlementSource: "none"` allowed to corroborate | 2 tests |
| `promo` treated as store-backed (comps demoted by the store) | 1 test |

That last one would have silently locked the dev QA account out of Plus.

### An assertion that compares two outputs of the same function proves less than you think

Found 2026-08-05, in `bioCalculators.test.ts`, immediately after that suite was
delivered with all six of its required mutations caught. Two further mutations
were applied afterwards and the suite stayed **fully green on both**:

| Mutation | Result |
|---|---|
| Longest timeline band `0.50` → `0.70`, in both the named table (`:165`) and the fallback parser (`:176`) | 142 passed |
| Female FFMI "Advanced" band `< 21` → `< 20` — a whole category shifts | 142 passed |

Neither is exotic. Both are one-character edits to a lookup table, and both
change what real users see.

**Why they slipped through.** The two tests covering that behaviour assert one
output against another output of the same function:

```ts
expect(week30.targetCalories).toBe(year1.targetCalories);   // both moved together
expect(male.ffmiCategory).not.toBe(female.ffmiCategory);    // passes for any pairing
```

A mutation that moves both sides keeps the equality true. `not.toBe` is weaker
still — it holds for every wrong answer except one.

**The rule:** every assertion needs an anchor the code cannot move — a literal
value you wrote down. Relative assertions are fine *when one side is a
literal*: `expect(veryActive / sedentary).toBeCloseTo(1.65 / 1.2, 2)` in that
same file caught its mutation immediately, because `1.65 / 1.2` is a constant,
not a second call. Comparing two calls to each other, with no literal anywhere,
tests only that the function is consistent with itself — which it always is.

**This was the spec's fault, not the implementer's.** Task 6 in
`.agents/READY_TASKS.md` said "assert the RELATIVE relationship rather than a
magic number where you can", and asked for two fixtures "landing in different
categories". Both tests follow that instruction exactly. The advice was wrong.
When writing a spec, ask for the expected value, not the expected relationship
— and if you catch yourself writing "assert that X differs from Y", write down
what X and Y actually are instead.

### One fixture per band tests the middles, not the boundaries

Same day, one layer deeper, and this one survived the first fix. Task 7
replaced both weak assertions with measured value tables — a row per FFMI
category, both genders, all five bands. The timeline mutation started failing
immediately. **The FFMI mutation still passed**, and the implementer said so
plainly rather than reporting the task complete:

> This mutation STILL PASSES (142/142 passing). The rewrite has not achieved
> anything for this mutation because the provided test table skips the FFMI=20
> band entirely.

That diagnosis is correct. Changing the female "Advanced" ceiling from `< 21`
to `< 20` only reclassifies an adjusted FFMI **between 20 and 21**. The table
had a row at 19 and a row at 21; both keep their category either way, so
nothing moved. Full band coverage, zero boundary coverage.

**The rule:** a table with one representative per band proves each band's
middle works. It cannot detect a threshold that moved, because a moved
threshold only changes answers inside the range it crossed. **To catch a
boundary, you need a fixture inside the boundary** — `bioCalculators.test.ts`
now carries a row at weight 83 (adjusted FFMI 20.49) for exactly that, labelled
as a boundary guard so it does not look redundant and get "tidied" away. Add
one whenever you add a band.

**And the honest-failure report is the point.** `.agents/PROMPT_PREAMBLE.md`
records that across 200 commits, the number of times this repo's agent
volunteered "could not verify", "untested" or "I was wrong" was **zero**. Here
it volunteered "the rewrite has not achieved anything", unprompted, in a report
it could have ended one heading earlier and looked successful. That is rule 7
working, and it is the only reason this gap was found on the same day rather
than by a user with a misclassified physique.

## Before every commit

1. `npm test` — vitest, ~2s. Cheapest check here and the only one that catches
   a wrong answer rather than a malformed one.
2. `npm run build` (web) — and `npm run android:compile` / `android:release`
   if `android/` changed. Never `./gradlew` directly.
3. `npm run lint` (tsc `--noEmit`) — report errors honestly; don't claim clean
   if it wasn't.
4. State exactly which files changed and why, including incidental changes.
5. Only commit after the above are shown to pass, not assumed to pass.

## The R8 runtime risk — CLOSED 2026-08-04

This section used to be the one open item in this file. It is now closed by
device evidence, and is kept as the record of how.

`android/app/build.gradle` has `minifyEnabled true` for release. A forced,
non-cached `./gradlew :app:assembleRelease` succeeds, and the resulting APK's
real signer cert (`apksigner verify --print-certs`) matches the hardcoded
`UPLOAD_KEY_SHA256` in `MainActivity.java` byte-for-byte — both confirmed on
2026-08-02, not assumed. What that did **not** prove was Google Sign-In,
Firestore and RevenueCat working at *runtime* under R8 obfuscation, since R8
breaks reflection-based code with no build error.

On 2026-08-04 that was tested properly: release APK installed on a physical
Xiaomi 2201116PI over wireless debugging, package confirmed to carry no
`DEBUGGABLE` flag (so the strict signature path really executed), two full
sessions, and a genuine force-stop verified via `stopped=true` plus a changed
PID before the cold start. Firebase initialized, the Capacitor bridge started,
the signature check passed, Google Sign-In completed, a 4-meal template wrote
to Firestore, and both the session and the data came back intact after the
cold start. The RevenueCat SDK reached its own backend and returned a parsed
`ConfigurationError` about missing Play products — the expected result, and
positive evidence the SDK survived obfuscation, because a broken one throws
rather than diagnoses. Grepping both sessions for `ClassNotFoundException`,
`NoSuchMethodException`, `NoSuchFieldException`, `Unable to instantiate` and
`FATAL` returned zero hits.

**What this does not cover.** The APK was sideloaded and signed with the
upload key. Play re-signs uploaded builds with a different key, and
`MainActivity.java`'s `PLAY_APP_SIGNING_SHA256` is still the `REPLACE_ME`
placeholder, which the check skips — so a Play-distributed build currently
matches no authorized fingerprint and would `finish(); System.exit(0)` on
every launch, for every user. Tracked as B8 in `KNOWN_BUGS.md`. Do not read
2026-08-04's result as "the release build is ready to ship." It is ready to
sideload.
