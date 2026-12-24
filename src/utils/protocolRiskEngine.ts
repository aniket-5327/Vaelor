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
export type ProtocolType = 'direct' | 'floor_limited' | 'pace_limited';

export interface RecommendedProtocol {
  calories: number;
  timelineWeeks: number;
  protocolType: ProtocolType;
  weeklyRateKg: number;
  weeklyRatePct: number;
}

export interface ProtocolRiskInputs {
  currentWeight: number;
  targetWeight?: number;
  targetTimeline?: string;
  timelineWeeks?: number;
  tdee: number;
  calculatedTargetCalories: number;
  rawTargetCalories?: number;
  rawRequiredCalories?: number;
  isFloorClamped?: boolean;
}

export interface ProtocolRiskAssessment {
  status: ProtocolRiskStatus;
  weeklyRateKg: number;
  weeklyRatePct: number;
  rawRequiredCalories: number;
  recommendedCalories: number;
  isFloorClamped: boolean;
  isCeilingClamped: boolean;
  requestedWeeklyRate: number;
  achievableWeeklyRate: number;
  achievableTotalLossKg: number;
  projectedRealisticWeeks: number;
  maxRecommendedWeeklyKg: number;
  reasonCode: string;
  headline: string;
  details: string[];
  implications: string[];
  protocolType: ProtocolType;
  recommendedProtocol: RecommendedProtocol;
  safeTimelineWeeks: number;
  safeCalories: number;
}

/**
 * Normalizes any timeline string or number into a validated positive integer week count.
 * Returns 12 as a safe fallback for invalid, zero, or negative inputs.
 */
