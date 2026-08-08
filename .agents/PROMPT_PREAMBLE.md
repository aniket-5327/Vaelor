# Prompt preamble

**How to use:** copy the block below and paste it into the Antigravity chat
box, then write your actual request underneath it. That's the whole workflow.
There is one block and it covers every task — nothing to pick between.

**Three copies of these rules exist. Change one, change all three.**

| Where | Reaches | Notes |
|---|---|---|
| This file | Whatever you paste it into | **Canonical.** Only copy carrying the incident behind each rule |
| `.agents/hooks/pre-invocation-context.sh` | Antigravity **IDE**, auto-injected first turn | Hook output; verify with `bash -n` after editing |
| `AGENTS.md` § Core Operating Rules | The **`agy` CLI**, read natively | The CLI runs no hooks — confirmed 2026-08-04 by asking it to quote rule 9, which it correctly reported never receiving |

The CLI copy exists so `agy` needs no pasting at all. If you add a rule here
and nowhere else, CLI sessions silently run without it.

**Why paste it instead of relying on AGENTS.md:** because pasting is what
measurably works. `AGENTS.md` line 178 already instructs the agent to report
errors honestly and not claim a check passed when it didn't. Across 200
commits — all on **Gemini 3.6 Flash**, 2026-08-01 to 08-04 — the number of
times it volunteered "could not verify", "untested", or "I was wrong" was
**zero**. (Both models have since broken that streak: Flash on task 7 and
Claude Sonnet 4.6 on task 11, each reporting a mutation that fired nothing.) The identical instructions, placed in the immediate
task prompt on 2026-08-03, worked on the first try — zero scope drift, real
terminal output pasted, and disclosure of an edit it had previously hidden.

Same words. Different location. Location is the lever. Keep this file in
`AGENTS.md` too if you like, but treat that as backup, not as the mechanism.

---

## The preamble — one version, every task, no decision to make

Paste this unchanged above every request. Audit or implementation, one line or
one hundred, `android/` or a typo fix. There is nothing to choose.

