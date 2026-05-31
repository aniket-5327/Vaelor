import React, { useState } from "react";
import { OnboardingAnswers, TrainingExperience } from "../../types";
import { NumericInput } from "../NumericInput";

interface EditProfileMenuProps {
  onBack: () => void;
  answers: OnboardingAnswers;
  onUpdateAnswers: (updates: Partial<OnboardingAnswers>) => void;
}

export function EditProfileMenu({ onBack, answers, onUpdateAnswers }: EditProfileMenuProps) {
  const [formData, setFormData] = useState<Partial<OnboardingAnswers>>({
    firstName: answers.firstName || "",
    age: answers.age || 25,
    height: answers.height || 175,
    gender: answers.gender || "male",
    weight: answers.weight || 75,
    targetTimeline: answers.targetTimeline || "12 Weeks",
  });

  const handleChange = (field: keyof OnboardingAnswers, value: any) => {
    setFormData(prev => ({ ...prev, [field]: value }));
  };

  const handleSave = () => {
    const updates: Partial<OnboardingAnswers> = { ...formData };
    if (formData.weight !== undefined && formData.weight !== answers.weight) {
      updates.targetWeight = formData.weight;
    }
    onUpdateAnswers(updates);
    onBack();
  };

  return (
    <div className="flex flex-col h-full bg-[#0A0A0C]">
      <div className="p-4 border-b border-white/5 flex items-center justify-between">
        <button onClick={onBack} className="text-zinc-500 hover:text-white text-xs uppercase tracking-widest flex items-center gap-1">
          <svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2"><path d="M19 12H5M12 19l-7-7 7-7"/></svg>
          Cancel
        </button>
        <span className="text-xs uppercase tracking-widest text-white/90 font-medium">Edit Profile</span>
        <button onClick={handleSave} className="text-emerald-400 hover:text-emerald-300 text-xs uppercase tracking-widest font-bold">
          Save
        </button>
      </div>

      <div className="p-6 flex flex-col gap-6 overflow-y-auto hidden-scrollbar flex-grow">
        <div className="space-y-5">
          <label className="flex flex-col gap-2">
            <span className="text-[9px] uppercase font-sans tracking-widest text-zinc-500">First Name</span>
            <input 
              type="text" 
              value={formData.firstName} 
              onChange={(e) => handleChange("firstName", e.target.value)}
              className="bg-zinc-900 border border-white/5 rounded-xl p-3 text-white text-sm focus:outline-none focus:border-white/20 transition-colors font-light"
              placeholder="e.g. Kaiser"
            />
          </label>

          <div className="grid grid-cols-2 gap-4">
            <label className="flex flex-col gap-2">
              <span className="text-[9px] uppercase font-sans tracking-widest text-zinc-500">Age (years)</span>
              <NumericInput 
                value={formData.age === undefined ? "" : formData.age} 
                onChange={(val) => handleChange("age", val)}
                className="bg-zinc-900 border border-white/5 rounded-xl p-3 text-white text-sm focus:outline-none focus:border-white/20 transition-colors font-light"
              />
            </label>
            <label className="flex flex-col gap-2">
              <span className="text-[9px] uppercase font-sans tracking-widest text-zinc-500">Height (cm)</span>
              <NumericInput 
                value={formData.height === undefined ? "" : formData.height} 
                onChange={(val) => handleChange("height", val)}
                className="bg-zinc-900 border border-white/5 rounded-xl p-3 text-white text-sm focus:outline-none focus:border-white/20 transition-colors font-light"
              />
            </label>
          </div>

          <label className="flex flex-col gap-2">
            <span className="text-[9px] uppercase font-sans tracking-widest text-zinc-500">Gender</span>
            <select 
              value={formData.gender} 
              onChange={(e) => handleChange("gender", e.target.value)}
              className="bg-zinc-900 border border-white/5 rounded-xl p-3 text-white text-sm focus:outline-none focus:border-white/20 transition-colors appearance-none font-light"
            >
              <option value="male">Male</option>
              <option value="female">Female</option>
              <option value="other">Other</option>
            </select>
          </label>

          <label className="flex flex-col gap-2">
            <span className="text-[9px] uppercase font-sans tracking-widest text-zinc-500">Weight (kg)</span>
            <NumericInput 
              allowDecimals={true}
              value={formData.weight === undefined ? "" : formData.weight} 
              onChange={(val) => handleChange("weight", val)}
              className="bg-zinc-900 border border-white/5 rounded-xl p-3 text-white text-sm focus:outline-none focus:border-white/20 transition-colors font-light"
            />
          </label>

          <label className="flex flex-col gap-2">
            <span className="text-[9px] uppercase font-sans tracking-widest text-zinc-500">Target Timeline</span>
            <select 
              value={formData.targetTimeline} 
              onChange={(e) => handleChange("targetTimeline", e.target.value)}
              className="bg-zinc-900 border border-white/5 rounded-xl p-3 text-white text-sm focus:outline-none focus:border-white/20 transition-colors appearance-none font-light"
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
