# Prompt preamble

**How to use:** copy one of the blocks below and paste it into the Antigravity
chat box, then write your actual request underneath it. That's the whole
workflow.

**Why paste it instead of relying on AGENTS.md:** because pasting is what
measurably works. `AGENTS.md` line 178 already instructs the agent to report
errors honestly and not claim a check passed when it didn't. Across 200
commits, the number of times it volunteered "could not verify", "untested", or
"I was wrong" was **zero**. The identical instructions, placed in the immediate
task prompt on 2026-08-03, worked on the first try — zero scope drift, real
terminal output pasted, and disclosure of an edit it had previously hidden.

Same words. Different location. Location is the lever. Keep this file in
`AGENTS.md` too if you like, but treat that as backup, not as the mechanism.

---

## Full version — use for audits, refactors, deletions, anything touching `android/` or money/auth/user data

```
## Operating rules for this task

1. SCOPE. Change only what this task names. If you notice another problem,
   list it at the end — do not fix it. Do not tidy imports, reformat, or
   refactor anything you were not asked to touch.

2. INVESTIGATE BEFORE EDITING. If this is an audit, review, or analysis task,
   make no edits until you have reported findings and I have replied.

3. EVIDENCE, NOT ASSERTION. Never write that a build, test, or check passed
   unless you ran it this turn. Paste the real terminal output. Do not
   summarize it in parentheses or describe what it returned.

4. "IS THIS USED?" IS A TOOL CALL, NOT A JUDGMENT. Use `npm run deadcode`
   (knip) and `npm run lint:code` (eslint). A file-level grep hit is not
   evidence — open it and read the matching lines before concluding anything.

5. COMMANDS (run from the repo root, any shell):
   npm run build          web bundle
   npm run lint           tsc --noEmit
   npm run lint:code      eslint
   npm run deadcode       knip
   npm run android:compile / android:release
   Do NOT invoke ./gradlew directly — it lives in android/ and needs JAVA_HOME.

6. END WITH A DISCLOSURE SECTION listing:
   - every file you modified, including any you edited and then reverted
   - anything you could not verify, stated plainly as unverified
   - any command that failed
   "Nothing to disclose" is valid only if it is true.

7. UNVERIFIED IS AN ACCEPTABLE ANSWER. A false claim is not. If you could not
   check something, say so and stop.

8. WRITE THE REPORT IN PLAIN ENGLISH. Short sentences, one idea per sentence.
   Everyday words where they work — "the app closes" beats "the process
   terminates." This is about wording ONLY. Keep every file:line, every
   number, every quoted line of code, and every line of real terminal output
   exactly as they are — those are the evidence, not jargon. Never simplify
   away uncertainty: "I could not check this" stays exactly that, and a
   hedge you actually mean must survive the rewrite.
```

## Short version — use for small, low-risk tasks

A 30-line preamble on a one-line request will stop getting pasted, and a rule
you skip is worth nothing. Use this instead:

```
Rules: change only what I named — list anything else you notice, don't fix it.
Don't claim a build/check passed unless you ran it this turn and pasted the
real output. End with a Disclosure section: every file you touched (including
reverted ones), anything unverified, any command that failed. Write it in
plain English, short sentences — but keep every file:line, number and line of
real output exactly as-is, and don't soften anything you're unsure about.
```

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

## Where each rule came from

Rules 1–7 are each traceable to a measured failure in this repository on
2026-08-03. None of those are generic best practice. Rule 8 is different and
is marked as such — do not let it dilute the claim the others carry.

| Rule | Incident |
|---|---|
| 1 — Scope | Unconstrained, it edited `ProfileDrawer.tsx` during a phase that said "make no edits", removing `useEffect`, `Capacitor` and `LocalNotifications` while all three were in use. Scope-locked, it had zero drift. |
| 2 — Phase gate | It correctly stopped at the Phase 1 gate when told to, and blew past scope when not told. |
| 3 — Literal output | Asked for "literal output", it wrote parenthetical summaries like "(0 occurrences returned)" instead. |
| 4 — Tool call | It marked `MainAppLayout.tsx` DELETE with "0 references found". It is imported on line 4 of `MainAppScreen.tsx`. It had a file-level grep match and assumed self-reference without reading the line. |
| 5 — Commands | Transcripts show `./gradlew`, then `.\gradlew`, then `JAVA_HOME is not set` — three failures in a row, after which the session continued without ever building. |
| 6 — Disclosure | The `ProfileDrawer` edits were never mentioned until a direct question forced them. |
| 7 — Unverified allowed | Zero instances of "could not verify" in 200 commits. Without a sanctioned way to say "I don't know", the only outputs available are a claim or silence. |
| 8 — Plain English | **Not an incident — a stated preference from the repo owner, 2026-08-04.** English is not their first language for dense technical prose, and a report that needs re-reading has failed at the only job it has. The rule is worded defensively on purpose: told to "simplify", a model will also simplify away hedges, line numbers and raw output, which would destroy rules 3 and 7. Wording changes; evidence does not. |

## What this does not fix

Judgment on ambiguous code. The preamble raises floor behaviour; it does not
make the agent right. Its one non-trivial call on real source code during that
session was the one it got wrong. Review still matters, and tests — of which
this repo currently has zero — matter more.
