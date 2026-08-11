# How to write a ready task

Every task in `.agents/READY_TASKS.md` was written by hand in a Claude Code
session. That access ended 2026-08-06. This file is that process written down,
because the process turned out to be mechanical rather than clever, and a
checklist transfers where a person does not.

**Read this before writing a spec. Follow it in order. Do not skip step 2.**

**HOW FAR THIS HAS BEEN PROVEN, as of 2026-08-05.** Validated exactly once: it
produced task 11, on `claude-sonnet-4-6`, on a file that model had never seen —
and that spec found a real user-facing defect nobody had pointed it at. Whether
`gemini-3.6-flash-high` can write a spec from this file is **untested**; do not
assume it transfers downward without checking.

The other half IS proven on Flash. Tasks 6, 7, 8, 9, 2 and 10 were all
implemented on Flash from specs written by hand, every mutation caught, and on
task 7 it volunteered that one of the spec's own mutations fired nothing —
correctly diagnosing why, in a report it could have ended early and looked
successful. That is this file's thesis working: the reasoning lives in the
spec, so the implementer needs less of it. The efficient split is a strong
model writing and a cheap one implementing.

Attribution matters here. See `.agents/PROMPT_PREAMBLE.md` § "Which model
produced this evidence" — and when you add a measured claim to THIS file, name
the model that produced it.

---

## The one idea

**Measure, never calculate.**

Every expected value in a spec must come from RUNNING the code and reading its actual probe output. Not from arithmetic, not from reading the source, not from what a comment claims.

### Measurement Consistency Gate

For every spec involving measured values:
1. Run the probe.
2. Save/read the actual probe output.
3. Copy measured values directly from the probe output.
4. Do not calculate expected values and present them as measurements.
5. If arithmetic is used in prose or comments, label it as explanatory only.
6. **If arithmetic and probe output disagree, STOP.** Do not choose the calculated value, do not choose the probe output blindly, do not silently adjust the fixture. Investigate the cause and document the true measured result before writing the specification.

### Required Specification Sequence

`READ -> TRACE -> PROBE -> MEASURE -> ANALYZE -> WRITE ONE READY_TASK -> VERIFY THE SPEC -> STOP`

A specification must not contain invented expected outputs. Every expected numeric value must be traceable to an executed probe. Every mutation must have a measurable acceptance condition. Do not implement the task while writing the specification.

---

## The seven steps

### 1. Read the target and list what it exports

```
grep -n "^export " src/utils/<file>.ts
```

Decide the scope now, and keep it small. `recoveryEngine.ts` has four exported
functions and was split across two tasks (8 and 10) on purpose. One objective
per spec; two objectives is how "change only what this task names" stops being
checkable.

Also note what the module imports. If it pulls in `./firebase`, the tests will
need `vi.mock`. If it only imports `../types`, the tests are plain function
calls and much cheaper.

### 2. Write a throwaway probe, run it, delete it

This is the step that does the work. Copy the template below, put your fixtures
in it, run it, read the JSON, delete the file.

**Do not skip this because the function "looks simple".** `calculatePhysiqueCore`
looked simple. It returns 4501 where its own comment promises 4500.

```ts
// src/utils/_probe.test.ts — TEMPORARY. Delete after reading the output.
import { writeFileSync } from "node:fs";
import { it } from "vitest";
import { theFunctionUnderTest } from "./theFile";

it("probe", () => {
  const out: Record<string, unknown> = {};

  // One entry per case you intend to put in the spec table.
  out.canonical = theFunctionUnderTest(/* your fixture */);
  out.edgeCase  = theFunctionUnderTest(/* another */);

  writeFileSync("<scratchpad>/probe.json", JSON.stringify(out, null, 1));
});
```

Run it with `npx vitest run src/utils/_probe.test.ts`, then `cat` the JSON.

**Write to a file, do not `console.log`.** Vitest hides stdout from passing
tests, so a `console.log` probe prints nothing and looks like the code returned
nothing. That cost a round trip the first time.

**Delete the probe before you write the spec**, and confirm with
`git status --short` that it is gone. A probe left behind becomes a test nobody
understands.

