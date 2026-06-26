# Vaelor — Threat Model (v1)

> Lightweight STRIDE-style pass over the v1 attack surface as implemented. Updated
> when the surface changes (new collection, new external call, billing, AI, etc.).

## Assets

- A1: User identity (email, name, uid).
- A2: User health data (weight, body-fat, food, sleep, goals, derived scores).
- A3: Account integrity (only the owner can read/modify their data).
- A4: Shared `barcodeCache` integrity (no poisoning of nutrition data).
- A5: Project availability / quota (Firestore reads/writes, OpenFoodFacts calls).

## Trust boundaries

- Client (untrusted) ↔ Firebase (Auth + Firestore). **All authz lives in Firestore rules** — the client is fully untrusted.
- Client ↔ OpenFoodFacts (third-party, unauthenticated GET).

## Threats & mitigations

| # | Threat (STRIDE) | Asset | Mitigation (current) | Residual / action |
|---|---|---|---|---|
| T1 | **S**poofing another user to read their logs | A2,A3 | Rules require `auth.uid == userId` on every user collection | Strong. Verify rules deployed |
| T2 | **T**ampering `barcodeCache` to poison nutrition | A4 | Rule validators bound calories/macros + barcode format; delete denied | Shared write surface — monitor; gate `user_correction` UI |
| T3 | **R**epudiation / abuse of write-only analytics | A5 | `searchAnalytics` requires auth; anonymous; write-only | Add TTL; consider rate limits via App Check |
| T4 | **I**nformation disclosure via committed API key | A5 | Web key is non-secret; rules restrict data | Enable API key restrictions + App Check (OPS) |
| T5 | **I**nformation disclosure via localStorage on shared device | A1,A2 | Cleared on logout/erase | Disclose; consider not caching email |
| T6 | **D**enial of service / quota exhaustion | A5 | OpenFoodFacts call has 8s abort + L1/L2 cache; Firestore rules limit scope | App Check throttles bot writes |
| T7 | **E**levation via forged entitlement (`subscriptionTier`) | A3 | v1 has no gating; nothing trusts the tier | **When billing ships**, set tier only via a trusted webhook, never client-writable |
| T8 | Cross-account data bleed in cache | A2,A3 | Cache cleared on UID mismatch / account switch | Covered in App.tsx auth handler |
| T9 | Third-party (OpenFoodFacts) returns malicious payload | A2 | `parseOFFProduct` + range checks before use | Keep parser defensive |

## Explicitly out of scope for v1 (no code path)

- No file/photo upload, no camera image persistence, no AI inference, no wearable/Health Connect ingestion, no push, no payments. These re-open the model when added — see PLANNED flows in `data-flow.md`.

## Top pre-launch actions

1. Enable **App Check** + API key restrictions (T4, T3, T6).
2. Confirm **rules are deployed** to production (T1, T2).
3. Lock the future entitlement write path to a trusted source (T7) before billing.
