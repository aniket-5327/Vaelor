import React, { useState, useEffect } from "react";
import { ArrowLeft, Target, Flame, Activity, Clock, PieChart, Star, ShieldCheck } from "lucide-react";
import { motion } from "motion/react";
import { OnboardingAnswers, FoodLog, SleepLog, WeightLog } from "../../types";
import { calculatePhysiqueCore } from "../../utils/bioCalculators";
import { getAdherenceDate, getAdherenceDateStr } from "../../utils/timeTracker";
import { formatScore, formatCalories, formatPercentage } from "../../utils/formatters";

interface ProfileIntelligenceProps {
  answers: OnboardingAnswers;
  foodLogs: FoodLog[];
  sleepLogs: SleepLog[];
  weightLogs: WeightLog[];
  onBack: () => void;
}

interface IntelCardProps {
  title: string;
  value: string | number;
  explanation?: string;
  icon?: React.ReactNode;
}

// Performance-optimized Dashboard-style luxury presentation card
const IntelCard = React.memo(({ title, value, explanation, icon }: IntelCardProps) => {
  return (
    <div 
      className="p-4 rounded-xl border border-white/[0.04] bg-gradient-to-b from-[#141416] to-[#09090a] flex flex-col justify-between hover:border-white/10 hover:shadow-[0_0_15px_rgba(255,255,255,0.02)] transition-all duration-300 relative overflow-hidden group min-h-[105px] transform-gpu translate-z-0 select-none"
      style={{ contentVisibility: "auto" }}
    >
      {/* Subtle silver metallic highlights */}
      <div className="absolute inset-0 bg-gradient-to-tr from-white/[0.005] via-transparent to-white/[0.015] pointer-events-none opacity-100" />
      
      {/* Soft white visual glow inside card */}
      <div className="absolute -top-12 -left-12 w-24 h-24 rounded-full bg-white/[0.01] blur-xl group-hover:bg-white/[0.02] transition-all duration-500 pointer-events-none" />

      <div className="relative z-10 flex flex-col justify-between h-full space-y-1.5">
        <div className="flex items-center justify-between">
          <span className="block text-[8px] uppercase tracking-[0.2em] font-mono font-bold text-zinc-500">
            {title}
          </span>
          {icon && <div className="text-zinc-600 group-hover:text-zinc-400 transition-colors duration-300">{icon}</div>}
        </div>
        
        <div>
          <div className="text-md sm:text-lg font-medium tracking-tight text-white leading-snug break-words whitespace-normal font-sans">
            {value}
          </div>
          {explanation && (
            <div className="text-[10px] text-zinc-500 font-normal tracking-wide mt-1 leading-normal">
              {explanation}
            </div>
          )}
        </div>
      </div>
    </div>
  );
});

IntelCard.displayName = "IntelCard";

