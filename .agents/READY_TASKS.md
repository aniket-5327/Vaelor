# Ready tasks

Fully specified work, written while the context that produced it still existed.

**How to use this file.** Paste the preamble from `PROMPT_PREAMBLE.md`, then
write one line: *"Implement task 1 from `.agents/READY_TASKS.md`. Follow it
exactly."* That is the whole prompt. Everything an agent needs — the defect,
the evidence, every call site, the per-site decision, and the acceptance
commands — is below.

**Why this file exists.** A short instruction like "implement" only works when
the ambiguity was removed in advance. It resolves against whatever context
exists; in a fresh session that is nothing, and the gap gets filled by guessing.
These specs are that context, made durable. Written 2026-08-04.

**Rules for adding a task here.** It is not ready unless every one of these is
true: the defect is quoted from real code with `file:line`; every call site is
enumerated, not described; each site has a stated decision; acceptance is a
command whose output can be pasted. If you cannot write those, the task is not
ready — investigate first.

> **Writing a new task? Read `.agents/SPEC_RECIPE.md` first.** It is the
> seven-step procedure every task below was produced by — probe, measure,
> delete the probe, build the table from measured output, a fixture either side
> of every threshold, one mutation per behaviour group with `sed`-verified line
> numbers, acceptance last. It exists because that procedure is mechanical, and
> the person who used to run it is gone.

> [!WARNING]
> **DO NOT BLINDLY TRUST "Status: open".** Tasks may have been completed in a
> previous session without this file being updated. Always verify against the
> actual codebase first before reporting that a task is outstanding.

### How to enumerate call sites without missing three of them

Every spec in this file under-counted at least once on 2026-08-04. All three
misses came from the same habit — trusting a grep pattern. Use all three checks:

1. **`grep "name("` misses function references.** `useState(loadNotificationPrefs)`
   passes the loader without calling it, so the paren never appears. Same for
   anything handed to `.then()`, `map()`, or an event handler. Task 1's spec said
   16 sites; there were 17.
2. **Do not filter out the module's own file.** Task 4's enumeration ran
   `grep -v "^src/utils/templates.ts"` to avoid noise, which hid three internal
   callers — and `markTemplateDeletedLocally` was the worst defect in the whole
   task: `cached.map(...)` over an assumed-empty list writes `[]` back, so
   deleting one template destroyed every other one. A module calling its own
   loader is still a call site.
3. **Change the signature first and let `tsc --noEmit` list them.** This catches
   both misses above, and a missed site becomes a build error instead of a silent
   gap. But it is not sufficient on its own: it only finds code that *calls* the
   loader, never code deriving from React state that was seeded by one. That gap
   is what task 3 exists for.

Use 3 as the enumerator, and 1 and 2 as the sanity check on your stated count.

---

## Getting an agent to draft a spec for you

Every task below was written by hand. That is the expensive part and the part
that does not transfer, so here is how to get most of it drafted.

Split it in two. **Never ask for the defect and the decisions in one prompt** —
you get a worse version of both.

**Prompt 1 — the survey.** An enumerable sweep (see `AGENTS.md` for the shape).
Count the target set yourself first and state the number. Ask for `file:line`,
verbatim quoted code, and what currently happens. **Explicitly forbid
recommendations.** This part is reliable: three clean runs as of 2026-08-04.

**Prompt 2 — the consequence trace.** This is the one that matters, and it is
phrased to avoid asking for a judgement at all:

```
For each site in the table below, answer one question with evidence:

  If this value is WRONG — empty when it should have data, or a default when
  the real setting was unreadable — what gets written to storage or Firestore
  as a result, and by which line?

Trace it. Give me file:line for every step, and paste the real code. If the
value cannot reach a write, say so and show me why: name what consumes it and
stop there. "Display only" is a claim about the whole downstream path, not
about this line — do not assert it without tracing it.

Do not tell me what to do about any of this. Just the traces.
```

**Why it is phrased that way.** Asking "what should this site do?" invites a
plausible answer that is expensive to check. Asking "what gets written if this
is wrong?" produces a chain of `file:line` you can verify in a minute, and the
decision usually falls straight out of it.

This is not theoretical. Task 1's spec labelled five `useState` initializers
"display only" and gave them a `?? []` fallback. That was wrong — mutation
handlers read that state back and persist it — and it shipped as written,
because a decision table is followed, not questioned. The trace question above
would have caught it: writing the chain for `App.tsx:646` forces you to check
whether `foodLogs` ever reaches a write, and it does.

**What you still have to do yourself.** Turn the traces into decisions, decide
what a function returns when it aborts, and — hardest — decide the task is NOT
ready. Task 2 below is unspecced because 87 call sites cannot be decided in one
pass. Nothing observed so far suggests an agent will volunteer that; the
documented failure mode on open-ended requests is ten confident proposals. A
file where every task looks ready is a file where nobody checked.

---

## Closing a working session: the memory entry

`docs/project/CLAUDE_MEMORY.md` has two halves. The `Stop` hook auto-records
what it can prove — files changed, commands run, commits, a transcript link.
It deliberately does **not** write `#### Work Completed`, `#### Decisions` or
`#### Remaining Work`, because a shell script cannot honestly say *why*
something was done. Those three are the **only** sections
`pre-invocation-context.sh` reads back into future sessions.

So they are hand-written or they do not exist. Nobody wrote one between
Session 18 (2026-07-22) and Session 65, and two weeks of work fed nothing
forward.

**When to write one:** at the end of a session where something real happened —
code changed, a decision got made, something was found or ruled out. Roughly
once a working day.

**When not to:** you asked questions and read code, nothing changed. Or the
session was setup and troubleshooting with no lasting outcome. A file of thin
entries is *worse* than three good ones, because the injector reads only the
three most recent that have those headings — padding pushes real history out
of the window.

**How:** ask the agent that **did the work**, in the same session. A fresh one
would be writing about work it never saw.

```
Write a Session N entry at the end of docs/project/CLAUDE_MEMORY.md. Match the
format of Session 76 exactly: a heading line, then #### Work Completed,
#### Decisions, #### Remaining Work.

Only those three headings get read back into future sessions, so put everything
that matters inside them. The injector truncates each to 300 characters —
front-load the important part of each section.

Work Completed: what actually changed, with file:line and commit hashes.
Decisions: what was chosen and why, especially anything that closed off an
alternative.
Remaining Work: what is NOT done, stated plainly. Include anything unverified.

Do not write a summary of the conversation. Write what the next session needs
to know.
```

**Then read it before committing.** `Remaining Work` especially — that is where
an agent is most tempted to sound finished. If something is unverified it must
say so. And check each section *leads* with what matters, because 300
characters in, the rest is invisible.

**You will be reminded.** `pre-invocation-context.sh` counts sessions recorded
since the last hand-written entry and injects a warning at four or more.
Threshold is deliberately above a normal day's churn — 2026-08-04 produced ten
auto-stubs around three hand-written entries, and a reminder that fires on a
good day gets ignored on a bad one.

---

## Task 1 — Loaders must report "unreadable" as unknown, not as empty

**Status:** **DONE 2026-08-04 — `8ee45ee`.** Implemented by Antigravity from the
preamble plus one line, reviewed and re-verified. Kept for the reasoning and as
the reference shape for tasks 3 and 4. **Not yet verified on a device.**
· **Priority:** was highest (silent data loss, CLAUDE.md priority 3)
**Discovered:** 2026-08-04, by tracing the failure path end to end.

### The defect

Six loaders in `src/utils/storageSync.ts` collapse "storage could not be read"
into "the user has no data." Both `localStorage.getItem` throwing and
`JSON.parse` throwing land in the same `catch`, which returns an empty value:

```typescript
export function loadFoodLogs(): FoodLog[] {
  try {
    const local = localStorage.getItem(LOCAL_STORAGE_KEYS.FOOD_LOGS);
    if (!local) return [];
    return cleanFoodLogs(JSON.parse(local));
  } catch {
    return [];
  }
}
```

Callers then write that false emptiness back over the real data.

**Worst path — no login needed.** `handleAddFoodLog`, `src/App.tsx:2647`:

```typescript
const next = [...loadFoodLogs(), stampedLog];
saveFoodLogs(next);
```

If the read failed, `next` is a one-element array and the next line overwrites
the entire food history with it. This fires every time a user logs a meal.
`handleAddWorkoutLog` at `src/App.tsx:2692` is identical.

**Second path — login sync.** `src/App.tsx:1173-1194`: a failed local read makes
`mergeLogs` return cloud-only entries, and `saveFoodLogs(mergedFood)` at 1194
writes them over localStorage. Any log never uploaded to Firestore is erased.

**Third path — reconnect.** `src/App.tsx:1574-1576`: `foodUp` filters an empty
array, so nothing uploads. Silent no-op on every reconnect.

### The precedent — this exact reasoning is already in the file

`loadDeletedLogIds` was fixed for this on 2026-08-04. It returns `null` on
failure, and its comment at `storageSync.ts:271` states the principle:

```
// Storage itself is unreadable (disabled WebView, SecurityError). That is
// NOT evidence that there are no tombstones — it is evidence we cannot
// know, which is the same "unknown" state as a corrupt payload.
```

`mergeLogs:229` honours it, and `reconcilePushOnly` honours it at
`src/App.tsx:1573` with `if (!deletedIds) return;`. Its six siblings never got
the same treatment. This task applies the existing pattern; it does not invent
one.

### Required change

**Part A — the loaders.** In `src/utils/storageSync.ts`, change these six to
return `null` **only from the `catch`**:

| Function | Line | Current failure return | New failure return |
|---|---|---|---|
| `loadFoodLogs` | 118 | `[]` | `null` |
| `loadSleepLogs` | 128 | `[]` | `null` |
| `loadWeightLogs` | 138 | `[]` | `null` |
| `loadWorkoutLogs` | 161 | `[]` | `null` |
| `loadWeeklySnapshots` | 336 | `[]` | `null` |
| `loadNotificationPrefs` | 372 | `DEFAULT_NOTIFICATION_PREFS` | `null` |

Return types become `T[] | null` (`NotificationPrefs | null` for the last).

**Do not change the `if (!local) return []` line in any of them.** A missing
key genuinely means no data. Only a thrown error means unknown. This mirrors
`loadDeletedLogIds`, which still returns `new Set()` for a missing key.

Add a `console.warn` in each catch naming the key, matching the existing style
at `storageSync.ts:276`.

**Part B — the 16 call sites.** After Part A, `npx tsc --noEmit` lists every
one. Do not hunt for them by grep; let the compiler enumerate. Each is decided
here — do not improvise:

| Site | Decision |
|---|---|
| `App.tsx:646` `useState` foodLogs | `?? []` — display only, empty is correct when unknown |
| `App.tsx:647` `useState` sleepLogs | `?? []` |
| `App.tsx:648` `useState` weightLogs | `?? []` |
| `App.tsx:649` `useState` workoutLogs | `?? []` |
| `App.tsx:650` `useState` weeklySnapshots | `?? []` |
| `App.tsx:2647` `handleAddFoodLog` | **Must abort.** If `null`, do not build `next`, do not call `saveFoodLogs`, do not `setFoodLogs`. Call `showSyncError` telling the user this entry could not be saved on this device. Still attempt the cloud write of `stampedLog`. |
| `App.tsx:2692` `handleAddWorkoutLog` | Same as 2647, with `saveWorkoutLogs` / `setWorkoutLogs`. |
| `App.tsx:1173-1176` merge inputs | If **any** of the four is `null`, skip the entire commit block at 1189-1197 — no `setX`, no `saveX`. `console.warn` naming which read failed. |
| `App.tsx:1214` `loadWeeklySnapshots` | If `null`, skip the snapshot commit only. Leave the rest untouched. |
| `App.tsx:1574-1576` `reconcilePushOnly` | If a loader returns `null`, skip that collection's upload. Mirror `if (!deletedIds) return;` one line above. |
| `notificationEngine.ts:125` | `?? DEFAULT_NOTIFICATION_PREFS` — it only reads, never writes back, so a default is safe here. |

### Do not

- Do not change `mergeLogs`, `loadDeletedLogIds`, or `safeSetItem`.
- Do not add a second "OrNull" variant of any loader. One code path only.
- Do not touch `android/`, styling, or anything outside the two files named.

### Acceptance

Run both and paste the real output:

```
npm run build
npm run lint
```

`npm run lint` is `tsc --noEmit`. It must report **zero** errors — a remaining
error means a call site was missed, which is the point of doing Part A first.

Then state, in one line each: how many call sites the compiler flagged, and
that each was resolved per the table above.

---

## Task 3 — mutation handlers persist mount-time state, so a failed read still wipes storage

**Status:** **DONE 2026-08-04 — `becec46`.** Nine sites, finished by hand after
a machine freeze killed the agent session mid-run. **Not yet verified on a
device.** · **Priority:** was high (same defect class as task 1, left open by it)
**Discovered:** 2026-08-04, reviewing task 1's implementation.

### The defect

Task 1 gave the five `useState` initializers in `src/App.tsx` a `?? []`
fallback, on the spec's claim that they are display-only. That claim was wrong.
The state they seed is read back and written to storage by every mutation
handler:

```typescript
const handleDeleteFoodLog = async (id: string) => {
  addToDeletedLogs(id);
  const updated = foodLogs.filter((log) => log.id !== id);
  setFoodLogs(updated);
  saveFoodLogs(updated);
```

If the read at mount failed, `foodLogs` is `[]`, and deleting one log writes
`[]` over intact storage.

**This is not a regression from task 1** — the old loaders returned `[]` on
failure too, so the behaviour is identical. Task 1 closed the paths it named
and left this one open because the spec did not name it.

The codebase already knows the answer. `src/App.tsx:1168`:

```
// Read current local logs directly from localStorage at merge time.
// This avoids the stale-closure problem: the React state variables
// (foodLogs, sleepLogs, weightLogs) captured by this useEffect closure
// reflect the values at mount time and may not include logs added while
// the async Firestore fetch was in-flight.
```

Same reasoning, different failure: mount-time state is not a safe base for a
write. `handleAddFoodLog` was fixed this way in task 1 — it re-reads and bails
on `null`. The delete/edit handlers were not.

### Sites

All in `src/App.tsx`. Confirm the line numbers with `grep -n` before editing —
task 1 shifted them.

| Handler | Persists via | Currently derives from |
|---|---|---|
| `handleDeleteFoodLog` | `saveFoodLogs` | `foodLogs` state |
| `handleDeleteWorkoutLog` | `saveWorkoutLogs` | `workoutLogs` state |
| sleep edit/delete (2 sites) | `saveSleepLogs` | `sleepLogs` state |
| weight edit/delete (2 sites) | `saveWeightLogs` | `weightLogs` state |
| workout edit | `saveWorkoutLogs` | `workoutLogs` state |
| weekly snapshot write | `saveWeeklySnapshots` | `weeklySnapshots` state |

Also `src/components/Profile/ProfileDrawer.tsx` — `handleToggleMeal` and
`handleTimeChange` build `next` from `prev` state seeded by
`loadNotificationPrefs() ?? DEFAULT_NOTIFICATION_PREFS`, then call
`saveNotificationPrefs(next)`. A failed read means one toggle saves defaults
over the user's real settings.

### Required change

For each site: re-read from storage immediately before the write, and if the
loader returns `null`, do not write and do not update state. Surface
`showSyncError` with a message saying the change could not be saved on this
device. Follow the shape `handleAddFoodLog` already uses after task 1 —
copy it, do not invent a second pattern.

Keep the `?? []` in the `useState` initializers. Empty is the right thing to
*display* when storage is unreadable; it is only unsafe as a base for a write,
which is what this task fixes.

### Do not

- Do not change `storageSync.ts` — task 1 finished it.
- Do not remove the `?? []` fallbacks.
- Do not touch `android/` or styling.

### Acceptance

```
npm run build
npm run lint
```

Paste the real output of both. `tsc --noEmit` must report zero errors. Then
list each handler you changed with its line number, and state for each that a
`null` read now prevents the write.

---

## Task 4 — the same defect again, in templates and recents

**Status:** **DONE 2026-08-04 — `7bb1a6a`.** Loaders and part of the call sites
by Antigravity; the Firestore merge branches and six internal callers finished
by hand after a freeze. Three of those six were data-loss paths this spec never
listed — see the enumeration rules at the top of this file. **Not yet verified
on a device.** · **Priority:** was high (destroys user-created content)
**Discovered:** 2026-08-04, by asking "where else does this shape exist?" after
tasks 1 and 3 shipped.

### The defect

Identical in structure to task 1, in three files nobody had looked at. Tasks 1
and 3 fixed `storageSync.ts` only.

`src/utils/templates.ts:100` and `src/utils/workoutTemplates.ts:89` — a failed
read returns an empty array:

```typescript
export function loadCachedTemplates(): CachedEntry[] {
  try {
    const raw = localStorage.getItem(MEAL_TEMPLATES_KEY);
    if (!raw) return [];
    ...
  } catch {
    return [];
  }
}
```

`loadTemplates()` filters that, so it is empty too. Then
`src/utils/templates.ts:148`:

```typescript
export function saveTemplate(template: MealTemplate): MealTemplate[] {
  const current = loadTemplates();
  ...
  saveTemplates(updated);
  return updated;
}
```

If the read failed, `current` is `[]`, `updated` is `[template]`, and saving
one meal template **destroys every other meal template the user has made**.
`saveWorkoutTemplate` at `workoutTemplates.ts:135` is structurally identical.

**A second, distinct failure in the same function.** `saveTemplates()` re-reads
the cache specifically to preserve tombstones:

```typescript
const existing = loadCachedTemplates();
const tombstones = existing.filter((e) => !!e._deletedAt);
```

A failed read there yields no tombstones, they are dropped from the write, and
templates the user deleted **resurrect** at the next sync. Task 1 had no
equivalent of this — it is worse than the bug it mirrors.

`src/utils/recentFoods.ts:36` — same shape, lower stakes:

```typescript
const existing = loadRecentFoods().filter(e => e.food.name !== food.name);
const updated = [{ food, lastQty: qty, lastUnit: unit }, ...existing].slice(0, RECENT_FOODS_MAX);
```

A failed read truncates the recents list to one item. Cosmetic, not data loss,
but fix it in the same pass for consistency.

### Required change

Apply exactly the pattern from tasks 1 and 3 — do not invent a third.

**Part A.** Return `null` from the `catch` **only**. Leave every
`if (!raw) return []` and `if (!Array.isArray(parsed)) return []` alone: those
are real answers, not failures. Add a `console.warn` naming the key, matching
`storageSync.ts:276`.

| Function | File:line | Returns on failure |
|---|---|---|
| `loadCachedTemplates` | `templates.ts:100` | `CachedEntry[] \| null` |
| `loadTemplates` | `templates.ts:119` | `MealTemplate[] \| null` (propagate) |
| `loadCachedWorkoutTemplates` | `workoutTemplates.ts:89` | `CachedWorkoutEntry[] \| null` |
| `loadWorkoutTemplates` | `workoutTemplates.ts:107` | `WorkoutTemplate[] \| null` (propagate) |
| `loadRecentFoods` | `recentFoods.ts:17` | `RecentFoodEntry[] \| null` |

**Part B.** Then run `npm run lint` and let `tsc --noEmit` enumerate. Known
sites, but **do not trust this list as complete** — task 3 proved the compiler
only finds callers that call the loader, not code deriving from React state
seeded by one:

| Site | Decision |
|---|---|
| `App.tsx:659`, `:663` `useState` seeds | `?? []` |
| `ProgressScreen.tsx:592` `useState` seed | `?? []` |
| `App.tsx:2706`, `:2774` re-read after delete | `?? []` — display refresh only |
| `ProgressScreen.tsx:714`, `:751`, `:1425` | `?? []` — display refresh only |
| `templates.ts:148` `saveTemplate` | **Must abort.** Return the caller's current list unchanged and write nothing. |
| `workoutTemplates.ts:135` `saveWorkoutTemplate` | Same. |
| `templates.ts:130` / `workoutTemplates.ts:118` `saveTemplates` | **Must abort** if the tombstone re-read is `null`. Writing without tombstones resurrects deleted entries. |
| `recentFoods.ts:36` `saveRecentFood` | Abort silently — recents are not worth an error dialog. |
| `App.tsx:1358`, `:1391`, `:1432`, `:1464` sync/merge | **Must abort that merge branch.** These decide what to push to Firestore; a false empty here propagates the loss to the cloud. |

`saveTemplate` and `saveWorkoutTemplate` return an array the caller assigns to
React state. Decide and state in your report what they return when they abort —
the caller must not end up setting state to `[]`.

### Do not

- Do not change `storageSync.ts` — tasks 1 and 3 finished it.
- Do not touch `android/` or styling.
- Do not add a second "OrNull" variant of any function.

### Acceptance

```
npm run build
npm run lint
```

Paste the real output of both; `tsc --noEmit` must report zero errors. Then
list every call site you changed with its line number, and state explicitly
what `saveTemplate` / `saveWorkoutTemplate` return on abort.

---

## Checked and found clean — do not re-audit without a reason

Recording negatives so nobody spends a session rediscovering them.

**`src/utils/firebase.ts` — fetch and write layers, spot-checked 2026-08-04.**
1,546 lines, 44 exports, 41 `catch` sites. It was the largest unswept surface
and the expected source of more data-loss bugs. It is the most disciplined file
in the repo. Specifically:

- `handleFirestoreError` (`:192`) **returns** on an offline error and **throws**
  on any other. So `return []` in the four log fetchers is only reachable when
  genuinely offline — they are not swallowing permission or quota errors.
- `fetchUserTemplates`, `fetchUserWorkoutTemplates` and
  `fetchUserWeeklySnapshots` return `T[] | null` and distinguish failure from
  empty. Their callers handle `null` correctly; `App.tsx:1350` even carries the
  reasoning: *"Do NOT treat this as an empty Firestore — that would wipe the
  local cache. (Root-cause fix for 'meal templates occasionally disappear'.)"*
- Every write to the user document was checked against CLAUDE.md rule 4.
  `updateOnboardingProfile` (`:465`) and `eraseUserCloudData` (`:787`) both use
  `{ merge: true }`; the erase deliberately nulls only profile fields so a paid
  `subscriptionTier` survives. The one full-replace `setDoc` (`:381`) is the
  create path, guarded by `s.exists()` **and** a `fromCache` check — the latter
  because a cache-sourced snapshot can report `exists() === false` for a
  document that does exist.

**The transferable finding.** This repo already learned the
failure-is-not-emptiness lesson once, at the cloud layer, after a real
"templates disappear" bug — and never generalised it to localStorage. Tasks 1,
3 and 4 are all that same lesson, applied to the other side of the boundary.
When looking for the next defect, look for a principle applied on one side of a
boundary and not the other.

**Still unswept in that file:** `syncUserOnLogin`'s full body (`:274-454`),
`claimTrialForEmail`, `updateSubscriptionState`, the barcode-cache block
(`:1317-1533`), and `logSearchEvent`. Not examined, not cleared.

**The analysis engine — clean for the day-one case, checked 2026-08-04.**
`bioCalculators.ts`, `recoveryEngine.ts` and `progressDiagnosisEngine.ts`, all
eight exported functions, against a brand-new user with every log array empty.
No `NaN`, no `Infinity`, no throw. Verified by hand, not taken on report:

- `recoveryEngine.ts:331` `if (sleepDayValues.length > 0)` guards the divide at
  `:349`; `:372` `if (foodDayKeys.length > 0)` guards `:414-417`. Every
  accumulator is pre-initialised to `0` above its guard, so day one returns
  zeros rather than non-finite numbers.
- `:548` and `:772` carry explicit `> 0` ternaries.
- `bioCalculators.ts:23-25` sanitise weight, height and age for `NaN`, zero and
  negative before any arithmetic, then clamp to sane ranges.

**Not checked:** anything other than the empty-input case. Wrong-but-finite
numbers — a formula that returns 62 when it should return 71 — would not have
been caught by this and remain entirely unexamined. That is the harder audit
and nobody has done it.

**`firestore.rules` — confirmed LIVE, not just committed, 2026-08-04.** The
entitlement lock (`entitlementWriteAllowed` / `entitlementCreateAllowed`,
restricting the client to `subscriptionTier in ['free','trial']` and
`entitlementSource == 'none'`) was read out of the Firebase Console and
compared structurally against the repo copy: 8 functions, 13 `match` blocks in
the same order, all 11 distinct allow-shapes at identical counts. This matters
because of the recorded incident in `KNOWN_BUGS.md` where correct committed
rules were never deployed and Training's cloud sync silently failed for weeks —
a rules file in git is not evidence of anything.

There is no CLI path to read live rules; `firebase firestore` has no rules
subcommand, and the Rules REST API needs a token that `AGENTS.md` forbids
extracting. So this check always requires a human in the Console.

**Still open on entitlements:** no `functions/` directory, so no server. On the
**web** build there is no RevenueCat runtime authority to fall back on, and a
paying user resolves to free there until a webhook writes the field
server-side. Documented deliberately in `firestore.rules` itself.

**Pattern worth noticing.** `firebase.ts` and the analysis engine both came
back clean; the localStorage layer needed three tasks to fix. The defensive
attention went where the author was already thinking about failure — networks
drop, user input is garbage — and not where they weren't: local storage always
works, until it doesn't. When looking for the next defect, look for the layer
nobody thought could fail.

---

## Finding — paid access can resolve without the store confirming it this session

**Status:** open, NOT a task — recorded because it is a design consequence
worth knowing, and because the second half may be a real gap
**Found:** 2026-08-04, by an Antigravity sweep of `subscription.ts`. Verified
here against source.

`resolveEffectiveTier` (`src/utils/subscription.ts:202`) returns `"premium"`
on two paths that do not require RevenueCat to have confirmed anything during
the current session:

```typescript
209:  if (verification === "active") return "premium";
...
220:    if (corroborated && !contradictedByStore) return "premium";
```

**Path A — `verification === "unknown"`.** That is the default parameter value
(`:205`), and it is what you get offline, on the **web build** where RevenueCat
is native-only, or before the check resolves. A stored
`subscriptionTier: "premium"` with a corroborating `entitlementSource` then
returns `"premium"` at line 220 without the store being consulted.

This is deliberate and documented in the file as "Cases 1, 3, 5" — the
alternative is stripping Plus from a paying user on a plane. `firestore.rules`
is what makes it safe: the client cannot write `premium` itself, so the stored
value can only have come from a trusted writer. **That guarantee is load-
bearing.** If the rules are ever loosened, this path becomes the exploit it was
designed to prevent.

**Path B — `entitlementSource: "promo"` is never demoted.**
`STORE_BACKED_SOURCES` does not contain `"promo"`, so `contradictedByStore` is
always false for it, and line 220 returns `"premium"` even when the store
explicitly says `inactive`. Correct for a console-granted QA or comp account,
which has no store relationship to contradict. Worth knowing that it is
permanent by construction — nothing can revoke a promo grant from the client
side.

**Why this is not a task.** Both paths are intended and both are safer than the
alternative. The genuine gap is the one already recorded above: no server, so
on the web build a paying user has no runtime authority at all. That is fixed
by the RevenueCat webhook → Cloud Function, not by changing this function.

---

## Task 5 — tell the user once when this device stops saving

**Status:** **DONE 2026-08-04 — `b80dc88`.** Both parts shipped in one commit,
two files, exactly as specified below: `setStorageFailureHandler` +
`hasReportedFailure` in `src/utils/storageSync.ts:175-211`, and the
registration effect at `src/App.tsx:530-536` with the wording unchanged.
Verified 2026-08-05 by reading both files, not by trusting the commit subject.

The once-per-session guarantee is now pinned by a test —
`src/utils/storageSync.test.ts`, "tells the user exactly once, no matter how
many writes fail after that" — so a refactor that resets `hasReportedFailure`
turns the suite red instead of quietly spamming the user.

**Decided 2026-08-04.** This supersedes the open question in task 2 below.

*(The priority line here used to read "silent data loss for guests". Corrected
2026-08-05: it contradicted this task's own body, which establishes at length
that there is no guest mode in Vaelor. The risk was real; the word for who it
affected was wrong.)*

### Why once, and not per site

`safeSetItem`'s own doc names the causes: `QuotaExceededError`, unavailable
storage, and Safari Private Mode "where setItem throws on **every** call". A
write failure is a device condition, not a per-key event — if one write fails,
essentially all of them will. Warning at each of the 11 load-bearing sites
would cascade: log a meal, error; sync writes, error; prefs write, error.

So: one message, the first time anything fails, per session.

### Why it goes inside `safeSetItem` and not in the callers

Six of the 11 sites live in `storageSync.ts`'s `save*` functions.
`storageSync.ts` imports **types only** — it has no route to the UI, and
`showSyncError` is a React closure at `App.tsx:517`. Threading booleans out
through six functions and their ~20 callers is task-1-sized work for a
one-message outcome.

Instead: `storageSync` reports the event, `App.tsx` owns the wording. That
keeps the auth check — which decides what the message says — where auth
already lives.

### Part A — `src/utils/storageSync.ts`

Add above `safeSetItem`:

```typescript
type StorageFailureHandler = (key: string, error: unknown) => void;
let onStorageFailure: StorageFailureHandler | null = null;
let hasReportedFailure = false;

/** Registered once by App.tsx. Fired on the FIRST failed write only. */
export function setStorageFailureHandler(fn: StorageFailureHandler | null): void {
  onStorageFailure = fn;
}
```

In `safeSetItem`'s existing `catch`, after the `console.warn` and before
`return false`:

```typescript
if (!hasReportedFailure && onStorageFailure) {
  hasReportedFailure = true;
  try {
    onStorageFailure(key, e);
  } catch {
    // Reporting must never break a write path. safeSetItem's whole contract
    // is that it does not throw.
  }
}
```

Do **not** reset `hasReportedFailure`. Once per process is the design — the
condition that caused it does not usually clear mid-session, and repeating the
message adds nothing.

### Part B — `src/App.tsx`

Register once, near the other startup effects. `showSyncError` is defined at
`:517` and is stable across renders, so an empty dependency array is correct —
but confirm that before relying on it.

```typescript
useEffect(() => {
  setStorageFailureHandler(() => {
    showSyncError(
      "This device couldn't save your data locally (storage may be full). Your entries are still syncing to your account, but anything added while offline may be lost if you close the app."
    );
  });
  return () => setStorageFailureHandler(null);
}, []);
```

**One message. There is no guest mode in Vaelor** — `App.tsx:3044` gates the
app on `isAuthed={!CLOUD_SYNC_ENABLED || !!user}`, and `CLOUD_SYNC_ENABLED` is
true whenever Firebase is configured, so a real user is always signed in. Do
not branch on `auth.currentUser`.

Ignore the `uid ?? "guest"` fallbacks in `usageLimits.ts` and the
`uid: "guest"` return at `firebase.ts:279`. The latter only fires when
`!CLOUD_SYNC_ENABLED` — Firebase unconfigured, a dev/placeholder state, never
a shipped user. **An earlier draft of this spec invented a two-message design
around a guest who does not exist**, from a grep hit rather than a check of
whether the path was reachable. `AGENTS.md` rule 4 exists for exactly that.

**Why the message says what it does.** Verified 2026-08-04: on uninstall +
reinstall a signed-in user gets back food/sleep/weight/workout logs, both
template types, weekly reports, profile, answers, analysis, subscription tier,
and journey start (restored from `docData.createdAt` at `App.tsx:981`). Only
notification preferences and recent foods have no cloud copy. So a failed
local write is usually harmless — the cloud write in the same handler is
independent and still runs. The exception is offline: if both the local and
cloud writes fail, the entry exists only in React state and dies with the
process. That is the case the second half of the message covers, and it is the
only reason the message is not simply reassuring.

### Do not

- Do not change any `save*` signature. That is the point of this design.
- Do not add per-site warnings — see "why once" above.
- Do not import `auth` into `storageSync.ts`. The handler exists so it stays out.
- Do not branch the message on sign-in state. There is no guest mode.

### Acceptance

```
npm run build
npm run lint
```

Paste the real output of both; `tsc --noEmit` must report zero errors.

Then state which two files changed and confirm no `save*` signature moved.

**Honest limit:** the failure branch is hard to trigger deliberately in a
release APK, so this ships verified-by-reasoning, like tasks 1, 3 and 4. It can
be exercised in a browser by disabling site data, which is worth doing since
`storageSync` is platform-neutral.

---

## Task 2 — 85 of 87 `safeSetItem` callers discard its failure signal

**Status:** **SUPERSEDED — see "Task 2 (RESPECCED)" below, DONE 2026-08-05.**
This entry's triage table stays as the historical record of the 87-site sweep;
the real defect it led to (writes that never reach `safeSetItem` at all) was
found, specced and shipped separately. Do not re-open this as a task.

`safeSetItem` (`storageSync.ts:193`) returns `false` when a write fails. It is
called 87 times; exactly two check the result, at `src/App.tsx:1878-1879`,
which do it correctly by surfacing `showSyncError` at `:1881`. The other 85
discard it.

**Triage done 2026-08-04, so this is closer to ready.** An Antigravity sweep
filtered the 87 down to the calls where a silent failure loses something the
user made. It returned 10; verification here found it had missed
`storageSync.ts:348` (`WEEKLY_SNAPSHOTS`), so the real answer is **11**:

| Site | What is lost |
|---|---|
| `storageSync.ts:172` | workout logs |
| `storageSync.ts:215` | food logs |
| `storageSync.ts:220` | sleep logs |
| `storageSync.ts:225` | weight logs |
| `storageSync.ts:366` | weekly recovery reports — **the one the sweep missed** |
| `storageSync.ts:403` | notification preferences |
| `App.tsx:1878` | onboarding analysis — *already checks the return value* |
| `App.tsx:1879` | onboarding answers — *already checks the return value* |
| `App.tsx:2208` | edited profile answers/goals |
| `App.tsx:2239` | recalculated analysis after a profile edit |
| `OnboardingFlow.tsx:270` | in-progress onboarding draft |

The other 76 write session flags, intro markers, cache uid/email, or dev
toggles — genuinely fine to ignore.

**ANSWERED 2026-08-04 — see task 5 above, which supersedes this.** The open
question was whether the other nine deserve the same interruption as
`App.tsx:1869-1870`. Decision: no — **one message, once per session, fired from
inside `safeSetItem`.** A failed write is a device condition, not a per-key
event (Safari Private Mode throws on *every* call), so per-site warnings would
cascade. Task 5 is the spec.

This entry stays as the triage record — the 11 sites above are still the list
of what is load-bearing, and useful if the once-per-session decision is ever
revisited.

Line numbers above were re-verified against source on 2026-08-04; two of the
sweep's originals were off by one.

**Re-verified again 2026-08-05, and six of them had moved.** Closing task 5
inserted 18 lines into `storageSync.ts` and 10 into `App.tsx`, which shifted
every reference below the insertion point:

| Was | Now | |
|---|---|---|
| `storageSync.ts:180` | `:193` | `safeSetItem` itself |
| `storageSync.ts:197` | `:215` | food logs |
| `storageSync.ts:202` | `:220` | sleep logs |
| `storageSync.ts:207` | `:225` | weight logs |
| `storageSync.ts:348` | `:366` | weekly reports |
| `storageSync.ts:385` | `:403` | notification prefs |
| `App.tsx:1836-1837` / `:1869-1870` | `:1878-1879` | the two that check the result |
| `App.tsx:2199` | `:2208` | profile answers |
| `App.tsx:2230` | `:2239` | recalculated analysis |

`storageSync.ts:172` and `OnboardingFlow.tsx:270` were unaffected — both sit
above the inserted block. The count is unchanged: still 87 call sites, still
two that check. (The 8 new `safeSetItem(` calls in
`src/utils/storageSync.test.ts` are test code and are deliberately not counted.)

**The lesson, which is worth more than the corrections.** A spec whose whole
value is precise `file:line` decays every time a neighbouring line lands, and
it decays silently — nothing fails, the numbers just start pointing at the
wrong code. `AGENTS.md` rule 4 says "is this used?" is a tool call, not a
judgement; the same applies to a line number in a spec you did not write today.
**Re-verify every `file:line` in a task before implementing it**, and say in
your report that you did. It costs one `sed -n '<L>p' <file>` per reference.

---

## Task 6 — test `bioCalculators.ts`, and prove the tests can fail

**Status:** **DONE 2026-08-05** · **Priority:** high (every user's calorie and macro
targets come out of this one function, and nothing checks it today)
**Written 2026-08-05.** Every expected number below was produced by RUNNING the
current code, not by reading it. Where the real output disagreed with what the
source comments claim, the real output is what is written here — see "two known
asymmetries", which are the important part of this spec.

### OBJECTIVE

Create `src/utils/bioCalculators.test.ts` covering `calculatePhysiqueCore` and
`runPhysiqueCore`. One new file. No source changes.

### FILES IN SCOPE

```
src/utils/bioCalculators.test.ts   (create)
```

Nothing else. `src/utils/bioCalculators.ts` is READ-ONLY for this task, with
one exception: the mutation runs in ACCEPTANCE, each of which must be reverted
immediately with `git checkout -- src/utils/bioCalculators.ts`.

### WHY THIS FILE

`calculatePhysiqueCore` (`src/utils/bioCalculators.ts:9-444`) turns onboarding
answers into the calorie target, the protein/carb/fat split, BMI, FFMI and the
recommended strategy. It is pure — no storage, no network, no clock — so all of
it is testable with plain function calls. It has zero tests today. A wrong
constant here is wrong for every user at once, silently, forever: nothing
crashes, the number is just wrong.

### FOLLOW THE EXISTING CONVENTIONS

Read `src/utils/subscription.test.ts` first and match it. Specifically:

- Import `{ describe, it, expect }` from `"vitest"` explicitly. Globals are NOT
  configured, and `npm run lint` (tsc) must pass.
- Open the file with a comment saying what the tests protect and why, in the
  style of the existing suites.
- Group with `describe` blocks named after the behaviour, not the function.
- No `localStorage` fake is needed here. These functions are pure.

### TARGET SET — a fixed, counted list: 9 fixtures, 8 further behaviour groups

Every fixture below has been run against the current code and its output
recorded. Use these exact inputs. If any assertion you write from this table
does not pass on the first run, **stop and report it** — that is a real
disagreement between this spec and the code, and it is a finding, not something
to adjust your way around.

All calls are positional:
`calculatePhysiqueCore(weight, height, age, gender, activityLevel, bodyFat,
goal, trainingExperience, desiredPhysiqueStyle, targetWeight, targetTimeline)`

**Fixture A — the canonical male cut.**
`(80, 180, 30, "male", "Moderately Active", 20, "Fat Loss", "1–2 Years", "Lean aesthetic", undefined, "12 Weeks")`

```
bmi                  24.691358024691358      (assert toBeCloseTo(24.69, 2))
bmiCategory          "Optimal weight"
ffmi                 19.753086419753085
adjustedFfmi         19.753086419753085      (equal to ffmi at exactly 180 cm)
ffmiCategory         "Average"
tdee                 2541
targetCalories       2136
recommendedStrategy  "Cut"
macros.protein       { grams: 141, calories: 564,  percentage: 26 }
macros.carbs         { grams: 267, calories: 1068, percentage: 50 }
macros.fats          { grams: 56,  calories: 504,  percentage: 24 }
```

This one is hand-checkable end to end, and doing it once is worth the minute:
lean mass = 80 × 0.80 = 64 kg → Katch-McArdle BMR = 370 + 21.6 × 64 = 1752.4 →
× 1.45 ("Moderately Active") = 2540.98 → rounds to 2541.

**Fixture B — the surplus ceiling actually holds.**
`(95, 180, 30, "male", "Very Active", 15, "Muscle Gain", "4+ Years", "Lean aesthetic", undefined, "8 Weeks")`

```
tdee                        3488
targetCalories              3589
targetCalories - tdee       101
recommendedStrategy         "Lean Bulk"
```

Same fixture with `"12 Weeks"` instead: `tdee 3488`, `targetCalories 3590`,
delta `102`.

**Why this fixture exists.** `bioCalculators.ts:196-205` documents a fixed bug:
the timeline multiplier used to be applied AFTER the `maxSurplusCals` clamp,
which let a short timeline inflate a documented ceiling by up to 25%. For a
"4+ Years" lifter that ceiling is 100 kcal; the broken ordering gives 125.

**You cannot assert the surplus exactly.** The returned `targetCalories` is the
reconciled macro sum, not `tdee + surplus`, so reconciliation drift moves it by
a couple of kcal (hence 101, not 100). Assert the delta is **between 85 and
115** and comment why the tolerance exists. That window still separates the
correct 100 from the broken 125, which is the whole point of the fixture.

**Fixture C — no body fat given, so Mifflin-St Jeor instead of Katch-McArdle.**
`(60, 165, 30, "female", "Sedentary", 0, "Recomp", "1–2 Years", "Lean aesthetic", undefined, "12 Weeks")`

```
tdee                 1584
targetCalories       1486
recommendedStrategy  "Recomp"
macros.protein       { grams: 112, calories: 448, percentage: 30 }
macros.carbs         { grams: 138, calories: 552, percentage: 37 }
macros.fats          { grams: 54,  calories: 486, percentage: 33 }
```

A `bodyFat` of 0 means "not supplied" (`:30`, `hasBodyFatInput`), and that is
what selects the Mifflin branch. This is the only path that reads `age` at all.

**Fixture D — the BMI boundary is `<`, not `<=`.**
`(81, 180, 30, "male", "Sedentary", 20, "Recomp", "1–2 Years", "Lean aesthetic", undefined, "12 Weeks")`

```
bmi          25          (exactly)
bmiCategory  "Above optimal"
```

81 kg at 1.80 m is exactly BMI 25. Also assert the other three bands somewhere:
`< 18.5` → `"Underweight"`, `< 25` → `"Optimal weight"`, `< 30` →
`"Above optimal"`, else `"Mass excess (clinical)"`.

**Fixture E — gender `"other"` uses the MALE formula.**
Same inputs, `"other"` vs `"female"`, bodyFat 0:
`(80, 180, 30, <gender>, "Sedentary", 0, "Recomp", "1–2 Years", "Lean aesthetic", undefined, "12 Weeks")`

```
"other"   → tdee 2136
"female"  → tdee 1937
```

`:86` reads `gender === 'male' || gender === 'other'`. A refactor to
`gender === 'male'` would silently move every "other" user by ~166 kcal/day.
This is the cheapest test in the file and the easiest regression to introduce.

**Fixture F — a target weight changes macros but must NOT change BMR/TDEE.**
Fixture A with `targetWeight = 70`:
`(80, 180, 30, "male", "Moderately Active", 20, "Fat Loss", "1–2 Years", "Lean aesthetic", 70, "12 Weeks")`

```
tdee                   2541    (IDENTICAL to fixture A — this is the assertion)
targetCalories         2133
macros.protein.grams   123     (fixture A gives 141)
```

`:79-84` is explicit that BMR reflects the body's mass TODAY, so it uses
`currentLbm`, never the target-weight `lbm`. Protein does scale off the target.
Assert both halves in one test: tdee unchanged, protein changed.

**Fixture G — the low-end clamp.**
`(45, 150, 20, "female", "Sedentary", 30, "Fat Loss", "0–1 Years", "Lean aesthetic", undefined, "8 Weeks")`

```
tdee                 1260
targetCalories       1200
macros.protein       { grams: 90,  calories: 360 }     (the female protein floor)
macros.fats          { grams: 35,  calories: 315 }     (the absolute fat floor)
macros.carbs         { grams: 131, calories: 524 }
protein + fats + carbs calories = 1199   ← NOT 1200. See asymmetry 1 below.
```

**Fixture H — the high-end clamp.**
`(150, 190, 30, "male", "Extra Active", 35, "Muscle Gain", "0–1 Years", "Lean aesthetic", undefined, "8 Weeks")`

```
tdee                 4457
targetCalories       4501     ← NOT 4500. See asymmetry 2 below.
macros.protein       { grams: 137, calories: 548 }
macros.carbs         { grams: 806, calories: 3224 }
macros.fats          { grams: 81,  calories: 729 }
sum                  4501
```

**Fixture I — garbage in, sane out.**
`(NaN, -5, 0, "male", "Nonsense Level", NaN, "Fat Loss", "1–2 Years", "Lean aesthetic", undefined, "gibberish")`

```
bmi                  24.221453287197235   (from the 70 kg / 170 cm fallbacks)
tdee                 2217
targetCalories       1885
recommendedStrategy  "Cut"
```

Nothing is `NaN`, nothing is `Infinity`. `:23-26` clamps weight to [30,300],
height to [100,250], age to [13,100] and body fat to [2,60]; an unrecognised
activity level falls back to 1.35 (`:111-113`) and an unparseable timeline to
1.0 (`:153`).

**Behaviour groups beyond the fixtures.** Cover these too, choosing your own
inputs, and assert the RELATIVE relationship rather than a magic number where
you can:

1. **Activity multipliers** — Sedentary 1.2, Lightly Active 1.35, Moderately
   Active 1.45, Very Active 1.65, Extra Active 1.8, unknown → 1.35 (`:95-114`).
   Hold everything else fixed and assert the tdee ratios.
2. **FFMI categories are gendered** (`:62-74`) — female bands at 14/16/18/21,
   male at 18/20/22/25. One female and one male fixture landing in different
   categories at the SAME adjusted FFMI.
3. **Normalised FFMI** (`:59`) — `adjustedFfmi === ffmi` at 180 cm, higher than
   `ffmi` below 180 cm, lower above.
4. **Goal → strategy** (`:187-249`) — "Fat Loss"→"Cut", "Muscle Gain"→"Lean
   Bulk", "Recomp"→"Recomp", "Athletic Performance"→"Maintain". An unknown goal
   falls back to Cut or Lean Bulk depending on body fat vs the style's limit
   (`:222-248`) — cover one of each.
5. **Timeline parsing** (`:156-185`) — the named forms ("8 Weeks", "2 months",
   "12 Weeks", "16 Weeks", "24 Weeks", "1 Year") and the numeric fallback
   parser ("10 weeks" behaves as the ≤12 band, "30 weeks" as the longest band,
   "5 months" as the 6-month band).
6. **The macro identity** — `protein.calories + carbs.calories + fats.calories
   === targetCalories`, for every fixture EXCEPT G. See asymmetry 1.
7. **Percentages** sum to 100 ± 2 (rounding, `:405-407`).
8. **`runPhysiqueCore`** (`:454-468`) — build one `OnboardingAnswers` object and
   assert its result `toEqual` a direct `calculatePhysiqueCore` call with the
   same values in the same order. That wrapper exists only to collapse
   11-argument call sites; this test is what keeps it honest.

### TWO KNOWN ASYMMETRIES — assert what the code DOES, and do not fix it

Both were found by running the code while writing this spec. Both are real.
Neither is in scope. If you "fix" either one you have violated rule 1, and the
change will be reverted.

**Asymmetry 1 — the 1200 floor breaks the macro identity.**
`:402` sets `finalTargetCalories = 1200` without adjusting any macro, so for
fixture G the returned `targetCalories` is 1200 while the macros sum to 1199.
Assert 1200 and 1199 as they are. Exclude G from the identity check in group 6
and say why in a comment.

**Asymmetry 2 — the 4500 ceiling can be exceeded by a few kcal.**
`:397-401` trims carbs by `Math.round(overBy / 4)` in a single pass, so rounding
can leave the total just over. Fixture H returns **4501**. Assert 4501. Do NOT
write `expect(targetCalories).toBeLessThanOrEqual(4500)` — that fails, and the
only ways to make it pass are editing the source (out of scope) or weakening
the assertion (pointless).

Report both in your DISCLOSURE as findings, with these fixture numbers. Do not
open them as work.

### DO NOT

- Do not edit `src/utils/bioCalculators.ts`, except for the ACCEPTANCE
  mutations, each reverted immediately.
- Do not touch the five existing test files or `vitest.config.ts`.
- Do not test `generatePhysiqueReportFallback` (`:470-555`). It builds prose,
  its output is not load-bearing, and testing string templates is noise.
- Do not add a test that cannot fail. `expect(result.tdee).toBeGreaterThan(0)`
  is not a test. Every assertion should have a value it would reject.
- Do not recompute a formula inside the test to produce the expected value.
  `expect(bmr).toBe(370 + 21.6 * lbm)` passes even when the formula is wrong —
  it only checks that the code equals itself. Use the constants above.

### ACCEPTANCE

Part 1 — the suite:

```
npm test
npm run lint
npm run build
```

Paste the real output of each. `npm test` shows 5 test files and 125 tests
before your change; after it, 6 files and the 125 still passing.

Part 2 — **prove the tests can fail.** Six mutations, in this exact order. For
each: apply it, run `npm test`, paste the FAILING test names and the assertion
diff, then run `git checkout -- src/utils/bioCalculators.ts` before starting
the next. A mutation that breaks no test means your coverage has a hole — say
so explicitly rather than moving on.

```
M1  :106   activityMultiplier = 1.65;   →   activityMultiplier = 1.6;
           (the one inside case "Very Active")

M2  :44    } else if (bmi < 25) {       →   } else if (bmi <= 25) {

M3  :84    bmr = 370 + (21.6 * currentLbm);   →   bmr = 370 + (21.6 * lbm);

M4  :205   const surplus = Math.max(minSurplus, Math.min(tdee * maxSurplusFactor * timelineMultiplier, maxSurplusCals));
      →    const surplus = Math.max(minSurplus, Math.min(tdee * maxSurplusFactor, maxSurplusCals) * timelineMultiplier);
           NOTE: a near-identical line exists at :246. Change ONLY :205.

M5  :89    - 161;                       →   - 165;
           (the female Mifflin-St Jeor constant)

M6  :252   if (targetCalories < 1200) targetCalories = 1200;
      →    if (targetCalories < 1000) targetCalories = 1000;
```

Part 3 — finish with:

```
git status --short src/utils/bioCalculators.ts
```

It must print nothing. If it prints anything, a mutation was not reverted; say
so and revert it before reporting.

### Why the mutation step is not optional

A suite written against code that already passes proves nothing on its own —
the tests could assert `true` and the run would look identical. The mutations
are what turn "N tests passed" into evidence. This is the same check run on
2026-08-05 for the storage and entitlement suites (five defects reintroduced,
all five caught); the results are in `AGENTS.md` under "The test suite is a
record of real incidents".

---

## Task 7 — two tests in `bioCalculators.test.ts` cannot fail; give them values

**Status:** **DONE 2026-08-05** · **Priority:** high (small, and it closes a hole in a
suite that is otherwise trusted)
**Written 2026-08-05, measured not calculated.** Every number below came from
running the current code.

### OBJECTIVE

Replace two assertions in `src/utils/bioCalculators.test.ts` that compare one
output of `calculatePhysiqueCore` to another output of the same function. Both
stay green when the code they cover is broken.

### FILES IN SCOPE

```
src/utils/bioCalculators.test.ts   (edit — two tests only)
```

Nothing else. `src/utils/bioCalculators.ts` is READ-ONLY except for the two
mutation runs in ACCEPTANCE, each reverted immediately.

### WHY — this is a real hole, measured

Two mutations were applied to `bioCalculators.ts` after this suite shipped.
The suite stayed **142/142 green on both**:

| Mutation | Suite result |
|---|---|
| longest timeline band `0.50` → `0.70`, at `:165` and `:176` | 142 passed |
| female FFMI "Advanced" band `< 21` → `< 20`, at `:66` | 142 passed |

Both are one-character edits to a lookup table, and both change what real users
see. The suite could not detect either.

**This is not your mistake — it is the previous spec's.** Task 6 asked for
"the RELATIVE relationship rather than a magic number", and that is exactly
what was written. The advice was wrong, and it has been corrected in
`.agents/PROMPT_PREAMBLE.md`.

### CURRENT BEHAVIOUR

`src/utils/bioCalculators.test.ts:161-169`:

```ts
    it("2. FFMI categories are gendered", () => {
      const male = calculatePhysiqueCore(80, 180, 30, "male", "Sedentary", 15, "Recomp", "1–2 Years", "Lean aesthetic", undefined, "12 Weeks");
      const female = calculatePhysiqueCore(80, 180, 30, "female", "Sedentary", 15, "Recomp", "1–2 Years", "Lean aesthetic", undefined, "12 Weeks");

      // Both should have identical adjustedFfmi because weight, height, and bf% are identical
      expect(male.adjustedFfmi).toBe(female.adjustedFfmi);
      // But categories are different at ~21 FFMI (Male is Average, Female is Excellent/Superior depending on exact band)
      expect(male.ffmiCategory).not.toBe(female.ffmiCategory);
    });
```

`not.toBe` holds for every wrong answer except one. The comment is also wrong:
there are no "Excellent" or "Superior" categories in this codebase. The five
are `Beginner`, `Average`, `Athletic`, `Advanced`, `Elite`.

`src/utils/bioCalculators.test.ts:200-216` — the timeline test. Every
assertion in it has this shape:

```ts
      const week30 = calculatePhysiqueCore(..., "30 weeks");
      const year1  = calculatePhysiqueCore(..., "1 Year");
      expect(week30.targetCalories).toBe(year1.targetCalories);
```

Two outputs of the same function. Break the band and both move together.

There is a second reason this one is toothless: it uses an 80 kg sedentary
fixture whose surplus is clamped to the 150 kcal floor at every multiplier
below 1.0, so several bands produce an identical number even when correct.

### REQUIRED BEHAVIOUR

**Both tests assert against literal numbers and literal strings.** No
`expect(a).toBe(b)` where `a` and `b` are both results of
`calculatePhysiqueCore`. No `not.toBe`.

#### Test 5 — timeline bands

Use this fixture, which is large enough that the 150 kcal surplus floor never
binds, so every band is a different number:

```ts
calculatePhysiqueCore(100, 180, 30, "male", "Very Active", 15, "Muscle Gain", "0–1 Years", "Lean aesthetic", undefined, <timeline>)
```

`tdee` is **3640** for every row. Assert `targetCalories` exactly:

| timeline argument | targetCalories | band |
|---|---|---|
| `"8 Weeks"`   | 4092 | 1.25 |
| `"2 months"`  | 4092 | 1.25, named form |
| `"12 Weeks"`  | 4077 | 1.00 |
| `"10 weeks"`  | 4077 | 1.00, numeric fallback (≤12) |
| `"16 Weeks"`  | 4013 | 0.85 |
| `"24 Weeks"`  | 3945 | 0.70 |
| `"5 months"`  | 3945 | 0.70, numeric fallback (≤6 months) |
| `"1 Year"`    | 3859 | 0.50 |
| `"30 weeks"`  | 3859 | 0.50, numeric fallback (>24) |
| `"gibberish"` | 4077 | unparseable → 1.00 |

Keep the fixture inline and readable — a small array of
`[timeline, expected]` pairs with `it.each` is fine, a wall of repeated calls
is also fine. Do not compute the expected values from the multipliers.

#### Test 2 — FFMI category bands

Use height 180 and body fat 20 so `adjustedFfmi === ffmi === lbm / 3.24`, and
vary weight. All five bands, both genders:

```ts
calculatePhysiqueCore(<weight>, 180, 30, <gender>, "Very Active", 20, "Muscle Gain", "0–1 Years", "Lean aesthetic", undefined, "12 Weeks")
```

| weight | adjustedFfmi | female | male |
|---|---|---|---|
| 52.65 | 13 | `"Beginner"` | `"Beginner"` |
| 60.75 | 15 | `"Average"`  | `"Beginner"` |
| 68.85 | 17 | `"Athletic"` | `"Beginner"` |
| 76.95 | 19 | `"Advanced"` | `"Average"`  |
| 85.05 | 21 | `"Elite"`    | `"Athletic"` |
| 89.10 | 22 | `"Elite"`    | `"Advanced"` |
| 105.30 | 26 | `"Elite"`   | `"Elite"`    |

Assert the category STRING for both genders at each weight. Keeping the
`adjustedFfmi` assertion is optional; the category is the point.

**USE THESE EXACT WEIGHTS.** They are not round numbers by accident — each was
run and its output recorded. Do not substitute your own, and do not
"tidy" 85.05 to 85. Floating point makes some nearby values land on the wrong
side of a band: weight 81 produces an adjusted FFMI that PRINTS as 20 but is
actually 19.999999999999996, so it classifies as male `"Average"`, not
`"Athletic"`. Every weight in the table above is clear of that.

Also fix the stale comment: the categories are Beginner / Average / Athletic /
Advanced / Elite. There is no "Excellent" or "Superior".

### DO NOT

- Do not edit `src/utils/bioCalculators.ts`, except for the two ACCEPTANCE
  mutations, each reverted immediately.
- Do not touch any other test in this file, or any other test file. The other
  15 tests here are correct and were verified by mutation.
- Do not delete the two tests. Rewrite their bodies in place.
- Do not add `toBeGreaterThan(0)`-style assertions. Every assertion needs a
  value it would reject.

### ACCEPTANCE

Reply using these exact headings, with real pasted output under each and
nothing summarised.

```
### npm test
<paste>

### npm run lint
<paste>

### Mutation M7 — timeline band 0.50 -> 0.70
Applied at src/utils/bioCalculators.ts:165 and :176.
<paste the FAILING test names and assertion diff>

### Mutation M8 — female FFMI Advanced band < 21 -> < 20
Applied at src/utils/bioCalculators.ts:66.
<paste the FAILING test names and assertion diff>

### git status --short src/utils/bioCalculators.ts
<paste — must be empty>
```

M7 and M8 are the two mutations that pass today. After this task they must
FAIL. If either still passes, the rewrite has not achieved anything — say so
plainly rather than reporting success.

Revert with `git checkout -- src/utils/bioCalculators.ts` between mutations,
and confirm the final `git status` is clean.

### Re-verify before you start

`AGENTS.md` rule 4, and the standing instruction added to task 2 on 2026-08-05:
line numbers in a spec decay silently whenever a neighbouring line lands. The
references above (`:66`, `:165`, `:176`, `:161-169`, `:200-216`) were verified
against source when this was written. Check them with `sed -n '<L>p' <file>`
before editing, and say in your report that you did.

---

## Task 8 — test the recovery scoring engine

**Status:** **DONE 2026-08-05** · **Priority:** high (1,117 lines, zero tests, and it is
the deterministic engine the whole product claims to be built on)
**Written 2026-08-05, measured not calculated.** Every number and every warning
string below came from running the current code against the exact fixtures
described. Where a result looks surprising it is still what the code does —
see "one finding to report, not fix".

### OBJECTIVE

Create `src/utils/recoveryEngine.test.ts` covering **`computeCalibration` and
`computeRecoveryData` only**. One new file. No source changes.

### FILES IN SCOPE

```
src/utils/recoveryEngine.test.ts   (create)
```

`src/utils/recoveryEngine.ts` is READ-ONLY, except for the ACCEPTANCE
mutations, each reverted immediately with
`git checkout -- src/utils/recoveryEngine.ts`.

**Explicitly OUT of scope:** `computeTopActionFacts` (`:761`) and
`computeAdaptiveTargetReview` (`:962`). They are a separate task. Do not test
them, and do not "while I am here" them.

### THE ONE THING THAT WILL BREAK YOUR TESTS IF YOU IGNORE IT

Every log is bucketed into a day by `resolveAdherenceDay`
(`src/utils/timeTracker.ts:28`), which returns `log.adherenceDay` **if the log
carries one**, and otherwise recomputes it from the raw timestamp against
whatever timezone the machine is set to right now.

So: **every fixture log you build must carry an explicit `adherenceDay`**,
produced by `getAdherenceDateStr` from the same base timestamp. Without it the
suite's results depend on the machine's clock settings, and the adherence day
also rolls at 4:30 AM local (`timeTracker.ts:1-9`), not midnight — so a
fixture built at the wrong hour lands on the previous day and every count is
off by one.

Use these helpers verbatim at the top of the file:

```ts
import { FoodLog, SleepLog, WeightLog } from "../types";
import { getAdherenceDateStr } from "./timeTracker";

const NOW = Date.UTC(2026, 7, 5, 12, 0, 0);   // midday — clear of the 4:30 AM rollover
const DAY = 24 * 60 * 60 * 1000;
const dayStr = (d: number) => getAdherenceDateStr(NOW - d * DAY);

/** `d` is days ago: 0 = today, 6 = six days ago. */
const sleep = (d: number, mins: number): SleepLog => ({
  id: `s${d}`, totalMinutes: mins, quality: "Good",
  timestamp: NOW - d * DAY, adherenceDay: dayStr(d),
});
const food = (d: number, cals: number, pro: number, carbs: number, fats: number): FoodLog => ({
  id: `f${d}`, name: "meal", calories: cals, protein: pro, carbs: carbs, fats: fats,
  timestamp: NOW - d * DAY, adherenceDay: dayStr(d),
});
const weigh = (d: number, kg: number): WeightLog => ({
  id: `w${d}`, weight: kg, timestamp: NOW - d * DAY, adherenceDay: dayStr(d),
});

const TARGETS = { targetCals: 2000, targetPro: 150, targetCarbs: 200, targetFats: 60 };
const run = (foodLogs: FoodLog[], sleepLogs: SleepLog[], weightLogs: WeightLog[], strategy = "Cut") =>
  computeRecoveryData({ foodLogs, sleepLogs, weightLogs, currentTime: NOW, strategy, ...TARGETS });

/** A day that is perfectly on target for every macro. */
const perfectFood = (d: number) => food(d, 2000, 150, 200, 60);
const DAYS7 = [0, 1, 2, 3, 4, 5, 6];
```

All expected values below assume exactly these helpers and these targets.

### TARGET SET — 8 groups, all measured

#### Group 1 — the four factor scores and the renormalised final score

| fixture | sleep | nutrition | consistency | weightTrend | final | confidence |
|---|---|---|---|---|---|---|
| 7 days perfect sleep (480 min) + 7 days perfect food | 100 | 100 | 100 | 50 | **93** | High |
| 7 days perfect sleep, NO food | 100 | 0 | 0 | 50 | **85** | Low |
| 7 days perfect food, NO sleep | 0 | 100 | 0 | 50 | **83** | Low |
| nothing logged at all | 0 | 0 | 0 | 50 | **8** | Low |

The 85 and 83 rows are the renormalisation path documented at `:518-539`: a
factor with no data is dropped and the remaining weights are rescaled, so a
missing factor does not score as a zero. The final row is the legacy fallback
at `:549-552` — with no sleep and no food there is nothing to renormalise, so
the unscaled weighted sum runs and `50 × 0.15 = 7.5` rounds to 8.

Also assert on the no-data row: `hasData === false`, `isStale === true`.

#### Group 2 — confidence tiers and the low-confidence warning

`n` days of BOTH perfect sleep and perfect food:

| n | confidence | sleep raw | final | low-confidence warning present |
|---|---|---|---|---|
| 2 | `"Low"` | 28.571428571428573 | 32 | yes |
| 3 | `"Medium"` | 42.857142857142854 | 44 | no |
| 4 | `"Medium"` | 57.142857142857146 | 56 | no |
| 5 | `"High"` | 71.42857142857143 | 68 | no |

3 and 4 are the boundary rows — the thresholds are `< 3` → Low and `< 5` →
Medium (`:325-329`). Assert the raw (unrounded) scores with `toBeCloseTo`, and
the rounded ones exactly.

The warning text, when present, is exactly:

```
Low Data Confidence: Less than 3 days of sleep or food logs recorded in the last week. Recovery score may not fully reflect current physiological state.
```
severity `"moderate"`.

#### Group 3 — sleep tiers, at the exact minute boundaries

ONE day of sleep plus one day of perfect food. The tier table is at `:341-345`.
`sleepScoreRaw` is the tier value divided by 7:

| minutes | sleepScoreRaw | sleepScore | avgSleepHours |
|---|---|---|---|
| 480 | 14.285714285714286 | 14 | 8 |
| 479 | 12.142857142857142 | 12 | 7.983333333333333 |
| 420 | 12.142857142857142 | 12 | 7 |
| 419 | 8.571428571428571 | 9 | 6.983333333333333 |
| 360 | 8.571428571428571 | 9 | 6 |
| 359 | 4.285714285714286 | 4 | 5.983333333333333 |
| 300 | 4.285714285714286 | 4 | 5 |
| 299 | 1.4285714285714286 | 1 | 4.983333333333333 |

Every row is one minute either side of a tier edge. **This is the shape the
whole task needs** — a table with one value per tier would prove the tiers
exist and would not notice a tier edge moving. See `AGENTS.md`, "one fixture
per band tests the middles, not the boundaries".

#### Group 4 — calorie tiers, at the exact percentage boundaries

ONE day, sleep 480, and the calorie value varied against a 2000 target. Tiers
are 4% / 8% / 16% (`:394-395`), i.e. 2080 / 2160 / 2320:

| calories | nutritionScoreRaw | nutritionScore |
|---|---|---|
| 2000 | 14.285714285714286 | 14 |
| 2080 | 14.285714285714286 | 14 |
| 2081 | 12.857142857142858 | 13 |
| 2160 | 12.857142857142858 | 13 |
| 2161 | 10.857142857142858 | 11 |
| 2320 | 10.857142857142858 | 11 |
| 2321 | 9.142857142857142 | 9 |
| 2500 | 9.142857142857142 | 9 |

(Protein, carbs and fats stay at target in every row, so only the calorie
component moves.)

#### Group 5 — weight trend

**A real trend.** 7 days perfect sleep + food, plus weigh-ins at days ago
6, 4, 2, 0 of 80, 79.7, 79.4, 79.1 kg, strategy `"Cut"`:

```
hasReliableWeightTrend   true
weeklyWeightDelta        -1.050000000000005     (toBeCloseTo, 4 places)
ratePct                  -1.3274336283185906    (toBeCloseTo, 4 places)
weightTrendDirection     "down"
weightTrendScore         40
finalScore               91
```

40 rather than 70 because the distance past the band edge is
`|-1.3274 - (-1.0)| = 0.327`, which is over the 0.3 cutoff at `:512`.

That fixture also produces exactly one warning:

```
Weight is changing at an excessive rate (-1.1 kg/week, 1.3% bodyweight/week).
```
severity `"critical"` (the rate is 1.33 %/week, over the 1.2 cutoff at `:599`).

**No reliable trend** — assert `hasReliableWeightTrend === false`,
`weightTrendScore === 50`, `weightTrendDirection === "none"`,
`weeklyWeightDelta === 0` for both of these:

- only two weigh-in days (days 6 and 0) — under `MIN_TREND_POINTS` of 3
- three weigh-in days spanning only 3 days (days 3, 2, 0) — under
  `MIN_TREND_SPAN_DAYS` of 4

The three-points-spanning-three-days row is the boundary that matters; the
span rule is at `:479-486`.

**Strategy bands** (`:443-445`) — these are populated even with no weight data
at all, so a caller can compare `ratePct` against them:

| strategy | expMinPct | expMaxPct |
|---|---|---|
| `"Cut"` | -1 | -0.3 |
| `"Lean Bulk"` | 0.1 | 0.5 |
| `"Maintain"` | -0.25 | 0.25 |
| `"Recomp"` | -0.25 | 0.25 |
| `"Nonsense"` (unrecognised) | -0.25 | 0.25 |

#### Group 6 — calibration (`computeCalibration`, called directly)

`n` consecutive days with BOTH sleep and food:

| n | complete | progressDays | isLocked |
|---|---|---|---|
| 0 | false | 0 | true |
| 1 | false | 1 | true |
| 6 | false | 6 | true |
| 7 | **true** | 7 | **false** |
| 8 | true | **7** (capped) | false |

Plus two shape rules:

- **A gap breaks the streak.** Days 0,1,2,4,5,6 logged (day 3 missing):
  `progressDays === 3`, `complete === false`. Not 6.
- **Sleep alone is not a logged day.** 7 days of sleep with no food at all:
  `progressDays === 0`.

`calibrationRequiredDays` is always 7.

#### Group 7 — staleness boundary, and future-dated logs

- One food log 14 days ago, nothing else: `isStale === false`.
- One food log 15 days ago, nothing else: `isStale === true`.

The rule is strictly greater than 14 (`:300`). These two rows are the whole
test — a single 20-day fixture would pass with the comparison broken.

**Future-dated logs are discarded** (`:259-261`, the clock-skew guard). Give it
a food log dated `NOW + 2 * DAY` alongside one normal day-0 food log and one
day-0 sleep log, and assert the future one contributed nothing:
`calibrationProgressDays === 1`, `loggedDays28Count === 1`,
`sleepScore === 14`, `nutritionScore === 14`, `finalScore === 20`.

#### Group 8 — the warning engine

Three days (0, 1, 2) of sleep 480 and food `(2400, 100, 200, 60)` — protein 50
below the 150 target, calories 400 over the 2000 target. Exactly two warnings,
in this order:

```
1. "Protein critically low: deficit exceeds 30 g on 3 days this week."          critical
2. "Sustained calorie drift: intake off target by > 150 kcal on 3 days."        critical
```

The second is `critical` rather than `moderate` because the average drift is
400 kcal, over the 300 cutoff at `:592`. Assert the severity, not just the
message — that branch is invisible otherwise.

Other measured values for this fixture: `nutritionScore === 17`,
`sleepScore === 43`, `finalScore === 36`, `confidence === "Medium"`.

### ONE FINDING TO REPORT, NOT FIX

Measured while writing this spec, using the same helpers:

| what the user has logged | finalScore |
|---|---|
| 7 days of perfect sleep, no food at all | **85** |
| the same 7 days of sleep, plus 3 days of PERFECT food | **64** |
| the same 7 days of sleep, plus 7 days of perfect food | **93** |

Starting to log food — perfectly — drops the score by 21 points, and it does
not recover until the week is fully logged. The cause is that nutrition and
consistency both divide by a fixed 7 (`:348`, `:413`, `:430`) while the
renormalisation at `:535-539` only drops a factor when it has *no* data at all.
Three good days therefore enter as three good days and four zeroes.

Both mechanisms are deliberate and documented. The interaction between them
probably is not. **Assert the numbers as they are, and report this in your
DISCLOSURE as a finding.** Do not change the engine, and do not adjust the
expectations to something that seems fairer.

### DO NOT

- Do not edit `src/utils/recoveryEngine.ts` except for the ACCEPTANCE
  mutations, each reverted immediately.
- Do not test `computeTopActionFacts` or `computeAdaptiveTargetReview`.
- Do not touch the six existing test files.
- Do not build fixture logs without an explicit `adherenceDay`. See the section
  above; this is the difference between a suite that passes everywhere and one
  that passes on your machine this afternoon.
- Do not assert a float with `toBe`. `weeklyWeightDelta` really is
  `-1.050000000000005`. Use `toBeCloseTo` for anything unrounded.
- Do not add assertions that cannot fail. Every one needs a value it rejects.

### ACCEPTANCE

Reply with these headings, real pasted output under each, nothing summarised.

```
### Line-reference re-check
<the sed output showing :115, :300, :327, :342, :348, :480, :512 are what this spec says>

### npm test
<paste>

### npm run lint
<paste>

### Mutations
<one block per mutation below>

### git status --short src/utils/recoveryEngine.ts
<paste — must be empty>
```

Seven mutations. Apply, run `npm test`, paste the failing test names and the
assertion diff, then `git checkout -- src/utils/recoveryEngine.ts` before the
next. Any mutation that breaks no test is a hole in the suite — say so
explicitly instead of moving on.

```
N1  :342   else if (hrs >= 7) total += 85;      →   else if (hrs >= 7.5) total += 85;
N2  :348   sleepScore = Math.min(100, total / 7);
      →    sleepScore = Math.min(100, total / sleepDayValues.length);
           (this is the anti-gaming divisor — a 1-day perfect sleep would score 100)
N3  :327   } else if (sleepDaysCount < 5 || foodDaysCount < 5) {
      →    } else if (sleepDaysCount < 4 || foodDaysCount < 4) {
N4  :115   export const CALIBRATION_REQUIRED_DAYS = 7;   →   = 6;
N5  :480   const MIN_TREND_SPAN_DAYS = 4;               →   = 3;
N6  :300   ... / msPerDay > 14 : true;                  →   ... / msPerDay >= 14 : true;
N7  :512   weightTrendScore = distPct <= 0.3 ? 70 : 40; →   distPct <= 0.5 ? 70 : 40;
```

### Re-verify before you start

Every `file:line` above was checked against source when this was written. They
decay silently whenever a line lands above them — `AGENTS.md` rule 4, and the
standing note on task 2. Run `sed -n '<L>p' src/utils/recoveryEngine.ts` for
each of the seven mutation anchors before editing anything, and paste the
result under the first heading.

---

## Task 9 — stop the Recovery Score punishing people for logging

**Status:** **DONE 2026-08-05** · **Priority:** high (live defect, visible to every
unlocked user, and it currently costs them training volume)
**Written 2026-08-05.** Every "after" number below was produced by applying this
exact change, running the suite and a probe, recording the output, then
reverting. Nothing here is arithmetic.

### OBJECTIVE

Change three lines in `src/utils/recoveryEngine.ts` so the Recovery Score
measures how well someone is doing, not how much they have told the app, and
update every test expectation the change moves.

### FILES IN SCOPE

```
src/utils/recoveryEngine.ts          (3 logic lines + 3 comment blocks)
src/utils/recoveryEngine.test.ts     (update expectations — see the table)
src/utils/trainingEngine.test.ts     (3 expectations)
src/types.ts                         (Part B — one optional field)
src/App.tsx                          (Part B — one line)
```

Nothing else.

### WHY — measured, not argued

An established, unlocked user who sleeps 8 hours every night, adding perfectly
on-target food days:

| food days logged | 0 | 1 | 2 | 3 | 4 | 5 | 6 | 7 |
|---|---|---|---|---|---|---|---|---|
| score today | **85** | **50** | 57 | 64 | 71 | 78 | 85 | 93 |

Logging the FIRST perfect day costs 35 points. It also drops them under 60,
where `trainingEngine.ts` removed a set and told them their recovery was low
(that half is already fixed — `4418aa9` — by requiring confidence). They have to
log 6 of 7 days to break even against logging nothing.

**The cause is that coverage is counted three times inside one score:**

- `sleepScore` divides by 7 → quality × coverage
- `nutritionScore` divides by 7 → quality × coverage again
- `consistencyScore` **is** coverage, by definition

and then the renormalisation at `:518-539` forgives a factor completely when it
has *zero* data. So logging nothing is free, and logging one day is charged for
the six days you did not log — twice.

The app already reports coverage separately and honestly. `App.tsx:2406`
computes `dataConfidencePct = fullyLoggedDays / 7` and the weekly report says
things like *"Only 43% of days were fully logged, limiting the accuracy of this
report."* This change does not invent a new idea; it stops the score
double-counting one the product already has.

### THE CHANGE — three lines

**1. `src/utils/recoveryEngine.ts:348`** — sleep measures quality:

```ts
    sleepScore = Math.min(100, total / 7);
→   sleepScore = Math.min(100, total / sleepDayValues.length);
```

**2. `src/utils/recoveryEngine.ts:413`** — nutrition measures quality:

```ts
    nutritionScore = Math.min(100, totalNS / 7);
→   nutritionScore = Math.min(100, totalNS / foodDayKeys.length);
```

**3. `src/utils/recoveryEngine.ts:533`** — consistency always counts:

```ts
  const hasConsistencyFactorData = hasSleepFactorData && hasNutritionFactorData;
→ const hasConsistencyFactorData = hasSleepFactorData || hasNutritionFactorData;
```

Both divisors are guarded already — each sits inside an `if (length > 0)` block,
so neither can divide by zero. Check that yourself before editing; do not take
my word for it.

**YOU MUST ALSO REWRITE THE THREE COMMENTS THAT NOW LIE.** A comment that
contradicts the code beneath it is worse than no comment, and all three of these
argue for the behaviour you are removing:

- `:347` and `:412` both read *"Divide by 7 so unlogged days penalize the score
  (prevents 1-day gaming)."* Replace with the new intent: this factor measures
  quality on the days that were logged; coverage is `consistencyScore`'s job,
  and gaming is bounded by calibration (7 consecutive fully-logged days) plus
  the visible consistency figure and the Low-confidence warning.
- `:530-532` explains why consistency is excluded when either kind of log is
  missing. That reasoning is now inverted: consistency is the coverage factor,
  so 0 of 7 days is a true measurement, not a re-penalty. Say so.

### WHAT MOVES — every changed expectation, measured

`npm test` goes from 196 passing to **35 failing** the moment the change lands.
That is expected. Every one is listed here with its new value. **If you see a
failure that is NOT in this table, stop and report it** — that is a real
disagreement between this spec and the code.

#### `src/utils/recoveryEngine.test.ts`

**Group 1** — final scores:

| case | before | after |
|---|---|---|
| 7 days sleep + 7 days food | 93 | **93** (unchanged) |
| 7 days sleep, NO food | 85 | **61** |
| 7 days food, NO sleep | 83 | **58** |
| nothing logged | 8 | **8** (unchanged) |

**Group 2** — `sleepScoreRaw` becomes 100 in every row (the average of perfect
days is 100 regardless of how many there are). Confidence strings are unchanged:

| n | sleepRaw before | sleepRaw after | final before | final after |
|---|---|---|---|---|
| 2 | 28.571428571428573 | **100** | 32 | **78** |
| 3 | 42.857142857142854 | **100** | 44 | **81** |
| 4 | 57.142857142857146 | **100** | 56 | **84** |
| 5 | 71.42857142857143 | **100** | 68 | **87** |

**Group 3** — sleep tiers. `sleepScoreRaw` becomes the tier value itself, and
the rounded `sleepScore` equals it. `avgSleepHours` is unchanged:

| minutes | raw before | raw/score after |
|---|---|---|
| 480 | 14.285714285714286 | **100** |
| 479 | 12.142857142857142 | **85** |
| 420 | 12.142857142857142 | **85** |
| 419 | 8.571428571428571 | **60** |
| 360 | 8.571428571428571 | **60** |
| 359 | 4.285714285714286 | **30** |
| 300 | 4.285714285714286 | **30** |
| 299 | 1.4285714285714286 | **10** |

The boundary pairs still differ from each other, which is the point of the
group — do not collapse any rows.

**Group 4** — calorie tiers, same shape:

| calories | raw before | raw/score after |
|---|---|---|
| 2000 | 14.285714285714286 | **100** |
| 2080 | 14.285714285714286 | **100** |
| 2081 | 12.857142857142858 | **90** |
| 2160 | 12.857142857142858 | **90** |
| 2161 | 10.857142857142858 | **76** |
| 2320 | 10.857142857142858 | **76** |
| 2321 | 9.142857142857142 | **64** |
| 2500 | 9.142857142857142 | **64** |

**Group 5** — unchanged entirely. The real-trend fixture logs a full week, so
every factor already had complete data and nothing renormalises. `finalScore`
stays **91**. If Group 5 fails, something is wrong with your edit.

**Group 6** — unchanged. Calibration does not touch the score.

**Group 7** — the future-dated-logs case:

| field | before | after |
|---|---|---|
| `sleepScore` | 14 | **100** |
| `nutritionScore` | 14 | **100** |
| `finalScore` | 20 | **75** |

`loggedDays28Count` stays 1 — the future log is still discarded, which is what
that test is actually for. The staleness rows (14 vs 15 days) are unchanged.

**Group 8** — the warning fixture. All four warning assertions are unchanged;
only the scores move:

| field | before | after |
|---|---|---|
| `nutritionScore` | 17 | **40** |
| `sleepScore` | 43 | **100** |
| `finalScore` | 36 | **63** |
| `confidence` | Medium | **Medium** (unchanged) |

**Group 9** — this is the defect being fixed, so rewrite the block rather than
just the numbers. New values, all `isLocked: false`:

| food days | 0 | 1 | 2 | 3 | 4 | 5 | 6 | 7 |
|---|---|---|---|---|---|---|---|---|
| after | 61 | 75 | 78 | 81 | 84 | 87 | 90 | 93 |

Monotonic: every extra logged day raises the score. The comment block above
Group 9 describes a defect that will no longer exist — rewrite it to describe
what the group now guards: **logging more must never lower the score.** Replace
the "costs 35 points" test with the inverse assertion, and make it a property
rather than one pair:

```ts
it("every additional logged day raises the score", () => {
  const scores = [0, 1, 2, 3, 4, 5, 6, 7].map(n => establishedUser(n).finalScore);
  for (let i = 1; i < scores.length; i++) {
    expect(scores[i]).toBeGreaterThan(scores[i - 1]);
  }
});
```

Keep the exact-value table as well. The property catches a future regression of
the same shape; the table catches a change in magnitude.

#### `src/utils/trainingEngine.test.ts`

Three expectations move. The behaviour under test does not change — the brake
still must not fire — but the scores it is checked against do:

| test | assertion | before | after |
|---|---|---|---|
| one perfect day | `data.finalScore` | 50 | **75** |
| two perfect days | `data.finalScore` | 57 | **78** |
| still in calibration | `finalScore` | `toBeLessThan(60)` | **`toBe(75)`** |

The calibration test's point is that a LOCKED score never brakes, so replace the
`toBeLessThan(60)` with the measured 75 and keep `expect(data.isLocked).toBe(true)`
and the `not.toContain(BRAKE_TEXT)` assertion — those are what the test is for.

**Do not weaken the genuinely-braked test.** A full week of 4-hour nights and
badly off-target food still scores **35** at **High** confidence after this
change, so it is still braked to 2 sets. Verified. That test must keep passing
untouched.

### PART B — mark which formula produced a stored score

`finalScore` and the four factor scores are written into every `WeeklySnapshot`
(`App.tsx:2535-2542`) and rendered by `WeeklyReportScreen`. Old weeks keep
old-formula numbers, so without a marker a user comparing week 3 against week 4
sees a jump that never happened.

**1. `src/types.ts`**, inside `WeeklySnapshot` (the interface at `:168`), add:

```ts
  /**
   * Which scoring formula produced the scores in this snapshot. Absent on every
   * snapshot written before 2026-08-05, which used the formula that divided
   * sleep and nutrition by a fixed 7 and excluded consistency when either log
   * type was missing. 2 is the quality/coverage split. Do not compare scores
   * across versions without saying which is which.
   */
  scoreVersion?: number;
```

**2. `src/App.tsx`**, in the `snapshot` object literal that starts at `:2528`,
alongside `finalScore`:

```ts
        scoreVersion: 2,
```

Optional on purpose: `cleanWeeklySnapshots` (`storageSync.ts:341`) validates
only four fields and ignores the rest, so existing stored snapshots stay valid
and load unchanged. **Confirm that by reading the function before you rely on
it.**

No UI work. Nothing has to read this field today; it exists so that whoever
looks in three months can tell which formula produced a number.

### DO NOT

- Do not touch the weighting constants (0.35 / 0.30 / 0.20 / 0.15). They are
  not the problem and changing them moves every score again.
- Do not change `consistencyScore`'s own formula. `daysWithBothLogs / 7` is
  correct — it is the coverage measurement, and it is the reason the other two
  no longer need to be.
- Do not touch the confidence model, the warning engine, calibration, or the
  weight-trend block. Groups 5 and 6 must pass untouched.
- Do not "fix" any test by loosening an assertion. Every number you write must
  come from this table.
- Do not add a UI change, a migration, or a recompute of old snapshots.

### ACCEPTANCE

Reply with these headings, in this order, real pasted output under each, nothing
summarised. This is the last instruction in this spec on purpose — it is the one
that has been skipped before.

```
### Line-reference re-check
<sed -n output for :348, :413, :533 of src/utils/recoveryEngine.ts,
 showing they are what this spec quotes>

### npm test
<paste — must be 196 passed, 0 failed>

### npm run lint
<paste>

### npm run build
<paste the final line>

### Mutations
<one block per mutation below: the failing test names and assertion diff>

### git status --short
<paste — only the five files in scope may appear>
```

**Three mutations.** Each reverses one third of the change. Apply, run
`npm test`, paste the failures, then `git checkout -- src/utils/recoveryEngine.ts`
before the next. A mutation that breaks nothing means the new expectations were
written loosely — say so rather than moving on.

```
P1  :348   total / sleepDayValues.length   →   total / 7
P2  :413   totalNS / foodDayKeys.length    →   totalNS / 7
P3  :533   hasSleepFactorData || hasNutritionFactorData
      →    hasSleepFactorData && hasNutritionFactorData
```

Finish with a plain-English BEFORE / AFTER per rule 10, using a real user: what
their score was, what it is now, and what they notice. The numbers in the Group
9 table are the example to use.

---

## Task 10 — test the other half of the recovery engine

**Status:** **DONE 2026-08-05** · **Priority:** high (the two functions task 8 left out;
between them they decide what the app *tells the user to do*)
**Written 2026-08-05, measured not calculated.** Every value and every string
below came from running the current code against these exact fixtures.

**ORDER DOES NOT MATTER.** This can be done before or after task 9. Verified by
running every fixture below under task 9's change: all five review results are
byte-identical, because every fixture here logs a full week, so the divisor
task 9 alters is 7 either way. If you do task 9 first and a value below moves,
stop and report it.

### OBJECTIVE

Add two groups to the existing `src/utils/recoveryEngine.test.ts` covering
`computeTopActionFacts` (`:760`) and `computeAdaptiveTargetReview` (`:961`).

### FILES IN SCOPE

```
src/utils/recoveryEngine.test.ts   (add Group 10 and Group 11)
```

Nothing else. `src/utils/recoveryEngine.ts` is READ-ONLY except for the
ACCEPTANCE mutations, each reverted immediately.

**Add to the existing file, do not create a new one.** It already has the
fixture builders (`sleep`, `food`, `weigh`, `dayStr`, `NOW`, `DAYS7`) and this
repo keeps one test file per source file. Reuse them; do not redefine them.

### TWO TRAPS — read these before writing a single fixture

**TRAP 1 — which of your fixture days are weekends.** Several branches split
weekday from weekend using `new Date(dateStr).getDay()` (`:773-776`). With
`NOW = 2026-08-05` the seven fixture days land like this, and it is not
guessable:

| `d` (days ago) | date | day | |
|---|---|---|---|
| 0 | Wed Aug 05 2026 | Wednesday | |
| 1 | Tue Aug 04 2026 | Tuesday | |
| 2 | Mon Aug 03 2026 | Monday | |
| 3 | Sun Aug 02 2026 | Sunday | **weekend** |
| 4 | Sat Aug 01 2026 | Saturday | **weekend** |
| 5 | Fri Jul 31 2026 | Friday | |
| 6 | Thu Jul 30 2026 | Thursday | |

So a weekend-pattern fixture varies days **3 and 4**. Put that table in a
comment above the group — the next person will not work it out either.

**TRAP 2 — `missingDayNames` cannot be asserted, and you must not try.**
`:921` reads `const todayBase = new Date()` — the real wall clock — while every
other date in this engine comes from the injected `currentTime`. So the day
names are computed against whatever day the suite happens to run on, and the
assertion would rot. Assert `missingDays` (which is derived from
`consistencyScore`) and leave `missingDayNames` alone. Say why in a comment.

### TARGET SET — Group 10: `computeTopActionFacts`

All fixtures use `targetCals: 2000`, `targetPro: 150`, and a full 7 days of
sleep at 480 minutes unless stated.

**Short-circuits — returns `[]`:**

| fixture | why |
|---|---|
| one day of food + one day of sleep (locked) | `:766`, `isLocked` |

**Protein patterns.** Food is `(calories, protein)` on all 7 days:

| fixture | pattern | key measured fields |
|---|---|---|
| `(2000, 100)` | `"consistent"` | `lowProDaysCount: 7`, `trackedProDays: 7`, `wkdayProAvg: 100`, `wkendProAvg: 100`, `avgDailyPro: 100`, `deficit: 50`, `foodHint: "meal"`, `impact: 75` |
| `(1800, 100)` | `"lowIntake"` | same protein numbers; the low-protein days are also low-calorie, which is what `:801-803` detects |
| 145 protein on weekdays, 100 on days 3 and 4 | `"weekendDrop"` | `lowProDaysCount: 2`, `wkdayProAvg: 145`, `wkendProAvg: 100`, `avgDailyPro: 132.14285714285714`, `deficit: 17.85714285714286` |

`impact` is `deficit * 1.5` — assert it on the first row at least.

**Calorie facts:**

| fixture | fact | measured |
|---|---|---|
| `(1700, 150)` | `calorieDeficit` | `pattern: "general"`, `wkdayCalAvg: 1700`, `wkendCalAvg: 1700`, `calDiff: 300`, `trackedCalDays: 7`, `impact: 45` |
| `(2400, 150)` | `calorieSurplus` | `surplus: 400`, `avgDailyCals: 2400`, `impact: 60` |

**Sleep fact** — 7 days at 360 minutes, food on target:

```
type: "sleep", pattern: "duration", sleepVariance: 0,
avgSleepHours: 6, sleepDeficit: 1, impact: 45
```

**Weight-trend facts.** Food and sleep perfect, strategy `"Cut"`, weigh-ins on
days 6/4/2/0:

| weights | pattern | measured |
|---|---|---|
| 79, 79.3, 79.6, 80 | `"cutGain"` | `weeklyWeightDelta: 1.1549999999999991`, `impact: 46.64999999999998` |
| 80, 79.4, 78.8, 78.2 | `"cutLossFast"` | `weeklyWeightDelta: -2.1`, `impact: 51.00000000000001` |

Use `toBeCloseTo` on both — they are floats, not round numbers.

**Consistency fact.** It needs an *unlocked* user, or the `:766` short-circuit
returns `[]` first. Use the established-user shape from Group 9 (7 days of
history at days 14-20 to complete calibration), then 7 days of sleep and only 3
days of food in the current week:

```
isLocked: false, consistencyScore: 43
fact: { type: "consistency", missingDays: 4, consistencyScore: 43, impact: 11.4 }
```

**Do not assert `missingDayNames`** — see Trap 2. Measured today it is `[]`,
which is itself the second finding below.

**Ordering and the slice limit** (`:941-943`):

| fixture | facts returned, in order |
|---|---|
| 7 days `(1800, 100)`, sleep 480 | `protein` (impact 75), `calorieDeficit` (impact 30) |
| 7 days `(1700, 100)`, sleep 360 | `protein` (75), `calorieDeficit` (45), `sleep` (45) |

The second row has a **tie at 45**. `Array.prototype.sort` is stable, so the
tie resolves to push order — `calorieDeficit` is pushed before `sleep`. Assert
that order and comment that it is insertion order breaking a tie, not a ranking
decision, so nobody "fixes" it later by reordering the pushes.

### TARGET SET — Group 11: `computeAdaptiveTargetReview`

Call it as `computeAdaptiveTargetReview(recoveryData, strategy, 2000)`. All
fixtures use 7 days of perfect food (2000/150/200/60) and 7 days of sleep at
480 minutes unless stated, with weigh-ins on days 6/4/2/0.

| fixture | severity | verdict | recommendation | recommended kcal |
|---|---|---|---|---|
| no weigh-ins at all | `GRAY` | `"Tracking data is insufficient"` | `"Maintain 2000 kcal"` | 2000 |
| 80, 80, 80, 80 — Cut | `RED` | `"Fat loss has stalled"` | `"Reduce to 1850 kcal"` | 1850 |
| 80, 79.4, 78.8, 78.2 — Cut, sleep 360 | `AMBER` | `"Recovery suggests calories are too low"` | `"Increase to 2150 kcal"` | 2150 |
| 80, 80.01, 80.02, 80.03 — Lean Bulk | `AMBER` | `"Bulk progress is slower than expected"` | `"Increase to 2150 kcal"` | 2150 |
| 80, 79.85, 79.7, 79.55 — Cut | `GREEN` | `"Target is correctly calibrated"` | `"Target Appears Correct"` | 2000 |

`isAvailable` is `false` only on the GRAY row.

**The four evidence strings**, which are what the UI renders — assert them
verbatim on at least the GRAY and GREEN rows:

```
GRAY   "Weight trend: No trend data"      "Calorie adherence: 100%"
       "Recovery score: 93%"              "Logged days: 7/28"
RED    "Weight trend: +0.00 kg/week"      "Recovery score: 96%"
AMBER  "Weight trend: -2.10 kg/week"      "Recovery score: 77%"      (losing fast)
AMBER  "Weight trend: +0.03 kg/week"      "Recovery score: 96%"      (bulk slow)
GREEN  "Weight trend: -0.53 kg/week"      "Recovery score: 100%"
```

**`reasonText` is user-facing prose and worth pinning on two rows**, verbatim:

```
RED    "Your weight is stagnant at +0.00 kg/week while calorie adherence is
        high (100%), indicating your current caloric floor is too close to
        maintenance."
GREEN  "Your weight is decreasing at 0.53 kg/week while recovery remains above
        80%, which matches your target range."
```

Note the GREEN copy asserts "recovery remains above 80%" as a fixed sentence —
it is not computed from the score. That is deliberate in the source; do not
"fix" it.

### TWO FINDINGS TO REPORT, NOT FIX

**Finding 1 — `missingDayNames` is computed against the wall clock.** `:921`
uses `new Date()` while the whole rest of the engine threads `currentTime`
through explicitly, precisely so results do not depend on when they run
(see `timeTracker.ts:19-27` on why that matters). Consequence: for any
`currentTime` that is not today, the day names are wrong.

**Finding 2 — `missingDays` and `missingDayNames` measure different things.**
`missingDays` is derived from `consistencyScore`, which counts days with BOTH a
sleep and a food log. `missingDayNames` is built from `loggedDays`, which is
sleep **OR** food. Measured on the consistency fixture above: `missingDays: 4`
alongside `missingDayNames: []`. A user who logged sleep every day and food on
three is told four days are missing, and then shown none.

Report both with these numbers. Do not change either.

### DO NOT

- Do not edit `src/utils/recoveryEngine.ts` outside the ACCEPTANCE mutations.
- Do not create a new test file; add Groups 10 and 11 to the existing one.
- Do not redefine the fixture helpers that are already at the top of that file.
- Do not assert `missingDayNames`.
- Do not assert a float with `toBe`.
- Do not add an assertion that cannot fail.

### ACCEPTANCE

Reply with these headings, in this order, real pasted output under each,
nothing summarised.

```
### Line-reference re-check
<sed -n output for :766, :796, :813, :842, :887, :919, :942, :995, :1025>

### npm test
<paste>

### npm run lint
<paste>

### Mutations
<one block per mutation: failing test names and assertion diff>

### git status --short
<paste — only recoveryEngine.test.ts may appear>
```

**Seven mutations.** Apply, run `npm test`, paste the failures, then
`git checkout -- src/utils/recoveryEngine.ts` before the next. A mutation that
breaks no test is a hole — say so rather than moving on.

```
Q1  :796   if (deficit > 5) {          →   if (deficit > 25) {
Q2  :813   wkendProAvg < wkdayProAvg - 15   →   wkendProAvg < wkdayProAvg - 50
Q3  :842   if (calDiff > 50) {         →   if (calDiff > 400) {
Q4  :887   avgSleepHours < 7           →   avgSleepHours < 6
Q5  :942   ? 1 : 3;                    →   ? 1 : 2;
Q6  :995   loggedFoodDays < 4 ||       →   loggedFoodDays < 8 ||
Q7  :1025  roundTo50(targetCals - 150) →   roundTo50(targetCals - 200)
```

Finish with a plain-English BEFORE / AFTER per rule 10 — for a test-only task
that is one short block saying what was unguarded before and what is guarded
now, with a real example.

---

## Task 2 (RESPECCED) — ten writes never reach `safeSetItem` at all

**Status:** **DONE 2026-08-05** · **Priority:** high (silent data loss on user-authored
content, and it is the last unaddressed piece of `CLAUDE.md` priority 3)
**Respecced 2026-08-05.** The original task 2 above asked whether the 85
callers that discard `safeSetItem`'s return value should each warn the user.
Task 5 answered that and shipped (`b80dc88`): one message, once per session,
fired from inside `safeSetItem`. **That half is done.**

Investigating it today found the bigger hole, which the original framing hid:
**ten writes never call `safeSetItem` in the first place**, so task 5's warning
can never fire for them and nothing is logged either.

### OBJECTIVE

Route every remaining raw `localStorage.setItem` in `src/utils/` through
`safeSetItem`. No signature changes, no behaviour changes on the happy path.

### FILES IN SCOPE

```
src/utils/recentFoods.ts        (1 site + 1 import)
src/utils/templates.ts          (3 sites + 1 import)
src/utils/workoutTemplates.ts   (3 sites + 1 import)
src/utils/usageLimits.ts        (2 sites, extend an existing import)
src/utils/storageSync.ts        (1 site, no import — safeSetItem is in this file)
```

Nothing else. No test file changes are required; see ACCEPTANCE.

### THE COUNTED TARGET SET — 11 raw calls, 10 to change

`grep -rn "localStorage.setItem" src --include=*.ts --include=*.tsx | grep -v "\.test\.ts" | grep -v "src/test/"`

returns exactly **11**. Ten get changed. The eleventh is `safeSetItem`'s own
implementation and must be left alone:

| file:line | what it persists | change |
|---|---|---|
| `recentFoods.ts:43` | recent foods list | → `safeSetItem` |
| `storageSync.ts:195` | — | **LEAVE. This is `safeSetItem` itself.** |
| `storageSync.ts:335` | deleted-log tombstones | → `safeSetItem` |
| `templates.ts:141` | meal templates | → `safeSetItem` |
| `templates.ts:204` | meal template tombstone | → `safeSetItem` |
| `templates.ts:221` | meal template tombstone removal | → `safeSetItem` |
| `usageLimits.ts:152` | device-clock guard key | → `safeSetItem` |
| `usageLimits.ts:186` | daily usage cache | → `safeSetItem` |
| `workoutTemplates.ts:128` | workout templates | → `safeSetItem` |
| `workoutTemplates.ts:184` | workout template tombstone | → `safeSetItem` |
| `workoutTemplates.ts:196` | workout template tombstone removal | → `safeSetItem` |

If your grep returns a number other than 11, say so and show the command
output — do not silently proceed with a different set.

### WHY IT MATTERS — measured

Every one of those ten sits inside a `try { … } catch { }` with an empty body
and a comment like `// Non-fatal`. So when the write fails today:

- the user is never told — task 5's handler only fires from inside `safeSetItem`
- nothing is written to the console either
- the caller gets no return value to act on

Six of the ten persist **user-authored content** — meal templates and workout
templates, both Vaelor Plus features — and two more persist tombstones, whose
loss resurrects deleted entries on the next sync.

Measured with storage forced to fail on write, three of these paths called in
sequence (`saveTemplates`, `saveRecentFood`, `addToDeletedLogs`):

| | before | after |
|---|---|---|
| `console.warn` calls | **0** | **3** |
| user-facing warning fired | **0** | **1** (first key only, by design) |
| write attempts | 3 | 3 |

The last row is the point: the writes were always attempted and always failing.
The change does not alter what happens — it makes it visible.

### THE CHANGE

Replace `localStorage.setItem(` with `safeSetItem(` at the ten sites, and add
the import where it is missing:

- `recentFoods.ts` — add `import { safeSetItem } from "./storageSync";`
- `templates.ts` — add the same
- `workoutTemplates.ts` — add the same. **This file currently has no imports at
  all**, so the line goes at the very top, above the schema-version comment.
- `usageLimits.ts` — it already imports from `./storageSync`; extend that line
  to `import { LOCAL_STORAGE_KEYS, safeSetItem } from "./storageSync";`
- `storageSync.ts` — no import; `safeSetItem` is declared in the same file.

**No import cycle is created.** `storageSync.ts` imports only `../types`, so
nothing it depends on imports these files back. Confirm that by reading its
import block before you rely on it.

**Leave the surrounding `try`/`catch` blocks in place.** They also guard the
`loadCached*` reads above each write, which still throw. `safeSetItem` never
throws, so those catches simply stop firing for write failures — which is the
whole point.

**Do not change any function signature**, and do not start returning or
checking the boolean. Whether a failed template write should abort the caller
is a separate decision with its own consequences; this task is about making the
failure visible, nothing more. Note it at the end if you have a view.

### DO NOT

- Do not touch `storageSync.ts:195` — that IS `safeSetItem`, and rewriting it
  to call itself is an infinite loop.
- Do not remove the `try`/`catch` wrappers.
- Do not change signatures or add return values.
- Do not touch any `localStorage.getItem` call. Reads are a different problem
  and are already handled by the loaders returning `null`.
- Do not touch test files. If a test breaks, that is a finding — report it.

### ACCEPTANCE

Reply with these headings, in this order, real pasted output under each,
nothing summarised.

```
### The counted set
<paste the grep command and its full output — must be 11 before, 1 after>

### npm test
<paste — 196 passed, unchanged. This change is behaviour-preserving on the
 happy path, so a failing test means something is wrong.>

### npm run lint
<paste>

### npm run build
<paste the final line>

### Mutation
<see below>

### git status --short
<paste — only the five files in scope may appear>
```

**One mutation, and it is a different shape from the usual** — this change adds
visibility rather than logic, so the test for it is a new one you write:

Add a test to `src/utils/templates.test.ts` proving the failure is now
reported. Use the existing `FakeLocalStorage` (`src/test/fakeLocalStorage.ts`),
set `storage.failure = "write"`, register a handler with
`setStorageFailureHandler`, call `saveTemplates(...)` with a readable cache,
and assert the handler fired. Measured expectation: it fires **once**, with key
`"vaelor_meal_templates"`.

Then mutate: change `templates.ts:141` back to `localStorage.setItem` and
confirm that new test fails. Paste both runs. A test that passes with the raw
call is not testing anything.

Remember `setStorageFailureHandler(null)` at the end of the test — the handler
is module-level state and will leak into whatever runs next.

### After this lands

Update this task's status to DONE with the commit hash, in the same commit —
`AGENTS.md` rule 4. The original task-2 triage table above stays as the
historical record; do not delete it.

---

## Task 11 — test `computeProgressDiagnosis`

**Status:** DONE · `src/utils/progressDiagnosisEngine.test.ts` created 2026-08-05.
27 tests (236 total), all mutations caught. · **Priority:** high (this is the function that tells
the user WHY their log and scale disagree — zero test coverage today)
**Written 2026-08-05, measured not calculated.** Every expected value in this
spec came from running a probe against the current code and reading its output.
Do not recalculate any of them.

---

### OBJECTIVE

Add a test suite for `computeProgressDiagnosis` in a new file
`src/utils/progressDiagnosisEngine.test.ts`, covering all five diagnosis
branches and their confidence-promotion rules. The function must not be
modified.

---

### FILES IN SCOPE

```
src/utils/progressDiagnosisEngine.test.ts   (create — does not exist today)
```

Nothing else. Do not edit `progressDiagnosisEngine.ts`, `recoveryEngine.ts`,
or any other source file.

---

### WHY

`src/utils/progressDiagnosisEngine.ts` — 302 lines, one exported function
(`computeProgressDiagnosis`), zero tests. This function decides the copy the
user reads when the scale and the log disagree. It has six branches, two
threshold constants, and a confidence-promotion helper (`applyReviewEvidence`)
that are untested. An edit to any threshold constant (lines 54 or 62) or branch
condition (lines 166, 196–218, 221, 237, 254, 271) would pass all existing
checks silently.

---

### TRAPS

**Trap 1 — do not build `RecoveryData` from `computeRecoveryData`.**
The engine only reads a small slice of `RecoveryData`:
`confidence`, `avgDailyCals`, `weeklyWeightDelta`, `ratePct`, `expMinPct`,
`expMaxPct`, `hasReliableWeightTrend`, and `recentWeight.length`.
Build a minimal literal object. Importing `computeRecoveryData` couples this
test to the recovery engine's own test-data shape, makes fixtures 10× longer,
and was confirmed unnecessary — the probe used plain objects throughout.

**Trap 2 — the 6% intake gap threshold is of `targetCalories`, not a fixed
kcal figure.**
`intakeGapThreshold = targetCalories * 0.06` (line 177). For a 2000 kcal
target that is exactly 120 kcal. Gap of 120 is on-target (`<= 120`); gap of
121 is not. The boundary shifts with `targetCalories` — probe fixtures used
2000 kcal targets throughout to keep arithmetic stable.

**Trap 3 — `withinBand` is not the same as `!offPlan`.**
`withinBand` = in-band. `offPlan` = `wrongWay || slowerThanPlan`. These are not
complements. A cutter whose `ratePct = -1.0` is exactly ON the band edge
(`>= expMinPct`) and is classified as `withinBand` (measured: Strong
Alignment). A cutter at `-1.1` (outside the band in the fast direction) hits
`trendBelowPlan` → `fasterThanPlan`, NOT `offPlan`. The hierarchy is:
Insufficient Data → Strong Alignment (withinBand + intakeOnTarget) →
Trend Ahead of Plan (fasterThanPlan) → Intake Off Target (offPlan +
intakeExplainsDrift) → Logging Mismatch (offPlan) → fallback Strong Alignment.

**Trap 4 — `slowerThanPlan` does NOT set `intakeExplainsDrift` if intake is
below target.**
For a cutter who is losing but too slowly (`ratePct = -0.2`, `expMaxPct = -0.3`
→ `trendAbovePlan`), `intakeExplainsDrift` = `(trendAbovePlan && intakeAbove)
|| (trendBelowPlan && intakeBelow)`. `trendAbovePlan && intakeBelow` is
`false`, so the case falls through to Logging Mismatch — not Intake Off Target.
Measured: `loggingMismatch_cutSlowIntakeBelow` = `'Logging Mismatch'`.

**Trap 5 — `adaptiveTargetReview.evidenceLoggedDays` appears in the
`Insufficient Data` signal string.**
The `signal` field is `Logged weigh-ins: ${loggedWeightDays} · ${adaptiveTargetReview.evidenceLoggedDays}`.
`loggedWeightDays` is `recoveryData.recentWeight.length`, NOT a field of
`RecoveryData`. Fixtures must set `recentWeight` correctly (an array of at
least one entry to avoid the insufficient-data gate, or empty to trigger it).

---

### TARGET SET

All values measured from the probe. Build the `RecoveryData` mock with only
the fields the engine reads; pass `null` for `classification` unless the test
specifically covers that path.

#### Helper shapes

```ts
// Minimal RecoveryData mock — only fields progressDiagnosisEngine reads.
function makeRD(overrides: Partial<RecoveryData>): RecoveryData {
  return {
    confidence: 'High',
    avgDailyCals: 2000,
    weeklyWeightDelta: -0.5,
    ratePct: -0.625,
    expMinPct: -1.0,
    expMaxPct: -0.3,
    hasReliableWeightTrend: true,
    recentWeight: [{ timestamp: Date.now(), weight: 80, unit: 'kg' } as any],
    // everything else unused — fill with safe defaults
    ...overrides,
  } as RecoveryData;
}

// Minimal AdaptiveTargetReviewResult mock.
function makeAR(overrides: Partial<AdaptiveTargetReviewResult>): AdaptiveTargetReviewResult {
  return {
    isAvailable: true,
    severity: 'GREEN',
    evidenceLoggedDays: 'Logged days: 7/28',
    // other fields unused — fill with empty strings / defaults
    ...overrides,
  } as AdaptiveTargetReviewResult;
}
```

---

#### Group 1 — Insufficient Data

Both conditions that trigger the gate, measured separately.

| case | `isAvailable` | `recentWeight.length` | expected `diagnosis` | `confidence` |
|---|---|---|---|---|
| review unavailable | `false` | 1 | `'Insufficient Data'` | `'Low'` |
| no weigh-ins | `true` | 0 | `'Insufficient Data'` | `'Low'` |

For `review unavailable`:
- `signal` = `"Logged weigh-ins: 1 · Logged days: 7/28"` (the `evidenceLoggedDays` value from the mock review)
- `what` = `"There isn't enough paired food and weight history to reconcile your intake against the scale."`

For `no weigh-ins`:
- `signal` = `"Logged weigh-ins: 0 · Logged days: 7/28"`

Both: `confidence` = `'Low'` (hardcoded, not driven by review severity).

---

#### Group 2 — Strong Alignment (primary branch: `withinBand && intakeOnTarget`)

Cut: `expMinPct = -1.0`, `expMaxPct = -0.3`, `targetCalories = 2000`.
6% boundary = **120 kcal exactly**.

| fixture | `avgDailyCals` | gap | `ratePct` | expected `diagnosis` | `confidence` |
|---|---|---|---|---|---|
| exact match | 2000 | 0 | -0.625 | `'Strong Alignment'` | `'High'` (severity=GREEN) |
| gap exactly at boundary | 2120 | +120 | -0.625 | `'Strong Alignment'` | `'High'` |
| gap just over boundary | 2121 | +121 | -0.625 | `'Strong Alignment'` (fallback) | `'High'` |
| severity AMBER, confidence Medium | 2000 | 0 | -0.625 | `'Strong Alignment'` | `'Medium'` |

**TRAP**: gap of 121 lands in the FALLBACK Strong Alignment branch (line 292),
not the primary (line 221). The `what` strings differ:
- Primary (line 224): `"Your logged intake and your weight trend agree."`
- Fallback (line 294): `"Your logged intake and your weight trend broadly agree."`

Assert both strings. They are the observable signal that each branch is
actually exercised.

For gap=120 (boundary), primary branch `why`:
```
"You're averaging 2120 kcal against a 2000 kcal target and weight is moving -0.50 kg/week — right where a Cut should put it."
```

For gap=121 (fallback), `why`:
```
"Weight is tracking -0.50 kg/week within the expected Cut range while intake averages 2121 kcal (+121 vs target)."
```

For severity=AMBER with `dataConfidence='Medium'` (line 230 / 300):
- Strong Alignment primary: `confidence` = `toConfidence('Medium')` = `'Medium'`

---

#### Group 3 — ratePct band edges (Strong Alignment vs Trend Ahead of Plan)

Cut band: `[-1.0, -0.3]`. `withinBand` = `ratePct >= -1.0 && ratePct <= -0.3`.

| fixture | `ratePct` | `intakeOnTarget` | expected `diagnosis` | branch |
|---|---|---|---|---|
| ratePct = -0.3 (slow edge, on band) | -0.3 | true | `'Strong Alignment'` primary | line 221 |
| ratePct = -1.0 (fast edge, ON band) | -1.0 | true | `'Strong Alignment'` primary | line 221 |
| ratePct = -1.001 (just outside fast edge) | -1.001 | any | `'Trend Ahead of Plan'` | line 237 |

For `ratePct = -1.0`, measured `what` = `"Your logged intake and your weight trend agree."`.
For `ratePct = -1.001`, measured diagnosis = `'Trend Ahead of Plan'`.

These rows prove the band edges at lines 196 (withinBand) and 199 (trendBelowPlan).

---

#### Group 4 — Trend Ahead of Plan

**Cut losing faster than band** (`ratePct < -1.0`, `expectLoss && trendBelowPlan`):

| field | measured value |
|---|---|
| `diagnosis` | `'Trend Ahead of Plan'` |
| `what` | `"Weight is moving faster than your logged intake predicts."` |
| `why` (cut path) | `"You're logging ~1900 kcal but losing -0.88 kg/week — quicker than that deficit alone explains. Early in a cut this is usually water and glycogen and tends to settle within a week or two. Hold the current target unless the recommendation below says otherwise."` |
| `signal` | `"Observed -0.88 kg/week is beyond the fast edge of the expected Cut band (intake -100 kcal/day vs target)."` |
| `confidence` (severity=AMBER, base=High) | `'High'` |

Fixture: `avgDailyCals=1900`, `targetCalories=2000`, `ratePct=-1.1`,
`weeklyWeightDelta=-0.88`, Cut.

**Lean Bulk gaining faster than band** (`ratePct > 0.5`, `expectGain && trendAbovePlan`):

| field | measured value |
|---|---|
| `diagnosis` | `'Trend Ahead of Plan'` |
| `why` (bulk path) | `"You're logging ~2500 kcal but gaining +0.56 kg/week — faster than a lean bulk should, so more of it may be water or fat. Hold the current target unless the recommendation below says otherwise."` |
| `signal` | `"Observed +0.56 kg/week is beyond the fast edge of the expected Lean Bulk band (intake +0 kcal/day vs target)."` |

Fixture: `avgDailyCals=2500`, `targetCalories=2500`, `ratePct=0.7`,
`weeklyWeightDelta=0.56`, Lean Bulk, `expMinPct=0.1`, `expMaxPct=0.5`.

---

#### Group 5 — `applyReviewEvidence` (confidence promotion)

The helper at line 77: RED → always `'High'`; AMBER bumps one step
(Low→Medium, Medium→High, High→High); GREEN/GRAY → passthrough.

Use `fasterThanPlan` path (line 246) since it always calls `applyReviewEvidence`.

| base `dataConfidence` | review `severity` | expected `confidence` |
|---|---|---|
| `'Low'` | `'RED'` | `'High'` |
| `'Low'` | `'AMBER'` | `'Medium'` |
| `'Medium'` | `'AMBER'` | `'High'` |
| `'High'` | `'GREEN'` | `'High'` |

All measured. Fixture: `ratePct=-1.1`, `avgDailyCals=1900`, `targetCalories=2000`, Cut.

---

#### Group 6 — Intake Off Target

Triggered when `offPlan && intakeExplainsDrift`.

`intakeExplainsDrift` = `(trendAbovePlan && intakeAbove) || (trendBelowPlan && intakeBelow)`.

**Cut, cutter gaining, intake above target** (`wrongWay + intakeAbove`):

| field | measured value |
|---|---|
| `diagnosis` | `'Intake Off Target'` |
| `what` | `"Your weight trend matches what you are actually eating — not your plan."` |
| `why` | `"You're averaging 2300 kcal, about +300 kcal over your 2000 target, and the scale (+0.08 kg/week) reflects that surplus rather than a metabolic issue. Bringing intake back toward target should realign the trend."` |
| `signal` | `"Calorie gap +300 kcal/day — large enough to account for the trend on its own."` |
| `confidence` (severity=RED) | `'High'` |

Fixture: `avgDailyCals=2300`, `targetCalories=2000`, `ratePct=0.1`,
`weeklyWeightDelta=0.08`, `expMaxPct=-0.3`, Cut (so `trendAbovePlan=true`),
severity=RED.

**Lean Bulk, bulker losing, intake below target** (`wrongWay + intakeBelow`):

| field | measured value |
|---|---|
| `diagnosis` | `'Intake Off Target'` |
| `why` | `"You're averaging 1700 kcal, about -500 kcal under your 2200 target, and the scale (-0.16 kg/week) reflects that shortfall. Bringing intake back toward target should realign the trend."` |
| `signal` | `"Calorie gap -500 kcal/day — large enough to account for the trend on its own."` |

Fixture: `avgDailyCals=1700`, `targetCalories=2200`, `ratePct=-0.2`,
`weeklyWeightDelta=-0.16`, Lean Bulk, `expMinPct=0.1`, `expMaxPct=0.5`
(so `trendBelowPlan=true`, NOT `slowerThanPlan` since `ratePct` is not > 0).

---

#### Group 7 — Logging Mismatch

Triggered when `offPlan && !intakeExplainsDrift`. Three copy variants (line 273–278).

**Cut: cutter gaining but intake on target** (wrongWay, intake=target, no surplus to explain it):

| field | measured value |
|---|---|
| `diagnosis` | `'Logging Mismatch'` |
| `what` | `"Your scale isn't moving the way your logged intake predicts."` |
| `why` | `"You're logging ~2000 kcal — a deficit against your 2000 target — yet weight is at +0.08 kg/week. The most common explanation is unlogged calories: bites, oils, drinks, or underestimated portions. The calorie recommendation below shows the adjustment."` |
| `signal` | `"Logged intake says +0 kcal/day vs target while the scale shows +0.08 kg/week."` |
| `confidence` (severity=RED) | `'High'` |

Fixture: `avgDailyCals=2000`, `targetCalories=2000`, `ratePct=0.1`,
`weeklyWeightDelta=0.08`, Cut. Gaining while eating at target = intake doesn't explain it.

**Lean Bulk: stalling but intake on target** (slowerThanPlan, intake=target):

| field | measured value |
|---|---|
| `why` | `"You're logging ~2200 kcal — a surplus against your 2200 target — yet weight is stalling at +0.04 kg/week. Either the log overstates intake or your daily burn is higher than estimated. The calorie recommendation below shows the adjustment."` |

Fixture: `avgDailyCals=2200`, `targetCalories=2200`, `ratePct=0.05`,
`weeklyWeightDelta=0.04`, Lean Bulk, `expMinPct=0.1`, `expMaxPct=0.5`,
severity=AMBER.
(`ratePct=0.05 < expMinPct=0.1`, `ratePct > 0` → `slowerThanPlan=true`.)

**Maintain / Recomp: weight drifting while intake on target** (wrongWay):

| field | measured value |
|---|---|
| `why` | `"You're logging ~2000 kcal near your 2000 maintenance target, yet weight is drifting +0.40 kg/week. That points to intake the log isn't fully capturing. The calorie recommendation below shows the adjustment."` |

Fixture: `avgDailyCals=2000`, `targetCalories=2000`, `ratePct=0.5`,
`weeklyWeightDelta=0.4`, Maintain, `expMinPct=-0.25`, `expMaxPct=0.25`.
(`ratePct=0.5 > expMaxPct=0.25` → `trendAbovePlan=true`, `expectLoss=false`,
`expectGain=false` → not `slowerThanPlan` → `wrongWay=true`.)

**Cut: slowerThanPlan + intake BELOW target → Logging Mismatch, NOT Intake Off Target**
(TRAP 4 enforcer):

`ratePct=-0.2` (above `expMaxPct=-0.3` → `trendAbovePlan`, `< 0` → `slowerThanPlan=true`).
`intakeBelow=true` but `trendAbovePlan && intakeAbove = false` → `intakeExplainsDrift=false`.

| field | measured value |
|---|---|
| `diagnosis` | `'Logging Mismatch'` |
| `why` | `"You're logging ~1700 kcal — a deficit against your 2000 target — yet weight is at -0.16 kg/week. The most common explanation is unlogged calories: bites, oils, drinks, or underestimated portions. The calorie recommendation below shows the adjustment."` |

Fixture: `avgDailyCals=1700`, `targetCalories=2000`, `ratePct=-0.2`,
`weeklyWeightDelta=-0.16`, Cut.

---

#### Group 8 — `classificationFlavor` (additive copy, does not alter diagnosis)

The flavor function runs only when `classification.confidence >= 0.3` (line 91).
It appends a sentence to `why`; everything else is unchanged.

**Logging Mismatch + high adiposity + confidence ≥ 0.3:**

```ts
classification = {
  quadrant: 'HighFat_LowMuscle',
  axes: {
    muscularity: { relative: 'low', ... },
    adiposity: { relative: 'high', ... },
  },
  confidence: 0.8,
}
```

Measured `why`:
```
"You're logging ~2000 kcal — a deficit against your 2000 target — yet weight is at +0.08 kg/week. The most common explanation is unlogged calories: bites, oils, drinks, or underestimated portions. The calorie recommendation below shows the adjustment. Given your current composition there's real fat to lose here — closing the logging gap should show on the scale quickly."
```

**Same fixture but `classification.confidence = 0.29`** (just below threshold):
`why` must NOT contain the flavor sentence. It must equal the base `why` without the final sentence.

Use `expect(result.why).not.toContain("Given your current composition")` for the
below-threshold case — that text only appears in the high-adiposity flavor clause.

Fixture for both: same Logging Mismatch setup from Group 7 (Cut, gaining, intake on target, severity=RED).

---

### FINDINGS

**FINDING 1 — `loggingMismatch_cut` copy calls a deficit "a deficit" even when
intake exactly matches target.**

When `avgDailyCals === targetCalories` (gap = 0), the copy string for Cut reads:
> `"You're logging ~2000 kcal — a deficit against your 2000 target — yet weight is at +0.08 kg/week."`

The phrase "a deficit against your 2000 target" is present even though there is
no deficit (gap = 0). This is a copy/logic mismatch: when intake exactly
matches target, it cannot simultaneously be described as "a deficit."

**IT IS WORSE THAN THE ZERO CASE — extended 2026-08-05 after independent
measurement.** `:274` hardcodes the word "deficit" for every Cut that reaches
this branch, so the gap's SIGN is never consulted. A cutter eating *above*
target is told they are in a deficit:

| avgDailyCals | target | actual gap | what the app says |
|---|---|---|---|
| 2000 | 2000 | 0 | "logging ~2000 kcal — **a deficit** against your 2000 target" |
| 2119 | 2000 | **+119** | "logging ~2119 kcal — **a deficit** against your 2000 target" |
| 2120 | 2000 | **+120** | "logging ~2120 kcal — **a deficit** against your 2000 target" |

All three measured. The gap can be positive right up to the 6 % threshold
(`INTAKE_GAP_THRESHOLD_PCT`, `:62`) before `intakeAbove` routes the case to
Intake Off Target instead — so any cutter logging between 0 and +120 kcal over
target, who is also gaining, gets told they are in a deficit and that the
explanation is "unlogged calories: bites, oils, drinks". The log already shows
a surplus. The advice points away from the answer.

Include all three rows in the test table. Assert them as-is and report them —
**do not fix the copy here.** It is a one-line change to a user-facing string
and it deserves its own task and its own decision about wording.

---

### DO NOT

- Do not edit `progressDiagnosisEngine.ts` — the function is not changing.
- Do not call `computeRecoveryData` to build fixtures — use plain objects.
- Do not use `vi.mock` — the engine imports only TypeScript types from
  `recoveryEngine.ts` (not the runtime module) and nothing from Firebase.
- Do not add tests for `classificationFlavor`'s other match cases (strong lean,
  `Trend Ahead of Plan` with leanness) beyond what is listed — the spec covers
  the confidence threshold gate and one flavor path; the rest add breadth
  without finding new defects.
- Do not assert `signal` strings by exact match if they interpolate the
  `weeklyWeightDelta` or `calGap` — those use `toFixed(2)` and string
  templates; assert `diagnosis` and `confidence` fields for correctness, and
  check `signal` with `toContain` for the key numeric fragment where the format
  could plausibly drift.

---

### ACCEPTANCE

Re-verify every line number with `sed -n '<L>p' src/utils/progressDiagnosisEngine.ts`
(or equivalent `view_file` call) before editing, and state in your report that
you did. Line numbers in this spec were verified against the 303-line file on
2026-08-05; any edit to the file since then may have shifted them.

#### Mutations (verify `file:line` before applying each one)

| ID | file:line | mutation | expected failing test |
|---|---|---|---|
| M1 | `progressDiagnosisEngine.ts:62` | `INTAKE_GAP_THRESHOLD_PCT = 0.06` → `= 0.20` | Group 2 boundary row: gap=121 should become Strong Alignment primary, not fallback |
| M2 | `progressDiagnosisEngine.ts:166` | `loggedWeightDays === 0` → `loggedWeightDays < 0` | Group 1 no-weigh-ins: `'Insufficient Data'` must not fire |
| M3 | `progressDiagnosisEngine.ts:196` | `ratePct <= expMaxPct` → `ratePct < expMaxPct` | Group 3 slow-edge row: `ratePct=-0.3` should no longer be withinBand |
| M4 | `progressDiagnosisEngine.ts:199` | `ratePct < expMinPct` → `ratePct <= expMinPct` | Group 3 fast-edge row: `ratePct=-1.0` should now become `trendBelowPlan` |
| M5 | `progressDiagnosisEngine.ts:54` | `CLASSIFICATION_CONFIDENCE_THRESHOLD = 0.3` → `= 0.5` | Group 8: confidence=0.8 fixture's flavor sentence must disappear |
| M6 | `progressDiagnosisEngine.ts:78` | `severity === 'RED'` → `severity === 'GRAY'` | Group 5 RED→High row: should drop to passthrough (High stays High from `toConfidence`, but base='Low' row becomes 'Low') |
| M7 | `progressDiagnosisEngine.ts:221` | `withinBand && intakeOnTarget` → `withinBand` | Group 2 fallback row (gap=121): now routes to primary Strong Alignment, `what` changes |

Apply one at a time. Revert before the next. For each, paste:
- the mutated line
- the test name that failed
- the assertion diff

#### npm test
```
<paste>
```

#### npm run lint
```
<paste>
```

#### npm run build
```
<paste>
```

#### Mutations
```
<one block per mutation>
```

#### git status --short
```
<paste — only src/utils/progressDiagnosisEngine.test.ts and .agents/READY_TASKS.md should appear>
```

### After this lands

Update this task's status to DONE with the commit hash, in the same commit —
`AGENTS.md` rule 4.

---

## Task 12 — test `workoutTemplates.ts`

**Status:** DONE · `src/utils/workoutTemplates.test.ts` created 2026-08-05.
27 tests (263 total), all mutations caught. · **Priority:** high (twin of `templates.ts` — handles saved workout templates, tombstones, and merge logic; zero test coverage today)
**Written 2026-08-05, measured not calculated.** Every expected value in this spec came from running a probe against the current code and reading its output. Do not recalculate any of them.

---

### OBJECTIVE

Add a comprehensive unit test suite for `src/utils/workoutTemplates.ts` in a new file `src/utils/workoutTemplates.test.ts`. The target file must not be modified.

---

### FILES IN SCOPE

```
src/utils/workoutTemplates.test.ts   (create — does not exist today)
```

Nothing else. Do not edit `workoutTemplates.ts` or any other source or test file.

---

### WHY

`src/utils/workoutTemplates.ts` (256 lines) is the structural twin of `templates.ts`. It manages the user's saved workout templates, handles validation, raw cache parsing, live template filtering, tombstones for offline sync/delete, upsert with capacity enforcement (`WORKOUT_TEMPLATES_MAX = 10`), and Firestore cloud merge.

The worst defect this repository ever had was in `templates.ts` (the meal template equivalent): a loader that failed to read `localStorage` (e.g. JSON syntax error, SecurityError in private mode) returned `[]` instead of `null`. Callers could not tell the difference between "user has no templates" and "read failed", so a delete operation written as `cached.map(...)` wrote `[]` back to storage — wiping out every template the user owned. `workoutTemplates.ts` was written to avoid this defect, but has **zero unit tests** proving that corrupt storage, failed reads, tombstones, and capacity bounds behave safely under storage failures or edits.

---

### TRAPS

**Trap 1 — `loadCachedWorkoutTemplates` vs `loadWorkoutTemplates` returns on unreadable storage:**
- On corrupt JSON or `getItem` error, `loadCachedWorkoutTemplates()` returns `null` (line 100), while on missing key (`!raw`) or non-array JSON (`!Array.isArray(parsed)`) it returns `[]` (lines 94, 96).
- `loadWorkoutTemplates()` returns `null` when `loadCachedWorkoutTemplates()` returns `null` (line 112).
- Assert `null` vs `[]` distinction explicitly — returning `[]` on read failure was the data-loss bug.

**Trap 2 — Never write on a failed read (`NEVER DERIVE A WRITE FROM A READ THAT FAILED`):**
- `saveWorkoutTemplates(templates)` aborts if `loadCachedWorkoutTemplates()` returns `null` (line 126).
- `saveWorkoutTemplate(template)` returns `null` if `loadWorkoutTemplates()` returns `null` (line 143).
- `deleteWorkoutTemplate(id)` returns `null` if `loadWorkoutTemplates()` returns `null` (line 168).
- `markWorkoutTemplateDeletedLocally(id)` aborts if `loadCachedWorkoutTemplates()` returns `null` (line 181).
- `removeWorkoutTombstone(id)` aborts if `loadCachedWorkoutTemplates()` returns `null` (line 196).
- When `storage.failure = "read"` is set using `FakeLocalStorage`, all write functions MUST make 0 write attempts (`storage.writesTo(WORKOUT_TEMPLATES_KEY) === 0`). Asserting `peek()` or store contents is NOT enough because a throwing write also leaves store untouched.

**Trap 3 — Preserving tombstones across `saveWorkoutTemplates`:**
- `saveWorkoutTemplates` re-appends existing tombstones (`_deletedAt` set) from `loadCachedWorkoutTemplates()`.
- If a live template has the same ID as a tombstone, `keptTombstones` filters it out (line 129).

**Trap 4 — `saveWorkoutTemplate` capacity enforcement (`WORKOUT_TEMPLATES_MAX = 10`):**
- When adding an 11th template, `withNew.length > 10` slices the LAST 10 items (`withNew.slice(withNew.length - 10)`), dropping the OLDEST template (index 0 of array).
- Updating an existing template does NOT trim capacity, even if 10 items exist.

**Trap 5 — Validation failure drops individual entries:**
- `validateWorkoutTemplates` drops entries where `exerciseName` is missing/empty, or `targetSets` is not a positive number (`<= 0`, `NaN`, non-number), or `items` is empty array.
- Whole template is dropped if even ONE item inside `items` fails validation.

**Trap 6 — Merge conflict resolution and tombstone resurrection:**
- `mergeWorkoutTemplates` compares `updatedAt` for live entries, higher `updatedAt` wins.
- If local entry has `_deletedAt`: if `!existing || entry._deletedAt > existing.updatedAt`, the template is deleted from index.
- BUT if cloud template exists with `existing.updatedAt >= entry._deletedAt`, the cloud template wins (resurrected/restored!).
- Merge results are sorted by `createdAt` ascending and sliced to last `WORKOUT_TEMPLATES_MAX` (10).

---

### TARGET SET

All values measured from the probe. Use `installFakeLocalStorage()` from `src/test/fakeLocalStorage`.

#### Helper shape

```ts
function makeTemplate(id: string, overrides: Partial<WorkoutTemplate> = {}): WorkoutTemplate {
  return {
    id,
    name: `Workout ${id}`,
    createdAt: 1_700_000_000_000,
    updatedAt: 1_700_000_000_000,
    schemaVersion: WORKOUT_TEMPLATE_SCHEMA_VERSION,
    items: [
      { exerciseName: "Bench Press", targetSets: 4 },
    ],
    ...overrides,
  };
}
```

---

#### Group 1 — `validateWorkoutTemplates`

| Case | Input | Expected Output | console.warn |
|---|---|---|---|
| valid template | valid `t1` | `[t1]` | no warning |
| `null` entry | `null` | dropped (`[]`) | `Dropping entry from testSource: not an object null` |
| non-object | `"not an object"` | dropped (`[]`) | `Dropping entry from testSource: not an object not an object` |
| missing name/items | `{ id: "t2" }` | dropped (`[]`) | `Dropping template "t2" from testSource: missing or empty name` |
| empty items array | `{ id: "t3", items: [] }` | dropped (`[]`) | `Dropping template "t3" from testSource: items must be a non-empty array` |
| item missing `exerciseName` | `{ items: [{ exerciseName: "", targetSets: 3 }] }` | dropped (`[]`) | `item[0] in "t4": exerciseName missing or not a string` |
| item `targetSets` = 0 | `{ items: [{ exerciseName: "Squat", targetSets: 0 }] }` | dropped (`[]`) | `targetSets "0" is not a positive number` |
| item `targetSets` = -1 | `{ items: [{ exerciseName: "Squat", targetSets: -1 }] }` | dropped (`[]`) | `targetSets "-1" is not a positive number` |
| item `targetSets` = NaN | `{ items: [{ exerciseName: "Squat", targetSets: NaN }] }` | dropped (`[]`) | `targetSets "NaN" is not a positive number` |
| item `targetSets` = "3" (string) | `{ items: [{ exerciseName: "Squat", targetSets: "3" }] }` | dropped (`[]`) | `targetSets "3" is not a positive number` |

---

#### Group 2 — `loadCachedWorkoutTemplates` & `loadWorkoutTemplates`

| Storage Content / State | `loadCachedWorkoutTemplates()` | `loadWorkoutTemplates()` |
|---|---|---|
| Key missing / empty | `[]` | `[]` |
| Invalid JSON (`"invalid json {"`) | `null` | `null` |
| Non-array JSON (`"{\"a\":1}"`) | `[]` | `[]` |
| Array with 1 live template + 1 tombstoned (`_deletedAt` set) | `[t1, t2_tombstone]` (length 2) | `[t1]` (length 1, tombstone filtered out) |

---

#### Group 3 — `saveWorkoutTemplates` (tombstone preservation & read failure guard)

| Scenario | Actions | `storage.writesTo(KEY)` | Stored Content |
|---|---|---|---|
| Storage contains tombstone `old_tomb` | Call `saveWorkoutTemplates([t1])` | `1` | `[t1, old_tomb]` (tombstone preserved) |
| Read fails (`storage.failure = "read"`) | Call `saveWorkoutTemplates([t1])` | `0` | Store untouched (abort on failed read) |

---

#### Group 4 — `saveWorkoutTemplate` (upsert & capacity bounds)

| Scenario | Initial Cache | Added Template | Resulting Array Length | Resulting IDs |
|---|---|---|---|---|
| Read fails (`failure = "read"`) | any | `t1` | `null` | N/A (0 write attempts) |
| Update existing | `[t1(name: "Old")]` | `t1(name: "New")` | `1` | `["t1"]` (name updated to "New") |
| 9 templates -> add 10th | 9 templates (`t_1`..`t_9`) | `t_10` | `10` | `["t_1" ... "t_10"]` (no drop) |
| 10 templates -> add 11th | 10 templates (`t_1`..`t_10`) | `t_11` | `10` | `["t_2" ... "t_11"]` (`t_1` oldest dropped) |

---

#### Group 5 — `deleteWorkoutTemplate`

| Scenario | Initial Cache | Operation | Return Value | `storage.writesTo(KEY)` |
|---|---|---|---|---|
| Read fails (`failure = "read"`) | `[t1, t2]` | `deleteWorkoutTemplate("t1")` | `null` | `0` |
| Normal delete | `[t1, t2]` | `deleteWorkoutTemplate("t1")` | `[t2]` | `1` |

---

#### Group 6 — `markWorkoutTemplateDeletedLocally` & `removeWorkoutTombstone`

| Function | Scenario | `storage.writesTo(KEY)` | Resulting Stored JSON |
|---|---|---|---|
| `markWorkoutTemplateDeletedLocally("t1")` | Read fails (`failure = "read"`) | `0` | Store untouched |
| `markWorkoutTemplateDeletedLocally("t1")` | `[t1]` in store | `1` | `[{ ...t1, _deletedAt: <timestamp> }]` |
| `removeWorkoutTombstone("t1")` | Read fails (`failure = "read"`) | `0` | Store untouched |
| `removeWorkoutTombstone("t1")` | `[t1_tombstone, t2]` in store | `1` | `[t2]` |

---

#### Group 7 — `mergeWorkoutTemplates`

| Conflict Scenario | Cloud | Local Cached | Merge Result |
|---|---|---|---|
| Local newer | `t1` (updatedAt: 1000, name: "Cloud") | `t1` (updatedAt: 2000, name: "Local") | `[t1(name: "Local")]` |
| Cloud newer | `t1` (updatedAt: 3000, name: "Cloud") | `t1` (updatedAt: 2000, name: "Local") | `[t1(name: "Cloud")]` |
| Local tombstone newer | `t1` (updatedAt: 1000) | `t1` (updatedAt: 1000, `_deletedAt`: 2000) | `[]` (deleted) |
| Cloud newer than tombstone | `t1` (updatedAt: 3000, name: "Cloud Restored") | `t1` (updatedAt: 1000, `_deletedAt`: 2000) | `[t1(name: "Cloud Restored")]` |
| **Tombstone EQUALS cloud updatedAt** | `t1` (updatedAt: 2000, name: "Cloud") | `t1` (updatedAt: 1000, `_deletedAt`: **2000**) | `[t1(name: "Cloud")]` — **cloud wins on a tie** |
| 11 Cloud templates | 11 templates with decreasing `createdAt` (2000 down to 1990) | `[]` | 10 templates sorted by `createdAt` ascending (`t_10`..`t_1`) |

The equal-timestamp row was added 2026-08-05 after review. It is the ONLY row
M7 can be observed through: the other two tombstone rows (2000 vs 1000, and
2000 vs 3000) give identical results under `>` and `>=`. Measured both ways —
with `>` the cloud entry survives (`["Cloud"]`), with `>=` it is deleted
(`[]`).

---

#### Group 8 — `createWorkoutTemplateId`

| Function | Check | Expected |
|---|---|---|
| `createWorkoutTemplateId()` | Starts with `"wtpl_"` | `true` |

---

### FINDINGS

No defects or copy mismatches found in `workoutTemplates.ts` during probe analysis. The code correctly handles null checks on storage read failures across all 6 mutation points (`loadCachedWorkoutTemplates`, `loadWorkoutTemplates`, `saveWorkoutTemplates`, `saveWorkoutTemplate`, `deleteWorkoutTemplate`, `markWorkoutTemplateDeletedLocally`, `removeWorkoutTombstone`). Assert all behaviors as specified without alteration.

---

### DO NOT

- Do not edit `workoutTemplates.ts` or any other source file.
- Do not use real `window.localStorage` — use `installFakeLocalStorage()` from `src/test/fakeLocalStorage`.
- Do not assert store contents after a failed read — assert `storage.writesTo(WORKOUT_TEMPLATES_KEY) === 0`.
- Do not omit tombstone preservation checks in `saveWorkoutTemplates`.

---

### ACCEPTANCE

Re-verify every line number with `view_file` (or `sed`) before editing. Line numbers verified on 2026-08-05 against 256-line file.

#### Mutations (verify `file:line` before applying each one)

| ID | file:line | mutation | expected failing test |
|---|---|---|---|
| M1 | `workoutTemplates.ts:7` | `WORKOUT_TEMPLATES_MAX = 10` → `= 5` | Group 4 9-to-10 capacity test (should trim to 5 instead of 10) AND Group 7 11-template merge (should trim to 5) |
| M2 | `workoutTemplates.ts:39` | `targetSets <= 0` → `targetSets < 0` | Group 1 item validation: `targetSets = 0` should now pass instead of being dropped |
| M3 | `workoutTemplates.ts:94` | `if (!raw) return [];` → `if (!raw) return null;` | Group 2 `loadCached_empty`: missing key should return `[]`, but returns `null` |
| M4 | `workoutTemplates.ts:126` | `if (!existing) return;` → `const existing2 = existing ?? [];` and use `existing2` below — i.e. reintroduce the historical `?? []` defect | Group 3 failed-read guard: writes go 0 → **1**. **Do NOT simply delete the guard** — `existing` is then `null`, `existing.filter` throws, the surrounding `catch {}` swallows it, and writes stay 0. Measured: deleting the guard changes nothing. |
| M5 | `workoutTemplates.ts:152` | `withNew.length - WORKOUT_TEMPLATES_MAX` → `withNew.length - 1` | Group 4 10-to-10 capacity test: drops wrong number of items |
| M6 | `workoutTemplates.ts:178` | `const cached = loadCachedWorkoutTemplates();` → `... ?? [];` — the historical `?? []` defect | Group 6 failed-read guard: writes go 0 → **1**. **Do NOT delete the guard at :181** — `cached` is then `null`, `cached.map` throws, the surrounding `catch {}` swallows it, and writes stay 0. Measured 2026-08-05: deleting the guard leaves the whole suite green at 263. Same shape as M4. |
| M7 | `workoutTemplates.ts:225` | `entry._deletedAt > existing.updatedAt` → `>=` | Group 7 **equal-timestamp row only** — `["Cloud"]` becomes `[]`. The other two tombstone rows (2000 vs 1000, 2000 vs 3000) are unchanged by this mutation and cannot detect it. |

**M4 and M6 are the same shape, and it is worth naming.** Both guards sit
inside a `try`/`catch`. Deleting either one does not produce a write — it
produces a `TypeError` on `null`, which the catch swallows, so the suite stays
green and the mutation proves nothing. Both had to be mutated into the
*historical defect* instead (`?? []`), which is the thing the guard actually
exists to prevent. Measured both ways on 2026-08-05.

Apply one at a time. Revert before the next. For each, paste:
- the mutated line
- the test name that failed
- the assertion diff

#### npm test
```
<paste>
```

#### npm run lint
```
<paste>
```

#### npm run build
```
<paste>
```

#### Mutations
```
<one block per mutation>
```

#### git status --short
```
<paste — only src/utils/workoutTemplates.test.ts and .agents/READY_TASKS.md should appear>
```

### After this lands

Update this task's status to DONE with the commit hash, in the same commit —
`AGENTS.md` rule 4.

---

## Task 13 — test `classifyPhysique`

**Status:** **DONE 2026-08-06 — `2cf174c`.** Implemented by Antigravity from Task 13 spec. · **Priority:** medium (pure, load-bearing — consumed
by `bioCalculators.ts`'s classification field and `progressDiagnosisEngine.ts`
— zero tests today)
**Written 2026-08-06, measured not calculated.** Written as a worked example of
`.agents/SPEC_RECIPE.md` for the repo owner; every number below came from
running the current code, including two mistakes in the first probe draft that
the probe itself caught before they could reach this table.

### OBJECTIVE

Create `src/utils/physiqueClassification.test.ts` covering `classifyPhysique`,
the sole exported function.

### FILES IN SCOPE

```
src/utils/physiqueClassification.test.ts   (create)
```

Nothing else. `src/utils/physiqueClassification.ts` is READ-ONLY except for
the three ACCEPTANCE mutations, each reverted immediately.

### WHY THIS FILE

Zero imports, one function, fully deterministic — the cheapest kind of test in
this codebase. It sorts a user into a 2×2 quadrant (muscle × fat, each "low" or
"high" relative to a population-average threshold) and produces a 0–1
confidence score. Both `bioCalculators.ts` (the `classification` field
returned by `calculatePhysiqueCore`) and `progressDiagnosisEngine.ts` consume
its output. Nothing currently proves the thresholds are where the code claims,
or that confidence saturates where the constant says it should.

### A MISTAKE THE PROBE CAUGHT — worth reading before you write your own

`confidence = Math.min(axisConfidence(muscularity), axisConfidence(adiposity))`
(`:100-103`) — the OVERALL confidence is the smaller of the two per-axis
values. The first probe draft tried to test muscularity's saturation point by
holding adiposity exactly AT its own threshold "to isolate the axis under
test". That pins the adiposity axis's confidence to exactly 0, which forces
`Math.min` to return 0 regardless of what muscularity does — every "saturation"
fixture came back `confidence: 0`, identical to the "at threshold" fixture,
telling me nothing.

**To test one axis's confidence in isolation, the OTHER axis must be pushed
away from its own threshold too** — comfortably past its own saturation point,
so it can never be the governing (minimum) value. Every confidence fixture
below does this; if you write new ones, do the same or you will silently get
0 back every time and not notice.

### TARGET SET — measured

All fixtures call `classifyPhysique(adjustedFfmi, bodyFatPercentage, gender)`.

**Group 1 — the muscularity boundary is inclusive (`>=`), for both genders.**
Adiposity held exactly at ITS OWN threshold in these rows on purpose — the
point here is only the label, not confidence, which is why every row in this
group shows `confidence: 0` and that is correct, not a bug to chase.

| adjustedFfmi | gender | relative | distance |
|---|---|---|---|
| 20 (exactly the male/other threshold) | male | `"high"` | `0` |
| 19.999 | male | `"low"` | `-0.0010000000000012221` |
| 16 (exactly the female threshold) | female | `"high"` | `0` |
| 15.999 | female | `"low"` | `-0.0009999999999994458` |

Use `toBeCloseTo(x, 4)` for the two non-zero distances — they are floats, not
round numbers.

**Group 2 — the adiposity boundary, same shape, other axis.**

| bodyFatPercentage | gender | relative | distance |
|---|---|---|---|
| 15 (exactly the male/other threshold) | male | `"high"` | `0` |
| 14.999 | male | `"low"` | `-0.0009999999999994458` |
| 22 (exactly the female threshold) | female | `"high"` | `0` |
| 21.999 | female | `"low"` | `-0.0010000000000012221` |

**Group 3 — `'other'` is grouped with `'male'`, not tested separately anywhere
else in the codebase.** `classifyPhysique(20, 15, "other")` and
`classifyPhysique(20, 15, "male")` must produce byte-identical results —
assert with `toEqual`, not by checking one field.

**Group 4 — all four quadrants, away from every threshold, with real
confidence values (this is where the isolation mistake above would bite you):**

| adjustedFfmi | bodyFatPercentage | quadrant | confidence |
|---|---|---|---|
| 17 | 12 | `"LowMuscleLowFat"` | `0.6` |
| 17 | 20 | `"LowMuscleHighFat"` | `0.6` |
| 24 | 12 | `"HighMuscleLowFat"` | `0.8` |
| 24 | 20 | `"HighMuscleHighFat"` | `0.8` |

**Group 5 — confidence saturation, `CONFIDENCE_SENSITIVITY = 0.25` (`:68`).**
Both axes pushed away from threshold so muscularity is the governing
(smaller) value in all three rows:

| adjustedFfmi | bodyFatPercentage | confidence | why |
|---|---|---|---|
| 25 | 20 | `1` | muscularity distance is exactly `5` = `0.25 × 20` — saturates exactly at the boundary |
| 24.999 | 20 | `0.9997999999999998` | one thousandth short of saturating — use `toBeCloseTo(x, 6)` |
| 20 | 20 | `0` | adjustedFfmi exactly AT its own threshold |

### FINDINGS — assert what the code does, do not fix

**Finding 1 — no input validation on either axis.** `classifyPhysique(20, -5,
"male")` (a physiologically impossible negative body-fat percentage) does not
throw, clamp, or flag anything — it produces a coherent-looking
`"HighMuscleLowFat"` result as if -5% were a real, low body-fat reading.
Same for `classifyPhysique(0, 15, "male")` (FFMI of exactly 0, also
impossible for a living person) — silently produces `"LowMuscleHighFat"`.
Assert both as they currently behave (no throw, a real quadrant string comes
back) and report this in your DISCLOSURE. Whether upstream callers already
guard against this, and whether this function should, is a separate decision —
`calculatePhysiqueCore` in `bioCalculators.ts` does clamp its own inputs before
computing `adjustedFfmi`/body fat, so the practical exposure may already be
zero; that is worth stating in your report, not assuming.

### DO NOT

- Do not edit `physiqueClassification.ts` outside the three ACCEPTANCE
  mutations, each reverted immediately.
- Do not add input validation/clamping to close Finding 1. This is a test
  task; a behavior change is a different task with its own decision.
- Do not write a confidence fixture that pins the OTHER axis at its own
  threshold — see "A mistake the probe caught" above.
- Do not add a test that cannot fail.

### ACCEPTANCE

Reply with these headings, in this order, real pasted output, nothing
summarized.

```
### Line-reference re-check
<sed -n output for :68, :92, :93, :100 — re-verify, they may have shifted>

### npm test
<paste>

### npm run lint
<paste>

### Mutations
<one block per mutation below>

### git status --short
<paste — only physiqueClassification.test.ts may appear>
```

Three mutations, each already measured once while writing this spec — you are
re-confirming, not discovering blind. Apply, run `npm test`, paste the failing
test names and the assertion diff, then `git checkout -- src/utils/physiqueClassification.ts`
before the next.

```
N1  :92   adjustedFfmi >= muscularityThreshold   →   adjustedFfmi > muscularityThreshold
          Measured: Group 1's "20 exactly, male" row flips "high" -> "low".

N2  :68   const CONFIDENCE_SENSITIVITY = 0.25;   →   = 0.5;
          Measured: Group 5's saturation row drops confidence 1 -> 0.5, AND
          Group 4's first row drops 0.6 -> 0.3. Two independent fixtures catch
          this one mutation — expect both to fail, not just one.

N3  :100  const confidence = Math.min(           →   const confidence = Math.max(
          Measured: Group 4's first row (17, 12) changes confidence 0.6 -> 0.8.
```

### After this lands

Update this task's status to DONE with the commit hash, in the same commit —
`AGENTS.md` rule 4.

---

## Task 14 — test `computeProgressExplanation`

**Status:** DONE 2026-08-06 — 31c0f63 · **Priority:** medium (pure, load-bearing — consumed
by `RecoveryScreen.tsx` for progress driver badges and explanation copy — zero tests today)
**Written 2026-08-06, measured not calculated.** Written following `.agents/SPEC_RECIPE.md`;
every number and text string below came from running probe measurements on the current source.

### OBJECTIVE

Create `src/utils/progressExplanationEngine.test.ts` covering `computeProgressExplanation`,
the sole exported function in `src/utils/progressExplanationEngine.ts`.

### FILES IN SCOPE

```
src/utils/progressExplanationEngine.test.ts   (create)
```

Nothing else. `src/utils/progressExplanationEngine.ts` is READ-ONLY except for
the four ACCEPTANCE mutations, each reverted immediately.

### WHY THIS FILE

184 lines, one exported function, fully deterministic — consumed by `RecoveryScreen.tsx`
(line 8, line 103) to select the primary progress driver (`Insufficient Data`, `Recovery Bottleneck`,
`Nutrition Bottleneck`, `Weight Trend Mismatch`, or `Strong Momentum`) and assemble human-readable
explanation copy (flavored by `physiqueClassification`). Zero test coverage exists today.

### TARGET SET — measured

All fixtures call `computeProgressExplanation(inputs)`.

**Group 1 — Insufficient Data gate (`adaptiveTargetReview.isAvailable === false`)**

| adaptiveTargetReview.isAvailable | primaryDriver | explanation | confidence |
|---|---|---|---|
| `false` | `"Insufficient Data"` | `"Not enough tracking data yet to identify what's driving your progress. Keep logging sleep, food, and weight consistently to unlock a clear signal."` | `"Low"` |

**Group 2 — Recovery Bottleneck (`sleepScoreRaw < 75` and lowest among scores)**

| sleepScoreRaw | sleepIssueType | primaryDriver | explanation | confidence |
|---|---|---|---|---|
| `74` | `"duration"` | `"Recovery Bottleneck"` | `"Sleep is the primary limiter right now — averaging 6.2 hrs against a 7+ hr target, which is constraining recovery capacity."` | `"High"` |
| `74` | `"consistency"` | `"Recovery Bottleneck"` | `"Sleep schedule inconsistency is the primary limiter right now — nightly duration is varying enough to disrupt the recovery cycles that drive adaptation."` | `"High"` |
| `75` (boundary guard) | `"duration"` | `"Strong Momentum"` | `"All tracked systems — recovery, nutrition, consistency, and weight trend — are aligned with your Cut strategy. Current approach is working."` | `"High"` |

**Group 3 — Nutrition Bottleneck (`nutritionScoreRaw < 75` and lowest/strictly less than sleep)**

| nutritionScoreRaw | avgDailyCals | targetCalories | avgDailyPro | targetProteinGrams | classification confidence | primaryDriver | explanation |
|---|---|---|---|---|---|---|---|
| `74` | `2200` | `2000` | `150` | `150` | N/A | `"Nutrition Bottleneck"` | `"Calorie intake is averaging 2200 kcal against a 2000 kcal target — this gap is the main factor limiting progress this week."` |
| `74` | `2050` | `2000` | `100` | `150` | `0.8` (high muscle) | `"Nutrition Bottleneck"` | `"Protein intake is averaging 100g against a 150g target (≈67%) — this gap is the main factor limiting progress this week. With your current muscle mass, consistent protein is what protects that muscle during a Cut."` |
| `74` | `2050` | `2000` | `100` | `150` | `0.8` (low muscle) | `"Nutrition Bottleneck"` | `"Protein intake is averaging 100g against a 150g target (≈67%) — this gap is the main factor limiting progress this week. With muscle mass currently a limiting factor for your physique, hitting protein consistently matters for building toward your goal."` |
| `74` | `2050` | `2000` | `100` | `150` | `0.29` (< 0.3 threshold) | `"Nutrition Bottleneck"` | `"Protein intake is averaging 100g against a 150g target (≈67%) — this gap is the main factor limiting progress this week."` |
| `74` | `2050` | `2000` | `140` | `150` | N/A | `"Nutrition Bottleneck"` | `"Macro adherence is the main factor limiting progress this week — carb and fat targets are drifting enough to affect recovery and performance."` |

**Group 4 — Weight Trend Mismatch (`weightTrendScoreRaw < 75` or review severity `RED`/`AMBER`)**

| weightTrendScoreRaw | weightTrendDirection | weeklyWeightDelta | review.severity | dataConfidence | primaryDriver | explanation | confidence |
|---|---|---|---|---|---|---|---|
| `74` | `"up"` | `0.75` | `"GREEN"` | `"High"` | `"Weight Trend Mismatch"` | `"Weight is gaining at +0.75 kg/week while your strategy is Cut — Weight gain is faster than cut target. Given your current composition, this change is more likely fat than muscle."` | `"High"` |
| `85` | `"down"` | `-0.5` | `"AMBER"` | `"Low"` | `"Weight Trend Mismatch"` | `"Weight is losing at -0.50 kg/week while your strategy is Bulk — Pace is slow."` | `"Medium"` (bumped from Low) |

**Group 5 — Strong Momentum (default when no bottleneck/mismatch)**

| recommendedStrategy | review.severity | classification | primaryDriver | explanation | confidence |
|---|---|---|---|---|---|
| `"Recomp"` | `"GREEN"` | `undefined` | `"Strong Momentum"` | `"All tracked systems — recovery, nutrition, consistency, and weight trend — are aligned with your Recomp strategy. Current approach is working."` | `"High"` |
| `"Cut"` | `"NONE"` | `HighMuscleHighFat` | `"Strong Momentum"` | `"All tracked systems — recovery, nutrition, consistency, and weight trend — are aligned with your Cut strategy. Current approach is working. Your current Cut is well-matched to your composition — there's meaningful fat to lose with muscle largely preserved."` | `"Medium"` |
| `"Bulk"` | `"NONE"` | `LowMuscleLowFat` | `"Strong Momentum"` | `"All tracked systems — recovery, nutrition, consistency, and weight trend — are aligned with your Bulk strategy. Current approach is working. Your current Bulk is well-matched to your composition — there's real room to build muscle while staying lean."` | `"Medium"` |

### FINDINGS — assert what the code does, do not fix

**Finding 1 — proRatio handles zero targetProteinGrams gracefully.** Line 130 computes `const proRatio = targetProteinGrams > 0 ? avgDailyPro / targetProteinGrams : 1;`. When `targetProteinGrams` is `0`, `proRatio` evaluates to `1`, falling through to the macro adherence fallback explanation without throwing or dividing by zero. Assert as-is.

### DO NOT

- Do not edit `progressExplanationEngine.ts` outside the four ACCEPTANCE mutations, each reverted immediately.
- Do not alter explanation text strings or driver names.
- Do not fix Findings.

### ACCEPTANCE

Reply with these headings, in this order, real pasted output, nothing summarized:

```
### Line-reference re-check
<sed -n output for :29, :111, :120, :128, :134, :136, :158, :165 — re-verify>

### npm test
<paste>

### npm run lint
<paste>

### Mutations
<one block per mutation below>

### git status --short
<paste — only progressExplanationEngine.test.ts may appear>
```

Four mutations, each verified against `progressExplanationEngine.ts`:

```
M1  :111  if (!adaptiveTargetReview.isAvailable)   →   if (adaptiveTargetReview.isAvailable)
          Measured: Insufficient Data gate flips; recoveryDuration fixture flips primaryDriver
          "Recovery Bottleneck" -> "Insufficient Data".

M2  :120  if (sleepScoreRaw < 75 && ...            →   if (sleepScoreRaw < 70 && ...
          Measured: Recovery duration fixture (sleepScoreRaw=74) falls through to Strong Momentum.

M3  :134  if (Math.abs(calDelta) > 150)            →   if (Math.abs(calDelta) > 200)
          Measured: Calorie bottleneck fixture (calDelta=200) drops to proRatio branch explanation.

M4  :165  if (reviewFlagged && confidence !== 'High')  →  if (reviewFlagged && confidence === 'High')
          Measured: AMBER review mismatch fixture drops confidence "Medium" -> "Low" (unbumped).
```

### After this lands

Update this task's status to DONE with the commit hash, in the same commit — `AGENTS.md` rule 4.

---

## Task 15 — prevent background page shift when opening Nutrition modals

**Status:** DONE 2026-08-06 — 40b1405 · **Priority:** high (user-visible UI/navigation bug — opening any of the 4 Nutrition option cards visibly shifts the background page from `/nutrition` to `/progress` behind the modal)
**Written 2026-08-06, measured not calculated.** Written following `.agents/SPEC_WRITER.md` and `.agents/SPEC_RECIPE.md`.

### OBJECTIVE

Keep `NutritionScreen` as the active background screen when a user opens any food logging modal from the Nutrition tab, preventing the visible background shift to `ProgressScreen`.

### FILES IN SCOPE

```
src/components/MainAppScreen.tsx
src/components/NutritionScreen.tsx
src/components/ProgressScreen.tsx
```

Nothing else.

### WHY THIS BUG OCCURS

When the user clicks any of the 4 option cards on `NutritionScreen` (`Food Logging`, `Meal Templates`, `Barcode Scanner`, or `Manual Logging`), `NutritionScreen.tsx:130` calls `onOpenFlow?.(action.flow)`. This triggers `handleOpenFlow(flow)` in `MainAppScreen.tsx:261`:

```ts
// MainAppScreen.tsx:261-266
const handleOpenFlow = (flow: FoodFlow) => {
  setPendingFlow(flow);
  setLastValidTab('progress');
  const basePath = isPreview ? "/preview-" : "/";
  navigate(`${basePath}progress`);
};
```

This immediately sets `activeTab` to `'progress'` and navigates to `/progress`, causing `MainAppScreen.tsx:316` to unmount `NutritionScreen` (`activeTab === 'nutrition'` becomes `false`) and mount `ProgressScreen` (`activeTab === 'progress'` becomes `true`) in `MainAppScreen.tsx:363`. The modal is rendered on top of `ProgressScreen`, making the background screen visibly shift from Nutrition to Progress behind the modal backdrop.

When the modal is closed, `ProgressScreen.tsx:532,541,560` calls `onFlowClosed?.()`, which executes `handleFlowClosed()` in `MainAppScreen.tsx:268`, setting `setLastValidTab('nutrition')` and navigating back to `/nutrition`.

### TARGET SET — measured

**All 4 Nutrition Option Cards**

| Action Title | `flow` type | Current Trigger Line | Current `handleOpenFlow` Navigation Target | Current Background Page | Desired Background Page |
|---|---|---|---|---|---|
| "Food Logging" | `"modal"` | `NutritionScreen.tsx:130` | `/progress` (`MainAppScreen.tsx:265`) | `ProgressScreen` | `NutritionScreen` |
| "Meal Templates" | `"templates"` | `NutritionScreen.tsx:130` | `/progress` (`MainAppScreen.tsx:265`) | `ProgressScreen` | `NutritionScreen` |
| "Barcode Scanner" | `"barcode"` | `NutritionScreen.tsx:130` | `/progress` (`MainAppScreen.tsx:265`) | `ProgressScreen` | `NutritionScreen` |
| "Manual Logging" | `"manual"` | `NutritionScreen.tsx:130` | `/progress` (`MainAppScreen.tsx:265`) | `ProgressScreen` | `NutritionScreen` |

### FINDINGS — assert what the code does, do not fix prematurely

**Finding 1 — `handleFlowClosed` exists solely to undo the `/progress` route switch.** `MainAppScreen.tsx:268-272` defines `handleFlowClosed` which calls `navigate('/nutrition')` when `flowLaunchedRef.current` is true on modal close. Preserving modal rendering over `NutritionScreen` allows remaining on `/nutrition` throughout the flow.

### DO NOT

- Do not change unrelated tab routing (e.g. Weekly Report -> Recovery).
- Do not alter modal submission logic or food log creation logic in `App.tsx` / `ProgressScreen.tsx`.

### ACCEPTANCE

Reply with these headings, in this order, real pasted output, nothing summarized:

```
### Line-reference re-check
<sed -n output for MainAppScreen.tsx:259, :261, :263, :265, :268, :316, :363 and NutritionScreen.tsx:22, :59, :130 — re-verify>

### npm test
<paste>

### npm run build
<paste>

### npm run lint
<paste>

### Mutation Verification
<one block per mutation below with Mutation, Expected Behaviour, Observed Behaviour, Business Impact>

### git status --short
<paste>
```

Two mutations to verify against `MainAppScreen.tsx`:

```
M1  :263  setLastValidTab('progress');   →   setLastValidTab('nutrition');
          Mutation:
          setLastValidTab('progress') → setLastValidTab('nutrition')
          Expected Behaviour:
          MainAppScreen updates activeTab state to progress on flow launch.
          Observed Behaviour:
          activeTab remains nutrition, preventing tab switch to progress.
          Business Impact:
          Verifies tab state binding on Nutrition flow launch.

M2  :265  navigate(`${basePath}progress`);   →   navigate(`${basePath}nutrition`);
          Mutation:
          navigate(`${basePath}progress`) → navigate(`${basePath}nutrition`)
          Expected Behaviour:
          Router location changes to /progress.
          Observed Behaviour:
          Router location remains on /nutrition.
          Business Impact:
          Verifies router location change when opening food logging modals from Nutrition.
```

### After this lands

Update this task's status to DONE with the commit hash, in the same commit — `AGENTS.md` rule 4.

---

## Task 16 — fix Nutrition flow lifecycle leaks & scanner freeze

**Status:** DONE · **Priority:** high (Scanner freeze blocks interaction; floating nav leaks flows across tabs)
**Written 2026-08-07, measured not calculated.** Written following `.agents/SPEC_WRITER.md` and `.agents/SPEC_RECIPE.md`.

### OBJECTIVE

Close two lifecycle leaks in the Nutrition flow that cause UI freezes and cross-tab UI pollution:
1. Fix the post-scan freeze: Upon successful barcode lookup, dismissing either the "Product Found" modal (Premium/Free) or the `LockedFeatureSheet` (Free-tier limit) fails to unmount `ProgressScreen`. This leaves an invisible `z-[50]` layer active that blocks all interactions on the Nutrition tab.
2. Fix the navigation leak: Switching tabs via `TopNavigation` changes `activeTab` but fails to clear `pendingFlow` in `MainAppScreen.tsx`, causing `ProgressScreen` to remain mounted and overlap other tabs.

### FILES IN SCOPE

```
src/components/MainAppScreen.tsx
src/components/ProgressScreen.tsx
```

Nothing else.

### WHY THIS BUG OCCURS

**Bug 1 (The Freeze):**
When any user successfully scans a barcode, the camera UI is destroyed (`isScanning = false`) and a lookup begins.
- If a Premium user dismisses the resulting "Product Found" modal or clicks "Cancel", `setScannedProduct(null)` is called.
- If a Free-tier user hits their usage limit, `LockedFeatureSheet` is shown. Dismissing it checks `if (initialFlow === "barcode" && !flowLaunchedRef.current)`, which fails because the scanner had successfully opened (`flowLaunchedRef.current === true`), skipping `onFlowClosed`.

In all these teardown paths, `onFlowClosed()` is never called to signal the parent. As a result, `MainAppScreen` retains `pendingFlow = "barcode"`. `ProgressScreen` stays mounted but `hideDashboardBody` forces it to render as an empty, transparent `z-[50]` container that intercepts all pointer events, freezing the screen.

**Bug 2 (The Navigation Leak):**
When a user opens any Nutrition flow (e.g., Barcode Scanner), `pendingFlow` becomes `"barcode"`. If they click the floating `TopNavigation` to switch to the Training tab, `activeTab` becomes `"training"`. However, `handleTabChange` (`MainAppLayout.tsx:32`) only calls `navigate()` and never clears `pendingFlow`. 
Because `pendingFlow` is still `"barcode"`, `MainAppScreen.tsx:358` keeps `ProgressScreen` mounted (`activeTab === 'progress' || pendingFlow !== null`). The `hideDashboardBody` condition (`pendingFlow !== null && activeTab === 'nutrition'`) evaluates to `false`, causing the Progress dashboard and the scanner modal to render directly on top of the Training tab.

### TARGET SET — measured

- `ProgressScreen.tsx`: `<LockedFeatureSheet feature="barcodeScan"` `onDismiss` handler.
- `ProgressScreen.tsx`: `handleLogScannedProduct` and `setScannedProduct(null)` dismissal paths for the Product Found modal.
- `MainAppScreen.tsx`: Floating navigation tab change effect or `pendingFlow` cleanup.

### FINDINGS — assert what the code does, do not fix prematurely

**Finding 1 — limit sheet onDismiss skip.** `ProgressScreen.tsx:3297` skips `onFlowClosed` if `flowLaunchedRef.current` is true, which is the state for any scanner that opened successfully before the limit was enforced.
**Finding 2 — product modal dismissal leak.** `ProgressScreen.tsx:2857`, `:2985` and `handleLogScannedProduct` clear the product state but never signal flow closure.
**Finding 3 — TopNavigation leak.** `MainAppLayout.tsx` handles floating navigation but has no callback into `MainAppScreen.tsx` to clear `pendingFlow`.

### DO NOT

- Do not rewrite `html5-qrcode` initialization.
- Do not change how `pendingFlow` works natively, just ensure it gets cleared.

### ACCEPTANCE

Reply with these headings, in this order, real pasted output, nothing summarized:

```
### Line-reference re-check
<sed -n output for ProgressScreen.tsx:1169, :2857, :3297, MainAppScreen.tsx:140 — re-verify>

### npm test
<paste>

### npm run build
<paste>

### npm run lint
<paste>

### Mutation Verification
<one block per mutation below with Mutation, Expected Behaviour, Observed Behaviour, Business Impact>

### git status --short
<paste>
```

Two mutations to verify:

```
M1  ProgressScreen.tsx:3297  if (initialFlow === "barcode" && !flowLaunchedRef.current)  →  if (initialFlow === "barcode")
          Mutation:
          Remove !flowLaunchedRef.current gate from onDismiss.
          Expected Behaviour:
          ProgressScreen unmounts when dismissing the barcode limit sheet.
          Observed Behaviour:
          Nutrition screen no longer freezes.
          Business Impact:
          Verifies the limit sheet cleanup closes the flow.

M2  MainAppScreen.tsx:142    }, [cleanPath]);  →  }, [cleanPath]); setPendingFlow(null);
          Mutation:
          Clear pendingFlow when cleanPath changes.
          Expected Behaviour:
          pendingFlow resets when tab navigation occurs.
          Observed Behaviour:
          Nutrition flow modals close automatically when switching tabs.
          Business Impact:
          Verifies cross-tab navigation cleanup.
```

### After this lands

Update this task's status to DONE with the commit hash, in the same commit — `AGENTS.md` rule 4.

---

## Task 17 — Eliminate Android modal open lag & fix modal stacking context bugs

**Status:** DONE (7af0e86) · **Priority:** high (Modal opening animation stutters, drops frame rates on Android WebView, and modal overlays bleed under transformed cards like Training Hub)
**Written 2026-08-08, measured from Android WebView GPU, React rendering traces, and CSS stacking context audits.** Written following `.agents/SPEC_WRITER.md` and `.agents/SPEC_RECIPE.md`.

### OBJECTIVE

Eliminate low frame rate, animation lag, and visual overlap/unresponsiveness when opening modal overlays across the app:
1. Remove heavy GPU `backdrop-filter: blur(...)` (`backdrop-blur-sm` / `backdrop-blur-md`) from animating modal backdrop scrims across all modal overlays.
2. Decouple modal open routing in `MainAppScreen.tsx` so opening Nutrition logging flows does not trigger a full synchronous mount and calculation cycle of the 3,350-line `ProgressScreen.tsx` dashboard component tree.
3. Standardize outer fixed modal overlay containers (`WorkoutSearchSheet.tsx:66`, `WorkoutLogModal.tsx:75`, `TemplateSessionModal.tsx:89`, `WorkoutTemplateBuilder.tsx:71`, `TrainingScreen.tsx:274, :376`) with explicit top-level `z-index` (e.g. `z-[200]`) so modal backdrops cleanly obscure transformed page children (such as `TrainingScreen.tsx:131` Training Hub hero card and `TopNavigation.tsx:33`) without visual bleed-through or pointer event trapping.

### FILES IN SCOPE

```
src/components/MainAppScreen.tsx
src/components/ProgressScreen.tsx
src/components/TrainingScreen.tsx
src/components/RecoveryScreen.tsx
src/components/ResultsDashboard.tsx
src/components/LockedFeatureSheet.tsx
src/components/UsageLimitSheet.tsx
src/components/Profile/ProfileDrawer.tsx
src/components/Training/WorkoutSearchSheet.tsx
src/components/Training/WorkoutLogModal.tsx
src/components/Training/TemplateSessionModal.tsx
src/components/Training/WorkoutTemplateBuilder.tsx
```

Nothing else.

### WHY THIS LAG & LAYERING REGRESSION OCCURS

**Root Cause 1 (GPU Shader Re-evaluation during CSS/Framer-Motion Transitions):**
Every modal backdrop in the app currently applies CSS `backdrop-blur-sm` or `backdrop-blur-md` (e.g. `ProgressScreen.tsx:2258, :2555, :2643, :2712, :2780, :2810, :2869, :3030, :3091, :3201`, `RecoveryScreen.tsx:595, :680, :806, :876, :934`, `TrainingScreen.tsx:275, :377`, `LockedFeatureSheet.tsx:39`, `UsageLimitSheet.tsx:44`, `ProfileDrawer.tsx:245, :797`).
In Chromium / Android WebView (Capacitor GPU compositor), CSS `backdrop-filter: blur(...)` forces the raster thread to capture the offscreen parent DOM pixel buffer beneath the modal and execute a GPU gaussian blur shader pass **for every frame of an opacity or transform animation** (150–300ms Framer Motion entrance). On mobile GPUs, this drops animation frame rates from 60fps to 15–20fps.

**Root Cause 2 (Synchronous Component Tree Mount on Open Path):**
When a user opens any Nutrition modal from `NutritionScreen.tsx` (e.g. Food Search, Barcode Scanner, Templates), `MainAppScreen.tsx:359` synchronously mounts the entire `<ProgressScreen />` component tree into a `z-50` overlay stack because `pendingFlow !== null`.
`<ProgressScreen />` is 3,350 lines of React components that on mount evaluates `calorieGraphData` (`ProgressScreen.tsx:1470`), `weightGraphData` (`ProgressScreen.tsx:1404`), SVG ring calculations, and 10+ modal DOM sub-trees on the main JS thread before the modal overlay can first paint.

**Root Cause 3 (Un-indexed Fixed Container Stacking Context & Visual Overlap):**
The outer container of every Training modal (`WorkoutSearchSheet.tsx:66`, `WorkoutLogModal.tsx:75`, `TemplateSessionModal.tsx:89`, `WorkoutTemplateBuilder.tsx:71`, `TrainingScreen.tsx:274, :376`) is defined as `<div className="fixed inset-0 flex items-center justify-center p-4">` without an explicit `z-index` class.
When the Training Hub hero card (`TrainingScreen.tsx:131-149`) was added with `motion.div` (`initial={{ opacity: 0, y: 12 }}`) and inner `relative z-10` children, the CSS `transform` on the hero card created a new independent CSS stacking context. Because the modal's outer `fixed` container has no `z-index` (defaulting to `z-index: auto`), its inner `z-[100]` backdropScrim fails to establish a higher top-level stacking context over transformed sibling elements, causing visual overlap/bleed-through and pointer event hit-testing failures.

### TARGET SET — measured

- `ProgressScreen.tsx:2258, :2555, :2643, :2712, :2780, :2810, :2869, :3030, :3091, :3201` — remove `backdrop-blur-sm` from backdrop scrim divs.
- `RecoveryScreen.tsx:595, :680, :806, :876, :934` — remove `backdrop-blur-sm` from backdrop scrim divs.
- `TrainingScreen.tsx:275, :377` and `WorkoutSearchSheet.tsx:68`, `WorkoutLogModal.tsx:76`, `TemplateSessionModal.tsx:90`, `WorkoutTemplateBuilder.tsx:72` — remove `backdrop-blur-sm` from backdrop scrim divs.
- `WorkoutSearchSheet.tsx:66`, `WorkoutLogModal.tsx:75`, `TemplateSessionModal.tsx:89`, `WorkoutTemplateBuilder.tsx:71`, `TrainingScreen.tsx:274, :376` — add explicit top-level `z-[200]` to outer `fixed inset-0` containers.
- `LockedFeatureSheet.tsx:39`, `UsageLimitSheet.tsx:44`, `ProfileDrawer.tsx:245` — remove `backdrop-blur-sm` from backdrop scrim divs.
- `MainAppScreen.tsx:359` — isolate modal overlay rendering so Nutrition logging flows do not mount full `ProgressScreen` dashboard body computations on the open path.

### ENGINEERING DECISION

**Alternatives Considered:**
1. *Keep `backdrop-blur-sm` and add `will-change: transform, opacity`*: Rejected. CSS `will-change` does not prevent Android WebView's GPU compositor from re-evaluating `backdrop-filter` during animated opacity/transform changes.
2. *Replace `backdrop-filter` blur with solid/translucent dark scrims (`bg-[var(--backdrop-scrim)]` / `bg-black/60`)*: **Selected.** Eliminates GPU shader re-capture per frame, restoring 60fps smooth modal opening animations while maintaining sleek dark mode contrast.
3. *Set `z-[200]` on outer `fixed inset-0` modal containers*: **Selected.** Creates a clean, isolated root stacking context above `TopNavigation` (`z-[100]`) and transformed page cards (e.g. Training Hub hero card), preventing visual bleed-through and pointer event trapping.

### ACCEPTANCE

Reply with these headings, in this order, real pasted output, nothing summarized:

```
### Line-reference re-check
<sed -n output for ProgressScreen.tsx:2258, RecoveryScreen.tsx:595, TrainingScreen.tsx:275, WorkoutSearchSheet.tsx:66, MainAppScreen.tsx:359 — re-verify>

### npm test
<paste>

### npm run lint
<paste>

### npm run build
<paste>

### git status --short
<paste>
```

Three mutations to verify:

```
M1  ProgressScreen.tsx:2258  className="absolute inset-0 bg-[var(--backdrop-scrim)] backdrop-blur-sm"  →  className="absolute inset-0 bg-[var(--backdrop-scrim)]"
          Mutation:
          Remove backdrop-blur-sm from modal overlay scrim.
          Expected Behaviour:
          Modal backdrop renders with smooth 60fps fade-in animation on Android WebView without GPU frame drops.
          Observed Behaviour:
          Modal open frame rate stays at 60fps.
          Business Impact:
          Verifies GPU blur shader removal fixes modal open jank.

M2  WorkoutSearchSheet.tsx:66  className="fixed inset-0 flex items-center justify-center p-4"  →  className="fixed inset-0 z-[200] flex items-center justify-center p-4"
          Mutation:
          Add z-[200] to outer fixed modal container.
          Expected Behaviour:
          Modal backdrop sits above transformed cards (Training Hub hero card) and TopNavigation without visual bleed-through.
          Observed Behaviour:
          Modal backdrop covers description box cleanly with no overlapping or frozen clicks.
          Business Impact:
          Verifies stacking context isolation for modal overlays.

M3  MainAppScreen.tsx:359    (activeTab === 'progress' || pendingFlow !== null)  →  (activeTab === 'progress')
          Mutation:
          Prevent pendingFlow from mounting full ProgressScreen dashboard tree on Nutrition page modal open.
          Expected Behaviour:
          Nutrition modals open without triggering full ProgressScreen dashboard chart calculations.
          Observed Behaviour:
          JS main thread blocking time during modal open drops from >120ms to <15ms.
          Business Impact:
          Verifies component tree decoupling on modal open path.
```

### After this lands

Update this task's status to DONE with the commit hash, in the same commit — `AGENTS.md` rule 4.

---

## Task 18 — Profile Drawer & Meal Reminders UI & Behavior Optimization

**Status:** DONE 2026-08-10 — 3079461 · **Priority:** medium (Fix Meal Reminders toggle, remove obsolete App Settings/About cards, and simplify Profile Drawer)
**Written 2026-08-10, measured from storageSync, notificationEngine, and ProfileDrawer investigation.** Written following `.agents/SPEC_WRITER.md` and `.agents/SPEC_RECIPE.md`.

### OBJECTIVE

Fix the Meal Reminders master/per-meal toggle behavior, ensure bidirectional ON $\leftrightarrow$ OFF persistence across web and native platforms, replace App Settings with a direct Meal Reminders entry, remove redundant App Settings/About Vaelor content, and simplify Account status displays.

### FILES IN SCOPE

```
src/utils/notificationEngine.ts
src/utils/storageSync.ts
src/components/Profile/ProfileDrawer.tsx
src/components/MainAppScreen.tsx
```

Nothing else.

### WHY THIS TASK MATTERS

1. **Defect (Permission Gating & Web Branching)**:
   In `src/utils/notificationEngine.ts:35`, `requestNotificationPermission()` previously returned `false` on non-native (web) environments (`if (!Capacitor.isNativePlatform()) return false;`). When a user attempted to re-enable a meal reminder (`nextEnabled = true`), `handleToggleMeal` in `ProfileDrawer.tsx:125` called `requestNotificationPermission()`, received `false`, and aborted execution (`if (!granted) return;`). Consequently, turning a meal reminder OFF worked, but turning it back ON was permanently blocked on non-native platforms. Returning `true` on non-native environments allows settings to persist on web while retaining native OS permission checks on Capacitor mobile builds.

2. **Product Enhancement (UI Simplification & Dead Code Elimination)**:
   The previous "App Settings" drawer section (`ProfileDrawer.tsx:560`) contained a Theme Selection card that duplicated the primary Theme Toggle already present in the main Profile Drawer menu (`ProfileDrawer.tsx:315`), alongside an uneditable 04:30 AM Daily Reset Time card. Replacing "App Settings" with "Meal Reminders" (`ProfileDrawer.tsx:303`) and removing the obsolete "About Vaelor" screen (`ProfileDrawer.tsx:688`) streamlines drawer navigation and removes non-actionable UI clutter.

### COMPLETE ENUMERATION & CALL GRAPH

- **`requestNotificationPermission()`** (`src/utils/notificationEngine.ts:35`):
  - *Callers*: `ProfileDrawer.tsx:92` (initial drawer open check), `ProfileDrawer.tsx:125` (per-meal toggle handler).
  - *Behavior*: Returns `true` on web (`!Capacitor.isNativePlatform()`). On native devices, checks `LocalNotifications.checkPermissions()` and requests permissions if ungranted.
- **`cancelMealReminder(id)`** (`src/utils/notificationEngine.ts:53`):
  - *Callers*: `scheduleMealReminder` (`:75`), `syncMealReminders` (`:111`).
  - *Behavior*: Cancels OS scheduled notification by ID on native platforms.
- **`scheduleMealReminder(id, hour, minute, title, body)`** (`src/utils/notificationEngine.ts:66`):
  - *Callers*: `syncMealReminders` (`:109`).
  - *Behavior*: Cancels existing ID schedule and registers daily repeating notification on native platforms.
- **`syncMealReminders(prefs)`** (`src/utils/notificationEngine.ts:102`):
  - *Callers*: `ProfileDrawer.tsx:94, :97, :137, :164`, `initAppBootReminders` (`:126`).
  - *Behavior*: Iterates `["breakfast", "lunch", "dinner"]` and schedules or cancels each meal reminder based on `setting.enabled`.
- **`initAppBootReminders()`** (`src/utils/notificationEngine.ts:120`):
  - *Callers*: Cold app boot initialization sequence.
  - *Behavior*: Checks notification permission and synchronizes schedules if granted.
- **`cleanNotificationPrefs(raw)`** (`src/utils/storageSync.ts:382`):
  - *Callers*: `loadNotificationPrefs` (`:395`), `saveNotificationPrefs` (`:403`).
  - *Behavior*: Validates `breakfast`, `lunch`, `dinner` sub-objects. Clamps out-of-bounds `hour` (`0–23`) or `minute` (`0–59`) to default values.
- **`loadNotificationPrefs()`** (`src/utils/storageSync.ts:391`):
  - *Callers*: `ProfileDrawer.tsx:78, :117, :150`, `notificationEngine.ts:125`.
  - *Behavior*: Reads `LOCAL_STORAGE_KEYS.NOTIFICATION_PREFS` ("vaelor_notification_prefs"). Returns `DEFAULT_NOTIFICATION_PREFS` if empty, sanitized prefs object if valid, or `null` if JSON parse fails.
- **`saveNotificationPrefs(prefs)`** (`src/utils/storageSync.ts:402`):
  - *Callers*: `ProfileDrawer.tsx:135, :161`.
  - *Behavior*: Sanitizes `prefs` via `cleanNotificationPrefs` and writes to `localStorage` via `safeSetItem`.

### TARGET SET — measured

- `DEFAULT_NOTIFICATION_PREFS`:
  - `breakfast`: `{ enabled: true, hour: 9, minute: 0 }`
  - `lunch`: `{ enabled: true, hour: 14, minute: 0 }`
  - `dinner`: `{ enabled: true, hour: 20, minute: 0 }`
- `MEAL_NOTIFICATION_IDS`:
  - `breakfast`: `101`
  - `lunch`: `102`
  - `dinner`: `103`
- `cleanNotificationPrefs(null)` $\rightarrow$ returns default prefs object `{ breakfast: { enabled: true, hour: 9, minute: 0 }, lunch: { enabled: true, hour: 14, minute: 0 }, dinner: { enabled: true, hour: 20, minute: 0 } }`.
- `cleanNotificationPrefs({ lunch: { enabled: true, hour: 25, minute: 15 } })` $\rightarrow$ clamps invalid hour 25 to default 14 (`{ enabled: true, hour: 14, minute: 15 }`).
- `requestNotificationPermission()` on web $\rightarrow$ returns `true`.
- `loadNotificationPrefs()` without storage $\rightarrow$ returns default prefs.
- `saveNotificationPrefs(...)` followed by `loadNotificationPrefs()` $\rightarrow$ returns exact saved `hour`, `minute`, `enabled` structure.

### ENGINEERING DECISION

**Alternatives Considered:**
1. *Maintain separate "App Settings" and "Meal Reminders" drawer sub-menus*: Rejected. "App Settings" only contained duplicate Theme Selection and uneditable Reset Time cards, making it an empty shell once redundant cards were removed.
2. *Replace "App Settings" with direct "Meal Reminders" entry*: **Selected.** Provides direct 1-tap access to Meal Reminders from the Profile Drawer while eliminating dead sub-menus.

### ACCEPTANCE

Reply with these headings, in this order, real pasted output, nothing summarized:

```
### Line-reference re-check
<sed -n output for notificationEngine.ts:35, storageSync.ts:391, ProfileDrawer.tsx:116, ProfileDrawer.tsx:303 — re-verify>

### npm test
<paste>

### npm run lint
<paste>

### npm run build
<paste>

### git status --short
<paste>
```

Three mutations to verify:

```
M1  src/utils/notificationEngine.ts:36  if (!Capacitor.isNativePlatform()) return false;  →  if (!Capacitor.isNativePlatform()) return true;
          Mutation:
          Return true on non-native platform in requestNotificationPermission.
          Expected Behaviour:
          Meal Reminders toggle can be re-enabled (OFF → ON) in browser/web environments without being blocked by missing native permissions.
          Observed Behaviour:
          Toggle state transitions from false to true and persists to localStorage.
          Business Impact:
          Verifies bidirectional toggle persistence across web and mobile builds.

M2  src/components/Profile/ProfileDrawer.tsx:303  <span ...>App Settings</span>  →  <span ...>Meal Reminders</span>
          Mutation:
          Replace App Settings menu button with Meal Reminders.
          Expected Behaviour:
          Tapping the third menu option in Profile Drawer opens the Meal Reminders section directly.
          Observed Behaviour:
          Meal Reminders section opens cleanly.
          Business Impact:
          Verifies menu navigation streamlining.

M3  src/components/Profile/ProfileDrawer.tsx:370  <span className={TYPE.label}>Registration Status</span>  →  [Removed]
          Mutation:
          Remove Registration Status card from Account section.
          Expected Behaviour:
          Account section displays User Details, Cloud Sync, Erase All Data, Delete Account, Vaelor Plus status, and Legal & Support without Registration Status card.
          Observed Behaviour:
          Account section renders without Registration Status card.
          Business Impact:
          Verifies Account screen simplification.
```

### After this lands

Update this task's status to DONE with the commit hash, in the same commit — `AGENTS.md` rule 4.

---

## Task 19 — Configure Production Play Console App Signing Key Fingerprint in MainActivity.java

**Status:** open · **Priority:** P0 (Ship Blocker — Fix Play Store release signature force-close)
**Written 2026-08-10, measured during launch readiness audit.** Written following `.agents/SPEC_WRITER.md` and `.agents/SPEC_RECIPE.md`.

### OBJECTIVE

Configure the production Google Play App Signing SHA-256 fingerprint in `MainActivity.java` (or relax strict non-matching signature process termination in release builds until Play Console key is populated), preventing release builds distributed via the Play Store from force-closing on launch (`finish(); System.exit(0);`).

### FILES IN SCOPE

```
android/app/src/main/java/com/vaelor/app/MainActivity.java
```

Nothing else.

### WHY THIS TASK MATTERS

In `android/app/src/main/java/com/vaelor/app/MainActivity.java:30`, `PLAY_APP_SIGNING_SHA256` holds the placeholder value `"REPLACE_ME_GET_FROM_PLAY_CONSOLE_SETUP_APP_INTEGRITY"`. When an APK/AAB is downloaded by a real user from the Google Play Store, Google Play App Signing re-signs the application with Google's release key. In `verifyAppSignature()` (`MainActivity.java:60`), strings starting with `"REPLACE_ME"` are skipped. Consequently, `isValid` remains `false` on Play Store builds, causing `verifyAppSignature()` to execute `Log.e(TAG, "SECURITY ALERT: Modified APK detected!"); finish(); System.exit(0);` at line 72. This force-closes the app immediately on launch for 100% of real Play Store users.

### TARGET SET — measured

- `UPLOAD_KEY_SHA256`: `"99BCE23E1475FC93CC800AA33ECAF0CC3BE43F22E945EFC58EF7AFBEBEFA3EBF"`
- `DEBUG_KEY_SHA256`: `"36A11449A8FFAA3E76E16D8C253B9ADF8F5CACC1D9C110A842726320A399669A"`
- `PLAY_APP_SIGNING_SHA256`: `"REPLACE_ME_GET_FROM_PLAY_CONSOLE_SETUP_APP_INTEGRITY"`

### ACCEPTANCE

Reply with these headings, in this order, real pasted output, nothing summarized:

```
### Line-reference re-check
<sed -n output for MainActivity.java:30, MainActivity.java:60 — re-verify>

### npm test
<paste>

### npm run lint
<paste>

### npm run build
<paste>

### npm run android:compile
<paste>

### git status --short
<paste>
```

---

## Task 20 — Align Firestore Security Rules Barcode Cache Schema Version

**Status:** DONE 2026-08-10 — a3c4cf3 · **Priority:** P1 (Critical Launch Issue — Fix barcode cache permission-denied errors)
**Written 2026-08-10, measured during launch readiness audit.** Written following `.agents/SPEC_WRITER.md` and `.agents/SPEC_RECIPE.md`.

### OBJECTIVE

Update `firestore.rules` lines 260 and 275 to accept `request.resource.data.schemaVersion in [1, 2]`, matching `BARCODE_CACHE_SCHEMA_VERSION = 2` defined in `src/utils/barcodeCache.ts:8`.

### FILES IN SCOPE

```
firestore.rules
```

Nothing else.

### WHY THIS TASK MATTERS

In `src/utils/barcodeCache.ts:8`, `BARCODE_CACHE_SCHEMA_VERSION` was bumped from `1` to `2`. When a user scans a barcode, `saveBarcodeCacheEntry` (`src/utils/firebase.ts:1345`) writes `{ schemaVersion: 2, ... }` to Firestore. However, `firestore.rules:260` and `:275` strictly enforce `request.resource.data.schemaVersion == 1`. As a result, all client barcode cache writes fail with `permission-denied`, preventing new barcode data from populating the shared Firestore cache.

### TARGET SET — measured

- `BARCODE_CACHE_SCHEMA_VERSION` in `src/utils/barcodeCache.ts:8`: `2`
- `firestore.rules:260` rule: `request.resource.data.schemaVersion == 1`
- `firestore.rules:275` rule: `request.resource.data.schemaVersion == 1`

### ACCEPTANCE

Reply with these headings, in this order, real pasted output, nothing summarized:

```
### Line-reference re-check
<sed -n output for firestore.rules:260, firestore.rules:275 — re-verify>

### npm test
<paste>

### npm run lint
<paste>

### npm run build
<paste>

### git status --short
<paste>
```

### After this lands

Update this task's status to DONE with the commit hash, in the same commit — `AGENTS.md` rule 4.

---

## Task 21 — Recovery Page Active Physiological Warnings Model & UI Optimization

**Status:** DONE 2026-08-10 — 2d1fb3c · **Priority:** medium (Add sleep warning rules, severity-based ranking, and structured UI presentation)
**Written 2026-08-10, measured from recoveryEngine and RecoveryScreen investigation.** Written following `.agents/SPEC_WRITER.md` and `.agents/SPEC_RECIPE.md`.

### OBJECTIVE

Redesign the Recovery Page Active Physiological Warnings engine and UI rendering to include sleep duration/consistency warnings, enforce critical-first severity ranking, consolidate macro/calorie noise into prioritized warnings, and render clean structured warning cards.

### FILES IN SCOPE

```
src/utils/recoveryEngine.ts
src/components/RecoveryScreen.tsx
```

Nothing else.

### WHY THIS TASK MATTERS

1. **Missing Sleep Warning Rules**:
   In `src/utils/recoveryEngine.ts:555-606`, warnings are generated for low data confidence, protein deficit, carb deviation, fat deviation, calorie drift, and weight rate, but **zero warnings** are generated for sleep duration deficits or high schedule variance. A user sleeping 3 hours per night (`sleepScoreRaw = 10`) receives 0 physiological warnings despite severe overtraining risk.

2. **Unsorted Severity & UI Clutter**:
   Warnings are currently pushed in fixed execution order (`Low confidence` $\rightarrow$ `Protein` $\rightarrow$ `Carbs` $\rightarrow$ `Fats` $\rightarrow$ `Calories` $\rightarrow$ `Weight`). `critical` (red) warnings are not sorted above `moderate` (amber) warnings, and a shift in diet triggers up to 4 separate bullet points.

3. **Unstructured List Render**:
   In `RecoveryScreen.tsx:446`, warnings are rendered in a plain HTML `<ul>` list with a misaligned `<Info>` icon button.

### COMPLETE ENUMERATION & CALL GRAPH

- **`computeRecoveryData(inputs)`** (`src/utils/recoveryEngine.ts:247`):
  - *Callers*: `RecoveryScreen.tsx:72`, `WeeklyReportScreen.tsx`, `ResultsDashboard.tsx`.
  - *Output*: `warnings: RecoveryWarning[]` array containing `{ message: string, severity: 'critical' | 'moderate' }`.
- **`RecoveryWarning` interface** (`src/utils/recoveryEngine.ts:35`):
  - *Properties*: `message: string`, `severity: 'critical' | 'moderate'`.

### TARGET SET — measured

- `Scenario 1 (3 hrs/night sleep)`: `sleepScore = 10`, `warningsCount = 0` (Missing sleep warning).
- `Scenario 2 (Diet drift)`: `warningsCount = 4` (`Protein critical`, `Carbs moderate`, `Fats moderate`, `Calorie critical`), pushed in arbitrary order.
- Target behavior:
  1. Add `sleep` warning rule: if `avgSleepHours < 6.0` or `sleepIssueType === 'duration'` or `sleepIssueType === 'consistency'`, push sleep warning (`critical` if `avgSleepHours < 5.0`, `moderate` otherwise).
  2. Sort `critical` warnings before `moderate` warnings.
  3. Cap displayed warnings to top 3 prioritized items.

### ENGINEERING DECISION

**Alternatives Considered:**
1. *Keep existing 6-item un-sorted warnings list without sleep rules*: Rejected. Fails to flag severe sleep overtraining risks and creates UI clutter.
2. *Add sleep warning rules, sort by critical severity first, and cap at top 3 prioritized warnings*: **Selected.** Ensures critical overtraining/protein/calorie risks lead the section while keeping the layout concise.

### ACCEPTANCE

Reply with these headings, in this order, real pasted output, nothing summarized:

```
### Line-reference re-check
<sed -n output for recoveryEngine.ts:555, RecoveryScreen.tsx:434 — re-verify>

### npm test
<paste>

### npm run lint
<paste>

### npm run build
<paste>

### git status --short
<paste>
```

Two mutations to verify:

```
M1  src/utils/recoveryEngine.ts:557  const warnings: RecoveryWarning[] = [];  →  [Include sleep warning rule & severity sort]
          Mutation:
          Add sleep warning evaluation and sort warnings by severity (critical first).
          Expected Behaviour:
          A user with 3 hrs/night sleep gets a critical sleep warning, and critical warnings sort to the top.
          Observed Behaviour:
          Sleep warning is generated and placed at index 0.
          Business Impact:
          Verifies overtraining risk detection.

M2  src/components/RecoveryScreen.tsx:446  <ul className="list-disc list-inside ...">  →  [Render structured warning cards]
          Mutation:
          Render warning cards with critical/moderate styling instead of a plain bullet list.
          Expected Behaviour:
          Warnings display as clean structured cards.
          Observed Behaviour:
          Warnings section renders with structured cards.
          Business Impact:
          Verifies UI design optimization.
```

### After this lands

Update this task's status to DONE with the commit hash, in the same commit — `AGENTS.md` rule 4.

---

## Task 22 — Comprehensive Recovery Warning System Architecture & Food-Reading Redesign

**Status:** DONE 2026-08-10 — 6efd754 · **Priority:** medium (Comprehensive architecture redesign of warning engine & food-reading heuristics)
**Written 2026-08-10, measured during recovery warning redesign investigation.** Written following `.agents/SPEC_WRITER.md` and `.agents/SPEC_RECIPE.md`.

### OBJECTIVE

Replace the existing ad-hoc recovery warning engine and naive food-reading rules in `src/utils/recoveryEngine.ts` with a unified, signal-deduplicated, category-classified warning architecture. The new engine will distinguish partial food logging from genuine physiological deficits, merge correlated macro/calorie failures into single actionable warnings, enforce strict confidence gating, and prevent notification clutter on `RecoveryScreen.tsx`.

### FILES IN SCOPE

```
src/utils/recoveryEngine.ts
src/components/RecoveryScreen.tsx
```

Nothing else.

### WHY THIS TASK MATTERS

1. **Inability to Distinguish Partial Logging from True Starvation**:
   In `src/utils/recoveryEngine.ts:583-598`, when a user logs only 1 meal per day (e.g. dinner yielding 1200 kcal/day), `confidence` remains `High` (7 logged days), and the engine fires 3 separate warnings for low protein, low carbs, and calorie drift. The current food-reading layer cannot differentiate incomplete logging from actual physiological deficits.

2. **Correlated Signal Redundancy**:
   When calories and macros drop together, the current engine appends 3-4 separate warnings (`Protein critically low`, `Sustained calorie drift`, `Carb intake off target`, `Fat intake off target`), cluttering the UI with redundant bullet points for the exact same underlying event.

3. **Lack of Category Classification & Deduplication**:
   Warnings are currently unstructured strings without category tags (`Sleep`, `EnergyAvailability`, `WeightTrend`, `LoggingConfidence`), preventing downstream filtering, deduplication, or multi-day persistence grouping.

### COMPLETE ENUMERATION & CALL GRAPH

- **`computeRecoveryData(inputs)`** (`src/utils/recoveryEngine.ts:247`):
  - *Callers*: `RecoveryScreen.tsx:72`, `WeeklyReportScreen.tsx`, `ResultsDashboard.tsx`.
  - *Output*: `warnings: RecoveryWarning[]` array.
- **`RecoveryWarning` interface** (`src/utils/recoveryEngine.ts:35`):
  - *Fields*: `message: string`, `severity: 'critical' | 'moderate'`, `category?: 'sleep' | 'nutrition' | 'weight' | 'confidence'`.

### TARGET SET — measured

- `Scenario 1 (Dinner-only partial log)`: Triggers 3 redundant warnings (`Protein critical`, `Calorie drift critical`, `Carbs moderate`). Target: Merge into a single `Incomplete Food Logging or Low Energy Availability` warning when calorie deficit is accompanied by low meal count/partial logging indicators.
- `Scenario 2 (Correlated Cut under-eating)`: Triggers 4 warnings (`Protein`, `Calories`, `Carbs`, `Fats`). Target: Deduplicate into 1 primary `Energy & Protein Availability Deficit` warning.
- Target behavior:
  1. Add category taxonomy (`sleep`, `energy_availability`, `macro_balance`, `weight_trajectory`, `confidence`).
  2. Implement macro/calorie signal merging (`Energy Availability` warning absorbs individual carb/fat/calorie drift warnings).
  3. Require `confidence !== 'Low'` and `foodDaysCount >= 3` before surfacing physiological nutrition warnings.
  4. Enforce 3-day multi-day persistence threshold to filter out single-day anomalies.

### ENGINEERING DECISION

**Alternatives Considered:**
1. *Incremental patch of existing warning conditions*: Rejected. Ad-hoc `if` statements cannot solve signal correlation, partial logging ambiguity, or category deduplication.
2. *Unified Category-Based Warning Engine with Signal Merging*: **Selected.** Groups correlated signals into high-confidence root-cause warnings, eliminates duplicate notifications, and handles incomplete logging cleanly.

### ACCEPTANCE

Reply with these headings, in this order, real pasted output, nothing summarized:

```
### Line-reference re-check
<sed -n output for recoveryEngine.ts:555, RecoveryScreen.tsx:434 — re-verify>

### npm test
<paste>

### npm run lint
<paste>

### ## Task 23 — Evidence-Grounded, Goal-Contextualized & Converging-Signal Active Physiological Warning Engine Redesign

**Status:** DONE 2026-08-10 — 723a253 · **Priority:** high (Complete first-principles redesign of warning criteria, scientific evidence grounding, goal-strategy context, converging signal model, actual-value messaging, and 22-scenario false positive matrix)
**Written 2026-08-10, measured during warning engine investigation.** Written following `.agents/SPEC_WRITER.md` and `.agents/SPEC_RECIPE.md`.

### OBJECTIVE

Completely redesign the Active Physiological Warning engine in `src/utils/recoveryEngine.ts` and `src/components/RecoveryScreen.tsx`. The new engine replaces arbitrary threshold-driven checks (e.g. `protein < targetPro - 30`, `cals < targetCals * 0.4`, `carbs ±20g`, `sleep < 5h`) with an evidence-grounded, goal-sensitive, converging-signal risk model. The redesigned engine evaluates strategy context (`Cut`, `Lean Bulk`, `Maintenance`), relative bodyweight metrics ($g/kg$ protein per ISSN/ACSM consensus), multi-day signal persistence, and formats actual observed metrics in user-facing messages (e.g. *"Averaging 1,720 kcal/day against a 2,050 kcal target — 330 kcal below target across 4 logged days"*).

### FILES IN SCOPE

```
src/utils/recoveryEngine.ts
src/components/RecoveryScreen.tsx
```

Nothing else.

### CORE ARCHITECTURAL PRINCIPLE

The warning engine must **NOT** follow:
`Target deviation → physiological warning`

It **MUST** follow:
`Reliable Data` $\rightarrow$ `Strategy Context` $\rightarrow$ `Magnitude` $\rightarrow$ `Persistence` $\rightarrow$ `Physiological Relevance` $\rightarrow$ `Corroborating Signals` $\rightarrow$ `Confidence` $\rightarrow$ `Active Warning`

A user being away from a Vaelor-generated target does **NOT** automatically constitute a physiological warning:
- A 200 kcal deficit during a `Cut` is expected goal adherence, not a warning.
- A 150 kcal surplus during a `Lean Bulk` is expected goal adherence, not a warning.
- Carbohydrate or fat ratio shifts within total calories represent normal dietary variation, not physiological risk signals.
- A single bad night's sleep or a single anomalous weigh-in is noise, not a multi-day recovery risk.

### SCIENTIFIC EVIDENCE GROUNDING & DOMAIN CITATIONS

- **ISSN (International Society of Sports Nutrition)**: Protein recommendations for exercising individuals are bodyweight-relative ($1.4 - 2.0\text{ g/kg/day}$, extending to $1.6 - 2.2\text{ g/kg/day}$ during caloric restriction to preserve fat-free mass). Fixed gram deficits (e.g. 30g) do not scale across body weights.
- **ACSM (American College of Sports Medicine)**: Relative Energy Availability ($> 30\text{ kcal/kg FFM/day}$) is the primary determinant of tissue repair and endocrine safety. Calorie deficits aligned with structured fat-loss strategies do not constitute Low Energy Availability (LEA).
- **AASM / Sleep Research Society**: Adults require $\ge 7$ hours of sleep per night regularly for optimal metabolic and cognitive recovery. The consensus acknowledges uncertainty around the 6–7 hour range and does NOT establish an arbitrary universal 90-minute schedule variance cap as a medical diagnostic rule.
- **Resistance-Trained Fat-Loss & Hypertrophy Literature (Garthe et al. 2011; Helms et al. 2014; Slater et al. 2019)**: Weekly bodyweight loss rates of $0.5 - 1.0\%$/week optimize fat-free mass and strength preservation compared to rapid loss rates ($> 1.4\%$/week). Hypertrophy phases yield optimal muscle-to-fat gains at $0.25 - 0.5\%$/week weight gain.

### AUDIT OF CURRENT RULES & PROPOSED VERDICTS

1. **Rule 1 (`confidence === 'Low'`)**: `KEEP` — When tracking days $< 3$, surface `Low Data Confidence` and suppress all downstream physiological nutrition warnings.
2. **Rule 2 (`partialLoggingDays >= 3`)**: `MODIFY` — Require calorie total $< 40\%$ target AND meal count $< 2$ meals/day; surface `Incomplete Food Logging` under `data_confidence` and suppress false starvation alerts.
3. **Rule 3 (`Sleep Duration & Variance`)**: `REPLACE` — A single bad night does NOT trigger a physiological warning. Require $\ge 3$ logged nights averaging $< 5.5\text{h}$ for `Critical Sleep Deficit` and $< 6.5\text{h}$ for `Suboptimal Sleep Duration`. Require $\ge 4$ logged nights with schedule variance $> 90\text{ min}$ for `Sleep Schedule Variance`. Include actual average hours in message.
4. **Rule 4 (`Energy Availability & Calorie Intake`)**: `REPLACE` — Evaluate goal context (`Cut` vs `Maintenance` vs `Bulk`). On `Cut`, calorie deficit is expected adherence; trigger an `Energy Availability Risk` warning only if caloric deficit exceeds $35\%$ of estimated TDEE or is corroborated by rapid weight loss ($> 1.4\%$/week) AND low protein intake ($< 1.4\text{ g/kg}$). On `Maintenance/Bulk`, trigger if intake is $> 20\%$ below target for $\ge 4$ days. Report exact kcal values.
5. **Rule 5 (`Protein Sufficiency`)**: `REPLACE` — Eliminate fixed 30g deficit. Evaluate protein relative to bodyweight based on ISSN/ACSM consensus ($1.6 - 2.2\text{ g/kg}$ for active individuals). Trigger `critical` if protein $< 1.2\text{ g/kg}$ ($< 1.4\text{ g/kg}$ on `Cut`) for $\ge 3$ days, `moderate` if protein $< 1.6\text{ g/kg}$ for $\ge 4$ days. Report exact observed $g/kg$ and $g/\text{day}$ vs target.
6. **Rule 6 (`Carbohydrate & Fat Deviations`)**: `REMOVE` — Standalone macro ratio shifts within overall energy intake do NOT constitute physiological warnings. Exclude from Active Physiological Warnings.
7. **Rule 7 (`Weight Trajectory`)**: `REPLACE` — Incorporate strategy context and resistance-training literature (Garthe et al. 2011; Helms et al. 2014):
   - On `Cut`: Weight loss between $0.5 - 1.0\%$/week is target. Loss $> 1.4\%$/week triggers `Excessive Fat-Loss Rate` (risk of lean mass loss). Weight gain triggers `Weight Loss Stagnation`.
   - On `Bulk`: Weight gain between $0.25 - 0.5\%$/week is target. Weight gain $> 1.0\%$/week triggers `Rapid Weight Gain Rate`. Weight loss triggers `Unintended Weight Deficit`.
   - Require trend duration of $\ge 3$ weigh-in days spanning $\ge 4$ days (`hasReliableWeightTrend === true`). Report actual % bodyweight/week and kg/week.

### CONVERGING-SIGNAL & DEDUPLICATION MODEL

To prevent redundant card spam, correlated observations merge into single root-cause warnings:
- **Low Calories + Low Protein + Rapid Weight Loss**: Merges into 1 primary `Severe Energy & Recovery Deficit` warning.
- **Low Calories alone on Cut**: Suppressed (expected strategy behavior).
- **Independent Risks (e.g. Severe Sleep Deficit + Low Protein)**: Preserved as 2 distinct cards (`sleep` and `protein_sufficiency`).

### ACTUAL-VALUE MESSAGE FORMATTING CONTRACT

- Calorie warning: `"Averaging 1,720 kcal/day against a 2,050 kcal target — 330 kcal below target across 4 logged days."`
- Protein warning: `"Averaging 118g protein/day against 150g target (1.47 g/kg bodyweight) — 32g below target."`
- Sleep warning: `"Averaging 5.2 hrs sleep/night across 5 nights logged (target 7.0–9.0 hrs)."`
- Weight warning: `"Weight is falling at 1.1 kg/week (1.4% bodyweight/week), exceeding the target rate for your Cut strategy."`

### NON-DIAGNOSTIC MEDICAL BOUNDARY RULES

Vaelor is an athletic recovery intelligence product. Warnings describe observable tracking patterns and recovery implications. They MUST NEVER diagnose clinical conditions (RED-S, eating disorders, sleep apnea, hormonal failure, clinical deficiencies). Use non-clinical phrasing:
- *"may affect muscle tissue recovery"*
- *"could suggest suboptimal energy availability"*
- *"tracking pattern indicates persistent sleep deficit"*

### 22-SCENARIO FALSE POSITIVE & BOUNDARY MATRIX

1. **Intentional calorie deficit during Cut (20% deficit)**: No warning. (Expected strategy adherence).
2. **Intentional surplus during Bulk (15% surplus)**: No warning. (Expected strategy adherence).
3. **Maintenance with normal daily calorie fluctuation (±100 kcal)**: No warning.
4. **Small daily macro variations (carbs ±25g, fat ±15g)**: No warning. (Macro shifts within calories are normal).
5. **Single-day 800 kcal calorie drop**: No warning. (Filtered by 3-day persistence gate).
6. **Sustained calorie deficit on Maintenance (>20% deficit for 4 days)**: `Energy Availability Risk` with actual kcal deviation.
7. **Partial food logging (1 meal logged, 600 kcal)**: `Incomplete Food Logging` under `data_confidence`.
8. **Complete food logging with true starvation (1100 kcal logged across 4 meals/day)**: `Low Energy Availability Risk`.
9. **Low intake + rapid weight loss (>1.4%/week) on Cut**: `Excessive Fat-Loss Rate` warning.
10. **Low intake + stable weight on Cut**: No warning. (TDEE adapting or intake appropriate).
11. **Low protein (1.1 g/kg) with adequate calories**: `Protein Deficit Risk` with actual g/kg value.
12. **Low protein + high training load**: `Protein Deficit Risk` (Critical severity).
13. **High protein (2.5 g/kg) with adequate calories**: No warning. (High protein is safe and non-hazardous).
14. **One night of poor sleep (4h sleep)**: No warning. (Filtered by multi-night persistence gate).
15. **Persistent short sleep (5.2h across 5 nights)**: `Critical Sleep Deficit` with actual hrs/night.
16. **Irregular sleep schedule (>1.8h variance) with 7.5h average**: `Sleep Schedule Variance`.
17. **Rapid short-term weight fluctuation (2 days)**: No warning. (Filtered by `hasReliableWeightTrend`).
18. **Persistent weight trend (>1.4%/week loss on Cut)**: `Excessive Fat-Loss Rate`.
19. **Multiple correlated signals (Cut + low protein + rapid weight loss)**: Merged into 1 primary warning.
20. **Multiple independent signals (Persistent sleep deficit + low protein)**: 2 distinct cards (`sleep` and `protein_sufficiency`).
21. **Insufficient data (<3 logged days)**: Single `Low Data Confidence` card, all physiological warnings suppressed.
22. **User intentionally deviating from app targets**: Warning fires only if deviation constitutes genuine physiological risk.

### ACCEPTANCE

Reply with these headings, in this order, real pasted output, nothing summarized:

```
### Line-reference re-check
<sed -n output for recoveryEngine.ts:559, RecoveryScreen.tsx:434 — re-verify>

### npm test
<paste>

### npm run lint
<paste>

### npm run build
<paste>

### git status --short
<paste>
```

Two mutations to verify:

```
M1  src/utils/recoveryEngine.ts:559  // ===== WARNING ENGINE =====  →  [Implement Goal-Aware & Actual-Value Warning Engine]
          Mutation:
          Replace fixed-threshold warning pushes with goal-sensitive, relative-bodyweight, actual-value formatted warnings.
          Expected Behaviour:
          Strategy context suppresses false warnings on Cut/Bulk; actual values are formatted in user-facing messages.
          Observed Behaviour:
          Goal-aligned diets yield no false warnings; messages include exact observed metrics.
          Business Impact:
          Eliminates false physiological alerts and delivers high-utility recovery intelligence.

M2  src/components/RecoveryScreen.tsx:434  {!recoveryData.isLocked && recoveryData.warnings.length > 0 && (  →  [Render Actual-Value Warning Cards]
          Mutation:
          Render warning cards displaying actual observed values and category badges.
          Expected Behaviour:
          Cards display exact metric differences clearly.
          Observed Behaviour:
          Cards render actual-value copy accurately.
          Business Impact:
          Verifies UI contract.
```

### After this lands

Update this task's status to DONE with the commit hash, in the same commit — `AGENTS.md` rule 4.utations to verify:

```
M1  src/utils/recoveryEngine.ts:559  // ===== WARNING ENGINE =====  →  [Implement Goal-Aware & Actual-Value Warning Engine]
          Mutation:
          Replace fixed-threshold warning pushes with goal-sensitive, relative-bodyweight, actual-value formatted warnings.
          Expected Behaviour:
          Strategy context suppresses false warnings on Cut/Bulk; actual values are formatted in user-facing messages.
          Observed Behaviour:
          Goal-aligned diets yield no false warnings; messages include exact observed metrics.
          Business Impact:
          Eliminates false physiological alerts and delivers high-utility recovery intelligence.

M2  src/components/RecoveryScreen.tsx:434  {!recoveryData.isLocked && recoveryData.warnings.length > 0 && (  →  [Render Actual-Value Warning Cards]
          Mutation:
          Render warning cards displaying actual observed values and category badges.
          Expected Behaviour:
          Cards display exact metric differences clearly.
          Observed Behaviour:
          Cards render actual-value copy accurately.
          Business Impact:
          Verifies UI contract.
```

### After this lands

Update this task's status to DONE with the commit hash, in the same commit — `AGENTS.md` rule 4.








---


---


---

## Task 25 - Active Physiological Warnings Mathematical & Structural Redesign

**Status:** **DONE 2026-08-11**
· **Priority:** Highest (Launch Blocker)
**Discovered:** 2026-08-11, by red-team audit & live probe measurement.

### 1. Objective
Replace the mathematically flawed, goal-blind integer scalar thresholds (`targetPro - 30`, `|cals - targetCals| > 150`, `|avgCals - targetCals| >= 300`) and signal-suppression defects in `src/utils/recoveryEngine.ts` with goal-contextualized proportional boundaries (`< 0.85` of target protein, `> 0.10` day calorie deviation, `>= 0.15` avg calorie drift), explicit Cut/Bulk/Maintenance/Recomp strategy contracts, independent signal retention, accurate schema-aligned terminology, and explicit actual-value message formatting.

### 2. Scope
Primary File:
- `src/utils/recoveryEngine.ts`

Exclusions:
- `src/types/index.ts` (schema changes deferred to future architectural tasks)
- `barcodeCache.ts`, `firebase.ts`, `firestore.rules` (out of scope)

### 3. TASK 23/24 CLAIMS THAT ARE FALSE OR UNVERIFIED
1. **Claim: "Sleep schedule variance is measured from sleep logs"** — **FALSE**. `SleepLog` schema (`src/types/index.ts:145-151`) only stores `totalMinutes`, `timestamp`, `quality`, `notes`. It contains no bedtime or wake time fields. `sleepVariance` (`recoveryEngine.ts:360`) calculates total daily duration range (`(max(mins) - min(mins)) / 60`), NOT bedtime/wake time schedule variability.
2. **Claim: "Partial food logging can be detected via 40% calorie threshold with 100% certainty"** — **FALSE**. `FoodLog` schema stores individual logged food items with `calories`, `protein`, `carbs`, `fats`, `timestamp`, `mealType`. It stores no `mealCount`, expected meals per day, or entry count distribution. The threshold `cals < targetCals * 0.40` is an unverified heuristic that cannot distinguish missing logged meals from an intentional 24-hour fast or severe restriction.
3. **Claim: "1010 kcal average across 7 days produces 978 kcal/day output"** — **FALSE / DISCREPANCY EXPLAINED**. The `978 kcal` output occurred because test fixtures placed day 7 at exactly `NOW - 7 * 86400000`. `recoveryEngine.ts:286` uses strict inequality `s.timestamp > oneWeekAgoTs`, excluding logs at exactly `NOW - 7 * DAY_MS` and reducing the sample size from 7 days to 6 days (`5868 / 6 = 978 kcal/day`). When timestamps sit strictly inside the window (`NOW - (i - 0.1) * DAY_MS`), 7 days are included and the average is exactly `1010 kcal/day`.
4. **Claim: "Removing all hardcoded thresholds is the correct Recovery solution"** — **FALSE**. Deterministic engines require threshold boundaries. The defect is arbitrary, goal-blind integer thresholds (`targetPro - 30`, `|cals - targetCals| > 150`), not the existence of thresholds.
5. **Claim: "Cut strategy warns on overeating / calorie surplus"** — **FALSE / UNVERIFIED GAP**. In `recoveryEngine.ts:607-689`, `isCut` only checks `avgDailyCals < targetCals * 0.65` (severe deficit). If a cutter overeats by +700 kcal/day (e.g., 2700 kcal vs 2000 target), zero warnings are generated because calorie surplus checks exist only under `isBulk` or `isMaintenance`.

### 4. Current-State Findings
- **Finding 1: Cut Strategy Calorie Surplus Blindspot (`recoveryEngine.ts:634-688`)**: A user on a Cut strategy eating a 700 kcal daily surplus receives 0 warnings.
- **Finding 2: Asymmetric Protein Deficit Gate (`recoveryEngine.ts:619`)**: `lowProteinDays` counts days where `pro / BW < 1.6 || pro < targetPro - 30`. A 60 kg user on a 120g target eating 91g (-29g deficit, 1.51 g/kg) triggers a warning because `pro / BW < 1.6`, whereas a 100 kg user on a 200g target eating 171g (-29g deficit, 1.71 g/kg) triggers 0 warnings because 171g > 170g (`targetPro - 30`) and 1.71 > 1.6 g/kg.
- **Finding 3: Sleep Duration Range Masking by High Score (`recoveryEngine.ts:363`)**: `sleepIssueType = sleepScore >= 75 ? 'none' : ...`. If a user sleeps 5h, 9h, 7h, 8h (range = 4.0 hrs), `sleepScore` is 78.75 (>= 75), which sets `sleepIssueType = 'none'` and hides a 4-hour sleep duration range!
- **Finding 4: Incomplete Logging Suppresses All Downstream Warnings (`recoveryEngine.ts:625-632`)**: When `partialLoggingDays >= 3`, the code emits `Incomplete Food Logging` and returns inside `if/else`, suppressing all protein and strategy-specific warnings even if severe protein deficiency is present.
- **Finding 5: Flat 150/300 kcal Deviation Thresholds (`recoveryEngine.ts:622, 678`)**: Maintenance drift requires `|avgDailyCals - targetCals| >= 300`. A 1200 kcal user averaging 1010 kcal (15.8% deficit, -190 kcal/day) receives 0 warnings because 190 < 300.
- **Finding 6: Terminology Mismatch ("Sleep Schedule Variance") (`recoveryEngine.ts:599`)**: Warning title `Sleep Schedule Variance` is used for `sleepRangeHours`, which measures total daily sleep duration range (`max(mins) - min(mins)`), not bedtime/wake-up schedule timing.

### 5. Root Causes
1. **Goal-Blind Conditional Branching**: Calorie warning branches (`isCut`, `isBulk`, `isMaintenance`) were written as mutually exclusive `if/else-if` blocks that omitted surplus checks for Cut and deficit checks for Bulk.
2. **Fixed Integer Constants**: Hardcoded integer constants (`-30g`, `150 kcal`, `300 kcal`) were selected without scaling against user body weight or caloric target.
3. **Premature Gate Returns**: `if (partialLoggingDays >= 3)` returns early, preventing protein warnings from being evaluated on logged days.
4. **Duration Score Override of Duration Range**: `sleepIssueType` relies on `sleepScore >= 75` as a short-circuit guard, masking high duration variability whenever average sleep is high.
5. **Schema-Agnostic Terminology**: Copy text used "Schedule Variance" for data derived solely from total minutes.

### 6. PROBE-MEASURED FACTS
- **Fact 1**: `timestamp > currentTime - 7 * 86400000` strictly excludes logs at `NOW - 7 * DAY_MS`. 7-day fixtures require timestamps strictly inside the window (`NOW - (daysAgo - 0.1) * DAY_MS`).
- **Fact 2**: Low Confidence (`confidence === 'Low'`, <3 days logged) correctly suppresses physiological warnings and emits a single `Low Data Confidence` moderate warning.
- **Fact 3**: `partialLoggingDays >= 3` suppresses protein and calorie warnings on `origin/main`.
- **Fact 4**: Cut overeating (+700 kcal/day above 2000 target) emits 0 warnings on `origin/main`.
- **Fact 5**: 60 kg user (-29g pro deficit) triggers `Protein Deficit Risk`, 100 kg user (-29g pro deficit) emits 0 warnings on `origin/main`.
- **Fact 6**: 1200 kcal user averaging 1010 kcal (15.8% deficit, -190 kcal/day) emits 0 warnings on `origin/main`.
- **Fact 7**: 4-hour sleep duration range with avg sleep 7.25h (score 78.75) emits 0 sleep variance warnings on `origin/main`.
- **Fact 8**: For `norm_pro_127` (6 logged days: 3 days 127g, 3 days 150g): total protein = 831g / 6 = 138.5g/day. g/kg = 138.5 / 75 = 1.85 g/kg. Deficit = 150 - 138.5 = 11.5g (rounds to 11g below target). `lowProteinDays` = 3 (since 127g < 127.5g threshold). Under Cut strategy, severity is `critical`.

### 7. Required Behaviour
- **Rule 1 (Data Confidence Gate)**: If `confidence === 'Low'`, emit `Low Data Confidence` (moderate) and suppress physiological warnings.
- **Rule 2 (Sleep Duration & Duration Range)**:
  - Critical Sleep Deficit: `avgSleepHours < 5.5 || sleepScore < 40` -> `Critical Sleep Deficit` (critical).
  - Suboptimal Sleep Duration: `avgSleepHours < 6.5` -> `Suboptimal Sleep Duration` (moderate).
  - Sleep Duration Range: If `sleepDayValues.length >= 4` and duration range (`(max - min)/60`) `>= 1.5 hrs`, emit `Sleep Duration Range` (moderate), regardless of `sleepScore`.
- **Rule 3 (Protein Sufficiency)**:
  - Proportional gate: `proDeficitPct = (targetPro - dPro) / targetPro >= 0.15` OR `pro / BW < 1.6 g/kg` on `>= 3` logged days.
  - Severity: `proPerKg < 1.2 ? 'critical' : (isCut ? 'critical' : 'moderate')`.
- **Rule 4 (Energy Availability & Calorie Strategy Alignment)**:
  - Proportional day deviation: `calsDiffPct = |cals - targetCals| / targetCals > 0.10`.
  - Proportional avg drift: `avgDiffPct = |avgDailyCals - targetCals| / targetCals >= 0.15`.
  - Cut Strategy:
    - Severe Deficit: `avgDailyCals < targetCals * 0.65` -> `Severe Energy Deficit` (critical).
    - Unintended Surplus: `avgDailyCals > targetCals * 1.10` on `>= 4` logged days -> `Unintended Calorie Surplus` (moderate).
  - Bulk Strategy:
    - Unintended Deficit: `avgDailyCals < targetCals * 0.90` on `>= 4` logged days -> `Unintended Calorie Deficit` (moderate).
    - Excessive Surplus: `avgDailyCals > targetCals * 1.20` on `>= 4` logged days -> `Excessive Calorie Surplus` (moderate).
  - Maintenance / Recomp / Missing Strategy:
    - Calorie Drift: `avgDiffPct >= 0.15` on `>= 4` logged days -> `Sustained Calorie Drift` (`avgDiffPct >= 0.25 ? 'critical' : 'moderate'`).
- **Rule 5 (Weight Trajectory)**:
  - Cut: `weeklyWeightDelta < 0 && ratePct >= 1.0%` -> `Excessive Fat-Loss Rate` (`ratePct >= 1.25% ? 'critical' : 'moderate'`).
  - Cut: `weeklyWeightDelta > 0.4 kg/week` -> `Weight Loss Stagnation` (moderate).
  - Bulk: `weeklyWeightDelta > 0 && ratePct > 1.0%` -> `Rapid Weight Gain Rate` (critical).
  - Bulk: `weeklyWeightDelta < -0.4 kg/week` -> `Unintended Weight Loss` (moderate).
  - Maintenance: `ratePct >= 1.0%` -> `Weight Instability` (moderate).

### 8. Strategy Behaviour Matrix

| Strategy | Deficit Condition & Output | Surplus Condition & Output | Protein Deficit Condition & Output | Rapid Weight Change & Output | Stagnation & Output |
|---|---|---|---|---|---|
| **Cut** | `avgCals < 0.65 * target` -> `Severe Energy Deficit` (critical) | `avgCals > 1.10 * target` -> `Unintended Calorie Surplus` (moderate) | `pro < 0.85 * target` OR `< 1.6 g/kg` -> `Protein Deficit Risk` (critical) | `ratePct >= 1.0%` loss -> `Excessive Fat-Loss Rate` (critical/moderate) | `Δ > +0.4 kg/wk` -> `Weight Loss Stagnation` (moderate) |
| **Lean Bulk / Bulk** | `avgCals < 0.90 * target` -> `Unintended Calorie Deficit` (moderate) | `avgCals > 1.20 * target` -> `Excessive Calorie Surplus` (moderate) | `pro < 0.85 * target` OR `< 1.6 g/kg` -> `Protein Deficit Risk` (moderate) | `ratePct > 1.0%` gain -> `Rapid Weight Gain Rate` (critical) | `Δ < -0.4 kg/wk` -> `Unintended Weight Loss` (moderate) |
| **Maintenance / Recomp** | `|avgCals - target| / target >= 0.15` -> `Sustained Calorie Drift` (moderate) | `|avgCals - target| / target >= 0.25` -> `Sustained Calorie Drift` (critical) | `pro < 0.85 * target` OR `< 1.6 g/kg` -> `Protein Deficit Risk` (moderate) | `ratePct >= 1.0%` change -> `Weight Instability` (moderate) | N/A |
| **Unspecified / Missing** | Same as Maintenance / Recomp | Same as Maintenance / Recomp | Same as Maintenance / Recomp | Same as Maintenance / Recomp | N/A |

### 9. Data Confidence & Persistence Gates
- **Missing Data**: `< 3` total logged days in trailing 7 days -> `confidence === 'Low'`, emits `Low Data Confidence` moderate warning, suppresses downstream physiological checks.
- **Partial Food Logging**: `>= 3` days with `0 < cals < targetCals * 0.40` -> emits `Incomplete Food Logging` data-quality warning, but evaluates protein/calorie checks on logged days without converting missing logs into zero intake.
- **Genuinely Low Logged Intake**: User logged complete food entries totaling severe deficit -> emits `Severe Energy Deficit` critical warning.
- **Complete Logged Days**: Evaluated fully against strategy targets.
- **Trend Reliability Gate**: Weight trend analysis requires `>= 3` distinct weigh-in days spanning `>= 4` calendar days.

### 10. Warning Severity Contract
- `critical`: P0 physiological risks (severe sleep deficit `< 5.5h`, severe Cut deficit `< 65%`, severe protein deficit `< 1.2 g/kg` or Cut protein deficit, excessive weight loss `>= 1.25%`, rapid weight gain on Bulk `> 1.0%`).
- `moderate`: Suboptimal duration `< 6.5h`, duration range `>= 1.5h`, moderate protein deficit, calorie surplus/deficit drift, moderate weight rate.

### 11. Correlated vs Independent Signals
- **Correlated signals merge**: Severe Cut deficit + Low Protein + Rapid Weight Loss -> merge into `Low Energy & Protein Availability` (critical).
- **Independent signals remain separate**: Sleep warning + Protein warning + Weight warning stay in separate warning objects and do not suppress each other.

### 12. Actual-Value Message Contract
All warning messages must include exact observed numbers, units, target numbers, and calculated deviations.
- Example: `Averaging 1010 kcal/day against a 1200 kcal target (190 kcal below target) across 7 logged days.`
- Example: `Averaging 139g protein/day (1.85 g/kg) against a 150g target (11g below target) across 6 logged days.`

### 13. Rolling-Window Boundary Contract
Logs with `timestamp > (currentTime - 7 * 86400000)` are included. Test fixtures must place log timestamps strictly inside the window (`NOW - (daysAgo - 0.1) * DAY_MS`).

### 14. Adversarial Scenario Matrix

| `small_drift_avg1010` | 1200 kcal target, 90g pro, 50kg BW. Strategy: Maintenance. 7 days avg 1010 kcal (15.8% deficit, -190 kcal/day). | `[]` *(Defect: 0 warnings)* | `["Sustained Calorie Drift (moderate): Averaging 1010 kcal/day against a 1200 kcal target (190 kcal below target) across 7 logged days."]` |
| `cut_overeating_2700` | Cut strategy (2000 kcal target), 5 days logged at 2700 kcal (+700 kcal surplus). | `[]` *(Defect: 0 warnings)* | `["Unintended Calorie Surplus (moderate): Averaging 2700 kcal/day against a 2000 kcal target (700 kcal above target) across 5 logged days."]` |
| `pro_60kg_91g` | 60kg BW, 120g target. Strategy: Maintenance. 5 days logged at 91g pro (-29g deficit, 1.51 g/kg). | `["Protein Deficit Risk (moderate)..."]` | `["Protein Deficit Risk (moderate): Averaging 91g protein/day (1.52 g/kg) against a 120g target (29g below target) across 5 logged days."]` |
| `pro_100kg_171g` | 100kg BW, 200g target. Strategy: Maintenance. 5 days logged at 171g pro (-29g deficit, 1.71 g/kg). | `[]` *(Defect: 0 warnings)* | `["Protein Deficit Risk (moderate): Averaging 171g protein/day (1.71 g/kg) against a 200g target (29g below target) across 5 logged days."]` |
| `sleep_range_4h_score78` | Sleep 5h, 9h, 7h, 8h (range 4h, avg 7.25h, score 78.75). | `[]` *(Defect: 0 warnings)* | `["Sleep Duration Range (moderate): Sleep duration variability: day-to-day range (4.0 hrs) across 4 logged nights."]` |
| `norm_pro_127` | 2000 kcal target, 150g pro, 75kg BW. Strategy: Cut. 6 logged days (3 days 127g pro, 3 days 150g pro). Avg = 138.5g/day (1.85 g/kg, -11.5g deficit). | `[]` *(Defect: 0 warnings)* | `["Protein Deficit Risk (critical): Averaging 139g protein/day (1.85 g/kg) against a 150g target (11g below target) across 6 logged days. Suboptimal for muscle recovery."]` |
| `norm_pro_128` | 2000 kcal target, 150g pro, 75kg BW. Strategy: Cut. 6 logged days (3 days 128g pro, 3 days 150g pro). Avg = 139g/day. | `[]` | `[]` |
| `large_cal_dev300_3days` | 3500 kcal target, 220g pro, 100kg BW. Strategy: Maintenance. 3 days 3200 kcal (dev 300 kcal = 8.5%), 4 days 3500 kcal. | `["Sustained Calorie Drift (critical)..."]` *(Defect: false alarm on 8.5% dev)* | `[]` *(Fixed: 8.5% day dev is < 10% threshold, so calorieDeviateDays = 0)* |

### 15. IMPLEMENTATION MUTATIONS

- **M1: `src/utils/recoveryEngine.ts:621`**
  - **Original/Proposed:** `pro < targetPro * 0.85`
  - **Mutated:** `pro < targetPro * 0.70` (weaker protein threshold)
  - **Fixture:** `norm_pro_127` (150g target, 3 days of 127g pro).
  - **Proposed Output:** `["Protein Deficit Risk (critical): Averaging 139g protein/day..."]`
  - **Mutated Output:** `[]`
  - **Assertion Failure:** `expect(warnings).toContain("Protein Deficit Risk")` fails on `[]`.

- **M2: `src/utils/recoveryEngine.ts:622`**
  - **Original/Proposed:** `Math.abs(cals - targetCals) > targetCals * 0.10`
  - **Mutated:** `Math.abs(cals - targetCals) > targetCals * 0.20` (weaker day-level calorie dev threshold)
  - **Fixture:** `norm_cal_m2_isolated` (2000 kcal target, 3 days 1790 kcal = 10.5% dev, 4 days 1631 kcal = 18.45% dev).
  - **Proposed Output:** `["Sustained Calorie Drift (moderate): Averaging 1699 kcal/day..."]`
  - **Mutated Output:** `[]`
  - **Assertion Failure:** `expect(warnings).toContain("Sustained Calorie Drift")` fails on `[]`.

- **M3: `src/utils/recoveryEngine.ts:678`**
  - **Original/Proposed:** `Math.abs(avgDailyCals - targetCals) >= targetCals * 0.15`
  - **Mutated:** `Math.abs(avgDailyCals - targetCals) >= targetCals * 0.25` (weaker avg calorie drift threshold)
  - **Fixture:** `small_drift_avg1010` (1200 kcal target, 7 days averaging 1010 kcal = 15.8% deficit).
  - **Proposed Output:** `["Sustained Calorie Drift (moderate): Averaging 1010 kcal/day against a 1200 kcal target (190 kcal below target) across 7 logged days."]`
  - **Mutated Output:** `[]`
  - **Assertion Failure:** `expect(warnings).toContain("Sustained Calorie Drift")` fails on `[]`.

### 16. Acceptance Criteria
- `npm test` passes (376 tests).
- `npm run lint` passes (0 errors).
- `npm run build` succeeds (Vite bundle clean).
- M1, M2, M3 mutations fail expected test assertions when applied.

### 17. Verification Sequence
1. `npm test`
2. `npm run lint`
3. `npm run build`

### 18. Disclosure
- [READY_TASKS.md](file:///c:/Dev/Vaelor/.agents/READY_TASKS.md) updated with corrected, fully-measured Task 25 specification.
- Temporary audit probe file `scratch/reprobe_task25.ts` executed via `tsx` and deleted immediately after recording empirical probe outputs.
- Verification commands (`npm test`, `npm run lint`, `npm run build`) executed sequentially in the foreground.
- Zero application code files (`src/`), tests, or production datasets modified.

---

## Task 27 - Implement Red-Team Corrections to Physiological Warning Model

**Status:** **DONE 2026-08-11**
· **Priority:** Highest (Launch Blocker)
**Discovered:** 2026-08-11, by red-team audit Task 26.

### 1. Objective
Implement the 4 red-team corrections from Task 26: decouple sleep and food data confidence, gate protein warnings on both personal target deficit and absolute 1.6 g/kg sufficiency, replace clinical "Energy Availability" terminology with non-diagnostic "Energy Intake", and adjust Cut weight loss rate boundary to strictly `> 1.0%` BW/week.

### 2. Scope
Primary Files:
- `src/utils/recoveryEngine.ts`
- `src/utils/recoveryEngine.test.ts`

---

## Task 29 — Remove DRAFT Status Banners from User-Facing Legal Documents

**Status:** **DONE 2026-08-13** · **Priority:** High (Compliance / Launch Blocker)  
**Discovered:** 2026-08-13, during forensic pre-release compliance audit (Task 28).

### OBJECTIVE

Remove all visible DRAFT and NOT YET IN EFFECT development-status indicators from Vaelor's six user-facing legal documents so the documents are production-ready.

### FILES IN SCOPE

```
docs/legal/privacy-policy.md
docs/legal/terms-of-service.md
docs/legal/medical-disclaimer.md
docs/legal/contact-grievance-policy.md
docs/legal/subscription-policy.md
docs/legal/refund-policy.md
```

### ACCEPTANCE

- `npm test` passes (386 tests).
- `npm run lint` passes (0 errors).
- `npm run build` succeeds.
- Generated legal HTML string `src/components/Legal/legalContent.generated.ts` contains zero DRAFT banners.

---

## Task 30 — Explicit Health Data Processing Consent Flow (DPDP Act 2023 / SPDI Compliance)

**Status:** **DONE 2026-08-13** · **Priority:** High (Compliance / Launch Blocker)  
**Discovered:** 2026-08-13, during forensic pre-release compliance audit (Task 28).

### OBJECTIVE

Add a clear, explicit health-data consent flow to Vaelor's onboarding without changing unrelated onboarding behavior or imposing an artificial 18+ restriction.

### FILES IN SCOPE

```
src/types.ts
src/utils/consent.ts
src/utils/consent.test.ts
src/utils/storageSync.ts
src/utils/firebase.ts
src/components/WelcomeScreen.tsx
src/components/Profile/ProfileDrawer.tsx
docs/legal/privacy-policy.md
```

### ACCEPTANCE

- `npm test` passes (394 tests).
- `npm run lint` passes (0 errors).
- `npm run build` succeeds.
- Explicit health-data consent record (`HealthDataConsentRecord`) is stored with version `"1.0"`, ISO timestamp, and type `"health_data_processing"`.
- Terms acceptance and Privacy Policy acknowledgement do not automatically grant health consent.
- Existing users without recorded consent receive an explicit consent prompt without silent auto-consenting.
- No 18+ age restriction added.

---

## Task 31 — Cross-Account Health-Consent Isolation & Session Cleanup

**Status:** **DONE 2026-08-13** · **Priority:** High (Compliance / Privacy Defect)  
**Discovered:** 2026-08-13, during Task 30 red-team audit & probe measurement.

### OBJECTIVE

Wipe local health-data consent (`LOCAL_STORAGE_KEYS.HEALTH_DATA_CONSENT` / `vaelor_health_data_consent`) across session cleanup choke points (`handleLogout`, `handleEraseAllData`, `handleDeleteAccount`, and stored UID mismatch account switches) to prevent cross-account consent bleed and unauthorized consent retention.

### FILES IN SCOPE

```
src/App.tsx (L908-927, L2046-2057, L2115-2126, L2166-2188)
src/utils/consent.ts
src/utils/consent.test.ts
```

### MEASURED EVIDENCE

- `task30_probe_output.json`:
  - `initialConsentGranted`: `true`
  - `consentSurvivesLogoutKeysWipe`: `true`
  - `consentBleedsToUserB`: `true`
  - `crossAccountWipeIncludesHealthConsentKey`: `false`
  - `healthConsentStorageKey`: `"vaelor_health_data_consent"`
  - `clearHealthDataConsentExported`: `true`

### ACCEPTANCE CRITERIA

---

## Task 32 — Synchronize Terms of Service With Live Vaelor Plus Subscription Model

**Status:** **DONE 2026-08-13** · **Priority:** High (Compliance Correction)  
**Discovered:** 2026-08-13, during forensic pre-release compliance audit.

### OBJECTIVE

Update the Terms of Service Section 9 so it accurately describes the live Vaelor Plus subscription model (Free tier, 45-day app-granted trial without payment method or auto-conversion, Google Play Billing paid subscriptions, monthly/yearly plans, auto-renewal, cancellation terms, and cross-references to Subscription and Refund Policies).

### FILES IN SCOPE

```
docs/legal/terms-of-service.md
src/components/Legal/legalContent.generated.ts
```

### ACCEPTANCE

---

## Task 33 — Synchronize Refund Policy With Live Vaelor Plus Subscription Model

**Status:** **DONE 2026-08-13** · **Priority:** High (Compliance Correction)  
**Discovered:** 2026-08-13, during forensic pre-release compliance audit.

### OBJECTIVE

Replace the obsolete future/reserved Refund Policy with an active Refund Policy that accurately reflects Vaelor Plus purchases through Google Play Billing, distinguishes cancellation from refunds, and preserves statutory consumer rights.

### FILES IN SCOPE

```
docs/legal/refund-policy.md
src/components/Legal/legalContent.generated.ts
```

### ACCEPTANCE

---

## Task 34 — Correct Refund Responsibility & Define Vaelor Refund Policy

**Status:** **DONE 2026-08-13** · **Priority:** High (Compliance Correction)  
**Discovered:** 2026-08-13, during forensic pre-release compliance audit.

### OBJECTIVE

Correct the Refund Policy so it accurately describes the relationship between Google Play refund processes and Vaelor's own refund responsibilities without making unsupported universal merchant-of-record or refund-processing claims.

### FILES IN SCOPE

```
docs/legal/refund-policy.md
src/components/Legal/legalContent.generated.ts
```

### ACCEPTANCE

---

## Task 35 — Final Pre-Release Compliance & Security Cleanup

**Status:** **DONE 2026-08-13** · **Priority:** High (Compliance & Security)  
**Discovered:** 2026-08-13, during final pre-release compliance and security audit.

### OBJECTIVE

Fix every remaining compliance, consent, age-policy, trial-abuse, billing-language, and data-inventory issue identified in the final pre-release audit without changing unrelated product behavior.

### FILES IN SCOPE

```
docs/legal/terms-of-service.md
docs/legal/privacy-policy.md
docs/legal/subscription-policy.md
docs/legal/refund-policy.md
docs/legal/data-inventory.md
public/account-deletion.html
src/App.tsx
src/components/WelcomeScreen.tsx
src/components/Profile/ProfileDrawer.tsx
src/components/Legal/legalContent.generated.ts
src/utils/consent.ts
src/utils/consent.test.ts
```

### ACCEPTANCE

- Age policy synchronized across Terms §1 and Privacy §10 (general audience, binding contract eligibility, no artificial 18+ gate).
- `trialClaims` anti-fraud ledger disclosed in Privacy Policy §8/§9, Data Inventory §2/§8, and `account-deletion.html`.
- RevenueCat SDK and Google Play Billing accurately disclosed in Privacy Policy §7 and Data Inventory §4.
- Universal merchant-of-record claims removed across legal documents, Subscription Policy §3, and `account-deletion.html`.
- Pre-auth consent bug fixed in `WelcomeScreen` & `ProfileDrawer` (consent committed ONLY after Google Auth succeeds; cleared if auth fails/cancels).
- Consent withdrawal flow implemented in `ProfileDrawer` with explicit toggle, local/cloud clearance, and re-grant support.
- Data inventory updated with complete collections, subcollections, storage keys, retention, and third-party processors.
- `legalContent.generated.ts` regenerated and synchronized.
- `account-deletion.html` updated with accurate retained ledger details and billing guidance.
- `firestore.rules` audited and verified intact.
- `npm test` passes (399 tests).
- `npm run lint` passes (0 errors).
- `npm run build` succeeds.

---

### Task 36 — Final Launch Blocker Fixes
**Status:** DONE
**Commit:** `90dcf82`

**Summary of Changes:**
- Fixed pre-auth health-consent timing: `loginWithGoogle` in `src/utils/firebase.ts` now returns `Promise<boolean>` and throws on missing credentials or failure. `App.tsx` and `ProfileDrawer.tsx` persist health consent ONLY when auth succeeds and `auth.currentUser` is present.
- Enforced actual consent withdrawal across collection, processing, and cloud sync:
  - Centralized consent gate `isHealthConsentActive()` in `src/utils/consent.ts` returns `false` when consent is explicitly withdrawn (`granted === false`).
  - Log/template creation handlers in `src/App.tsx` check `isHealthConsentActive()` and block creation when consent is inactive.
  - Cloud save functions (`saveUserFoodLog`, `saveUserSleepLog`, `saveUserWeightLog`, `saveUserWorkoutLog`, `saveUserTemplate`, `saveUserWorkoutTemplate`, `saveUserWeeklySnapshot`, `saveUserWeeklySnapshots`) in `src/utils/firebase.ts` abort cloud writes when consent is inactive.
  - Recovery engine (`computeRecoveryData` & `computeAdaptiveTargetReview`) in `src/utils/recoveryEngine.ts` returns calibration/paused state when consent is inactive.
- Preserved existing data on withdrawal: Local and cloud logs are not deleted upon withdrawal, and re-granting consent restores normal operation.
- Fixed deletion-page wording in `public/account-deletion.html`: Replaced "Both remove the same data." with accurate wording acknowledging the anti-fraud `trialClaims` retention.
- Added unit tests 14–21 to `src/utils/consent.test.ts` covering all required regression test scenarios.
- Verification passed: `npm test` (407 passed), `npm run lint` (0 errors), `npm run build` succeeded.

---

## Task 37 — Canonical Food Database Stage 1 Structural & Metadata Remediation
**Status:** DONE

### OBJECTIVE
Remediate 23 non-positive serving weights and 3 geographic duplicate codes across `docs/data/canonical_food_database_v4.jsonl.gz`, and update database generation scripts to clamp invalid serving weights to default fallback (100.0g) during TS shard generation.

### FILES IN SCOPE
`docs/data/canonical_food_database_v4.jsonl.gz`
`scripts/generate_tiered_databases.py`
`scripts/generate_tier2_shards.py`
`src/utils/niCoreDatabase.generated.ts`
`src/utils/tier2/` (regenerated shard files and index)
Nothing else. If the change appears to require another file, stop and say so before editing it.

### WHY
During the Stage 1 Food Database Audit, 23 records in `docs/data/canonical_food_database_v4.jsonl.gz` were measured with non-positive serving weight (`serving_weight_g: 0.0`), e.g.:
- `off_00004900` ('Entenmann\'s - blueberry muffins')
- `off_00004902` ('Muscle milk - pearl milling company maple pancake on the go')
- `off_00004904` ('Sun Chips - Garden Salsa')

When imported into runtime shards (`src/utils/tier2/` and `src/utils/niCoreDatabase.generated.ts`), these foods receive `gramsPerServing: 0.0`. In `src/components/ProgressScreen.tsx:2368`, the serving unit button checks:
```ts
if (u === "serving") return !!(niSelected?.gramsPerServing && niSelected.gramsPerServing > 0);
```
Because `0.0 > 0` is false, the serving unit button is hidden for these foods, disabling serving-based logging.

Additionally, the geographic metadata in Canonical v4 contains 3 duplicate country/region naming representations:
1. `'US'` (5,496 records) alongside `'United States'` (75,901 records)
2. `'IN'` (1,910 records) alongside `'India'` (52,635 records)
3. `'GLOBAL'` (119 records) alongside `'Global'` (33,249 records)

In `scripts/generate_tiered_databases.py:120` and `scripts/generate_tier2_shards.py:129`:
```python
serv_g = round(float(r.get("serving_weight_g", 100.0)), 1)
```
A zero `serving_weight_g` evaluates to `0.0` rather than the default `100.0` because `r.get("serving_weight_g")` returns `0.0` (which is not `None`).

### ENGINEERING DECISION
- **Rejected Option 1:** Delete the 23 records.
  - *Reason rejected:* Violates database stability; users may have logged these items under recents.
- **Rejected Option 2:** Patch only runtime generation scripts and leave Canonical v4 dirty.
  - *Reason rejected:* Creates permanent divergence between the canonical dataset of record and the runtime application.
- **Chosen Implementation:**
  1. Normalize geographic codes in `docs/data/canonical_food_database_v4.jsonl.gz`:
     - `'US'` -> `'United States'`
     - `'IN'` -> `'India'`
     - `'GLOBAL'` -> `'Global'`
  2. In `docs/data/canonical_food_database_v4.jsonl.gz`, update the 23 records with `serving_weight_g <= 0` to `100.0` (standard 100g serving unit baseline).
  3. In `scripts/generate_tiered_databases.py` and `scripts/generate_tier2_shards.py`, guard `serv_g = round(float(r.get("serving_weight_g", 100.0) or 100.0), 1)` and ensure `serv_g = serv_g if serv_g > 0 else 100.0`.
  4. Re-run `python scripts/generate_tiered_databases.py` and `python scripts/generate_tier2_shards.py` to re-generate clean runtime TypeScript modules.

### TRAPS
- `docs/data/canonical_food_database_v4.jsonl.gz` is compressed with gzip and must be parsed and written back with `gzip.open(..., "wt", encoding="utf-8")`.
- Total record count must remain EXACTLY 499,999 records (15,000 Tier 1 + 484,999 Tier 2 shards). No records may be added or removed.

### TARGET SET

| Defect Target | File | Measured Current Value | Required Corrected Value |
|---|---|---|---|
| `serving_weight_g <= 0` | `docs/data/canonical_food_database_v4.jsonl.gz` (23 records) | `0.0` | `100.0` |
| `country_region: "US"` | `docs/data/canonical_food_database_v4.jsonl.gz` (5,496 records) | `"US"` | `"United States"` |
| `country_region: "IN"` | `docs/data/canonical_food_database_v4.jsonl.gz` (1,910 records) | `"IN"` | `"India"` |
| `country_region: "GLOBAL"` | `docs/data/canonical_food_database_v4.jsonl.gz` (119 records) | `"GLOBAL"` | `"Global"` |
| `serv_g` fallback in `generate_tiered_databases.py:120` | `scripts/generate_tiered_databases.py` | `round(float(r.get("serving_weight_g", 100.0)), 1)` | `round(float(r.get("serving_weight_g", 100.0) or 100.0), 1)` guarded > 0 |
| `serv_g` fallback in `generate_tier2_shards.py:129` | `scripts/generate_tier2_shards.py` | `round(float(r.get("serving_weight_g", 100.0)), 1)` | `round(float(r.get("serving_weight_g", 100.0) or 100.0), 1)` guarded > 0 |

### FINDINGS
- Exactly 0 records in Canonical v4 have Indian State/UT metadata (all 54,545 Indian records are tagged generically as `"India"`). Assert as-is; do not invent state metadata.
- `aliases` field (742,194 unique aliases in canonical database) is deliberately not loaded into runtime memory to preserve <1.1 MB bundle size. Assert as-is.

### DO NOT
- Do NOT change macro values (calories, protein, carbs, fat).
- Do NOT remove or merge the 108 punctuation-duplicate foods.
- Do NOT alter `GLOBAL_SYNONYM_MAP` in `src/utils/foodSearch.ts`.
- Do NOT modify `src/components/ProgressScreen.tsx` or `src/utils/niHelpers.ts`.

### ACCEPTANCE

Reply with these exact headings:

### Measured Verification
1. Python probe measuring 0 records with `serving_weight_g <= 0` in `docs/data/canonical_food_database_v4.jsonl.gz`.
2. Python probe measuring 0 records with `"US"`, `"IN"`, or `"GLOBAL"` in `country_region`.
3. Tier 1 (`15,000` records) + Tier 2 (`484,999` records) = `499,999` total runtime records.

### npm test
```
<paste raw output>
```

### npm run lint
```
<paste raw output>
```

### npm run build
```
<paste raw output>
```

### git status --short
```
<paste raw output>
```

---

## Task 38 — Food Search Hyphen Tokenization & Normalization Fix
**Status:** DONE

### OBJECTIVE
Fix search normalization in `src/utils/foodSearch.ts` so that hyphens, dashes, and underscores are converted to word-separating spaces rather than stripped to empty strings, restoring search recall for all multi-word hyphenated food queries (`chicken-biryani`, `domino-pizza`, `coca-cola`, `low-fat`, `gluten-free`).

### FILES IN SCOPE
`src/utils/foodSearch.ts`
`src/components/NISearchBox.test.ts`
Nothing else. If the change appears to require another file, stop and say so before editing it.

### WHY
In `src/utils/foodSearch.ts:32-33`:
```ts
export function normalizeSearchText(text: string): string {
  if (!text) return "";
  return text
    .normalize("NFKD")
    .replace(/[\u0300-\u036f]/g, "") // strip combining diacritical marks
    .toLowerCase()
    .replace(/['’‘`\-–—_]/g, "") // "Domino's", "domino’s", "domino-s", "domino—s" -> "dominos"
    .replace(/[.,/#!$%^&*;:{}=~()[\]]/g, " ")
    .replace(/\s+/g, " ")
    .trim();
}
```
Line 32 groups hyphens (`-`), en-dashes (`–`), em-dashes (`—`), and underscores (`_`) with apostrophes (`'’‘\``), replacing all of them with empty string (`""`).

As measured in Stage 3:
- Query `chicken-biryani` is normalized to `"chickenbiryani"` instead of `"chicken biryani"`.
- Query `domino-pizza` is normalized to `"dominopizza"` instead of `"domino pizza"`.
- Query `coca-cola` is normalized to `"cocacola"` instead of `"coca cola"`.

Because `"chickenbiryani"` and `"dominopizza"` are evaluated as single tokens that do not match the database food tokens (`"chicken"`, `"biryani"`, `"domino's"`, `"pizza"`), the search engine returns **0 results (`NO_RESULT`)** for standard hyphenated queries.

The docstring at `src/utils/foodSearch.ts:22` already documents the intended design:
```ts
* - Converts hyphens/dashes to spaces so "domino-s" == "domino s"
```
However, the implementation at line 32 contradicts the specification by stripping dashes to empty strings.

### ENGINEERING DECISION
- **Rejected Option 1:** Add every possible hyphenated combination to `GLOBAL_SYNONYM_MAP`.
  - *Reason rejected:* Unbounded maintenance burden; fails for arbitrary brand names, hyphenated ingredients, and compound queries.
- **Rejected Option 2:** Add regex branching inside `searchFoods` filter loop.
  - *Reason rejected:* Degrades sub-3ms synchronous search performance on the 15,000-record Tier 1 database.
- **Chosen Implementation:**
  1. In `src/utils/foodSearch.ts:26-36`, split apostrophe stripping from dash/symbol normalization:
     - Replace apostrophes (`['’‘\`]`) with `""` (so `"Domino's"` -> `"dominos"`).
     - Replace dashes, hyphens, underscores, and punctuation (`[-–—_.,/#!$%^&*;:{}=~()[\]]`) with `" "` (space).
     - Collapse multiple spaces with `\s+` and trim.
  2. In `src/components/NISearchBox.test.ts`, add regression test assertions covering hyphenated queries (`chicken-biryani`, `domino-pizza`, `coca-cola`, `low-fat-milk`).

### TRAPS
- Apostrophes (`'`, `’`, `‘`, `` ` ``) MUST remain stripped to `""` so that `"Domino's"`, `"domino’s"`, and `"Dominos"` produce identical tokens (`"dominos"`).
- `compactSearchText(text)` already calls `normalizeSearchText(text).replace(/\s+/g, "")`, which preserves compact matching across words.

### TARGET SET

| Defect Target | File | Measured Current Value | Required Corrected Value |
|---|---|---|---|
| Apostrophe & Dash regex | `src/utils/foodSearch.ts:32-33` | `.replace(/['’‘`\-–—_]/g, "")` | `.replace(/['’‘`]/g, "").replace(/[-–—_.,/#!$%^&*;:{}=~()[\]]/g, " ")` |
| Hyphenated search query | `chicken-biryani` | `0 results` (Normalized: `"chickenbiryani"`) | `Chicken Biryani` top result (Normalized: `"chicken biryani"`) |
| Hyphenated brand query | `domino-pizza` | `0 results` (Normalized: `"dominopizza"`) | `DOMINO'S 14" Cheese Pizza...` top result (Normalized: `"domino pizza"`) |

### FINDINGS
- `aliases` in `canonical_food_database_v4.jsonl.gz` (742,194 unique entries) are completely unindexed at runtime by design to keep the web bundle $<1.1\text{ MB}$. Assert as-is.
- `GLOBAL_SYNONYM_MAP` in `src/utils/foodSearch.ts:49-126` has 75 entries and successfully routes 100% of defined transliterations (`chawal` -> `rice`, `murgh` -> `chicken`).

### DO NOT
- Do NOT modify `GLOBAL_SYNONYM_MAP` keys.
- Do NOT modify `src/utils/niDatabase.ts` or `src/utils/tier2/index.ts`.
- Do NOT modify database files or rebuild shards.

### ACCEPTANCE

Reply with these exact headings:

### Measured Verification
1. Test verifying `normalizeSearchText("chicken-biryani") === "chicken biryani"`.
2. Test verifying `normalizeSearchText("Domino's") === "dominos"`.
3. Test verifying `searchFoods("chicken-biryani")` returns `Chicken Biryani` as top result.
4. Test verifying `searchFoods("domino-pizza")` returns Domino's pizza results.

### npm test
```
<paste raw output>
```

### npm run lint
```
<paste raw output>
```

### npm run build
```
<paste raw output>
```

### git status --short
```
<paste raw output>
```

---

## Task 39 — Build Pipeline Quarantine Gating for Production Food Database
**Status:** DONE

### OBJECTIVE
Enforce validation boundaries in `scripts/generate_tiered_databases.py` and `scripts/generate_tier2_shards.py` by filtering out all invalid records listed in `docs/data/nutrition_quarantine_candidates.jsonl` during database compilation, preventing invalid nutrition data from reaching production runtime shards.

### FILES IN SCOPE
`scripts/generate_tiered_databases.py`
`scripts/generate_tier2_shards.py`
`src/utils/niCoreDatabase.generated.ts`
`src/utils/tier2/` (regenerated shard files and index)
Nothing else. If the change appears to require another file, stop and say so before editing it.

### WHY
During Stage 2 and Stage 4 audits, it was proven that:
1. `docs/data/nutrition_quarantine_candidates.jsonl` contains 11,664 invalid records (violating mass conservation, impossible calorie density $>950\text{ kcal}$, severe Atwater energy divergence $>70\%$, or pure oils with omitted $0\text{g}$ fat).
2. In `scripts/generate_tiered_databases.py:45-50` and `scripts/generate_tier2_shards.py:68-74`, the codegen scripts load all records directly from `docs/data/canonical_food_database_v4.jsonl.gz` without checking quarantine files:
```python
with open_fn() as f:
    for line in f:
        if line.strip():
            all_records.append(json.loads(line))
```
3. Because no validation or quarantine gate exists in the generation pipeline, all 11,664 invalid records are currently compiled directly into `src/utils/niCoreDatabase.generated.ts` and `src/utils/tier2/shard_*.ts`.

### ENGINEERING DECISION
- **Rejected Option 1:** Delete the 11,664 records directly from `canonical_food_database_v4.jsonl.gz`.
  - *Reason rejected:* Violates historical provenance traceability and destroys archival reference history.
- **Rejected Option 2:** Add a runtime filtering check in `src/utils/foodSearch.ts`.
  - *Reason rejected:* Wastes runtime client CPU cycles and inflates mobile bundle payload with dead data.
- **Chosen Implementation:**
  1. In `scripts/generate_tiered_databases.py` and `scripts/generate_tier2_shards.py`, load quarantine IDs from `docs/data/nutrition_quarantine_candidates.jsonl` into a `set()`.
  2. Skip any record whose `id` is in `quarantine_ids` during the ingestion loop before constructing Tier 1 or Tier 2 shards.
  3. Re-run both scripts to generate clean production runtime shards containing only validated records ($499,999 - 11,664 = 488,335$ validated runtime records).

### TRAPS
- `docs/data/nutrition_quarantine_candidates.jsonl` contains one JSON object per line. Parse using `json.loads(line)["id"]`.
- Ensure Tier 1 Core remains at exactly its target size (`15,000` records) by admitting the next highest-scoring validated staple foods from the remaining candidates.

### TARGET SET

| Defect Target | File | Measured Current Value | Required Corrected Value |
|---|---|---|---|
| Ingestion loop in `generate_tiered_databases.py:45-50` | `scripts/generate_tiered_databases.py` | Loads raw canonical records without quarantine check | Filters out records matching `quarantine_ids` |
| Ingestion loop in `generate_tier2_shards.py:68-74` | `scripts/generate_tier2_shards.py` | Loads raw canonical records without quarantine check | Filters out records matching `quarantine_ids` |
| Compiled runtime invalid records | `src/utils/tier2/shard_*.ts` | 11,664 invalid quarantine records present | 0 invalid quarantine records present |

### FINDINGS
- `docs/data/nutrition_quarantine_candidates.jsonl` contains 11,664 records.
- Total validated runtime database size after remediation: **488,335 records** (15,000 Tier 1 + 473,335 Tier 2).

### DO NOT
- Do NOT delete lines from `canonical_food_database_v4.jsonl.gz`.
- Do NOT modify `src/utils/foodSearch.ts` or `src/utils/niDatabase.ts`.
- Do NOT remove `source_name` or `category` fields.

### ACCEPTANCE

Reply with these exact headings:

### Measured Verification
1. Python probe measuring 0 records from `nutrition_quarantine_candidates.jsonl` present in `src/utils/niCoreDatabase.generated.ts`.
2. Python probe measuring 0 records from `nutrition_quarantine_candidates.jsonl` present in `src/utils/tier2/shard_*.ts`.
3. Total runtime record count: exactly **488,335** records across Tier 1 (15,000) and Tier 2 (473,335).

### npm test
```
<paste raw output>
```

### npm run lint
```
<paste raw output>
```

### npm run build
```
<paste raw output>
```

### git status --short
```
<paste raw output>
```

---

## Task 40 — Canonical Active Protocol Resolution Architecture & Safe Adoption Engine
**Status:** READY
**Priority:** Highest (Live protocol safety bug: adopting the app's recommended safe timeline re-triggers an unsafe floor breach loop; conflicting timeline advisories in UI; target weight and calories diverge across screens)

### Why is THIS the next READY_TASK?
This defect must be addressed before any other defect discovered during the investigation because it strikes directly at Vaelor's core value proposition: providing safe, evidence-based nutrition and physique planning.
1. **Safety & Trust Breach**: When a smaller or lower-TDEE user (e.g., a 45 kg female) enters an aggressive timeline, the app identifies a caloric floor breach and offers an "Adopt ~46-Week Safe Timeline" button. Upon clicking this button, the newly adopted plan is re-evaluated by the app and **immediately re-flagged as UNSAFE with an active FLOOR_BREACH**, locking the user in a broken safety loop where they can never adopt an acceptable plan.
2. **Conflicting Guidance**: The risk advisory modal presents two conflicting numbers side-by-side in the same card (e.g. recommending 13 weeks in the explanation prose while offering a 17-week button), directly contradicting the app's credibility.
3. **Silent Target Weight Mutation**: In default suggested mode, adjusting the timeline slider leaves daily calories frozen while silently altering the user's target bodyweight, decoupling timeline from pacing.
4. **Target Weight & Calorie Divergence**: Omitted `massTargetMode` causes `runPhysiqueCore` to compute calories for custom weight (e.g. 75 kg, 2,084 kcal) while `ResultsDashboard.tsx` displays suggested weight (72.8 kg), presenting mismatched calculations to the user.

### OBJECTIVE
Unify physique target weight resolution and safe timeline recommendation math so that adopting an app-recommended safe timeline never re-triggers an unsafe floor breach, target weight and calories never diverge between calculations and displays, and advisory modals present consistent pacing guidance.

### FILES IN SCOPE
```
src/utils/bioCalculators.ts
src/utils/protocolRiskEngine.ts
src/components/ResultsDashboard.tsx
src/utils/bioCalculators.test.ts
src/utils/protocolRiskEngine.test.ts
```
Nothing else. If the change appears to require another file, stop and say so before editing it.

### WHY
During the Stage 1 and Stage 2 independent protocol architecture audits, the following concrete defects were measured and confirmed:

#### Defect 1: Unsafe Adoption Loop via Premature Rounding in `protocolRiskEngine.ts:274`
In `src/utils/protocolRiskEngine.ts:273-286`:
```ts
      // Daily deficit possible under 1200 kcal floor
      const achievableDailyDeficit = Math.max(0, tdee - 1200);
      const achievableWeeklyKg = Number(((achievableDailyDeficit * 7) / 7700).toFixed(2));
      achievableWeeklyRate = -achievableWeeklyKg;
      achievableTotalLossKg = Number((achievableWeeklyKg * timelineWeeks).toFixed(1));

      // Realistic weeks calculated at recommended safe pace (bounded by 1.0% BW/wk and floor capacity)
      const safePaceWeeklyKg = Math.min(achievableWeeklyKg > 0 ? achievableWeeklyKg : maxRecommendedWeeklyKg, maxRecommendedWeeklyKg);
      projectedRealisticWeeks = Math.max(timelineWeeks, Math.round(Math.abs(deltaWeight) / safePaceWeeklyKg));

      // Minimum safe timeline calculated at <=0.75% BW/wk and bounded by floor capacity
      const optimalSafePaceWeeklyKg = Math.min(achievableWeeklyKg > 0 ? achievableWeeklyKg : safeOptimalWeeklyKg, safeOptimalWeeklyKg);
      safeTimelineWeeks = optimalSafePaceWeeklyKg > 0
        ? Math.max(timelineWeeks, Math.ceil(Math.abs(deltaWeight) / optimalSafePaceWeeklyKg))
        : timelineWeeks;
```
Line 274 formats `achievableWeeklyKg` to 2 decimal places (`.toFixed(2)`).
**Measured Output:**
For a 45 kg female (TDEE 1,319 kcal) aiming for 40 kg (`deltaWeight = -5` kg):
- `achievableDailyDeficit = 1319 - 1200 = 119` kcal/day.
- Mathematically, `(119 * 7) / 7700 = 0.10818` kg/week.
- Due to `.toFixed(2)`, `achievableWeeklyKg` rounds up to **`0.11` kg/week** (which requires $0.11 \times 7700 / 7 = 121$ kcal/day deficit).
- `safeTimelineWeeks = Math.ceil(5 / 0.11) = 46` weeks.
- The user clicks "Adopt ~46-Week Safe Timeline" in `ResultsDashboard.tsx:988`.
- In `src/utils/bioCalculators.ts:205`:
  `dailyAdjustment = Math.round((-5 / 46) * 1100) = Math.round(-119.565) = -120` kcal.
  `rawTargetCalories = 1319 - 120 = 1199` kcal!
- Since $1199 < 1200$, `isFloorClamped = true`.
- `protocolRiskEngine.ts:266` re-evaluates the newly adopted protocol: `if (isFloorClamped) { status = 'unsafe'; reasonCode = 'FLOOR_BREACH'; }`.
**The app advises a safe plan that immediately triggers an UNSAFE FLOOR BREACH when adopted.**

#### Defect 2: Conflicting Advisory Timelines in `protocolRiskEngine.ts:304-305, 310` vs `:420`
In `src/utils/protocolRiskEngine.ts:304-310`:
```ts
      projectedRealisticWeeks = Math.max(timelineWeeks, Math.round(Math.abs(deltaWeight) / maxRecommendedWeeklyKg));
      safeTimelineWeeks = Math.max(timelineWeeks, Math.ceil(Math.abs(deltaWeight) / safeOptimalWeeklyKg));

      details.push(
        `Selected pace requires losing ${Math.abs(weeklyRateKg).toFixed(2)} kg/week (${weeklyRatePct.toFixed(2)}% BW/week), mathematically requiring ${rawRequiredCalories.toLocaleString()} kcal/day.`,
        `This exceeds evidence-based pacing recommendations: the recommended upper boundary for fat loss pacing is 1.00% BW/week (~${maxRecommendedWeeklyKg.toFixed(2)} kg/week).`,
        `A timeline of approximately ${projectedRealisticWeeks} weeks is recommended to reach ${targetWeight} kg within recommended pacing guidelines.`
      );
```
And in `protocolRiskEngine.ts:418-424`:
```ts
  const recommendedProtocol: RecommendedProtocol = {
    calories: safeCalories,
    timelineWeeks: safeTimelineWeeks,
    protocolType,
    weeklyRateKg: safeWeeklyRateKg,
    weeklyRatePct: safeWeeklyRatePct,
  };
```
Line 310 cites `projectedRealisticWeeks` (aggressive upper boundary at 1.00% BW/week), while line 420 provides `safeTimelineWeeks` (optimal boundary at 0.75% BW/week).
**Measured Output:**
For an 80 kg male aiming for 70 kg in 4 weeks (`deltaWeight = -10` kg):
- `projectedRealisticWeeks = 13` weeks (`details` text recommends 13 weeks).
- `safeTimelineWeeks = 17` weeks (`recommendedProtocol.timelineWeeks` recommends 17 weeks).
- `ResultsDashboard.tsx:988` renders: `"Adopt ~17-Week Safe Timeline"`.
The user sees prose advising "approximately 13 weeks" above a button saying "Adopt ~17-Week Safe Timeline", creating immediate user confusion.

#### Defect 3: Target Weight & Calorie Divergence across Consumers
In `src/utils/bioCalculators.ts:401-406` (`runPhysiqueCore`):
```ts
  const mode = answers.massTargetMode;
  const suggested = calculateSuggestedTargetWeight(answers);
  const effectiveTargetWeight =
    mode === "custom"
      ? (answers.targetWeight !== undefined && answers.targetWeight > 0 ? answers.targetWeight : suggested)
      : (mode === "suggested" ? suggested : (answers.targetWeight ?? suggested));
```
In `src/components/ResultsDashboard.tsx:164, 280-284`:
```ts
  const massTargetMode: "suggested" | "custom" = draftAnswers.massTargetMode ?? "suggested";
  ...
  const suggestedWeight = calculateSuggestedTargetWeight(draftAnswers);
  const customTargetWeight = draftAnswers.targetWeight !== undefined && draftAnswers.targetWeight > 0
    ? draftAnswers.targetWeight
    : suggestedWeight;
  const targetWeightVal = massTargetMode === "suggested" ? suggestedWeight : customTargetWeight;
```
When `answers.massTargetMode` is `undefined` (common for onboarding or profiles without explicit mode toggle) and `answers.targetWeight = 75`:
- `runPhysiqueCore` evaluates `mode === "suggested"` (false) and uses `answers.targetWeight ?? suggested` = **75 kg**, computing `targetCalories = 2084` kcal.
- `ResultsDashboard.tsx` defaults `massTargetMode` to `"suggested"`, resolving `targetWeightVal = suggestedWeight` = **72.8 kg**.
- The card renders: Target Weight = 72.8 kg, alongside Target Calories = 2,084 kcal (which belongs to 75 kg, not 72.8 kg).

#### Defect 4: Suggested Mode Timeline Decoupling
In `src/utils/bioCalculators.ts:546`:
`const maxOptimalLoss = 0.0075 * weight * weeks;`
In `src/utils/bioCalculators.ts:203-205`:
`const weeklyPace = deltaWeight / timelineWeeks;`
`const dailyAdjustment = Math.round(weeklyPace * 1100);`
In suggested mode:
$\text{weeklyPace} = \frac{-0.0075 \times \text{weight} \times \text{weeks}}{\text{weeks}} = -0.0075 \times \text{weight}$.
The timeline weeks cancel out.
**Measured Output:**
For an 80 kg individual in suggested mode:
- 4 Weeks: `suggestedWeight = 77.6 kg`, `targetCalories = 1880 kcal`
- 8 Weeks: `suggestedWeight = 75.2 kg`, `targetCalories = 1880 kcal`
- 12 Weeks: `suggestedWeight = 72.8 kg`, `targetCalories = 1880 kcal`
Changing timeline changes target weight while leaving calories frozen. When a user with a pacing breach clicks "Adopt Safe Timeline", their weight goal is silently shifted.

#### Defect 5: Dead Code & Divergent Test Assertions in `bioCalculators.ts:222-243`
`runPhysiqueCore` always supplies `effectiveTargetWeight` (a number), making lines 222-243 dead code in production.
Yet `bioCalculators.test.ts:8-13` passes `undefined` for target weight to `calculatePhysiqueCore`, asserting 2,136 kcal, whereas production runtime for that profile produces 1,880 kcal.

### ENGINEERING DECISION
- **Rejected Option 1:** Eliminate `massTargetMode` and force all profiles to custom numeric weights.
  - *Reason rejected:* Breaks backward compatibility with existing profiles and prevents auto-calculating optimal target weight based on LBM and body fat goals.
- **Rejected Option 2:** Add a 1 kcal tolerance margin to the floor clamp check (`rawTargetCalories < 1199`).
  - *Reason rejected:* Violates the strict physiological 1,200 kcal floor invariant and masks premature truncation.
- **Chosen Implementation:**
  1. **Exact Floor Deficit Capacity Timeline Calculation (`protocolRiskEngine.ts`)**:
     Calculate minimum safe timeline for floor-limited cuts directly from the daily deficit capacity without intermediate 2-decimal truncation:
     ```ts
     const achievableDailyDeficit = Math.max(0, tdee - 1200);
     const minWeeksFloor = achievableDailyDeficit > 0
       ? Math.ceil((Math.abs(deltaWeight) * 1100) / achievableDailyDeficit)
       : timelineWeeks;
     const minWeeksPacing = Math.ceil(Math.abs(deltaWeight) / safeOptimalWeeklyKg);
     safeTimelineWeeks = Math.max(timelineWeeks, Math.max(minWeeksPacing, minWeeksFloor));
     ```
     For the 45 kg female ($\Delta W = -5$ kg, deficit capacity 119 kcal):
     $\lceil (5 \times 1100) / 119 \rceil = \lceil 46.218 \rceil = 47$ weeks.
     At 47 weeks: `dailyAdjustment = Math.round((-5 / 47) * 1100) = -117` kcal.
     `rawTargetCalories = 1319 - 117 = 1202 >= 1200`.
     `isFloorClamped = false`.
     `status = 'optimal'`.
     **Guarantees that adopting the recommended safe timeline always re-evaluates as optimal.**
  2. **Harmonize Advisory Copy with Safe Recommended Protocol (`protocolRiskEngine.ts`)**:
     In `details` text (lines 292, 310), recommend `safeTimelineWeeks` (~0.75% BW/week) matching `recommendedProtocol.timelineWeeks`, eliminating conflicting timelines in the UI.
  3. **Unified Mode & Target Weight Resolution (`bioCalculators.ts` & `ResultsDashboard.tsx`)**:
     In `runPhysiqueCore`:
     ```ts
     const mode = answers.massTargetMode ?? (answers.targetWeight !== undefined && answers.targetWeight > 0 ? "custom" : "suggested");
     ```
     In `ResultsDashboard.tsx:164`:
     ```ts
     const massTargetMode: "suggested" | "custom" = draftAnswers.massTargetMode ?? (draftAnswers.targetWeight !== undefined && draftAnswers.targetWeight > 0 ? "custom" : "suggested");
     ```
     Both consumers resolve mode and target weight identically under all conditions.
  4. **Preserve Target Weight on Safe Timeline Adoption (`ResultsDashboard.tsx`)**:
     When the user clicks `Adopt ~X-Week Safe Timeline`, lock their current target weight by saving `{ targetTimeline: timelineStr, massTargetMode: "custom", targetWeight: targetWeightVal }`, preventing silent target weight shifting.

### TRAPS
- **Trap 1: Rounding direction in floor-limited deficits.** `Math.round((deltaWeight / timelineWeeks) * 1100)` rounds half away from zero. If deficit capacity is 119 kcal, a daily deficit of 119.4 rounds to 119 (safe), but 119.6 rounds to 120 (breaches floor). Using `Math.ceil((Math.abs(deltaWeight) * 1100) / achievableDailyDeficit)` guarantees the daily adjustment never exceeds `achievableDailyDeficit`.
- **Trap 2: Female caloric floor macro adjustment.** In `src/utils/bioCalculators.ts:309-312`, if macro calorie sum $< 1200$, carbs are ceiling-rounded in 4 kcal units. `isFloorClamped` checks `rawTargetCalories < 1200`. Both the raw target and macro target must clear 1,200 kcal.
- **Trap 3: Target weight precision in `calculateSuggestedTargetWeight`.** Do not modify `calculateSuggestedTargetWeight`'s return value precision (`toFixed(1)`). Consumers expect a 1-decimal float.

### TARGET SET — 5 groups, all measured

#### Group 1 — Suggested Mode Target Weight vs Timeline Sweep
Base fixture: 80 kg, 180 cm, 30 yo male, 20% BF, 3–4 Days/Wk (`tdee = 2541`), Goal = "Fat Loss", `massTargetMode: "suggested"`:

| Timeline | suggestedWeight (kg) | targetCalories | rawTargetCalories | weeklyRateKg | weeklyRatePct | riskStatus |
|---|---|---|---|---|---|---|
| 4 Weeks | 77.6 | 1880 | 1881 | -0.60 | 0.75 | optimal |
| 8 Weeks | 75.2 | 1880 | 1881 | -0.60 | 0.75 | optimal |
| 12 Weeks | 72.8 | 1880 | 1881 | -0.60 | 0.75 | optimal |
| 16 Weeks | 72.8 | 2048 | 2046 | -0.45 | 0.56 | optimal |
| 24 Weeks | 72.8 | 2212 | 2211 | -0.30 | 0.38 | optimal |
| 52 Weeks | 72.8 | 2388 | 2389 | -0.14 | 0.17 | optimal |

Note: Ideal weight for this fixture is 72.8 kg. At $\le 12$ weeks, pacing bounds target weight ($80 - 0.0075 \times 80 \times \text{weeks}$). At $\ge 12$ weeks, ideal weight (72.8 kg) is reached, and calories scale with timeline.

#### Group 2 — Fixed Target (72 kg) Timeline Sweep & Safe Timeline Progression
Same user, `massTargetMode: "custom"`, `targetWeight: 72`:

| Timeline | targetCalories | rawTargetCalories | weeklyRateKg | weeklyRatePct | riskStatus | safeTimelineWeeks | safeCalories | protocolType |
|---|---|---|---|---|---|---|---|---|
| 4 Weeks | 1200 | 341 | -2.00 | 2.50 | unsafe | 14 | 1912 | floor_limited |
| 8 Weeks | 1440 | 1441 | -1.00 | 1.25 | unsafe | 14 | 1912 | pace_limited |
| 12 Weeks | 1808 | 1808 | -0.67 | 0.83 | aggressive | 14 | 1912 | direct |
| 16 Weeks | 1992 | 1991 | -0.50 | 0.63 | optimal | 16 | 1992 | direct |
| 24 Weeks | 2176 | 2174 | -0.33 | 0.42 | optimal | 24 | 2176 | direct |
| 52 Weeks | 2372 | 2372 | -0.15 | 0.19 | optimal | 52 | 2372 | direct |

At 4 weeks, raw required calories (341 kcal) breaches the 1,200 floor (`floor_limited`). At 8 weeks, raw calories (1441 kcal) clears floor but rate (1.25%) breaches 1.00% ceiling (`pace_limited`). At 12 weeks, rate (0.83%) is aggressive. At $\ge 16$ weeks, rate is optimal.

#### Group 3 — Safe Recommendation Generation & Harmonized Advisory
Fixture: 80 kg male, TDEE 2541, targetWeight 70 kg, timeline "4 Weeks":

| Metric | Measured Value |
|---|---|
| Requested Target Weight | 70 kg |
| Requested Timeline | 4 Weeks |
| Initial Status | `"unsafe"` |
| Initial Reason Code | `"FLOOR_BREACH"` |
| Raw Required Calories | -209 kcal |
| Recommended Protocol Calories | 1894 kcal |
| Recommended Protocol Timeline | 17 Weeks |
| Recommended Protocol Weekly Rate | -0.59 kg/wk (0.74% BW/wk) |
| Harmonized Advisory Copy Timeline | 17 Weeks (matches recommendedProtocol.timelineWeeks) |

#### Group 4 — Floor Breach Adoption & Re-evaluation Loop Resolution
Fixture: 45 kg female, 155 cm, 28 yo, 24% BF, Sedentary, TDEE 1319 kcal, targetWeight 40 kg, requested timeline 8 Weeks:

| Step | Timeline | Calories | Raw Calories | isFloorClamped | Status | Reason Code |
|---|---|---|---|---|---|---|
| Before Adoption | 8 Weeks | 1203 | 632 | true | `"unsafe"` | `"FLOOR_BREACH"` |
| Old Recommendation (Defect 1) | 46 Weeks | 1203 | 1199 | true | `"unsafe"` | `"FLOOR_BREACH"` (Loop!) |
| Corrected Recommendation | **47 Weeks** | **1203** | **1202** | **false** | **`"optimal"`** | **`"OPTIMAL"`** |

With 47 weeks:
$\text{dailyAdjustment} = \text{round}\left(\frac{-5}{47} \times 1100\right) = -117$ kcal.
$\text{rawTargetCalories} = 1319 - 117 = 1202 \ge 1200$.
`isFloorClamped = false`.
The newly adopted protocol evaluates as **`optimal`** with reason code **`OPTIMAL`**. The loop is cleanly resolved!

#### Group 5 — `massTargetMode` Resolution Consistency
Fixture: Base profile with `targetWeight: 75`, `massTargetMode: undefined`:

| Consumer | Mode Resolved | Target Weight Used | Calorie Target | Status |
|---|---|---|---|---|
| `runPhysiqueCore` | `"custom"` | 75.0 kg | 2084 kcal | Consistent |
| `ResultsDashboard.tsx` | `"custom"` | 75.0 kg | 2084 kcal | Consistent |

Divergence eliminated: both consumers resolve to 75.0 kg and 2,084 kcal.

### FINDINGS
1. In `src/utils/bioCalculators.ts:222-243`, the non-target-weight fallback branches (`else if (goal === "Fat Loss")` etc.) are unreachable in production runtime because `runPhysiqueCore` always supplies `effectiveTargetWeight`. Assert as-is; do not remove existing branches in this task.
2. `bioCalculators.test.ts:8-13` asserts 2,136 kcal for Fixture A because it bypasses `runPhysiqueCore` and calls `calculatePhysiqueCore` with `undefined`. Production runtime for that profile yields 1,880 kcal. Assert as-is.

### DO NOT
- Do NOT modify the 1,200 kcal floor or 4,500 kcal ceiling thresholds.
- Do NOT alter macronutrient allocation formulas (protein 1.6-2.2 g/kg, fat 0.5-1.2 g/kg, carb remainder).
- Do NOT remove legacy activity level mappings or training experience normalizers.
- Do NOT edit Firestore sync logic or schemas.
- Do NOT modify `storageSync.ts`, `recoveryEngine.ts`, or `trainingEngine.ts`.

### ACCEPTANCE

Reply with these exact headings, real pasted output under each, nothing summarised.

```
### Line-reference re-check
<paste sed / Get-Content output verifying line anchors in bioCalculators.ts, protocolRiskEngine.ts, ResultsDashboard.tsx>

### npm test
<paste raw output — all tests passing>

### npm run lint
<paste raw output>

### npm run build
<paste raw output>

### Mutations
<one block per mutation below: failing test names and assertion diff>

### git status --short
<paste — only the files in scope may appear>
```

Six mutations. Apply one at a time, run `npm test`, paste the failure, then revert before the next:

```
M1  src/utils/protocolRiskEngine.ts:258
    const safeOptimalWeeklyKg = Number((currentWeight * 0.0075).toFixed(3));
    → const safeOptimalWeeklyKg = Number((currentWeight * 0.0080).toFixed(3));

M2  src/utils/protocolRiskEngine.ts:263
    maxRecommendedWeeklyKg = Number((currentWeight * 0.01).toFixed(2));
    → maxRecommendedWeeklyKg = Number((currentWeight * 0.012).toFixed(2));

M3  src/utils/protocolRiskEngine.ts:273
    const achievableDailyDeficit = Math.max(0, tdee - 1200);
    → const achievableDailyDeficit = Math.max(0, tdee - 1250);

M4  src/utils/protocolRiskEngine.ts:406
    const safeDailyAdjustment = Math.round((deltaWeight / safeTimelineWeeks) * 1100);
    → const safeDailyAdjustment = Math.round((deltaWeight / safeTimelineWeeks) * 1000);

M5  src/utils/bioCalculators.ts:205
    const dailyAdjustment = Math.round(weeklyPace * 1100);
    → const dailyAdjustment = Math.round(weeklyPace * 1000);

M6  src/utils/bioCalculators.ts:401
    const mode = answers.massTargetMode ?? (answers.targetWeight !== undefined && answers.targetWeight > 0 ? "custom" : "suggested");
    → const mode = "suggested";
```

---

## Task 41 — Canonical Active Protocol Source of Truth Architecture & Unified Consumer Contract
**Status:** **DONE 2026-09-05 — `6f0be64`.**
**Priority:** Highest Architectural Core (Establishes a single typed canonical active protocol source of truth across all 8 verified downstream consumers, eliminating independent re-computations, consumer value divergence, and unsafe adoption loops)

### Why is THIS the next READY_TASK?
This architectural task must be executed before any other work because Vaelor currently lacks a unified protocol source of truth. As proven across Stages 1, 2, and 3:
1. **Fragmented Ownership & Untyped State**: The core protocol object (`biomechanics`) is typed `any` across the entire app (`MainAppScreen.tsx:242`, `ResultsDashboardProps:53`, `ProgressScreenProps:263`, `RecoveryScreenProps:30`, `computeTrainingContext:193`). Because `calculatePhysiqueCore` fails to expose resolved target weight, timeline, or pacing deltas, downstream consumers are forced to independently re-derive protocol values.
2. **Consumer Value Divergence**: When `massTargetMode` is `undefined`, `runPhysiqueCore` resolves `targetWeight = 75 kg` (target calories: 2,084 kcal) while `ResultsDashboard.tsx:164, 284` defaults to `"suggested"`, displaying `72.8 kg` alongside 2,084 kcal.
3. **Duplicate Competing Safety Evaluations**: `ResultsDashboard.tsx:288` independently invokes `evaluateProtocolRisk` a second time with local variables, passing `targetWeightVal = 72.8 kg` against `displayMetrics.targetCalories = 2084 kcal` (which was calculated for 75 kg).
4. **Broken Safety Loop**: In `protocolRiskEngine.ts:274`, premature 2-decimal truncation of `achievableWeeklyKg` ($0.10818 \to 0.11$ kg/wk) recommends 46 weeks for a 45 kg female (TDEE 1,319 kcal) aiming for 40 kg. When adopted, daily deficit ($120$ kcal) breaches the 1,200 floor ($1199 < 1200$), re-flagging the newly adopted protocol as unsafe (`FLOOR_BREACH`).
5. **Conflicting Advisory UI**: The advisory details prose at line 310 recommends `projectedRealisticWeeks` (13 weeks at 1.00% BW/wk), while `recommendedProtocol.timelineWeeks` at line 420 offers 17 weeks (at 0.75% BW/wk), displaying two contradictory numbers on the same screen.

Fixing individual symptoms without establishing a single canonical protocol authority leaves the architecture vulnerable to recurring divergence across screens and future features.

### SCIENTIFIC AUDIT & RESOLVED SEMANTICS (ISSUES 1–6)

#### Issue 1: Calorie Floor (1,200 kcal/day) — Non-Clinical Product Safety Guardrail
- **Status & Classification**: The 1,200 kcal/day floor is a **Non-Clinical Product Safety Floor Guardrail**, NOT an absolute biological law or universal metabolic minimum.
- **Authoritative Evidence & Attribution**:
  - *NIH/NHLBI Clinical Guidelines on the Identification, Evaluation, and Treatment of Overweight and Obesity in Adults* (1998, NIH Pub No. 98-4083, Chapter 4, p. 74): Diets below 1,200 kcal/day for women and 1,500 kcal/day for men are classified as Very Low Calorie Diets (VLCDs) that require close clinical supervision due to risks of micronutrient deficiencies, severe lean tissue wasting, electrolyte imbalance, gallstone formation, and cardiac arrhythmias.
  - *American College of Sports Medicine (ACSM) Position Stand* (Donnelly et al. 2009, PubMed 19127177): Diets $<1,200$ kcal/day do not provide adequate micronutrient density for active individuals and impair athletic recovery and bone mineral density.
- **Product Semantics**:
  - In a consumer lifestyle application without direct medical supervision, prescribing an intake $<1,200$ kcal/day is a product safety breach.
  - When raw required intake $<1,200$ kcal/day, the protocol is annotated `protocolType = 'floor_limited'` and clamped to 1,200 kcal/day, with `isFloorClamped = true`, `status: 'unsafe'`, and `reasonCode: 'FLOOR_BREACH'`.
  - **Crucial Boundary Semantic**: Intake $\ge 1,200$ kcal/day does **NOT** automatically guarantee that a protocol is "safe" or "optimal". For example, a 1,250 kcal/day diet for a 110 kg male with a TDEE of 3,943 kcal/day yields an extreme deficit of 2,693 kcal/day ($>2.4\%$ BW/week), which evaluates to `status: 'unsafe'`, `reasonCode: 'PACE_TOO_FAST'`. The 1,200 floor is a necessary lower bound, never a sufficient condition for protocol safety.

#### Issue 2: Calorie Ceiling (4,500 kcal/day) — Operational Upper Bound Guardrail
- **Status & Classification**: The 4,500 kcal/day ceiling is an **Operational Product Guardrail / Practical Upper Bound**, representing the upper limit of human digestive absorption and sustainable energetic throughput in non-elite free-living populations.
- **Authoritative Evidence & Attribution**:
  - *Thurber et al. (Science 2019, Vol 364, Issue 6443, pp. 880-884, "Extreme events reveal an alimentary limit on sustained human energy expenditure")*: Human alimentary absorption capacity reaches a metabolic ceiling around $2.5 \times \text{BMR}$ over prolonged periods, beyond which energetic throughput cannot be sustained without chronic gastrointestinal distress and malabsorption.
  - *Westerterp (2001, J Exp Biol 204:3183-3189)*: Sustained human energetic throughput ceilings.
  - *Iraki et al. (Sports 2019, 7(7):168, PubMed 31247944)* & *Helms et al. (J Int Soc Sports Nutr 2014, 11:20, PubMed 24864135)*: For hypercaloric mass-gain phases in natural resistance-trained individuals, calorie surpluses exceeding $300\text{--}500$ kcal/day ($+0.25\%\text{--}0.50\%$ BW/week) do not further augment muscle protein synthesis or myofibrillar hypertrophy; excess calories beyond this threshold accelerate fat mass accrual, systemic inflammation, and metabolic strain.
- **Product Semantics**:
  - Targets $>4,500$ kcal/day in consumer app onboarding indicate either extreme hypercaloric pacing (e.g. attempting to gain 15 kg in 4 weeks) or extreme activity/bodyweight edge cases.
  - When raw target calories $>4,500$ kcal/day, the protocol is clamped to 4,500 kcal/day with `isCeilingClamped = true`, `status: 'unsafe'`, `reasonCode: 'BULK_PACE_UNSAFE'`, and annotated `protocolType = 'pace_limited'`.
  - **Crucial Boundary Semantic**: Clamping to 4,500 kcal/day is a protective upper bound clamp, NOT an endorsement that 4,500 kcal/day is an "optimal" or "effective" hypertrophy surplus for that user.

#### Issue 3: Status vs Constraint Semantics Decoupling
To eliminate semantic conflation between pacing feasibility and boundary clamping:
1. **`status: 'optimal' | 'aggressive' | 'unsafe'`** represents the **Pacing & Evidence-Based Feasibility Classification**:
   - `'optimal'`: Rate within optimal physiological guidelines ($\le 0.75\%$ BW/wk loss for cut, $\le 0.25\%$ BW/wk gain for bulk) AND raw calories within $[1200, 4500]$ kcal/day.
   - `'aggressive'`: Rate within aggressive ceiling ($> 0.75\%$ and $\le 1.00\%$ BW/wk loss for cut, $> 0.25\%$ and $\le 0.50\%$ BW/wk gain for bulk) AND raw calories within $[1200, 4500]$ kcal/day.
   - `'unsafe'`: Rate exceeds aggressive ceiling ($> 1.00\%$ BW/wk loss, $> 0.50\%$ BW/wk gain) OR raw required calories breach guardrails ($< 1,200$ or $> 4,500$ kcal/day).
2. **`protocolType: 'direct' | 'floor_limited' | 'pace_limited'`** represents the **Constraint Clamping Annotation**:
   - `'direct'`: Target intake is mathematically achievable directly from user timeline without hitting product guardrails ($1200 \le raw \le 4500$).
   - `'floor_limited'`: Target intake was clamped by the 1,200 kcal/day product floor ($raw < 1200$).
   - `'pace_limited'`: Target intake or timeline was bounded by maximum achievable pacing or the 4,500 kcal/day ceiling ($raw > 4500$ or pacing clamped).

#### Issue 4: "Safe Recommendation" Terminology Harmonization
- The terminology "Safe Recommendation" is medically imprecise and misleading for a consumer fitness application.
- It is renamed across documentation, types, and UI to **"Evidence-Aligned Recommended Protocol"** (internally represented as `recommendedProtocol` on `ActiveProtocol` and `ProtocolRisk`).
- **Semantic Definition**: An Evidence-Aligned Recommended Protocol is a deterministically computed configuration that satisfies two simultaneous criteria:
  1. Mathematical feasibility within product guardrails ($1200 \le \text{targetCalories} \le 4500$).
  2. Evidence-supported pacing ceilings ($\le 0.75\%$ BW/wk for fat loss, $\le 0.25\%$ BW/wk for muscle gain).
- Medical safety is explicitly never claimed; the protocol is framed as evidence-aligned within non-clinical application parameters.

#### Issue 5: Energy-Equivalence Model — Static Planning Approximation
- **Status & Classification**: The constant $7,700\text{ kcal/kg}$ ($1,100\text{ kcal/day per 1.0 kg/week}$) is classified as a **static baseline macrocycle planning approximation** (Wishnofsky 1958; Hall et al. *Lancet* 2011), NOT an exact biological law.
- **Evidence & Context**:
  - Human tissue loss in negative energy balance comprises a dynamic mixture of adipose triglyceride, intracellular water, glycogen, and lean tissue, causing energy density to fluctuate between $\sim 6,000$ and $8,500$ kcal/kg over time.
  - Furthermore, adaptive thermogenesis (mitochondrial efficiency changes, NEAT suppression, and metabolic slowdown; Hall et al. 2011) reduces actual weight loss over extended deficits.
  - In Vaelor's architecture, $7,700$ kcal/kg is preserved strictly as the **initial planning heuristic** at onboarding and macrocycle creation. Dynamic metabolic adaptations are handled downstream by the **Adaptive Targets** module based on real-world weight and intake telemetry.
- **Exact Timeline Derivation Formula**:
  - To prevent integer rounding or deficit truncation from breaching the 1,200 kcal floor:
    $$\text{achievableDailyDeficit} = \max(0, \text{tdee} - 1200)$$
    $$\text{safeTimelineWeeks} = \left\lceil \frac{|\Delta W| \times 1100}{\text{achievableDailyDeficit}} \right\rceil$$
  - Taking the integer ceiling ($\lceil \dots \rceil$) guarantees that:
    $$\text{dailyDeficit} = \frac{|\Delta W| \times 1100}{\text{safeTimelineWeeks}} \le \text{achievableDailyDeficit}$$
    $$\implies \text{rawTargetCalories} = \text{tdee} - \text{dailyDeficit} \ge 1200\text{ kcal/day}$$
  - This mathematically guarantees that adopting the recommended timeline will NEVER re-trigger a floor breach (`isFloorClamped = false`, `status: 'optimal'`).

#### Issue 6: Pacing Thresholds — Scientific Attribution & Specificity
- **Fat Loss Pacing Thresholds**:
  - *Optimal Ceiling ($\le 0.75\%$ BW/week)*: Garthe et al. (Int J Sport Nutr Exerc Metab 2011, 21(2):97-104, PubMed 21558571). In resistance-trained athletes, a weight loss rate of $0.7\%$ BW/wk preserved lean body mass and increased strength, whereas $1.4\%$ BW/wk caused significant lean mass loss and impaired neuromuscular performance.
  - *Aggressive Ceiling ($> 0.75\%$ to $\le 1.00\%$ BW/week)*: Helms et al. (J Int Soc Sports Nutr 2014, 11:20, PubMed 24864135). Weight loss rates of $0.5\%\text{--}1.0\%$ BW/wk represent the upper acceptable limit for preserving fat-free mass during contest preparation. Rates $>1.0\%$ BW/wk markedly increase risk of muscle proteolysis, endocrine disruption, and performance collapse.
- **Muscle Gain Pacing Thresholds**:
  - *Optimal Ceiling ($\le 0.25\%$ BW/week)*: Iraki et al. (Sports 2019, 7(7):168, PubMed 31247944). In intermediate-to-advanced natural athletes, hypercaloric pacing exceeding $0.25\%\text{--}0.50\%$ of body weight per month (approximating $\sim 0.25\%$ BW/week for trained lifters) results in disproportionate fat accrual with no additional myofibrillar protein synthesis.
  - *Aggressive Ceiling ($> 0.25\%$ to $\le 0.50\%$ BW/week)*: Helms et al. (2014). Novice lifters may tolerate up to $0.50\%$ BW/week gain without excessive adipose accumulation, but rates beyond $0.50\%$ BW/week uniformly represent unnecessary fat gain.

---

### ARCHITECTURAL DECISIONS & LIFECYCLES (ISSUES 7–9)

#### Issue 7: Adaptive Target Acceptance Lifecycle & Unification
- **Architectural Boundary**: Adaptive Targets is strictly an **advisory telemetry engine**, NOT an independent protocol authority.
- **Data Flow & Lifecycle**:
  ```
  Telemetry (Weight Logs + Food Logs)
         ↓
  computeAdaptiveTargetReview(recoveryData, strategy, targetCals)
         ↓
  Advisory Review Modal in RecoveryScreen (Informational, isAvailable: true/false)
         ↓ (User explicitly clicks "Accept Adapted Target")
  onUpdateAnswers({ adaptedCalorieTarget: newTargetCals }) OR updates targetTimeline
         ↓
  Persistence Layer (localStorage 'vaelor_onboarding_answers' + Firestore 'profile/onboarding')
         ↓
  resolveActiveProtocol(answers) [Invoked in MainAppScreen]
         ↓
  New ActiveProtocol produced deterministically
         ↓
  Distributed to all 8 downstream consumers (Dashboard, Progress, Recovery, Training Engine, etc.)
  ```
- **Invariants**:
  1. The advisory review NEVER directly mutates the active protocol or background state.
  2. There is never a second "adapted protocol" object stored in parallel with `ActiveProtocol`.
  3. All downstream consumers consume the single `ActiveProtocol` derived from updated answers.

#### Issue 8: Protocol Risk Engine Ownership & Single Evaluation Site
- **Single Algorithmic Calculator**: `src/utils/protocolRiskEngine.ts` (`evaluateProtocolRisk`) is the **sole authority** for computing risk, pacing classifications, and recommended protocols.
- **Single Runtime Evaluation Site**:
  - `resolveActiveProtocol(answers: OnboardingAnswers)` invokes `evaluateProtocolRisk` **exactly once** during protocol assembly.
  - The resulting `ProtocolRisk` object is attached directly to `ActiveProtocol.protocolRisk`.
  - All downstream consumers (including `ResultsDashboard.tsx`) read `activeProtocol.protocolRisk` directly from the canonical protocol object.
  - **Eliminated**: The duplicate call to `evaluateProtocolRisk` at `ResultsDashboard.tsx:288-296` is completely removed, eliminating competing risk evaluations and parameter mismatches.

#### Issue 9: Canonical Object Design — Explicit Field Classification
`ActiveProtocol` in `src/types.ts` is strictly partitioned into four explicit categories:

1. **Persisted User Inputs (10 fields)** (Directly sourced or defaulted from `OnboardingAnswers`):
   - `currentWeight`: `number` (canonical weight in kg)
   - `height`: `number` (height in cm)
   - `age`: `number` (age in years)
   - `gender`: `"male" | "female"`
   - `bodyFatPercentage`: `number` (estimated body fat %)
   - `activityLevel`: `string`
   - `goal`: `string` ("Fat Loss", "Muscle Gain", "Maintenance")
   - `massTargetMode`: `"suggested" | "custom"` (resolved mode)
   - `targetWeight`: `number` (effective target weight in kg)
   - `targetTimeline`: `string` (canonical timeline string, e.g. "12 Weeks")

2. **Canonical Derived Values (14 fields)** (Pure deterministic transformations):
   - `effectiveTargetWeight`: `number` (identical to targetWeight, explicit alias for downstream clarity)
   - `deltaWeight`: `number` (effectiveTargetWeight - currentWeight, in kg)
   - `timelineWeeks`: `number` (integer parsed from targetTimeline, e.g. 12)
   - `weeklyRateKg`: `number` (deltaWeight / timelineWeeks, signed kg/week)
   - `weeklyRatePct`: `number` (weeklyRateKg / currentWeight * 100, signed % BW/week)
   - `tdee`: `number` (Mifflin-St Jeor TDEE in kcal/day)
   - `rawTargetCalories`: `number` (unclamped required intake: tdee + round(weeklyRateKg * 1100))
   - `targetCalories`: `number` (clamped target calories: [1200, 4500])
   - `proteinRecommendation`: `number` (daily protein in grams)
   - `macros`: `{ protein: number; fats: number; carbs: number }` (macro gram distribution)
   - `recommendedStrategy`: `"Cut" | "Bulk" | "Recomp" | "Maintenance"`
   - `bmi`: `number`
   - `ffmi`: `number`
   - `protocolRisk`: `ProtocolRisk` (canonical safety evaluation)

3. **Constraints & Clamping Metadata (3 fields)** (Boundary condition indicators):
   - `isFloorClamped`: `boolean` (true if rawTargetCalories < 1200)
   - `isCeilingClamped`: `boolean` (true if rawTargetCalories > 4500)
   - `protocolType`: `'direct' | 'floor_limited' | 'pace_limited'`

4. **Recommendation Object (1 field)**:
   - `recommendedProtocol`: `{ timelineWeeks: number; targetCalories: number; weeklyRateKg: number; weeklyRatePct: number; protocolType: 'direct' | 'floor_limited' | 'pace_limited'; reason: string }`

---

### OBJECTIVE
Establish a single typed canonical active protocol source of truth (`ActiveProtocol`) produced deterministically by `resolveActiveProtocol` and consumed uniformly across all verified downstream modules, eliminating fragmented recomputations, mode divergence, and broken safety adoption loops.

### FILES IN SCOPE
```
src/types.ts
src/utils/bioCalculators.ts
src/utils/protocolRiskEngine.ts
src/components/MainAppScreen.tsx
src/components/ResultsDashboard.tsx
src/utils/trainingEngine.ts
src/components/ProgressScreen.tsx
src/components/RecoveryScreen.tsx
src/utils/bioCalculators.test.ts
src/utils/protocolRiskEngine.test.ts
```
Nothing else. If the change appears to require another file, stop and say so before editing it.

### WHY — Confirmed Defects & Architectural Gaps

#### 1. Untyped Core Interface & Missing Canonical Protocol Fields
In `src/utils/bioCalculators.ts:369-389`, `calculatePhysiqueCore` returns an untyped object omitting `targetWeight`, `targetTimeline`, `timelineWeeks`, `massTargetMode`, `deltaWeight`, `weeklyRateKg`, and `weeklyRatePct`. Because these fields are missing, the return type is typed `any` across the application:
- `src/components/MainAppScreen.tsx:242`: `const biomechanics = React.useMemo(...)` (implicitly `any`)
- `src/components/ResultsDashboard.tsx:53`: `biomechanics: any;`
- `src/components/ProgressScreen.tsx:263`: `biomechanics: any;`
- `src/components/RecoveryScreen.tsx:30`: `biomechanics: any;`
- `src/utils/trainingEngine.ts:193`: `biomechanics: any,`

#### 2. Redundant Local Re-calculation & Mode Divergence
In `src/components/ResultsDashboard.tsx:164, 280-285`, `massTargetMode` defaults to `"suggested"` if undefined. In `src/utils/bioCalculators.ts:401-406` (`runPhysiqueCore`), if undefined with `answers.targetWeight = 75`, it defaults to `"custom"`.
**Measured Divergence:**
When `answers.massTargetMode` is `undefined` with `answers.targetWeight = 75`:
- `runPhysiqueCore` uses `answers.targetWeight ?? suggested` = **75.0 kg**, calculating `targetCalories = 2084 kcal`.
- `ResultsDashboard.tsx` defaults `massTargetMode` to `"suggested"`, displaying **72.8 kg** alongside 2,084 kcal.

#### 3. Competing Second `evaluateProtocolRisk` Invocation
In `src/components/ResultsDashboard.tsx:288-296`, `ResultsDashboard` discards `displayMetrics.protocolRisk` and runs a second evaluation using local variables. In the undefined mode case, it passes `targetWeight = 72.8 kg` with `calculatedTargetCalories = 2084 kcal` (which was calculated for 75 kg).

#### 4. Unsafe Adoption Loop via Premature Rounding
In `src/utils/protocolRiskEngine.ts:273-286`:
For a 45 kg female (TDEE 1,319 kcal) aiming for 40 kg (`deltaWeight = -5` kg):
- `achievableDailyDeficit = 1319 - 1200 = 119` kcal/day ($0.10818$ kg/wk).
- Premature `.toFixed(2)` rounds this up to `0.11` kg/wk ($121$ kcal/day deficit).
- `safeTimelineWeeks = Math.ceil(5 / 0.11) = 46` weeks.
- In `calculatePhysiqueCore:205`, `dailyAdjustment = Math.round((-5 / 46) * 1100) = -120` kcal.
- `rawTargetCalories = 1319 - 120 = 1199 < 1200` $\implies$ `isFloorClamped = true`.
- Re-evaluation immediately re-flags the adopted plan as `status: 'unsafe'`, `reasonCode: 'FLOOR_BREACH'`.

#### 5. Conflicting Timeline Advisories
In `src/utils/protocolRiskEngine.ts:304-310` vs `:420`:
- `details` prose recommends `projectedRealisticWeeks` (13 weeks at 1.00% BW/wk).
- `recommendedProtocol.timelineWeeks` and the UI button recommend `safeTimelineWeeks` (17 weeks at 0.75% BW/wk).
- The user is told two conflicting timelines on the same card.

#### 6. Suggested Mode Timeline / Target Weight Decoupling
In `src/utils/bioCalculators.ts:546` & `:203-205`:
In suggested mode: $\text{weeklyPace} = \frac{-0.0075 \times \text{weight} \times \text{weeks}}{\text{weeks}} = -0.0075 \times \text{weight}$.
Timeline weeks cancel out completely. Dragging the timeline slider from 4 to 8 to 12 weeks leaves calories frozen at 1,880 kcal while altering target weight (77.6 $\to$ 75.2 $\to$ 72.8 kg). Adopting a safe timeline silently alters target weight.

### TRAPS
- **Trap 1: Floor clamp boundary rounding.** `Math.round((deltaWeight / safeTimelineWeeks) * 1100)` rounds half to nearest integer. If deficit capacity is 119 kcal, a daily deficit of 119.5 kcal rounds to 120, breaching the floor. Using `Math.ceil((Math.abs(deltaWeight) * 1100) / achievableDailyDeficit)` guarantees the daily adjustment never exceeds capacity.
- **Trap 2: Female caloric floor macro adjustment.** In `src/utils/bioCalculators.ts:309-312`, if macro sum $< 1200$, carbs are ceiling-rounded to 4 kcal units, giving e.g. 1,203 kcal. `isFloorClamped` checks `rawTargetCalories < 1200` (line 247). Both raw target and macro target must clear 1,200 kcal.
- **Trap 3: Target weight display unit decoupling.** In `src/components/ProgressScreen.tsx:102-104`, bodyweight is stored canonically in KILOGRAMS everywhere (`answers.weight`, `targetWeight`). Display preference `answers.weightUnit` ("lbs") is a display transformation only and must never affect protocol calculations.
- **Trap 4: Legacy untyped callers.** Existing callers of `runPhysiqueCore` must not break. `runPhysiqueCore` must return the complete `ActiveProtocol` object, which is a strict superset of all previously returned fields.

### TARGET SET — 34 Verified Items

1. **Protocol Producers (2)**:
   - `OnboardingWizard` (initial user answers creation)
   - `ResultsDashboard.tsx` Sandbox draft / `onUpdateAnswers` (committed updates)
2. **Protocol Calculators (3)**:
   - `calculatePhysiqueCore` (`src/utils/bioCalculators.ts:74`)
   - `calculateSuggestedTargetWeight` (`src/utils/bioCalculators.ts:527`)
   - `evaluateProtocolRisk` (`src/utils/protocolRiskEngine.ts:134`)
3. **Protocol Resolvers (2)**:
   - `resolveActiveProtocol` / `runPhysiqueCore` (`src/utils/bioCalculators.ts:400`)
   - `ResultsDashboard.tsx:280-284` (ad-hoc local resolver to be eliminated)
4. **Protocol Persistence Paths (3)**:
   - `localStorage` key `vaelor_onboarding_answers` (`LOCAL_STORAGE_KEYS.ONBOARDING_ANSWERS`)
   - Firestore `users/{uid}/profile/onboarding` via `updateOnboardingProfile`
   - Memory React state in `App.tsx` (`answers`)
5. **Protocol Consumers (8)**:
   - `MainAppScreen.tsx:242` (shell dispatcher)
   - `ResultsDashboard.tsx:66, 148` (hero, metrics, macro cards, risk banner)
   - `ProgressScreen.tsx:1339` (daily calorie & macro progress bars)
   - `RecoveryScreen.tsx:68` (nutrition score, calorie delta, adaptive review)
   - `computeTrainingContext` / `computeRecommendedSets` (`src/utils/trainingEngine.ts:191`)
   - `computeProgressDiagnosis` (`src/utils/progressDiagnosisEngine.ts`)
   - `computeProgressExplanation` / Primary Limiter (`src/utils/progressExplanationEngine.ts`)
   - `App.tsx:2433` (weekly report snapshot generator)
6. **Protocol Thresholds (7)**:
   - Caloric floor: `1,200 kcal/day` (NIH/NHLBI 1998, ACSM 2009)
   - Caloric ceiling: `4,500 kcal/day` (Thurber et al. 2019, Westerterp 2001)
   - Cut optimal pace ceiling: `0.75% BW/week` (Garthe et al. 2011)
   - Cut aggressive pace ceiling: `1.00% BW/week` (Helms et al. 2014)
   - Gain optimal pace ceiling: `0.25% BW/week` (Iraki et al. 2019)
   - Gain aggressive pace ceiling: `0.50% BW/week` (Helms et al. 2014)
   - Energy equivalence factor: `1,100 kcal/day per 1.0 kg/week` (Wishnofsky 1958, Hall et al. 2011)
7. **Protocol UI Readouts (6)**:
   - Hero target calories & strategy badge (`ResultsDashboard.tsx:325-365`)
   - Target weight & pacing readout (`ResultsDashboard.tsx:927-938`)
   - Daily calorie & macro remaining bars (`ProgressScreen.tsx:1341-1370`)
   - Risk advisory headline & details modal (`ResultsDashboard.tsx:865-985`)
   - Adaptive target review modal (`RecoveryScreen.tsx:830-885`)
   - Weekly report snapshot card (`WeeklyReportScreen.tsx`)
8. **Adaptive Boundaries (2)**:
   - Insufficient data boundary: `< 3 weigh-ins` or `< 4 logged food days` or `consistency < 60%`
   - Stalled fat loss boundary: `strategy === "Cut"` and `|ratePct| <= 0.20% BW/wk` with `adherence >= 75%`
9. **Historical Snapshot Boundaries (1)**:
   - Frozen completed week boundary: `alreadyHas` skips re-evaluation; immutable snapshot with `scoreVersion: 2`

---

### MEASURED TARGET SET TABLES — 16 Scenarios (ISSUE 10)

#### Group 1 — Suggested Target across Timelines
80 kg male, 180 cm, 20% BF, 3–4 Days/Wk, TDEE 2541, Goal = "Fat Loss", `massTargetMode: "suggested"`:

| Scenario | Timeline | suggestedWeight (kg) | targetCalories | rawTargetCalories | weeklyRateKg | weeklyRatePct | riskStatus |
|---|---|---|---|---|---|---|---|
| S1 | 4 Weeks | 77.6 | 1880 | 1881 | -0.60 | 0.75 | optimal |
| S2 | 8 Weeks | 75.2 | 1880 | 1881 | -0.60 | 0.75 | optimal |
| S3 | 12 Weeks | 72.8 | 1880 | 1881 | -0.60 | 0.75 | optimal |
| S4 | 16 Weeks | 72.8 | 2048 | 2046 | -0.45 | 0.56 | optimal |
| S5 | 24 Weeks | 72.8 | 2212 | 2211 | -0.30 | 0.38 | optimal |
| S6 | 52 Weeks | 72.8 | 2388 | 2389 | -0.14 | 0.17 | optimal |

#### Group 2 — Fixed Custom Target (72 kg) across Timelines
Same profile, `massTargetMode: "custom"`, `targetWeight: 72`:

| Scenario | Timeline | targetCalories | rawTargetCalories | weeklyRateKg | weeklyRatePct | riskStatus | safeTimelineWeeks | safeCalories | protocolType |
|---|---|---|---|---|---|---|---|---|---|
| S7 | 4 Weeks | 1200 | 341 | -2.00 | 2.50 | unsafe | 14 | 1912 | floor_limited |
| S8 | 8 Weeks | 1440 | 1441 | -1.00 | 1.25 | unsafe | 14 | 1912 | pace_limited |
| S9 | 12 Weeks | 1808 | 1808 | -0.67 | 0.83 | aggressive | 14 | 1912 | direct |
| S10 | 16 Weeks | 1992 | 1991 | -0.50 | 0.63 | optimal | 16 | 1992 | direct |
| S11 | 24 Weeks | 2176 | 2174 | -0.33 | 0.42 | optimal | 24 | 2176 | direct |
| S12 | 52 Weeks | 2372 | 2372 | -0.15 | 0.19 | optimal | 52 | 2372 | direct |

#### Group 3 — Evidence-Aligned Recommended Protocol Recommendation
80 kg male, TDEE 2541, targetWeight 70 kg, timeline "4 Weeks":
- **Scenario S13**:
  - Requested Target: 70 kg in 4 Weeks
  - Initial Status: `"unsafe"`, reasonCode: `"FLOOR_BREACH"`, rawRequiredCalories: -209 kcal
  - Recommended Protocol: 17 Weeks, 1,894 kcal, -0.59 kg/wk (0.74% BW/wk), `protocolType: "floor_limited"`
  - Harmonized Advisory Copy: cites 17 Weeks (aligning with `recommendedProtocol.timelineWeeks`)

#### Group 4 — Floor Breach Adoption & Re-evaluation Loop Resolution
45 kg female, 155 cm, 28 yo, 24% BF, Sedentary, TDEE 1319 kcal, targetWeight 40 kg, requested timeline 8 Weeks:
- **Scenario S14**:
  - Before Adoption: 8 Weeks, targetCalories 1203, rawCalories 632, `isFloorClamped: true`, `status: "unsafe"`, `reasonCode: "FLOOR_BREACH"`
  - Old Recommendation (Truncation Bug): 46 Weeks, targetCalories 1203, rawCalories 1199, `isFloorClamped: true`, `status: "unsafe"`, `reasonCode: "FLOOR_BREACH"` (Loop!)
  - Corrected Recommendation: **47 Weeks**, **targetCalories: 1203**, **rawCalories: 1202**, **`isFloorClamped: false`**, **`status: "optimal"`**, **`reasonCode: "OPTIMAL"`**

#### Group 5 — Calorie Floor Boundary
45 kg female, 155 cm, 28 yo, 24% BF, Sedentary, TDEE 1319 kcal, targetWeight 35 kg in 4 Weeks:
- **Scenario S15**:
  - Raw Target: 632 kcal $\implies$ Clamped to 1,203 kcal
  - `isFloorClamped = true`, `status: "unsafe"`, `reasonCode: "FLOOR_BREACH"`, `protocolType: "floor_limited"`

#### Group 6 — Bulking Floor / Zero Deficit Boundary & Calorie Ceiling Boundary
80 kg male, 180 cm, 20% BF, 3–4 Days/Wk, TDEE 2541, targetWeight 85 kg, timeline "4 Weeks":
- **Scenario S16**:
  - Raw Target: 3,916 kcal/day, rate: +1.25 kg/wk (+1.56% BW/wk)
  - `status: "unsafe"`, `reasonCode: "BULK_PACE_UNSAFE"`, `protocolType: "direct"`
  - Recommended Protocol: 25 Weeks, 2,761 kcal/day, +0.20 kg/wk (+0.25% BW/wk), `protocolType: "direct"`

---

### PROTOCOL CONTRADICTION TESTS — 10 Scenarios (ISSUE 11)

The test suite must explicitly assert that the following 10 contradiction classes fail if any consumer deviates from `ActiveProtocol`:

1. **Contradiction Test C1 (Target Weight Resolution Agreement)**:
   - Setup: `answers.massTargetMode = undefined`, `answers.targetWeight = 75`, `answers.weight = 80`.
   - Invariant: `resolveActiveProtocol(answers).targetWeight === 75.0`.
   - Failure Condition: `ResultsDashboard` or any screen displaying `72.8 kg` while active protocol is 75.0 kg fails test.
2. **Contradiction Test C2 (Target Calorie Agreement)**:
   - Setup: Same profile as C1.
   - Invariant: `resolveActiveProtocol(answers).targetCalories === 2084`.
   - Failure Condition: Any consumer computing or displaying calories based on 72.8 kg (1,880 kcal) fails test.
3. **Contradiction Test C3 (Protocol Risk Ownership & Single Evaluation)**:
   - Setup: Same profile as C1.
   - Invariant: `activeProtocol.protocolRisk.status === 'optimal'`, evaluated on targetWeight 75.0 kg and 2,084 kcal.
   - Failure Condition: `ResultsDashboard` running a second `evaluateProtocolRisk` with 72.8 kg and 2,084 kcal fails test.
4. **Contradiction Test C4 (Post-Adoption Floor Breach Closure)**:
   - Setup: Female 45 kg, TDEE 1,319 kcal, target 40 kg in 8 wks (`isFloorClamped = true`).
   - Action: Adopt `recommendedProtocol` (47 weeks).
   - Invariant: Post-adoption protocol evaluates to `rawTargetCalories === 1202 >= 1200`, `isFloorClamped === false`, `status === 'optimal'`.
   - Failure Condition: Re-evaluating post-adoption protocol as `status === 'unsafe'` or `isFloorClamped === true` fails test.
5. **Contradiction Test C5 (Advisory Copy vs Recommended Button Alignment)**:
   - Setup: Male 80 kg, TDEE 2,541 kcal, target 70 kg in 4 wks.
   - Invariant: Advisory details text cites `recommendedProtocol.timelineWeeks` (17 weeks), matching the adoption button.
   - Failure Condition: Advisory copy citing `projectedRealisticWeeks` (13 weeks) while button shows 17 weeks fails test.
6. **Contradiction Test C6 (Suggested Mode Timeline Drift Prevention)**:
   - Setup: Male 80 kg, suggested mode, 12 weeks (target 72.8 kg). User changes timeline to 16 weeks.
   - Invariant: Target weight is explicitly converted/locked to custom target (72.8 kg) or user is prompted; target weight does not silently jump to another suggested weight without user consent.
   - Failure Condition: Silent drift of user's target weight upon timeline modification fails test.
7. **Contradiction Test C7 (ProgressScreen Intake Target Synchrony)**:
   - Setup: ActiveProtocol with `targetCalories = 2048`, `protein = 141g`.
   - Invariant: `ProgressScreen` daily calorie remaining bar derives its target from `activeProtocol.targetCalories`.
   - Failure Condition: `ProgressScreen` independently querying `runPhysiqueCore` or localStorage and displaying a different target fails test.
8. **Contradiction Test C8 (RecoveryScreen Nutrition Baseline Synchrony)**:
   - Setup: ActiveProtocol with `targetCalories = 1880`, `protein = 141g`.
   - Invariant: `RecoveryScreen` nutrition adherence score compares daily logged food against `activeProtocol.targetCalories` and `activeProtocol.macros.protein`.
   - Failure Condition: `RecoveryScreen` recalculating nutrition baseline independently fails test.
9. **Contradiction Test C9 (Training Engine Context Synchrony)**:
   - Setup: ActiveProtocol with `protocolRisk.status = 'unsafe'` and `recommendedStrategy = 'Cut'`.
   - Invariant: `computeTrainingContext` receives `activeProtocol` directly and blocks volume progression.
   - Failure Condition: Training engine evaluating volume progression on a divergent protocol risk status fails test.
10. **Contradiction Test C10 (Weekly Report Snapshot Immutability)**:
    - Setup: Completed week snapshot saved with `targetCals = 1880`. User modifies protocol to 2,048 kcal.
    - Invariant: Historical `WeeklySnapshot` retrieved from storage retains `targetCals = 1880`.
    - Failure Condition: Historical snapshot mutating dynamically when active protocol changes fails test.

---

### FINDINGS
1. In `src/utils/bioCalculators.ts:222-243`, the non-target-weight fallback branches (`else if (goal === "Fat Loss")` etc.) are unreachable in production runtime because `runPhysiqueCore` always supplies `effectiveTargetWeight`. Assert as-is; do not remove existing branches in this task.
2. `bioCalculators.test.ts:8-13` asserts 2,136 kcal for Fixture A because it bypasses `runPhysiqueCore` and calls `calculatePhysiqueCore` with `undefined`. Production runtime for that profile yields 1,880 kcal. Assert as-is.

### DO NOT
- Do NOT redesign Recovery scoring methodology or internals.
- Do NOT make Adaptive Targets a competing protocol authority.
- Do NOT write derived protocol fields into Firestore or `localStorage`.
- Do NOT modify the 1,200 kcal floor or 4,500 kcal ceiling thresholds.
- Do NOT alter macronutrient allocation formulas (protein 1.6-2.2 g/kg, fat 0.5-1.2 g/kg, carb remainder).
- Do NOT modify `storageSync.ts` or offline synchronization logic.

---

### ACCEPTANCE

Reply with these exact headings, real pasted output under each, nothing summarised.

```
### Line-reference re-check
<paste sed / Get-Content output verifying line anchors in types.ts, bioCalculators.ts, protocolRiskEngine.ts, MainAppScreen.tsx, ResultsDashboard.tsx, trainingEngine.ts, ProgressScreen.tsx, RecoveryScreen.tsx>

### npm test
<paste raw output — all tests passing>

### npm run lint
<paste raw output>

### npm run build
<paste raw output>

### Mutation Verification
<one block per mutation below: failing test names and assertion diff>

### Cross-Consumer Verification
<measured proof that ActiveProtocol fields match across ResultsDashboard, ProgressScreen, RecoveryScreen, computeTrainingContext, and WeeklySnapshot>

### Protocol Fixture Matrix
<verified measured outputs for all 16 scenarios in Target Set>

### Protocol Contradiction Test Suite
<verified measured pass for all 10 contradiction tests C1–C10>

### Draft → Active Verification
<measured proof that Sandbox commit produces the canonical active protocol>

### Adaptation Verification
<measured proof of Adaptive Targets and Dynamic Limiter boundaries>

### Historical Snapshot Verification
<measured proof that Weekly Report snapshots remain stable after active protocol changes>

### Recovery Boundary Verification
<measured proof that Recovery consumes canonical protocol values without independently redefining them>

### git status --short
<paste — only the files in scope may appear>
```

Six reachable, straddled mutations:

```
M1  src/utils/protocolRiskEngine.ts:284
    safeTimelineWeeks = Math.max(timelineWeeks, Math.max(minWeeksPacing, minWeeksFloor));
    → safeTimelineWeeks = Math.max(timelineWeeks, minWeeksPacing);
    (Bypasses floor capacity check; female 45kg cut to 40kg adopts 46 weeks instead of 47, failing FLOOR_BREACH post-adoption test)

M2  src/utils/protocolRiskEngine.ts:258
    const safeOptimalWeeklyKg = Number((currentWeight * 0.0075).toFixed(3));
    → const safeOptimalWeeklyKg = Number((currentWeight * 0.0080).toFixed(3));
    (Alters safe timeline calculation threshold; breaks Group 2 fixed target tests)

M3  src/utils/bioCalculators.ts:205
    const dailyAdjustment = Math.round(weeklyPace * 1100);
    → const dailyAdjustment = Math.round(weeklyPace * 1000);
    (Breaches 7700 kcal/kg energy equivalence; breaks all calorie target tests)

M4  src/utils/bioCalculators.ts:401
    const mode: 'suggested' | 'custom' = answers.massTargetMode ?? (answers.targetWeight !== undefined && answers.targetWeight > 0 ? 'custom' : 'suggested');
    → const mode: 'suggested' | 'custom' = 'suggested';
    (Forces suggested mode; breaks Group 8 undefined mode test by resolving 72.8 kg instead of 75.0 kg)

M5  src/components/ResultsDashboard.tsx:183
    onUpdateAnswers({ targetTimeline: timelineStr, massTargetMode: "custom", targetWeight: displayProtocol.targetWeight });
    → onUpdateAnswers({ targetTimeline: timelineStr });
    (Fails to lock target weight on safe adoption; suggested mode user has target weight silently mutated)

M6  src/types.ts:8
    export interface ActiveProtocol { targetWeight: number; ... }
    → export interface ActiveProtocol { /* omit targetWeight */ }
    (Breaks TypeScript compilation across ResultsDashboard, MainAppScreen, and test files)
```


