import { useState } from "react";
import { OnboardingAnswers } from "../../types";
import { NumericInput } from "../NumericInput";
import { COLOR, BACKGROUND, SURFACE, BORDER, TEXT } from "../../styles/colors";
import { RADIUS, INPUT_RADIUS } from "../../styles/radii";
import { FONT, TYPE } from "../../styles/typography";

interface EditProfileMenuProps {
  onBack: () => void;
  answers: OnboardingAnswers;
  onUpdateAnswers: (updates: Partial<OnboardingAnswers>) => void;
}

export function EditProfileMenu({ onBack, answers, onUpdateAnswers }: EditProfileMenuProps) {
  const isLbs = answers.weightUnit === "lbs";
  const isFt = answers.heightUnit === "ft";

  // Initial display height: if ft, convert cm to inches. Otherwise keep cm.
  const displayHeight = isFt ? Math.round(answers.height / 2.54) : answers.height;
  // Initial display weight: if lbs, convert kg to lbs. Otherwise keep kg.
  const displayWeight = isLbs ? Math.round(answers.weight * 2.20462 * 10) / 10 : answers.weight;

  const [formData, setFormData] = useState<Partial<OnboardingAnswers>>({
    firstName: answers.firstName || "",
    age: answers.age || 25,
    height: displayHeight || 175,
    gender: answers.gender || "male",
    weight: displayWeight || 75,
    targetTimeline: answers.targetTimeline || "12 Weeks",
  });

  const [errorMsg, setErrorMsg] = useState<string | null>(null);

  const handleChange = (field: keyof OnboardingAnswers, value: any) => {
    setFormData(prev => ({ ...prev, [field]: value }));
  };

  const handleSave = () => {
    if (!formData.firstName || formData.firstName.trim() === "") {
      setErrorMsg("First name cannot be empty.");
      return;
    }
    if (formData.age === undefined || formData.age === null || String(formData.age).trim() === "") {
      setErrorMsg("Age cannot be empty.");
      return;
    }
    if (formData.height === undefined || formData.height === null || String(formData.height).trim() === "") {
      setErrorMsg("Height cannot be empty.");
      return;
    }
    if (formData.weight === undefined || formData.weight === null || String(formData.weight).trim() === "") {
      setErrorMsg("Weight cannot be empty.");
      return;
    }

    const ageNum = Number(formData.age);
    const heightDisplayNum = Number(formData.height);
    const weightDisplayNum = Number(formData.weight);

    if (isNaN(ageNum) || ageNum < 13 || ageNum > 100) {
      setErrorMsg("Age must be between 13 and 100 years.");
      return;
    }

    // Convert displays back to metric (cm / kg) for saving
    let heightCm = heightDisplayNum;
    if (isFt) {
      heightCm = Math.round(heightDisplayNum * 2.54 * 10) / 10;
    }

    let weightKg = weightDisplayNum;
    if (isLbs) {
      weightKg = Math.round((weightDisplayNum / 2.20462) * 10) / 10;
    }

    if (isNaN(heightCm) || heightCm < 100 || heightCm > 250) {
      if (isFt) {
        setErrorMsg("Height must be between 39.4 and 98.4 inches.");
      } else {
        setErrorMsg("Height must be between 100 and 250 cm.");
      }
      return;
    }

    if (isNaN(weightKg) || weightKg < 30 || weightKg > 300) {
      if (isLbs) {
        setErrorMsg("Weight must be between 66 and 660 lbs.");
      } else {
        setErrorMsg("Weight must be between 30 and 300 kg.");
      }
      return;
    }

    onUpdateAnswers({
      firstName: formData.firstName.trim(),
      gender: formData.gender,
      targetTimeline: formData.targetTimeline,
      age: Math.round(ageNum),
      height: Math.round(heightCm),
      weight: Math.round(weightKg * 10) / 10,
    });
    setErrorMsg(null);
    onBack();
  };

  return (
    <div className={`flex flex-col h-full ${BACKGROUND.surface}`}>
      <div className={`p-4 border-b ${BORDER.hairline} flex items-center justify-between`}>
        <button onClick={onBack} className={`text-xs flex items-center gap-1 ${TEXT.secondary} hover:${TEXT.primary} transition-colors`}>
          <svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2"><path d="M19 12H5M12 19l-7-7 7-7"/></svg>
          Cancel
        </button>
        <span className={`text-sm font-semibold ${TEXT.primary}`}>Edit Profile</span>
        <button onClick={handleSave} className={`text-xs font-semibold ${COLOR.success.text} hover:text-[var(--color-success-hover)] transition-colors`}>
          Save
        </button>
      </div>

      {errorMsg && (
        <div className={`mx-6 mt-4 p-3 ${COLOR.danger.tint} border ${COLOR.danger.border} ${RADIUS.md} text-xs ${COLOR.danger.text} font-sans`}>
          {errorMsg}
        </div>
      )}

      <div className="p-6 flex flex-col gap-6 overflow-y-auto hidden-scrollbar flex-grow">
        <div className="space-y-5">
          <label className="flex flex-col gap-2">
            <span className={TYPE.label}>First Name</span>
            <input 
              type="text" 
              value={formData.firstName} 
              onChange={(e) => handleChange("firstName", e.target.value)}
              className={`w-full ${SURFACE.default} border ${BORDER.default} ${INPUT_RADIUS} p-3 ${TEXT.primary} text-sm focus:outline-none focus:border-[var(--focus-border)] transition-colors font-normal ${FONT.body}`}
              placeholder="e.g. Kaiser"
            />
          </label>

          <div className="grid grid-cols-2 gap-4">
            <label className="flex flex-col gap-2">
              <span className={TYPE.label}>Age (years)</span>
              <NumericInput 
                value={formData.age === undefined ? "" : formData.age} 
                onChange={(val) => handleChange("age", val)}
                className={`w-full ${SURFACE.default} border ${BORDER.default} ${INPUT_RADIUS} p-3 ${TEXT.primary} text-sm focus:outline-none focus:border-[var(--focus-border)] transition-colors font-normal ${FONT.body}`}
              />
            </label>
            <label className="flex flex-col gap-2">
              <span className={TYPE.label}>
                Height ({isFt ? "inches" : "cm"})
              </span>
              <NumericInput 
                allowDecimals={isFt}
                value={formData.height === undefined ? "" : formData.height} 
                onChange={(val) => handleChange("height", val)}
                className={`w-full ${SURFACE.default} border ${BORDER.default} ${INPUT_RADIUS} p-3 ${TEXT.primary} text-sm focus:outline-none focus:border-[var(--focus-border)] transition-colors font-normal ${FONT.body}`}
              />
            </label>
          </div>

          <label className="flex flex-col gap-2">
            <span className={TYPE.label}>Gender</span>
            <select 
              value={formData.gender} 
              onChange={(e) => handleChange("gender", e.target.value)}
              className={`w-full ${SURFACE.default} border ${BORDER.default} ${INPUT_RADIUS} p-3 ${TEXT.primary} text-sm focus:outline-none focus:border-[var(--focus-border)] transition-colors font-normal ${FONT.body} appearance-none`}
            >
              <option value="male">Male</option>
              <option value="female">Female</option>
              <option value="other">Other</option>
            </select>
          </label>

          <label className="flex flex-col gap-2">
            <span className={TYPE.label}>
              Weight ({isLbs ? "lbs" : "kg"})
            </span>
            <NumericInput 
              allowDecimals={true}
              value={formData.weight === undefined ? "" : formData.weight} 
              onChange={(val) => handleChange("weight", val)}
              className={`w-full ${SURFACE.default} border ${BORDER.default} ${INPUT_RADIUS} p-3 ${TEXT.primary} text-sm focus:outline-none focus:border-[var(--focus-border)] transition-colors font-normal ${FONT.body}`}
            />
          </label>

          <label className="flex flex-col gap-2">
            <span className={TYPE.label}>Target Timeline</span>
            <select 
              value={formData.targetTimeline} 
              onChange={(e) => handleChange("targetTimeline", e.target.value)}
              className={`w-full ${SURFACE.default} border ${BORDER.default} ${INPUT_RADIUS} p-3 ${TEXT.primary} text-sm focus:outline-none focus:border-[var(--focus-border)] transition-colors font-normal ${FONT.body} appearance-none`}
            >
              <option value="8 Weeks">8 Weeks</option>
              <option value="12 Weeks">12 Weeks</option>
              <option value="16 Weeks">16 Weeks</option>
              <option value="24 Weeks">24 Weeks</option>
              <option value="1 Year">1 Year</option>
            </select>
          </label>
        </div>
      </div>
    </div>
  );
}