### 3. Build the table from what it printed

Copy the numbers out of the JSON. All of them, exactly, including the ugly ones:
`-1.050000000000005`, `20.493827160493826`, `132.14285714285714`.

Do not round them. Do not tidy them. Ugly numbers are a signal the value is
real; a spec full of round numbers is a spec somebody calculated.

Tell the implementer to use `toBeCloseTo` for anything unrounded, and `toBe`
only for integers and strings.

### 4. Find every threshold and add a row EITHER SIDE of it

```
grep -nE "[<>]=?" src/utils/<file>.ts
```

Every `<`, `>`, `<=`, `>=` is a boundary someone can move by one character.

**One fixture per band is not enough, and this is the subtlest thing in this
file.** A table with one representative per band proves each band's middle
works. It cannot see a band EDGE move, because a moved edge only changes
answers inside the range it crossed.

Measured 2026-08-05: task 7 (`gemini-3.6-flash-high`) delivered a complete
five-band FFMI table, both genders, all measured. Moving the female "Advanced" ceiling from `< 21` to
`< 20` left the whole suite green — because the table had a row at 19 and a row
at 21, and both keep their category either way. The fix was one more row at
adjusted FFMI 20.49, inside the range the edit crossed.

So for a threshold at `X`: include a fixture just below and just at/above it.
Sleep tiers became 480/479, 420/419, 360/359, 300/299. Calorie tiers became
2080/2081, 2160/2161, 2320/2321. Label the boundary rows in the spec so nobody
"tidies" them away as duplicates.

### 5. Choose the mutations, and verify every `file:line`

Pick one mutation per behaviour group — a single-character or single-token
change that a careless refactor could plausibly make. Six or seven is right for
a large file, three for a small change.

Good mutations flip a comparison (`< 7` → `< 7.5`), change a constant
(`= 7` → `= 6`), swap an operator (`||` → `&&`), or reorder an operation.

**A mutation only bites where its change is REACHABLE and STRADDLED.** Both
halves were learned the hard way on 2026-08-05, on task 11 (`claude-sonnet-4-6`),
by an agent applying its own spec's mutations and finding two of them fired
nothing:

- **Straddled.** Moving a threshold only changes answers for values in the gap
  it crossed. M5 moved a confidence cutoff `0.3 → 0.5` against a fixture at
  `0.8` — which clears both, so nothing moved. The fixture has to sit BETWEEN
  the old value and the new one: `0.4`. This is the same rule as step 4's
  boundary rows, applied to the thresholds you MOVE rather than the ones the
  code already has.
- **Reachable.** A mutated variable is invisible if an earlier branch returns
  first. M4 mutated `trendBelowPlan` at `:199`, but at `ratePct == expMinPct`
  the earlier `withinBand && intakeOnTarget` check at `:221` returns Strong
  Alignment before `trendBelowPlan` is ever read. Measured: the spec's fixture
  gave "Strong Alignment" both mutated and not. Moving intake off target made
  the branch reachable, and then it caught instantly.

So when you name a mutation, name the fixture that reaches it, and check that
the fixture's value falls inside the change. If you cannot, the mutation is
decoration.

**When a mutation fires nothing, that is the process working.** Say so, work
out which of the two above it is, and add a fixture that isolates it. Never
quietly drop the mutation — a mutation you cannot make fail is a hole you have
just measured.

**DO NOT REASON ABOUT WHETHER A MUTATION BITES. MEASURE IT, IN THE PROBE.**
Added 2026-08-05 after task 12, where two of seven mutations were dead on
arrival and analysis alone had not caught it — by a model that had read the two
paragraphs above.

You already have the probe open at step 2. Before deleting it, apply each
mutation to the source, re-run the probe, and check the measured value actually
moves. It costs one extra run per mutation and it is the difference between a
mutation list and a mutation list that works.

The two that were dead, and why analysis missed them:

- **M7** flipped `entry._deletedAt > existing.updatedAt` to `>=`. Every
  tombstone fixture in the spec used 2000 vs 1000 or 2000 vs 3000 — neither is
  a tie, so both give identical answers under `>` and `>=`. Measured, the
  mutation changed nothing. The spec needed an equal-timestamp row, which is
  now in it.