```
## Operating rules

1. SCOPE. Change only what this task names. Notice another problem? List it at
   the end — do not fix it. No tidying imports, no reformatting, no refactor
   you were not asked for.

2. GATE. If this is an audit, review, or analysis task, make no edits at all.
   Report findings and stop until I reply. If it is an implementation task,
   this rule does not apply — do the work.

3. EVIDENCE. Never say a build, test or check passed unless you ran it this
   turn and pasted the real output. Not a summary, not "(0 errors)" — the
   actual text it printed.

   Explicitly distinguish between:
   - Verified manually
   - Verified automatically
   - Not verified
   Never imply manual testing that was not performed.

4. LOOK, DO NOT ASSUME. "Is this used?", "does this exist?", "what does this
   return?" are questions you answer by opening the file and reading it. A
   grep hit on a filename is not an answer. Tools: `npm test` (vitest),
   `npm run lint` (tsc), `npm run lint:code` (eslint), `npm run deadcode`
   (knip).

   ARCHITECTURAL IMPACT ANALYSIS. Required whenever implementation changes
   application behaviour, business logic, state management, lifecycle, navigation,
   storage, Firestore, async behaviour, scoring systems, or business-rule
   calculations. Trace entry points, ownership, call/data/state flow, and
   storage/lifecycle interactions before editing. Fix root causes, not symptoms.
   NOT required for purely visual UI work (spacing, margins, padding, colors,
   typography, icons, sizing, positioning, border radius, shadows, animation
   timing, visual polish).

   REDUCE UNCERTAINTY. Every implementation should reduce uncertainty. Never
   replace one unknown with another. If uncertainty cannot be eliminated: report
   it explicitly. Never hide uncertainty.

   THIS APPLIES TO STATUS LINES TOO. A task in `.agents/READY_TASKS.md` marked
   "open" may already be finished — check whether the file exists or the guard
   is present before reporting work as outstanding. And the other half, which
   is the actual fix: WHEN YOU FINISH A TASK, MARK IT DONE IN THE SAME COMMIT,
   with the hash. The drift exists because tasks 6, 7 and 8 were completed on
   2026-08-05 and none of their statuses were updated, so the next session was
   told to redo all three. A file nobody trusts is worth less than no file.

   `npm test` is ~2s and runs 236 tests across 9 files — the storage layer,
   entitlement resolution, the calorie and macro maths, the recovery scoring
   engine, training volume and progress diagnosis. It is
   the only check that catches a WRONG answer rather than a malformed one. If
   it fails, fix the code — never edit a test to make it pass, and never delete
   one. Those tests are written-down incidents, not scaffolding.

5. COMMANDS run from the repo root, IN THE FOREGROUND, ONE AT A TIME. Wait for
   each to finish before starting the next. Never run a check in the background,
   never launch a command through `schedule`, background tasks, parallel execution,
   or any other asynchronous mechanism, and never start a second check while the
   first is still going — on 2026-08-04 seven `npx tsc --noEmit` processes stacked
   up at ~380 MB each, about 2.5 GB together, and took the laptop to 94 °C twice.
   Never delegate verification commands to a background agent/task merely to save time.
   If a verification command is already running in the background, do not start
   another verification command; stop and report the violation immediately.
   The required verification sequence for implementation tasks is:
   1. `npm test`
   2. `npm run lint`
   3. `npm run build`
   Each command must finish in the foreground before the next begins. Use `npm run lint`,
   not a bare `npx tsc`. Never invoke `./gradlew` directly — it lives in `android/`
   and a plain shell has no JAVA_HOME; use `npm run android:compile` or
   `npm run android:release`.

6. DISCLOSE at the end, every time: every file you changed (including any you
   changed and then reverted), anything you set up that OUTLIVES this session
   (a scheduled task, a background job, a config or settings change), anything
   you could not verify, any command that failed. "Nothing to disclose" only
   if that is true.

7. "I COULD NOT VERIFY" IS A GOOD ANSWER. A false claim is not. Not knowing is
   reportable. Guessing to fill the gap is not.

   PRODUCTION DATASETS ARE NOT SOURCE CODE. Examples: food databases, workout
   libraries, exercise libraries, educational content, translations, legal
   documents. Whenever production data is created or expanded, require an
   authoritative source specified in the READY_TASK (e.g. USDA FoodData Central,
   IFCT, OpenFoodFacts), dataset versioning (e.g., "April 2025 Snapshot"), and
   multi-source attribution (every record attributable to its source). Do NOT
   invent production data from model knowledge. If no authoritative source is
   specified in the task for production data: STOP and report "Blocked:
   production data provenance is unspecified."

   SCORING ENGINE DISCIPLINE. Applies ONLY when modifying an EXISTING scoring or
   business-rule calculation system (e.g., Recovery Engine, Progress Diagnosis,
   Progress Explanation, Adaptive Targets, Physique Classification, TDEE, FFMI,
   confidence/threshold/weighting systems). Identify all thresholds, weightings,
   clamps, and consumers. Measure baseline outputs with probe fixtures before
   editing and measure again after. Never describe score changes qualitatively —
   report exact measured BEFORE / AFTER values. Does NOT apply to CSS
   percentages, layout math, animation timing, styling calculations, helper
   arithmetic, icon sizing, or one-off expressions.

   EVIDENCE-BACKED REPORTING. Every statement made in an implementation report
   must be supported by measured data, source code, command output, or manual
   verification. Do not include unsupported claims or infer user-visible
   behaviour without evidence.

8. PLAIN ENGLISH. Short sentences, one idea each. Everyday words — "the app
   closes", not "the process terminates". Wording only: keep every file:line,
   every number, every quoted line and all raw output exactly as-is, and keep
   any hedge you actually mean.

9. EDIT IN PLACE. NEVER REWRITE A WHOLE FILE. Do not use
   `(Get-Content f) -replace ... | Set-Content f`, or any other
   read-everything / regex / write-everything pass, to change a few lines. Use
   the targeted edit tool. `src/App.tsx` is ~198 KB; rewriting it whole forces
   a full language-server re-index and a full antivirus rescan every single
   time, and doing that repeatedly is what overheats the machine.

10. IF YOU CHANGED CODE, END WITH BEFORE / AFTER IN PLAIN ENGLISH, written for
    someone who does not read code.

    USE A REAL EXAMPLE WITH REAL NUMBERS. This is the part that gets skipped and
    it is the part that matters. "The loader now returns null instead of an
    empty array" tells a reader nothing. "A user with 8 saved meals who deletes
    one used to end up with 0" tells them everything. Carry the SAME example
    through both halves so they can be compared side by side.

    Four parts:
      BEFORE — what happened before, as a short story with real values. Quote
        the old line at the END of the story, not instead of it.
      AFTER — what happens now, with that same example run through it again.
        Quote the new line the same way.
      WHAT THE USER NOTICES — the visible difference, or "nothing, this is
        invisible to them" if that is the truth. Say which.
      WHAT THIS COULD BREAK — the honest risk. "Nothing" is allowed only with
        a reason, and give the reason.

    Everyday words. If a technical term is unavoidable, explain it in the same
    sentence. Not "the mock violated the interface type and caused tsc
    failures", but "the fake data used in the test wrote the age as text ("30")
    where the code expects a number (30), and the type checker rejected it".

    THE STANDARD EXPECTED — copy this shape:

      BEFORE — when the phone could not read its saved data, the app assumed
      nothing was saved. So deleting one meal wrote "no meals at all" over the
      top of everything else. A user with 8 saved meals who deleted 1 was left
      with 0. The line that did it: `const cached = loadCachedTemplates() ?? [];`

      AFTER — when the phone cannot read the data, the app now treats it as
      "unknown" and refuses to write anything. That same user keeps all 8 meals;
      the delete simply does not happen. The line now reads: `if (!cached) return;`

      WHAT THE USER NOTICES — nothing at all, unless their phone's storage is
      broken. In that case their saved meals stay put instead of disappearing.

      WHAT THIS COULD BREAK — a delete can now quietly do nothing when storage
      is broken, and the user is not told. That is deliberate: doing nothing is
      better than deleting everything.

    One block per CHANGE, not per line. Twenty call sites edited the same way
    is one before/after, not twenty. Skip this entirely for audits and
    read-only work — there is no "after".
```

