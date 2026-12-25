import type { RecoveryData, AdaptiveTargetReviewResult } from './recoveryEngine';
import type { PhysiqueClassification } from './physiqueClassification';
import type { WeeklyTrainingSummary } from '../types';
import type { PersonalizedTrainingIntelligence } from './trainingEngine';

export type ProgressDriver =
  | 'Insufficient Data'
  | 'Recovery Bottleneck'
  | 'Nutrition Bottleneck'
  | 'Consistency Bottleneck'
  | 'Weight Trend Mismatch'
  | 'Training Stimulus Bottleneck'
  | 'Strong Momentum';

export type ProgressConfidence = 'High' | 'Medium' | 'Low';

export interface ProgressExplanationResult {
  primaryDriver: ProgressDriver;
  explanation: string;
  confidence: ProgressConfidence;
}

export interface ProgressExplanationInputs {
  recoveryData: RecoveryData;
  adaptiveTargetReview: AdaptiveTargetReviewResult;
  recommendedStrategy: string;
  targetCalories: number;
  targetProteinGrams: number;
  classification?: PhysiqueClassification;
  trainingSummary?: WeeklyTrainingSummary | null;
  trainingIntelligence?: PersonalizedTrainingIntelligence | null;
}

/** Below this, axis placement is too close to the threshold to flavor copy with. */
const CLASSIFICATION_CONFIDENCE_THRESHOLD = 0.3;

function toConfidence(raw: string): ProgressConfidence {
  return raw === 'High' || raw === 'Medium' || raw === 'Low' ? raw : 'Medium';
}

function bumpConfidence(c: ProgressConfidence): ProgressConfidence {
  return c === 'Low' ? 'Medium' : 'High';
}

/**
 * Read-only context clause appended to the base explanation. Strictly
 * additive — describes what a number means for this body composition.
 * Never introduces severity, recommendations, or goal/strategy coupling
 * beyond the `recommendedStrategy` label already used by the base text.
 */
function classificationFlavor(
  classification: PhysiqueClassification | undefined,
  recommendedStrategy: string,
  driver: ProgressDriver,
  isProteinCase: boolean
): string | null {
  if (!classification || classification.confidence < CLASSIFICATION_CONFIDENCE_THRESHOLD) {
    return null;
  }

  const { muscularity, adiposity } = classification.axes;

  switch (driver) {
    case 'Nutrition Bottleneck':
      if (!isProteinCase) return null;
      return muscularity.relative === 'high'
        ? `With your current muscle mass, consistent protein is what protects that muscle during a ${recommendedStrategy}.`
        : `With muscle mass currently a limiting factor for your physique, hitting protein consistently matters for building toward your goal.`;

    case 'Weight Trend Mismatch':
      if (adiposity.relative === 'high') {
        return `Given your current composition, this change is more likely fat than muscle.`;
      }
      if (muscularity.relative === 'high') {
        return `This is a sharper deviation given how lean you already are — small changes have an outsized effect right now.`;
      }
      return null;

    case 'Strong Momentum':
      if (muscularity.relative === 'high' && adiposity.relative === 'high') {
        return `Your current ${recommendedStrategy} is well-matched to your composition — there's meaningful fat to lose with muscle largely preserved.`;
      }
      if (muscularity.relative === 'low' && adiposity.relative === 'low') {
        return `Your current ${recommendedStrategy} is well-matched to your composition — there's real room to build muscle while staying lean.`;
      }
      return null;

    default:
      return null;
  }
}

/**
 * Explains which factor is most responsible for this week's progress.
 * First-match-wins over a fixed driver hierarchy. `classification` only
 * flavors the explanation text for three of the five drivers — it never
 * changes `primaryDriver` or `confidence`.
 */
