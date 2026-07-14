/**
 * revenuecat — thin wrapper around @revenuecat/purchases-capacitor for Vaelor
 * Plus. This module ONLY talks to RevenueCat/the store; it never writes to
 * Firestore directly (that stays firebase.ts's job — see updateSubscriptionState).
 *
 * Relationship to the trial: the 45-day Vaelor Plus trial is APP-GRANTED
 * (subscription.ts: startVaelorPlusTrial), written straight to Firestore at
 * onboarding completion, with no store/RevenueCat involvement and no card on
 * file — that's what "no card required" means. RevenueCat only enters once a
 * user actually purchases (to convert early during trial, or after it lapses).
 * A RevenueCat-confirmed purchase always maps to `premium` + entitlementSource
 * 'revenuecat'; the app-granted trial always stays entitlementSource 'none'.
 *
 * BLOCKED without manual setup — see the final report for exact steps:
 *   - VITE_REVENUECAT_API_KEY_ANDROID must be set (RevenueCat dashboard).
 *   - Products vaelor_plus_monthly / vaelor_plus_yearly must exist in Play
 *     Console AND be attached to a RevenueCat offering.
 *   - Entitlement `vaelor_plus` must exist in RevenueCat, linked to both products.
 * Until then, REVENUECAT_CONFIGURED is false and every export below no-ops
 * safely (mirrors the existing isFirebaseSetupPlaceholder tolerance pattern) —
 * the rest of the app must never assume RevenueCat is reachable.
 */

import { Purchases, LOG_LEVEL } from "@revenuecat/purchases-capacitor";
import type { CustomerInfo, PurchasesPackage, PurchasesOffering } from "@revenuecat/purchases-capacitor";
import { Capacitor } from "@capacitor/core";
import { SubscriptionState } from "../types";

export const VAELOR_PLUS_ENTITLEMENT_ID = "vaelor_plus";
export const VAELOR_PLUS_MONTHLY_PRODUCT_ID = "vaelor_plus_monthly";
export const VAELOR_PLUS_YEARLY_PRODUCT_ID = "vaelor_plus_yearly";

const REVENUECAT_API_KEY_ANDROID = import.meta.env.VITE_REVENUECAT_API_KEY_ANDROID || "";

/** False until a real RevenueCat API key is provided — see module doc for setup steps. */
export const REVENUECAT_CONFIGURED = !!REVENUECAT_API_KEY_ANDROID;

let didConfigure = false;

/** Call once, after a Firebase UID is known (native platform only — RevenueCat is not used on web). */
export async function initRevenueCat(uid: string): Promise<void> {
  if (!REVENUECAT_CONFIGURED || !Capacitor.isNativePlatform() || didConfigure) return;
  try {
    await Purchases.setLogLevel({ level: import.meta.env.DEV ? LOG_LEVEL.DEBUG : LOG_LEVEL.INFO });
    await Purchases.configure({ apiKey: REVENUECAT_API_KEY_ANDROID, appUserID: uid });
    didConfigure = true;
  } catch (err) {
    console.error("[Vaelor Plus] RevenueCat configure failed:", err);
  }
}

/**
 * Re-points the configured RevenueCat SDK at a (possibly different) Firebase uid.
 * `configure` can only run once per session, so an account switch WITHIN a session
 * (log out A → log in B, no app reload) must go through logIn to move the
 * appUserID from A to B — otherwise B inherits A's entitlement and any purchase B
 * makes is attributed to A. No-op until the SDK is configured (native + keyed).
 */
export async function logInRevenueCat(uid: string): Promise<void> {
  if (!REVENUECAT_CONFIGURED || !Capacitor.isNativePlatform() || !didConfigure) return;
  try {
    await Purchases.logIn({ appUserID: uid });
  } catch (err) {
    console.error("[Vaelor Plus] RevenueCat logIn failed:", err);
  }
}

/**
 * Detaches the RevenueCat SDK from the current user (reverts to an anonymous
 * appUserID) on sign-out, so a subsequent different-account sign-in on the same
 * device does not surface the previous user's entitlement. No-op until configured.
 */
export async function logOutRevenueCat(): Promise<void> {
  if (!REVENUECAT_CONFIGURED || !Capacitor.isNativePlatform() || !didConfigure) return;
  try {
    await Purchases.logOut();
  } catch (err) {
    console.error("[Vaelor Plus] RevenueCat logOut failed:", err);
  }
}

