# Vaelor — Incident Response Plan (solo-founder baseline)

> Minimal, realistic IR plan for a solo founder. Scope: a data breach, data loss,
> or abuse incident affecting Vaelor users. Update contacts before launch.

## 0. Roles

- **Incident Owner:** the founder (also the named Grievance Officer / DPO contact).
- Backup contact: _TBD_.

## 1. Severity levels

| Sev | Definition | Examples |
|---|---|---|
| SEV-1 | Confirmed exposure/loss of user personal or health data | Firestore rules misconfig exposing other users' logs; DB deletion |
| SEV-2 | Credential/key compromise or auth bypass without confirmed data access | Leaked admin credential; App Check disabled + abuse spike |
| SEV-3 | Service degradation / abuse, no personal-data impact | OpenFoodFacts outage; analytics write spam; quota exhaustion |

## 2. Detect

- Firebase Console: Auth anomalies, Firestore usage spikes, rules-denied spikes.
- Firebase Hosting Console: aggregate traffic anomalies, request spikes, bandwidth surges.
- Google Cloud Logging: granular HTTP request logs and error traces (only available if the Cloud Logging integration is enabled for Firebase Hosting).
- User reports via the Grievance/Contact email.

## 3. Contain (first 60 minutes)

- **SEV-1/2:**
  1. Tighten/disable the offending Firestore rule (deny-all if needed): `firebase deploy --only firestore:rules`.
  2. Rotate/restrict the Firebase API key; enable/repair **App Check**.
  3. If auth is implicated, force token revocation for affected users.
  4. Disable or roll back the affected web build if necessary: rollback via Firebase Console (Hosting > Release history > Roll back), or redeploy a previously validated release artifact.
- **SEV-3:** enable App Check throttling; add caching/limits; degrade gracefully.

## 4. Eradicate & recover

- Identify root cause from rules history / deploy logs / code diff.
- Patch, re-test (`npm run lint` + `npm run build`), redeploy, re-enable App Check.
- Verify least-privilege rules restored and data intact.

## 5. Notify (legal clocks)

- **India DPDP:** notify the Data Protection Board and affected users of a personal-data breach **without undue delay** (follow the final DPDP rules; do not delay on uncertainty).
- **GDPR (if EU users):** notify the lead supervisory authority within **72 hours**; notify users if high risk.
- **Google Play:** be prepared to respond to policy/data-safety inquiries.
- Keep a written timeline (detection → containment → recovery → notification).

## 6. Post-incident

- Write a short post-mortem (what, impact, root cause, fix, prevention).
- Update `threat-model.md` and `firebase-security.md` with new mitigations.
- File follow-up hardening tasks.

## Pre-filled facts that speed response

- Personal/health data lives only in: `users/*`, `foodLogs`, `sleepLogs`, `weightLogs`, `users/*/mealTemplates`. (`searchAnalytics` is anonymous; `barcodeCache` is non-personal.)
- No backend/Functions to compromise; blast radius is Firestore + Auth + hosting.
- Backups: Firestore data is the system of record; enable scheduled exports if/when data volume warrants.
