import { useState, useEffect, useRef } from "react";
import { motion, AnimatePresence } from "motion/react";
import { ChevronRight, ChevronLeft, Sparkles, Check, HelpCircle, X } from "lucide-react";
import { OnboardingAnswers, PhysiqueGoal, WorkoutFrequency, WorkoutFrequencyDays, TrainingExperience } from "../types";
import { normalizeWorkoutFrequency, normalizeTrainingExperience, CADENCE_CAPTIONS, calculateNavyBodyFat, MAX_USER_AGE } from "../utils/bioCalculators";
import { LBS_PER_KG, cmToFtIn } from "../utils/formatters";
import { TYPE, NUMERIC } from "../styles/typography";
import { COLOR, TEXT, BORDER, BACKGROUND, SURFACE } from "../styles/colors";
import { ELEVATION, BACKDROP } from "../styles/elevation";
import { RADIUS } from "../styles/radii";
import { LAYOUT } from "../styles/spacing";
import { button } from "../styles/buttons";
import { safeSetItem } from "../utils/storageSync";
import { NumericInput } from "./NumericInput";
import { useBackHandler } from "../utils/backButtonRegistry";

const TOTAL_STEPS = 11;
export const MIN_USER_AGE = 18;
export const UNDER_18_MESSAGE = "Vaelor is for adults 18+ only. Please enter an age of 18 or older.";

/**
 * In-progress onboarding draft key.
 *
 * The 11-step funnel used to keep every answer in volatile React state and write
 * exactly once — at completion. A force-quit, OS kill, or an incoming call at
 * step 8 therefore discarded everything silently, including the user's typed
 * name. Every answer change is now snapshotted here, and the flow restores from
 * it on mount so an interrupted user resumes where they left off.
 *
 * Deliberately distinct from LOCAL_STORAGE_KEYS.ONBOARDING_ANSWERS
 * ("vaelor_onboarding_answers"), which holds the COMPLETED profile. This key
 * only ever holds unfinished work, and is cleared the moment onboarding
 * completes or is explicitly restarted — a finished user must never have a stale
 * half-filled draft resurrected.
 *
 * NOTE for callers that wipe onboarding state (App.tsx `onStart`, erase/logout/
 * delete flows, the dev bypass buttons in ProfileDrawer): remove this key too.
 * It is intentionally a literal string there rather than an import, so App.tsx
 * does not statically pull in this lazily-loaded chunk.
 */
export const ONBOARDING_DRAFT_KEY = "vaelor_onboarding_draft";

/** Bump when the draft shape changes — older drafts are discarded, never migrated. */
const ONBOARDING_DRAFT_VERSION = 1;

export const GOAL_VALUES: readonly PhysiqueGoal[] = ["Fat Loss", "Muscle Gain", "Recomp", "Athletic Performance"];
export const GENDER_VALUES = ["male", "female", "other"] as const;
export const PHYSIQUE_STYLE_VALUES = ["Lean aesthetic", "Athletic", "Muscular", "Shredded", "Balanced"] as const;
export const HEIGHT_UNIT_VALUES = ["cm", "ft"] as const;
export const WEIGHT_UNIT_VALUES = ["kg", "lbs"] as const;

interface OnboardingDraft {
  version: number;
  step: number;
  firstName: string;
  goal: PhysiqueGoal;
  gender: (typeof GENDER_VALUES)[number];
  age: number;
  height: number; // always cm
  weight: number; // in the active weightUnit
  activityLevel: WorkoutFrequency;
  bodyFatPercentage: number;
  trainingExperience: TrainingExperience;
  biggestFrustrations: string[];
  desiredPhysiqueStyle: string;
  heightUnit: (typeof HEIGHT_UNIT_VALUES)[number];
  weightUnit: (typeof WEIGHT_UNIT_VALUES)[number];
  /** Present on drafts written with canonical kg weight storage. */
  weightIsCanonicalKg?: boolean;
}

const DRAFT_DEFAULTS: OnboardingDraft = {
  version: ONBOARDING_DRAFT_VERSION,
  step: 1,
  firstName: "",
  goal: "Recomp",
  gender: "male",
  age: 28,
  height: 178,
  weight: 76,
  activityLevel: 3,
  bodyFatPercentage: 18,
  trainingExperience: "0–1 YEARS",
  biggestFrustrations: [],
  desiredPhysiqueStyle: "Lean aesthetic",
  heightUnit: "cm",
  weightUnit: "kg",
};

const pickEnum = <T extends string>(value: unknown, allowed: readonly T[], fallback: T): T =>
  typeof value === "string" && (allowed as readonly string[]).includes(value) ? (value as T) : fallback;

/**
 * Numeric bounds here are deliberately WIDER than the slider ranges: the Body
 * Fat Estimator can legitimately write values outside them (it accepts free-text
 * height/weight/age). They exist to reject corrupt/hostile data, not to re-clamp
 * valid answers.
 */
const pickNumber = (value: unknown, min: number, max: number, fallback: number): number => {
  const n = typeof value === "number" ? value : NaN;
  return Number.isFinite(n) && n >= min && n <= max ? Math.round(n) : fallback;
};

/**
 * Reads the saved draft, validating every field independently. A malformed,
 * partial, truncated, or version-mismatched draft degrades to defaults rather
 * than throwing — a corrupt draft must never be able to break onboarding.
 */
export function loadOnboardingDraft(): { draft: OnboardingDraft; resumed: boolean } {
  const fresh = { draft: DRAFT_DEFAULTS, resumed: false };
  try {
    const raw = localStorage.getItem(ONBOARDING_DRAFT_KEY);
    if (!raw) return fresh;

    const parsed: unknown = JSON.parse(raw);
    if (!parsed || typeof parsed !== "object" || Array.isArray(parsed)) return fresh;

    const d = parsed as Record<string, unknown>;
    if (d.version !== ONBOARDING_DRAFT_VERSION) return fresh;

    const draft: OnboardingDraft = {
      version: ONBOARDING_DRAFT_VERSION,
      step: pickNumber(d.step, 1, TOTAL_STEPS, DRAFT_DEFAULTS.step),
      firstName: typeof d.firstName === "string" ? d.firstName.slice(0, 60) : DRAFT_DEFAULTS.firstName,
      goal: pickEnum(d.goal, GOAL_VALUES, DRAFT_DEFAULTS.goal),
      gender: pickEnum(d.gender, GENDER_VALUES, DRAFT_DEFAULTS.gender),
      age: pickNumber(d.age, MIN_USER_AGE, MAX_USER_AGE, DRAFT_DEFAULTS.age),
      height: pickNumber(d.height, 100, 250, DRAFT_DEFAULTS.height),
      weight:
        typeof d.weight === "number" && Number.isFinite(d.weight) && d.weight >= 30 && d.weight <= 660
          ? Math.round(d.weight * 10) / 10
          : DRAFT_DEFAULTS.weight,
      activityLevel: normalizeWorkoutFrequency(d.activityLevel),
      bodyFatPercentage: pickNumber(d.bodyFatPercentage, 1, 70, DRAFT_DEFAULTS.bodyFatPercentage),
      trainingExperience: normalizeTrainingExperience(d.trainingExperience),
      biggestFrustrations: Array.isArray(d.biggestFrustrations)
        ? d.biggestFrustrations.filter((f): f is string => typeof f === "string").slice(0, 20)
        : DRAFT_DEFAULTS.biggestFrustrations,
      desiredPhysiqueStyle: pickEnum(d.desiredPhysiqueStyle, PHYSIQUE_STYLE_VALUES, DRAFT_DEFAULTS.desiredPhysiqueStyle),
      heightUnit: pickEnum(d.heightUnit, HEIGHT_UNIT_VALUES, DRAFT_DEFAULTS.heightUnit),
      weightUnit: pickEnum(d.weightUnit, WEIGHT_UNIT_VALUES, DRAFT_DEFAULTS.weightUnit),
      weightIsCanonicalKg: d.weightIsCanonicalKg === true,
    };

    // A draft that never got past the (mandatory) name step carries no user work,
    // so it isn't announced as a resume even though restoring it is harmless.
    return { draft, resumed: draft.step > 1 || draft.firstName.trim().length > 0 };
  } catch {
    return fresh;
  }
}

/** Removes the in-progress draft. Safe to call unconditionally. */
export function clearOnboardingDraft(): void {
  try {
    localStorage.removeItem(ONBOARDING_DRAFT_KEY);
  } catch {
    // Non-fatal: storage unavailable (Safari private mode / disabled cookies).
  }
}

// ── Body Fat Estimator validation ───────────────────────────────────────────
// One ruleset, used by BOTH the on-blur pass and the Calculate pass. They used
// to disagree: blur only checked per-field emptiness/positivity ("Field cannot
// be empty." / "Must be a positive number."), while Calculate additionally
// enforced the relational rules — so a user could fill every field, see zero
// errors, and only discover "Waist must be larger than neck" on submit.

type EstimatorField = "age" | "height" | "weight" | "waist" | "neck" | "hip";

const ESTIMATOR_FIELD_LABELS: Record<EstimatorField, string> = {
  age: "age",
  height: "height",
  weight: "weight",
  waist: "waist circumference",
  neck: "neck circumference",
  hip: "hip circumference",
};

const WAIST_VS_NECK_MESSAGE = "Waist must be larger than neck.";
const WAIST_HIP_VS_NECK_MESSAGE = "Waist + hip must be larger than neck.";

const invalidFieldMessage = (field: EstimatorField) => `Please enter a valid ${ESTIMATOR_FIELD_LABELS[field]}.`;

type EstimatorValues = Record<EstimatorField, string>;