/** Fetches the current offering's monthly/yearly packages. Null fields mean that product isn't set up yet in RevenueCat. */
export async function getVaelorPlusPackages(): Promise<{ monthly: PurchasesPackage | null; yearly: PurchasesPackage | null }> {
  if (!REVENUECAT_CONFIGURED || !didConfigure) return { monthly: null, yearly: null };
  try {
    const { current } = await Purchases.getOfferings();
    const offering: PurchasesOffering | null = current;
    return {
      monthly: offering?.monthly ?? null,
      yearly: offering?.annual ?? null,
    };
  } catch (err) {
    console.error("[Vaelor Plus] getOfferings failed:", err);
    return { monthly: null, yearly: null };
  }
}

export type PurchaseOutcome =
  | { status: "success"; customerInfo: CustomerInfo }
  | { status: "cancelled" }
  | { status: "error"; message: string };

export async function purchaseVaelorPlus(pkg: PurchasesPackage): Promise<PurchaseOutcome> {
  if (!REVENUECAT_CONFIGURED) {
    return { status: "error", message: "Vaelor Plus purchasing isn't configured yet." };
  }
  try {
    const result = await Purchases.purchasePackage({ aPackage: pkg });
    return { status: "success", customerInfo: result.customerInfo };
  } catch (err) {
    const e = err as { userCancelled?: boolean; message?: string };
    if (e?.userCancelled) return { status: "cancelled" };
    return { status: "error", message: e?.message || "Purchase couldn't be completed." };
  }
}

export type RestoreOutcome =
  | { status: "success"; customerInfo: CustomerInfo }
  | { status: "error"; message: string };

export async function restoreVaelorPlusPurchases(): Promise<RestoreOutcome> {
  if (!REVENUECAT_CONFIGURED) {
    return { status: "error", message: "Vaelor Plus purchasing isn't configured yet." };
  }
  try {
    const { customerInfo } = await Purchases.restorePurchases();
    return { status: "success", customerInfo };
  } catch (err) {
    const e = err as { message?: string };
    return { status: "error", message: e?.message || "Restore couldn't be completed." };
  }
}

export async function getCurrentCustomerInfo(): Promise<CustomerInfo | null> {
  if (!REVENUECAT_CONFIGURED || !didConfigure) return null;
  try {
    const { customerInfo } = await Purchases.getCustomerInfo();
    return customerInfo;
  } catch (err) {
    console.error("[Vaelor Plus] getCustomerInfo failed:", err);
    return null;
  }
}

/**
 * Registers a listener that fires whenever RevenueCat's view of the customer
 * changes (purchase, renewal, cancellation, billing-issue grace period, etc).
 * Caller is responsible for mapping the result via mapCustomerInfoToSubscriptionState
 * and persisting it (firebase.ts: updateSubscriptionState) — this module never
 * writes to Firestore itself.
 */
export function onCustomerInfoChange(listener: (info: CustomerInfo) => void): void {
  if (!REVENUECAT_CONFIGURED) return;
  Purchases.addCustomerInfoUpdateListener(listener);
}

/**
 * Translates RevenueCat's CustomerInfo into Vaelor's SubscriptionState. A
 * RevenueCat-active entitlement always means a real store relationship
 * (premium), including while the STORE's own trial/intro-price phase is
 * active (periodType TRIAL/INTRO) — that is distinct from, and does not
 * overwrite, the app-granted pre-purchase trial's history.
 */
export function mapCustomerInfoToSubscriptionState(info: CustomerInfo): Partial<SubscriptionState> {
  const entitlement = info.entitlements.active[VAELOR_PLUS_ENTITLEMENT_ID];
  if (!entitlement) {
    // No active RevenueCat entitlement. Do not force the tier back to `free`
    // here — an app-granted trial still in progress must keep resolving via
    // subscription.ts's own trialEndsAt check, not be clobbered by an absent
    // store relationship. Only entitlementSource is corrected.
    return { entitlementSource: "none" };
  }
  return {
    subscriptionTier: "premium",
    entitlementSource: "revenuecat",
    hasUsedTrial: true,
  };
}
