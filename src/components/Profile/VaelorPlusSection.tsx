import { useState, useEffect } from "react";
import { useNavigate } from "react-router-dom";
import { ArrowLeft, Activity, FileBarChart, SlidersHorizontal, ChartNoAxesCombined, Bookmark, Check, Info, AlertTriangle, ExternalLink } from "lucide-react";
import { BACKGROUND, SURFACE, BORDER, TEXT, COLOR } from "../../styles/colors";
import { RADIUS } from "../../styles/radii";
import { TYPE, NUMERIC } from "../../styles/typography";
import { badge } from "../../styles/badges";
import { button } from "../../styles/buttons";
import { SubscriptionState } from "../../types";
import {
  resolveEffectiveTier,
  trialDaysRemaining,
  TEMPORARY_ALL_ACCESS_OVERRIDE,
  VAELOR_PLUS_MONTHLY_PRICE_INR,
  VAELOR_PLUS_YEARLY_PRICE_INR,
} from "../../utils/subscription";
import {
  REVENUECAT_CONFIGURED,
  VAELOR_PLUS_ENTITLEMENT_ID,
  getVaelorPlusPackages,
  purchaseVaelorPlus,
  restoreVaelorPlusPurchases,
  getCachedPaidEntitlementVerification,
} from "../../utils/revenuecat";
import { LEGAL_ROUTES } from "../../config/legal";
import type { PurchasesPackage, CustomerInfo } from "@revenuecat/purchases-capacitor";

interface VaelorPlusSectionProps {
  onBack: () => void;
  subscriptionState?: SubscriptionState | null;
  /** Persists a RevenueCat entitlement into app + Firestore state (App.applyCustomerInfo). */
  onEntitlementChange?: (info: CustomerInfo) => void | Promise<void>;
}

const BENEFITS = [
  { icon: SlidersHorizontal, label: "Adaptive Targets", copy: "Your targets adjust automatically as your body responds" },
  { icon: FileBarChart, label: "Weekly Reports", copy: "A structured readout of your week, every week" },
  { icon: Activity, label: "Recovery Score", copy: "One score that flags overtraining before you feel it" },
  { icon: Bookmark, label: "Meal Templates", copy: "Save your go-to meals, log them in one tap" },
  { icon: ChartNoAxesCombined, label: "Advanced Analytics", copy: "Deeper trend analysis beyond the basics" },
] as const;

// Locked pricing — do not change without updating the RevenueCat/Play Console products.
const YEARLY_EQUIVALENT_MONTHLY = Math.round((VAELOR_PLUS_YEARLY_PRICE_INR / 12) * 100) / 100;
const YEARLY_SAVINGS_PCT = Math.round(
  (1 - VAELOR_PLUS_YEARLY_PRICE_INR / (VAELOR_PLUS_MONTHLY_PRICE_INR * 12)) * 100
);

/**
 * True only when RevenueCat reports a LIVE vaelor_plus entitlement on the
 * account. Read straight off CustomerInfo rather than trusting "the call didn't
 * throw": restorePurchases resolves successfully on a device with zero purchase
 * history, which previously produced a false "Purchases restored." Written
 * defensively (optional chaining) so it holds regardless of which exact shape
 * restoreVaelorPlusPurchases ends up returning.
 */
function hasActiveVaelorPlus(info: CustomerInfo | null | undefined): boolean {
  return !!info?.entitlements?.active?.[VAELOR_PLUS_ENTITLEMENT_ID];
}

