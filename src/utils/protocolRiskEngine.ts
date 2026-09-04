/**
 * Vaelor Protocol Risk Engine
 *
 * Pure, side-effect-free utility that evaluates pacing and feasibility
 * for user-selected bodyweight targets and timelines.
 *
 * Distinguishes:
 * 1. User Request (target weight & desired timeline)
 * 2. Calculated Requirement (un-clamped daily caloric adjustment)
 * 3. Recommended Protocol (clamped, safe daily intake with risk classification)
 *
 * Evidence-based guidelines:
 * - Cuts:
 *     <= 0.75% BW/week: Optimal rate for lean mass retention
 *     0.75% - 1.00% BW/week: Aggressive rate, elevated fatigue risk
 *     > 1.00% BW/week or floor-clamped: Unsafe / outside recommended range
 * - Gains:
 *     <= 0.25% BW/week: Optimal lean hypertrophy pacing
 *     0.25% - 0.50% BW/week: Aggressive pacing
 *     > 0.50% BW/week: Unsafe / substantial non-lean mass accumulation risk
 */

export type ProtocolRiskStatus = 'optimal' | 'aggressive' | 'unsafe';

export interface ProtocolRiskInputs {
  currentWeight: number;
  targetWeight?: number;
  targetTimeline?: string;
  timelineWeeks?: number;
  tdee: number;
  calculatedTargetCalories: number;
  rawTargetCalories?: number;
  isFloorClamped?: boolean;
}

export interface ProtocolRiskAssessment {
  status: ProtocolRiskStatus;
  weeklyRateKg: number;
  weeklyRatePct: number;
  rawRequiredCalories: number;
  recommendedCalories: number;
  isFloorClamped: boolean;
  requestedWeeklyRate: number;
  achievableWeeklyRate: number;
  achievableTotalLossKg: number;
  projectedRealisticWeeks: number;
  maxRecommendedWeeklyKg: number;
  reasonCode: string;
  headline: string;
  details: string[];
  implications: string[];
}

/**
 * Normalizes any timeline string or number into a validated positive integer week count.
 * Returns 12 as a safe fallback for invalid, zero, or negative inputs.
 */
export function parseTimelineWeeks(timeline: unknown): number {
  if (typeof timeline === "number") {
    return Number.isFinite(timeline) && timeline > 0 ? Math.round(timeline) : 12;
  }
  if (typeof timeline !== "string" || !timeline.trim()) {
    return 12;
  }

  const s = timeline.toLowerCase().trim();
  if (/\b(4\s*weeks?|1\s*months?)\b/.test(s)) return 4;
  if (/\b(8\s*weeks?|2\s*months?)\b/.test(s)) return 8;
  if (/\b(12\s*weeks?|3\s*months?)\b/.test(s)) return 12;
  if (/\b(16\s*weeks?|4\s*months?)\b/.test(s)) return 16;
  if (/\b(24\s*weeks?|6\s*months?)\b/.test(s)) return 24;
  if (/\b(1\s*year|12\s*months?|52\s*weeks?)\b/.test(s)) return 52;

  const weeksMatch = s.match(/(\d+)\s*week/);
  if (weeksMatch) {
    const val = parseInt(weeksMatch[1], 10);
    return val > 0 ? val : 12;
  }

  const monthsMatch = s.match(/(\d+)\s*month/);
  if (monthsMatch) {
    const val = parseInt(monthsMatch[1], 10);
    return val > 0 ? val * 4 : 12;
  }

  const bareNumber = parseInt(s, 10);
  if (!isNaN(bareNumber) && bareNumber > 0) {
    return bareNumber;
  }

  return 12;
}

/**
 * Evaluates the safety and feasibility of a selected target weight and timeline.
 */
