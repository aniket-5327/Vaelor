/**
 * Tests for computeProgressDiagnosis (progressDiagnosisEngine.ts).
 *
 * Task 11 — written 2026-08-05. All expected values are measured from a
 * probe run against the live code; none are calculated. Do not recalculate them.
 *
 * Key line numbers verified at time of writing (303-line file):
 *   54  CLASSIFICATION_CONFIDENCE_THRESHOLD = 0.3
 *   62  INTAKE_GAP_THRESHOLD_PCT = 0.06
 *  166  Insufficient Data gate
 *  196  withinBand definition
 *  199  trendBelowPlan definition
 *  221  Strong Alignment primary branch
 *  237  Trend Ahead of Plan branch
 *  254  Intake Off Target branch
 *  271  Logging Mismatch branch
 *  292  Strong Alignment fallback
 *
 * Re-verify with view_file before editing — line numbers drift when the source changes.
 */

import { describe, expect, it } from 'vitest';
import {
  computeProgressDiagnosis,
  type ProgressDiagnosisInputs,
} from './progressDiagnosisEngine';
import type { RecoveryData, AdaptiveTargetReviewResult } from './recoveryEngine';
import type { PhysiqueClassification } from './physiqueClassification';

// ── Fixture helpers ─────────────────────────────────────────────────────────

/**
 * Minimal RecoveryData stub.
 * Only the fields that progressDiagnosisEngine reads are set to meaningful
 * defaults; the rest are typed-satisfied but unused.
 * Default: Cut band, withinBand, high confidence, one weigh-in.
 */
function makeRD(overrides: Partial<RecoveryData> = {}): RecoveryData {
  return {
    // ── fields the engine actually reads ───────────────────────────────────
    confidence: 'High',
    avgDailyCals: 2000,
    weeklyWeightDelta: -0.5,
    ratePct: -0.625,          // -0.5 kg / 80 kg body × 100
    expMinPct: -1.0,          // Cut band lower edge
    expMaxPct: -0.3,          // Cut band upper edge
    hasReliableWeightTrend: true,
    recentWeight: [{ timestamp: Date.now(), weight: 80, unit: 'kg' } as any],
    // ── unused fields ───────────────────────────────────────────────────────
    sleepScore: 100,
    nutritionScore: 100,
    consistencyScore: 100,
    weightTrendScore: 100,
    sleepScoreRaw: 100,
    nutritionScoreRaw: 100,
    consistencyScoreRaw: 100,
    weightTrendScoreRaw: 100,
    finalScore: 100,
    hasData: true,
    isLocked: false,
    calibrationComplete: true,
    calibrationProgressDays: 7,
    calibrationRequiredDays: 7,
    hasSleepData: true,
    hasFoodData: true,
    hasWeightData: true,
    recentSleep: [],
    recentFood: [],
    loggedDays: new Set<string>(),
    warnings: [],
    weightTrendDirection: 'down',
    isStale: false,
    avgSleepHours: 8,
    avgDailyPro: 150,
    avgDailyCarbs: 200,
    avgDailyFats: 60,
    oneWeekAgoTs: Date.now() - 7 * 86400000,
    calsByDay: new Map(),
    proByDay: new Map(),
    carbsByDay: new Map(),
    fatsByDay: new Map(),
    sleepByDay: new Map(),
    sleepVariance: 0,
    sleepIssueType: 'none',
    nightsAbove7: 7,
    loggedDays28Count: 7,
    ...overrides,
  } as RecoveryData;
}

/**
 * Minimal AdaptiveTargetReviewResult stub.
 * Default: available, GREEN, evidenceLoggedDays set for signal assertions.
 */
function makeAR(overrides: Partial<AdaptiveTargetReviewResult> = {}): AdaptiveTargetReviewResult {
  return {
    isAvailable: true,
    severity: 'GREEN',
    verdict: '',
    evidenceWeightTrend: '',
    evidenceCalorieAdherence: '',
    evidenceRecoveryScore: '',
    evidenceLoggedDays: 'Logged days: 7/28',
    recommendationText: '',
    expectedImpactText: '',
    reasonText: '',
    currentCalories: 2000,
    recommendedCalories: 2000,
    ...overrides,
  };
}

function run(inputs: ProgressDiagnosisInputs) {
  return computeProgressDiagnosis(inputs);
}

// ── Group 1 — Insufficient Data ─────────────────────────────────────────────