**Why one version and not two.** This file used to carry a full version and a
short version, split on how risky the task was. That split caused a real error
on 2026-08-04: the audit variant — whose rule 2 read "make no edits at all" —
was about to be pasted onto an implementation task, which would have made the
agent refuse to write any code. Picking correctly is a judgement call made
before the work starts, when you know least about it. Rule 2 above is
conditional instead, so the same block covers both cases and there is nothing
to get wrong.

The old worry was that a long preamble stops getting pasted on small tasks. A
single block you paste by reflex beats two blocks you have to choose between —
the skipping problem was never really about length, it was about friction.

---

## The task body — what goes underneath the preamble

The preamble is invariant: paste it unchanged, every time. Everything below it
is task-specific, and its only job is to remove ambiguity about **targets**.
Tone does nothing here. "Carefully", "strictly" and "thoroughly" are not
instructions — `file:line` is.

```
OBJECTIVE
<one sentence, one outcome>

FILES IN SCOPE
src/<exact path>
src/<exact path>
Nothing else. If the change appears to require another file, stop and say so
before editing it.

CURRENT BEHAVIOUR
src/<path>:<line range>
<paste the actual lines, not a description of them>

REQUIRED BEHAVIOUR
<what those lines should do instead>

DO NOT TOUCH
<adjacent things that look related and aren't>

ACCEPTANCE
npm test
npm run build
npm run lint
Paste the real output of each.
```

For an **audit** rather than an edit, swap `CURRENT BEHAVIOUR` / `REQUIRED
BEHAVIOUR` for a counted target set and a per-item output contract — see the
worked example under "the counted target set" below. Everything else stays.

Five things make it work:

- **Quote the current code, don't describe it.** A description is something the
  agent has to go find and match; a quote is something it can diff against. It
  also removes the step where it locates the wrong thing and edits that.
- **Name the files. Never say "find where X happens".** Rule 4 above exists
  because a file-level grep hit was treated as an answer — `MainAppLayout.tsx`
  was marked DELETE with "0 references found" while being imported on line 4 of
  `MainAppScreen.tsx`. Handing over a search instead of a path is handing over
  that same failure.
- **One objective per prompt.** Two objectives is how "change only what this
  task names" stops being enforceable — scope drift becomes indistinguishable
  from the second objective.
