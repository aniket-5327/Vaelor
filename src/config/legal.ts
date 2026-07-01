/**
 * Legal & Support configuration — single source of truth shared by the Profile
 * drawer's "Legal & Support" section and the hosted legal pages (LegalPage).
 *
 * The Privacy Policy and Terms are hosted in-app as real routes (see
 * src/components/Legal/LegalPage.tsx), sourced directly from docs/legal/*.md.
 */

// Support / grievance inbox surfaced in Contact Support + Delete Account and
// substituted into the [CONTACT_EMAIL]/[GRIEVANCE_EMAIL] placeholders in the docs.
export const SUPPORT_EMAIL = "ray.mailbox121@gmail.com";

// In-app routes for the hosted legal pages.
export const LEGAL_ROUTES = {
  privacy: "/legal/privacy",
  terms: "/legal/terms",
} as const;
