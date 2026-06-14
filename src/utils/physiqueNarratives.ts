/**
 * Vaelor - Physique Classification Narrative Layer
 *
 * Pure, stateless, descriptive-only copy for PhysiqueClassification output.
 * Depends ONLY on classification.quadrant and classification.confidence —
 * no goal, timeline, experience, frustration, strategy, calorie, or macro
 * inputs, so this layer cannot combinatorially interact with those
 * dimensions. Descriptive only: no diagnosis, medical claims, or
 * prescriptive recommendations.
 */

import type { PhysiqueClassification, PhysiqueQuadrant } from './physiqueClassification';

type ConfidenceBand = 'High' | 'Medium' | 'Low';

/** Mirrors the High/Medium/Low confidence-band convention used by recoveryEngine. */
function getConfidenceBand(confidence: number): ConfidenceBand {
  if (confidence >= 2 / 3) return 'High';
  if (confidence >= 1 / 3) return 'Medium';
  return 'Low';
}

const QUADRANT_DESCRIPTIONS: Record<PhysiqueQuadrant, string> = {
  LowMuscleLowFat: 'a lean frame, with muscle mass below the population baseline alongside low body fat',
  LowMuscleHighFat: 'a softer frame, with muscle mass below the population baseline and body fat above it',
  HighMuscleLowFat: 'a lean, muscular frame, with muscle mass above the population baseline and body fat below it',
  HighMuscleHighFat: 'a muscular frame carrying body fat above the population baseline alongside above-baseline muscle mass',
};

/**
 * Produces a confidence-aware, descriptive sentence (or two) for a
 * PhysiqueClassification quadrant. Output is intended as a standalone
 * second paragraph alongside existing goal-driven briefing copy.
 */
export function describePhysiqueQuadrant(classification: PhysiqueClassification): string {
  const description = QUADRANT_DESCRIPTIONS[classification.quadrant];
  const band = getConfidenceBand(classification.confidence);

  switch (band) {
    case 'High':
      return `Your current physique profile shows ${description}.`;
    case 'Medium':
      return `Your current measurements generally indicate ${description}.`;
    case 'Low':
    default:
      return `Your current measurements place you near the boundary between profiles, with values currently closest to ${description}. A small change in muscle mass or body fat could shift this classification.`;
  }
}