/**
 * Full estimator validation: per-field presence/positivity plus the cross-field
 * relational rules the Navy formula requires.
 *
 * The relational checks compare the RAW entered values. Waist/neck/hip are always
 * captured in the same unit, and the cm→in normalization applied before the
 * formula is a single positive scale factor — so `waist <= neck` in cm is exactly
 * equivalent to `waistIn <= neckIn`. Relational rules only fire once every field
 * they involve is individually valid, so an empty field never produces a
 * confusing "waist must be larger than neck" on top of its own error.
 */
export function validateEstimator(
  values: EstimatorValues,
  gender: string,
  heightUnit: "cm" | "ft" = "cm",
  weightUnit: "kg" | "lbs" = "kg"
): Record<string, string> {
  const errors: Record<string, string> = {};

  const fields: EstimatorField[] = ["age", "height", "weight", "waist", "neck"];
  if (gender === "female") fields.push("hip");

  for (const field of fields) {
    const parsed = parseFloat(values[field]);
    if (values[field].trim() === "" || isNaN(parsed) || parsed <= 0) {
      errors[field] = invalidFieldMessage(field);
    }
  }

  const parsedEstAge = parseFloat(values.age);
  if (!errors.age) {
    if (parsedEstAge < MIN_USER_AGE) {
      errors.age = UNDER_18_MESSAGE;
    } else if (parsedEstAge > MAX_USER_AGE) {
      errors.age = `Age must be between ${MIN_USER_AGE} and ${MAX_USER_AGE} years.`;
    }
  }

  const parsedHeight = parseFloat(values.height);
  if (!errors.height) {
    const minH = heightUnit === "ft" ? 39.4 : 100;
    const maxH = heightUnit === "ft" ? 98.4 : 250;
    if (parsedHeight < minH || parsedHeight > maxH) {
      errors.height = `Height must be between ${minH} and ${maxH} ${heightUnit === "ft" ? "inches" : "cm"}.`;
    }
  }

  const parsedWeight = parseFloat(values.weight);
  if (!errors.weight) {
    const minW = weightUnit === "lbs" ? 66 : 30;
    const maxW = weightUnit === "lbs" ? 660 : 300;
    if (parsedWeight < minW || parsedWeight > maxW) {
      errors.weight = `Weight must be between ${minW} and ${maxW} ${weightUnit}.`;
    }
  }

  const waist = parseFloat(values.waist);
  const neck = parseFloat(values.neck);
  const hip = parseFloat(values.hip);

  const minCirc = heightUnit === "ft" ? 8 : 20;
  const maxCirc = heightUnit === "ft" ? 100 : 250;
  const minNeck = heightUnit === "ft" ? 6 : 15;
  const maxNeck = heightUnit === "ft" ? 32 : 80;
  const circUnit = heightUnit === "ft" ? "inches" : "cm";

  if (!errors.waist && (waist < minCirc || waist > maxCirc)) {
    errors.waist = `Waist must be between ${minCirc} and ${maxCirc} ${circUnit}.`;
  }
  if (!errors.neck && (neck < minNeck || neck > maxNeck)) {
    errors.neck = `Neck must be between ${minNeck} and ${maxNeck} ${circUnit}.`;
  }
  if (gender === "female" && !errors.hip && (hip < minCirc || hip > maxCirc)) {
    errors.hip = `Hip must be between ${minCirc} and ${maxCirc} ${circUnit}.`;
  }

  if (gender === "female") {
    if (!errors.waist && !errors.neck && !errors.hip && waist + hip <= neck) {
      errors.hip = WAIST_HIP_VS_NECK_MESSAGE;
    }
  } else {
    if (!errors.waist && !errors.neck && waist <= neck) {
      errors.waist = WAIST_VS_NECK_MESSAGE;
    }
  }

  return errors;
}

/** Gender-aware physique style descriptions aligned with Step 7 body-fat brackets. */
export function getPhysiqueStyleOptions(gender: string) {
  const isFemale = gender === "female";
  return [
    {
      style: "Lean aesthetic",
      desc: isFemale
        ? "Clean and visible lines, toned definition (e.g., 16-20% body fat)"
        : "Clean and visible lines, model-like definition (e.g., 8-11% body fat)",
    },
    {
      style: "Athletic",
      desc: isFemale
        ? "Strong, functional, and fit appearance (e.g., 21-24% body fat)"
        : "Strong, functional, and fit appearance (e.g., 11-14% body fat)",
    },
    {
      style: "Muscular",
      desc: isFemale
        ? "Significant muscle size and strength focus (e.g., 22-26% body fat)"
        : "Significant muscle size and strength focus (e.g., 13-16% body fat)",
    },
    {
      style: "Shredded",
      desc: isFemale
        ? "Very low body fat, highly defined appearance (e.g., 14-18% body fat)"
        : "Extremely low body fat, highly defined appearance",
    },
    {
      style: "Balanced",
      desc: "Healthy mixture of strength, tone, and long-term wellness",
    },
  ];
}

interface OnboardingFlowProps {
  onComplete: (answers: OnboardingAnswers) => void;
  onBackToWelcome: () => void;
}