describe('Group 1 — Insufficient Data', () => {
  it('fires when review is unavailable, regardless of weigh-ins', () => {
    const result = run({
      recoveryData: makeRD(),               // recentWeight.length = 1
      adaptiveTargetReview: makeAR({
        isAvailable: false,
        severity: 'GRAY',
        evidenceLoggedDays: 'Logged days: 7/28',
      }),
      recommendedStrategy: 'Cut',
      targetCalories: 2000,
      targetProteinGrams: 150,
    });

    expect(result.diagnosis).toBe('Insufficient Data');
    expect(result.confidence).toBe('Low');
    expect(result.what).toBe(
      "There isn't enough paired food and weight history to reconcile your intake against the scale."
    );
    // signal interpolates recentWeight.length and evidenceLoggedDays
    expect(result.signal).toBe('Logged weigh-ins: 1 · Logged days: 7/28');
  });

  it('fires when there are no weigh-ins, even when review is available', () => {
    const result = run({
      recoveryData: makeRD({ recentWeight: [] }),
      adaptiveTargetReview: makeAR({ isAvailable: true }),
      recommendedStrategy: 'Cut',
      targetCalories: 2000,
      targetProteinGrams: 150,
    });

    expect(result.diagnosis).toBe('Insufficient Data');
    expect(result.confidence).toBe('Low');
    expect(result.signal).toBe('Logged weigh-ins: 0 · Logged days: 7/28');
  });
});

// ── Group 2 — Strong Alignment (primary branch) ─────────────────────────────

describe('Group 2 — Strong Alignment (primary: withinBand && intakeOnTarget)', () => {
  // Cut band [-1.0, -0.3], targetCalories = 2000, 6% threshold = 120 kcal exactly.

  it('exact intake match, within band → primary branch', () => {
    const result = run({
      recoveryData: makeRD({ avgDailyCals: 2000, ratePct: -0.625, weeklyWeightDelta: -0.5 }),
      adaptiveTargetReview: makeAR({ severity: 'GREEN' }),
      recommendedStrategy: 'Cut',
      targetCalories: 2000,
      targetProteinGrams: 150,
    });

    expect(result.diagnosis).toBe('Strong Alignment');
    expect(result.confidence).toBe('High');
    // primary branch has "agree." not "broadly agree."
    expect(result.what).toBe('Your logged intake and your weight trend agree.');
  });

  it('gap exactly at 6% boundary (+120 kcal) → still primary branch (intakeOnTarget = gap <= threshold)', () => {
    const result = run({
      recoveryData: makeRD({ avgDailyCals: 2120, ratePct: -0.625, weeklyWeightDelta: -0.5 }),
      adaptiveTargetReview: makeAR({ severity: 'GREEN' }),
      recommendedStrategy: 'Cut',
      targetCalories: 2000,
      targetProteinGrams: 150,
    });

    expect(result.diagnosis).toBe('Strong Alignment');
    expect(result.confidence).toBe('High');
    expect(result.what).toBe('Your logged intake and your weight trend agree.');
    expect(result.why).toBe(
      "You're averaging 2120 kcal against a 2000 kcal target and weight is moving -0.50 kg/week — right where a Cut should put it."
    );
  });

  it('gap of 121 kcal (1 over boundary) → fallback Strong Alignment branch', () => {
    // withinBand is still true → primary branch skips (intakeOnTarget = false),
    // fasterThanPlan = false, offPlan = false → falls to fallback return at line 292.
    const result = run({
      recoveryData: makeRD({ avgDailyCals: 2121, ratePct: -0.625, weeklyWeightDelta: -0.5 }),
      adaptiveTargetReview: makeAR({ severity: 'GREEN' }),
      recommendedStrategy: 'Cut',
      targetCalories: 2000,
      targetProteinGrams: 150,
    });

    expect(result.diagnosis).toBe('Strong Alignment');
    expect(result.confidence).toBe('High');
    // fallback branch says "broadly agree." — distinct from primary
    expect(result.what).toBe('Your logged intake and your weight trend broadly agree.');
    expect(result.why).toBe(
      'Weight is tracking -0.50 kg/week within the expected Cut range while intake averages 2121 kcal (+121 vs target).'
    );
  });

  it('severity AMBER with dataConfidence Medium → confidence passthrough (not promoted to High)', () => {
    // Strong Alignment primary: line 230 uses severity === 'GREEN' ? 'High' : toConfidence(dataConfidence)
    const result = run({
      recoveryData: makeRD({ avgDailyCals: 2000, ratePct: -0.625, confidence: 'Medium' }),
      adaptiveTargetReview: makeAR({ severity: 'AMBER' }),
      recommendedStrategy: 'Cut',
      targetCalories: 2000,
      targetProteinGrams: 150,
    });

    expect(result.diagnosis).toBe('Strong Alignment');
    expect(result.confidence).toBe('Medium');
  });
});