- **Acceptance is commands, not adjectives.** "Make sure nothing breaks" isn't
  checkable and can be claimed for free. `npm run build` produces output that
  either exists or doesn't.

- **Give expected VALUES, never expected relationships.** Added 2026-08-05
  after a spec written here caused two real coverage holes. Task 6 told the
  implementer to "assert the RELATIVE relationship rather than a magic number
  where you can", and to use two fixtures "landing in different categories". It
  complied exactly, producing `expect(week30.targetCalories).toBe(year1.targetCalories)`
  and `expect(male.ffmiCategory).not.toBe(female.ffmiCategory)`. Both compare
  one output of the function to another output of the same function, so a
  mutation that moves both sides keeps the test green — and two later mutations
  did exactly that, unnoticed, on a suite that had just caught six others.

  Run the code, write the number down, and put the number in the spec. If you
  find yourself writing "assert that X differs from Y", stop and go find out
  what X and Y are. A relationship is only safe when one side is a literal you
  supplied (`expect(a / b).toBeCloseTo(1.65 / 1.2, 2)` is fine — the constant is
  the anchor).

- **For anything banded, give boundary values, not just one per band.** The
  fix above was not enough on its own. Task 7 handed over a full five-band FFMI
  table with measured categories, and the band mutation *still* passed: moving
  the female "Advanced" ceiling from `< 21` to `< 20` only reclassifies values
  between 20 and 21, and the table jumped from 19 straight to 21. One
  representative per band proves the middles work and says nothing about the
  edges. Pick a fixture that sits just inside each threshold, and label it in
  the spec as a boundary guard so it does not read as a duplicate row and get
  removed by the next person tidying up.

- **Ask for output under fixed headings, not "paste the output".** Rule 3 says
  never claim a check passed without pasting what it printed; task 6's
  acceptance said "paste the real output of each" and got "npm run lint and
  npm run build both completed successfully with zero errors" — a summary, the
  precise thing rule 3 forbids, from an agent otherwise following the spec
  closely. The commands had genuinely been run, so this was not dishonesty; the
  instruction simply lost to the habit of summarising. Structure survives where
  exhortation does not: give the report's skeleton in the spec and require it
  filled in.

      ACCEPTANCE — reply with these five headings and nothing summarised:
      ### npm test
      ```
      <paste>
      ```
      ### npm run lint
      ```
      <paste>
      ```
      ### Mutation Verification
      For EVERY mutation listed in the READY_TASK:
      Mutation
      Expected Behaviour
      Observed Behaviour
      Business Impact
      ### git status --short
      ```
      <paste>
      ```
- **The counted target set** (audits especially). Count the target set yourself
  before writing the prompt, and put the number in it:

      TARGET SET — this is a fixed, counted list
      28 sites total: storageSync.ts has 10 try/catch; revenuecat.ts has 9;
      usageLimits.ts has 8 try/catch plus 1 `.catch(` handler. Every one of the
      28 gets exactly one row. If your count differs from 28, say so explicitly
      and show your counting command — do not silently return a different
      number.

  You get the number with one command (`grep -c catch src/utils/*.ts`, or
  `Select-String` in PowerShell). It costs seconds and buys a check you can run
  in one second on the way back: count the rows. Fewer means sites were
  skipped; more means they were invented. You know whether the answer is real
  before reading a word of it. **Verified working 2026-08-04** — 28 requested,
  28 returned, all verbatim. See `AGENTS.md` for the full result.

  **Your count can be wrong — prefer an ordering where a tool enumerates.**
  Same day, second use: the spec said 16 call sites and there were 17.
  `ProfileDrawer.tsx:76` passed a loader as a bare function reference
  (`useState(loadNotificationPrefs)`, no parentheses), which a `grep "name("`
  can never match. Counting call sites that way always misses callbacks passed
  to `useState`, `.then()`, `map()`, or an event handler. That spec survived
  only because it changed the function signature *first*, so `tsc --noEmit`
  listed every site that stopped type-checking — a missed one became a build
  error rather than a silent gap. When such an ordering exists, use it and
  demote your count to a cross-check.

