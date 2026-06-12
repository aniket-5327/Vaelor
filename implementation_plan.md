# Implementation Plan — Design System v2 Phase 4 Migration

Migrate the Nutrition tab elements (`NutritionScreen.tsx` and `NISearchBox.tsx`) to full Design System v2 compliance.

---

## 1. Objectives & Guidelines
*   **Remove non-system colors**: Replace all raw color classes (e.g., `bg-white`, `bg-[#050505]`, `border-zinc-200`, `text-black`, `text-amber-700`) with DS v2 semantic tokens (`BACKGROUND`, `SURFACE`, `BORDER`, `TEXT`, and `COLOR`).
*   **Remove sub-12px text**: Eliminate all text sizes below `12px` (e.g., `text-[9px]`, `text-[10px]`, `text-[11px]`) across headings, body texts, and list items. The badge component (`text-[11px]`) remains the *single sanctioned exception*.
*   **Remove `font-mono` usage**: Ensure monospace fonts are restricted exclusively to the `DebugConsole`.
*   **Ensure Correct Typography Family**: 
    *   Outfit for primary headings/titles and large hero metrics.
    *   Inter (`font-sans`) for all UI labels, button states, descriptions, and body content.
*   **Adopt Accent Badges**: Replace manual raw-colored tag widgets with the standard badge system (`badge("warning")` and `badge("neutral")`).
*   **Prevent Business Logic Regression**: Ensure that search filters, synonym lookup, Levenshtein matching, barcode triggering, database lookup, and logging functions are left entirely intact.

---

## 2. Proposed Changes

### Component: `src/components/NISearchBox.tsx`

#### [MODIFY] [NISearchBox.tsx](file:///c:/Users/anike/OneDrive/Documents/GitHub/Vaelor/src/components/NISearchBox.tsx)
*   **Imports**: Add imports for `COLOR`, `BACKGROUND`, `SURFACE`, `BORDER`, `TEXT` from `../styles/colors`, `RADIUS` from `../styles/radii`, `ELEVATION` from `../styles/elevation`, `FONT` from `../styles/typography`, and `badge` from `../styles/badges`.
*   **Search Box Container & Input** (Lines 340–385):
    *   Replace background `bg-white/5` with `SURFACE.default` or transparent translucent layer.
    *   Replace border `border-white/10` with `BORDER.default`.
    *   Replace input font/text styling with `FONT.body` / `text-sm` and `TEXT.primary` color.
    *   Replace placeholder color `placeholder:text-zinc-600` with `placeholder:text-zinc-500` (or `placeholder:${TEXT.disabled}`).
    *   Adjust focus state to `focus:border-amber-500/30 focus:ring-1 focus:ring-amber-500/30` or system-wide border transition properties.
*   **Search Dropdown Results Card** (Line 395):
    *   Currently: `bg-white border border-zinc-200 rounded-xl overflow-y-auto max-h-[280px] shadow-2xl` (violates dark-mode/zinc guidelines and uses non-system white/zinc-200 colors).
    *   Change to: `${BACKGROUND.raised} border ${BORDER.default} ${RADIUS.md} overflow-y-auto max-h-[280px] ${ELEVATION.raised}`.
*   **Dropdown Item Buttons** (Lines 414–425):
    *   Change button hover/active transitions from `hover:bg-zinc-100 active:bg-zinc-200` to `hover:bg-white/5 active:bg-white/10`.
    *   Change border divider `border-zinc-100` to `BORDER.hairline` (`border-white/5`).
    *   Change title name `text-xs text-black` to `text-xs ${TEXT.primary}` (dark-mode compliant).
    *   Change macro display caption `text-[10px] text-zinc-600 font-mono` to `text-xs ${TEXT.tertiary} font-sans` (removes sub-12px size, monospace font, and non-system colors).
    *   Change food category label from a custom `text-[9px] text-amber-700 bg-amber-100` chip to the standardized Design System `badge("warning")` or `badge("neutral")` (bringing text to the sanctioned `11px` exception size and adopting warning tokens).

---

### Component: `src/components/NutritionScreen.tsx`

#### [MODIFY] [NutritionScreen.tsx](file:///c:/Users/anike/OneDrive/Documents/GitHub/Vaelor/src/components/NutritionScreen.tsx)
*   **Imports**: Add imports for `COLOR`, `BACKGROUND`, `SURFACE`, `BORDER`, `TEXT` from `../styles/colors`, `RADIUS`, `CARD_RADIUS` from `../styles/radii`, `FONT`, `TYPE` from `../styles/typography`, `LAYOUT` from `../styles/spacing`, and `badge` from `../styles/badges`.
*   **Wrapper background** (Line 75):
    *   Change `bg-[#050505] font-sans` to `${BACKGROUND.canvas} ${FONT.body}`.
