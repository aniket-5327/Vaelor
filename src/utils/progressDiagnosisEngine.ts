import type { RecoveryData, AdaptiveTargetReviewResult } from './recoveryEngine';
import type { PhysiqueClassification } from './physiqueClassification';
import { resolveAdherenceDay } from './timeTracker';

/**
 * Phase 5B — Calorie Log vs Weight Trend Intelligence.
 *
 * This engine answers a single question the other recovery surfaces do NOT:
 * "Does the scale agree with what you logged?" It reconciles logged calorie
 * intake (avgDailyCals vs targetCalories) against the observed weight trend
 * (weeklyWeightDelta vs the strategy-expected band already classified by
 * recoveryEngine), and names the most likely reason for any disagreement.
 *
 * Division of labour (so the three cards never contradict each other):
 *  - Adaptive Target Review  → what to DO (the kcal recommendation).
 *  - Progress Explanation     → which FACTOR is the week's bottleneck.
 *  - Progress Diagnosis (this) → WHY the log and the scale disagree, deferring
 *    every kcal recommendation back to the Adaptive Target Review.
 *
 * Classification only enriches copy. It never selects the diagnosis and never
 * touches confidence. No physiology is recomputed here — band classification
 * and confidence are consumed read-only from recoveryEngine.
 */

export type ProgressDiagnosis =
  | 'Insufficient Data'
  | 'Logging Mismatch'
  | 'Intake Off Target'
  | 'Trend Ahead of Plan'
  | 'Strong Alignment';

export type DiagnosisConfidence = 'High' | 'Medium' | 'Low';

export interface ProgressDiagnosisResult {
  diagnosis: ProgressDiagnosis;
  /** What is happening. */
  what: string;
  /** Why it is happening. */
  why: string;
  /** Which signal supports the conclusion. */
  signal: string;
  confidence: DiagnosisConfidence;
  action: string;
}

export interface ProgressDiagnosisInputs {
  recoveryData: RecoveryData;
  adaptiveTargetReview: AdaptiveTargetReviewResult;
  recommendedStrategy: string;
  targetCalories: number;
  targetProteinGrams: number;
  classification?: PhysiqueClassification;
}

/** Below this, axis placement is too close to its threshold to flavor copy with. */
const CLASSIFICATION_CONFIDENCE_THRESHOLD = 0.3;
/**
 * %-of-target kcal/day gap that counts as a meaningful adherence deviation.
 * %-based rather than a flat kcal figure — a fixed 150 kcal band was a much
 * larger relative deviation for a small target (e.g. a 1400 kcal cut) than a
 * large one (e.g. a 3500 kcal bulk), matching the same fix in recoveryEngine's
 * calorie sub-score. 6% mirrors that scale (150 / ~2500 kcal reference ≈ 6%).
 */
export const INTAKE_GAP_THRESHOLD_PCT = 0.06;

function toConfidence(raw: string): DiagnosisConfidence {
  return raw === 'High' || raw === 'Medium' || raw === 'Low' ? raw : 'Medium';
}

function bumpConfidence(c: DiagnosisConfidence): DiagnosisConfidence {
  return c === 'Low' ? 'Medium' : 'High';
}

/**
 * Confidence is derived ONLY from RecoveryData confidence and Adaptive Target
 * Review evidence. A flagged review (RED/AMBER) is corroborating evidence that
 * the log/scale disagreement is real, so it raises confidence.
 */
function applyReviewEvidence(base: DiagnosisConfidence, severity: AdaptiveTargetReviewResult['severity']): DiagnosisConfidence {
  if (severity === 'RED') return 'High';
  if (severity === 'AMBER') return bumpConfidence(base);
  return base;
}

/**
 * Optional, strictly additive context clause. Describes what the numbers mean
 * for this body composition — never alters the diagnosis or confidence.
 */