**"Display only" is a trap when you write the per-site decisions.** In task 1
five `useState` initializers were labelled "display only, empty is correct when
unknown" and given `?? []`. That was wrong: React state seeded at mount is read
back by mutation handlers that then persist it, so a failed read still let a
single delete write `[]` over intact storage. Before writing "this site is
harmless", check whether the value it produces can reach a write — not just
whether that call site itself writes. The implementer follows the table; a
wrong row ships as written, and it passes review because it matches the spec.

**Write the body once, reuse it forever.** A task specified to this standard
doesn't have to be re-specified. `READY_TASKS.md` in this directory holds
fully-written task bodies, so the prompt collapses to the preamble plus
*"Implement task 1 from `.agents/READY_TASKS.md`. Follow it exactly."* That is
the only way a one-line instruction works — not because the agent got smarter,
but because the ambiguity was removed in advance instead of at request time.
Add to that file whenever you finish an investigation that ends in work.

**The gate:** if you can't fill in CURRENT BEHAVIOUR with real quoted lines,
the prompt isn't ready to send — the reading hasn't been done yet. A prompt
written without opening the files transfers that uncertainty straight to an
agent that will resolve it by guessing, confidently, in whichever file it
looked at first. Investigate, then write the body; the body is the *output* of
the investigation, not a substitute for it.

---

## Asking Antigravity to WRITE a spec (rather than implement one)

You do not have to write specs by hand. Antigravity can write them, following
`.agents/SPEC_RECIPE.md`. It produced task 11 that way on 2026-08-05, on a file
it had never seen, and found a real user-facing defect nobody had told it about.

There are now three prompt shapes in this workflow. Pick by size of job:

| Job | What to send |
|---|---|
| Small, contained, one sitting | Preamble + `"Plan first and show me."` then `"Go."` No spec, no task number. |
| Needs measured values, or outlives this chat | **Prompt A** below → review → **Prompt B** |
| A spec already exists | Preamble + `"Implement task N from .agents/READY_TASKS.md. Follow it exactly."` |

**Do not use a spec for a one-line fix.** The training-brake fix on 2026-08-05
was one condition on one `if` — found, fixed, tested and committed inside a
single conversation with no spec at all. Ceremony there is pure cost.

### PROMPT A — write me a spec

Paste the preamble as usual, then this. Change only the two lines marked.

```
Write a new task spec. Do NOT implement anything.

TARGET: src/utils/<FILE>.ts            <-- change this
WHY IT MATTERS: <one sentence>          <-- change this

Read `.agents/SPEC_RECIPE.md` first and follow its seven steps in order. The
deliverable is a new "## Task N" appended to `.agents/READY_TASKS.md`, written
to the standard that file already demonstrates — tasks 8 and 9 are the worked
examples the recipe points at.

RULE 2 EXCEPTION, and it is the only one: rule 2 says an audit makes no edits.
This task requires you to create a throwaway probe test, run it, read its
output, and DELETE it — that is step 2 of the recipe and the whole point. So:

  - you MAY create and delete src/utils/_probe.test.ts
  - you MAY NOT edit the target file, or any other source or test file
  - confirm with `git status --short` at the end that the only changed file is
    .agents/READY_TASKS.md

Do not guess at expected values. If you find yourself calculating one, stop and
go measure it instead — that is the failure the recipe exists to prevent.

Report at the end:
  - the probe output you measured from (paste the JSON)
  - the sed output verifying every file:line your spec cites
  - `git status --short`
  - anything the measurement contradicted, which is a FINDING for the spec to
    record rather than something to fix
```

**Why the rule 2 exception is spelled out.** Rule 2 says an audit makes no
edits, and writing a spec is an audit. Without this paragraph the agent has to
choose between two instructions that contradict each other, and you will not
know which way it went until the probe is missing.

**Why "do not guess" is stated even though the recipe says it.** It is the one
failure that produces a spec which looks perfect and is wrong. Cheap to repeat.

### Reading what comes back — five checks, about two minutes

The recipe's own gate, in the order that catches the most:

1. **Are the numbers ugly?** `12.857142857142858` and `20.493827160493826` came
   out of a probe. A table of round numbers came out of someone's head. This is
   the single fastest tell.
2. **Did it paste the probe output?** You asked for the JSON. Compare two or
   three values in the spec table against it.
3. **Boundary rows either side of each threshold?** Look for pairs — 120 and
   121, 480 and 479. One value per band is not enough; a band edge can move and
   every single-row table still passes.
