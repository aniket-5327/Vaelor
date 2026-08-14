/**
 * Entitlement resolution — who is treated as a paying customer, and why.
 *
 * This is the highest-stakes pure logic in the repo. A wrong answer here is
 * either a paying user locked out of what they bought, or a non-paying user
 * (or a forged user document) let in. There is no backend to arbitrate either
 * way: `subscriptionTier` on the user doc is written by the user's own
 * Firestore client, so this module treats it as an UNTRUSTED CACHE and
 * corroborates it. These tests are what stop that corroboration from being
 * quietly simplified away — every check below removes an attack or a churn
 * path, and removing one is invisible in a diff review because the code still
 * reads sensibly afterwards.
 *
 * The structure mirrors the state table in subscription.ts's own doc comment.
 * That table is the spec; cases 1–7 below are it, executable. If you change
 * the table, change these, and say which case you changed.
 *
 * Everything here is pure — no storage, no network, no clock. `now` and the
 * store verification are both injected, so nothing is timing-dependent.
 */

import { describe, expect, it } from "vitest";
import { EntitlementSource, SubscriptionState, SubscriptionTier, VaelorPlusFeature } from "../types";
import {
  DEFAULT_TIER,
  TRIAL_DURATION_DAYS,
  VAELOR_PLUS_FEATURES,
  hasRunningAppGrantedTrial,
  isPremiumAccess,
  isVaelorPlusFeatureLocked,
  nextTrialCtaLabel,
  resolveEffectiveTier,
  shouldShowTrialExpiryScreen,
  startVaelorPlusTrial,
  toPersistableSubscriptionPatch,
  trialDaysRemaining,
} from "./subscription";

const NOW = Date.UTC(2026, 7, 5, 12, 0, 0);
const DAY = 24 * 60 * 60 * 1000;

/** ISO timestamp `offsetMs` away from NOW. */
const iso = (offsetMs: number) => new Date(NOW + offsetMs).toISOString();

const state = (overrides: Partial<SubscriptionState> = {}): SubscriptionState => ({ ...overrides });

/** A trial that is still running (ends in 10 days). */
const runningTrial = (extra: Partial<SubscriptionState> = {}) =>
  state({ subscriptionTier: "trial", trialEndsAt: iso(10 * DAY), hasUsedTrial: true, ...extra });

/** A trial that ended yesterday. */
const lapsedTrial = (extra: Partial<SubscriptionState> = {}) =>
  state({ subscriptionTier: "trial", trialEndsAt: iso(-1 * DAY), hasUsedTrial: true, ...extra });

