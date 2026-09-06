# ProgressScreen Graphs UI/UX, Touch Interaction, Accessibility & Performance Specification

**Status:** READY FOR IMPLEMENTATION  
**Target Components:**
1. **Weekly Weight Trend** (`src/components/ProgressScreen.tsx:1960-2035`)
2. **7-Day Calorie Adherence** (`src/components/ProgressScreen.tsx:1684-1744`)
3. **Daily Sleep Log** (`src/components/ProgressScreen.tsx:1820-1883`)
4. **Scroll Performance Bridge** (`src/components/MainAppScreen.tsx:197-216`)

---

## 1. Executive Summary & Objective

Transform the three ProgressScreen graphs into a cohesive, high-craft, touch-native data storytelling experience matching Vaelor's OLED-first design language. 

### Key Goals:
- **Zero Calculation Mutations**: Maintain 100% fidelity to the canonical Monday 04:30 calendar week, 04:30 adherence day, rolling 168-hour recovery window, and intraday weigh-in averaging.
- **Touch-First Interactive Inspection**: Replace inoperable desktop-only `title` tooltips with a unified Header Inspection Datum across all 3 graphs.
- **Eliminate Mobile Collisions**: Completely resolve horizontal label overlapping on 320px–360px screens and target line occlusions on Monday (Day 0).
- **OLED Dark-Theme Contrast**: Upgrade invisible empty/future indicators to meet WCAG 2.1 AA (3:1 graphical contrast).
- **GPU-Accelerated Lightweight Motion**: Add silky bar entrance transitions using CSS `scaleY` and existing Framer Motion capabilities with zero bundle size increase and full `prefers-reduced-motion` fallbacks.
- **Zero Scroll Thrashing**: Stabilize `handleScroll` in `MainAppScreen.tsx` with `useCallback` to prevent cascading re-renders of the 600-line dashboard on scroll.

---

## 2. Hard Constraints (What Must NOT Change)

1. **Temporal & Business Logic Invariants**:
   - Monday 04:30:00.000 local calendar week boundaries in `src/utils/calendarWeek.ts`.
   - Trailing 7-week bucketing logic in `getWeeklyWeightTrend`.
   - 04:30 AM adherence day rollover in `src/utils/timeTracker.ts`.
   - Rolling 168-hour window for recovery in `src/utils/recoveryEngine.ts`.
   - Calorie surplus/deficit calculation and projected weight formula.
   - Sleep duration calculations and adherence day attribution.
2. **Zero New Dependencies**:
   - Do NOT install Chart.js, Recharts, D3, Victory, or any third-party charting package.
   - Visualizations must use existing HTML5 flexbox/grid, CSS transforms, SVG reference lines, and `motion` (Framer Motion v12).
3. **Unrelated Scope Isolation**:
   - Do NOT redesign Daily Performance (energy ring), Macro Compliance bars, or history drawer modal views.

---

## 3. Confirmed Defects & Resolutions

### 3.1 Weekly Weight Trend
- **Defect WWT-01 [HIGH]**: On imperial units (`formatWeightPref` output: e.g. `182.5 lbs`), the 9-character label exceeds the column width (~37.7px on 360px phones), overlapping adjacent columns.
  - *Resolution*: Display compact decimal value (`182.5` or `82.4`) above bar on mobile without unit string; place unit (`kg` or `lbs`) in the card header/datum. On tap, display the full formatted value in the Header Inspection Banner.
- **Defect WWT-02 [HIGH]**: Rich tooltip (`Week 36 (Aug 31 – Sep 6)\nAvg: 80.4 kg (3 days)`) is trapped in a native desktop `title` attribute, inoperable on touch screens.
  - *Resolution*: Implement an interactive tap selection state (`selectedWeekKey: string | null`) that renders full week details in a dedicated inspection datum above the chart.
- **Defect WWT-03 [MEDIUM]**: No goal/target reference line exists, unlike Calorie and Sleep graphs.
  - *Resolution*: Render an optional dashed horizontal target line for `answers.targetWeight` when within chart bounds (`answers.targetWeight != null && isFinite(answers.targetWeight) && answers.targetWeight >= weightGraphData.minW && answers.targetWeight <= weightGraphData.maxW`).
    - Position formula: `bottom: ${weightGraphData.maxW === weightGraphData.minW ? 50 : 10 + Math.max(0, Math.min(1, (answers.targetWeight - weightGraphData.minW) / (weightGraphData.maxW - weightGraphData.minW))) * 90}%`.
    - Label position: `right-0 text-right pr-1` (mirrored from Calorie/Sleep target lines to prevent collision with Monday/earliest week bar).