export function VaelorPlusSection({ onBack, subscriptionState, onEntitlementChange }: VaelorPlusSectionProps) {
  const navigate = useNavigate();
  const [selectedPlan, setSelectedPlan] = useState<"yearly" | "monthly">("yearly");
  const [busy, setBusy] = useState<"purchase" | "restore" | null>(null);
  const [feedback, setFeedback] = useState<{ kind: "error" | "success" | "info"; message: string } | null>(null);
  const [packages, setPackages] = useState<{ monthly: PurchasesPackage | null; yearly: PurchasesPackage | null }>({
    monthly: null,
    yearly: null,
  });

  useEffect(() => {
    let active = true;
    if (REVENUECAT_CONFIGURED) {
      getVaelorPlusPackages()
        .then((pkgs) => {
          if (active) setPackages(pkgs);
        })
        .catch(() => {
          // Fallback prices remain
        });
    }
    return () => {
      active = false;
    };
  }, []);

  const tier = resolveEffectiveTier(subscriptionState, undefined, getCachedPaidEntitlementVerification());
  const daysLeft = trialDaysRemaining(subscriptionState);

  const yearlyPriceDisplay = packages.yearly?.product?.priceString ?? `₹${VAELOR_PLUS_YEARLY_PRICE_INR}`;
  const monthlyPriceDisplay = packages.monthly?.product?.priceString ?? `₹${VAELOR_PLUS_MONTHLY_PRICE_INR}`;
  const yearlyPriceNum = packages.yearly?.product?.price;
  const yearlyEquivDisplay = yearlyPriceNum
    ? `≈ ${packages.yearly?.product?.currencyCode === "INR" ? "₹" : (packages.yearly?.product?.currencyCode ?? "")}${Math.round(yearlyPriceNum / 12)}/month`
    : `≈ ₹${YEARLY_EQUIVALENT_MONTHLY}/month`;

  const statusBadge =
    TEMPORARY_ALL_ACCESS_OVERRIDE ? { variant: "premium" as const, label: "All Access (Preview)" } :
    tier === "premium" ? { variant: "premium" as const, label: "Active" } :
    tier === "trial" ? { variant: "premium" as const, label: `Trial · ${daysLeft} day${daysLeft === 1 ? "" : "s"} left` } :
    { variant: "neutral" as const, label: "Free plan" };

  const statusDescription =
    TEMPORARY_ALL_ACCESS_OVERRIDE ? "All Vaelor Plus features are unlocked during preview. Paid subscriptions are not active yet." :
    tier === "premium" ? "All Vaelor Plus features are unlocked." :
    tier === "trial" ? "You're exploring Vaelor Plus. Subscribe anytime to keep it after your trial ends." :
    "Upgrade to unlock Recovery Score, Weekly Reports, Adaptive Targets and more.";

  const handlePurchase = async () => {
    setFeedback(null);
    setBusy("purchase");
    try {
      const livePkgs = (packages.monthly && packages.yearly) ? packages : await getVaelorPlusPackages();
      const pkg: PurchasesPackage | null = selectedPlan === "yearly" ? livePkgs.yearly : livePkgs.monthly;
      if (!pkg) {
        setFeedback({ kind: "error", message: "Vaelor Plus isn't available for purchase yet. Please check back soon." });
        return;
      }
      const result = await purchaseVaelorPlus(pkg);
      if (result.status === "success") {
        // Persist FIRST so the tier flips and gates unlock immediately — before
        // the success message, so there's no window where the user is told
        // "Welcome to Vaelor Plus" but still gated as free.
        await onEntitlementChange?.(result.customerInfo);
        setFeedback({ kind: "success", message: "Welcome to Vaelor Plus." });
      } else if (result.status === "error") {
        setFeedback({ kind: "error", message: result.message });
      }
      // "cancelled" (user backed out of the store sheet) is a normal, silent no-op.
    } finally {
      setBusy(null);
    }
  };

  const handleRestore = async () => {
    setFeedback(null);
    setBusy("restore");
    try {
      const result = await restoreVaelorPlusPurchases();

      // A restore call that completes is NOT proof anything was restored — on a
      // device with no purchase history it resolves happily with an empty
      // entitlement set. The entitlement itself is the only honest signal, so
      // branch on `customerInfo` being present AND carrying vaelor_plus.
      const customerInfo = "customerInfo" in result ? result.customerInfo : null;

      if (!customerInfo) {
        const message = "message" in result && result.message ? result.message : "Restore couldn't be completed.";
        setFeedback({ kind: "error", message });
        return;
      }

      if (!hasActiveVaelorPlus(customerInfo)) {
        setFeedback({
          kind: "info",
          message: "No previous purchases found on this account. If you subscribed with a different account, sign in with that one and try again.",
        });
        return;
      }

      // Persist FIRST (same reason as purchase) — a restore that finds an
      // active entitlement must flip the tier before we confirm success.
      await onEntitlementChange?.(customerInfo);
      setFeedback({ kind: "success", message: "Purchases restored. Vaelor Plus is active." });
    } finally {
      setBusy(null);
    }
  };

  return (
    <div className={`flex flex-col h-full ${BACKGROUND.raised} font-sans`}>
      <div className={`p-3 border-b ${BORDER.hairline} flex items-center justify-between`}>
        <button
          type="button"
          onClick={onBack}
          className={`min-h-[44px] px-2 -ml-2 text-xs uppercase tracking-wider ${TEXT.disabled} hover:text-[var(--text-primary)] transition-colors flex items-center gap-1`}
        >
          <ArrowLeft className="w-3.5 h-3.5" />
          Back
        </button>
        <span className={`text-sm font-semibold ${TEXT.primary}`}>Vaelor Plus</span>
      </div>

      <div className="p-6 flex flex-col gap-5 flex-grow overflow-y-auto">
        {/* Current plan / trial status */}
        <div className={`p-4 ${RADIUS.md} border ${COLOR.premium.border} ${COLOR.premium.tint} space-y-1.5`}>
          <div className="flex items-center justify-between gap-2">
            <span className={`text-xs font-semibold ${TEXT.primary}`}>Current Plan</span>
            <span className={badge(statusBadge.variant)}>{statusBadge.label}</span>
          </div>
          <p className={TYPE.body.secondary}>{statusDescription}</p>
        </div>

        {/* Not-configured state, stated BEFORE any pricing. This used to be a
            single muted line buried below an enabled Subscribe CTA, so a
            misconfigured build looked like a working paywall until the user
            tapped and got an error. */}
        {!TEMPORARY_ALL_ACCESS_OVERRIDE && !REVENUECAT_CONFIGURED && (
          <div className={`p-4 ${RADIUS.md} border ${COLOR.warning.border} ${COLOR.warning.tint} flex items-start gap-3`}>
            <AlertTriangle className={`w-4 h-4 ${COLOR.warning.text} shrink-0 mt-0.5`} />
            <div className="space-y-1">
              <span className={`block text-xs font-semibold uppercase tracking-wider ${COLOR.warning.text}`}>
                Purchasing unavailable
              </span>
              <p className={TYPE.body.secondary}>
                Vaelor Plus purchasing isn't configured in this build, so subscribing and restoring are turned off. Any prices below are for reference only.
              </p>
            </div>
          </div>
        )}

        {/* Benefits */}
        <div className="space-y-1">
          <span className={TYPE.label}>What's included</span>
          <div className={`${SURFACE.subtle} border ${BORDER.hairline} ${RADIUS.md} p-4 space-y-3 mt-2`}>
            {BENEFITS.map(({ icon: Icon, label, copy }) => (
              <div key={label} className="flex items-start gap-3">
                <Icon className={`w-4 h-4 ${COLOR.premium.text} shrink-0 mt-0.5`} />
                <div>
                  <span className={`block text-xs font-semibold ${TEXT.primary}`}>{label}</span>
                  <span className={`block text-xs ${TEXT.tertiary} leading-relaxed`}>{copy}</span>
                </div>
              </div>
            ))}
          </div>
        </div>

        {/* Plan selector — hidden during preview override or once already subscribed */}
        {!TEMPORARY_ALL_ACCESS_OVERRIDE && tier !== "premium" && (
          <div className="space-y-3">
            <span className={TYPE.label}>Choose a plan</span>
            <div className="flex gap-2.5 mt-1">
              <button
                onClick={() => setSelectedPlan("yearly")}
                className={`flex-1 text-left p-3.5 ${RADIUS.md} border relative transition-colors ${
                  selectedPlan === "yearly" ? `border-2 ${COLOR.premium.border} ${COLOR.premium.tint}` : `border ${BORDER.default} ${SURFACE.subtle}`
                }`}
              >
                <span className={`absolute -top-2 left-1/2 -translate-x-1/2 ${badge("premium")} whitespace-nowrap`}>
                  Save {YEARLY_SAVINGS_PCT}%
                </span>
                <span className={`block ${TYPE.label} mt-1.5`}>Yearly</span>
                <span className={`block ${NUMERIC.compact} mt-0.5`}>{yearlyPriceDisplay}</span>
                <span className={`block text-xs ${TEXT.disabled} tabular-nums`}>{yearlyEquivDisplay}</span>
              </button>
              <button
                onClick={() => setSelectedPlan("monthly")}
                className={`flex-1 text-left p-3.5 ${RADIUS.md} border transition-colors ${
                  selectedPlan === "monthly" ? `border-2 ${COLOR.premium.border} ${COLOR.premium.tint}` : `border ${BORDER.default} ${SURFACE.subtle}`
                }`}
              >
                <span className={`block ${TYPE.label} mt-1.5`}>Monthly</span>
                <span className={`block ${NUMERIC.compact} mt-0.5`}>{monthlyPriceDisplay}</span>
                <span className={`block text-xs ${TEXT.disabled}`}>per month</span>
              </button>
            </div>

            {/* Clear billing terms & store renewal disclosures */}
            <div className={`p-3 ${RADIUS.md} ${SURFACE.subtle} border ${BORDER.hairline} text-xs ${TEXT.secondary} space-y-1.5 leading-relaxed`}>
              <div className="flex items-center justify-between font-medium">
                <span className={TEXT.primary}>
                  {selectedPlan === "yearly" ? "Billed annually" : "Billed monthly"}
                </span>
                <span className={`${TEXT.primary} tabular-nums`}>
                  {selectedPlan === "yearly" ? `${yearlyPriceDisplay} / year` : `${monthlyPriceDisplay} / month`}
                </span>
              </div>
              <p className={TEXT.tertiary}>
                {tier === "trial"
                  ? "Your 45-day in-app trial is free with no payment method required. Purchasing a plan starts a Google Play paid subscription immediately."
                  : "Google Play subscriptions do not include a separate store trial and will be charged immediately upon purchase confirmation."}
              </p>
              <p className={TEXT.tertiary}>
                Subscription renews automatically unless cancelled in Google Play at least 24 hours before the end of the current billing cycle.
              </p>
            </div>

            <button
              onClick={handlePurchase}
              disabled={busy !== null || !REVENUECAT_CONFIGURED}
              className={`w-full ${button("premium", "lg")} uppercase tracking-[0.15em] text-xs mt-2 disabled:opacity-60`}
            >
              {!REVENUECAT_CONFIGURED
                ? "Unavailable in this build"
                : busy === "purchase"
                  ? "Processing…"
                  : selectedPlan === "yearly"
                    ? `Subscribe Yearly · ${yearlyPriceDisplay}`
                    : `Subscribe Monthly · ${monthlyPriceDisplay}`}
            </button>

            <div className="text-center pt-0.5">
              <a
                href="https://play.google.com/store/account/subscriptions"
                target="_blank"
                rel="noopener noreferrer"
                className={`text-xs ${TEXT.disabled} hover:text-[var(--text-secondary)] transition-colors inline-flex items-center gap-1`}
              >
                <span>Manage Google Play Subscriptions</span>
                <ExternalLink className="w-3 h-3" />
              </a>
            </div>

            <div className={`text-xs ${TEXT.disabled} text-center space-x-1 pt-1 leading-relaxed`}>
              <span>By subscribing, you agree to our</span>
              <button
                onClick={() => navigate(LEGAL_ROUTES.terms)}
                className={`underline hover:${TEXT.primary} transition-colors`}
              >
                Terms
              </button>
              <span>,</span>
              <button
                onClick={() => navigate(LEGAL_ROUTES.subscription)}
                className={`underline hover:${TEXT.primary} transition-colors`}
              >
                Subscription Policy
              </button>
              <span>, &</span>
              <button
                onClick={() => navigate(LEGAL_ROUTES.refund)}
                className={`underline hover:${TEXT.primary} transition-colors`}
              >
                Refund Policy
              </button>
              <span>. View</span>
              <button
                onClick={() => navigate(LEGAL_ROUTES.privacy)}
                className={`underline hover:${TEXT.primary} transition-colors`}
              >
                Privacy Policy
              </button>
              <span>.</span>
            </div>
          </div>
        )}

        {feedback && (
          <div
            className={`text-xs ${RADIUS.md} px-3 py-2.5 leading-relaxed border ${
              feedback.kind === "error"
                ? `${COLOR.danger.text} ${COLOR.danger.tint} ${COLOR.danger.border}`
                : feedback.kind === "info"
                  // "Nothing to restore" is a normal outcome, not a failure — it gets a
                  // neutral surface rather than danger red.
                  ? `${TEXT.secondary} ${SURFACE.subtle} ${BORDER.default}`
                  : `${COLOR.success.text} ${COLOR.success.tint} ${COLOR.success.border}`
            }`}
          >
            {feedback.kind === "success" && <Check className="w-3.5 h-3.5 inline mr-1.5 -mt-0.5" />}
            {feedback.kind === "info" && <Info className="w-3.5 h-3.5 inline mr-1.5 -mt-0.5" />}
            {feedback.message}
          </div>
        )}

        {/* Restore purchases */}
        {!TEMPORARY_ALL_ACCESS_OVERRIDE && (
          <div className={`pt-4 border-t ${BORDER.hairline} text-center`}>
            <button
              onClick={handleRestore}
              disabled={busy !== null || !REVENUECAT_CONFIGURED}
              className={`text-xs ${TEXT.disabled} hover:text-[var(--text-secondary)] transition-colors underline underline-offset-2 disabled:opacity-60 disabled:no-underline`}
            >
              {busy === "restore" ? "Restoring…" : "Restore purchases"}
            </button>
          </div>
        )}
      </div>
    </div>
  );
}
