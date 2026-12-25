import { useState } from "react";
import { OnboardingAnswers } from "../../types";
import { MAX_USER_AGE } from "../../utils/bioCalculators";
import { LBS_PER_KG, cmToFtIn } from "../../utils/formatters";
import { NumericInput } from "../NumericInput";
import { COLOR, BACKGROUND, SURFACE, BORDER, TEXT } from "../../styles/colors";
import { RADIUS, INPUT_RADIUS } from "../../styles/radii";
import { FONT, TYPE } from "../../styles/typography";
import { button } from "../../styles/buttons";

interface EditProfileMenuProps {
  onBack: () => void;
  answers: OnboardingAnswers;
  onUpdateAnswers: (updates: Partial<OnboardingAnswers>) => void;
}

export const MIN_PROFILE_AGE = 18;
export const UNDER_18_PROFILE_MESSAGE = `Vaelor is for adults 18+ only. Age must be between ${MIN_PROFILE_AGE} and ${MAX_USER_AGE} years.`;

/** Computes the height/weight patch without rounding drift for unchanged fields. */
export function buildProfileUpdatePatch(
  answers: OnboardingAnswers,
  inputs: {
    firstName: string;
    gender: OnboardingAnswers["gender"];
    age: number;
    heightCm: number;
    weightKg: number;
    heightUnit: "cm" | "ft";
    weightUnit: "kg" | "lbs";
    heightDirty: boolean;
    weightDirty: boolean;
  }
): Partial<OnboardingAnswers> {
  const patch: Partial<OnboardingAnswers> = {
    firstName: inputs.firstName.trim(),
    gender: inputs.gender,
    age: Math.round(inputs.age),
    heightUnit: inputs.heightUnit,
    weightUnit: inputs.weightUnit,
  };
  patch.height = inputs.heightDirty ? Math.round(inputs.heightCm) : answers.height;
  patch.weight = inputs.weightDirty ? Math.round(inputs.weightKg * 10) / 10 : answers.weight;
  return patch;
}