// ── Group 3 — Band edge rows (withinBand vs fasterThanPlan boundary) ─────────

describe('Group 3 — ratePct band edge exactness', () => {
  // Cut band: expMinPct = -1.0, expMaxPct = -0.3
  // withinBand = ratePct >= -1.0 && ratePct <= -0.3

  it('ratePct = -0.3 (slow edge, ON band) → Strong Alignment primary', () => {
    const result = run({
      recoveryData: makeRD({ avgDailyCals: 2000, ratePct: -0.3, weeklyWeightDelta: -0.24 }),
      adaptiveTargetReview: makeAR({ severity: 'GREEN' }),
      recommendedStrategy: 'Cut',
      targetCalories: 2000,
      targetProteinGrams: 150,
    });

    expect(result.diagnosis).toBe('Strong Alignment');
    expect(result.what).toBe('Your logged intake and your weight trend agree.');
  });

  it('ratePct = -1.0 (fast edge, ON band) → Strong Alignment primary, not Trend Ahead', () => {
    const result = run({
      recoveryData: makeRD({ avgDailyCals: 2000, ratePct: -1.0, weeklyWeightDelta: -0.8 }),
      adaptiveTargetReview: makeAR({ severity: 'GREEN' }),
      recommendedStrategy: 'Cut',
      targetCalories: 2000,
      targetProteinGrams: 150,
    });

    expect(result.diagnosis).toBe('Strong Alignment');
    expect(result.what).toBe('Your logged intake and your weight trend agree.');
  });

  it('ratePct = -1.001 (just outside fast edge) → Trend Ahead of Plan', () => {
    const result = run({
      recoveryData: makeRD({
        avgDailyCals: 2000,
        ratePct: -1.001,
        weeklyWeightDelta: -0.801,
      }),
      adaptiveTargetReview: makeAR({ severity: 'GREEN' }),
      recommendedStrategy: 'Cut',
      targetCalories: 2000,
      targetProteinGrams: 150,
    });

    expect(result.diagnosis).toBe('Trend Ahead of Plan');
  });

  it('M4 sentinel — ratePct = -1.0 with intake above target → Strong Alignment fallback (not Trend Ahead)', () => {
    // Without mutation: trendBelowPlan = ratePct < -1.0 = false. withinBand = true.
    // intakeOnTarget = false (gap +200 > 120 threshold). offPlan = false (withinBand).
    // → fallback Strong Alignment. what = "broadly agree."
    // With M4 (ratePct <= expMinPct): trendBelowPlan = true → fasterThanPlan = true
    // → Trend Ahead of Plan. So this test fails under the mutation.
    const result = run({
      recoveryData: makeRD({
        avgDailyCals: 2200,   // +200 over target → intakeAbove but NOT intakeOnTarget
        ratePct: -1.0,
        weeklyWeightDelta: -0.8,
      }),
      adaptiveTargetReview: makeAR({ severity: 'GREEN' }),
      recommendedStrategy: 'Cut',
      targetCalories: 2000,
      targetProteinGrams: 150,
    });

    // Strong Alignment fallback (not Trend Ahead)
    expect(result.diagnosis).toBe('Strong Alignment');
    expect(result.what).toBe('Your logged intake and your weight trend broadly agree.');
  });
});

// ── Group 4 — Trend Ahead of Plan ───────────────────────────────────────────

describe('Group 4 — Trend Ahead of Plan', () => {
  it('Cut: losing faster than fast band edge — full field check', () => {
    const result = run({
      recoveryData: makeRD({
        avgDailyCals: 1900,
        ratePct: -1.1,
        weeklyWeightDelta: -0.88,
        confidence: 'High',
      }),
      adaptiveTargetReview: makeAR({ severity: 'AMBER' }),
      recommendedStrategy: 'Cut',
      targetCalories: 2000,
      targetProteinGrams: 150,
    });

    expect(result.diagnosis).toBe('Trend Ahead of Plan');
    expect(result.what).toBe('Weight is moving faster than your logged intake predicts.');
    expect(result.why).toBe(
      "You're logging ~1900 kcal but losing -0.88 kg/week — quicker than that deficit alone explains. Early in a cut this is usually water and glycogen and tends to settle within a week or two. Hold the current target unless the recommendation below says otherwise."
    );
    expect(result.signal).toBe(
      'Observed -0.88 kg/week is beyond the fast edge of the expected Cut band (intake -100 kcal/day vs target).'
    );
    // AMBER bumps High → High (already at ceiling)
    expect(result.confidence).toBe('High');
  });

  it('Lean Bulk: gaining faster than band — bulk copy variant', () => {
    const result = run({
      recoveryData: makeRD({
        avgDailyCals: 2500,
        ratePct: 0.7,
        weeklyWeightDelta: 0.56,
        expMinPct: 0.1,
        expMaxPct: 0.5,
        weightTrendDirection: 'up',
      }),
      adaptiveTargetReview: makeAR({ severity: 'AMBER' }),
      recommendedStrategy: 'Lean Bulk',
      targetCalories: 2500,
      targetProteinGrams: 180,
    });

    expect(result.diagnosis).toBe('Trend Ahead of Plan');
    expect(result.why).toBe(
      "You're logging ~2500 kcal but gaining +0.56 kg/week — faster than a lean bulk should, so more of it may be water or fat. Hold the current target unless the recommendation below says otherwise."
    );
    expect(result.signal).toBe(
      'Observed +0.56 kg/week is beyond the fast edge of the expected Lean Bulk band (intake +0 kcal/day vs target).'
    );
  });
});

