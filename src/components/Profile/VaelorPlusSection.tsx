import { useState } from "react";
import { ArrowLeft, Activity, FileBarChart, SlidersHorizontal, ChartNoAxesCombined, Bookmark, Check } from "lucide-react";
import { BACKGROUND, SURFACE, BORDER, TEXT, COLOR } from "../../styles/colors";
import { RADIUS } from "../../styles/radii";
import { TYPE } from "../../styles/typography";
import { badge } from "../../styles/badges";
import { button } from "../../styles/buttons";
import { SubscriptionState } from "../../types";
import {
  resolveEffectiveTier,
  trialDaysRemaining,
  nextTrialCtaLabel,
  VAELOR_PLUS_MONTHLY_PRICE_INR,
  VAELOR_PLUS_YEARLY_PRICE_INR,
} from "../../utils/subscription";
import {
  REVENUECAT_CONFIGURED,
  getVaelorPlusPackages,
  purchaseVaelorPlus,
  restoreVaelorPlusPurchases,
} from "../../utils/revenuecat";
import type { PurchasesPackage, CustomerInfo } from "@revenuecat/purchases-capacitor";

interface VaelorPlusSectionProps {
  onBack: () => void;
  subscriptionState?: SubscriptionState | null;
  /** Persists a RevenueCat entitlement into app + Firestore state (App.applyCustomerInfo). */
  onEntitlementChange?: (info: CustomerInfo) => void | Promise<void>;
}

const BENEFITS = [
  { icon: SlidersHorizontal, label: "Adaptive Targets", copy: "Your targets adjust automatically as your body responds" },
  { icon: FileBarChart, label: "Weekly Intelligence Reports", copy: "A structured readout of your week, every week" },
  { icon: Activity, label: "Recovery Score", copy: "One score that flags overtraining before you feel it" },
  { icon: Bookmark, label: "Meal Templates", copy: "Save your go-to meals, log them in one tap" },
  { icon: ChartNoAxesCombined, label: "Advanced Analytics", copy: "Deeper trend analysis beyond the basics" },
] as const;

// Locked pricing — do not change without updating the RevenueCat/Play Console products.
const YEARLY_EQUIVALENT_MONTHLY = Math.round((VAELOR_PLUS_YEARLY_PRICE_INR / 12) * 100) / 100;
const YEARLY_SAVINGS_PCT = Math.round(
  (1 - VAELOR_PLUS_YEARLY_PRICE_INR / (VAELOR_PLUS_MONTHLY_PRICE_INR * 12)) * 100
);

