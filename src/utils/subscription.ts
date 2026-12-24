/**
 * subscription — single source of truth for Vaelor Plus entitlement resolution,
 * trial lifecycle, and feature gating.
 *
 * Design rules (unchanged from v1, now load-bearing since trials are real):
 *  - New accounts are created as `free` (see firebase.ts).
 *  - An expired trial resolves to `free` (fail-closed): if a client clock is
 *    wrong, the worst case is a user loses Plus access, never that a
 *    non-paying user keeps it.
 *  - This module is the ONLY place tier/trial logic is decided. UI code calls
 *    resolveEffectiveTier / isPremiumAccess / isVaelorPlusFeatureLocked —
 *    never reads subscriptionTier off the user doc directly.
 *  - A stored `premium` is NEVER trusted on its own (added after the pre-launch
 *    audit): it must be corroborated either by a live RevenueCat check or by an
 *    entitlementSource that only a trusted writer can have produced. See
 *    resolveEffectiveTier for the full state table.
 *
 * SECURITY POSTURE (read before changing anything below):
 * Vaelor has no backend (client-only SPA, see CLAUDE.md), so the user doc is
 * written by the user's own Firestore client. `subscriptionTier` is therefore an
 * UNTRUSTED CACHE, not an authority. The mitigations here (source corroboration +
 * live RevenueCat verification + the firestore.rules field restriction) raise the
 * bar substantially but are NOT a cryptographic guarantee — a user who forges
 * their own Firestore writes AND runs a patched client can still self-grant on
 * their own device. The real fix is a RevenueCat webhook writing entitlement
 * server-side with the client locked out of these fields entirely. Do not
 * describe the current state as "secure"; describe it as "hardened".
 */

import { SubscriptionTier, SubscriptionState, VaelorPlusFeature, EntitlementSource } from "../types";

/** The tier a brand-new account resolves to before any trial is granted. */
export const DEFAULT_TIER: SubscriptionTier = "free";

/** Locked product decision — do not change without updating RevenueCat + Play Console products. */
export const TRIAL_DURATION_DAYS = 45;
export const VAELOR_PLUS_MONTHLY_PRICE_INR = 29;
export const VAELOR_PLUS_YEARLY_PRICE_INR = 299;

/** Free-tier daily caps. Locked product decision. */
export const FREE_TIER_DAILY_LIMITS = {
  foodLog: 10,
  barcodeScan: 5,
} as const;

/** Every feature gated behind Vaelor Plus, with its upgrade-sheet copy. */
export const VAELOR_PLUS_FEATURES: Record<VaelorPlusFeature, { title: string; benefit: string }> = {
  recoveryScore: {
    title: "Recovery Score is a Vaelor Plus feature",
    benefit: "One score that flags overtraining before you feel it, from your sleep, nutrition and consistency.",
  },
  weeklyReport: {
    title: "Weekly Reports are a Vaelor Plus feature",
    benefit: "A structured readout of your week, every week: what moved, what didn't, and why.",
  },
  mealTemplates: {
    title: "Meal Templates are a Vaelor Plus feature",
    benefit: "Save your go-to meals and log them in one tap instead of every time.",
  },
  adaptiveTargets: {
    title: "Adaptive Targets are a Vaelor Plus feature",
    benefit: "Your calorie and macro targets adjust automatically as your logged trend changes.",
  },
  advancedAnalytics: {
    title: "Advanced Analytics is a Vaelor Plus feature",
    benefit: "Deeper trend analysis beyond the basics — recovery correlation, FFMI trajectory, and projected timelines.",
  },
  workoutTemplates: {
    title: "Workout Templates are a Vaelor Plus feature",
    benefit: "Save your training-day splits and log a full session in one tap instead of every time.",
  },
  recommendedSets: {
    title: "Set Recommendations are a Vaelor Plus feature",
    benefit: "A per-exercise set target built from your training experience, goal, and logged history.",
  },
};

/** Tiers that unlock Vaelor Plus-only surfaces. Centralised so gating never drifts. */
const PLUS_TIERS: ReadonlySet<SubscriptionTier> = new Set<SubscriptionTier>(["trial", "premium"]);