function classificationFlavor(
  classification: PhysiqueClassification | undefined,
  diagnosis: ProgressDiagnosis
): string | null {
  if (!classification || classification.confidence < CLASSIFICATION_CONFIDENCE_THRESHOLD) {
    return null;
  }

  const { muscularity, adiposity } = classification.axes;

  switch (diagnosis) {
    case 'Logging Mismatch':
      if (adiposity.relative === 'high') {
        return `Given your current composition there's real fat to lose here — closing the logging gap should show on the scale quickly.`;
      }
      if (muscularity.relative === 'high' && adiposity.relative === 'low') {
        return `At your current leanness the margin for hidden calories is small, so even modest unlogged intake is enough to stall progress.`;
      }
      return null;

    case 'Trend Ahead of Plan':
      if (muscularity.relative === 'high' || adiposity.relative === 'low') {
        return `At your current leanness a fast early swing is far more likely water than fat or muscle.`;
      }
      return null;

    case 'Intake Off Target':
      if (adiposity.relative === 'high') {
        return `With fat loss as the priority for your composition, tightening intake back to target is the highest-leverage move.`;
      }
      return null;

    case 'Strong Alignment':
      if (muscularity.relative === 'high' && adiposity.relative === 'high') {
        return `Your composition has meaningful fat to lose with muscle largely preserved, so this alignment is working in your favour.`;
      }
      if (muscularity.relative === 'low' && adiposity.relative === 'low') {
        return `Your composition has real room to build while staying lean, so holding this alignment compounds well.`;
      }
      return null;

    default:
      return null;
  }
}

/**
 * Reconciles logged calorie intake against the observed weight trend and names
 * the most likely cause. First-match-wins over a fixed hierarchy.
 */