// ── Group 5 — applyReviewEvidence (confidence promotion) ────────────────────

describe('Group 5 — applyReviewEvidence confidence promotion', () => {
  // Use the fasterThanPlan path (line 246) — it always calls applyReviewEvidence.
  // Fixture: Cut, ratePct=-1.1 (Trend Ahead of Plan).

  function runFaster(confidence: string, severity: 'RED' | 'AMBER' | 'GREEN' | 'GRAY') {
    return run({
      recoveryData: makeRD({
        avgDailyCals: 1900,
        ratePct: -1.1,
        weeklyWeightDelta: -0.88,
        confidence,
      }),
      adaptiveTargetReview: makeAR({ severity }),
      recommendedStrategy: 'Cut',
      targetCalories: 2000,
      targetProteinGrams: 150,
    });
  }

  it('RED always promotes to High (base=Low)', () => {
    expect(runFaster('Low', 'RED').confidence).toBe('High');
  });

  it('AMBER bumps Low → Medium', () => {
    expect(runFaster('Low', 'AMBER').confidence).toBe('Medium');
  });

  it('AMBER bumps Medium → High', () => {
    expect(runFaster('Medium', 'AMBER').confidence).toBe('High');
  });

  it('GREEN passes through as-is (base=High)', () => {
    expect(runFaster('High', 'GREEN').confidence).toBe('High');
  });
});

// ── Group 6 — Intake Off Target ─────────────────────────────────────────────

describe('Group 6 — Intake Off Target (offPlan && intakeExplainsDrift)', () => {
  it('Cut: cutter gaining while intake is above target (wrongWay + intakeAbove)', () => {
    const result = run({
      recoveryData: makeRD({
        avgDailyCals: 2300,
        ratePct: 0.1,           // > expMaxPct(-0.3) → trendAbovePlan → wrongWay
        weeklyWeightDelta: 0.08,
        weightTrendDirection: 'up',
      }),
      adaptiveTargetReview: makeAR({ severity: 'RED' }),
      recommendedStrategy: 'Cut',
      targetCalories: 2000,
      targetProteinGrams: 150,
    });

    expect(result.diagnosis).toBe('Intake Off Target');
    expect(result.what).toBe(
      'Your weight trend matches what you are actually eating — not your plan.'
    );
    expect(result.why).toBe(
      "You're averaging 2300 kcal, about +300 kcal over your 2000 target, and the scale (+0.08 kg/week) reflects that surplus rather than a metabolic issue. Bringing intake back toward target should realign the trend."
    );
    expect(result.signal).toBe(
      'Calorie gap +300 kcal/day — large enough to account for the trend on its own.'
    );
    expect(result.confidence).toBe('High'); // RED → always High
  });

  it('Lean Bulk: bulker losing while intake is below target (wrongWay + intakeBelow)', () => {
    // ratePct = -0.2, expMinPct = 0.1 → trendBelowPlan.
    // ratePct NOT > 0 → slowerThanPlan = false → wrongWay = true.
    // intakeBelow: 1700 vs 2200, gap = -500, threshold = 2200*0.06 = 132 → intakeBelow.
    // trendBelowPlan && intakeBelow → intakeExplainsDrift = true.
    const result = run({
      recoveryData: makeRD({
        avgDailyCals: 1700,
        ratePct: -0.2,
        weeklyWeightDelta: -0.16,
        expMinPct: 0.1,
        expMaxPct: 0.5,
        weightTrendDirection: 'down',
      }),
      adaptiveTargetReview: makeAR({ severity: 'RED' }),
      recommendedStrategy: 'Lean Bulk',
      targetCalories: 2200,
      targetProteinGrams: 180,
    });

    expect(result.diagnosis).toBe('Intake Off Target');
    expect(result.why).toBe(
      "You're averaging 1700 kcal, about -500 kcal under your 2200 target, and the scale (-0.16 kg/week) reflects that shortfall. Bringing intake back toward target should realign the trend."
    );
    expect(result.signal).toBe(
      'Calorie gap -500 kcal/day — large enough to account for the trend on its own.'
    );
  });
});