export function computeProgressExplanation(inputs: ProgressExplanationInputs): ProgressExplanationResult {
  const { recoveryData, adaptiveTargetReview, recommendedStrategy, targetCalories, targetProteinGrams, classification } = inputs;
  const {
    sleepScoreRaw,
    nutritionScoreRaw,
    consistencyScoreRaw,
    weightTrendScoreRaw,
    confidence: dataConfidence,
    weeklyWeightDelta,
    weightTrendDirection,
    avgSleepHours,
    avgDailyCals,
    avgDailyPro,
    sleepIssueType,
  } = recoveryData;

  // 1. Insufficient Data — mirrors computeAdaptiveTargetReview's own gate so
  // this driver and the Adaptive Target Review card never disagree.
  if (!adaptiveTargetReview.isAvailable) {
    return {
      primaryDriver: 'Insufficient Data',
      explanation: "Not enough tracking data yet to identify what's driving your progress. Keep logging sleep, food, and weight consistently to unlock a clear signal.",
      confidence: 'Low',
    };
  }

  // 2. Critical Safety Warnings — take precedence over normal driver evaluation
  const criticalWarning = recoveryData.warnings?.find(w => w.severity === 'critical');
  if (criticalWarning) {
    if (criticalWarning.category === 'sleep') {
      const explanation = `Critical sleep deficit is the primary limiter — ${criticalWarning.message}`;
      return { primaryDriver: 'Recovery Bottleneck', explanation, confidence: 'High' };
    }
    if (criticalWarning.category === 'energy_intake' || criticalWarning.category === 'protein_sufficiency') {
      const isPro = criticalWarning.category === 'protein_sufficiency';
      const explanation = `Critical nutritional strain is the primary limiter — ${criticalWarning.message}`;
      const flavor = classificationFlavor(classification, recommendedStrategy, 'Nutrition Bottleneck', isPro);
      return {
        primaryDriver: 'Nutrition Bottleneck',
        explanation: flavor ? `${explanation} ${flavor}` : explanation,
        confidence: 'High',
      };
    }
    if (criticalWarning.category === 'weight_trajectory') {
      const directionWord = weeklyWeightDelta > 0 ? 'gaining' : weeklyWeightDelta < 0 ? 'losing' : 'holding steady';
      const rate = `${weeklyWeightDelta >= 0 ? '+' : ''}${weeklyWeightDelta.toFixed(2)} kg/week`;
      const baseExplanation = `Weight is ${directionWord} at ${rate} while your strategy is ${recommendedStrategy} — ${criticalWarning.message}`;
      const flavor = classificationFlavor(classification, recommendedStrategy, 'Weight Trend Mismatch', false);
      return {
        primaryDriver: 'Weight Trend Mismatch',
        explanation: flavor ? `${baseExplanation} ${flavor}` : baseExplanation,
        confidence: 'High',
      };
    }
  }

  // 3. Recovery Bottleneck
  if (sleepScoreRaw < 75 && sleepScoreRaw <= nutritionScoreRaw && sleepScoreRaw <= consistencyScoreRaw) {
    const explanation = sleepIssueType === 'consistency'
      ? `Sleep schedule inconsistency is the primary limiter right now — nightly duration is varying enough to disrupt the recovery cycles that drive adaptation.`
      : `Sleep is the primary limiter right now — averaging ${avgSleepHours.toFixed(1)} hrs against a 7+ hr target, which is constraining recovery capacity.`;
    return { primaryDriver: 'Recovery Bottleneck', explanation, confidence: toConfidence(dataConfidence) };
  }

  // 4. Nutrition Bottleneck
  if (nutritionScoreRaw < 75 && nutritionScoreRaw < sleepScoreRaw && nutritionScoreRaw <= consistencyScoreRaw) {
    const calDelta = avgDailyCals - targetCalories;
    const proRatio = targetProteinGrams > 0 ? avgDailyPro / targetProteinGrams : 1;

    let explanation: string;
    let isProteinCase = false;
    const calGapThreshold = Math.max(50, targetCalories * 0.06);
    if (Math.abs(calDelta) > calGapThreshold) {
      explanation = `Calorie intake is averaging ${Math.round(avgDailyCals)} kcal against a ${Math.round(targetCalories)} kcal target — this gap is the main factor limiting progress this week.`;
    } else if (proRatio < 0.85) {
      explanation = `Protein intake is averaging ${Math.round(avgDailyPro)}g against a ${Math.round(targetProteinGrams)}g target (≈${Math.round(proRatio * 100)}%) — this gap is the main factor limiting progress this week.`;
      isProteinCase = true;
    } else {
      explanation = `Macro adherence is the main factor limiting progress this week — carb and fat targets are drifting enough to affect recovery and performance.`;
    }

    const flavor = classificationFlavor(classification, recommendedStrategy, 'Nutrition Bottleneck', isProteinCase);
    return {
      primaryDriver: 'Nutrition Bottleneck',
      explanation: flavor ? `${explanation} ${flavor}` : explanation,
      confidence: toConfidence(dataConfidence),
    };
  }

  // 4b. Consistency Bottleneck — ensures sub-75 consistency never falls through to Strong Momentum
  if (consistencyScoreRaw < 75 && consistencyScoreRaw <= sleepScoreRaw && consistencyScoreRaw <= nutritionScoreRaw) {
    return {
      primaryDriver: 'Consistency Bottleneck',
      explanation: `Logging consistency is the primary limiter right now (${Math.round(consistencyScoreRaw)}%) — fewer logged days reduce signal clarity across sleep and nutrition.`,
      confidence: toConfidence(dataConfidence),
    };
  }

  // 5. Weight Trend Mismatch — weightTrendScoreRaw already encodes the
  // strategy-aware expected range (see computeRecoveryData), so no
  // Cut/Bulk direction logic is duplicated here. A RED/AMBER Adaptive
  // Target Review severity acts as a safety net so this card never reads
  // "momentum" while that card is flagging a target change.
  const trendOutOfRange = weightTrendScoreRaw < 75 && (weightTrendDirection === 'up' || weightTrendDirection === 'down');
  const reviewFlagged = adaptiveTargetReview.severity === 'RED' || adaptiveTargetReview.severity === 'AMBER';
  if (trendOutOfRange || reviewFlagged) {
    const directionWord = weeklyWeightDelta > 0 ? 'gaining' : weeklyWeightDelta < 0 ? 'losing' : 'holding steady';
    const rate = `${weeklyWeightDelta >= 0 ? '+' : ''}${weeklyWeightDelta.toFixed(2)} kg/week`;

    // Never combine contradictory statements across the dash: check for direction
    // contradictions (e.g. gaining vs decreasing) or claims of calibration/matching.
    const text = adaptiveTargetReview.reasonText || '';
    const claimsAlignment =
      text.includes('matches your target range') ||
      text.includes('match your active target range') ||
      text.includes('Target is correctly calibrated');

    const directionContradiction =
      (directionWord === 'gaining' && text.includes('decreasing')) ||
      (directionWord === 'losing' && text.includes('increasing'));

    const reasonTextIsContradictory = !text || claimsAlignment || directionContradiction;

    const suffix = reasonTextIsContradictory
      ? 'this mismatch suggests your current targets may need adjustment.'
      : text;

    const baseExplanation = `Weight is ${directionWord} at ${rate} while your strategy is ${recommendedStrategy} — ${suffix}`;

    const flavor = classificationFlavor(classification, recommendedStrategy, 'Weight Trend Mismatch', false);
    let confidence = toConfidence(dataConfidence);
    if (reviewFlagged && confidence !== 'High') {
      confidence = bumpConfidence(confidence);
    }
    return {
      primaryDriver: 'Weight Trend Mismatch',
      explanation: flavor ? `${baseExplanation} ${flavor}` : baseExplanation,
      confidence,
    };
  }

  // 6. Training Stimulus Bottleneck — fires when there is genuine evidence of inadequate training
  // exposure, inconsistent frequency, insufficient progressive stimulus, or stalled progression.
  // Missing workout logs represent unknown data and NEVER trigger this bottleneck.
  const ti = inputs.trainingIntelligence;
  if (ti && ti.isBottleneckCandidate && ti.confidence !== 'Low') {
    const explanation = ti.bottleneckReason || ti.stimulusSummary;
    return {
      primaryDriver: 'Training Stimulus Bottleneck',
      explanation,
      confidence: ti.confidence,
    };
  }

  // Safety net: a CRITICAL warning must never allow Strong Momentum
  if (recoveryData.warnings?.some(w => w.severity === 'critical')) {
    const w = recoveryData.warnings.find(w => w.severity === 'critical')!;
    return {
      primaryDriver: 'Recovery Bottleneck',
      explanation: `Recovery capacity is critically constrained — ${w.message}`,
      confidence: 'High',
    };
  }

  // 7. Strong Momentum — default when no bottleneck or mismatch is detected.
  const baseExplanation = `All tracked systems — recovery, nutrition, consistency, and weight trend — are aligned with your ${recommendedStrategy} strategy. Current approach is working.`;
  const flavor = classificationFlavor(classification, recommendedStrategy, 'Strong Momentum', false);
  return {
    primaryDriver: 'Strong Momentum',
    explanation: flavor ? `${baseExplanation} ${flavor}` : baseExplanation,
    confidence: adaptiveTargetReview.severity === 'GREEN' ? 'High' : toConfidence(dataConfidence),
  };
}
