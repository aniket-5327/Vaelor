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
 *
 * RUNTIME AUTHORITY FOR PAID ACCESS (added in the pre-launch audit): because
 * Vaelor has no backend, the Firestore `subscriptionTier` field is written by the
 * user's own client and must be treated as an untrusted cache. This module is the
 * closest thing to an authority available: verifyPaidEntitlement() asks RevenueCat
 * itself, and getCachedPaidEntitlementVerification() exposes the last answer
 * synchronously for render-time gating. Both are safe to call on web / before
 * configure() — they return "unknown", which makes subscription.ts fall back to
 * the stored value rather than demoting a paying user.
 * This is a MITIGATION, NOT A CRYPTOGRAPHIC GUARANTEE: everything here runs on a
 * device the user controls. The real fix is a RevenueCat webhook writing
 * entitlement server-side as the sole writer, with the client locked out.
 */

import { Purchases, LOG_LEVEL } from "@revenuecat/purchases-capacitor";
import type { CustomerInfo, PurchasesPackage, PurchasesOffering } from "@revenuecat/purchases-capacitor";
import { Capacitor } from "@capacitor/core";
import { SubscriptionState } from "../types";
import { hasRunningAppGrantedTrial } from "./subscription";
import type { PaidEntitlementVerification } from "./subscription";

export const VAELOR_PLUS_ENTITLEMENT_ID = "vaelor_plus";
/** @public */
export const VAELOR_PLUS_MONTHLY_PRODUCT_ID = "vaelor_plus_monthly";
/** @public */
export const VAELOR_PLUS_YEARLY_PRODUCT_ID = "vaelor_plus_yearly";

const REVENUECAT_API_KEY_ANDROID = import.meta.env.VITE_REVENUECAT_API_KEY_ANDROID || "";

/** False until a real RevenueCat API key is provided — see module doc for setup steps. */
export const REVENUECAT_CONFIGURED = !!REVENUECAT_API_KEY_ANDROID;

let didConfigure = false;

/**
 * Last-known-good answer to "does this user have an ACTIVE paid entitlement?",
 * refreshed by every code path that observes a CustomerInfo (launch fetch,
 * purchase, restore, and RevenueCat's own update listener).
 *
 * Exists because entitlement has to be resolvable SYNCHRONOUSLY during render —
 * subscription.ts's resolveEffectiveTier is called from five UI components and
 * must not become async. Starts as "unknown" (proves nothing), which is exactly
 * the state on web / before the SDK has answered, so the app falls back to the
 * stored user-doc value there instead of flashing a paying user down to free.
 *
 * MITIGATION, NOT A GUARANTEE: this is process memory in a client the user
 * controls. Its value is that it makes the *honest* client demote a churned
 * subscriber immediately and makes the stored Firestore field unnecessary for
 * paid access — it does not stop a patched client. The real fix is a RevenueCat
 * webhook writing entitlement server-side, with the client locked out.
 */
let lastKnownPaidVerification: PaidEntitlementVerification = "unknown";

/** True when this CustomerInfo carries an ACTIVE Vaelor Plus entitlement. */
export function hasVaelorPlusEntitlement(info: CustomerInfo): boolean {
  return !!info?.entitlements?.active?.[VAELOR_PLUS_ENTITLEMENT_ID];
}

/** Records what a freshly observed CustomerInfo proves about paid entitlement. */
function rememberVerification(info: CustomerInfo): PaidEntitlementVerification {
  lastKnownPaidVerification = hasVaelorPlusEntitlement(info) ? "active" : "inactive";
  return lastKnownPaidVerification;
}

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
  // Drop the previous account's verdict BEFORE the switch: until the new uid has
  // been checked, nothing is known about it, and inheriting "active" would hand
  // account B account A's Plus for the rest of the session.
  lastKnownPaidVerification = "unknown";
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
  // Cleared unconditionally (even when the SDK never configured) so a sign-out
  // can never leave a stale "active" verdict behind for the next account.
  lastKnownPaidVerification = "unknown";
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
  if (!REVENUECAT_CONFIGURED || !didConfigure) {
    return { status: "error", message: "Vaelor Plus purchasing isn't configured yet." };
  }
  try {
    const result = await Purchases.purchasePackage({ aPackage: pkg });
    rememberVerification(result.customerInfo);
    return { status: "success", customerInfo: result.customerInfo };
  } catch (err) {
    const e = err as { userCancelled?: boolean; message?: string };
    if (e?.userCancelled) return { status: "cancelled" };
    return { status: "error", message: e?.message || "Purchase couldn't be completed." };
  }
}