/**
 * Result of checking PAID entitlement directly against the store at runtime
 * (revenuecat.ts: verifyPaidEntitlement / getCachedPaidEntitlementVerification).
 *
 *  - "active"    RevenueCat was reachable and reports an ACTIVE Vaelor Plus
 *                entitlement for this appUserID. Authoritative for paid access.
 *  - "inactive"  RevenueCat was reachable and reports NO active entitlement.
 *                Authoritative *against* paid access (cancelled/lapsed/refunded).
 *  - "unknown"   RevenueCat could not be consulted at all — web build, SDK not
 *                configured, offline, or an SDK error. Proves nothing either way,
 *                so the stored (untrusted) state is used as a fallback.
 *
 * This type lives here rather than in revenuecat.ts so that subscription.ts stays
 * dependency-free and callers on web (where RevenueCat never loads) can still
 * type the "unknown" path.
 */
export type PaidEntitlementVerification = "active" | "inactive" | "unknown";

/**
 * Entitlement sources that can corroborate a stored `premium` tier.
 *
 * 'none' is deliberately EXCLUDED: it is what the app-granted trial uses and what
 * revenuecat.ts writes when the store reports no entitlement, so `premium` +
 * 'none' is precisely the fingerprint of a lapsed/cancelled subscriber (see
 * resolveEffectiveTier's state table).
 *
 * All three listed sources are blocked for client writes by firestore.rules, so
 * after those rules are deployed only a trusted writer (Firebase console / admin
 * SDK / a future webhook) can put one of these on a user doc.
 */
const CORROBORATING_PAID_SOURCES: ReadonlySet<EntitlementSource> = new Set<EntitlementSource>([
  "revenuecat",
  "play_billing",
  "promo",
]);

/**
 * Sources that represent a STORE relationship, and can therefore be checked
 * against RevenueCat at runtime. 'promo' is intentionally not here: a
 * console-granted comp/QA account has no store relationship at all, so
 * RevenueCat reporting "inactive" says nothing about it and must not demote it.
 */
const STORE_BACKED_SOURCES: ReadonlySet<EntitlementSource> = new Set<EntitlementSource>([
  "revenuecat",
  "play_billing",
]);

/**
 * True when the account has an app-granted trial whose end date is still in the
 * future. Fail-closed: a missing or unparseable end date counts as expired.
 * Exported because revenuecat.ts needs the same question answered before it
 * demotes a tier (it must never clobber a trial that is still running).
 */
export function hasRunningAppGrantedTrial(
  state: SubscriptionState | null | undefined,
  now: number = Date.now()
): boolean {
  if (!state?.trialEndsAt) return false;
  const endMs = Date.parse(state.trialEndsAt);
  return !Number.isNaN(endMs) && now < endMs;
}

