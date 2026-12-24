/**
 * Legal & Support configuration — single source of truth shared by the Profile
 * drawer's "Legal & Support" section and the hosted legal pages (LegalPage).
 *
 * The Privacy Policy and Terms are hosted in-app as real routes (see
 * src/components/Legal/LegalPage.tsx), sourced directly from docs/legal/*.md.
 */

// Support / grievance inbox surfaced in Contact Support + Delete Account and
// substituted into the [CONTACT_EMAIL]/[GRIEVANCE_EMAIL] placeholders in the docs.
export const SUPPORT_EMAIL = "vaelorlabs.dev@gmail.com";

// In-app routes for the hosted legal pages. Every document in docs/legal/ that
// is referenced by another document, by the purchase flow, or by Play policy has
// a route here — a policy that cross-references an unreachable document is a
// real compliance gap, not just a broken link.
export const LEGAL_ROUTES = {
  privacy: "/legal/privacy",
  terms: "/legal/terms",
  medical: "/legal/medical-disclaimer",
  grievance: "/legal/contact",
  subscription: "/legal/subscription",
  refund: "/legal/refund",
  dataSources: "/legal/data-sources",
} as const;

/**
 * @public
 * Publicly reachable account-deletion instructions, served as a static page
 * (public/account-deletion.html) rather than an SPA route.
 *
 * Google Play requires apps that support account creation to publish a
 * deletion URL that works WITHOUT installing or signing into the app, so this
 * one deliberately does not depend on the React bundle. Set VITE_PUBLIC_WEB_URL
 * to the deployed origin; the fallback keeps local/dev builds from linking to
 * a dead absolute URL.
 */
export const ACCOUNT_DELETION_URL =
  `${import.meta.env.VITE_PUBLIC_WEB_URL || "https://vaelor-physique-intelligence.web.app"}/account-deletion.html`;