export function computeProgressDiagnosis(inputs: ProgressDiagnosisInputs): ProgressDiagnosisResult {
  const { recoveryData, adaptiveTargetReview, recommendedStrategy, targetCalories, classification } = inputs;
  const {
    confidence: dataConfidence,
    avgDailyCals,
    weeklyWeightDelta,
    ratePct,
    expMinPct,
    expMaxPct,
    hasReliableWeightTrend,
  } = recoveryData;

  const loggedWeightDays = new Set(
    recoveryData.recentWeight.map((w) => resolveAdherenceDay(w))
  ).size;

  // ── Formatted evidence fragments (built once, reused in copy) ──────────────
  const calsFmt = Math.round(avgDailyCals);
  const targetFmt = Math.round(targetCalories);
  const calGap = Math.round(avgDailyCals - targetCalories);
  const gapFmt = `${calGap >= 0 ? '+' : ''}${calGap}`;
  const deltaFmt = `${weeklyWeightDelta >= 0 ? '+' : ''}${weeklyWeightDelta.toFixed(2)} kg/week`;

  const withFlavor = (diagnosis: ProgressDiagnosis, why: string): string => {
    const flavor = classificationFlavor(classification, diagnosis);
    return flavor ? `${why} ${flavor}` : why;
  };

  // ── 1. Insufficient Data ───────────────────────────────────────────────────
  // Mirrors the Adaptive Target Review gate plus the requirement for at least
  // one weigh-in, so a reconciliation is never attempted without both sides.
  if (!adaptiveTargetReview.isAvailable || loggedWeightDays === 0) {
    return {
      diagnosis: 'Insufficient Data',
      what: "There isn't enough paired food and weight history to reconcile your intake against the scale.",
      why: 'A reliable read needs several days of both calorie logs and weigh-ins inside the same window.',
      signal: `Logged weigh-ins: ${loggedWeightDays} · ${adaptiveTargetReview.evidenceLoggedDays}`,
      confidence: 'Low',
      action: "Log at least 3 days of food entries and consistent weigh-ins to enable progress analysis.",
    };
  }

  // ── Intake adherence vs target ─────────────────────────────────────────────
  const intakeGapThreshold = targetCalories * INTAKE_GAP_THRESHOLD_PCT;
  const intakeOnTarget = Math.abs(calGap) <= intakeGapThreshold;
  const intakeAbove = calGap > intakeGapThreshold;
  const intakeBelow = calGap < -intakeGapThreshold;

  // ── Weight trend vs strategy-expected band (band edges from recoveryEngine) ──
  // Band side MUST come from the actual %-of-bodyweight rate against the band edges,
  // never from `weightTrendDirection`. That field carries only the SIGN of
  // weeklyWeightDelta, and for a Cut the entire expected band is negative — so
  // "losing faster than planned" and "barely losing at all" both report 'down'. The
  // old sign-based check therefore labelled a stalling cutter "Trend Ahead of Plan"
  // and short-circuited the Intake Off Target / Logging Mismatch branches that
  // actually applied.
  const expectLoss = recommendedStrategy === 'Cut';
  const expectGain = recommendedStrategy === 'Lean Bulk';

  // expMinPct/expMaxPct are strategy-derived and always populated, but the rate is
  // only meaningful with a reliable trend (the Insufficient Data gate above already
  // requires one via adaptiveTargetReview.isAvailable; this keeps it explicit).
  const withinBand = hasReliableWeightTrend && ratePct >= expMinPct && ratePct <= expMaxPct;
  // Trending heavier / lighter than the plan expects, measured against the band edges.
  const trendAbovePlan = hasReliableWeightTrend && ratePct > expMaxPct;
  const trendBelowPlan = hasReliableWeightTrend && ratePct < expMinPct;

  // Beyond the AGGRESSIVE edge of the band in the intended direction: a Cut losing
  // faster than the fastest expected rate, or a Lean Bulk gaining faster than expected.
  const fasterThanPlan = (expectLoss && trendBelowPlan) || (expectGain && trendAbovePlan);
  // On the CONSERVATIVE side of the band while still moving the intended way — e.g. a
  // cutter losing, but slower than the slowest expected rate. Previously mislabelled
  // as ahead-of-plan; it now falls through to the intake/logging branches below.
  const slowerThanPlan =
    (expectLoss && trendAbovePlan && ratePct < 0) ||
    (expectGain && trendBelowPlan && ratePct > 0);
  // Moving against the intended direction (a cutter gaining or flat, a bulker losing
  // or flat), or any out-of-band drift while maintaining/recomping — which has no
  // intended direction, so every out-of-band move counts.
  const wrongWay =
    hasReliableWeightTrend && !withinBand && !fasterThanPlan && !slowerThanPlan;
  // Off-plan in either fashion — both need reconciling against logged intake.
  const offPlan = wrongWay || slowerThanPlan;
  // The off-target intake itself accounts for the drift direction.
  const intakeExplainsDrift = (trendAbovePlan && intakeAbove) || (trendBelowPlan && intakeBelow);

  const criticalWarning = recoveryData.warnings?.find(
    (w) => w.severity === 'critical' && (w.category === 'energy_intake' || w.category === 'weight_trajectory')
  );

  // ── 2. Strong Alignment ────────────────────────────────────────────────────
  if (withinBand && intakeOnTarget && !criticalWarning) {
    return {
      diagnosis: 'Strong Alignment',
      what: 'Your logged intake and your weight trend agree.',
      why: withFlavor(
        'Strong Alignment',
        `You're averaging ${calsFmt} kcal against a ${targetFmt} kcal target and weight is moving ${deltaFmt} — right where a ${recommendedStrategy} should put it.`
      ),
      signal: `Calorie gap ${gapFmt} kcal/day and weight sitting inside the expected ${recommendedStrategy} band.`,
      confidence: adaptiveTargetReview.severity === 'GREEN' ? 'High' : toConfidence(dataConfidence),
      action: "Maintain your current nutrition and training routine; intake and scale trends are working as planned.",
    };
  }

  // ── 3. Critical Warning Override (must run before fasterThanPlan) ──────────
  if (criticalWarning) {
    if (criticalWarning.category === 'energy_intake' || intakeAbove || intakeBelow || avgDailyCals < targetCalories * 0.65) {
      return {
        diagnosis: 'Intake Off Target',
        what: 'Critical nutritional warning active — intake is outside safe parameters.',
        why: withFlavor(
          'Intake Off Target',
          `${criticalWarning.message} Aligning intake with planned targets is required.`
        ),
        signal: `Calorie gap ${gapFmt} kcal/day with active critical warning.`,
        confidence: 'High',
        action: "Bring your daily intake back in line with your estimated calorie target to re-establish expected progress.",
      };
    }
    return {
      diagnosis: 'Logging Mismatch',
      what: 'Critical trajectory warning active — weight rate is outside safe parameters.',
      why: withFlavor(
        'Logging Mismatch',
        `${criticalWarning.message} The calorie recommendation below shows the required adjustment.`
      ),
      signal: `Critical warning: ${criticalWarning.message}`,
      confidence: 'High',
      action: "Audit unlogged snacks, oils, or portion estimations, and consult your Adaptive Target recommendation below.",
    };
  }

  // ── 4. Trend Ahead of Plan ─────────────────────────────────────────────────
  // Moving faster than the band in the intended direction — usually early
  // water/glycogen. Defer any kcal change to the Adaptive Target Review.
  if (fasterThanPlan) {
    const why = expectLoss
      ? `You're logging ~${calsFmt} kcal but losing ${deltaFmt} — quicker than that deficit alone explains. Early in a cut this is usually water and glycogen and tends to settle within a week or two.`
      : `You're logging ~${calsFmt} kcal but gaining ${deltaFmt} — faster than a lean bulk should, so more of it may be water or fat.`;
    return {
      diagnosis: 'Trend Ahead of Plan',
      what: 'Weight is moving faster than your logged intake predicts.',
      why: withFlavor('Trend Ahead of Plan', `${why} Hold the current target unless the recommendation below says otherwise.`),
      signal: `Observed ${deltaFmt} is beyond the fast edge of the expected ${recommendedStrategy} band (intake ${gapFmt} kcal/day vs target).`,
      confidence: applyReviewEvidence(toConfidence(dataConfidence), adaptiveTargetReview.severity),
      action: "Hold current targets while this trend settles, and review Adaptive Target before making any calorie changes.",
    };
  }

  // ── 4. Off-target intake explains the drift ────────────────────────────────
  // Covers both off-plan shapes: moving the wrong way, and moving the right way but
  // slower than the band's conservative edge (e.g. a cut crawling at -0.05 %/week
  // while intake runs over target).
  if (offPlan && intakeExplainsDrift) {
    const why = intakeAbove
      ? `You're averaging ${calsFmt} kcal, about ${gapFmt} kcal over your ${targetFmt} target, and the scale (${deltaFmt}) reflects that surplus rather than a metabolic issue.`
      : `You're averaging ${calsFmt} kcal, about ${gapFmt} kcal under your ${targetFmt} target, and the scale (${deltaFmt}) reflects that shortfall.`;
    return {
      diagnosis: 'Intake Off Target',
      what: 'Your weight trend matches what you are actually eating — not your plan.',
      why: withFlavor('Intake Off Target', `${why} Bringing intake back toward target should realign the trend.`),
      signal: `Calorie gap ${gapFmt} kcal/day — large enough to account for the trend on its own.`,
      confidence: applyReviewEvidence(toConfidence(dataConfidence), adaptiveTargetReview.severity),
      action: "Bring your daily intake back in line with your estimated calorie target to re-establish expected progress.",
    };
  }

  // ── 5. Logging Mismatch ────────────────────────────────────────────────────
  // Weight is drifting the wrong way — or moving far slower than planned — while
  // logged intake says it shouldn't: the log and the scale disagree. (Falls through
  // here for any off-plan case where off-target intake does NOT explain the drift.)
  if (offPlan) {
    let why: string;
    if (expectLoss) {
      why = `You're logging ~${calsFmt} kcal — a deficit against your ${targetFmt} target — yet weight is at ${deltaFmt}. The most common explanation is unlogged calories: bites, oils, drinks, or underestimated portions.`;
    } else if (expectGain) {
      why = `You're logging ~${calsFmt} kcal — a surplus against your ${targetFmt} target — yet weight is stalling at ${deltaFmt}. Either the log overstates intake or your daily burn is higher than estimated.`;
    } else {
      why = `You're logging ~${calsFmt} kcal near your ${targetFmt} maintenance target, yet weight is drifting ${deltaFmt}. That points to intake the log isn't fully capturing.`;
    }
    return {
      diagnosis: 'Logging Mismatch',
      what: "Your scale isn't moving the way your logged intake predicts.",
      why: withFlavor('Logging Mismatch', `${why} The calorie recommendation below shows the adjustment.`),
      signal: `Logged intake says ${gapFmt} kcal/day vs target while the scale shows ${deltaFmt}.`,
      confidence: applyReviewEvidence(toConfidence(dataConfidence), adaptiveTargetReview.severity),
      action: "Audit unlogged snacks, oils, or portion estimations, and consult your Adaptive Target recommendation below.",
    };
  }

  // ── 6. Fallback ─────────────────────────────────────────────────────────────
  // Within band but intake slightly off target, or a maintain trend holding
  // steady — the log and scale still broadly agree.
  return {
    diagnosis: 'Strong Alignment',
    what: 'Your logged intake and your weight trend broadly agree.',
    why: withFlavor(
      'Strong Alignment',
      `Weight is tracking ${deltaFmt} within the expected ${recommendedStrategy} range while intake averages ${calsFmt} kcal (${gapFmt} vs target).`
    ),
    signal: `Weight inside the expected ${recommendedStrategy} band with a calorie gap of ${gapFmt} kcal/day.`,
    confidence: adaptiveTargetReview.severity === 'GREEN' ? 'High' : toConfidence(dataConfidence),
    action: "Maintain your current nutrition and training routine; intake and scale trends are working as planned.",
  };
}