// ── Group 7 — Logging Mismatch ───────────────────────────────────────────────

describe('Group 7 — Logging Mismatch (offPlan && !intakeExplainsDrift)', () => {
  it('Cut copy: cutter gaining but intake exactly on target (no surplus to explain gain)', () => {
    // wrongWay (ratePct = 0.1 > expMaxPct -0.3 → trendAbovePlan; expectLoss + NOT ratePct<0 → not slowerThanPlan).
    // intakeAbove = false (gap=0 ≤ 120 threshold), so intakeExplainsDrift = false.
    const result = run({
      recoveryData: makeRD({
        avgDailyCals: 2000,
        ratePct: 0.1,
        weeklyWeightDelta: 0.08,
        weightTrendDirection: 'up',
      }),
      adaptiveTargetReview: makeAR({ severity: 'RED' }),
      recommendedStrategy: 'Cut',
      targetCalories: 2000,
      targetProteinGrams: 150,
    });

    expect(result.diagnosis).toBe('Logging Mismatch');
    expect(result.what).toBe("Your scale isn't moving the way your logged intake predicts.");
    expect(result.why).toBe(
      "You're logging ~2000 kcal — a deficit against your 2000 target — yet weight is at +0.08 kg/week. The most common explanation is unlogged calories: bites, oils, drinks, or underestimated portions. The calorie recommendation below shows the adjustment."
    );
    expect(result.signal).toBe(
      'Logged intake says +0 kcal/day vs target while the scale shows +0.08 kg/week.'
    );
    expect(result.confidence).toBe('High'); // RED → always High
  });

  it('Lean Bulk copy: stalling while intake is on target (slowerThanPlan)', () => {
    // ratePct=0.05 < expMinPct=0.1 → trendBelowPlan; ratePct > 0 → slowerThanPlan.
    // intakeAbove = false (gap=0), trendAbovePlan = false → intakeExplainsDrift = false.
    const result = run({
      recoveryData: makeRD({
        avgDailyCals: 2200,
        ratePct: 0.05,
        weeklyWeightDelta: 0.04,
        expMinPct: 0.1,
        expMaxPct: 0.5,
        weightTrendDirection: 'up',
      }),
      adaptiveTargetReview: makeAR({ severity: 'AMBER' }),
      recommendedStrategy: 'Lean Bulk',
      targetCalories: 2200,
      targetProteinGrams: 180,
    });

    expect(result.diagnosis).toBe('Logging Mismatch');
    expect(result.why).toBe(
      "You're logging ~2200 kcal — a surplus against your 2200 target — yet weight is stalling at +0.04 kg/week. Either the log overstates intake or your daily burn is higher than estimated. The calorie recommendation below shows the adjustment."
    );
  });

  it('Maintain / Recomp copy: weight drifting while intake is on target (wrongWay)', () => {
    // ratePct=0.5 > expMaxPct=0.25 → trendAbovePlan; expectLoss=false, expectGain=false
    // → not slowerThanPlan → wrongWay=true. intakeAbove=false → intakeExplainsDrift=false.
    const result = run({
      recoveryData: makeRD({
        avgDailyCals: 2000,
        ratePct: 0.5,
        weeklyWeightDelta: 0.4,
        expMinPct: -0.25,
        expMaxPct: 0.25,
        weightTrendDirection: 'up',
      }),
      adaptiveTargetReview: makeAR({ severity: 'AMBER' }),
      recommendedStrategy: 'Maintain',
      targetCalories: 2000,
      targetProteinGrams: 150,
    });

    expect(result.diagnosis).toBe('Logging Mismatch');
    expect(result.why).toBe(
      "You're logging ~2000 kcal near your 2000 maintenance target, yet weight is drifting +0.40 kg/week. That points to intake the log isn't fully capturing. The calorie recommendation below shows the adjustment."
    );
  });

  it('TRAP 4 — Cut, slowerThanPlan + intake below target → Logging Mismatch, NOT Intake Off Target', () => {
    // ratePct=-0.2 > expMaxPct=-0.3 → trendAbovePlan; ratePct < 0 → slowerThanPlan=true.
    // intakeBelow=true, but trendAbovePlan && intakeAbove=false → intakeExplainsDrift=false.
    const result = run({
      recoveryData: makeRD({
        avgDailyCals: 1700,
        ratePct: -0.2,
        weeklyWeightDelta: -0.16,
        weightTrendDirection: 'down',
      }),
      adaptiveTargetReview: makeAR({ severity: 'RED' }),
      recommendedStrategy: 'Cut',
      targetCalories: 2000,
      targetProteinGrams: 150,
    });

    expect(result.diagnosis).toBe('Logging Mismatch');
    expect(result.why).toBe(
      "You're logging ~1700 kcal — a deficit against your 2000 target — yet weight is at -0.16 kg/week. The most common explanation is unlogged calories: bites, oils, drinks, or underestimated portions. The calorie recommendation below shows the adjustment."
    );
  });
});

