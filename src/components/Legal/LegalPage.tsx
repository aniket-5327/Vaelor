import { useEffect, useCallback } from "react";
import { useNavigate } from "react-router-dom";
import { ArrowLeft } from "lucide-react";
import { BACKGROUND, BORDER, TEXT } from "../../styles/colors";
import { FONT } from "../../styles/typography";
import {
  privacyHtml,
  termsHtml,
  medicalHtml,
  grievanceHtml,
  subscriptionHtml,
  refundHtml,
  dataSourcesHtml,
} from "./legalContent.generated";

export type LegalDoc =
  | "privacy"
  | "terms"
  | "medical"
  | "grievance"
  | "subscription"
  | "refund"
  | "dataSources";

interface LegalPageProps {
  doc: LegalDoc;
}

// Title + pre-rendered body for every hosted legal document. The Terms
// cross-reference the Medical Disclaimer, Nutrition Data Sources, and Contact &
// Grievance Policy, and Play requires the subscription/refund terms to be
// reachable before purchase — so all seven have real routes rather than living
// unreachable on disk.
const DOCS: Record<LegalDoc, { title: string; html: string }> = {
  privacy: { title: "Privacy Policy", html: privacyHtml },
  terms: { title: "Terms & Conditions", html: termsHtml },
  medical: { title: "Medical Disclaimer", html: medicalHtml },
  grievance: { title: "Contact & Grievance", html: grievanceHtml },
  subscription: { title: "Subscription Policy", html: subscriptionHtml },
  refund: { title: "Refund Policy", html: refundHtml },
  dataSources: { title: "Nutrition Data Sources", html: dataSourcesHtml },
};

export function LegalPage({ doc }: LegalPageProps) {
  const navigate = useNavigate();

  const handleBack = useCallback(() => {
    const historyIdx = (window.history.state as { idx?: number } | null)?.idx;
    if ((typeof historyIdx === "number" && historyIdx > 0) || window.history.length > 1) {
      navigate(-1);
    } else {
      navigate("/");
    }
  }, [navigate]);

  useEffect(() => {
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === "Escape") handleBack();
    };
    window.addEventListener("keydown", onKeyDown);
    return () => window.removeEventListener("keydown", onKeyDown);
  }, [handleBack]);

  const { title, html } = DOCS[doc] ?? DOCS.privacy;

  return (
    <div className={`w-full h-full flex flex-col ${BACKGROUND.canvas} ${FONT.body}`}>
      {/* Header */}
      <div
        style={{ paddingTop: 'calc(1rem + env(safe-area-inset-top, 0px))' }}
        className={`flex items-center gap-3 px-4 pb-4 border-b ${BORDER.hairline} ${BACKGROUND.raisedBlur} backdrop-blur-md shrink-0`}
      >
        <button
          type="button"
          onClick={handleBack}
          className={`text-xs uppercase tracking-wider ${TEXT.disabled} hover:${TEXT.primary} transition-colors flex items-center gap-1`}
        >
          <ArrowLeft className="w-3.5 h-3.5" />
          Back
        </button>
        <span className={`text-sm font-semibold ${TEXT.primary}`}>{title}</span>
      </div>

      {/* Content — pre-rendered at build time from docs/legal/*.md (see
          scripts/generate-legal-content.mjs), so the client never ships a
          runtime Markdown parser for content that's fully static. Safe to use
          dangerouslySetInnerHTML: this is our own build-time-controlled
          content, never user input. */}
      <div className="flex-1 overflow-y-auto">
        <div className="max-w-2xl mx-auto w-full px-6 py-8" dangerouslySetInnerHTML={{ __html: html }} />
      </div>
    </div>
  );
}