- **Defect WWT-04 [MEDIUM]**: Empty weeks rendered as `w-[12px] h-[2px] opacity-40` have < 1.7:1 contrast on OLED background.
  - *Resolution*: Upgrade to a distinct, rounded pill (`w-3 h-1 bg-zinc-800 border border-zinc-700/50`) with >= 3:1 contrast.
- **Defect WWT-05 [MEDIUM]**: On 1440px desktop screens, 12px bars in 190px columns look like isolated needles.
  - *Resolution*: Apply responsive bar width (`max-w-[12px] sm:max-w-[16px] lg:max-w-[20px]`).
- **Defect WWT-06 [POLISH]**: Current active week is only differentiated by font weight on the x-axis label.
  - *Resolution*: Style current week bar with a subtle border outline or distinct intelligence glow to clearly communicate in-progress status.

### 3.2 7-Day Calorie Adherence
- **Defect CAL-01 [HIGH]**: `TARGET {targetCals}` is anchored at `left-0`, colliding with Monday's bar top and value label.
  - *Resolution*: Anchor target label at `right-0` or integrate target value cleanly into the card header subtitle (`Target: 2,200 kcal/day`), eliminating coordinate space collisions.
- **Defect CAL-02 [MEDIUM]**: "Insufficient data" is rendered in bold uppercase danger red (`COLOR.danger.text`).
  - *Resolution*: Shift color to neutral tertiary (`TEXT.tertiary`), removing false-alarm error styling during early-week usage.
- **Defect CAL-03 [MEDIUM]**: No interactive inspection exists to view exact intake, target delta, or date.
  - *Resolution*: Implement tap selection (`selectedCalorieDay: string | null`) revealing exact macros and delta in the Header Inspection Banner.
- **Defect CAL-04 [MEDIUM]**: High bars (90–100%) push top labels into the card's `overflow-hidden` boundary.
  - *Resolution*: Adjust headroom padding (`top-6`) and headroom calculation multiplier to prevent label clipping.
- **Defect CAL-05 [LOW]**: Future days rendered as `opacity-30` dashes have poor contrast (< 1.5:1).
  - *Resolution*: Use subtle outlined pill slots (`border border-zinc-800/80 bg-zinc-900/30`) with >= 3:1 contrast.

### 3.3 Daily Sleep Log
- **Defect SLP-01 [HIGH]**: Floating time labels (`7h 30m`, 6 characters) horizontally collide on 360px mobile viewports.
  - *Resolution*: Format floating label compactly (`7.5h` or `7h30`) on mobile, revealing full `"7 hours 30 mins"` in the Header Inspection Banner on tap.
- **Defect SLP-02 [HIGH]**: `TARGET 8h` is anchored at `left-0`, colliding with Monday's sleep bar.
  - *Resolution*: Move `TARGET 8h` to `right-0` or integrate into header subtitle.
- **Defect SLP-03 [MEDIUM]**: `sleepGraphData` calculates `minMins` in `useMemo` but render discards it and scales from 0.
  - *Resolution*: Simplify `sleepGraphData` return: remove unused `minMins` calculation and standardize chart scaling from 0 to `maxMins` (minimum 480 mins / 8h baseline) matching the render math.
- **Defect SLP-04 [MEDIUM]**: Sleep quality ("Restful", "Fragmented") is stored in logs but invisible in the graph.
  - *Resolution*: Reveal sleep quality badge in the Header Inspection Banner when a day is tapped.
- **Defect SLP-05 [LOW]**: When sleep is logged today (or weight logged this week), `Add Record` button is replaced by a static non-interactive pill, trapping users from logging naps or correcting wake times.
  - *Resolution*: Make `Sleep Logged` and `Weight Logged` interactive buttons that allow opening the respective modal to edit or add logs.

### 3.4 Cross-Graph Performance
- **Defect PERF-01 [HIGH]**: `handleScroll` in `MainAppScreen.tsx:197` is unmemoized, invalidating `dashboardBody` in `ProgressScreen.tsx:2112` on every scroll event that toggles the dock.
  - *Resolution*: Wrap `handleScroll` in `useCallback` with empty dependency array `[]`.
- **Defect PERF-02 [MEDIUM]**: Bars mapped using array indices `key={i}` instead of stable domain keys.
  - *Resolution*: Use `key={day.dateStr}` for daily graphs and `key={bucket.weekKey}` for weight trend.

---

## 4. Visual Direction & Design System Integration