export function evaluateProtocolRisk(inputs: ProtocolRiskInputs): ProtocolRiskAssessment {
  const currentWeight = Number.isFinite(inputs.currentWeight) && inputs.currentWeight > 0
    ? inputs.currentWeight
    : 70;
  const tdee = Number.isFinite(inputs.tdee) && inputs.tdee > 0
    ? Math.round(inputs.tdee)
    : 2000;
  const recommendedCalories = Number.isFinite(inputs.calculatedTargetCalories) && inputs.calculatedTargetCalories > 0
    ? Math.round(inputs.calculatedTargetCalories)
    : tdee;

  const timelineWeeks = inputs.timelineWeeks && inputs.timelineWeeks > 0
    ? Math.round(inputs.timelineWeeks)
    : parseTimelineWeeks(inputs.targetTimeline);

  // Maintenance or unconfigured target
  if (inputs.targetWeight === undefined || isNaN(inputs.targetWeight) || inputs.targetWeight <= 0) {
    return {
      status: 'optimal',
      weeklyRateKg: 0,
      weeklyRatePct: 0,
      rawRequiredCalories: recommendedCalories,
      recommendedCalories,
      isFloorClamped: false,
      requestedWeeklyRate: 0,
      achievableWeeklyRate: 0,
      achievableTotalLossKg: 0,
      projectedRealisticWeeks: timelineWeeks,
      maxRecommendedWeeklyKg: 0,
      reasonCode: 'NO_TARGET',
      headline: 'Target pace within recommended guidelines',
      details: ['Maintenance or recomp protocol active.'],
      implications: ['Energy intake aligns with physiological baseline.'],
    };
  }

  const targetWeight = inputs.targetWeight;
  const deltaWeight = Number((targetWeight - currentWeight).toFixed(1));

  // If delta is negligible (+-0.2 kg), treat as maintenance
  if (Math.abs(deltaWeight) <= 0.2) {
    return {
      status: 'optimal',
      weeklyRateKg: 0,
      weeklyRatePct: 0,
      rawRequiredCalories: recommendedCalories,
      recommendedCalories,
      isFloorClamped: false,
      requestedWeeklyRate: 0,
      achievableWeeklyRate: 0,
      achievableTotalLossKg: 0,
      projectedRealisticWeeks: timelineWeeks,
      maxRecommendedWeeklyKg: 0,
      reasonCode: 'MAINTENANCE',
      headline: 'Target pace within recommended guidelines',
      details: ['Target weight is within maintenance tolerance (±0.2 kg).'],
      implications: ['Prioritizes training performance and metabolic stability.'],
    };
  }

  const weeklyRateKg = Number((deltaWeight / timelineWeeks).toFixed(2));
  const weeklyRatePct = Number(((Math.abs(deltaWeight) / (timelineWeeks * currentWeight)) * 100).toFixed(2));

  // Determine raw required calories: use caller-supplied or compute directly from 7700 kcal/kg tissue
  const dailyAdjustment = Math.round(weeklyRateKg * 1100);
  const rawRequiredCalories = inputs.rawTargetCalories !== undefined
    ? Math.round(inputs.rawTargetCalories)
    : Math.round(tdee + dailyAdjustment);

  const isFloorClamped = inputs.isFloorClamped !== undefined
    ? inputs.isFloorClamped
    : rawRequiredCalories < 1200;

  const isCut = deltaWeight < -0.2;
  const isGain = deltaWeight > 0.2;

  let status: ProtocolRiskStatus = 'optimal';
  let reasonCode = 'OPTIMAL';
  let headline = 'Target pace within recommended guidelines';
  const details: string[] = [];
  const implications: string[] = [];

  let achievableWeeklyRate = weeklyRateKg;
  let achievableTotalLossKg = 0;
  let maxRecommendedWeeklyKg = 0;
  let projectedRealisticWeeks = timelineWeeks;

  if (isCut) {
    maxRecommendedWeeklyKg = Number((currentWeight * 0.01).toFixed(2));

    // Cut thresholds: <=0.75% optimal, 0.75%-1.00% aggressive, >1.00% unsafe
    if (isFloorClamped) {
      status = 'unsafe';
      reasonCode = 'FLOOR_BREACH';
      headline = 'Requested timeline exceeds caloric safety floor';

      // Daily deficit possible under 1200 kcal floor
      const achievableDailyDeficit = Math.max(0, tdee - 1200);
      const achievableWeeklyKg = Number(((achievableDailyDeficit * 7) / 7700).toFixed(2));
      achievableWeeklyRate = -achievableWeeklyKg;
      achievableTotalLossKg = Number((achievableWeeklyKg * timelineWeeks).toFixed(1));

      // Realistic weeks calculated at recommended safe pace (bounded by 1.0% BW/wk and floor capacity)
      const safePaceWeeklyKg = Math.min(achievableWeeklyKg > 0 ? achievableWeeklyKg : maxRecommendedWeeklyKg, maxRecommendedWeeklyKg);
      projectedRealisticWeeks = Math.max(timelineWeeks, Math.round(Math.abs(deltaWeight) / safePaceWeeklyKg));

      details.push(
        `Achieving ${targetWeight} kg in ${timelineWeeks} weeks mathematically requires ${rawRequiredCalories.toLocaleString()} kcal/day (a daily deficit of ${Math.abs(Math.round(tdee - rawRequiredCalories)).toLocaleString()} kcal).`,
        `Vaelor enforces an absolute 1,200 kcal/day floor to protect against severe undernutrition, establishing a protocol of ${recommendedCalories.toLocaleString()} kcal/day.`,
        `The 1,200 kcal floor prevents achieving your requested rate in ${timelineWeeks} weeks: maximum achievable weight loss across ${timelineWeeks} weeks is approximately ~${achievableTotalLossKg.toFixed(1)} kg (reaching ~${(currentWeight - achievableTotalLossKg).toFixed(1)} kg instead of ${targetWeight} kg).`,
        `A timeline of approximately ${projectedRealisticWeeks} weeks is recommended to reach ${targetWeight} kg safely at the recommended upper boundary for fat loss pacing (~${maxRecommendedWeeklyKg.toFixed(2)} kg/week, 1.00% BW/week).`
      );
      implications.push(
        'Deficits exceeding physiological bounds may make lean-mass retention more difficult.',
        'Extending the timeline helps support training performance and metabolic stability over consecutive weeks.'
      );
    } else if (weeklyRatePct > 1.0) {
      status = 'unsafe';
      reasonCode = 'PACE_UNSAFE';
      headline = 'Requested rate substantially exceeds recommended range';
      achievableTotalLossKg = Math.abs(deltaWeight);
      projectedRealisticWeeks = Math.max(timelineWeeks, Math.round(Math.abs(deltaWeight) / maxRecommendedWeeklyKg));

      details.push(
        `Selected pace requires losing ${Math.abs(weeklyRateKg).toFixed(2)} kg/week (${weeklyRatePct.toFixed(2)}% BW/week), mathematically requiring ${rawRequiredCalories.toLocaleString()} kcal/day.`,
        `This exceeds evidence-based pacing recommendations: the recommended upper boundary for fat loss pacing is 1.00% BW/week (~${maxRecommendedWeeklyKg.toFixed(2)} kg/week).`,
        `A timeline of approximately ${projectedRealisticWeeks} weeks is recommended to reach ${targetWeight} kg within recommended pacing guidelines.`
      );
      implications.push(
        'Weight loss rates exceeding 1.00% BW/week exceed evidence-based pacing recommendations and may make lean-mass retention more difficult.',
        'Substantial deficits may make training performance harder to sustain over consecutive weeks.'
      );
    } else if (weeklyRatePct > 0.75) {
      status = 'aggressive';
      reasonCode = 'PACE_AGGRESSIVE';
      headline = 'Target pace is aggressive';
      achievableTotalLossKg = Math.abs(deltaWeight);
      projectedRealisticWeeks = timelineWeeks;

      details.push(
        `Selected pace requires losing ${Math.abs(weeklyRateKg).toFixed(2)} kg/week (${weeklyRatePct.toFixed(2)}% BW/week), requiring ${recommendedCalories.toLocaleString()} kcal/day.`,
        `This pace sits near the recommended upper boundary for fat loss pacing (0.75% – 1.00% BW/week).`
      );
      implications.push(
        'Pacing near the recommended upper boundary for fat loss pacing may make training performance harder to sustain.',
        'Adherence to daily protein targets supports lean-mass retention during aggressive phases.'
      );
    } else {
      status = 'optimal';
      reasonCode = 'OPTIMAL';
      headline = 'Target pace within recommended guidelines';
      achievableTotalLossKg = Math.abs(deltaWeight);
      projectedRealisticWeeks = timelineWeeks;

      details.push(
        `Pacing of ${Math.abs(weeklyRateKg).toFixed(2)} kg/week (${weeklyRatePct.toFixed(2)}% BW/week) falls within the optimal 0.50% – 0.75% BW/week range.`
      );
      implications.push(
        'Supports fat loss pacing within recommended guidelines while protecting training capacity and lean mass.'
      );
    }
  } else if (isGain) {
    maxRecommendedWeeklyKg = Number((currentWeight * 0.005).toFixed(2)); // 0.50% BW/week
    achievableTotalLossKg = 0;

    // Gain thresholds: <=0.25% optimal, 0.25%-0.50% aggressive, >0.50% unsafe
    if (weeklyRatePct > 0.50) {
      status = 'unsafe';
      reasonCode = 'BULK_PACE_UNSAFE';
      headline = 'Weight gain pace substantially exceeds recommended range';
      projectedRealisticWeeks = Math.max(timelineWeeks, Math.ceil(deltaWeight / maxRecommendedWeeklyKg));

      details.push(
        `Selected pace requires gaining +${weeklyRateKg.toFixed(2)} kg/week (${weeklyRatePct.toFixed(2)}% BW/week), requiring ${rawRequiredCalories.toLocaleString()} kcal/day.`,
        `Physiological muscle synthesis rates are bounded; gaining over 0.50% BW/week is outside recommended range and may increase proportion of non-lean mass gained.`,
        `A timeline of approximately ${projectedRealisticWeeks} weeks (~${maxRecommendedWeeklyKg.toFixed(2)} kg/week) is recommended for lean hypertrophy.`
      );
      implications.push(
        'Energy surpluses outside recommended range may increase proportion of non-lean mass gained without accelerating muscle protein synthesis.',
        'Extending the timeline supports muscle accretion while keeping non-lean mass accumulation low.'
      );
    } else if (weeklyRatePct > 0.25) {
      status = 'aggressive';
      reasonCode = 'BULK_PACE_AGGRESSIVE';
      headline = 'Weight gain pace is aggressive';
      projectedRealisticWeeks = timelineWeeks;

      details.push(
        `Selected pace requires gaining +${weeklyRateKg.toFixed(2)} kg/week (${weeklyRatePct.toFixed(2)}% BW/week).`,
        `This pace sits in the aggressive gaining bracket (0.25% – 0.50% BW/week).`
      );
      implications.push(
        'Pacing near the upper gain threshold is outside recommended range for advanced lifters and may increase proportion of non-lean mass gained.'
      );
    } else {
      status = 'optimal';
      reasonCode = 'OPTIMAL';
      headline = 'Target pace within recommended guidelines';
      projectedRealisticWeeks = timelineWeeks;

      details.push(
        `Gaining +${weeklyRateKg.toFixed(2)} kg/week (${weeklyRatePct.toFixed(2)}% BW/week) matches optimal lean bulking recommendations (≤0.25% BW/week).`
      );
      implications.push(
        'Supports muscle protein synthesis while keeping non-lean mass accumulation minimal.'
      );
    }
  }

  return {
    status,
    weeklyRateKg,
    weeklyRatePct,
    rawRequiredCalories,
    recommendedCalories,
    isFloorClamped,
    requestedWeeklyRate: weeklyRateKg,
    achievableWeeklyRate,
    achievableTotalLossKg,
    projectedRealisticWeeks,
    maxRecommendedWeeklyKg,
    reasonCode,
    headline,
    details,
    implications,
  };
}