// ── Group 8 — classificationFlavor ──────────────────────────────────────────

describe('Group 8 — classificationFlavor (additive copy, does not alter diagnosis)', () => {
  // Base: Logging Mismatch, Cut, gaining at target intake. severity=RED.
  const baseMismatchFixture: Omit<ProgressDiagnosisInputs, 'classification'> = {
    recoveryData: makeRD({
      avgDailyCals: 2000,
      ratePct: 0.1,
      weeklyWeightDelta: 0.08,
      weightTrendDirection: 'up',
    }),
    adaptiveTargetReview: makeAR({ severity: 'RED' }),
    recommendedStrategy: 'Cut',
    targetCalories: 2000,
    targetProteinGrams: 150,
  };

  it('confidence ≥ 0.3 + high adiposity → flavor sentence appended to why', () => {
    const classification: PhysiqueClassification = {
      quadrant: 'HighFat_LowMuscle' as any,
      axes: {
        muscularity: { relative: 'low', score: 15, category: 'Average' } as any,
        adiposity: { relative: 'high', score: 25, category: 'High' } as any,
      },
      confidence: 0.8,
    };

    const result = run({ ...baseMismatchFixture, classification });

    expect(result.diagnosis).toBe('Logging Mismatch');
    expect(result.why).toBe(
      "You're logging ~2000 kcal — a deficit against your 2000 target — yet weight is at +0.08 kg/week. The most common explanation is unlogged calories: bites, oils, drinks, or underestimated portions. The calorie recommendation below shows the adjustment. Given your current composition there's real fat to lose here — closing the logging gap should show on the scale quickly."
    );
  });

  it('confidence = 0.29 (just below threshold) → no flavor sentence', () => {
    const classification: PhysiqueClassification = {
      quadrant: 'HighFat_LowMuscle' as any,
      axes: {
        muscularity: { relative: 'low', score: 15, category: 'Average' } as any,
        adiposity: { relative: 'high', score: 25, category: 'High' } as any,
      },
      confidence: 0.29,
    };

    const result = run({ ...baseMismatchFixture, classification });

    expect(result.diagnosis).toBe('Logging Mismatch');
    expect(result.why).not.toContain('Given your current composition');
    expect(result.why).toBe(
      "You're logging ~2000 kcal — a deficit against your 2000 target — yet weight is at +0.08 kg/week. The most common explanation is unlogged calories: bites, oils, drinks, or underestimated portions. The calorie recommendation below shows the adjustment."
    );
  });

  it('no classification at all → no flavor sentence', () => {
    const result = run({ ...baseMismatchFixture, classification: undefined });

    expect(result.why).not.toContain('Given your current composition');
  });

  it('M5 sentinel — confidence = 0.4 (above 0.3 threshold) → flavor fires (fails if threshold raised to 0.5)', () => {
    // confidence=0.4 is above the 0.3 threshold → flavor fires.
    // If M5 (threshold=0.5) is applied, 0.4 < 0.5 → no flavor → this test fails.
    const classification: PhysiqueClassification = {
      quadrant: 'HighFat_LowMuscle' as any,
      axes: {
        muscularity: { relative: 'low', score: 15, category: 'Average' } as any,
        adiposity: { relative: 'high', score: 25, category: 'High' } as any,
      },
      confidence: 0.4,
    };

    const result = run({ ...baseMismatchFixture, classification });

    expect(result.why).toContain('Given your current composition');
  });
});

// ── Finding 1 (assert-as-is, do not fix) ────────────────────────────────────

