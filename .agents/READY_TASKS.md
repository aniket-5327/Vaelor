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

---

## Task 1 — Loaders must report "unreadable" as unknown, not as empty

**Status:** open · **Priority:** highest (silent data loss, CLAUDE.md priority 3)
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

**Status:** open · **Priority:** high (same defect class as task 1, left open by it)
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

## Task 2 — 85 of 87 `safeSetItem` callers discard its failure signal

**Status:** open, not yet specified to the level above · **Priority:** after task 1

`safeSetItem` (`storageSync.ts:180`) returns `false` when a write fails. It is
called 87 times; exactly two check the result, at `src/App.tsx:1836-1837`,
which do it correctly by surfacing `showSyncError`. The other 85 discard it.

**This task is NOT ready.** 87 sites cannot be decided in one pass, and most
are genuinely fine to ignore (a failed `hasSeenIntro` write is cosmetic). It
needs a triage sweep first — which writes are load-bearing — using the
enumerable-sweep shape in `AGENTS.md`. Do that before writing a spec here.
