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
 */

import { SubscriptionTier, SubscriptionState, VaelorPlusFeature } from "../types";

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
    benefit: "One score that flags overtraining before you feel it — from your sleep, nutrition and consistency.",
  },
  weeklyReport: {
    title: "Weekly Intelligence Reports are a Vaelor Plus feature",
    benefit: "A structured readout of your week, every week — what moved, what didn't, and why.",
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
 * Resolve the *effective* tier for an account, accounting for trial expiry.
 *
 * @param state  Subscription fields from the user doc (any may be undefined).
 * @param now    Current epoch ms (injectable for testing); defaults to Date.now().
 * @returns The tier the app should treat the user as right now.
 */
export function resolveEffectiveTier(
  state: SubscriptionState | null | undefined,
  now: number = Date.now()
): SubscriptionTier {
  if (!state || !state.subscriptionTier) return DEFAULT_TIER;

  if (state.subscriptionTier === "trial") {
    // A trial with no/invalid end date is treated as expired (fail-closed).
    const endMs = state.trialEndsAt ? Date.parse(state.trialEndsAt) : NaN;
    if (Number.isNaN(endMs) || now >= endMs) return "free";
    return "trial";
  }

  return state.subscriptionTier;
}

/** True when the resolved tier unlocks Vaelor Plus surfaces (trial or paid). */
export function isPremiumAccess(
  state: SubscriptionState | null | undefined,
  now: number = Date.now()
): boolean {
  return PLUS_TIERS.has(resolveEffectiveTier(state, now));
}

/** True when a specific Vaelor Plus feature should show its locked/upgrade state. */
export function isVaelorPlusFeatureLocked(
  _feature: VaelorPlusFeature,
  state: SubscriptionState | null | undefined,
  now: number = Date.now()
): boolean {
  // Every listed feature is gated identically today (no per-feature tiers yet);
  // the feature param exists so a future split (e.g. Plus vs Plus+) is a
  // one-line change here, not a UI-wide refactor.
  return !isPremiumAccess(state, now);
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
  if (!state) return false;
  const effective = resolveEffectiveTier(state, now);
  const trialLapsed = state.subscriptionTier === "trial" && effective === "free";
  return trialLapsed && !state.hasSeenTrialExpiry;
}

/** CTA copy depends on whether this account has ever had a trial. */
export function nextTrialCtaLabel(state: SubscriptionState | null | undefined): "Start free trial" | "Subscribe" {
  return state?.hasUsedTrial ? "Subscribe" : "Start free trial";
}