describe("resolveEffectiveTier — the state table, case by case", () => {
  it("case 1: premium + revenuecat + active store check → premium", () => {
    const s = state({ subscriptionTier: "premium", entitlementSource: "revenuecat" });
    expect(resolveEffectiveTier(s, NOW, "active")).toBe("premium");
  });

  it("case 2 (THE CHURN BUG): premium + revenuecat + store says inactive → free", () => {
    // A subscriber who cancelled in the Play Store used to keep Plus forever:
    // the no-entitlement branch only rewrote entitlementSource, and nothing
    // ever wrote the tier back down.
    const s = state({ subscriptionTier: "premium", entitlementSource: "revenuecat" });
    expect(resolveEffectiveTier(s, NOW, "inactive")).toBe("free");
  });

  it("case 2b: a cancelled subscriber still inside an unused trial falls back to trial, not free", () => {
    const s = state({
      subscriptionTier: "premium",
      entitlementSource: "revenuecat",
      trialEndsAt: iso(5 * DAY),
    });
    expect(resolveEffectiveTier(s, NOW, "inactive")).toBe("trial");
  });

  it("case 3: premium + revenuecat + store unreachable → premium", () => {
    // Demoting here would punish every paying user who opens the app on a
    // plane. Exposure is bounded: the next successful check demotes them.
    const s = state({ subscriptionTier: "premium", entitlementSource: "revenuecat" });
    expect(resolveEffectiveTier(s, NOW, "unknown")).toBe("premium");
  });

  it("case 4: premium with NO entitlement source → free, whatever the store says", () => {
    // This is both the churned state as actually persisted, and exactly what a
    // hand-forged `subscriptionTier: "premium"` write looks like.
    const forged = state({ subscriptionTier: "premium" });
    expect(resolveEffectiveTier(forged, NOW, "unknown")).toBe("free");
    expect(resolveEffectiveTier(forged, NOW, "inactive")).toBe("free");
  });

  it("case 4b: premium + source 'none' → free", () => {
    // 'none' is what revenuecat.ts writes when the store reports no
    // entitlement, so premium+none is the fingerprint of a lapsed subscriber.
    const s = state({ subscriptionTier: "premium", entitlementSource: "none" });
    expect(resolveEffectiveTier(s, NOW, "unknown")).toBe("free");
  });

  it("case 5: a promo grant stays premium even when the store reports inactive", () => {
    // A console-granted comp/QA account has no store relationship at all, so
    // RevenueCat saying "inactive" says nothing about it and must not demote it.
    const s = state({ subscriptionTier: "premium", entitlementSource: "promo" });
    expect(resolveEffectiveTier(s, NOW, "inactive")).toBe("premium");
    expect(resolveEffectiveTier(s, NOW, "unknown")).toBe("premium");
  });

  it("case 6: an active store check outranks the stored document entirely", () => {
    // firestore.rules refuses to let the client persist `premium` to its own
    // doc, so a real purchase MUST work from the store check alone.
    expect(resolveEffectiveTier(state({ subscriptionTier: "free" }), NOW, "active")).toBe("premium");
    expect(resolveEffectiveTier(null, NOW, "active")).toBe("premium");
    expect(resolveEffectiveTier(lapsedTrial(), NOW, "active")).toBe("premium");
  });

  it("case 7: a trial is valid until trialEndsAt, then free", () => {
    expect(resolveEffectiveTier(runningTrial(), NOW)).toBe("trial");
    expect(resolveEffectiveTier(lapsedTrial(), NOW)).toBe("free");
  });

  it("play_billing corroborates like revenuecat, and is demoted by the store like it too", () => {
    const s = state({ subscriptionTier: "premium", entitlementSource: "play_billing" });
    expect(resolveEffectiveTier(s, NOW, "unknown")).toBe("premium");
    expect(resolveEffectiveTier(s, NOW, "inactive")).toBe("free");
  });
});

describe("resolveEffectiveTier fails closed on anything it does not understand", () => {
  it("returns free for null, undefined and an empty document", () => {
    expect(resolveEffectiveTier(null, NOW)).toBe(DEFAULT_TIER);
    expect(resolveEffectiveTier(undefined, NOW)).toBe(DEFAULT_TIER);
    expect(resolveEffectiveTier(state(), NOW)).toBe(DEFAULT_TIER);
  });

  it("returns free for a tier value that is not one of the three known ones", () => {
    // Firestore has no schema. Anything can arrive in this field.
    const junk = { subscriptionTier: "lifetime_vip" as unknown as SubscriptionTier };
    expect(resolveEffectiveTier(junk, NOW)).toBe("free");
  });

  it("returns free for an entitlementSource that is not a known source", () => {
    const junk = state({
      subscriptionTier: "premium",
      entitlementSource: "self_granted" as unknown as EntitlementSource,
    });
    expect(resolveEffectiveTier(junk, NOW)).toBe("free");
  });

  it("treats a trial with a missing or unparseable end date as expired", () => {
    expect(resolveEffectiveTier(state({ subscriptionTier: "trial" }), NOW)).toBe("free");
    expect(resolveEffectiveTier(state({ subscriptionTier: "trial", trialEndsAt: null }), NOW)).toBe("free");
    expect(resolveEffectiveTier(state({ subscriptionTier: "trial", trialEndsAt: "soon" }), NOW)).toBe("free");
  });
});