/**
 * Resolve the *effective* tier for an account, accounting for trial expiry AND
 * for whether a stored `premium` is actually backed by anything.
 *
 * Stays PURE and SYNCHRONOUS on purpose — every UI call site (MainAppScreen,
 * ProgressScreen, TrainingScreen, ProfileDrawer, VaelorPlusSection) calls this
 * during render. The store check is therefore passed IN as an already-resolved
 * value rather than awaited here.
 *
 * ── State table (why a stored `premium` is no longer trusted blindly) ─────────
 * Before this change, `premium` was returned unconditionally, so a subscriber who
 * cancelled in the Play Store kept Plus forever: revenuecat.ts's no-entitlement
 * branch only rewrote `entitlementSource` and nothing ever wrote the tier back.
 *
 * Every state that exists in the wild today, and how it resolves:
 *
 *  1. tier=premium, source=revenuecat, verification=active
 *     → premium. Live, paying subscriber. (Also covers the store's own intro/
 *       trial phase, which RevenueCat reports as an active entitlement.)
 *  2. tier=premium, source=revenuecat, verification=inactive
 *     → THE CHURN BUG. Cancelled / lapsed / refunded. Demoted to free (or to the
 *       remainder of a still-running app-granted trial, if any).
 *  3. tier=premium, source=revenuecat, verification=unknown  (offline, or web)
 *     → premium. The source corroborates it and we have no evidence against it;
 *       demoting here would punish every paying user who opens the app on a
 *       plane. Bounded exposure: the next successful store check demotes them.
 *  4. tier=premium, source=none/undefined, ANY verification
 *     → free. This is the churned state as it is actually PERSISTED today
 *       (revenuecat.ts already writes entitlementSource:'none' on the
 *       no-entitlement path while leaving the tier at premium), and it is also
 *       what a hand-forged `subscriptionTier:"premium"` write looks like. Fails
 *       closed, per this module's top-of-file design rule.
 *  5. tier=premium, source=promo
 *     → premium, and NEVER store-verified. Comp/QA/support grants (including the
 *       dev QA account) have no store relationship; only a trusted writer can set
 *       'promo' once firestore.rules is deployed.
 *  6. verification=active with ANY stored state (even tier=free)
 *     → premium. RevenueCat is the runtime authority for paid access, so a real
 *       purchase works even though firestore.rules now refuses to let the client
 *       persist `premium` to its own user doc.
 *  7. tier=trial → unchanged behaviour: valid until trialEndsAt, then free.
 *
 * MIGRATION SAFETY (checked before shipping): Vaelor Plus has not launched, so
 * there are no legacy paid accounts predating the `entitlementSource` field —
 * every genuine subscriber will have been written by mapCustomerInfoToSubscriptionState,
 * which always sets source='revenuecat' alongside tier='premium' (case 1/3). The
 * one manually-granted account (the dev QA account, premium set by hand in the
 * Firebase console) has NO entitlementSource and would fall into case 4; it must
 * be given `entitlementSource: "promo"` in the console (case 5) or it will
 * correctly-but-inconveniently resolve to free. That console edit is listed as a
 * required manual step. No other in-the-wild state can be wrongly demoted.
 *
 * @param state         Subscription fields from the user doc (any may be undefined).
 * @param now           Current epoch ms (injectable for testing); defaults to Date.now().
 * @param verification  Live store check, if the caller has one. Defaults to
 *                      "unknown", which preserves the pre-existing behaviour for
 *                      every call site that does not pass it.
 * @returns The tier the app should treat the user as right now.
 */
export function resolveEffectiveTier(
  state: SubscriptionState | null | undefined,
  now: number = Date.now(),
  verification: PaidEntitlementVerification = "unknown"
): SubscriptionTier {
  // Case 6: the store is the authority for paid access. An active entitlement
  // outranks whatever the (untrusted) user doc happens to say.
  if (verification === "active") return "premium";

  if (!state || !state.subscriptionTier) return DEFAULT_TIER;

  if (state.subscriptionTier === "premium") {
    const source = state.entitlementSource;
    const corroborated = !!source && CORROBORATING_PAID_SOURCES.has(source);
    const contradictedByStore =
      verification === "inactive" && !!source && STORE_BACKED_SOURCES.has(source);

    // Cases 1, 3, 5.
    if (corroborated && !contradictedByStore) return "premium";

    // Cases 2 and 4 — demote. A user who converted early and then cancelled may
    // still be inside the app-granted trial window they never used up; fall back
    // to that rather than dropping them straight to free.
    return hasRunningAppGrantedTrial(state, now) ? "trial" : "free";
  }

  if (state.subscriptionTier === "trial") {
    // A trial with no/invalid end date is treated as expired (fail-closed).
    return hasRunningAppGrantedTrial(state, now) ? "trial" : "free";
  }

  // "free", plus any unrecognised value that reached Firestore — fail closed.
  return DEFAULT_TIER;
}

/**
 * Intentionally enabled for the free launch (keep true until paid monetization
 * launches). When true, all users receive Vaelor Plus access regardless of
 * subscription, trial, or expiry status, and daily usage limits are bypassed.
 * Set to false to re-enable subscription paywalls and gating.
 */
export const TEMPORARY_ALL_ACCESS_OVERRIDE = true;

/** True when the resolved tier unlocks Vaelor Plus surfaces (trial or paid). */
export function isPremiumAccess(
  state: SubscriptionState | null | undefined,
  now: number = Date.now(),
  verification: PaidEntitlementVerification = "unknown"
): boolean {
  // TODO / FUTURE-MONETIZATION: Gating disabled temporarily for open access.
  if (TEMPORARY_ALL_ACCESS_OVERRIDE) return true;
  return PLUS_TIERS.has(resolveEffectiveTier(state, now, verification));
}

