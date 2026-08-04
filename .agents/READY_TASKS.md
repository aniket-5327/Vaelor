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

**Status:** open, READY · **Priority:** high (silent data loss for guests)
**Decided 2026-08-04.** This supersedes the open question in task 2 below.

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

**Status:** open, not yet specified to the level above · **Priority:** after task 1

`safeSetItem` (`storageSync.ts:180`) returns `false` when a write fails. It is
called 87 times; exactly two check the result, at `src/App.tsx:1836-1837`,
which do it correctly by surfacing `showSyncError`. The other 85 discard it.

**Triage done 2026-08-04, so this is closer to ready.** An Antigravity sweep
filtered the 87 down to the calls where a silent failure loses something the
user made. It returned 10; verification here found it had missed
`storageSync.ts:348` (`WEEKLY_SNAPSHOTS`), so the real answer is **11**:

| Site | What is lost |
|---|---|
| `storageSync.ts:172` | workout logs |
| `storageSync.ts:197` | food logs |
| `storageSync.ts:202` | sleep logs |
| `storageSync.ts:207` | weight logs |
| `storageSync.ts:348` | weekly recovery reports — **the one the sweep missed** |
| `storageSync.ts:385` | notification preferences |
| `App.tsx:1869` | onboarding analysis — *already checks the return value* |
| `App.tsx:1870` | onboarding answers — *already checks the return value* |
| `App.tsx:2199` | edited profile answers/goals |
| `App.tsx:2230` | recalculated analysis after a profile edit |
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
