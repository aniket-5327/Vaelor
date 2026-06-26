# Vaelor — Firebase Security Notes

> Reflects the rules and auth model in the repository today. Console-side settings
> (App Check, API key restrictions, Firestore region, authorized domains) **cannot
> be verified from code** — they are OPS items to confirm in the Firebase Console.

## Authentication

- Provider: **Google only**. No email/password, no anonymous, no custom tokens.
- Session persistence: `browserLocalPersistence`, falling back to in-memory.
- No custom claims; entitlement is stored as plain fields on `users/{uid}` (v1: `free`).

## Firestore rules (`firestore.rules`) — current model

- `users/{uid}` and `users/{uid}/mealTemplates/**`: **owner-only** (`auth.uid == uid`).
- `foodLogs` / `sleepLogs` / `weightLogs`: read/update/delete if `auth.uid == resource.data.userId`; create if `auth.uid == request.resource.data.userId`.
- `searchAnalytics`: **create-only** if signed in; read/update/delete **denied**. Documents are anonymous.
- `barcodeCache/{barcode}`: read if signed in; create/update bounded by validators (barcode format `^[0-9]{8,14}$`, schemaVersion, source ∈ {off,user_correction}, calories ≤ 900, macros ≤ 100); delete **denied**.

**Removed:** `recoveryMetrics` rule (the collection was never used — dead rule, reduced attack surface).

## Indexes

- No `firestore.indexes.json`. All queries are single-field equality (`where("userId","==",...)`), which Firestore auto-indexes. **No composite indexes defined → none unused.**

## Known residual risks / OPS actions

1. **API key in repo** (`firebase-applet-config.json`): Firebase **web** API keys are public by design (they identify the project, they are not secrets). Mitigate abuse with: (a) **API key restrictions** (HTTP referrers / app restrictions), (b) **Firebase App Check** (reCAPTCHA/Play Integrity), (c) tight Firestore rules (done). Do not attempt to "hide" the key.
2. **`barcodeCache` is a shared mutable surface.** No PII, but any authed user can write within bounds. The `user_correction` source path must be unreachable from the UI unless intended; verify before enabling user corrections.
3. **`cache_owner_email` in localStorage** (plaintext). Acceptable (device-local, cleared on logout/erase) but disclose device-side storage in the Privacy Policy.
4. **Rules drift.** Rules in the repo are not live until deployed. Run `firebase deploy --only firestore:rules` and confirm in Console.
5. **Firestore region / data residency** is a Console setting — confirm and disclose for DPDP cross-border notice.

## Hardening backlog (non-blocking)

- Enable App Check before public launch.
- Add a Firestore TTL policy for `searchAnalytics`.
- Consider per-field rule validation on log collections (currently shape is trusted from a trusted client; rules enforce ownership but not field types on `foodLogs` etc.).