Follow Vaelor Design System v2 strictly:
- **Canvas / Background**: `bg-[var(--bg-canvas)]` (`#000000` true OLED black).
- **Cards**: `bg-[var(--bg-surface)]` with `border-[var(--border-hairline)]` (`#18181b`).
- **Bar Styling**:
  - **Calorie Adherence**:
    - Compliant / On-target: `bg-white` with subtle glow (`shadow-[0_0_10px_rgba(255,255,255,0.15)]`).
    - Exceeded target (+100 kcal): `bg-rose-500` with soft danger glow.
    - Selected Bar: Highlighted with clean white ring and amplified halo.
  - **Daily Sleep Log**:
    - Logged bar: `bg-white` with soft ambient glow.
    - Selected Bar: Violet/intelligence ring (`#a855f7`).
  - **Weekly Weight Trend**:
    - Completed weeks: `bg-white`.
    - Active (in-progress) week: Clean outline with dashed border or subtle violet pulse indicator.
- **Header Inspection Banner (Shared UX Pattern)**:
  - Positioned above the chart coordinate area.
  - Height: Fixed `h-7` to prevent layout shift between default state and inspected state.
  - Default State: Displays section title and subtle subtitle (e.g. `Weekly Weight Trend · 7-Week History`).
  - Active Inspected State: Smooth cross-fade (`opacity` transition) displaying:
    - Date / Week label in `text-xs font-medium text-white`
    - Metric value in `text-xs font-semibold text-white tabular-nums`
    - Contextual badge (e.g. `+0.4 kg/wk`, `+120 kcal surplus`, `Restful · 7h 45m`)

---

## 5. Responsive Behavior Matrix

| Viewport Width | Calorie Adherence | Daily Sleep Log | Weekly Weight Trend | Touch Targets |
|---|---|---|---|---|
| **320px–360px** (Compact Mobile) | Column width: ~37px. Floating values: integer cals (`2180`). Target label on right. | Column width: ~37px. Floating values: compact (`7.5h`). Target label on right. | Column width: ~37px. Values: decimal without unit (`80.4`). Full details in Header Banner. | Each column wrapped in full-height invisible touch target (`min-w-[44px]`). |
| **390px–428px** (Standard Mobile) | Column width: ~44px. Comfortable spacing. | Column width: ~44px. Full format (`7h 30m`) fits cleanly. | Column width: ~44px. Decimal values fit cleanly. | 44px touch targets. |
| **768px–1024px** (Tablet) | 2-column grid (`@[768px]:grid-cols-2`). Column width: ~48px. | 2-column grid. Column width: ~48px. | Full-width container. Bar max-width: `16px`. | Touch targets >= 44px. |
| **1280px+** (Desktop) | Half-width card. Column width: ~80px. Bar max-width: `16px`. | Half-width card. Column width: ~80px. Bar max-width: `16px`. | Full-width card. Bar max-width: `20px`. Generous breathing room. | Hover and click inspection. |

---

## 6. Animation Specification

### 6.1 Hardware-Accelerated Bar Reveal
- **Trigger**: Initial card mount or tab activation.
- **Implementation**: Animate `transform: scaleY(0)` to `scaleY(1)` with `transform-origin: bottom`.
  - *Critical*: Do NOT animate CSS `height`. Animating `scaleY` is handled entirely on the GPU compositor thread without triggering browser reflow.
- **Timing**:
  - `duration: 0.35s`
  - `ease: [0.16, 1, 0.3, 1]` (custom cubic bezier for snappy, deceleration curve)
  - `staggerChildren: 0.035s` (wave reveal across the 7 bars from Monday to Sunday)
- **Data Updates**:
  - When new logs are added, the bar height updates via CSS `transition: height 0.35s cubic-bezier(0.16, 1, 0.3, 1)`.

### 6.2 Touch Feedback & Inspection Banner
- **Bar Tap**: Active bar smoothly scales by `1.08x` with a subtle glow increase.
- **Header Banner Transition**: Cross-fade between default title and inspection details using `transition: opacity 0.2s ease`.

### 6.3 Reduced-Motion Fallback
- Wrap all animations in `@media (prefers-reduced-motion: reduce)`:
  - `scaleY` defaults to `1` immediately.
  - CSS transitions are disabled (`transition: none !important`).
  - Tap selection updates instantly without transition delay.

---

## 7. Accessibility Specification (WCAG 2.1 AA)

