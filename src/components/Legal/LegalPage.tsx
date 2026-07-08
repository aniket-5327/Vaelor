import { useNavigate } from "react-router-dom";
import { ArrowLeft } from "lucide-react";
import Markdown from "react-markdown";
import remarkGfm from "remark-gfm";
import type { Components } from "react-markdown";
import { BACKGROUND, BORDER, TEXT, COLOR, SURFACE } from "../../styles/colors";
import { FONT, TYPE } from "../../styles/typography";
import { RADIUS } from "../../styles/radii";
import { SUPPORT_EMAIL } from "../../config/legal";

// Raw markdown is imported at build time (single source of truth = docs/legal/*.md).
import privacyRaw from "../../../docs/legal/privacy-policy.md?raw";
import termsRaw from "../../../docs/legal/terms-of-service.md?raw";

// Map markdown elements to DS v2-styled elements so the hosted pages match the
// app's design system (no raw hardcoded values in user-facing output).
const mdComponents: Components = {
  h1: ({ children }) => <h1 className={`${TYPE.heading.title} mb-4`}>{children}</h1>,
  h2: ({ children }) => <h2 className={`${TYPE.heading.section} mt-8 mb-3`}>{children}</h2>,
  h3: ({ children }) => <h3 className={`${TYPE.subheading} mt-6 mb-2`}>{children}</h3>,
  p: ({ children }) => <p className={`${TYPE.body.base} ${TEXT.secondary} mb-4`}>{children}</p>,
  ul: ({ children }) => <ul className={`list-disc pl-5 mb-4 space-y-1.5 ${TEXT.secondary} ${TYPE.body.base}`}>{children}</ul>,
  ol: ({ children }) => <ol className={`list-decimal pl-5 mb-4 space-y-1.5 ${TEXT.secondary} ${TYPE.body.base}`}>{children}</ol>,
  li: ({ children }) => <li className="leading-relaxed">{children}</li>,
  strong: ({ children }) => <strong className={`font-semibold ${TEXT.primary}`}>{children}</strong>,
  em: ({ children }) => <em className="italic">{children}</em>,
  a: ({ href, children }) => (
    <a href={href} target="_blank" rel="noopener noreferrer" className={`${COLOR.intelligence.text} underline underline-offset-2`}>
      {children}
    </a>
  ),
  hr: () => <hr className={`my-6 border-t ${BORDER.hairline}`} />,
  code: ({ children }) => (
    <code className={`${FONT.mono} text-xs ${SURFACE.default} ${TEXT.primary} px-1.5 py-0.5 ${RADIUS.sm}`}>{children}</code>
  ),
  table: ({ children }) => (
    <div className="overflow-x-auto mb-4">
      <table className={`w-full text-left border ${BORDER.hairline} ${RADIUS.md} border-collapse`}>{children}</table>
    </div>
  ),
  thead: ({ children }) => <thead className={SURFACE.subtle}>{children}</thead>,
  // th: label typography but primary-colored (not TYPE.label's tertiary) — inlined so the
  // color is unambiguous rather than depending on which arbitrary text-color utility Tailwind
  // sorts later; keeps table headers at full-emphasis primary in both themes.
  th: ({ children }) => (
    <th className={`font-sans font-medium uppercase text-[var(--text-primary)] text-xs tracking-[0.08em] leading-[1.2] px-3 py-2 border ${BORDER.hairline}`}>{children}</th>
  ),
  td: ({ children }) => (
    <td className={`${TYPE.body.secondary} px-3 py-2 border ${BORDER.hairline} align-top`}>{children}</td>
  ),
};

interface LegalPageProps {
  doc: "privacy" | "terms";
}

export function LegalPage({ doc }: LegalPageProps) {
  const navigate = useNavigate();

  const title = doc === "privacy" ? "Privacy Policy" : "Terms & Conditions";
  const raw = doc === "privacy" ? privacyRaw : termsRaw;

  // Substitute the real support inbox for the docs' email placeholders. Other
  // [BRACKET] placeholders (legal entity, dates, jurisdiction) still require
  // business/legal input before publication.
  const content = raw
    .replaceAll("[CONTACT_EMAIL]", SUPPORT_EMAIL)
    .replaceAll("[GRIEVANCE_EMAIL]", SUPPORT_EMAIL);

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

      {/* Content */}
      <div className="flex-1 overflow-y-auto">
        <div className="max-w-2xl mx-auto w-full px-6 py-8">
          <Markdown remarkPlugins={[remarkGfm]} components={mdComponents}>
            {content}
          </Markdown>
        </div>
      </div>
    </div>
  );
}
