# Vaelor — Manual QA Checklist

> Phase 5. Run on ≥2 physical devices (one small ≤5.5", one large ≥6.5") plus a desktop
> browser. Pass criteria reference observed app behavior. Mark P/F + notes per run.

## Account & session
1. **First launch** — intro → onboarding shows; no crash; dark theme renders.
2. **Profile creation** — complete onboarding; targets (TDEE/FFMI) compute; lands on dashboard.
3. **Google login** — sign-in popup; profile syncs; `users/{uid}` created.
4. **Returning user** — relaunch; session restored from localStorage/Firestore; data intact.
5. **Logout** — session cleared; user-specific localStorage wiped; templates preserved per design.
6. **Account switch** — login as a different Google account; no data bleed (UID-mismatch cache clear).
7. **Delete / Erase All Data** — confirm modal; logs + templates + profile wiped; account stays active; navigates home.

## Tracking
8. **Food logging** — add meal (manual); macros sum; appears in progress; persists after reload.
9. **Sleep logging** — add sleep (duration + quality); validation rejects <30 or >960 min.
10. **Weight logging** — add weight; rejects <20 or >500; trend updates.
11. **Profile editing** — change weight/goal; analysis regenerates on material change; syncs.
12. **Meal templates** — create/edit/delete; max 10 enforced; survives reload; tombstone on delete.
13. **Recovery/Weekly** — after 7 logged days, calibration unlocks; scores render; no NaN.

## Barcode & nutrition
14. **Barcode scanner** — grant camera; scan EAN/UPC; nutrition fills; "not found" path; cancel/timeout (8s).
15. **Permission denied** — deny camera; friendly error ("Camera permission denied"); app stays usable.
16. **Cache** — re-scan same barcode; instant from L1; cross-session from L2.

## Network & resilience
17. **Offline behaviour** — airplane mode; logging still works locally; no crash; re-syncs on reconnect.
18. **Slow network** — throttle; loading states show; OpenFoodFacts 8s abort; no frozen UI.
19. **Firestore failure** — simulate denied/unreachable; offline-safeguard warns; local data preserved.
20. **Data sync** — log on device A, login device B; merge dedupes by id; deletes don't resurrect.
21. **Data recovery** — kill app mid-action; relaunch; last committed state present.

## UI / platform
22. **Dark mode** — OLED dark consistent; no light-mode flashes.
23. **Small screens** — no overflow/clipping; modals fit; scanner viewport fits.
24. **Large screens** — `LuxuryDeviceShell` constrains to phone frame; centered; no stretched layout.
25. **Accessibility** — tap targets ≥44px; text legible; screen-reader labels on key controls *(gap: audit/improve)*.
26. **Multiple devices** — repeat 1–24 on small + large hardware.

## Regression gates (every build)
27. `npm run lint` clean · `npm run build` success.
28. No new console errors on the happy path *(note: reduce verbose logs before release)*.