describe('Finding 1 — copy mismatch: zero-gap Cut described as "a deficit"', () => {
  /**
   * When avgDailyCals === targetCalories (gap = 0), the Logging Mismatch Cut
   * branch at line 274 reads "a deficit against your N target" even though
   * there is no deficit. Assert the current (incorrect) string — fixing this
   * copy/logic mismatch is a separate task.
   */
  it('gap = 0 for a Cut still produces "a deficit" in the copy (known issue, assert-as-is)', () => {
    const result = run({
      recoveryData: makeRD({
        avgDailyCals: 2000,
        ratePct: 0.1,
        weeklyWeightDelta: 0.08,
        weightTrendDirection: 'up',
      }),
      adaptiveTargetReview: makeAR({ severity: 'GREEN' }),
      recommendedStrategy: 'Cut',
      targetCalories: 2000,
      targetProteinGrams: 150,
    });

    expect(result.diagnosis).toBe('Logging Mismatch');
    expect(result.why).toContain('a deficit against your 2000 target');
  });
});

describe('Critical Warning Suppression of Strong Alignment', () => {
  it('suppresses Strong Alignment when an energy_intake critical warning is active', () => {
    // Within band (-0.625% is between -1.0% and -0.3%), calories matching target, but critical warning active
    const result = run({
      recoveryData: makeRD({
        avgDailyCals: 2000,
        ratePct: -0.625,
        expMinPct: -1.0,
        expMaxPct: -0.3,
        warnings: [{
          title: 'Severe Caloric Deficit',
          message: 'Intake is critically depressed.',
          severity: 'critical',
          category: 'energy_intake'
        }],
      }),
      adaptiveTargetReview: makeAR({ severity: 'GREEN' }),
      recommendedStrategy: 'Cut',
      targetCalories: 2000,
      targetProteinGrams: 150,
    });

    expect(result.diagnosis).not.toBe('Strong Alignment');
    expect(result.diagnosis).toBe('Intake Off Target');
  });
});