/**
 * Restore has THREE outcomes, not two. `Purchases.restorePurchases()` resolves
 * successfully on a device with zero purchase history — it simply returns a
 * CustomerInfo with no active entitlements. Collapsing that into "success" told
 * a user who never subscribed "Purchases restored.", which reads as a bug (or
 * worse, as a silent failure to actually restore something they did pay for).
 *
 *  - "restored"           an ACTIVE Vaelor Plus entitlement was found and applied.
 *  - "nothing_to_restore" the call completed, but this store account has no active
 *                         Vaelor Plus entitlement. Not an error — show a neutral
 *                         "nothing to restore on this account" message.
 *  - "error"              the call itself failed.
 */
export type RestoreOutcome =
  | { status: "restored"; customerInfo: CustomerInfo }
  | { status: "nothing_to_restore"; customerInfo: CustomerInfo }
  | { status: "error"; message: string };

export async function restoreVaelorPlusPurchases(): Promise<RestoreOutcome> {
  if (!REVENUECAT_CONFIGURED || !didConfigure) {
    return { status: "error", message: "Vaelor Plus purchasing isn't configured yet." };
  }
  try {
    const { customerInfo } = await Purchases.restorePurchases();
    const verification = rememberVerification(customerInfo);
    return verification === "active"
      ? { status: "restored", customerInfo }
      : { status: "nothing_to_restore", customerInfo };
  } catch (err) {
    const e = err as { message?: string };
    return { status: "error", message: e?.message || "Restore couldn't be completed." };
  }
}

export async function getCurrentCustomerInfo(): Promise<CustomerInfo | null> {
  if (!REVENUECAT_CONFIGURED || !Capacitor.isNativePlatform() || !didConfigure) return null;
  try {
    const { customerInfo } = await Purchases.getCustomerInfo();
    rememberVerification(customerInfo);
    return customerInfo;
  } catch (err) {
    console.error("[Vaelor Plus] getCustomerInfo failed:", err);
    return null;
  }
}

/**
 * Asks RevenueCat directly whether this user currently has an ACTIVE paid
 * Vaelor Plus entitlement, and caches the answer for the synchronous accessor
 * below. This is the runtime authority for PAID access — the Firestore
 * `subscriptionTier` field is treated as an untrusted cache (the client owns
 * that document and can write anything to it; there is no backend to arbitrate).
 *
 * Returns "unknown" — never a false negative — whenever RevenueCat cannot be
 * consulted (no API key, non-native platform, SDK not configured yet, offline,
 * or any SDK error), mirroring the no-op-safe pattern every other export here
 * follows. "unknown" makes subscription.ts fall back to the stored state, so a
 * web session or a plane flight never strips Plus from a paying user.
 *
 * MITIGATION, NOT A GUARANTEE — see lastKnownPaidVerification's doc comment.
 */
export async function verifyPaidEntitlement(): Promise<PaidEntitlementVerification> {
  if (!REVENUECAT_CONFIGURED || !Capacitor.isNativePlatform() || !didConfigure) return "unknown";
  try {
    const { customerInfo } = await Purchases.getCustomerInfo();
    return rememberVerification(customerInfo);
  } catch (err) {
    console.error("[Vaelor Plus] verifyPaidEntitlement failed:", err);
    return "unknown";
  }
}

/**
 * @public
 * Boolean convenience wrapper over verifyPaidEntitlement. `false` means "not
 * proven active" (which includes "couldn't check"), so never use it to DEMOTE a
 * user — use verifyPaidEntitlement and branch on "inactive" for that.
 */
export async function hasActiveRevenueCatEntitlement(): Promise<boolean> {
  return (await verifyPaidEntitlement()) === "active";
}

/**
 * Synchronous, render-safe read of the last store verdict. Pass this straight
 * into resolveEffectiveTier / isPremiumAccess as their `verification` argument.
 * "unknown" until the first successful check of this session.
 */
export function getCachedPaidEntitlementVerification(): PaidEntitlementVerification {
  return lastKnownPaidVerification;
}