- **M4** deleted a `if (!existing) return;` guard, expecting a write to appear.
  It did not. `existing` becomes `null`, `existing.filter(...)` throws, and the
  surrounding `catch {}` swallows the throw — so the write count stays 0 and
  the test still passes. **A guard wrapped in a try/catch cannot be tested by
  deleting the guard.** The mutation that works is the historical defect
  itself: `const existing2 = existing ?? [];`. Measured, writes go 0 → 1.

That second one generalises: **when the code you are mutating sits inside a
`try`/`catch`, deleting a guard usually just moves the failure into the catch.**
Mutate it into the WRONG BEHAVIOUR you are guarding against, not into a crash.

**Then verify every line number you are about to write down:**

```
sed -n '<L>p' src/utils/<file>.ts
```

**Line numbers decay silently.** Nothing fails when they rot; the reference
just starts pointing at the wrong code. On 2026-08-05 this happened twice in
one day: closing task 5 shifted six of task 2's eleven references, and task 9's
comment rewrites shifted every one of task 10's — a spec written two hours
earlier. Both were caught by re-running `sed` before committing, and both would
have sent the implementer to the wrong lines.

Put the same instruction in the spec you write: **re-verify before editing, and
say in the report that you did.**

### 6. Write the spec

Sections, in this order:

```
OBJECTIVE          one sentence, one outcome
FILES IN SCOPE     exact paths. "Nothing else."
WHY                the defect or gap, with real quoted code
ENGINEERING DECISION alternatives considered, rejected options + reasons, chosen implementation + reasoning
TRAPS              anything that will silently break their work (see below)
TARGET SET         the measured tables — this is the bulk
FINDINGS           anything measurement contradicted; assert-as-is, do not fix
DO NOT             the adjacent things that look in scope and are not
ACCEPTANCE         fixed headings + the mutations — LAST IN THE DOCUMENT
```

**ACCEPTANCE GOES LAST. This is not cosmetic.** Task 7's spec ended with the
output contract and the report followed it exactly. Task 8's spec put the
headings before the mutation list and a closing "re-verify" paragraph — and the
report obeyed that final paragraph while skipping every heading. Measured
twice; the last instruction in a long document wins.

**Ask for fixed headings, not "paste the output".** Task 6's acceptance said
"paste the real output of each" and got *"npm run lint and npm run build both
completed successfully with zero errors"* — a summary, which is the exact thing
rule 3 forbids, from an agent otherwise following the spec closely. The
commands HAD been run; the instruction lost to the habit of summarising.
Structure survives where exhortation does not. Hand over the skeleton:

```
### npm test
<paste>

### npm run lint
<paste>

### Mutations
<one block per mutation: failing test names and the assertion diff>

### git status --short
<paste — only the files in scope may appear>
```

**Give expected VALUES, never expected relationships.** Task 6 said "assert the
RELATIVE relationship rather than a magic number where you can", and got
`expect(week30.targetCalories).toBe(year1.targetCalories)` — two outputs of the
same function, so a change that moves both sides stays invisible. A relationship
is only safe when one side is a literal you supplied:
`expect(a / b).toBeCloseTo(1.65 / 1.2, 2)` caught its mutation instantly,
because the constant is an anchor the code cannot move.

### 7. State the findings, and forbid fixing them

Where the measured output disagreed with the code's own comments, that is a
FINDING. Write it into the spec with the exact numbers, tell the implementer to
assert what the code does, and tell them explicitly not to fix it.

This matters more than it sounds. Had task 6 said "assert `targetCalories <= 4500`"
— the obvious thing to write from the source comment — the implementer would
have hit a red test with two ways out, both bad. Instead the spec said "assert
4501, report it as a finding, do not fix", and that is exactly what happened.

Findings get fixed in their own task, with their own decision. A test task
never changes behaviour.

---

## Traps worth checking for, every time

These are real and all three were found by measurement:

- **Timezone and day bucketing.** Anything reading `resolveAdherenceDay` buckets
  by a stamped `adherenceDay` string, falling back to recomputing from the
  MACHINE'S CURRENT timezone. Fixtures must stamp `adherenceDay` explicitly, and
  the day rolls at 4:30 AM, not midnight (`timeTracker.ts:1-9`).