*   **Header Title** (Line 88):
    *   Change title text styling to `${FONT.display} text-3xl font-semibold tracking-tight ${TEXT.primary}` (aligns with `RecoveryScreen` header hierarchy and adopts Outfit).
*   **Header Description** (Line 96):
    *   Change description to `text-sm ${TEXT.secondary} font-normal` (using Inter body).
*   **"Coming Soon" Hero Banner** (Lines 110–123):
    *   Replace `rounded-2xl border border-amber-500/20 bg-amber-500/[0.05] px-5 py-5` with `${CARD_RADIUS} border ${COLOR.warning.border} ${COLOR.warning.tint} ${LAYOUT.cardPadding}`.
    *   Replace icon badge wrapper `rounded-xl bg-amber-500/10 border border-amber-500/20` with `${RADIUS.md} ${COLOR.warning.tint} border ${COLOR.warning.border}`.
    *   Replace icon `text-amber-400` with `COLOR.warning.text`.
    *   Replace title `text-sm font-medium text-white` with `text-sm font-semibold ${TEXT.primary}`.
    *   Replace sub-12px caption `text-[12px] text-zinc-500` with `text-xs ${TEXT.tertiary}` (12px minimum).
*   **Action List Eyebrow Label** (Line 131):
    *   Replace sub-12px/monospace label `text-[10px] uppercase font-mono tracking-[0.15em] text-zinc-600` with the standard eyebrow label `TYPE.label`.
*   **Action Item Buttons** (Lines 143–165):
    *   Replace custom button classes `bg-white/[0.04] hover:bg-white/[0.07] border border-white/[0.08] hover:border-white/[0.14] rounded-2xl px-4 py-4` with standard card structure: `${SURFACE.default} hover:bg-white/5 border ${BORDER.default} hover:border-white/20 ${CARD_RADIUS} ${LAYOUT.cardPaddingCompact}`.
    *   Replace icon container classes `rounded-xl bg-amber-500/10 border border-amber-500/20` with `${RADIUS.md} ${COLOR.warning.tint} border ${COLOR.warning.border}`.
    *   Replace icon text color `text-amber-400` with `COLOR.warning.text`.
    *   Replace title text `text-[13px] font-medium text-white` with `text-sm font-semibold ${TEXT.primary}` (eliminating arbitrary 13px size).
    *   Replace subtitle text `text-[11px] text-zinc-500 font-light` with `text-xs ${TEXT.tertiary}` or `TYPE.body.secondary` (eliminating sub-12px size).
    *   Replace chevron icon color `text-zinc-600` with `text-zinc-500` (`TEXT.disabled` / `TEXT.tertiary`).
*   **Roadmap Section Eyebrow Label** (Line 175):
    *   Replace custom label `text-[10px] uppercase font-mono tracking-[0.15em] text-zinc-600` with `TYPE.label`.
*   **Roadmap Item Cards** (Lines 186–205):
    *   Replace card container `bg-white/[0.02] border border-white/[0.06] rounded-xl px-4 py-3` with `${SURFACE.subtle} border ${BORDER.hairline} ${RADIUS.md} px-4 py-3`.
    *   Replace icon container `w-8 h-8 rounded-lg bg-white/[0.04] border border-white/[0.07]` with `w-8 h-8 ${RADIUS.sm} ${SURFACE.default} border ${BORDER.hairline}`.
    *   Replace icon color `text-zinc-500` with `TEXT.disabled`.
    *   Replace title text `text-[12px] font-medium text-zinc-400` with `text-xs font-semibold ${TEXT.secondary}` (12px size).
    *   Replace subtitle text `text-[10px] text-zinc-600 font-light` with `text-xs ${TEXT.tertiary}` (eliminating sub-12px size).
    *   Replace "Soon" badge `text-[9px] font-mono ...` with the standard `badge("neutral")` component.

---

## 3. Verification Plan

### Automated Verification
*   **Type-checking**: Run `npm run lint` (`tsc --noEmit`) to verify that all imports are correct and there are no lint/type errors.
*   **Production Build**: Run `npm run build` (`vite build`) to confirm compilation success.

### Manual Visual Verification
*   Deploy locally and navigate to the Nutrition tab.
*   Verify that:
    1.  The Nutrition Screen background matches the dark theme canvas.
    2.  Title typography uses Outfit, while item text uses Inter.
    3.  The search dropdown background and border colors are properly dark (no bright white backgrounds or grey borders).
    4.  No text on either screen appears below 12px (except standard `11px` badges).
    5.  Category labels use the standard DS v2 badge design.
    6.  Buttons/cards render correctly on hover, active state, and have appropriate radii.