/**
 * Registers a listener that fires whenever RevenueCat's view of the customer
 * changes (purchase, renewal, cancellation, billing-issue grace period, etc).
 * Caller is responsible for mapping the result via mapCustomerInfoToSubscriptionState
 * and persisting it (firebase.ts: updateSubscriptionState) — this module never
 * writes to Firestore itself.
 */
export function onCustomerInfoChange(listener: (info: CustomerInfo) => void): void {
  if (!REVENUECAT_CONFIGURED || !Capacitor.isNativePlatform() || !didConfigure) return;
  try {
    // Wrapped so the cached verdict is refreshed by renewals, cancellations and
    // billing-issue transitions too — not only by the paths the app initiates.
    Purchases.addCustomerInfoUpdateListener((info) => {
      rememberVerification(info);
      listener(info);
    });
  } catch (err) {
    console.error("[Vaelor Plus] addCustomerInfoUpdateListener failed:", err);
  }
}

/**
 * Translates RevenueCat's CustomerInfo into Vaelor's SubscriptionState. A
 * RevenueCat-active entitlement always means a real store relationship
 * (premium), including while the STORE's own trial/intro-price phase is
 * active (periodType TRIAL/INTRO) — that is distinct from, and does not
 * overwrite, the app-granted pre-purchase trial's history.
 *
 * THE DEMOTE PATH (fixed in the pre-launch audit): the previous version returned
 * only `{ entitlementSource: "none" }` when the store reported nothing, leaving
 * `subscriptionTier` at "premium" forever. Combined with resolveEffectiveTier
 * returning a stored "premium" unconditionally, that meant a subscriber who
 * cancelled in the Play Store kept Vaelor Plus permanently. The tier is now
 * written back down — but only when it was a STORE-granted tier in the first
 * place, so the two things that must never be clobbered are preserved:
 *
 *  - a still-running app-granted trial (entitlementSource 'none'), which has no
 *    store relationship for RevenueCat to have an opinion about; and
 *  - a console-granted 'promo' comp/QA account, which likewise has none.
 *
 * @param previous  The account's current SubscriptionState. Needed to tell a
 *                  store-granted premium apart from a trial/promo. When omitted,
 *                  this falls back to the old conservative behaviour (correct
 *                  entitlementSource only) and the demotion is left entirely to
 *                  resolveEffectiveTier, which fails closed on premium+'none'
 *                  anyway. Callers SHOULD pass it.
 * @param now       Injectable clock for the trial-window check.
 */
export function mapCustomerInfoToSubscriptionState(
  info: CustomerInfo,
  previous?: SubscriptionState | null,
  now: number = Date.now()
): Partial<SubscriptionState> {
  const entitlement = info.entitlements.active[VAELOR_PLUS_ENTITLEMENT_ID];
  if (!entitlement) {
    // NOT KNOWING the stored state is not the same as knowing it is unset.
    // RevenueCat resolves FASTER than the Firestore profile fetch on a cold
    // launch (measured on-device: customerInfo at T+3.6s, profile at T+3.8s),
    // so this runs while the caller's `previous` is still the stale/empty
    // localStorage cache. Writing entitlementSource:"none" on that basis is
    // exactly how a freshly console-granted 'promo' kept getting erased within
    // seconds of being set. Every branch below needs `previous` to be
    // meaningful; with nothing to compare against, the only safe move is to
    // leave the stored state alone. A later customer-info event (or the next
    // launch, once the cache is warm) performs any genuine demotion, and
    // resolveEffectiveTier still fails closed on premium+'none' at render time.
    if (!previous || !previous.subscriptionTier) return {};

    // A comp/QA grant has no store relationship — RevenueCat's silence is not
    // evidence about it, so touch nothing (not even entitlementSource, which
    // would otherwise erase the 'promo' marker that keeps the grant valid).
    if (previous.entitlementSource === "promo") return {};

    const patch: Partial<SubscriptionState> = { entitlementSource: "none" };
    if (previous?.subscriptionTier === "premium") {
      // Store-granted premium with no active store entitlement = cancelled,
      // lapsed, refunded or expired. Demote — to the remainder of an untouched
      // app-granted trial if one is still running, otherwise to free.
      patch.subscriptionTier = hasRunningAppGrantedTrial(previous, now) ? "trial" : "free";
    }
    return patch;
  }
  return {
    subscriptionTier: "premium",
    entitlementSource: "revenuecat",
    hasUsedTrial: true,
  };
}