/** True when a specific Vaelor Plus feature should show its locked/upgrade state. */
export function isVaelorPlusFeatureLocked(
  _feature: VaelorPlusFeature,
  state: SubscriptionState | null | undefined,
  now: number = Date.now(),
  verification: PaidEntitlementVerification = "unknown"
): boolean {
  // TODO / FUTURE-MONETIZATION: Feature locking disabled temporarily for open access.
  if (TEMPORARY_ALL_ACCESS_OVERRIDE) return false;
  return !isPremiumAccess(state, now, verification);
}

/**
 * Strips the fields that firestore.rules refuses to accept from a client write,
 * so a legitimate purchase does not produce a permission-denied error (and the
 * user-facing "sync failed" toast that goes with it) on every launch.
 *
 * `subscriptionTier: "premium"` and any store/comp entitlementSource are writable
 * only by a trusted party; the client keeps them in React state + localStorage for
 * this session, and RevenueCat re-establishes them on every launch via
 * verifyPaidEntitlement. Everything else (trial fields, hasSeenTrialExpiry,
 * demotions to free/trial) passes through untouched.
 *
 * Callers that persist a SubscriptionState patch to Firestore (App.tsx's
 * applyCustomerInfo → firebase.ts's updateSubscriptionState) must pass the patch
 * through this first.
 */
export function toPersistableSubscriptionPatch(
  patch: Partial<SubscriptionState>
): Partial<SubscriptionState> {
  const out: Partial<SubscriptionState> = { ...patch };
  if (out.subscriptionTier === "premium") delete out.subscriptionTier;
  if (out.entitlementSource && out.entitlementSource !== "none") delete out.entitlementSource;
  return out;
}

/**
 * Builds the SubscriptionState patch that grants a fresh Vaelor Plus trial.
 * Pure function — caller is responsible for writing it to Firestore/localStorage
 * and for only calling this once per account (checked via hasUsedTrial).
 */
export function startVaelorPlusTrial(now: number = Date.now()): SubscriptionState {
  const start = new Date(now);
  const end = new Date(now + TRIAL_DURATION_DAYS * 24 * 60 * 60 * 1000);
  return {
    subscriptionTier: "trial",
    trialStartedAt: start.toISOString(),
    trialEndsAt: end.toISOString(),
    entitlementSource: "none",
    hasUsedTrial: true,
  };
}

/** Whole days remaining in an active trial. 0 if not in trial or already expired. */
export function trialDaysRemaining(
  state: SubscriptionState | null | undefined,
  now: number = Date.now()
): number {
  if (resolveEffectiveTier(state, now) !== "trial" || !state?.trialEndsAt) return 0;
  const endMs = Date.parse(state.trialEndsAt);
  if (Number.isNaN(endMs)) return 0;
  return Math.max(0, Math.ceil((endMs - now) / (24 * 60 * 60 * 1000)));
}

/**
 * True the moment a trial has lapsed into free but the one-time expiry screen
 * hasn't been shown yet. Distinguishes "just expired, never subscribed" from
 * "always been free" so long-time free users never see the expiry screen.
 */
export function shouldShowTrialExpiryScreen(
  state: SubscriptionState | null | undefined,
  now: number = Date.now()
): boolean {
  // TODO / FUTURE-MONETIZATION: Disabled during temporary open-access override so users are not blocked by expiry screen.
  if (TEMPORARY_ALL_ACCESS_OVERRIDE) return false;
  if (!state) return false;
  const effective = resolveEffectiveTier(state, now);
  const trialLapsed = state.subscriptionTier === "trial" && effective === "free";
  return trialLapsed && !state.hasSeenTrialExpiry;
}

/** CTA copy depends on whether this account has ever had a trial. */
export function nextTrialCtaLabel(state: SubscriptionState | null | undefined): "Start free trial" | "Subscribe" {
  return state?.hasUsedTrial ? "Subscribe" : "Start free trial";
}