describe("hasRunningAppGrantedTrial", () => {
  it("is true only while the end date is still ahead", () => {
    expect(hasRunningAppGrantedTrial(state({ trialEndsAt: iso(1) }), NOW)).toBe(true);
    expect(hasRunningAppGrantedTrial(state({ trialEndsAt: iso(-1) }), NOW)).toBe(false);
  });

  it("is false at the exact moment the trial ends", () => {
    // The comparison is `now < endMs`. Pinned because an off-by-one to `<=`
    // here would hand out one extra millisecond of Plus — harmless — while
    // flipping it the other way would cut a trial a day short, which is not.
    expect(hasRunningAppGrantedTrial(state({ trialEndsAt: iso(0) }), NOW)).toBe(false);
  });

  it("is false when there is no end date at all", () => {
    expect(hasRunningAppGrantedTrial(null, NOW)).toBe(false);
    expect(hasRunningAppGrantedTrial(state(), NOW)).toBe(false);
    expect(hasRunningAppGrantedTrial(state({ trialEndsAt: "not a date" }), NOW)).toBe(false);
  });
});

describe("isPremiumAccess and feature gating (temporary all-access override)", () => {
  it("grants premium access to all states during temporary open access override", () => {
    expect(isPremiumAccess(runningTrial(), NOW)).toBe(true);
    expect(isPremiumAccess(state({ subscriptionTier: "premium", entitlementSource: "promo" }), NOW)).toBe(true);
    expect(isPremiumAccess(state({ subscriptionTier: "free" }), NOW)).toBe(true);
    expect(isPremiumAccess(null, NOW)).toBe(true);
  });

  it("unlocks every listed Plus feature for free, trial, and store-verified users during temporary override", () => {
    const features = Object.keys(VAELOR_PLUS_FEATURES) as VaelorPlusFeature[];
    expect(features.length).toBeGreaterThan(0);

    for (const feature of features) {
      expect(isVaelorPlusFeatureLocked(feature, state({ subscriptionTier: "free" }), NOW)).toBe(false);
      expect(isVaelorPlusFeatureLocked(feature, runningTrial(), NOW)).toBe(false);
    }
  });

  it("unlocks features regardless of store check or document tier during temporary override", () => {
    expect(isVaelorPlusFeatureLocked("recoveryScore", state({ subscriptionTier: "free" }), NOW, "active")).toBe(false);
  });

  it("does not lock features even for a cancelled subscriber during temporary override", () => {
    const churned = state({ subscriptionTier: "premium", entitlementSource: "revenuecat" });
    expect(isVaelorPlusFeatureLocked("mealTemplates", churned, NOW, "inactive")).toBe(false);
  });
});

describe("toPersistableSubscriptionPatch — what the client is allowed to write", () => {
  // firestore.rules rejects these fields from a client write. Sending them
  // anyway produces permission-denied and a "sync failed" toast on every
  // launch for a legitimately paying user.

  it("strips a premium tier", () => {
    expect(toPersistableSubscriptionPatch({ subscriptionTier: "premium" })).toEqual({});
  });

  it("strips any entitlement source except 'none'", () => {
    expect(toPersistableSubscriptionPatch({ entitlementSource: "revenuecat" })).toEqual({});
    expect(toPersistableSubscriptionPatch({ entitlementSource: "play_billing" })).toEqual({});
    expect(toPersistableSubscriptionPatch({ entitlementSource: "promo" })).toEqual({});
  });

  it("keeps 'none', which is how a demotion is recorded", () => {
    expect(toPersistableSubscriptionPatch({ entitlementSource: "none" })).toEqual({ entitlementSource: "none" });
  });

  it("passes trial fields and demotions through untouched", () => {
    const patch: Partial<SubscriptionState> = {
      subscriptionTier: "trial",
      trialStartedAt: iso(0),
      trialEndsAt: iso(45 * DAY),
      hasUsedTrial: true,
      hasSeenTrialExpiry: true,
    };
    expect(toPersistableSubscriptionPatch(patch)).toEqual(patch);
    expect(toPersistableSubscriptionPatch({ subscriptionTier: "free" })).toEqual({ subscriptionTier: "free" });
  });

  it("does not mutate the patch it was given", () => {
    const patch: Partial<SubscriptionState> = { subscriptionTier: "premium", entitlementSource: "revenuecat" };
    toPersistableSubscriptionPatch(patch);
    expect(patch).toEqual({ subscriptionTier: "premium", entitlementSource: "revenuecat" });
  });
});

