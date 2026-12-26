/**
 * Vaelor - Physique Classification Primitive
 *
 * Stateless, deterministic, pure classification of current body composition
 * into a 2x2 quadrant crossing muscularity (adjustedFfmi) and adiposity
 * (bodyFatPercentage), each relative to a population-average threshold.
 *
 * Invariant: classifyPhysique() must remain goal-, strategy-, and
 * timeline-independent. Do not add parameters derived from
 * calculatePhysiqueCore's strategy/macro logic (recommendedStrategy,
 * targetCalories, targetTimeline, etc.) — doing so would make this
 * primitive circular with the systems that are meant to consume it.
 *
 * Consumed by ResultsDashboard, progressDiagnosisEngine, and progressExplanationEngine.
 */

export type PhysiqueAxisLevel = 'low' | 'high';

export type PhysiqueQuadrant =
  | 'LowMuscleLowFat'
  | 'LowMuscleHighFat'
  | 'HighMuscleLowFat'
  | 'HighMuscleHighFat';

export interface PhysiqueAxis {
  value: number;
  threshold: number;
  relative: PhysiqueAxisLevel;
  /** Signed: value - threshold. */
  distance: number;
}

export interface PhysiqueClassification {
  quadrant: PhysiqueQuadrant;
  axes: {
    muscularity: PhysiqueAxis;
    adiposity: PhysiqueAxis;
  };
  /** 0 (on the threshold, maximally ambiguous) to 1 (far from the threshold). */
  confidence: number;
}

/**
 * Single source of truth for classification thresholds.
 * Muscularity threshold mirrors the "Athletic" FFMI boundary used by
 * calculatePhysiqueCore's ffmiCategory ladder (bioCalculators.ts).
 */
export const FFMI_ATHLETIC_THRESHOLD: Record<'female' | 'maleOrOther', number> = {
  female: 16,
  maleOrOther: 20,
};

/**
 * Adiposity threshold mirrors the population-average body fat percentage
 * (avgBf) used by calculatePhysiqueCore's deficit scaling (bioCalculators.ts).
 */
export const AVG_BODY_FAT_PERCENT: Record<'female' | 'maleOrOther', number> = {
  female: 22,
  maleOrOther: 15,
};

/**
 * Fraction of the threshold a value must sit away from that threshold to
 * register full (1.0) confidence on that axis. A value exactly on the
 * threshold yields 0 (maximum ambiguity) and scales linearly to 1.0 at
 * CONFIDENCE_SENSITIVITY relative distance, then saturates.
 */
const CONFIDENCE_SENSITIVITY = 0.25;

function axisConfidence(value: number, threshold: number): number {
  const relativeDistance = Math.abs(value - threshold) / threshold;
  return Math.min(1, relativeDistance / CONFIDENCE_SENSITIVITY);
}

/**
 * Classifies current body composition into a 2x2 quadrant.
 *
 * @param adjustedFfmi - height-normalized Fat-Free Mass Index
 * @param bodyFatPercentage - current body fat percentage
 * @param gender - 'other' is grouped with 'male' for threshold purposes,
 *   matching calculatePhysiqueCore's existing convention.
 */
export function classifyPhysique(
  adjustedFfmi: number,
  bodyFatPercentage: number,
  gender: 'male' | 'female' | 'other'
): PhysiqueClassification {
  const genderKey = gender === 'female' ? 'female' : 'maleOrOther';
  const muscularityThreshold = FFMI_ATHLETIC_THRESHOLD[genderKey];
  const adiposityThreshold = AVG_BODY_FAT_PERCENT[genderKey];

  const muscularity: PhysiqueAxisLevel = adjustedFfmi >= muscularityThreshold ? 'high' : 'low';
  const adiposity: PhysiqueAxisLevel = bodyFatPercentage >= adiposityThreshold ? 'high' : 'low';

  const quadrant: PhysiqueQuadrant =
    muscularity === 'low'
      ? (adiposity === 'low' ? 'LowMuscleLowFat' : 'LowMuscleHighFat')
      : (adiposity === 'low' ? 'HighMuscleLowFat' : 'HighMuscleHighFat');

  const confidence = Math.min(
    axisConfidence(adjustedFfmi, muscularityThreshold),
    axisConfidence(bodyFatPercentage, adiposityThreshold)
  );

  return {
    quadrant,
    axes: {
      muscularity: {
        value: adjustedFfmi,
        threshold: muscularityThreshold,
        relative: muscularity,
        distance: adjustedFfmi - muscularityThreshold,
      },
      adiposity: {
        value: bodyFatPercentage,
        threshold: adiposityThreshold,
        relative: adiposity,
        distance: bodyFatPercentage - adiposityThreshold,
      },
    },
    confidence,
  };
}