export function VaelorPlusSection({ onBack, subscriptionState, onEntitlementChange }: VaelorPlusSectionProps) {
  const [selectedPlan, setSelectedPlan] = useState<"yearly" | "monthly">("yearly");
  const [busy, setBusy] = useState<"purchase" | "restore" | null>(null);
  const [feedback, setFeedback] = useState<{ kind: "error" | "success"; message: string } | null>(null);

  const tier = resolveEffectiveTier(subscriptionState);
  const daysLeft = trialDaysRemaining(subscriptionState);
  const ctaLabel = nextTrialCtaLabel(subscriptionState);

  const statusBadge =
    tier === "premium" ? { variant: "premium" as const, label: "Active" } :
    tier === "trial" ? { variant: "premium" as const, label: `Trial · ${daysLeft} day${daysLeft === 1 ? "" : "s"} left` } :
    { variant: "neutral" as const, label: "Free plan" };

  const statusDescription =
    tier === "premium" ? "All Vaelor Plus intelligence features are unlocked." :
    tier === "trial" ? "You're exploring Vaelor Plus. Subscribe anytime to keep it after your trial ends." :
    "Upgrade to unlock Recovery Score, Weekly Reports, Adaptive Targets and more.";

  const handlePurchase = async () => {
    setFeedback(null);
    setBusy("purchase");
    try {
      const { monthly, yearly } = await getVaelorPlusPackages();
      const pkg: PurchasesPackage | null = selectedPlan === "yearly" ? yearly : monthly;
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
      if (result.status === "success") {
        // Persist FIRST (same reason as purchase) — a restore that finds an
        // active entitlement must flip the tier before we confirm success.
        await onEntitlementChange?.(result.customerInfo);
        setFeedback({ kind: "success", message: "Purchases restored." });
      } else {
        setFeedback({ kind: "error", message: result.message });
      }
    } finally {
      setBusy(null);
    }
  };

  return (
    <div className={`flex flex-col h-full ${BACKGROUND.raised} font-sans`}>
      <div className={`p-4 border-b ${BORDER.hairline} flex items-center justify-between`}>
        <button onClick={onBack} className={`text-xs uppercase tracking-wider ${TEXT.disabled} hover:${TEXT.primary} transition-colors flex items-center gap-1`}>
          <ArrowLeft className="w-3.5 h-3.5" />
          Back
        </button>
        <span className={`text-sm font-semibold ${TEXT.primary}`}>Vaelor Plus</span>
      </div>

      <div className="p-6 flex flex-col gap-5 flex-grow overflow-y-auto">
        {/* Current plan / trial status */}
        <div className={`p-4 ${RADIUS.md} border ${COLOR.premium.border} ${COLOR.premium.tint} space-y-1.5`}>
          <div className="flex items-center justify-between">
            <span className={`text-xs font-semibold ${TEXT.primary}`}>Current Plan</span>
            <span className={badge(statusBadge.variant)}>{statusBadge.label}</span>
          </div>
          <p className={`text-xs ${TEXT.tertiary} leading-relaxed font-light`}>{statusDescription}</p>
        </div>

        {/* Benefits */}
        <div className="space-y-1">
          <span className={TYPE.label}>What's included</span>
          <div className={`${SURFACE.subtle} border ${BORDER.hairline} ${RADIUS.md} p-4 space-y-3 mt-2`}>
            {BENEFITS.map(({ icon: Icon, label, copy }) => (
              <div key={label} className="flex items-start gap-3">
                <Icon className={`w-4 h-4 ${COLOR.premium.text} shrink-0 mt-0.5`} />
                <div>
                  <span className={`block text-xs font-semibold ${TEXT.primary}`}>{label}</span>
                  <span className={`block text-[11px] ${TEXT.tertiary} leading-relaxed`}>{copy}</span>
                </div>
              </div>
            ))}
          </div>
        </div>

        {/* Plan selector — hidden once already subscribed */}
        {tier !== "premium" && (
          <div className="space-y-2">
            <span className={TYPE.label}>Choose a plan</span>
            <div className="flex gap-2.5 mt-2">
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
                <span className={`block text-lg font-bold ${TEXT.primary} mt-0.5`}>₹{VAELOR_PLUS_YEARLY_PRICE_INR}</span>
                <span className={`block text-[10px] ${TEXT.disabled}`}>≈ ₹{YEARLY_EQUIVALENT_MONTHLY}/month</span>
              </button>
              <button
                onClick={() => setSelectedPlan("monthly")}
                className={`flex-1 text-left p-3.5 ${RADIUS.md} border transition-colors ${
                  selectedPlan === "monthly" ? `border-2 ${COLOR.premium.border} ${COLOR.premium.tint}` : `border ${BORDER.default} ${SURFACE.subtle}`
                }`}
              >
                <span className={`block ${TYPE.label} mt-1.5`}>Monthly</span>
                <span className={`block text-lg font-bold ${TEXT.primary} mt-0.5`}>₹{VAELOR_PLUS_MONTHLY_PRICE_INR}</span>
                <span className={`block text-[10px] ${TEXT.disabled}`}>per month</span>
              </button>
            </div>

            {/* Same flag nextTrialCtaLabel uses for "Start free trial" vs "Subscribe" —
                keeps this promise and the button it sits above impossible to disagree.
                A lapsed-trial user (hasUsedTrial=true, tier=free) sees "Subscribe" with
                no trial claim, since handlePurchase charges them immediately. */}
            {!subscriptionState?.hasUsedTrial && (
              <p className={`text-[11px] ${TEXT.disabled} text-center pt-1`}>
                45-day free trial — cancel anytime, no charge until your trial ends.
              </p>
            )}

            <button
              onClick={handlePurchase}
              disabled={busy !== null}
              className={`w-full ${button("premium", "lg")} uppercase tracking-[0.15em] text-xs mt-2 disabled:opacity-60`}
            >
              {busy === "purchase" ? "Processing…" : ctaLabel}
            </button>
          </div>
        )}

        {feedback && (
          <div
            className={`text-xs ${RADIUS.md} px-3 py-2.5 leading-relaxed ${
              feedback.kind === "error"
                ? `${COLOR.danger.text} ${COLOR.danger.tint} border ${COLOR.danger.border}`
                : `${COLOR.success.text} ${COLOR.success.tint} border ${COLOR.success.border}`
            }`}
          >
            {feedback.kind === "success" && <Check className="w-3.5 h-3.5 inline mr-1.5 -mt-0.5" />}
            {feedback.message}
          </div>
        )}

        {!REVENUECAT_CONFIGURED && (
          <p className={`text-[11px] ${TEXT.disabled} text-center leading-relaxed`}>
            Vaelor Plus purchasing isn't configured in this build yet.
          </p>
        )}

        {/* Restore purchases */}
        <div className={`pt-4 border-t ${BORDER.hairline} text-center`}>
          <button
            onClick={handleRestore}
            disabled={busy !== null}
            className={`text-xs ${TEXT.disabled} hover:${TEXT.secondary} transition-colors underline underline-offset-2 disabled:opacity-60`}
          >
            {busy === "restore" ? "Restoring…" : "Restore purchases"}
          </button>
        </div>
      </div>
    </div>
  );
}
