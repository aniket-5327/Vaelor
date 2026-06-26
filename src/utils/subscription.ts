/**
 * subscription — single source of truth for entitlement resolution.
 *
 * v1 has NO billing. Every account is `free`. This module exists so the future
 * Google Play Billing / RevenueCat layer can be dropped in without rewriting the
 * UI: write the real tier + trial dates onto the user doc, and `resolveEffectiveTier`
 * will gate access correctly. Until then, `DEFAULT_TIER` is the only value any
 * surface should assume.
 *
 * Design rules:
 *  - New accounts are created as `free` (see firebase.ts). A `trial` is never
 *    auto-granted in v1 because nothing enforces its expiry server-side.
 *  - An expired trial resolves to `free` (fail-closed): if billing is ever added
 *    and a client clock is wrong, the worst case is a user loses premium access,
 *    never that a non-paying user keeps it.
 */

import { SubscriptionTier, SubscriptionState } from "../types";

/** The tier every v1 account resolves to until a billing layer is integrated. */
export const DEFAULT_TIER: SubscriptionTier = "free";

/** Tiers that unlock premium-only surfaces. Centralised so gating never drifts. */
const PREMIUM_TIERS: ReadonlySet<SubscriptionTier> = new Set<SubscriptionTier>(["trial", "premium"]);

/**
 * Resolve the *effective* tier for an account, accounting for trial expiry.
 *
 * @param state  Subscription fields from the user doc (any may be undefined in v1).
 * @param now    Current epoch ms (injectable for testing); defaults to Date.now().
 * @returns The tier the app should treat the user as right now.
 */
export function resolveEffectiveTier(
  state: SubscriptionState | null | undefined,
  now: number = Date.now()
): SubscriptionTier {
  if (!state || !state.subscriptionTier) return DEFAULT_TIER;

  if (state.subscriptionTier === "trial") {
    // A trial with no/!valid end date is treated as expired (fail-closed).
    const endMs = state.trialEndsAt ? Date.parse(state.trialEndsAt) : NaN;
    if (Number.isNaN(endMs) || now >= endMs) return "free";
    return "trial";
  }

  return state.subscriptionTier;
}

/** True when the resolved tier unlocks premium-only features. */
export function isPremiumAccess(
  state: SubscriptionState | null | undefined,
  now: number = Date.now()
): boolean {
  return PREMIUM_TIERS.has(resolveEffectiveTier(state, now));
}
