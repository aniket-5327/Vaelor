# Vaelor — Production Risk Register

> Phase 6. L = Likelihood, I = Impact (Low/Med/High). Review each release.

| # | Risk | L | I | Mitigation | Owner | Status |
|---|---|---|---|---|---|---|
| R1 | **Play rejection — no Android artifact / manifest** | High | High | Build TWA or Capacitor wrapper before any track | ENG | OPEN (blocker) |
| R2 | **Play rejection — User Data / Data Safety / deletion** | High | High | Publish policy URL, in-app consent + deletion path, accurate Data Safety | ENG/OPS | OPEN (blocker) |
| R3 | **Play rejection — health/medical claims** | Med | High | Surface medical disclaimer; keep listing non-medical | ENG/OPS | OPEN |
| R4 | **Privacy complaint / DPDP grievance** | Med | High | Named Grievance Officer, ≤30-day SLA, consent records | OPS | OPEN |
| R5 | **Firestore outage** | Low | Med | Local-first + offline safeguards already in app; status comms | ENG | MITIGATED (app), OPS monitor |
| R6 | **Google auth outage** | Low | Med | Graceful auth-error UI; offline mode keeps local data | ENG | MITIGATED |
| R7 | **OpenFoodFacts downtime / bad data** | Med | Low | 8s abort, L1/L2 cache, defensive parse + range checks | ENG | MITIGATED |
| R8 | **Firebase quota exhaustion / abuse** | Med | Med | Enable App Check + key restrictions; tight rules; anonymous analytics | OPS | OPEN |
| R9 | **Security: unrestricted web API key** | Med | Med | API key restrictions + App Check (key is public by design) | OPS | OPEN |
| R10 | **Security: barcodeCache poisoning** | Low | Low | Rule validators (bounds, format); gate `user_correction` UI | ENG | MITIGATED |
| R11 | **Play Billing failures** (future) | — | — | N/A in v1 (no paid product); design via Play Billing → RevenueCat | — | DEFERRED |
| R12 | **Stale PWA service worker on web** | Low | Low | Self-destroying `sw.js` tombstone already shipped | ENG | MITIGATED |
| R13 | **Data loss on device (localStorage cleared)** | Low | Med | Cloud sync is system of record when signed in; merge logic | ENG | MITIGATED (signed-in) |
| R14 | **Cross-account data bleed** | Low | High | UID-mismatch cache clear on login | ENG | MITIGATED |
| R15 | **Verbose logs leak internal detail in prod** | Med | Low | Gate `console.*` behind DEV before release | ENG | OPEN |
| R16 | **No data export (GDPR portability) if EU users** | Low | Med | Provide export on request; build later if EU traction | ENG/OPS | OPEN |
| R17 | **Rules not deployed / branch unmerged** | High | High | Merge branch; deploy rules; verify in Console | ENG/OPS | OPEN |
