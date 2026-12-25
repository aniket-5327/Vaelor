/**
 * Centralized formatting utility for Vaelor.
 * Standardizes formatting for percentages, calories, weights, macros, scores, and ratios.
 */

export function formatPercentage(val: number | string): string {
  const num = typeof val === 'string' ? parseFloat(val) : val;
  if (isNaN(num)) return '0%';
  const rounded = Math.round(num * 10) / 10;
  return `${parseFloat(rounded.toFixed(1))}%`;
}

export const LBS_PER_KG = 2.20462;

export function formatWeight(val: number | string): string {
  const num = typeof val === 'string' ? parseFloat(val) : val;
  if (isNaN(num)) return '0.0 kg';
  return `${num.toFixed(1)} kg`;
}

export function formatWeightWithUnit(kg: number, unit: 'kg' | 'lbs' = 'kg'): string {
  if (!Number.isFinite(kg)) return unit === 'lbs' ? '0.0 lbs' : '0.0 kg';
  return unit === 'lbs' ? `${(kg * LBS_PER_KG).toFixed(1)} lbs` : formatWeight(kg);
}

export function formatWeightRate(
  kgPerWeek: number,
  unit: 'kg' | 'lbs' = 'kg',
  suffix: 'wk' | 'week' = 'wk'
): string {
  if (!Number.isFinite(kgPerWeek)) {
    return unit === 'lbs' ? `0.00 lbs/${suffix}` : `0.00 kg/${suffix}`;
  }
  const val = unit === 'lbs' ? kgPerWeek * LBS_PER_KG : kgPerWeek;
  const label = unit === 'lbs' ? 'lbs' : 'kg';
  const sign = val >= 0 ? '+' : '';
  return `${sign}${val.toFixed(2)} ${label}/${suffix}`;
}

export function formatPlannedPace(
  biomechanics: { weeklyRateKg?: number; weeklyRatePct?: number },
  unit: 'kg' | 'lbs' = 'kg'
): string {
  const rateKg = biomechanics.weeklyRateKg ?? 0;
  if (!Number.isFinite(rateKg) || Math.abs(rateKg) < 0.01) {
    return 'Maintain (±0.25%)';
  }
  const rateStr = formatWeightRate(rateKg, unit, 'wk');
  const pct =
    typeof biomechanics.weeklyRatePct === 'number' && Number.isFinite(biomechanics.weeklyRatePct)
      ? Math.abs(biomechanics.weeklyRatePct)
      : 0;
  if (pct <= 0) return rateStr;
  const sign = rateKg > 0 ? '+' : '-';
  return `${rateStr} (${sign}${pct.toFixed(1)}% BW/wk)`;
}

export function formatScore(val: number | string): string {
  const num = typeof val === 'string' ? parseFloat(val) : val;
  if (isNaN(num)) return '0';
  const rounded = Math.round(num * 10) / 10;
  return parseFloat(rounded.toFixed(1)).toString();
}

export function formatSetCount(count: number): string {
  const num = Math.max(0, Math.round(count));
  return `${num} ${num === 1 ? 'set' : 'sets'}`;
}

export function formatLoadKg(val: number): string {
  if (isNaN(val) || !isFinite(val)) return '0.0 kg';
  return `${val.toFixed(1)} kg`;
}

export function formatSetLoadsSummary(setLoads?: number[]): string {
  if (!setLoads || setLoads.length === 0) return '';
  const min = Math.min(...setLoads);
  const max = Math.max(...setLoads);
  if (min === max) {
    return `${min.toFixed(1)} kg`;
  }
  return `${min.toFixed(1)}–${max.toFixed(1)} kg`;
}

/**
 * Formats height in cm as feet and inches, rounding total inches BEFORE splitting
 * so boundaries like 182 cm render as 6'0" (never 5'12") and 213 cm as 7'0".
 */
export function cmToFtIn(cm: number): string {
  if (!Number.isFinite(cm) || cm <= 0) return `0'0"`;
  const totalInches = Math.round(cm / 2.54);
  const feet = Math.floor(totalInches / 12);
  const inches = totalInches % 12;
  return `${feet}'${inches}"`;
}