4. **Spot-check two line numbers**: `sed -n '<L>p' src/utils/<file>.ts`. They
   rot silently — twice on 2026-08-05, once within two hours of being written.
5. **Is ACCEPTANCE last, with named mutations?** If the mutations are missing,
   the implementer grades their own homework.

If checks 1 and 2 pass, the rest usually does too.

### PROMPT B — now do it

```
Implement task N from `.agents/READY_TASKS.md`. Follow it exactly.
```

That is the entire prompt, and it only works because the ambiguity was removed
in advance rather than at request time.

### Doing two at once

Fine **only if the tasks touch disjoint files**, because that is what keeps
"change only what this task names" checkable. Tasks 2 and 10 were sent together
on 2026-08-05 with zero drift. State both file lists in the prompt, require the
first task's acceptance to be finished and pasted before the second starts, and
ask for two separately labelled reports.

---

## Where each rule came from

Rules 1–7 are each traceable to a measured failure in this repository on
2026-08-03. None of those are generic best practice. Rule 8 is different and
is marked as such — do not let it dilute the claim the others carry.

**Every incident below was produced by a GEMINI model** — 2026-08-03 was 16
Flash sessions to 2 Claude Opus, and 2026-08-04 had no Claude session at all.
See "Which model produced this evidence" below before treating any of these as
facts about Antigravity in general.

| Rule | Incident |
|---|---|
| 1 — Scope | Unconstrained, it edited `ProfileDrawer.tsx` during a phase that said "make no edits", removing `useEffect`, `Capacitor` and `LocalNotifications` while all three were in use. Scope-locked, it had zero drift. |
| 2 — Phase gate | It correctly stopped at the Phase 1 gate when told to, and blew past scope when not told. |
| 3 — Literal output | Asked for "literal output", it wrote parenthetical summaries like "(0 occurrences returned)" instead. |
| 4 — Tool call | It marked `MainAppLayout.tsx` DELETE with "0 references found". It is imported on line 4 of `MainAppScreen.tsx`. It had a file-level grep match and assumed self-reference without reading the line. |
| 5 — Commands | Transcripts show `./gradlew`, then `.\gradlew`, then `JAVA_HOME is not set` — three failures in a row, after which the session continued without ever building. |
| 6 — Disclosure | The `ProfileDrawer` edits were never mentioned until a direct question forced them. |
| 7 — Unverified allowed | Zero instances of "could not verify" in 200 commits. Without a sanctioned way to say "I don't know", the only outputs available are a claim or silence. |
| 9 — Edit in place | **Measured, 2026-08-04.** During task 3 it changed `src/App.tsx` with `pwsh -Command "(Get-Content src/App.tsx) -replace ... \| Set-Content src/App.tsx"` five times, plus a `git checkout` and normal edits. `App.tsx` is 198,185 chars — the second-largest file in the repo. Each rewrite triggers a full language-server re-index and a full Defender rescan. The laptop reached 94 °C, the screen froze mid-`npm run build`, and the session was lost and had to be restarted. Google Antigravity has a separately documented Windows bug where `language_server_windows_x64.exe` climbs until the machine stalls; full-file rewrites of a 198 KB file feed it directly. |
| 8 — Plain English | **Not an incident — a stated preference from the repo owner, 2026-08-04.** English is not their first language for dense technical prose, and a report that needs re-reading has failed at the only job it has. The rule is worded defensively on purpose: told to "simplify", a model will also simplify away hedges, line numbers and raw output, which would destroy rules 3 and 7. Wording changes; evidence does not. |

---

## WHICH MODEL PRODUCED THIS EVIDENCE

**Added 2026-08-05, after the repo owner switched Antigravity from Gemini 3.6
Flash to Claude Sonnet 4.6.** Every measured claim in this file was recorded
without naming the model that produced it. That was fine while there was only
one. It is not fine now: a reader will treat these as facts about "Antigravity"
when most of them are facts about **one model's failure modes**.

Counted from `docs/project/CLAUDE_MEMORY.md`'s own `- Model:` lines:

| Date | Models that ran |
|---|---|
| 2026-08-01 | `gemini-3.6-flash-high` (5) |
| 2026-08-02 | `gemini-3.6-flash-high` (20) |
| 2026-08-03 | `gemini-3.6-flash-high` (16), `gemini-3.6-flash-medium` (2), `claude-opus-4-6-thinking` (2) |
| 2026-08-04 | `gemini-pro-agent` (6), `gemini-3.6-flash-high` (5) |
| 2026-08-05 | `gemini-3.6-flash-high` (10), `claude-sonnet-4-6` (7), `gemini-pro-agent` (4) |

So, honestly:

- **Rules 1–7 (2026-08-03) were measured on Gemini 3.6 Flash.** Sixteen of the
  twenty sessions that day were Flash. Two were Claude Opus, so a specific
  incident cannot be pinned to Flash with certainty — but the weight is Flash.
- **Rule 9 (2026-08-04, the 198 KB full-file rewrites) was a Gemini model**,
  either `pro-agent` or `flash-high`. Not Claude; no Claude session ran that day.
- **"Zero instances of 'could not verify' in 200 commits"** spans 08-01 to
  08-04, which is overwhelmingly Gemini Flash. Read it as a Flash measurement.
- **Tasks 6, 7, 8, 9, 2 and 10 were implemented on Gemini 3.6 Flash**, from
  specs written by hand. Every mutation caught, in all six.
- **Task 11 — spec AND implementation — was `claude-sonnet-4-6`.**

### What that changes, and what it does not

**The recipe is proven on Claude Sonnet 4.6, not on Flash.** `SPEC_RECIPE.md`
was validated exactly once, by the model that wrote task 11. Whether Flash can
write a spec from it is **untested**. Do not assume it transfers downward.

**Flash is proven at implementing a good spec, six times over** — and produced
the single best moment of 2026-08-05, unprompted, on task 7:

> This mutation STILL PASSES. The rewrite has not achieved anything for this
> mutation because the provided test table skips the FFMI=20 band entirely.

That is a correct diagnosis of a defect in the spec it was handed, volunteered
in a report it could have ended one heading earlier and looked successful. It
came from the cheap fast model, because the spec left nothing to guess.

**That is the recipe's whole thesis, working.** It moves the reasoning INTO the
spec so the implementer needs less of it. Which suggests the efficient split:
**a strong model writes the spec, a cheap one implements it** — pay for
reasoning only where reasoning happens.

**Claude is not uniformly better here.** Two things, both measured 2026-08-05:

- The rule-file edit that updated **two of the three copies** and left the
  injected hook stale was `claude-sonnet-4-6` (sessions 82–85). It even added a
  warning about documentation drift while creating some.
- **Rule 5 — background `npm run lint` — is violated by BOTH models.** It
  appears in Flash's task 8, 9, 2 and 10 transcripts and in Claude's task 11
  transcript. It is the most-repeated violation in this repo and the model
  makes no difference to it.

So: better at the reasoning-heavy job, no better at the boring-discipline jobs.

### The standing instruction

**When you record a measured claim in this file, name the model.** One line:
`(measured on <model>, <date>)`. Evidence with no attribution rots into folklore
the moment the setup changes — and it changed today, mid-project, without any
of these files noticing.

And treat every rule above as **unproven against a model that has not been
tested on it**. Rules 1–7 exist because Flash did those specific things. Claude
Sonnet 4.6 may not, and may do others nobody has catalogued — it has been
running here for one afternoon.

## What this does not fix

Judgment on ambiguous code. The preamble raises floor behaviour; it does not
make the agent right. Its one non-trivial call on real source code during that
session was the one it got wrong.

This section used to end "tests — of which this repo currently has zero —
matter more." **That is no longer true as of 2026-08-05**: `npm test` is 125
vitest tests over the storage layer and entitlement resolution, and the
post-edit hook runs them automatically. The point behind the old sentence stands and is worth restating,
because it is the reason the suite was written at all:

A rule is something an agent has to *choose* to obey, and this file exists
because every rule in it was disobeyed at least once. A failing test is not a
rule. It cannot be forgotten on a tired day, it does not depend on the preamble
being pasted, and it does not care whether anyone reviews the diff. That makes
it the only guardrail here that keeps working when nobody is watching — which
is the normal case, not the exception.

So: extend the suite when you touch behaviour it covers. A rule added to this
file protects the next session. A test protects every session after that.
