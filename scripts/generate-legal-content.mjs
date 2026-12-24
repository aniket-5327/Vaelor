#!/usr/bin/env node
/**
 * Build-time codegen: pre-renders docs/legal/*.md to static HTML strings so the
 * production client bundle never has to ship a runtime Markdown parser
 * (react-markdown + remark-gfm + their unified/micromark transitive tree —
 * ~47.5 kB gzip) for content that is fully known at build time.
 *
 * docs/legal/*.md remains the single source of truth; this script regenerates
 * src/components/Legal/legalContent.generated.ts on every `npm run build` (via
 * the `prebuild` lifecycle hook in package.json). The generated file is
 * gitignored — it's fully reproducible from the .md sources + this script.
 *
 * Style-token duplication note: the class strings below are the resolved output
 * of DS v2 tokens (TYPE, TEXT, COLOR, BORDER, SURFACE, RADIUS, FONT) as of the
 * time this script was written, duplicated here because this plain Node script
 * can't import the project's .ts token files directly. If typography.ts /
 * colors.ts / radii.ts change the values used below, update this script too.
 */
import { readFileSync, writeFileSync, mkdirSync } from "node:fs";
import { fileURLToPath } from "node:url";
import path from "node:path";
import React from "react";
import { renderToStaticMarkup } from "react-dom/server";
import Markdown from "react-markdown";
import remarkGfm from "remark-gfm";

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const root = path.resolve(__dirname, "..");

// Mirrors src/config/legal.ts's SUPPORT_EMAIL.
const SUPPORT_EMAIL = "vaelorlabs.dev@gmail.com";

const h = React.createElement;

// Mirrors LegalPage.tsx's mdComponents mapping, with each DS v2 token resolved
// to its literal class string (see file header note).
const mdComponents = {
  h1: ({ children }) => h("h1", { className: "font-heading font-semibold text-[var(--text-primary)] tracking-tight text-2xl leading-[1.1] mb-4" }, children),
  h2: ({ children }) => h("h2", { className: "font-heading font-semibold text-[var(--text-primary)] tracking-tight text-xl leading-[1.15] mt-8 mb-3" }, children),
  h3: ({ children }) => h("h3", { className: "font-sans font-semibold text-[var(--text-primary)] text-base leading-[1.3] mt-6 mb-2" }, children),
  p: ({ children }) => h("p", { className: "font-sans font-normal text-[var(--text-body)] text-sm leading-[1.55] text-[var(--text-secondary)] mb-4" }, children),
  ul: ({ children }) => h("ul", { className: "list-disc pl-5 mb-4 space-y-1.5 text-[var(--text-secondary)] font-sans font-normal text-[var(--text-body)] text-sm leading-[1.55]" }, children),
  ol: ({ children }) => h("ol", { className: "list-decimal pl-5 mb-4 space-y-1.5 text-[var(--text-secondary)] font-sans font-normal text-[var(--text-body)] text-sm leading-[1.55]" }, children),
  li: ({ children }) => h("li", { className: "leading-relaxed" }, children),
  strong: ({ children }) => h("strong", { className: "font-semibold text-[var(--text-primary)]" }, children),
  em: ({ children }) => h("em", { className: "italic" }, children),
  a: ({ href, children }) => h("a", { href, target: "_blank", rel: "noopener noreferrer", className: "text-[var(--color-intelligence-text)] underline underline-offset-2" }, children),
  hr: () => h("hr", { className: "my-6 border-t border-[var(--border-hairline)]" }),
  code: ({ children }) => h("code", { className: "font-mono text-xs bg-[var(--surface-default)] text-[var(--text-primary)] px-1.5 py-0.5 rounded-lg" }, children),
  table: ({ children }) => h("div", { className: "overflow-x-auto mb-4" }, h("table", { className: "w-full text-left border border-[var(--border-hairline)] rounded-xl border-collapse" }, children)),
  thead: ({ children }) => h("thead", { className: "bg-[var(--surface-subtle)]" }, children),
  th: ({ children }) => h("th", { className: "font-sans font-medium uppercase text-[var(--text-primary)] text-xs tracking-[0.08em] leading-[1.2] px-3 py-2 border border-[var(--border-hairline)]" }, children),
  td: ({ children }) => h("td", { className: "font-sans font-normal text-[var(--text-tertiary)] text-xs leading-[1.5] px-3 py-2 border border-[var(--border-hairline)] align-top" }, children),
};

function renderDoc(mdRelativePath) {
  const raw = readFileSync(path.join(root, mdRelativePath), "utf-8");
  const content = raw
    .replaceAll("[CONTACT_EMAIL]", SUPPORT_EMAIL)
    .replaceAll("[GRIEVANCE_EMAIL]", SUPPORT_EMAIL);
  const element = h(Markdown, { remarkPlugins: [remarkGfm], components: mdComponents }, content);
  return renderToStaticMarkup(element);
}

// Every legal document that has an in-app route. The Terms cross-reference the
// Medical Disclaimer and the Contact & Grievance Policy, and Play policy requires
// the Subscription and Refund policies to be reachable before purchase — so all
// six are rendered here rather than leaving four of them unreachable on disk.
const privacyHtml = renderDoc("docs/legal/privacy-policy.md");
const termsHtml = renderDoc("docs/legal/terms-of-service.md");
const medicalHtml = renderDoc("docs/legal/medical-disclaimer.md");
const grievanceHtml = renderDoc("docs/legal/contact-grievance-policy.md");
const subscriptionHtml = renderDoc("docs/legal/subscription-policy.md");
const refundHtml = renderDoc("docs/legal/refund-policy.md");
const dataSourcesHtml = renderDoc("docs/legal/data-sources.md");

const outDir = path.join(root, "src/components/Legal");
mkdirSync(outDir, { recursive: true });

const out = `// AUTO-GENERATED by scripts/generate-legal-content.mjs — do not hand-edit.
// Source of truth: docs/legal/*.md.
// Regenerated automatically as part of \`npm run build\` (see the \`prebuild\`
// script in package.json). This file is gitignored.

export const privacyHtml = ${JSON.stringify(privacyHtml)};
export const termsHtml = ${JSON.stringify(termsHtml)};
export const medicalHtml = ${JSON.stringify(medicalHtml)};
export const grievanceHtml = ${JSON.stringify(grievanceHtml)};
export const subscriptionHtml = ${JSON.stringify(subscriptionHtml)};
export const refundHtml = ${JSON.stringify(refundHtml)};
export const dataSourcesHtml = ${JSON.stringify(dataSourcesHtml)};
`;

writeFileSync(path.join(outDir, "legalContent.generated.ts"), out, "utf-8");
console.log("[legal-content] Generated src/components/Legal/legalContent.generated.ts");