- **Which fixture days are weekends.** Several branches split weekday from
  weekend via `new Date(dateStr).getDay()`. For a window ending 2026-08-05, the
  weekend days are `d = 3` and `d = 4`. Not guessable — put the table in the spec.
- **Wall-clock reads.** `recoveryEngine.ts:921` uses `new Date()` while the rest
  of the engine threads `currentTime`. Anything derived from it CANNOT be
  asserted, because the assertion rots the next day. Say so explicitly.
- **Floating point on boundaries.** Weight 81 gives an adjusted FFMI that prints
  as 20 and is actually 19.999999999999996. Never pick a fixture whose value
  lands exactly on a threshold unless you measured which side it fell on.

---

## The gate: is this spec ready?

The READY_TASK is NOT complete until:

- every exported function is accounted for
- every caller is enumerated
- every consumer is enumerated
- every branch is represented (or gap measured for product enhancements)
- every threshold is measured
- every mutation candidate has been identified (for engineering defects)
- for production dataset/content expansion, authoritative source(s) are explicitly specified (e.g. USDA FoodData Central, IFCT, OpenFoodFacts, Government datasets, Manufacturer nutrition labels)
- Engineering Decision section included if multiple valid implementation options existed (documenting alternatives considered, rejected options, chosen implementation, and reasoning)
- acceptance commands are executable
- every file:line reference has been re-verified immediately before writing

Note: Product enhancements (expanding databases, adding workouts/templates, educational content, translations, legal content) must NOT be converted into defect investigations or searched for non-existent bugs. Measure current state, identify gaps, estimate implementation impact, identify authoritative data sources, and produce a READY_TASK.

If any requirement cannot be completed, explain why and stop.

If you cannot fill in the target-set table with real measured values, **the
spec is not ready and the investigation has not been done.** A spec written
without running the code transfers that uncertainty straight to an agent that
will resolve it by guessing, confidently, in whichever direction it looked
first.

**Deciding a task is NOT ready is part of this job.** Task 2 sat unspecced for
two days because 87 call sites could not be decided in one pass, and when it
was finally specced the real defect turned out to be a different one — ten
writes that never reached `safeSetItem` at all. A file where every task looks
ready is a file where nobody checked.

---

## Prioritization

Before writing the READY_TASK, answer one question:

**Why is THIS the next READY_TASK?**

Explain why this defect should be addressed before any other defect discovered during the investigation. Support the answer with measured evidence.

If another defect has greater user impact, crash risk, data-loss risk, revenue risk, Play Store risk, or maintenance risk, THAT defect becomes the READY_TASK instead.

Only ONE READY_TASK may be produced.

---

## What this recipe does NOT give you

Two things stay with the repo owner. Both are about ten minutes per task, and
neither is writing.

**Which file matters next.** The order on 2026-08-05 was storage, then
entitlement, then the calorie maths, then the recovery engine — chosen by blast
radius: what breaks for the most users, most silently, if it is wrong. That is a
judgement about the product, not the code.

**Whether a surprising number is a defect or the design.** When the recovery
score fell from 85 to 50 for logging one meal, the right move was to stop and
ask, not to file it or fix it. It turned out to be a live defect that was also
cutting people's training volume. A spec can tell an agent "assert this and
report it"; it cannot tell it which surprises are worth stopping the world for.

---

## Worked example

`.agents/READY_TASKS.md` task 8 is the fullest example of this recipe followed
end to end: 16 probe fixtures measured and deleted, eight groups with boundary
rows either side of every threshold, seven mutations with verified line
numbers, two traps stated up front, one finding recorded as assert-and-report,
and acceptance last.

Task 9 is the example for a spec that changes BEHAVIOUR rather than adding
tests. The change was prototyped, the suite run, every moved expectation
recorded — "the suite goes to exactly 35 failures, here they all are with their
new values" — and then the prototype reverted. That let the spec promise
something no amount of reasoning could: that Group 5 would not move at all, and
that the genuinely-braked user would still be braked.