1. **Semantic Roles & ARIA Attributes**:
   - Each chart card container must have:
     - `role="region"`
     - `aria-label="[Chart Name], 7-day visualization"`
   - Each bar interactive column must have:
     - `role="button"`
     - `tabIndex={0}`
     - `aria-label="[Day/Week Name], [Metric Value], [Target comparison]"`
     - `aria-pressed={isSelected}`
     - `onKeyDown`: Activate/toggle selection on `Enter` or `Space` key press for full keyboard accessibility.
2. **Screen Reader Accessible Table Fallback**:
   - Include a hidden `<div className="sr-only">` inside each chart card containing a semantic HTML `<table>` or descriptive list:
     - e.g. `"Monday: 2,150 kcal (50 kcal under target); Tuesday: 2,300 kcal (100 kcal over target)..."`
3. **Contrast Compliance**:
   - All text must maintain >= 4.5:1 contrast against `#09090b`.
   - Empty/future slot indicators must maintain >= 3:1 contrast against `#09090b`.
4. **Touch Target Size**:
   - Each bar's tap container must span the full height of the coordinate area (112px) with a minimum hit width of 44px, centered on the bar.

---

## 8. Exact Files Allowed to Change

1. **`src/components/ProgressScreen.tsx`**:
   - Update `calorieGraphData`, `sleepGraphData`, `weightGraphData` hooks to output stable keys (`dateStr`, `weekKey`) and clean data.
   - Add local interactive states: `selectedWeekKey: string | null`, `selectedCalorieDate: string | null`, `selectedSleepDate: string | null`.
   - **Critical Memoization Rule**: Explicitly include `selectedWeekKey`, `selectedCalorieDate`, and `selectedSleepDate` in the `dashboardBody` `useMemo` dependency array (`line 2107`) so tap selections trigger reactive banner updates without losing memoization benefits.
   - Refactor Section 1.5 (Calorie Adherence), Daily Sleep Log, and Weekly Weight Trend cards to implement the Header Inspection Banner, mobile collision fixes, right-aligned target lines, and accessible bar containers.
2. **`src/components/MainAppScreen.tsx`**:
   - Memoize `handleScroll` with `useCallback` with dependency array `[]` to eliminate scroll re-render thrashing.
3. **`src/components/ProgressScreen.test.ts` (or new targeted test file `src/components/ProgressGraphs.test.ts`)**:
   - Add unit and integration tests verifying rendering invariants, collision guards, and accessibility attributes.

*No other files in `src/`, `android/`, or `firestore.rules` may be modified.*

---

## 9. Comprehensive Test Plan

The implementation must be validated by automated tests covering:

1. **Collision & Coordinate Tests**:
   - Verify that on a simulated 320px viewport, floating weight strings in imperial units (`lbs`) do not overlap adjacent columns.
   - Verify target line label position does not share horizontal coordinates with Monday (Day 0).
   - Verify high bars (100% target) maintain minimum 16px headroom below the card top border to prevent label clipping.
2. **Selection & Inspection Tests**:
   - Tapping bar index 2 (Wednesday) updates the Header Inspection Banner with Wednesday's exact date and metric value.
   - Tapping an empty/future bar shows `"No data logged for [Date]"` in the inspection banner.
   - Tapping the same bar a second time dismisses the selection.
3. **Temporal Invariant Preservation**:
   - Verify `getWeeklyWeightTrend` produces identical 7 calendar-week buckets before and after UI changes.
   - Verify `getCurrentCalendarWeekDays` produces Monday–Sunday sequence before and after UI changes.
4. **Accessibility Tests**:
   - Verify all 3 chart containers have `role="region"` and valid `aria-label`.
   - Verify screen reader fallback text accurately reflects all 7 days' values.
5. **Scroll Performance Benchmark**:
   - Verify `handleScroll` retains reference equality across parent re-renders.

---

## 10. Acceptance Criteria

1. **Clean Sequential Foreground Verification**:
   - `npm test` passes 100% (all existing 945 tests + new graph tests).
   - `npm run lint` (`tsc --noEmit`) passes with 0 errors.
   - `npm run build` (`vite build`) completes with 0 errors and no significant bundle size growth (< 1.5 kB gzip).
2. **Visual & Ergonomic Acceptance**:
   - No floating text overlap on 320px, 360px, 390px, or 768px viewports.
   - Target line labels do not collide with Monday's bar top.
   - All 3 graphs feature interactive tap selection with rich detail in the Header Inspection Banner.
   - Empty and future day slots are clearly visible with >= 3:1 contrast on OLED black displays.
   - Smooth 60/120fps GPU-accelerated bar reveal animations on mount.
   - Full `prefers-reduced-motion` compliance.
   - No sticky `:hover` scale glitches on touch devices.