export function EditProfileMenu({ onBack, answers, onUpdateAnswers }: EditProfileMenuProps) {
  const [weightUnit, setWeightUnit] = useState<"kg" | "lbs">(
    answers.weightUnit === "lbs" ? "lbs" : "kg"
  );
  const [heightUnit, setHeightUnit] = useState<"cm" | "ft">(
    answers.heightUnit === "ft" ? "ft" : "cm"
  );
  const isLbs = weightUnit === "lbs";
  const isFt = heightUnit === "ft";

  const hasValidHeight = Number.isFinite(answers.height) && answers.height > 0;
  const initialTotalInches = hasValidHeight ? Math.round(answers.height / 2.54) : 0;

  const [firstName, setFirstName] = useState<string>(answers.firstName ?? "");
  const [gender, setGender] = useState<OnboardingAnswers["gender"]>(answers.gender ?? "male");
  const [age, setAge] = useState<number | "">(Number.isFinite(answers.age) && answers.age > 0 ? answers.age : "");
  const [heightCmInput, setHeightCmInput] = useState<number | "">(hasValidHeight ? answers.height : "");
  const [heightFeet, setHeightFeet] = useState<number | "">(hasValidHeight ? Math.floor(initialTotalInches / 12) : "");
  const [heightInches, setHeightInches] = useState<number | "">(hasValidHeight ? initialTotalInches % 12 : "");
  const [heightDirty, setHeightDirty] = useState(false);

  const hasValidWeight = Number.isFinite(answers.weight) && answers.weight > 0;
  const [weightDisplay, setWeightDisplay] = useState<number | "">(() => {
    if (!hasValidWeight) return "";
    return answers.weightUnit === "lbs"
      ? Math.round(answers.weight * LBS_PER_KG * 10) / 10
      : Math.round(answers.weight * 10) / 10;
  });
  const [weightDirty, setWeightDirty] = useState(false);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);

  const handleToggleHeightUnit = (nextUnit: "cm" | "ft") => {
    if (nextUnit === heightUnit) return;
    if (nextUnit === "ft") {
      const cm = typeof heightCmInput === "number" ? heightCmInput : answers.height;
      if (Number.isFinite(cm) && cm > 0) {
        const total = Math.round(cm / 2.54);
        setHeightFeet(Math.floor(total / 12));
        setHeightInches(total % 12);
      }
    } else {
      const ft = typeof heightFeet === "number" ? heightFeet : 0;
      const inch = typeof heightInches === "number" ? heightInches : 0;
      const total = ft * 12 + inch;
      if (heightDirty && total > 0) {
        setHeightCmInput(Math.round(total * 2.54));
      } else if (hasValidHeight) {
        setHeightCmInput(answers.height);
      }
    }
    setHeightUnit(nextUnit);
  };

  const handleToggleWeightUnit = (nextUnit: "kg" | "lbs") => {
    if (nextUnit === weightUnit) return;
    if (weightDirty && typeof weightDisplay === "number" && weightDisplay > 0) {
      const kg = weightUnit === "lbs" ? weightDisplay / LBS_PER_KG : weightDisplay;
      setWeightDisplay(
        nextUnit === "lbs"
          ? Math.round(kg * LBS_PER_KG * 10) / 10
          : Math.round(kg * 10) / 10
      );
    } else if (hasValidWeight) {
      setWeightDisplay(
        nextUnit === "lbs"
          ? Math.round(answers.weight * LBS_PER_KG * 10) / 10
          : Math.round(answers.weight * 10) / 10
      );
    }
    setWeightUnit(nextUnit);
  };

  const handleSave = () => {
    if (firstName.trim() === "") {
      setErrorMsg("First name cannot be empty.");
      return;
    }
    if (age === "" || !Number.isFinite(age)) {
      setErrorMsg("Age cannot be empty.");
      return;
    }
    if (age < MIN_PROFILE_AGE || age > MAX_USER_AGE) {
      setErrorMsg(UNDER_18_PROFILE_MESSAGE);
      return;
    }

    let nextHeightCm = answers.height;
    if (heightDirty || !hasValidHeight) {
      if (isFt) {
        if (heightFeet === "" || heightInches === "") {
          setErrorMsg("Height cannot be empty.");
          return;
        }
        nextHeightCm = Math.round((heightFeet * 12 + heightInches) * 2.54 * 10) / 10;
      } else {
        if (heightCmInput === "") {
          setErrorMsg("Height cannot be empty.");
          return;
        }
        nextHeightCm = heightCmInput;
      }
      if (!Number.isFinite(nextHeightCm) || nextHeightCm < 100 || nextHeightCm > 250) {
        setErrorMsg(
          isFt
            ? "Height must be between 3'4\" and 8'2\"."
            : "Height must be between 100 and 250 cm."
        );
        return;
      }
    }

    let nextWeightKg = answers.weight;
    if (weightDirty || !hasValidWeight) {
      if (weightDisplay === "" || !Number.isFinite(weightDisplay)) {
        setErrorMsg("Weight cannot be empty.");
        return;
      }
      nextWeightKg = isLbs
        ? Math.round((weightDisplay / LBS_PER_KG) * 10) / 10
        : Math.round(weightDisplay * 10) / 10;
      if (!Number.isFinite(nextWeightKg) || nextWeightKg < 30 || nextWeightKg > 300) {
        setErrorMsg(
          isLbs
            ? "Weight must be between 66 and 660 lbs."
            : "Weight must be between 30 and 300 kg."
        );
        return;
      }
    }

    onUpdateAnswers(
      buildProfileUpdatePatch(answers, {
        firstName,
        gender,
        age,
        heightCm: nextHeightCm,
        weightKg: nextWeightKg,
        heightUnit,
        weightUnit,
        heightDirty: heightDirty || !hasValidHeight,
        weightDirty: weightDirty || !hasValidWeight,
      })
    );
    setErrorMsg(null);
    onBack();
  };

  const isUnder18 = typeof age === "number" && age < MIN_PROFILE_AGE;
  const previewHeightCm = isFt
    ? (typeof heightFeet === "number" ? heightFeet : 0) * 12 * 2.54 + (typeof heightInches === "number" ? heightInches : 0) * 2.54
    : (typeof heightCmInput === "number" ? heightCmInput : 0);

  return (
    <div className={`flex flex-col h-full ${BACKGROUND.surface}`}>
      <div className={`p-3 border-b ${BORDER.hairline} flex items-center justify-between gap-2`}>
        <button
          type="button"
          onClick={onBack}
          className={`${button("ghost", "sm")} !h-11 px-3 text-xs`}
        >
          Cancel
        </button>
        <span className={`text-sm font-semibold ${TEXT.primary}`}>Edit Profile</span>
        <button
          type="button"
          onClick={handleSave}
          disabled={isUnder18}
          className={`${button("primary", "sm")} !h-11 px-4 text-xs`}
        >
          Save
        </button>
      </div>

      <div className="p-6 flex-grow overflow-y-auto space-y-6">
        {errorMsg && (
          <div role="alert" className={`p-3 ${RADIUS.sm} border ${COLOR.danger.border} ${COLOR.danger.tint} ${COLOR.danger.text} text-xs leading-relaxed`}>
            {errorMsg}
          </div>
        )}

        <div className="space-y-5">
          <label className="flex flex-col gap-2">
            <span className={TYPE.label}>First Name</span>
            <input
              type="text"
              value={firstName}
              onChange={(e) => setFirstName(e.target.value)}
              className={`w-full ${SURFACE.default} border ${BORDER.default} ${INPUT_RADIUS} p-3 ${TEXT.primary} text-sm focus:outline-none focus:border-[var(--focus-border)] transition-colors font-normal ${FONT.body}`}
              placeholder="e.g. Alex"
            />
          </label>

          <label className="flex flex-col gap-2">
            <span className={TYPE.label}>Age (years)</span>
            <NumericInput
              value={age}
              onChange={(val) => setAge(val)}
              className={`w-full ${SURFACE.default} border ${BORDER.default} ${INPUT_RADIUS} p-3 ${TEXT.primary} text-sm tabular-nums focus:outline-none focus:border-[var(--focus-border)] transition-colors font-normal ${FONT.body}`}
            />
            {isUnder18 && (
              <span role="alert" className={`text-xs ${COLOR.danger.text} leading-relaxed`}>
                {UNDER_18_PROFILE_MESSAGE}
              </span>
            )}
          </label>

          {/* Height + Unit Toggle */}
          <div className="flex flex-col gap-2">
            <div className="flex items-center justify-between gap-2">
              <span className={TYPE.label}>Height</span>
              <div className={`flex items-center gap-1 p-0.5 ${RADIUS.md} ${SURFACE.subtle} border ${BORDER.hairline}`}>
                {(["cm", "ft"] as const).map((u) => (
                  <button
                    key={u}
                    type="button"
                    onClick={() => handleToggleHeightUnit(u)}
                    className={`min-h-[32px] px-2.5 ${RADIUS.sm} text-xs font-semibold uppercase tracking-[0.06em] transition-colors ${
                      heightUnit === u
                        ? `${SURFACE.hover} ${TEXT.primary}`
                        : `${TEXT.disabled} hover:text-[var(--text-secondary)]`
                    }`}
                  >
                    {u === "ft" ? "ft/in" : "cm"}
                  </button>
                ))}
              </div>
            </div>
            {isFt ? (
              <div className="space-y-1.5">
                <div className="grid grid-cols-2 gap-3">
                  <label className="flex flex-col gap-1">
                    <span className={`text-xs ${TEXT.tertiary}`}>Feet</span>
                    <NumericInput
                      min={3}
                      max={8}
                      value={heightFeet}
                      onChange={(val) => {
                        setHeightFeet(val);
                        setHeightDirty(true);
                      }}
                      aria-label="Height feet"
                      className={`w-full ${SURFACE.default} border ${BORDER.default} ${INPUT_RADIUS} p-3 ${TEXT.primary} text-sm tabular-nums focus:outline-none focus:border-[var(--focus-border)] transition-colors font-normal ${FONT.body}`}
                    />
                  </label>
                  <label className="flex flex-col gap-1">
                    <span className={`text-xs ${TEXT.tertiary}`}>Inches</span>
                    <NumericInput
                      min={0}
                      max={11}
                      value={heightInches}
                      onChange={(val) => {
                        setHeightInches(val);
                        setHeightDirty(true);
                      }}
                      aria-label="Height inches"
                      className={`w-full ${SURFACE.default} border ${BORDER.default} ${INPUT_RADIUS} p-3 ${TEXT.primary} text-sm tabular-nums focus:outline-none focus:border-[var(--focus-border)] transition-colors font-normal ${FONT.body}`}
                    />
                  </label>
                </div>
                {previewHeightCm > 0 && (
                  <span className={`text-xs ${TEXT.tertiary} tabular-nums`}>
                    Display: {cmToFtIn(previewHeightCm)}
                  </span>
                )}
              </div>
            ) : (
              <NumericInput
                min={100}
                max={250}
                value={heightCmInput}
                onChange={(val) => {
                  setHeightCmInput(val);
                  setHeightDirty(true);
                }}
                aria-label="Height in cm"
                className={`w-full ${SURFACE.default} border ${BORDER.default} ${INPUT_RADIUS} p-3 ${TEXT.primary} text-sm tabular-nums focus:outline-none focus:border-[var(--focus-border)] transition-colors font-normal ${FONT.body}`}
              />
            )}
          </div>

          <label className="flex flex-col gap-2">
            <span className={TYPE.label}>Gender</span>
            <select
              value={gender}
              onChange={(e) => setGender(e.target.value as OnboardingAnswers["gender"])}
              className={`w-full ${SURFACE.default} border ${BORDER.default} ${INPUT_RADIUS} p-3 ${TEXT.primary} text-sm focus:outline-none focus:border-[var(--focus-border)] transition-colors font-normal ${FONT.body} appearance-none`}
            >
              <option value="male">Male</option>
              <option value="female">Female</option>
              <option value="other">Other</option>
            </select>
          </label>

          {/* Weight + Unit Toggle */}
          <div className="flex flex-col gap-2">
            <div className="flex items-center justify-between gap-2">
              <span className={TYPE.label}>Weight ({weightUnit})</span>
              <div className={`flex items-center gap-1 p-0.5 ${RADIUS.md} ${SURFACE.subtle} border ${BORDER.hairline}`}>
                {(["kg", "lbs"] as const).map((u) => (
                  <button
                    key={u}
                    type="button"
                    onClick={() => handleToggleWeightUnit(u)}
                    className={`min-h-[32px] px-2.5 ${RADIUS.sm} text-xs font-semibold uppercase tracking-[0.06em] transition-colors ${
                      weightUnit === u
                        ? `${SURFACE.hover} ${TEXT.primary}`
                        : `${TEXT.disabled} hover:text-[var(--text-secondary)]`
                    }`}
                  >
                    {u}
                  </button>
                ))}
              </div>
            </div>
            <NumericInput
              allowDecimals
              min={isLbs ? 66 : 30}
              max={isLbs ? 660 : 300}
              value={weightDisplay}
              onChange={(val) => {
                setWeightDisplay(val);
                setWeightDirty(true);
              }}
              aria-label={`Weight in ${weightUnit}`}
              className={`w-full ${SURFACE.default} border ${BORDER.default} ${INPUT_RADIUS} p-3 ${TEXT.primary} text-sm tabular-nums focus:outline-none focus:border-[var(--focus-border)] transition-colors font-normal ${FONT.body}`}
            />
          </div>
        </div>
      </div>
    </div>
  );
}