describe('Group 8 — Progress Diagnosis Directive Action & Calorie Isolation', () => {
  it('1. Insufficient Data emits non-empty grounded action', () => {
    const result = run({
      recoveryData: makeRD({ recentWeight: [] }),
      adaptiveTargetReview: makeAR({ isAvailable: true }),
      recommendedStrategy: 'Cut',
      targetCalories: 2000,
      targetProteinGrams: 150,
    });

    expect(result.diagnosis).toBe('Insufficient Data');
    expect(result.action).toBe(
      'Log at least 3 days of food entries and consistent weigh-ins to enable progress analysis.'
    );
  });

  it('2. Strong Alignment (primary and fallback) emits non-empty grounded action', () => {
    // Primary branch
    const primary = run({
      recoveryData: makeRD({ avgDailyCals: 2000, ratePct: -0.625, weeklyWeightDelta: -0.5 }),
      adaptiveTargetReview: makeAR({ severity: 'GREEN' }),
      recommendedStrategy: 'Cut',
      targetCalories: 2000,
      targetProteinGrams: 150,
    });
    expect(primary.diagnosis).toBe('Strong Alignment');
    expect(primary.action).toBe(
      'Maintain your current nutrition and training routine; intake and scale trends are working as planned.'
    );

    // Fallback branch
    const fallback = run({
      recoveryData: makeRD({ avgDailyCals: 2121, ratePct: -0.625, weeklyWeightDelta: -0.5 }),
      adaptiveTargetReview: makeAR({ severity: 'GREEN' }),
      recommendedStrategy: 'Cut',
      targetCalories: 2000,
      targetProteinGrams: 150,
    });
    expect(fallback.diagnosis).toBe('Strong Alignment');
    expect(fallback.action).toBe(
      'Maintain your current nutrition and training routine; intake and scale trends are working as planned.'
    );
  });

  it('3. Trend Ahead of Plan emits non-empty grounded action', () => {
    const result = run({
      recoveryData: makeRD({
        avgDailyCals: 1900,
        ratePct: -1.1,
        weeklyWeightDelta: -0.88,
      }),
      adaptiveTargetReview: makeAR({ severity: 'AMBER' }),
      recommendedStrategy: 'Cut',
      targetCalories: 2000,
      targetProteinGrams: 150,
    });
    expect(result.diagnosis).toBe('Trend Ahead of Plan');
    expect(result.action).toBe(
      'Hold current targets while this trend settles, and review Adaptive Target before making any calorie changes.'
    );
  });

  it('4. Intake Off Target (standard and critical suppression) emits non-empty grounded action', () => {
    // Standard off-target branch
    const standard = run({
      recoveryData: makeRD({
        avgDailyCals: 2300,
        ratePct: 0.1,
        weeklyWeightDelta: 0.08,
        weightTrendDirection: 'up',
      }),
      adaptiveTargetReview: makeAR({ severity: 'RED' }),
      recommendedStrategy: 'Cut',
      targetCalories: 2000,
      targetProteinGrams: 150,
    });
    expect(standard.diagnosis).toBe('Intake Off Target');
    expect(standard.action).toBe(
      'Bring your daily intake back in line with your estimated calorie target to re-establish expected progress.'
    );

    // Critical warning suppression branch
    const suppressed = run({
      recoveryData: makeRD({
        avgDailyCals: 2000,
        ratePct: -0.625,
        warnings: [{
          title: 'Low Caloric & Protein Intake',
          message: 'Intake is low.',
          severity: 'critical',
          category: 'energy_intake',
        }],
      }),
      adaptiveTargetReview: makeAR({ severity: 'GREEN' }),
      recommendedStrategy: 'Cut',
      targetCalories: 2000,
      targetProteinGrams: 150,
    });
    expect(suppressed.diagnosis).toBe('Intake Off Target');
    expect(suppressed.action).toBe(
      'Bring your daily intake back in line with your estimated calorie target to re-establish expected progress.'
    );
  });

  it('5. Logging Mismatch emits non-empty grounded action', () => {
    const result = run({
      recoveryData: makeRD({
        avgDailyCals: 2000,
        ratePct: 0.1,
        weeklyWeightDelta: 0.08,
        weightTrendDirection: 'up',
      }),
      adaptiveTargetReview: makeAR({ severity: 'RED' }),
      recommendedStrategy: 'Cut',
      targetCalories: 2000,
      targetProteinGrams: 150,
    });
    expect(result.diagnosis).toBe('Logging Mismatch');
    expect(result.action).toBe(
      'Audit unlogged snacks, oils, or portion estimations, and consult your Adaptive Target recommendation below.'
    );
  });

  it('6. Calorie adjustment isolation: ProgressDiagnosisResult has no calorie delta fields', () => {
    const result = run({
      recoveryData: makeRD({ avgDailyCals: 2000, ratePct: -0.625, weeklyWeightDelta: -0.5 }),
      adaptiveTargetReview: makeAR({ severity: 'GREEN' }),
      recommendedStrategy: 'Cut',
      targetCalories: 2000,
      targetProteinGrams: 150,
    });

    const keys = Object.keys(result);
    expect(keys).toEqual(expect.arrayContaining(['diagnosis', 'confidence', 'what', 'why', 'signal', 'action']));
    expect((result as any).calorieDelta).toBeUndefined();
    expect((result as any).recommendedCalories).toBeUndefined();
    expect((result as any).calorieAdjustment).toBeUndefined();
    expect((result as any).adjustedCalories).toBeUndefined();
  });

  it('7. Critical energy_intake warning takes precedence over fasterThanPlan on a Cut crash diet', () => {
    const result = run({
      recoveryData: makeRD({
        avgDailyCals: 1200,
        ratePct: -1.5,
        weeklyWeightDelta: -1.2,
        expMinPct: -1.0,
        expMaxPct: -0.3,
        warnings: [
          {
            category: 'energy_intake',
            title: 'Severe Caloric Intake Deficit',
            severity: 'critical',
            message: 'Averaging 1200 kcal/day against a 2000 kcal target.',
          },
        ],
      }),
      adaptiveTargetReview: makeAR({ severity: 'AMBER' }),
      recommendedStrategy: 'Cut',
      targetCalories: 2000,
      targetProteinGrams: 150,
    });

    expect(result.diagnosis).toBe('Intake Off Target');
    expect(result.diagnosis).not.toBe('Trend Ahead of Plan');
    expect(result.confidence).toBe('High');
  });

  it('8. Counts distinct adherence days for loggedWeightDays instead of raw entry count', () => {
    const dayStr = 'Mon Aug 10 2026';
    const ts = Date.UTC(2026, 7, 10, 12, 0, 0);
    const result = run({
      recoveryData: makeRD({
        recentWeight: [
          { id: 'w1', weight: 80.0, timestamp: ts, adherenceDay: dayStr },
          { id: 'w2', weight: 80.3, timestamp: ts + 3600000, adherenceDay: dayStr },
        ] as any,
      }),
      adaptiveTargetReview: makeAR({ isAvailable: false, severity: 'GRAY', evidenceLoggedDays: 'Logged days: 2/28' }),
      recommendedStrategy: 'Cut',
      targetCalories: 2000,
      targetProteinGrams: 150,
    });

    expect(result.signal).toBe('Logged weigh-ins: 1 · Logged days: 2/28');
  });
});

