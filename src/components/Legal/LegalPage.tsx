import { useNavigate } from "react-router-dom";
import { ArrowLeft } from "lucide-react";
import { BACKGROUND, BORDER, TEXT } from "../../styles/colors";
import { FONT } from "../../styles/typography";
import { privacyHtml, termsHtml } from "./legalContent.generated";

interface LegalPageProps {
  doc: "privacy" | "terms";
}

export function LegalPage({ doc }: LegalPageProps) {
  const navigate = useNavigate();

  const title = doc === "privacy" ? "Privacy Policy" : "Terms & Conditions";
  const html = doc === "privacy" ? privacyHtml : termsHtml;

  return (
    <div className={`w-full h-full flex flex-col ${BACKGROUND.canvas} ${FONT.body}`}>
      {/* Header */}
      <div className={`flex items-center gap-3 p-4 border-b ${BORDER.hairline} ${BACKGROUND.raisedBlur} backdrop-blur-md shrink-0`}>
        <button
          onClick={() => navigate(-1)}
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