describe("the trial lifecycle, end to end", () => {
  it("startVaelorPlusTrial grants exactly TRIAL_DURATION_DAYS", () => {
    const granted = startVaelorPlusTrial(NOW);

    expect(granted.subscriptionTier).toBe("trial");
    expect(granted.hasUsedTrial).toBe(true);
    // 'none' on purpose: an app-granted trial is not a store relationship, and
    // must never be mistaken for one that corroborates paid access.
    expect(granted.entitlementSource).toBe("none");
    expect(Date.parse(granted.trialEndsAt!) - Date.parse(granted.trialStartedAt!))
      .toBe(TRIAL_DURATION_DAYS * DAY);
  });

  it("stays trial for the whole window and becomes free the moment it ends", () => {
    const granted = startVaelorPlusTrial(NOW);

    expect(resolveEffectiveTier(granted, NOW)).toBe("trial");
    expect(resolveEffectiveTier(granted, NOW + 44 * DAY)).toBe("trial");
    expect(resolveEffectiveTier(granted, NOW + TRIAL_DURATION_DAYS * DAY)).toBe("free");
    expect(resolveEffectiveTier(granted, NOW + 100 * DAY)).toBe("free");
  });

  it("a granted trial does NOT count as corroborated paid access", () => {
    // The trial writes entitlementSource 'none'. If 'none' ever started
    // corroborating, every account that has ever trialled would resolve to
    // premium forever.
    const granted = startVaelorPlusTrial(NOW);
    const laterForged = { ...granted, subscriptionTier: "premium" as SubscriptionTier };
    expect(resolveEffectiveTier(laterForged, NOW + 100 * DAY)).toBe("free");
  });

  it("counts down whole days remaining", () => {
    const granted = startVaelorPlusTrial(NOW);
    expect(trialDaysRemaining(granted, NOW)).toBe(TRIAL_DURATION_DAYS);
    expect(trialDaysRemaining(granted, NOW + 44.5 * DAY)).toBe(1);
    expect(trialDaysRemaining(granted, NOW + TRIAL_DURATION_DAYS * DAY)).toBe(0);
  });

  it("reports 0 days for anyone not actually in a trial", () => {
    expect(trialDaysRemaining(null, NOW)).toBe(0);
    expect(trialDaysRemaining(lapsedTrial(), NOW)).toBe(0);
    expect(trialDaysRemaining(state({ subscriptionTier: "free" }), NOW)).toBe(0);
    expect(trialDaysRemaining(
      state({ subscriptionTier: "premium", entitlementSource: "revenuecat" }), NOW,
    )).toBe(0);
  });
});

describe("the one-time trial expiry screen", () => {
  it("is bypassed during temporary all-access override so lapsed trials do not block users", () => {
    expect(shouldShowTrialExpiryScreen(lapsedTrial(), NOW)).toBe(false);
    expect(shouldShowTrialExpiryScreen(runningTrial(), NOW)).toBe(false);
  });

  it("never shows again once it has been seen", () => {
    expect(shouldShowTrialExpiryScreen(lapsedTrial({ hasSeenTrialExpiry: true }), NOW)).toBe(false);
  });

  it("never shows to a user who has always been free", () => {
    // The whole reason this function checks the STORED tier rather than the
    // resolved one: a long-time free user resolves to free too.
    expect(shouldShowTrialExpiryScreen(state({ subscriptionTier: "free" }), NOW)).toBe(false);
    expect(shouldShowTrialExpiryScreen(state(), NOW)).toBe(false);
    expect(shouldShowTrialExpiryScreen(null, NOW)).toBe(false);
  });

  it("does not show to a demoted subscriber — that is a different screen", () => {
    const churned = state({ subscriptionTier: "premium", entitlementSource: "none" });
    expect(shouldShowTrialExpiryScreen(churned, NOW)).toBe(false);
  });
});

describe("nextTrialCtaLabel", () => {
  it("offers a trial only to accounts that have never had one", () => {
    expect(nextTrialCtaLabel(state())).toBe("Start free trial");
    expect(nextTrialCtaLabel(null)).toBe("Start free trial");
    expect(nextTrialCtaLabel(state({ hasUsedTrial: true }))).toBe("Subscribe");
    expect(nextTrialCtaLabel(lapsedTrial())).toBe("Subscribe");
  });
});
