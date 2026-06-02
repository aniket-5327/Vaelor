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

export function formatRatio(val: number | string): string {
  const num = typeof val === 'string' ? parseFloat(val) : val;
  if (isNaN(num)) return '0';
  const rounded = Math.round(num * 100) / 100;
  return parseFloat(rounded.toFixed(2)).toString();
}
