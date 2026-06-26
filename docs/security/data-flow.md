# Vaelor — Data Flow Documentation

> Describes every data flow in v1 as implemented. Future flows are marked
> **PLANNED** and have no code yet — do not describe them in user-facing legal
> documents until they exist.

## 1. Authentication & profile sync (implemented)

```
User taps "Continue with Google"
        │
        ▼
Google Sign-In (signInWithPopup)  ──►  Firebase Authentication
        │                                    │ returns: uid, email, displayName,
        │                                    │          emailVerified, providerData
        ▼                                    ▼
App onAuthStateChanged ───────────►  syncUserOnLogin()
        │                                    │
        │                                    ▼
        │                         Firestore  users/{uid}
        │                         (create on first login, else read)
        ▼                                    │
React state  ◄───────────────────────────────┘
        │
        ▼
localStorage cache (onboarding answers/analysis, cache_owner_uid/email,
                    session flags) — device-side mirror for offline use
```

Notes: writes are local-first; Firestore is the secondary backup. A timeout
watchdog falls back to localStorage/in-memory if Firestore is slow/unreachable.

## 2. Tracking entry (food / sleep / weight) (implemented)

```
User logs entry ─► React state ─► localStorage (immediate)
                        │
                        └─► Firestore foodLogs / sleepLogs / weightLogs
                            (doc id = client-generated id, field userId = uid)
```
Merge on login dedupes local + cloud by `id`, honoring local delete tombstones.

## 3. Barcode scan → nutrition (implemented)

```
Barcode scanner (camera via html5-qrcode — decode only, no image stored)
        │  barcode string
        ▼
L1: localStorage  vaelor_barcode_{barcode}   ── hit ─► display
        │ miss
        ▼
L2: Firestore  barcodeCache/{barcode}        ── fresh hit ─► display + cache L1
        │ miss / stale
        ▼
OpenFoodFacts  GET /api/v0/product/{barcode}.json   (sends barcode only)
        │
        ▼
Nutrition parser (parseOFFProduct, sanity-bounded)
        │
        ├─► display + write L1 (localStorage)
        └─► write-through L2  barcodeCache/{barcode}  (shared, non-personal)
```

## 4. Anonymous search telemetry (implemented)

```
User searches food ─► logSearchEvent()
        │  requires signed-in session (abuse control)
        ▼
Firestore  searchAnalytics/{auto-id}  { event, query, resultCount, timestamp }
        └─ NO userId. Write-only (read/update/delete denied by rules).
```

## 5. Data erasure (implemented)

```
Profile ▸ "Erase All Data" ▸ confirm
        │
        ▼
eraseUserCloudData(uid):
   reset users/{uid} profile fields  +  delete all docs in
   foodLogs / sleepLogs / weightLogs (where userId == uid)  +
   delete users/{uid}/mealTemplates/*
        │
        ▼
clear device localStorage  ─►  navigate home (account stays active)
```
Account stays active; `searchAnalytics` is anonymous so nothing user-linked remains.
Full account + email deletion: Grievance Officer request (out-of-band).

---

## PLANNED flows (no code yet — keep out of legal docs until shipped)

```
[PLANNED] Google Play Billing ─► RevenueCat ─► webhook ─► Firestore users/{uid}
          (subscriptionTier, trialStartedAt/EndsAt, entitlementSource)
          ─► resolveEffectiveTier() ─► premium access gating

[PLANNED] Health Connect ─► read/write health records ─► Firestore
          (requires Play Health Connect declaration + new consent)

[PLANNED] AI features (e.g. meal photo analysis) ─► model provider
          (requires AI accuracy disclaimer, training-data disclosure, opt-out)
```
