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

export function formatCalories(val: number | string): string {
  const num = typeof val === 'string' ? parseFloat(val) : val;
  if (isNaN(num)) return '0 kcal';
  return `${Math.round(num)} kcal`;
}

export function formatWeight(val: number | string): string {
  const num = typeof val === 'string' ? parseFloat(val) : val;
  if (isNaN(num)) return '0.0 kg';
  return `${num.toFixed(1)} kg`;
}

export function formatMacro(val: number | string): string {
  const num = typeof val === 'string' ? parseFloat(val) : val;
  if (isNaN(num)) return '0.0 g';
  return `${num.toFixed(1)} g`;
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