export default function OnboardingFlow({ onComplete, onBackToWelcome }: OnboardingFlowProps) {
  // Read the saved draft exactly once, before any state is seeded. Falls back to
  // defaults when there is nothing saved or the saved payload is unusable.
  const [restored] = useState(loadOnboardingDraft);

  const [step, setStep] = useState(restored.draft.step);
  const [direction, setDirection] = useState<number | string>(1); // numeric for steps, string for quote transitions
  const [showQuotePage, setShowQuotePage] = useState(false);
  const [showResumeNotice, setShowResumeNotice] = useState(restored.resumed);

  // Onboarding answers state
  const [goal, setGoal] = useState<PhysiqueGoal>(restored.draft.goal);
  const [gender, setGender] = useState<"male" | "female" | "other">(restored.draft.gender);
  const [age, setAge] = useState<number>(restored.draft.age);
  const [height, setHeight] = useState<number>(restored.draft.height); // always canonical cm
  const [weight, setWeight] = useState<number>(() => {
    if (!restored.draft.weightIsCanonicalKg && restored.draft.weightUnit === "lbs") {
      return Math.round((restored.draft.weight / LBS_PER_KG) * 10) / 10;
    }
    return restored.draft.weight;
  }); // always canonical kg
  const [activityLevel, setActivityLevel] = useState<WorkoutFrequency>(restored.draft.activityLevel);
  const [bodyFatPercentage, setBodyFatPercentage] = useState<number>(restored.draft.bodyFatPercentage);
  const [trainingExperience, setTrainingExperience] = useState<TrainingExperience>(restored.draft.trainingExperience);
  const [biggestFrustrations, setBiggestFrustrations] = useState<string[]>(restored.draft.biggestFrustrations);
  const [desiredPhysiqueStyle, setDesiredPhysiqueStyle] = useState<string>(restored.draft.desiredPhysiqueStyle);
  const [firstName, setFirstName] = useState<string>(restored.draft.firstName);

  // Unit system helpers. Declared alongside the other answers (rather than
  // further down) because the draft-persistence effect below reads them.
  const [heightUnit, setHeightUnit] = useState<"cm" | "ft">(restored.draft.heightUnit);
  const [weightUnit, setWeightUnit] = useState<"kg" | "lbs">(restored.draft.weightUnit);

  const quoteTimerRef = useRef<number | null>(null);
  const confirmTimerRef = useRef<number | null>(null);
  useEffect(() => {
    return () => {
      if (quoteTimerRef.current !== null) window.clearTimeout(quoteTimerRef.current);
      if (confirmTimerRef.current !== null) window.clearTimeout(confirmTimerRef.current);
    };
  }, []);

  // Persist every answer + the current step as the user advances, so an
  // interrupted session (force-quit, OS kill, phone call) resumes instead of
  // losing everything. safeSetItem never throws — a quota/private-mode failure
  // degrades to "not resumable", it does not break the funnel.
  useEffect(() => {
    const draft: OnboardingDraft = {
      version: ONBOARDING_DRAFT_VERSION,
      step,
      firstName,
      goal,
      gender,
      age,
      height,
      weight,
      activityLevel,
      bodyFatPercentage,
      trainingExperience,
      biggestFrustrations,
      desiredPhysiqueStyle,
      heightUnit,
      weightUnit,
      weightIsCanonicalKg: true,
    };
    safeSetItem(ONBOARDING_DRAFT_KEY, JSON.stringify(draft));
  }, [
    step, firstName, goal, gender, age, height, weight, activityLevel,
    bodyFatPercentage, trainingExperience, biggestFrustrations,
    desiredPhysiqueStyle, heightUnit, weightUnit,
  ]);

  // The resume confirmation is informational only — it self-dismisses.
  useEffect(() => {
    if (!showResumeNotice) return;
    const timer = setTimeout(() => setShowResumeNotice(false), 5000);
    return () => clearTimeout(timer);
  }, [showResumeNotice]);

  // Body Fat Estimator States
  const [showEstimator, setShowEstimator] = useState<boolean>(false);
  const [showConfirmation, setShowConfirmation] = useState<boolean>(false);
  const [estWaist, setEstWaist] = useState<string>("");
  const [estNeck, setEstNeck] = useState<string>("");
  const [estHip, setEstHip] = useState<string>("");
  const [estHeight, setEstHeight] = useState<string>("");
  const [estWeight, setEstWeight] = useState<string>("");
  const [estAge, setEstAge] = useState<string>("");
  const [errors, setErrors] = useState<Record<string, string>>({});
  const [touched, setTouched] = useState<Record<string, boolean>>({});

  // Close estimator via Android Back or Escape key
  useBackHandler(showEstimator, () => setShowEstimator(false));
  useEffect(() => {
    if (!showEstimator) return;
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === "Escape") setShowEstimator(false);
    };
    window.addEventListener("keydown", onKeyDown);
    return () => window.removeEventListener("keydown", onKeyDown);
  }, [showEstimator]);

  const openEstimator = () => {
    // Height in parent state is always canonical cm
    const initialHeightStr = heightUnit === "ft"
      ? (height / 2.54).toFixed(1)
      : height.toString();

    // Weight in parent state is always canonical kg; convert for display only
    const initialWeightStr = weightUnit === "lbs"
      ? (Math.round(weight * LBS_PER_KG * 10) / 10).toString()
      : weight.toString();

    // Age in parent state is in years
    const initialAgeStr = age.toString();

    setEstHeight(initialHeightStr);
    setEstWeight(initialWeightStr);
    setEstAge(initialAgeStr);
    
    // Clear other estimator states
    setEstWaist("");
    setEstNeck("");
    setEstHip("");
    setErrors({});
    setTouched({});
    
    setShowEstimator(true);
  };

  /** Current estimator inputs, with one field optionally overridden (blur handler). */
  const collectEstimatorValues = (override?: Partial<EstimatorValues>): EstimatorValues => ({
    age: estAge,
    height: estHeight,
    weight: estWeight,
    waist: estWaist,
    neck: estNeck,
    hip: estHip,
    ...override,
  });

  const handleBlur = (field: EstimatorField, value: string) => {
    // Runs the SAME ruleset Calculate runs — including the relational checks —
    // so a violation surfaces as the user fills the form, not only on submit.
    const nextErrors = validateEstimator(collectEstimatorValues({ [field]: value }), gender, heightUnit, weightUnit);

    setTouched(prev => {
      const next = { ...prev, [field]: true };
      // A relational error is attributed to waist/hip, which may not be the field
      // just blurred. Reveal it anyway — otherwise the message stays invisible
      // until submit, which is the exact bug this replaces.
      if (nextErrors.waist === WAIST_VS_NECK_MESSAGE) next.waist = true;
      if (nextErrors.hip === WAIST_HIP_VS_NECK_MESSAGE) next.hip = true;
      return next;
    });

    // Replace wholesale: nextErrors is derived from the current values, so no
    // stale entry can survive. Display is still gated on `touched`.
    setErrors(nextErrors);
  };

  const calculateBodyFat = () => {
    const parsedWaist = parseFloat(estWaist);
    const parsedNeck = parseFloat(estNeck);
    const parsedHeight = parseFloat(estHeight);
    const parsedWeight = parseFloat(estWeight);
    const parsedAge = parseFloat(estAge);
    const parsedHip = gender === "female" ? parseFloat(estHip) : 0;

    const newErrors = validateEstimator(collectEstimatorValues(), gender, heightUnit, weightUnit);

    if (Object.keys(newErrors).length > 0 || !Number.isFinite(parsedAge) || Math.round(parsedAge) < MIN_USER_AGE) {
      if (!newErrors.age && (!Number.isFinite(parsedAge) || Math.round(parsedAge) < MIN_USER_AGE)) {
        newErrors.age = UNDER_18_MESSAGE;
      }
      setErrors(newErrors);
      const allTouched: Record<string, boolean> = {
        waist: true,
        neck: true,
        height: true,
        weight: true,
        age: true,
      };
      if (gender === "female") allTouched.hip = true;
      setTouched(allTouched);
      return;
    }

    setErrors({});

    // The U.S. Navy (Hodgdon-Beckett) coefficients below are calibrated for INCH
    // measurements, so normalize every circumference to inches. In "ft" mode the user
    // already enters inches; in "cm" mode we convert cm → inches (× 0.393701).
    // (Previously these were converted to cm and fed straight into the inch-calibrated
    // formula, which systematically overestimated body fat by ~6 percentage points.)
    const CM_TO_IN = 0.393701;
    let wIn = parsedWaist;
    let nIn = parsedNeck;
    let hIn = parsedHeight;
    let hipIn = parsedHip;

    if (heightUnit === "cm") {
      wIn = parsedWaist * CM_TO_IN;
      nIn = parsedNeck * CM_TO_IN;
      hIn = parsedHeight * CM_TO_IN;
      hipIn = parsedHip * CM_TO_IN;
    }

    // Relational rules (waist > neck, and waist + hip > neck for female) are
    // enforced by validateEstimator above — the same pass the blur handler runs —
    // so by this point the formula's domain is guaranteed valid.

    // Navy formula BFP estimation via canonical bioCalculators helper
    const result = calculateNavyBodyFat({
      gender,
      waistInches: wIn,
      neckInches: nIn,
      heightInches: hIn,
      hipInches: gender === "female" ? hipIn : undefined,
    });

    if (!result.isValid || result.bodyFatPercentage === null) {
      setErrors(prev => {
        if (result.errorReason === 'WAIST_LESS_THAN_OR_EQUAL_NECK') {
          return { ...prev, waist: WAIST_VS_NECK_MESSAGE };
        }
        if (result.errorReason === 'FEMALE_CIRCUMFERENCE_INVALID') {
          return { ...prev, hip: WAIST_HIP_VS_NECK_MESSAGE };
        }
        return { ...prev, waist: "Please enter valid measurements." };
      });
      return;
    }

    const finalBFP = result.bodyFatPercentage;

    // Success! Update parent states
    setBodyFatPercentage(finalBFP);
    setAge(Math.round(parsedAge));
    
    if (heightUnit === "ft") {
      setHeight(Math.round(parsedHeight * 2.54)); // stored profile height is always cm
    } else {
      setHeight(Math.round(parsedHeight));
    }

    const nextWeightKg = weightUnit === "lbs"
      ? Math.round((parsedWeight / LBS_PER_KG) * 10) / 10
      : Math.round(parsedWeight * 10) / 10;
    setWeight(Math.min(300, Math.max(30, nextWeightKg)));

    // Show confirmation overlay, close modal
    setShowEstimator(false);
    setShowConfirmation(true);
    if (confirmTimerRef.current !== null) window.clearTimeout(confirmTimerRef.current);
    confirmTimerRef.current = window.setTimeout(() => {
      confirmTimerRef.current = null;
      setShowConfirmation(false);
    }, 1500);
  };

  const finishQuote = () => {
    if (quoteTimerRef.current !== null) {
      window.clearTimeout(quoteTimerRef.current);
      quoteTimerRef.current = null;
    }
    setDirection("quote-exit");
    setShowQuotePage(false);
    setStep((prev) => Math.min(TOTAL_STEPS, prev + 1));
  };

  // Handle steps navigation
  const nextStep = () => {
    if (showQuotePage) return;

    // Prevent skipping step 1 if firstName is empty
    if (step === 1 && !firstName.trim()) {
      return;
    }

    // Hard 18+ gate (India DPDP Act / adults-only health tracking)
    if (step === 4 && age < MIN_USER_AGE) {
      return;
    }

    if (step < TOTAL_STEPS) {
      setDirection('quote-enter');
      setShowQuotePage(true);
      if (quoteTimerRef.current !== null) window.clearTimeout(quoteTimerRef.current);
      quoteTimerRef.current = window.setTimeout(finishQuote, 800);
    } else {
      if (age < MIN_USER_AGE) {
        setDirection(-1);
        setStep(4);
        return;
      }
      // Complete! Height is always canonical cm; weight is always canonical kg.
      const answers: OnboardingAnswers = {
        firstName: firstName.trim(),
        goal,
        gender,
        age,
        height: Math.round(height),
        weight: Math.round(weight * 10) / 10,
        activityLevel,
        bodyFatPercentage,
        trainingExperience,
        biggestFrustrations,
        desiredPhysiqueStyle,
        weightUnit,
        heightUnit,
      };
      // The draft has served its purpose — drop it BEFORE handing off, so a
      // completed user can never have half-finished answers resurrected on a
      // later visit to /onboarding.
      clearOnboardingDraft();
      onComplete(answers);
    }
  };

  const prevStep = () => {
    if (showQuotePage) return;
    if (step > 1) {
      setDirection(-1);
      setStep(prev => prev - 1);
    } else {
      onBackToWelcome();
    }
  };

  // Classify body fat based on gender (standard clinical brackets)
  const getBodyFatStatus = (bf: number, gen: string) => {
    if (gen === "male") {
      if (bf < 6) return { label: "Extremely Low", color: "text-[var(--text-tertiary)]", desc: "Potentially unhealthy" };
      if (bf <= 12) return { label: "Shredded (Elite)", color: "text-[var(--text-primary)]", desc: "Highly defined, visible abs" };
      if (bf <= 16) return { label: "Lean (Athletic)", color: "text-[var(--text-secondary)]", desc: "Athletic with clean lines" };
      if (bf <= 21) return { label: "Average (Healthy)", color: "text-[var(--text-tertiary)]", desc: "Smooth definition, healthy" };
      if (bf <= 28) return { label: "Above Average", color: "text-[var(--text-tertiary)]", desc: "Soft structure" };
      return { label: "High", color: "text-[var(--text-disabled)]", desc: "Focus on fat reduction" };
    } else {
      // female / other
      if (bf < 14) return { label: "Extremely Low", color: "text-[var(--text-tertiary)]", desc: "Potentially unhealthy" };
      if (bf <= 20) return { label: "Shredded (Elite)", color: "text-[var(--text-primary)]", desc: "Highly defined, athletic" };
      if (bf <= 24) return { label: "Lean (Athletic)", color: "text-[var(--text-secondary)]", desc: "Toned with visible definition" };
      if (bf <= 30) return { label: "Average (Healthy)", color: "text-[var(--text-tertiary)]", desc: "Healthy and fit appearance" };
      if (bf <= 35) return { label: "Above Average", color: "text-[var(--text-tertiary)]", desc: "Softer appearance" };
      return { label: "High", color: "text-[var(--text-disabled)]", desc: "Focus on fat reduction" };
    }
  };

  const bfStatus = getBodyFatStatus(bodyFatPercentage, gender);

  const slideVariants = {
    enter: (dir: number | string) => {
      if (dir === 'quote-exit') return { opacity: 0, scale: 0.95, y: -20 };
      return { x: (dir as number) > 0 ? 100 : -100, opacity: 0, y: 0, scale: 1 };
    },
    center: {
      x: 0,
      y: 0,
      opacity: 1,
      scale: 1,
    },
    exit: (dir: number | string) => {
      if (dir === 'quote-exit') return { opacity: 0, scale: 1, x: 0, y: 0 };
      return { x: (dir as number) > 0 ? -100 : 100, opacity: 0, y: 0, scale: 1 };
    },
  };

  const getMotivatingQuote = () => {
    switch (step) {
      case 1:
        // Name step — quote fires after entering name, before goal
        return firstName.trim()
          ? `Every elite result starts with a decision, ${firstName.trim()}. This is yours.`
          : 'Every elite result starts with a single decision. This is yours.';
      case 2:
        // Goal
        return goal === 'Fat Loss' ? 'Reveal the architecture underneath.' :
               goal === 'Muscle Gain' ? 'Construct your biological armor.' :
               goal === 'Recomp' ? 'Transform through precision balance.' :
               goal === 'Athletic Performance' ? 'Function dictates form. Optimize performance.' :
               'Symmetry and proportion are earned, not given.';
      case 3:
        // Gender
        return 'Biology is the starting point, not the destination.';
      case 4:
        // Age
        return age < 30 ? 'Youth provides the fire. Discipline forged the weapon.' :
               age < 50 ? 'Experience is the ultimate multiplier for mechanical effort.' :
               'True physiological resilience scales with time and wisdom.';
      case 5:
        // Height
        return 'Every frame has an optimal proportion waiting to be unlocked.';
      case 6:
        // Weight
        return 'Mass is just raw material waiting for instructions.';
      case 7:
        // Body Fat
        return bodyFatPercentage > 20 ? 'Adipose tissue is just stored energy waiting to be burned.' :
               'Refining the details separates good from elite.';
      case 8: {
        // Workout Frequency
        const normalizedDays = normalizeWorkoutFrequency(activityLevel);
        return normalizedDays <= 2 ? 'Every great transformation begins with a single movement.' :
               normalizedDays <= 4 ? 'Consistency is the invisible bridge to mastery.' :
               'Elite output requires elite recovery.';
      }
      case 9:
        // Training Experience
        return trainingExperience === '0–1 YEARS' ? 'The steepest gains are always first. Every rep from here compounds.' :
               trainingExperience === '1–2 YEARS' ? 'The foundation is built. Now we engineer the precision layer.' :
               trainingExperience === '2–3 YEARS' ? 'Advanced progress demands advanced inputs. Precision separates plateaus from peaks.' :
               'At this level, marginal refinements produce non-marginal results.';
      case 10:
        // Frustrations
        return biggestFrustrations.length > 0 ? 'Bottlenecks are just data points. We will engineer the solution.' : 'Identify the obstacle, so we can destroy it.';
      case 11:
        // Physique Style — final step before completion
        return 'A clear vision accelerates biological adaptation.';
      default:
        return 'Trust the process. Execute the plan.';
    }
  };

  return (
    <div id="onboarding-flow-container" className={`flex flex-col h-full ${BACKGROUND.canvas} ${LAYOUT.screenGutter} py-8 relative overflow-hidden font-sans select-none`}>

      {/* Dynamic Subtle Progress Header */}
      <div className="flex items-center justify-between mb-8 z-10">
        <button
          type="button"
          onClick={prevStep}
          aria-label="Back"
          className={`min-w-[44px] min-h-[44px] flex items-center justify-center ${RADIUS.md} bg-[var(--sandbox-chip-bg)] border border-[var(--border-default)] text-[var(--text-tertiary)] active:scale-95 transition-transform hover:border-[var(--border-strong)]`}
        >
          <ChevronLeft className="w-4 h-4" />
        </button>
        <span className={`text-xs font-sans tracking-[0.2em] ${TEXT.disabled}`}>
          STEP {step} OF {TOTAL_STEPS}
        </span>
        <div className={`w-16 h-[2px] bg-[var(--surface-default)] ${RADIUS.full} relative overflow-hidden`}>
          <div
            className="h-full bg-[var(--text-primary)] transition-all duration-300 ease-out"
            style={{ width: `${(step / TOTAL_STEPS) * 100}%` }}
          />
        </div>
      </div>

      {/* Resume confirmation — shown only when a saved draft was actually restored,
          so the user understands why they didn't land on step 1. Self-dismisses. */}
      {showResumeNotice && (
        <div className={`-mt-6 mb-6 z-10 flex items-center justify-center gap-1.5 text-xs ${TEXT.tertiary} font-sans`}>
          <Check className="w-3 h-3 shrink-0" />
          <span>Resumed where you left off.</span>
        </div>
      )}

      {/* Main Form Sliding Container */}
      <div className="flex-1 flex flex-col relative z-10 overflow-y-auto no-scrollbar pb-16 pt-2">
        <AnimatePresence initial={false} custom={direction} mode="wait">
          <motion.div
            key={step}
            custom={direction}
            variants={slideVariants}
            initial="enter"
            animate="center"
            exit="exit"
            transition={{ duration: 0.35, ease: [0.16, 1, 0.3, 1] }}
            className="flex flex-col min-h-full justify-start pb-8"
          >
            
            {/* STEP 2: TARGET GOAL */}
            {step === 2 && (
              <div id="step-goal" className="flex flex-col space-y-6">
                <div className="space-y-2 mb-6">
                  <span className="text-[5rem] sm:text-[6rem] leading-none mb-4 font-heading font-black text-[var(--text-primary)] block opacity-10 tracking-tighter">02</span>
                  <h2 className="text-[1.35rem] leading-tight sm:text-[1.75rem] font-bold font-heading text-[var(--text-primary)] tracking-tight">
                    {firstName.trim() ? `What's your primary goal, ${firstName.trim()}?` : 'What is your primary physique goal?'}
                  </h2>
                  <p className="text-xs text-[var(--text-tertiary)] leading-relaxed">Helps us define the core focus of your nutrition and training strategy.</p>
                </div>
                <div className="grid grid-cols-1 gap-3">
                  {([
                    { name: "Fat Loss", sub: "Burn fat while keeping muscle", context: "Calorie Deficit focus" },
                    { name: "Muscle Gain", sub: "Build clean, lean muscle size", context: "Calorie Surplus focus" },
                    { name: "Recomp", sub: "Burn fat and build muscle simultaneously", context: "Maintenance focus" },
                    { name: "Athletic Performance", sub: "Build strength, speed, and endurance", context: "Performance focus" }
                  ] as const).map((g) => (
                    <button
                      key={g.name}
                      onClick={() => setGoal(g.name)}
                      className={`flex justify-between items-center p-4 ${RADIUS.md} border text-left transition-all duration-200 active:scale-[0.99] ${
                        goal === g.name
                          ? "bg-[var(--sandbox-header-bg-hover)] border-[var(--sandbox-header-bg)] text-[var(--sandbox-header-ink)]"
                          : "bg-[var(--sandbox-chip-bg)] border-[var(--border-default)] text-[var(--sandbox-chip-text)] hover:border-[var(--border-strong)]"
                      }`}
                    >
                      <div className="space-y-0.5">
                        <span className="text-xs font-semibold tracking-wider">{g.name}</span>
                        <p className={`text-xs ${goal === g.name ? "text-[var(--sandbox-header-ink-muted)]" : "text-[var(--text-tertiary)]"}`}>{g.sub}</p>
                      </div>
                      <span className={`text-xs font-sans tracking-widest uppercase px-2 py-0.5 ${RADIUS.full} ${
                        goal === g.name ? "bg-[var(--sandbox-ink-tint)] text-[var(--sandbox-header-ink)]" : "bg-[var(--surface-hover)] text-[var(--text-tertiary)]"
                      }`}>
                        {g.context}
                      </span>
                    </button>
                  ))}
                </div>
              </div>
            )}

            {/* STEP 3: GENDER */}
            {step === 3 && (
              <div id="step-gender" className="flex flex-col space-y-6">
                <div className="space-y-2 mb-6">
                  <span className="text-[5rem] sm:text-[6rem] leading-none mb-4 font-heading font-black text-[var(--text-primary)] block opacity-10 tracking-tighter">03</span>
                  <h2 className="text-[1.35rem] leading-tight sm:text-[1.75rem] font-bold font-heading text-[var(--text-primary)] tracking-tight">What is your biological gender?</h2>
                  <p className="text-xs text-[var(--text-tertiary)] leading-relaxed">Required to solve BMR variations and hormonal starting models.</p>
                </div>
                <div className="grid grid-cols-3 gap-3">
                  {([
                    { id: "male", label: "Male" },
                    { id: "female", label: "Female" },
                    { id: "other", label: "Other" }
                  ] as const).map((g) => (
                     <button
                      key={g.id}
                      onClick={() => setGender(g.id)}
                      className={`flex flex-col items-center justify-center py-6 ${RADIUS.md} border transition-all duration-200 active:scale-[0.98] ${
                        gender === g.id
                          ? "bg-[var(--sandbox-header-bg-hover)] border-[var(--sandbox-header-bg)] text-[var(--sandbox-header-ink)]"
                          : "bg-[var(--sandbox-chip-bg)] border-[var(--border-default)] text-[var(--text-tertiary)] hover:border-[var(--border-strong)]"
                      }`}
                    >
                      <span className="text-xs font-semibold uppercase tracking-widest">{g.label}</span>
                    </button>
                  ))}
                </div>
                <div className={`p-4 ${RADIUS.md} bg-[var(--surface-default)] border border-[var(--border-hairline)] flex gap-3 text-xs text-[var(--text-tertiary)] leading-relaxed`}>
                  <HelpCircle className="w-4 h-4 text-[var(--text-tertiary)] shrink-0 mt-0.5" />
                  <span>Vaelor respects identity. Biological gender is used purely to compute standard population metabolic rate equations (Mifflin-St Jeor).</span>
                </div>
              </div>
            )}

            {/* STEP 4: AGE */}
            {step === 4 && (
              <div id="step-age" className="flex flex-col space-y-6">
                <div className="space-y-2 mb-6">
                  <span className="text-[5rem] sm:text-[6rem] leading-none mb-4 font-heading font-black text-[var(--text-primary)] block opacity-10 tracking-tighter">04</span>
                  <h2 className="text-[1.35rem] leading-tight sm:text-[1.75rem] font-bold font-heading text-[var(--text-primary)] tracking-tight">What is your current age?</h2>
                  <p className="text-xs text-[var(--text-tertiary)] leading-relaxed">Adjusts cellular energy kinetics and potential natural recovery ceilings.</p>
                </div>
                
                <div className="flex flex-col items-center justify-center py-8 gap-5">
                  <div className="flex items-baseline gap-2">
                    <span className={NUMERIC.hero}>{age}</span>
                    <span className={NUMERIC.unit}>years</span>
                  </div>
                  <div className="w-full px-4">
                    <input
                      type="range"
                      min={MIN_USER_AGE}
                      max={MAX_USER_AGE}
                      value={Math.min(MAX_USER_AGE, Math.max(MIN_USER_AGE, age))}
                      onChange={(e) => setAge(Math.max(MIN_USER_AGE, parseInt(e.target.value, 10)))}
                      className={`w-full bg-[var(--surface-default)] ${RADIUS.sm} appearance-none h-1.5 focus:outline-none`}
                      style={{ accentColor: "var(--slider-accent)" }}
                      aria-label="Age in years"
                    />
                    <div className={`flex justify-between text-xs font-sans ${TEXT.disabled} mt-2 tabular-nums`}>
                      <span>{MIN_USER_AGE}</span>
                      <span>45</span>
                      <span>70</span>
                      <span>{MAX_USER_AGE}</span>
                    </div>
                  </div>
                  <div className="flex items-center gap-2">
                    <NumericInput
                      min={MIN_USER_AGE}
                      max={MAX_USER_AGE}
                      value={age}
                      onChange={(val) => {
                        if (typeof val === "number") setAge(val);
                      }}
                      aria-label="Enter age in years"
                      className={`w-24 text-center ${SURFACE.default} border ${BORDER.default} ${RADIUS.md} px-3 py-2 text-sm font-semibold ${TEXT.primary} tabular-nums outline-none focus:border-[var(--focus-border)]`}
                    />
                    <span className={`text-xs ${TEXT.tertiary}`}>years</span>
                  </div>
                  <div
                    role="note"
                    className={`mt-6 w-full p-3.5 ${RADIUS.md} border ${
                      age < MIN_USER_AGE
                        ? `${COLOR.danger.border} ${COLOR.danger.tint} ${COLOR.danger.text}`
                        : `${BORDER.hairline} bg-[var(--surface-default)] ${TEXT.tertiary}`
                    } text-xs leading-relaxed text-center`}
                  >
                    {UNDER_18_MESSAGE}
                  </div>
                </div>
              </div>
            )}

            {/* STEP 5: HEIGHT */}
            {step === 5 && (
              <div id="step-height" className="flex flex-col space-y-6">
                <div className="space-y-2 mb-6">
                  <span className="text-[5rem] sm:text-[6rem] leading-none mb-4 font-heading font-black text-[var(--text-primary)] block opacity-10 tracking-tighter">05</span>
                  <h2 className="text-[1.35rem] leading-tight sm:text-[1.75rem] font-bold font-heading text-[var(--text-primary)] tracking-tight">What is your current height?</h2>
                  <p className="text-xs text-[var(--text-tertiary)] leading-relaxed">Vital metric to calculate skeletal leverage scaling and FFMI potential.</p>
                </div>

                <div className={`flex items-center justify-between bg-[var(--sandbox-chip-bg)] p-1.5 ${RADIUS.md} w-fit mx-auto border border-[var(--border-default)]`}>
                  <button
                    onClick={() => {
                      setHeightUnit("cm");
                      // Standard equivalent if was ft
                    }}
                    className={`text-xs tracking-wider uppercase px-3 py-1.5 ${RADIUS.sm} font-sans transition-all ${
                      heightUnit === "cm" ? "bg-[var(--sandbox-header-bg)] border border-[var(--border-hairline)] text-[var(--sandbox-header-ink)]" : "text-[var(--text-disabled)] hover:text-[var(--text-secondary)]"
                    }`}
                  >
                    Metric (cm)
                  </button>
                  <button
                    onClick={() => {
                      setHeightUnit("ft");
                    }}
                    className={`text-xs tracking-wider uppercase px-3 py-1.5 ${RADIUS.sm} font-sans transition-all ${
                      heightUnit === "ft" ? "bg-[var(--sandbox-header-bg)] border border-[var(--border-hairline)] text-[var(--sandbox-header-ink)]" : "text-[var(--text-disabled)] hover:text-[var(--text-secondary)]"
                    }`}
                  >
                    Imperial (ft/in)
                  </button>
                </div>

                <div className="flex flex-col items-center justify-center py-6 gap-5">
                  <div className="flex items-baseline gap-1">
                    {heightUnit === "cm" ? (
                      <>
                        <span className={NUMERIC.hero}>{height}</span>
                        <span className={NUMERIC.unit}>cm</span>
                      </>
                    ) : (
                      <span className={NUMERIC.hero}>{cmToFtIn(height)}</span>
                    )}
                  </div>

                  <div className="w-full px-4">
                    <input
                      type="range"
                      min="135"
                      max="215"
                      value={Math.min(215, Math.max(135, height))}
                      onChange={(e) => setHeight(parseInt(e.target.value, 10))}
                      className={`w-full bg-[var(--surface-default)] ${RADIUS.sm} appearance-none h-1.5 focus:outline-none`}
                      style={{ accentColor: "var(--slider-accent)" }}
                      aria-label="Height"
                    />
                    <div className={`flex justify-between text-xs font-sans ${TEXT.disabled} mt-2 tabular-nums`}>
                      <span>{heightUnit === "ft" ? cmToFtIn(135) : "135 cm"}</span>
                      <span>{heightUnit === "ft" ? cmToFtIn(175) : "175 cm"}</span>
                      <span>{heightUnit === "ft" ? cmToFtIn(215) : "215 cm"}</span>
                    </div>
                  </div>

                  <div className="flex items-center gap-2">
                    <NumericInput
                      allowDecimals={heightUnit === "ft"}
                      min={heightUnit === "ft" ? 39.4 : 100}
                      max={heightUnit === "ft" ? 98.4 : 250}
                      value={heightUnit === "ft" ? Math.round((height / 2.54) * 10) / 10 : height}
                      onChange={(val) => {
                        if (typeof val !== "number") return;
                        setHeight(heightUnit === "ft" ? Math.round(val * 2.54) : Math.round(val));
                      }}
                      aria-label={heightUnit === "ft" ? "Enter height in inches" : "Enter height in cm"}
                      className={`w-24 text-center ${SURFACE.default} border ${BORDER.default} ${RADIUS.md} px-3 py-2 text-sm font-semibold ${TEXT.primary} tabular-nums outline-none focus:border-[var(--focus-border)]`}
                    />
                    <span className={`text-xs ${TEXT.tertiary}`}>{heightUnit === "ft" ? "inches" : "cm"}</span>
                  </div>
                </div>
              </div>
            )}

            {/* STEP 6: WEIGHT */}
            {step === 6 && (
              <div id="step-weight" className="flex flex-col space-y-6">
                <div className="space-y-2 mb-6">
                  <span className="text-[5rem] sm:text-[6rem] leading-none mb-4 font-heading font-black text-[var(--text-primary)] block opacity-10 tracking-tighter">06</span>
                  <h2 className="text-[1.35rem] leading-tight sm:text-[1.75rem] font-bold font-heading text-[var(--text-primary)] tracking-tight">What is your current body weight?</h2>
                  <p className="text-xs text-[var(--text-tertiary)] leading-relaxed">Core variable adjusting daily cell energy load requirements.</p>
                </div>

                <div className={`flex items-center justify-between bg-[var(--sandbox-chip-bg)] p-1.5 ${RADIUS.md} w-fit mx-auto border border-[var(--border-default)]`}>
                  <button
                    type="button"
                    onClick={() => setWeightUnit("kg")}
                    className={`text-xs tracking-wider uppercase px-3 py-1.5 ${RADIUS.sm} font-sans transition-all ${
                      weightUnit === "kg" ? "bg-[var(--sandbox-header-bg)] border border-[var(--border-hairline)] text-[var(--sandbox-header-ink)]" : "text-[var(--text-disabled)] hover:text-[var(--text-secondary)]"
                    }`}
                  >
                    Kg
                  </button>
                  <button
                    type="button"
                    onClick={() => setWeightUnit("lbs")}
                    className={`text-xs tracking-wider uppercase px-3 py-1.5 ${RADIUS.sm} font-sans transition-all ${
                      weightUnit === "lbs" ? "bg-[var(--sandbox-header-bg)] border border-[var(--border-hairline)] text-[var(--sandbox-header-ink)]" : "text-[var(--text-disabled)] hover:text-[var(--text-secondary)]"
                    }`}
                  >
                    Lbs
                  </button>
                </div>

                <div className="flex flex-col items-center justify-center py-6 gap-5">
                  <div className="flex items-baseline gap-1">
                    <span className={NUMERIC.hero}>
                      {weightUnit === "lbs"
                        ? (Math.round(weight * LBS_PER_KG * 10) / 10).toFixed(1)
                        : (Math.round(weight * 10) / 10).toFixed(1)}
                    </span>
                    <span className={NUMERIC.unit}>{weightUnit}</span>
                  </div>

                  <div className="w-full px-4">
                    <input
                      type="range"
                      min="40"
                      max="150"
                      step="0.5"
                      value={Math.min(150, Math.max(40, weight))}
                      onChange={(e) => setWeight(parseFloat(e.target.value))}
                      className={`w-full bg-[var(--surface-default)] ${RADIUS.sm} appearance-none h-1.5 focus:outline-none`}
                      style={{ accentColor: "var(--slider-accent)" }}
                      aria-label={`Body weight in ${weightUnit}`}
                    />
                    <div className={`flex justify-between text-xs font-sans ${TEXT.disabled} mt-2 tabular-nums`}>
                      <span>{weightUnit === "kg" ? "40 kg" : `${Math.round(40 * LBS_PER_KG)} lbs`}</span>
                      <span>{weightUnit === "kg" ? "95 kg" : `${Math.round(95 * LBS_PER_KG)} lbs`}</span>
                      <span>{weightUnit === "kg" ? "150 kg" : `${Math.round(150 * LBS_PER_KG)} lbs`}</span>
                    </div>
                  </div>

                  <div className="flex items-center gap-2">
                    <NumericInput
                      allowDecimals
                      min={weightUnit === "lbs" ? 66 : 30}
                      max={weightUnit === "lbs" ? 660 : 300}
                      value={
                        weightUnit === "lbs"
                          ? Math.round(weight * LBS_PER_KG * 10) / 10
                          : Math.round(weight * 10) / 10
                      }
                      onChange={(val) => {
                        if (typeof val !== "number") return;
                        const nextKg = weightUnit === "lbs" ? val / LBS_PER_KG : val;
                        setWeight(Math.round(nextKg * 10) / 10);
                      }}
                      aria-label={`Enter weight in ${weightUnit}`}
                      className={`w-24 text-center ${SURFACE.default} border ${BORDER.default} ${RADIUS.md} px-3 py-2 text-sm font-semibold ${TEXT.primary} tabular-nums outline-none focus:border-[var(--focus-border)]`}
                    />
                    <span className={`text-xs ${TEXT.tertiary}`}>{weightUnit}</span>
                  </div>
                </div>
              </div>
            )}

            {/* STEP 7: ESTIMATED BODY FAT % */}
            {step === 7 && (
              <div id="step-body-fat" className="flex flex-col space-y-6">
                <div className="space-y-2 mb-6">
                  <span className="text-[5rem] sm:text-[6rem] leading-none mb-4 font-heading font-black text-[var(--text-primary)] block opacity-10 tracking-tighter">07</span>
                  <h2 className="text-[1.35rem] leading-tight sm:text-[1.75rem] font-bold font-heading text-[var(--text-primary)] tracking-tight">What is your estimated body fat percentage?</h2>
                  <p className="text-xs text-[var(--text-tertiary)] leading-relaxed">This helps us accurately calculate your lean muscle mass and calorie targets.</p>
                </div>

                <div className="flex flex-col items-center justify-center py-4">
                  <div className={`${NUMERIC.hero} mb-1`}>
                    {bodyFatPercentage}%
                  </div>
                  <div className={`text-xs font-sans uppercase tracking-widest ${bfStatus.color} font-medium mb-1`}>
                    {bfStatus.label}
                  </div>
                  <div className={`${TYPE.body.secondary} tracking-wide mb-6`}>
                    {bfStatus.desc}
                  </div>

                  <div className="w-full px-4">
                    <input
                      type="range"
                      min="5"
                      max="45"
                      value={Math.min(45, Math.max(5, bodyFatPercentage))}
                      onChange={(e) => setBodyFatPercentage(parseInt(e.target.value, 10))}
                      className={`w-full bg-[var(--surface-default)] ${RADIUS.sm} appearance-none h-1.5 focus:outline-none`}
                      style={{ accentColor: "var(--slider-accent)" }}
                      aria-label="Body fat percentage"
                    />
                    <div className={`flex justify-between text-xs font-sans ${TEXT.disabled} mt-2 tabular-nums`}>
                      <span>5%</span>
                      <span>25%</span>
                      <span>45%</span>
                    </div>
                  </div>

                  <div className="flex items-center gap-2 mt-4">
                    <NumericInput
                      min={5}
                      max={45}
                      value={bodyFatPercentage}
                      onChange={(val) => {
                        if (typeof val === "number") setBodyFatPercentage(val);
                      }}
                      aria-label="Enter body fat percentage"
                      className={`w-20 text-center ${SURFACE.default} border ${BORDER.default} ${RADIUS.md} px-3 py-2 text-sm font-semibold ${TEXT.primary} tabular-nums outline-none focus:border-[var(--focus-border)]`}
                    />
                    <span className={`text-xs ${TEXT.tertiary}`}>%</span>
                  </div>

                  <div className="mt-6 flex flex-col items-center space-y-1.5 text-center">
                    <span className="text-xs text-[var(--text-tertiary)] font-sans">Not sure about your body fat percentage?</span>
                    <button
                      type="button"
                      onClick={openEstimator}
                      className={`${button("secondary", "sm")} uppercase tracking-[0.06em]`}
                    >
                      Measure Instead
                    </button>
                  </div>
                </div>

                {/* Gender-aware plain body-fat presets */}
                <div className="grid grid-cols-4 gap-2 mt-2">
                  {(gender === "female" ? [16, 22, 28, 36] : [8, 15, 22, 32]).map((val) => (
                    <button
                      type="button"
                      key={val}
                      onClick={() => setBodyFatPercentage(val)}
                      className={`py-3 ${RADIUS.sm} border text-center font-sans text-xs tabular-nums transition-all ${
                        bodyFatPercentage === val
                          ? "bg-[var(--sandbox-header-bg)] border-[var(--border-strong)] text-[var(--sandbox-header-ink)] font-semibold"
                          : "bg-[var(--surface-default)] border-[var(--border-default)] text-[var(--text-disabled)] hover:border-[var(--border-strong)]"
                      }`}
                    >
                      {val}%
                    </button>
                  ))}
                </div>
              </div>
            )}

            {/* STEP 8: ACTIVITY LEVEL */}
            {step === 8 && (() => {
              const canonicalDays = normalizeWorkoutFrequency(activityLevel);
              return (
                <div id="step-activity" className="flex flex-col space-y-6">
                  <div className="space-y-2 mb-6">
                    <span className="text-[5rem] sm:text-[6rem] leading-none mb-4 font-heading font-black text-[var(--text-primary)] block opacity-10 tracking-tighter">08</span>
                    <h2 className="text-[1.35rem] leading-tight sm:text-[1.75rem] font-bold font-heading text-[var(--text-primary)] tracking-tight">How many days per week do you train?</h2>
                    <p className="text-xs text-[var(--text-tertiary)] leading-relaxed">Helps us calculate your daily energy expenditure.</p>
                  </div>

                  <div className="flex flex-col items-center justify-center py-10">
                    <div className="flex items-baseline gap-1.5 mb-2">
                      <span className={NUMERIC.hero}>{canonicalDays}</span>
                      <span className={NUMERIC.unit}>DAYS/WEEK</span>
                    </div>
                    <div className={`${TYPE.body.secondary} tracking-wide mb-6 text-center`}>
                      {CADENCE_CAPTIONS[canonicalDays]}
                    </div>
                    <div className="w-full px-4">
                      <input
                        type="range"
                        min="0"
                        max="7"
                        step="1"
                        value={canonicalDays}
                        onChange={(e) => setActivityLevel(parseInt(e.target.value, 10) as WorkoutFrequencyDays)}
                        className={`w-full bg-[var(--surface-default)] ${RADIUS.sm} appearance-none h-1.5 focus:outline-none cursor-pointer`}
                        style={{ accentColor: "var(--slider-accent)" }}
                        aria-label="Workout frequency in days per week"
                        aria-valuemin={0}
                        aria-valuemax={7}
                        aria-valuenow={canonicalDays}
                        aria-valuetext={`${canonicalDays} DAYS/WEEK`}
                      />
                      <div className={`flex justify-between text-xs font-sans ${TEXT.disabled} mt-2`}>
                        <span>0</span>
                        <span>1</span>
                        <span>2</span>
                        <span>3</span>
                        <span>4</span>
                        <span>5</span>
                        <span>6</span>
                        <span>7</span>
                      </div>
                    </div>
                  </div>
                </div>
              );
            })()}

            {/* STEP 9: TRAINING CALIBER */}
            {step === 9 && (
              <div id="step-experience" className="flex flex-col space-y-6">
                <div className="space-y-2 mb-6">
                  <span className="text-[5rem] sm:text-[6rem] leading-none mb-4 font-heading font-black text-[var(--text-primary)] block opacity-10 tracking-tighter">09</span>
                  <h2 className="text-[1.35rem] leading-tight sm:text-[1.75rem] font-bold font-heading text-[var(--text-primary)] tracking-tight">How would you describe your current training experience?</h2>
                  <p className="text-xs text-[var(--text-tertiary)] leading-relaxed">Helps us scale your program perfectly to your current experience level.</p>
                </div>
                <div className="grid grid-cols-2 gap-3">
                  {([
                    { id: "0–1 YEARS", label: "0–1 YEARS", sub: "Novice", cap: "Ready for rapid initial progress" },
                    { id: "1–2 YEARS", label: "1–2 YEARS", sub: "Intermediate", cap: "Focused on consistent development" },
                    { id: "2–3 YEARS", label: "2–3 YEARS", sub: "Advanced", cap: "Requires advanced training methods" },
                    { id: "3+ YEARS", label: "3+ YEARS", sub: "Elite", cap: "Pushing biological limits" },
                  ] as { id: TrainingExperience; label: string; sub: string; cap: string }[]).map((exp) => (
                    <button
                      key={exp.id}
                      onClick={() => setTrainingExperience(exp.id)}
                      className={`flex flex-col items-center justify-between p-4 py-5 ${RADIUS.md} border text-center transition-all duration-200 min-h-[120px] active:scale-[0.98] ${
                        trainingExperience === exp.id
                          ? "bg-[var(--sandbox-header-bg-hover)] border-[var(--sandbox-header-bg)] text-[var(--sandbox-header-ink)]"
                          : "bg-[var(--sandbox-chip-bg)] border-[var(--border-default)] text-[var(--text-tertiary)] hover:border-[var(--border-strong)]"
                      }`}
                    >
                      <div className="flex flex-col items-center w-full">
                        <span className="text-xs font-semibold tracking-wider uppercase">{exp.label}</span>
                        <span className={`text-xs font-sans block mt-1 ${trainingExperience === exp.id ? "text-[var(--sandbox-header-ink-muted)]" : "text-[var(--text-tertiary)]"}`}>
                          {exp.sub}
                        </span>
                      </div>
                      <p className={`text-xs leading-relaxed block ${trainingExperience === exp.id ? "text-[var(--sandbox-header-ink-muted)]" : "text-[var(--text-tertiary)]"}`}>
                        {exp.cap}
                      </p>
                    </button>
                  ))}
                </div>
              </div>
            )}

            {/* STEP 10: BIGGEST FRUSTRATION */}
            {step === 10 && (
              <div id="step-frustration" className="flex flex-col space-y-6">
                <div className="space-y-2 mb-6">
                  <span className="text-[5rem] sm:text-[6rem] leading-none mb-4 font-heading font-black text-[var(--text-primary)] block opacity-10 tracking-tighter">10</span>
                  <h2 className="text-[1.35rem] leading-tight sm:text-[1.75rem] font-bold font-heading text-[var(--text-primary)] tracking-tight">Which challenge slows your progress the most?</h2>
                  <p className="text-xs text-[var(--text-tertiary)] leading-relaxed">Select all that apply to help us build your plan precisely.</p>
                </div>
                <div className="grid grid-cols-1 gap-2">
                  {[
                    "Skinny fat (Lack muscle tone despite low weight)",
                    "Strength plateau (Unable to lift heavier weights)",
                    "Poor recovery (Feeling constantly exhausted)",
                    "Inconsistent progress (Results keep fluctuating)",
                    "Confused about nutrition (Uncertain what to eat)",
                    "Cannot gain muscle (Hard to build size)",
                    "Cannot lose fat (Stubborn fat won't drop)"
                  ].map((frust) => {
                    const value = frust.split(" (")[0];
                    const isSelected = biggestFrustrations.includes(value);
                    return (
                      <button
                        key={frust}
                        onClick={() => {
                          if (isSelected) {
                            setBiggestFrustrations(biggestFrustrations.filter(f => f !== value));
                          } else {
                            setBiggestFrustrations([...biggestFrustrations, value]);
                          }
                        }}
                        className={`flex justify-between items-center p-3.5 ${RADIUS.md} border text-left transition-all duration-150 active:scale-[0.99] ${
                          isSelected
                            ? "bg-[var(--sandbox-header-bg-hover)] border-[var(--sandbox-header-bg)] text-[var(--sandbox-header-ink)] font-medium"
                            : "bg-[var(--sandbox-chip-bg)] border-[var(--border-default)] text-[var(--text-tertiary)] hover:border-[var(--border-strong)]"
                        }`}
                      >
                        <span className="text-xs">{frust}</span>
                        {isSelected && <Check className="w-4 h-4 text-[var(--sandbox-header-ink)] shrink-0 ml-2" />}
                      </button>
                    );
                  })}
                </div>
              </div>
            )}

            {/* STEP 11: PHYSIQUE STYLE */}
            {step === 11 && (
              <div id="step-style" className="flex flex-col space-y-6">
                <div className="space-y-2 mb-6">
                  <span className="text-[5rem] sm:text-[6rem] leading-none mb-4 font-heading font-black text-[var(--text-primary)] block opacity-10 tracking-tighter">11</span>
                  <h2 className="text-[1.35rem] leading-tight sm:text-[1.75rem] font-bold font-heading text-[var(--text-primary)] tracking-tight">Which physique style best matches your ideal body?</h2>
                  <p className="text-xs text-[var(--text-tertiary)] leading-relaxed">Helps us understand your specific aesthetic preferences and target proportions.</p>
                </div>
                <div className="grid grid-cols-1 gap-2.5">
                  {getPhysiqueStyleOptions(gender).map((item) => (
                    <button
                      key={item.style}
                      onClick={() => setDesiredPhysiqueStyle(item.style)}
                      className={`flex flex-col text-left p-4 ${RADIUS.md} border transition-all duration-150 active:scale-[0.99] ${
                        desiredPhysiqueStyle === item.style
                          ? "bg-[var(--sandbox-header-bg-hover)] border-[var(--sandbox-header-bg)] text-[var(--sandbox-header-ink)] font-semibold"
                          : "bg-[var(--sandbox-chip-bg)] border-[var(--border-default)] text-[var(--sandbox-chip-text)] hover:border-[var(--border-strong)]"
                      }`}
                    >
                      <span className="text-xs tracking-wide">{item.style}</span>
                      <span className={`text-xs mt-0.5 ${desiredPhysiqueStyle === item.style ? "text-[var(--sandbox-header-ink-muted)]" : "text-[var(--text-tertiary)]"}`}>
                        {item.desc}
                      </span>
                    </button>
                  ))}
                </div>
              </div>
            )}

            {/* STEP 1: NAME */}
            {step === 1 && (
              <div id="step-name" className="flex flex-col space-y-6">
                <div className="space-y-2 mb-6">
                  <span className="text-[5rem] sm:text-[6rem] leading-none mb-4 font-heading font-black text-[var(--text-primary)] block opacity-10 tracking-tighter">01</span>
                  <h2 className="text-[1.35rem] leading-tight sm:text-[1.75rem] font-bold font-heading text-[var(--text-primary)] tracking-tight">What should we call you?</h2>
                  <p className="text-xs text-[var(--text-tertiary)] leading-relaxed">We'll build your profile around you from the start.</p>
                </div>
                <div className="flex flex-col mb-4">
                  <input
                    type="text"
                    value={firstName}
                    onChange={(e) => setFirstName(e.target.value)}
                    placeholder="Enter your first name"
                    className={`w-full bg-[var(--surface-default)] border border-[var(--border-default)] ${RADIUS.md} px-5 py-4 text-[var(--text-primary)] text-sm focus:outline-none focus:border-[var(--focus-border)] focus:bg-[var(--surface-hover)] transition-all font-sans`}
                    autoComplete="given-name"
                    required
                  />
                  {step === 1 && !firstName.trim() && (
                    <p className={`${TYPE.body.secondary} mt-2 pl-1`}>Enter your name to continue.</p>
                  )}
                </div>
              </div>
            )}

          </motion.div>
        </AnimatePresence>
      </div>

      {/* Persistent Bottom Action Trigger Bar */}
      <div className="mt-8 z-10 flex flex-col space-y-4">
        <button
          id="btn-next-step"
          onClick={nextStep}
          disabled={(step === 1 && !firstName.trim()) || (step === 4 && age < MIN_USER_AGE)}
          className={`w-full ${button("primary", "lg")} tracking-[0.08em] uppercase text-xs gap-2`}
        >
          <span>{step === TOTAL_STEPS ? "Generate My Profile" : "Continue"}</span>
          <ChevronRight className="w-4 h-4" />
        </button>

        <div className={`flex justify-center gap-1.5 items-center text-xs font-sans ${TEXT.disabled}`}>
          <Sparkles className="w-3.5 h-3.5" />
          <span>Biological constants mapped mathematically</span>
        </div>
      </div>

      {/* Full Screen Quote Overlay */}
      <AnimatePresence>
        {showQuotePage && (
          <motion.div
            key="quote-overlay"
            initial={{ opacity: 0 }}
            animate={{ opacity: 1 }}
            exit={{ opacity: 0 }}
            transition={{ duration: 0.2, ease: "easeOut" }}
            onClick={finishQuote}
            role="button"
            tabIndex={0}
            aria-label="Skip quote"
            onKeyDown={(e) => {
              if (e.key === "Enter" || e.key === " ") finishQuote();
            }}
            className={`absolute inset-0 ${BACKGROUND.canvas} z-50 flex flex-col items-center justify-center p-8 cursor-pointer`}
          >
            <motion.div className="text-center w-full max-w-sm">
              <h2 className="text-2xl sm:text-3xl font-bold font-heading text-[var(--text-primary)] tracking-tight leading-snug">
                {getMotivatingQuote()}
              </h2>
              <p className={`${TYPE.body.secondary} mt-4`}>Tap to skip</p>
            </motion.div>
          </motion.div>
        )}
      </AnimatePresence>

      {/* Body Fat Estimator Modal */}
      <AnimatePresence>
        {showEstimator && (
          <motion.div
            key="estimator-modal"
            role="dialog"
            aria-modal="true"
            aria-labelledby="bf-estimator-title"
            initial={{ opacity: 0 }}
            animate={{ opacity: 1 }}
            exit={{ opacity: 0 }}
            transition={{ duration: 0.2, ease: "easeOut" }}
            onClick={() => setShowEstimator(false)}
            className={`fixed inset-0 ${BACKDROP.scrim} backdrop-blur-sm z-50 flex items-center justify-center p-4`}
          >
            <motion.div
              initial={{ scale: 0.96, y: 12, opacity: 0 }}
              animate={{ scale: 1, y: 0, opacity: 1 }}
              exit={{ scale: 0.96, y: 12, opacity: 0 }}
              transition={{ duration: 0.2, ease: "easeOut" }}
              onClick={(e) => e.stopPropagation()}
              className={`${BACKGROUND.surface} border ${BORDER.strong} ${RADIUS.lg} w-full max-w-md overflow-hidden flex flex-col max-h-[90vh] ${ELEVATION.raised}`}
            >
              {/* Header */}
              <div className={`flex items-center justify-between p-4 border-b ${BORDER.default} ${BACKGROUND.surface}`}>
                <h3 id="bf-estimator-title" className={`text-sm font-bold tracking-[0.12em] uppercase ${TEXT.primary} font-heading`}>
                  Body Fat Estimator
                </h3>
                <button
                  type="button"
                  onClick={() => setShowEstimator(false)}
                  aria-label="Close body fat estimator"
                  className={`min-w-[44px] min-h-[44px] flex items-center justify-center -mr-2 ${RADIUS.sm} border ${BORDER.default} hover:border-[var(--border-strong)] ${TEXT.tertiary} hover:text-[var(--text-primary)] transition-colors`}
                >
                  <X className="w-4 h-4" />
                </button>
              </div>

              {/* Scrollable Form Body */}
              <div className={`flex-1 overflow-y-auto p-6 space-y-5 no-scrollbar ${BACKGROUND.surface} ${TEXT.primary}`}>
                {/* Age */}
                <div className="space-y-1.5">
                  <label htmlFor="est-age" className={`${TYPE.label} block`}>
                    Age
                  </label>
                  <NumericInput
                    id="est-age"
                    min={0}
                    max={MAX_USER_AGE}
                    value={estAge.trim() === "" ? "" : Number(estAge)}
                    onChange={(val) => setEstAge(val === "" ? "" : String(val))}
                    onBlur={(e) => handleBlur("age", e.target.value)}
                    className={`w-full bg-[var(--bg-surface)] border border-[var(--border-strong)] ${RADIUS.md} px-4 py-3 text-[var(--text-primary)] text-sm tabular-nums focus:outline-none focus:border-[var(--focus-border)] transition-all font-sans`}
                    placeholder="Enter age (e.g. 28)"
                  />
                  {(touched.age && errors.age) ? (
                    <span className={`text-xs ${COLOR.danger.text} font-sans tracking-wide block`}>
                      {errors.age}
                    </span>
                  ) : (
                    estAge.trim() !== "" && !isNaN(parseFloat(estAge)) && parseFloat(estAge) < MIN_USER_AGE && (
                      <span role="alert" className={`text-xs ${COLOR.danger.text} font-sans tracking-wide block`}>
                        {UNDER_18_MESSAGE}
                      </span>
                    )
                  )}
                </div>

                {/* Height */}
                <div className="space-y-1.5">
                  <label htmlFor="est-height" className={`${TYPE.label} block`}>
                    Height ({heightUnit === "ft" ? "in" : "cm"})
                  </label>
                  <NumericInput
                    id="est-height"
                    allowDecimals
                    min={0}
                    max={heightUnit === "ft" ? 98.4 : 250}
                    value={estHeight.trim() === "" ? "" : Number(estHeight)}
                    onChange={(val) => setEstHeight(val === "" ? "" : String(val))}
                    onBlur={(e) => handleBlur("height", e.target.value)}
                    className={`w-full bg-[var(--bg-surface)] border border-[var(--border-strong)] ${RADIUS.md} px-4 py-3 text-[var(--text-primary)] text-sm tabular-nums focus:outline-none focus:border-[var(--focus-border)] transition-all font-sans`}
                    placeholder={heightUnit === "ft" ? "Enter height in inches (e.g. 70)" : "Enter height in cm (e.g. 178)"}
                  />
                  {touched.height && errors.height && (
                    <span className={`text-xs ${COLOR.danger.text} font-sans tracking-wide block`}>
                      {errors.height}
                    </span>
                  )}
                </div>

                {/* Weight */}
                <div className="space-y-1.5">
                  <label htmlFor="est-weight" className={`${TYPE.label} block`}>
                    Weight ({weightUnit})
                  </label>
                  <NumericInput
                    id="est-weight"
                    allowDecimals
                    min={0}
                    max={weightUnit === "lbs" ? 660 : 300}
                    value={estWeight.trim() === "" ? "" : Number(estWeight)}
                    onChange={(val) => setEstWeight(val === "" ? "" : String(val))}
                    onBlur={(e) => handleBlur("weight", e.target.value)}
                    className={`w-full bg-[var(--bg-surface)] border border-[var(--border-strong)] ${RADIUS.md} px-4 py-3 text-[var(--text-primary)] text-sm tabular-nums focus:outline-none focus:border-[var(--focus-border)] transition-all font-sans`}
                    placeholder={`Enter weight in ${weightUnit}`}
                  />
                  {touched.weight && errors.weight && (
                    <span className={`text-xs ${COLOR.danger.text} font-sans tracking-wide block`}>
                      {errors.weight}
                    </span>
                  )}
                </div>

                {/* Waist Circumference */}
                <div className="space-y-1.5">
                  <label htmlFor="est-waist" className={`${TYPE.label} block`}>
                    Waist Circumference ({heightUnit === "ft" ? "in" : "cm"})
                  </label>
                  <NumericInput
                    id="est-waist"
                    allowDecimals
                    min={0}
                    max={heightUnit === "ft" ? 100 : 250}
                    value={estWaist.trim() === "" ? "" : Number(estWaist)}
                    onChange={(val) => setEstWaist(val === "" ? "" : String(val))}
                    onBlur={(e) => handleBlur("waist", e.target.value)}
                    className={`w-full bg-[var(--bg-surface)] border border-[var(--border-strong)] ${RADIUS.md} px-4 py-3 text-[var(--text-primary)] text-sm tabular-nums focus:outline-none focus:border-[var(--focus-border)] transition-all font-sans`}
                    placeholder={heightUnit === "ft" ? "Enter waist in inches" : "Enter waist in cm"}
                  />
                  {touched.waist && errors.waist && (
                    <span className={`text-xs ${COLOR.danger.text} font-sans tracking-wide block`}>
                      {errors.waist}
                    </span>
                  )}
                </div>

                {/* Neck Circumference */}
                <div className="space-y-1.5">
                  <label htmlFor="est-neck" className={`${TYPE.label} block`}>
                    Neck Circumference ({heightUnit === "ft" ? "in" : "cm"})
                  </label>
                  <NumericInput
                    id="est-neck"
                    allowDecimals
                    min={0}
                    max={heightUnit === "ft" ? 32 : 80}
                    value={estNeck.trim() === "" ? "" : Number(estNeck)}
                    onChange={(val) => setEstNeck(val === "" ? "" : String(val))}
                    onBlur={(e) => handleBlur("neck", e.target.value)}
                    className={`w-full bg-[var(--bg-surface)] border border-[var(--border-strong)] ${RADIUS.md} px-4 py-3 text-[var(--text-primary)] text-sm tabular-nums focus:outline-none focus:border-[var(--focus-border)] transition-all font-sans`}
                    placeholder={heightUnit === "ft" ? "Enter neck in inches" : "Enter neck in cm"}
                  />
                  {touched.neck && errors.neck && (
                    <span className={`text-xs ${COLOR.danger.text} font-sans tracking-wide block`}>
                      {errors.neck}
                    </span>
                  )}
                </div>

                {/* Hip Circumference - FEMALE ONLY */}
                {gender === "female" && (
                  <div className="space-y-1.5">
                    <label htmlFor="est-hip" className={`${TYPE.label} block`}>
                      Hip Circumference ({heightUnit === "ft" ? "in" : "cm"})
                    </label>
                    <NumericInput
                      id="est-hip"
                      allowDecimals
                      min={0}
                      max={heightUnit === "ft" ? 100 : 250}
                      value={estHip.trim() === "" ? "" : Number(estHip)}
                      onChange={(val) => setEstHip(val === "" ? "" : String(val))}
                      onBlur={(e) => handleBlur("hip", e.target.value)}
                      className={`w-full bg-[var(--bg-surface)] border border-[var(--border-strong)] ${RADIUS.md} px-4 py-3 text-[var(--text-primary)] text-sm tabular-nums focus:outline-none focus:border-[var(--focus-border)] transition-all font-sans`}
                      placeholder={heightUnit === "ft" ? "Enter hip in inches" : "Enter hip in cm"}
                    />
                    {touched.hip && errors.hip && (
                      <span className={`text-xs ${COLOR.danger.text} font-sans tracking-wide block`}>
                        {errors.hip}
                      </span>
                    )}
                  </div>
                )}
              </div>

              {/* Action Button Footer */}
              <div className={`p-5 border-t ${BORDER.default} ${BACKGROUND.surface} flex flex-col space-y-2`}>
                <button
                  type="button"
                  onClick={calculateBodyFat}
                  className={`w-full ${button("primary", "lg")} text-xs uppercase tracking-[0.08em]`}
                >
                  Calculate
                </button>
              </div>
            </motion.div>
          </motion.div>
        )}
      </AnimatePresence>

      {/* Confirmation Popup */}
      <AnimatePresence>
        {showConfirmation && (
          <motion.div
            key="confirmation-popup"
            initial={{ opacity: 0, scale: 0.9, y: 10 }}
            animate={{ opacity: 1, scale: 1, y: 0 }}
            exit={{ opacity: 0, scale: 0.9, y: -10 }}
            transition={{ duration: 0.25, ease: "easeOut" }}
            className="fixed inset-0 flex items-center justify-center z-50 pointer-events-none"
          >
            <div className={`${BACKGROUND.surface} border ${BORDER.strong} px-8 py-6 ${RADIUS.lg} flex flex-col items-center space-y-3 ${ELEVATION.raised} pointer-events-auto`}>
              <div className={`w-10 h-10 ${RADIUS.full} border ${BORDER.strong} flex items-center justify-center`}>
                <Check className={`w-5 h-5 ${TEXT.primary}`} />
              </div>
              <span className={`text-xs font-bold tracking-[0.2em] uppercase ${TEXT.primary} font-heading text-center`}>
                Body Fat Percentage Estimated
              </span>
            </div>
          </motion.div>
        )}
      </AnimatePresence>
    </div>
  );
}