export function parseTimelineWeeks(timeline: unknown): number {
  if (typeof timeline === "number") {
    if (!Number.isFinite(timeline) || timeline <= 0) return 12;
    const rounded = Math.round(timeline);
    return rounded >= 1 ? rounded : 1;
  }
  if (typeof timeline !== "string" || !timeline.trim()) {
    return 12;
  }

  const s = timeline.toLowerCase().trim();

  // Check for negative numbers anywhere in string (e.g. "-4 weeks", "-12", "-0.5 weeks")
  if (/-\s*\d+/.test(s) || /-\s*\.\d+/.test(s)) {
    return 12;
  }

  // Malformed decimal syntax (e.g. "2..5", "2.5.5", multiple dots)
  if (/\d*\.\d+\.\d+/.test(s) || /\.\./.test(s)) {
    return 12;
  }

  if (/\b(4\s*weeks?|1\s*months?)\b/.test(s)) return 4;
  if (/\b(8\s*weeks?|2\s*months?)\b/.test(s)) return 8;
  if (/\b(12\s*weeks?|3\s*months?)\b/.test(s)) return 12;
  if (/\b(16\s*weeks?|4\s*months?)\b/.test(s)) return 16;
  if (/\b(24\s*weeks?|6\s*months?)\b/.test(s)) return 24;
  if (/\b(1\s*year|12\s*months?|52\s*weeks?)\b/.test(s)) return 52;

  const weeksMatch = s.match(/(\d+(?:\.\d+)?)\s*weeks?/);
  if (weeksMatch) {
    const val = parseFloat(weeksMatch[1]);
    if (Number.isFinite(val) && val > 0) {
      const rounded = Math.round(val);
      return rounded >= 1 ? rounded : 1;
    }
    return 12;
  }

  const monthsMatch = s.match(/(\d+(?:\.\d+)?)\s*months?/);
  if (monthsMatch) {
    const val = parseFloat(monthsMatch[1]);
    if (Number.isFinite(val) && val > 0) {
      const rounded = Math.round(val * 4);
      return rounded >= 1 ? rounded : 1;
    }
    return 12;
  }

  const bareNumber = parseFloat(s);
  if (Number.isFinite(bareNumber) && bareNumber > 0) {
    const rounded = Math.round(bareNumber);
    return rounded >= 1 ? rounded : 1;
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

  // Resolve any caller-supplied un-clamped calorie requirement
  const rawProvidedCals = inputs.rawRequiredCalories ?? inputs.rawTargetCalories;

  // Maintenance or unconfigured target
  if (inputs.targetWeight === undefined || isNaN(inputs.targetWeight) || inputs.targetWeight <= 0) {
    const rawRequiredCalories = rawProvidedCals !== undefined ? Math.round(rawProvidedCals) : recommendedCalories;
    const isFloorClamped = rawRequiredCalories < 1200;
    const isCeilingClamped = rawRequiredCalories > 4500;
    const recommendedProtocol: RecommendedProtocol = {
      calories: recommendedCalories,
      timelineWeeks,
      protocolType: 'direct',
      weeklyRateKg: 0,
      weeklyRatePct: 0,
    };
    return {
      status: 'optimal',
      weeklyRateKg: 0,
      weeklyRatePct: 0,
      rawRequiredCalories,
      recommendedCalories,
      isFloorClamped,
      isCeilingClamped,
      requestedWeeklyRate: 0,
      achievableWeeklyRate: 0,
      achievableTotalLossKg: 0,
      projectedRealisticWeeks: timelineWeeks,
      maxRecommendedWeeklyKg: 0,
      reasonCode: 'NO_TARGET',
      headline: 'Target pace within recommended guidelines',
      details: ['Maintenance or recomp protocol active.'],
      implications: ['Energy intake aligns with physiological baseline.'],
      protocolType: 'direct',
      recommendedProtocol,
      safeTimelineWeeks: timelineWeeks,
      safeCalories: recommendedCalories,
    };
  }

  const targetWeight = inputs.targetWeight;
  const deltaWeight = targetWeight - currentWeight;

  // If delta is negligible (+-0.2 kg), treat as maintenance
  if (Math.abs(deltaWeight) <= 0.2) {
    const rawRequiredCalories = rawProvidedCals !== undefined ? Math.round(rawProvidedCals) : recommendedCalories;
    const isFloorClamped = inputs.isFloorClamped ?? (rawProvidedCals !== undefined ? rawProvidedCals < 1200 : false);
    const isCeilingClamped = rawRequiredCalories > 4500;
    const recommendedProtocol: RecommendedProtocol = {
      calories: recommendedCalories,
      timelineWeeks,
      protocolType: 'direct',
      weeklyRateKg: 0,
      weeklyRatePct: 0,
    };
    return {
      status: 'optimal',
      weeklyRateKg: 0,
      weeklyRatePct: 0,
      rawRequiredCalories,
      recommendedCalories,
      isFloorClamped,
      isCeilingClamped,
      requestedWeeklyRate: 0,
      achievableWeeklyRate: 0,
      achievableTotalLossKg: 0,
      projectedRealisticWeeks: timelineWeeks,
      maxRecommendedWeeklyKg: 0,
      reasonCode: 'MAINTENANCE',
      headline: 'Target pace within recommended guidelines',
      details: ['Target weight is within maintenance tolerance (±0.2 kg).'],
      implications: ['Prioritizes training performance and metabolic stability.'],
      protocolType: 'direct',
      recommendedProtocol,
      safeTimelineWeeks: timelineWeeks,
      safeCalories: recommendedCalories,
    };
  }

  const rawWeeklyRateKg = deltaWeight / timelineWeeks;
  const rawWeeklyRatePct = (Math.abs(deltaWeight) / (timelineWeeks * currentWeight)) * 100;
  const weeklyRateKg = Number(rawWeeklyRateKg.toFixed(2));
  const weeklyRatePct = Number(rawWeeklyRatePct.toFixed(2));

  // Determine raw required calories: use caller-supplied or compute directly from 7700 kcal/kg tissue
  const dailyAdjustment = Math.round(rawWeeklyRateKg * 1100);
  const rawRequiredCalories = rawProvidedCals !== undefined
    ? Math.round(rawProvidedCals)
    : Math.round(tdee + dailyAdjustment);

  // Task 42: Derive floor clamping internally from raw required calories.
  // Caller-supplied inputs.isFloorClamped cannot override or suppress an actual floor breach.
  const isFloorClamped = rawRequiredCalories < 1200;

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
  let protocolType: ProtocolType = 'direct';

  const EPSILON = 1e-6;
  const safeOptimalWeeklyKg = Number((currentWeight * 0.0075).toFixed(3));
  const safeOptimalGainKg = Number((currentWeight * 0.0025).toFixed(3));
  let safeTimelineWeeks = timelineWeeks;

  if (isCut) {
    maxRecommendedWeeklyKg = Number((currentWeight * 0.01).toFixed(2));

    // Cut thresholds: <=0.75% optimal, 0.75%-1.00% aggressive, >1.00% unsafe
    if (isFloorClamped) {
      status = 'unsafe';
      reasonCode = 'FLOOR_BREACH';
      protocolType = 'floor_limited';
      headline = 'Requested timeline exceeds caloric safety floor';

      // Daily deficit possible under 1200 kcal floor
      const achievableDailyDeficit = Math.max(0, tdee - 1200);
      const achievableWeeklyKg = Number(((achievableDailyDeficit * 7) / 7700).toFixed(2));
      achievableWeeklyRate = -achievableWeeklyKg;
      achievableTotalLossKg = Number((achievableWeeklyKg * timelineWeeks).toFixed(1));

      // Realistic weeks calculated at recommended safe pace (bounded by 1.0% BW/wk and floor capacity)
      const safePaceWeeklyKg = Math.min(achievableWeeklyKg > 0 ? achievableWeeklyKg : maxRecommendedWeeklyKg, maxRecommendedWeeklyKg);
      projectedRealisticWeeks = Math.max(timelineWeeks, Math.round(Math.abs(deltaWeight) / safePaceWeeklyKg));

      // Minimum safe timeline calculated at <=0.75% BW/wk and bounded by floor capacity
      const minWeeksPacing = Math.ceil(Math.abs(deltaWeight) / safeOptimalWeeklyKg);
      const minWeeksFloor = achievableDailyDeficit > 0 ? Math.ceil((Math.abs(deltaWeight) * 1100) / achievableDailyDeficit) : timelineWeeks;
      safeTimelineWeeks = Math.max(timelineWeeks, Math.max(minWeeksPacing, minWeeksFloor));

      details.push(
        `Achieving ${targetWeight} kg in ${timelineWeeks} weeks mathematically requires ${rawRequiredCalories.toLocaleString()} kcal/day (a daily deficit of ${Math.abs(Math.round(tdee - rawRequiredCalories)).toLocaleString()} kcal).`,
        `Vaelor enforces an absolute 1,200 kcal/day floor to protect against severely low calorie intake, establishing a protocol of ${recommendedCalories.toLocaleString()} kcal/day.`,
        `The 1,200 kcal floor prevents achieving your requested rate in ${timelineWeeks} weeks: maximum achievable weight loss across ${timelineWeeks} weeks is approximately ~${achievableTotalLossKg.toFixed(1)} kg (reaching ~${(currentWeight - achievableTotalLossKg).toFixed(1)} kg instead of ${targetWeight} kg).`,
        `A timeline of approximately ${safeTimelineWeeks} weeks is recommended to reach ${targetWeight} kg safely within recommended pacing guidelines (or approximately ${projectedRealisticWeeks} weeks at the recommended upper boundary for fat loss pacing, ~${maxRecommendedWeeklyKg.toFixed(2)} kg/week, 1.00% BW/week).`
      );
      implications.push(
        'Deficits exceeding physiological bounds may make lean-mass retention more difficult.',
        'Extending the timeline helps support training performance and metabolic stability over consecutive weeks.'
      );
    } else if (rawWeeklyRatePct > 1.0 + EPSILON) {
      status = 'unsafe';
      reasonCode = 'PACE_UNSAFE';
      protocolType = 'pace_limited';
      headline = 'Requested rate substantially exceeds recommended range';
      achievableTotalLossKg = Number(Math.abs(deltaWeight).toFixed(1));
      projectedRealisticWeeks = Math.max(timelineWeeks, Math.round(Math.abs(deltaWeight) / maxRecommendedWeeklyKg));
      safeTimelineWeeks = Math.max(timelineWeeks, Math.ceil(Math.abs(deltaWeight) / safeOptimalWeeklyKg));

      details.push(
        `Selected pace requires losing ${Math.abs(weeklyRateKg).toFixed(2)} kg/week (${weeklyRatePct.toFixed(2)}% BW/week), mathematically requiring ${rawRequiredCalories.toLocaleString()} kcal/day.`,
        `This exceeds evidence-based pacing recommendations: the recommended upper boundary for fat loss pacing is 1.00% BW/week (~${maxRecommendedWeeklyKg.toFixed(2)} kg/week).`,
        `A timeline of approximately ${safeTimelineWeeks} weeks is recommended to reach ${targetWeight} kg within recommended pacing guidelines.`
      );
      implications.push(
        'Weight loss rates exceeding 1.00% BW/week exceed evidence-based pacing recommendations and may make lean-mass retention more difficult.',
        'Substantial deficits may make training performance harder to sustain over consecutive weeks.'
      );
    } else if (rawWeeklyRatePct > 0.75 + EPSILON) {
      status = 'aggressive';
      reasonCode = 'PACE_AGGRESSIVE';
      protocolType = 'direct';
      headline = 'Target pace is aggressive';
      achievableTotalLossKg = Number(Math.abs(deltaWeight).toFixed(1));
      projectedRealisticWeeks = timelineWeeks;
      safeTimelineWeeks = Math.max(timelineWeeks, Math.ceil(Math.abs(deltaWeight) / safeOptimalWeeklyKg));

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
      protocolType = 'direct';
      headline = 'Target pace within recommended guidelines';
      achievableTotalLossKg = Number(Math.abs(deltaWeight).toFixed(1));
      projectedRealisticWeeks = timelineWeeks;
      safeTimelineWeeks = timelineWeeks;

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
    if (rawWeeklyRatePct > 0.50 + EPSILON) {
      status = 'unsafe';
      reasonCode = 'BULK_PACE_UNSAFE';
      protocolType = 'pace_limited';
      headline = 'Weight gain pace substantially exceeds recommended range';
      projectedRealisticWeeks = Math.max(timelineWeeks, Math.ceil(deltaWeight / maxRecommendedWeeklyKg));
      safeTimelineWeeks = Math.max(timelineWeeks, Math.ceil(deltaWeight / safeOptimalGainKg));

      details.push(
        `Selected pace requires gaining +${weeklyRateKg.toFixed(2)} kg/week (${weeklyRatePct.toFixed(2)}% BW/week), requiring ${rawRequiredCalories.toLocaleString()} kcal/day.`,
        `Physiological muscle synthesis rates are bounded; gaining over 0.50% BW/week is outside recommended range and may increase proportion of non-lean mass gained.`,
        `A timeline of approximately ${projectedRealisticWeeks} weeks (~${maxRecommendedWeeklyKg.toFixed(2)} kg/week) is recommended for lean hypertrophy.`
      );
      implications.push(
        'Energy surpluses outside recommended range may increase proportion of non-lean mass gained without accelerating muscle protein synthesis.',
        'Extending the timeline supports muscle accretion while keeping non-lean mass accumulation low.'
      );
    } else if (rawWeeklyRatePct > 0.25 + EPSILON) {
      status = 'aggressive';
      reasonCode = 'BULK_PACE_AGGRESSIVE';
      protocolType = 'direct';
      headline = 'Weight gain pace is aggressive';
      projectedRealisticWeeks = timelineWeeks;
      safeTimelineWeeks = Math.max(timelineWeeks, Math.ceil(deltaWeight / safeOptimalGainKg));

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
      protocolType = 'direct';
      headline = 'Target pace within recommended guidelines';
      projectedRealisticWeeks = timelineWeeks;
      safeTimelineWeeks = timelineWeeks;

      details.push(
        `Gaining +${weeklyRateKg.toFixed(2)} kg/week (${weeklyRatePct.toFixed(2)}% BW/week) matches optimal lean bulking recommendations (≤0.25% BW/week).`
      );
      implications.push(
        'Supports muscle protein synthesis while keeping non-lean mass accumulation minimal.'
      );
    }
  }

  // Calculate safe protocol calories and weekly rate from the safe pace timeline
  let safeCalories = recommendedCalories;
  if (safeTimelineWeeks > timelineWeeks && Math.abs(deltaWeight) > 0.2) {
    const safeDailyAdjustment = Math.round((deltaWeight / safeTimelineWeeks) * 1100);
    const rawSafeCals = tdee + safeDailyAdjustment;
    safeCalories = Math.max(1200, Math.min(4500, Math.round(rawSafeCals)));
  }

  const safeWeeklyRateKg = safeTimelineWeeks > timelineWeeks && Math.abs(deltaWeight) > 0.2
    ? Number((deltaWeight / safeTimelineWeeks).toFixed(2))
    : achievableWeeklyRate;
  const safeWeeklyRatePct = safeTimelineWeeks > timelineWeeks && Math.abs(deltaWeight) > 0.2
    ? Number(((Math.abs(deltaWeight) / (safeTimelineWeeks * currentWeight)) * 100).toFixed(2))
    : Number(((Math.abs(achievableWeeklyRate) / currentWeight) * 100).toFixed(2));

  const recProtocolType: ProtocolType = safeCalories < 1200
    ? 'floor_limited'
    : (safeCalories > 4500 ? 'pace_limited' : 'direct');

  const recommendedProtocol: RecommendedProtocol = {
    calories: safeCalories,
    timelineWeeks: safeTimelineWeeks,
    protocolType: recProtocolType,
    weeklyRateKg: safeWeeklyRateKg,
    weeklyRatePct: safeWeeklyRatePct,
  };

  return {
    status,
    weeklyRateKg,
    weeklyRatePct,
    rawRequiredCalories,
    recommendedCalories,
    isFloorClamped,
    isCeilingClamped: rawRequiredCalories > 4500,
    requestedWeeklyRate: weeklyRateKg,
    achievableWeeklyRate,
    achievableTotalLossKg,
    projectedRealisticWeeks,
    maxRecommendedWeeklyKg,
    reasonCode,
    headline,
    details,
    implications,
    protocolType,
    recommendedProtocol,
    safeTimelineWeeks,
    safeCalories,
  };
}