export function ProfileIntelligence({ answers, foodLogs, sleepLogs, weightLogs, onBack }: ProfileIntelligenceProps) {
  const [currentTime, setCurrentTime] = useState(Date.now());

  useEffect(() => {
    const interval = setInterval(() => setCurrentTime(Date.now()), 60000);
    return () => clearInterval(interval);
  }, []);

  const isLocked = React.useMemo(() => {
    const activeSleepDates = new Set(sleepLogs.map(s => getAdherenceDateStr(s.timestamp)));
    const activeFoodDates = new Set(foodLogs.map(f => getAdherenceDateStr(f.timestamp)));
    const activeWeightDates = new Set(weightLogs.map(w => getAdherenceDateStr(w.timestamp)));
    
    const todayD = getAdherenceDate(currentTime);
    todayD.setHours(0, 0, 0, 0);
    const msPerDay = 24 * 60 * 60 * 1000;

    for (let offset = 0; offset <= 1; offset++) {
      const d0 = new Date(todayD.getTime() - offset * msPerDay);
      const d1 = new Date(d0.getTime() - msPerDay);
      const d2 = new Date(d1.getTime() - msPerDay);

      const d0Str = d0.toDateString();
      const d1Str = d1.toDateString();
      const d2Str = d2.toDateString();

      const hasDay0 = activeSleepDates.has(d0Str) || activeFoodDates.has(d0Str) || activeWeightDates.has(d0Str);
      const hasDay1 = activeSleepDates.has(d1Str) || activeFoodDates.has(d1Str) || activeWeightDates.has(d1Str);
      const hasDay2 = activeSleepDates.has(d2Str) || activeFoodDates.has(d2Str) || activeWeightDates.has(d2Str);

      if (hasDay0 && hasDay1 && hasDay2) {
        return false;
      }
    }
    return true;
  }, [sleepLogs, foodLogs, weightLogs, currentTime]);

  // Centralized Biomechanics calculations (cached/memoized at render layer)
  const biomechanics = React.useMemo(() => {
    return calculatePhysiqueCore(
      answers.targetWeight || answers.weight,
      answers.height,
      answers.age,
      answers.gender as any,
      answers.activityLevel,
      answers.bodyFatPercentage || 15,
      answers.goal,
      answers.trainingExperience,
      answers.desiredPhysiqueStyle,
      answers.targetWeight,
      answers.targetTimeline
    );
  }, [answers]);

  // Recovery Profile Calculation
  const { recoveryStatus, recoveryExpl, avgSleep } = React.useMemo(() => {
    if (sleepLogs.length === 0) {
      return { recoveryStatus: "Awaiting Data", recoveryExpl: "Log Sleep", avgSleep: 0 };
    }
    const sum = sleepLogs.reduce((acc, log) => acc + (log.totalMinutes / 60), 0);
    const avg = sum / sleepLogs.length;
    if (avg < 6) {
      return { recoveryStatus: "Under Recovered", recoveryExpl: "Below Target", avgSleep: avg };
    }
    if (avg < 7.5) {
      return { recoveryStatus: "Adaptive", recoveryExpl: "At Target", avgSleep: avg };
    }
    return { recoveryStatus: "Highly Adaptive", recoveryExpl: "Optimal", avgSleep: avg };
  }, [sleepLogs]);

  // Nutrition Adherence Calculation
  const { nutritionStatus, nutritionExpl, avgCal } = React.useMemo(() => {
    if (foodLogs.length === 0) {
      return { nutritionStatus: "Awaiting Data", nutritionExpl: "Log Nutrition", avgCal: 0 };
    }
    const sum = foodLogs.reduce((acc, log) => acc + log.calories, 0);
    const avg = sum / foodLogs.length;
    const diff = Math.abs(avg - biomechanics.targetCalories);
    if (diff < 150) {
      return { nutritionStatus: "Excellent", nutritionExpl: "At Target", avgCal: avg };
    }
    if (diff < 350) {
      return { nutritionStatus: "Good", nutritionExpl: "Near Target", avgCal: avg };
    }
    if (diff < 600) {
      return { nutritionStatus: "Fair", nutritionExpl: "Off Target", avgCal: avg };
    }
    return { nutritionStatus: "Poor", nutritionExpl: "Below Target", avgCal: avg };
  }, [foodLogs, biomechanics.targetCalories]);

  // Goal alignment calculation
  const goalAlignment = React.useMemo(() => {
    if (foodLogs.length === 0) return 65;
    const isDeficit = avgCal < biomechanics.tdee - 100;
    const isSurplus = avgCal > biomechanics.tdee + 100;
    if (answers.goal === "Fat Loss") {
      return isDeficit ? 92 : (avgCal < biomechanics.tdee + 150 ? 65 : 30);
    }
    if (answers.goal === "Muscle Gain") {
      return isSurplus ? 91 : (avgCal > biomechanics.tdee - 150 ? 70 : 40);
    }
    return (!isDeficit && !isSurplus) ? 88 : 55;
  }, [foodLogs.length, avgCal, biomechanics.tdee, answers.goal]);

  // Adherence calculation
  const adherenceScore = React.useMemo(() => {
    const totalCount = foodLogs.length + sleepLogs.length + weightLogs.length;
    if (totalCount === 0) return 0;
    return Math.min(100, 30 + totalCount * 8);
  }, [foodLogs.length, sleepLogs.length, weightLogs.length]);

  // Biggest Limiter & Strongest Variable Scoring
  const scoreMap = React.useMemo(() => {
    const list = [
      { label: "Recovery", score: sleepLogs.length > 0 ? (avgSleep < 6 ? 20 : (avgSleep > 7.5 ? 95 : 65)) : 15 },
      { label: "Nutrition", score: foodLogs.length > 0 ? (nutritionStatus === "Excellent" ? 95 : (nutritionStatus === "Good" ? 75 : (nutritionStatus === "Fair" ? 50 : 25))) : 15 },
      { label: "Consistency", score: Math.min((foodLogs.length * 2 + sleepLogs.length * 2 + weightLogs.length * 5), 85) },
      { label: "Muscularity", score: biomechanics.ffmiCategory === "Elite" ? 95 : (biomechanics.ffmiCategory === "Advanced" ? 80 : 50) }
    ];
    return [...list].sort((a, b) => a.score - b.score);
  }, [sleepLogs.length, foodLogs.length, weightLogs.length, avgSleep, nutritionStatus, biomechanics.ffmiCategory]);

  const limiter = scoreMap[0];
  const strength = scoreMap[scoreMap.length - 1];

  const limiterExpl = limiter.score <= 15 && limiter.label !== "Consistency" && limiter.label !== "Muscularity" 
    ? "Awaiting Data" 
    : "Biggest Obstacle";
    
  const strengthExpl = "Primary Driver";

  // Highest ROI Action determining logic
  const highestRoiAction = React.useMemo(() => {
    if (sleepLogs.length === 0) return "Sleep Tracking";
    if (foodLogs.length === 0) return "Improve Consistency";
    
    // Check if sleep is low
    if (avgSleep < 7.0) return "Sleep Tracking";
    
    if (answers.goal === "Muscle Gain") {
      return "Increase Protein";
    }
    
    if (answers.goal === "Fat Loss") {
      const drift = Math.abs(avgCal - biomechanics.targetCalories);
      if (drift > 200) {
        return "Reduce Calorie Drift";
      }
    }
    
    return "Improve Consistency";
  }, [sleepLogs.length, foodLogs.length, avgSleep, answers.goal, avgCal, biomechanics.targetCalories]);

  // Unified overall intelligence score
  const overallScore = React.useMemo(() => {
    let baseScore = 50 
      + (biomechanics.ffmiCategory === "Elite" ? 15 : (biomechanics.ffmiCategory === "Advanced" ? 10 : 0))
      + (goalAlignment > 80 ? 15 : (goalAlignment > 60 ? 5 : -5));
    
    if (foodLogs.length > 0) {
      baseScore += (nutritionStatus === "Excellent" ? 10 : (nutritionStatus === "Poor" ? -10 : 0));
    }
    if (sleepLogs.length > 0) {
      baseScore += (avgSleep >= 7.5 ? 10 : (avgSleep < 6 ? -10 : 0));
    }
    return Math.max(0, Math.min(100, Math.round(baseScore)));
  }, [biomechanics.ffmiCategory, goalAlignment, foodLogs.length, nutritionStatus, sleepLogs.length, avgSleep]);

  // SVG parameters for the minimal silver score ring
  const circleRadius = 42;
  const circumference = 2 * Math.PI * circleRadius;
  const strokeDashoffset = circumference - (overallScore / 100) * circumference;

  return (
    <div className="flex flex-col h-full bg-[#050505] text-zinc-100 font-sans overflow-hidden select-none">
      {/* Premium Header conforming to Dashboard Design */}
      <div className="p-5 border-b border-white/5 flex items-center justify-between sticky top-0 bg-[#050505]/90 backdrop-blur-md z-10">
        <button 
          onClick={onBack} 
          className="text-zinc-500 hover:text-white transition-colors duration-200 text-[10px] uppercase tracking-widest flex items-center gap-1.5 font-bold font-mono"
        >
          <ArrowLeft className="w-3.5 h-3.5 stroke-[2.5]" />
          Back
        </button>
        <span className="text-[9px] uppercase tracking-[0.25em] text-white/50 font-mono font-bold">Intelligence</span>
      </div>
      
      {/* Scrollable Container */}
      <div className="p-5 flex flex-col gap-4 overflow-y-auto flex-1 pb-16 scrollbar-none transform-gpu translate-z-0">
        
        {isLocked ? (
          <motion.div 
            initial={{ opacity: 0, y: 20 }}
            animate={{ opacity: 1, y: 0 }}
            transition={{ duration: 0.6, delay: 0.2 }}
            className="p-5 border border-red-500/20 bg-red-500/[0.02] rounded-2xl relative overflow-hidden"
          >
            <div className="flex items-start gap-4">
               <ShieldCheck className="w-5 h-5 text-red-400 mt-0.5 shrink-0" />
               <div className="flex flex-col gap-1">
                 <span className="text-sm font-medium text-red-200">Insufficient Data</span>
                 <p className="text-xs font-light text-red-300 leading-relaxed">
                   Profile Intelligence unlocks after 3 consecutive days of data collection.
                 </p>
                 <p className="text-xs font-light text-red-300/80 leading-relaxed mt-1">
                   Continue logging sleep, nutrition, and body metrics to generate personalized intelligence insights.
                 </p>
               </div>
            </div>
          </motion.div>
        ) : (
          <>
            {/* Priority 1: Minimalist Intelligence Score Headliner */}
            <div className="flex flex-col items-center justify-center py-4 mb-3 border-b border-white/[0.03]">
              <div className="relative w-32 h-32 flex items-center justify-center">
                 <svg className="w-full h-full -rotate-90" viewBox="0 0 100 100">
                   <circle 
                     cx="50" cy="50" r={circleRadius} 
                     fill="none" 
                     stroke="rgba(255,255,255,0.01)" 
                     strokeWidth="2" 
                   />
                   <motion.circle 
                     initial={{ strokeDashoffset: circumference }}
                     animate={{ strokeDashoffset }}
                     transition={{ duration: 1.2, ease: [0.16, 1, 0.3, 1] }}
                     cx="50" cy="50" r={circleRadius} 
                     fill="none" 
                     stroke="#e4e4e7" 
                     strokeWidth="3.2" 
                     strokeLinecap="round"
                     className="drop-shadow-[0_0_8px_rgba(255,255,255,0.08)]"
                     strokeDasharray={circumference}
                   />
                 </svg>
                 <div className="absolute inset-0 flex flex-col items-center justify-center">
                    <span className="text-6xl font-light tracking-tighter text-white font-sans leading-none">{overallScore}</span>
                 </div>
              </div>
              <span className="text-[9px] uppercase tracking-[0.25em] text-zinc-500 font-mono font-bold mt-4">Current Analysis</span>
            </div>

            {/* Priority 2 & 3: Largest Limiter & Strongest Variable Card Grid */}
            <div className="grid grid-cols-2 gap-4">
               <IntelCard 
                 title="Largest Limiter" 
                 value={limiter.label} 
                 explanation={limiterExpl} 
                 icon={<Activity className="w-4 h-4" />}
               />
               <IntelCard 
                 title="Strongest Variable" 
                 value={strength.label} 
                 explanation={strengthExpl} 
                 icon={<Star className="w-4 h-4" />}
               />
            </div>

            {/* Priority 4 & 5: Recovery & Nutrition Card Grid */}
            <div className="grid grid-cols-2 gap-4">
              <IntelCard 
                title="Recovery" 
                value={recoveryStatus} 
                explanation={recoveryExpl} 
                icon={<Clock className="w-4 h-4" />}
              />
              <IntelCard 
                title="Nutrition" 
                value={nutritionStatus} 
                explanation={nutritionExpl} 
                icon={<PieChart className="w-4 h-4" />}
              />
            </div>

            {/* FFMI Potential, Maintenance Calories, Weekly Adherence Grips */}
            <div className="grid grid-cols-1 gap-4">
              
              {/* Highest ROI Action */}
              <IntelCard 
                title="Highest ROI Action" 
                value={highestRoiAction} 
                explanation="Single most impactful driver action" 
                icon={<Target className="w-4 h-4" />}
              />

              {/* FFMI Potential Card */}
              <IntelCard 
                title="FFMI Potential" 
                value={`${formatScore(biomechanics.ffmi)} FFMI`} 
                explanation={`${biomechanics.ffmiCategory} Composition`} 
                icon={<Activity className="w-4 h-4" />}
              />
              
              {/* Metabolic Estimation and Maintenance Calories */}
              <IntelCard 
                title="Maintenance Calories" 
                value={formatCalories(biomechanics.tdee)} 
                explanation="Daily Target Baseline" 
                icon={<Flame className="w-4 h-4" />}
              />
              
              {/* Daily / Weekly Adherence Score */}
              <IntelCard 
                title="Weekly Adherence" 
                value={adherenceScore === 0 ? "Awaiting Logs" : formatPercentage(adherenceScore)} 
                explanation={adherenceScore === 0 ? "No behavior logs recorded" : "Performance index tracking"} 
                icon={<Target className="w-4 h-4" />}
              />

            </div>
          </>
        )}

      </div>
    </div>
  );
}
