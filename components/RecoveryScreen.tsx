import React, { useMemo, useState, useEffect } from "react";
import { motion, AnimatePresence } from "motion/react";
import { Moon, Activity, Zap, ShieldCheck, ChevronDown, X } from "lucide-react";
import { OnboardingAnswers, FoodLog, SleepLog, WeightLog } from "../types";
import { calculatePhysiqueCore } from "../utils/bioCalculators";
import { getAdherenceDate, getAdherenceDateStr } from "../utils/timeTracker";
import { formatPercentage, formatCalories, formatMacro, formatScore } from "../utils/formatters";

interface RecoveryScreenProps {
  answers: OnboardingAnswers;
  foodLogs: FoodLog[];
  sleepLogs: SleepLog[];
  weightLogs: WeightLog[];
  onScroll?: (e: React.UIEvent<HTMLDivElement>) => void;
}

export function RecoveryScreen({ answers, foodLogs, sleepLogs, weightLogs, onScroll }: RecoveryScreenProps) {
  const [currentTime, setCurrentTime] = useState(Date.now());
  const [isCnsExpanded, setIsCnsExpanded] = useState(false);
  const [showRecommendations, setShowRecommendations] = useState(false);

  useEffect(() => {
    const interval = setInterval(() => setCurrentTime(Date.now()), 60000); // UI updates every min automatically
    return () => clearInterval(interval);
  }, []);

  const metrics = useMemo(() => {
    return calculatePhysiqueCore(
      answers.weight,
      answers.height,
      answers.age,
      answers.gender,
      answers.activityLevel,
      answers.bodyFatPercentage,
      answers.goal,
      answers.trainingExperience,
      answers.desiredPhysiqueStyle,
      answers.targetWeight,
      answers.targetTimeline
    );
  }, [answers]);

  const targetCals = metrics.tdee;
  const targetPro = metrics.macros.protein.grams;

  const recoveryData = useMemo(() => {
    const activeSleepDates = new Set(sleepLogs.map(s => getAdherenceDateStr(s.timestamp)));
    const activeFoodDates = new Set(foodLogs.map(f => getAdherenceDateStr(f.timestamp)));
    
    const todayD = getAdherenceDate(currentTime);
    todayD.setHours(0, 0, 0, 0);
    const msPerDay = 24 * 60 * 60 * 1000;

    let isLocked = true;

    // Check if the user has 3 consecutive days of both sleep AND food logs
    // ending either today (offset 0) or yesterday (offset 1).
    // This ensures we only look at the most recent tracking period and not old historical streaks.
    for (let offset = 0; offset <= 1; offset++) {
      const d0 = new Date(todayD.getTime() - offset * msPerDay);
      const d1 = new Date(d0.getTime() - msPerDay);
      const d2 = new Date(d1.getTime() - msPerDay);

      const d0Str = d0.toDateString();
      const d1Str = d1.toDateString();
      const d2Str = d2.toDateString();

      const hasSleepStreak = activeSleepDates.has(d0Str) && activeSleepDates.has(d1Str) && activeSleepDates.has(d2Str);
      const hasFoodStreak = activeFoodDates.has(d0Str) && activeFoodDates.has(d1Str) && activeFoodDates.has(d2Str);

      if (hasSleepStreak && hasFoodStreak) {
        isLocked = false;
        break;
      }
    }

    // 7 days ago adherence time limit
    const oneWeekAgoTs = currentTime - (7 * 24 * 60 * 60 * 1000);

    // Filter recent logs
    const recentSleep = sleepLogs.filter(s => s.timestamp > oneWeekAgoTs);
    const recentFood = foodLogs.filter(f => f.timestamp > oneWeekAgoTs);

    // Group sleep by adherence day
    const sleepByDay = new Map<string, number>();
    recentSleep.forEach(s => {
      const d = getAdherenceDateStr(s.timestamp);
      sleepByDay.set(d, (sleepByDay.get(d) || 0) + s.totalMinutes);
    });

    // Group food by adherence day
    const calsByDay = new Map<string, number>();
    const proByDay = new Map<string, number>();
    recentFood.forEach(f => {
      const d = getAdherenceDateStr(f.timestamp);
      calsByDay.set(d, (calsByDay.get(d) || 0) + f.calories);
      proByDay.set(d, (proByDay.get(d) || 0) + f.protein);
    });

    // Score Calculations
    let sleepScore = 0;
    let nutritionScore = 0;
    let consistencyScore = 0;

    // Sleep Score (based on 7-9 hours)
    let totalSleepMins = 0;
    const activeSleepDays = Array.from(sleepByDay.values());
    activeSleepDays.forEach(mins => {
      totalSleepMins += mins;
      if (mins >= 420) sleepScore += 100 / 7; // 7 hours +
      else if (mins >= 360) sleepScore += 70 / 7;
      else if (mins > 0) sleepScore += 40 / 7;
    });
    if (activeSleepDays.length === 0) sleepScore = 0;

    // Nutrition Score (hitting targets)
    const activeFoodDays = Array.from(calsByDay.keys());
    activeFoodDays.forEach(day => {
      let dailyCals = calsByDay.get(day) || 0;
      let dailyPro = proByDay.get(day) || 0;
      let dayScore = 0;
      if (dailyCals > 0 && Math.abs(dailyCals - targetCals) < (targetCals * 0.15)) dayScore += 50;
      if (dailyPro > 0 && dailyPro >= (targetPro * 0.85)) dayScore += 50;
      nutritionScore += dayScore / 7;
    });

    // Consistency (how many days out of 7 did they log)
    const loggedDays = new Set([...Array.from(sleepByDay.keys()), ...activeFoodDays]);
    consistencyScore = (loggedDays.size / 7) * 100;

    const baseScore = Math.round((sleepScore * 0.5) + (nutritionScore * 0.3) + (consistencyScore * 0.2));
    const finalScore = Math.min(100, Math.max(0, baseScore));

    // CNS Readiness logic
    let cnsStatus = "Calculating...";
    let cnsSub = "Need more sleep data.";
    let cnsExpanded = "Please track your sleep and nutrition accurately to receive detailed readiness insights.";
    let cnsColor = "text-zinc-400";
    let iconColor = "text-zinc-600";
    
    if (loggedDays.size > 0) {
      if (finalScore >= 80) {
        cnsStatus = "High Readiness";
        cnsSub = "Recovery systems operating efficiently.";
        cnsExpanded = "Your recovery systems are functioning efficiently. Sleep consistency and nutritional adherence are supporting strong recovery output.";
        cnsColor = "text-emerald-400";
        iconColor = "text-emerald-500";
      } else if (finalScore >= 60) {
        cnsStatus = "Moderate Fatigue";
        cnsSub = "Sufficient but sub-optimal recovery.";
        cnsExpanded = "Recovery quality is slightly reduced. Improving sleep consistency and nutritional execution may improve readiness.";
        cnsColor = "text-indigo-400";
        iconColor = "text-indigo-500";
      } else {
        cnsStatus = "Under Recovered";
        cnsSub = "Inconsistent tracking or elevated fatigue.";
        cnsExpanded = "Your body is currently showing signs of incomplete recovery. Prioritize sleep, calorie adherence, and reduced systemic stress.";
        cnsColor = "text-amber-400";
        iconColor = "text-amber-500";
      }
    }


    // Insight logic
    let insight = "Track your sleep and nutrition to unlock recovery insights.";
    if (!isLocked) {
      if (activeSleepDays.length > 0 && sleepScore < 50) {
        insight = "Sleep inconsistency is currently lowering overall readiness.";
      } else if (activeSleepDays.length > 2 && sleepScore > 80) {
        insight = "Consistent rest is supporting deep biological recovery.";
      } else if (activeFoodDays.length > 0 && nutritionScore > 80) {
        insight = "High nutrition adherence is improving systemic tissue recovery.";
      } else if (activeFoodDays.length > 0 && nutritionScore < 50) {
        insight = "Caloric misalignment may be delaying optimal recovery.";
      }
    }

    // Streak Logic
    let nightsAbove7 = 0;
    recentSleep.forEach(s => {
      if (s.totalMinutes >= 420) nightsAbove7++;
    });

    return {
      sleepScore: Math.round(sleepScore),
      nutritionScore: Math.round(nutritionScore),
      consistencyScore: Math.round(consistencyScore),
      finalScore,
      cnsStatus,
      cnsSub,
      cnsExpanded,
      cnsColor,
      iconColor,
      insight,
      nightsAbove7,
      hasData: loggedDays.size > 0,
      isLocked,
      recentSleep,
      recentFood,
      loggedDays
    };
  }, [sleepLogs, foodLogs, targetCals, targetPro, currentTime]);

  // Graph Data
  const graphData = useMemo(() => {
    const arr = [];
    let maxHrs = 0;
    
    // Sort logs chronologically to map by entry index
    const sortedLogs = [...sleepLogs].sort((a, b) => a.timestamp - b.timestamp);
    
    // Group logs by Adherence Day
    const dailyTotals: { dateStr: string; minutes: number }[] = [];
    sortedLogs.forEach(log => {
       const dateStr = getAdherenceDateStr(log.timestamp);
       const existing = dailyTotals.find(d => d.dateStr === dateStr);
       if (existing) {
           existing.minutes += log.totalMinutes;
       } else {
           dailyTotals.push({ dateStr, minutes: log.totalMinutes });
       }
    });

    for (let i = 0; i < 7; i++) {
       const dayLabel = `Day ${i + 1}`;
       if (i < dailyTotals.length) {
          const hours = dailyTotals[i].minutes / 60;
          if (hours > maxHrs) maxHrs = hours;
          arr.push({ dateStr: dailyTotals[i].dateStr, dayLabel, hours });
       } else {
          arr.push({ dateStr: '', dayLabel, hours: 0 });
       }
    }
    
    return { arr, maxHrs: maxHrs < 8 ? 8 : maxHrs };
  }, [sleepLogs, currentTime]);

  const recommendationData = useMemo(() => {
    if (recoveryData.isLocked) return null;
    
    const activeSleepDates = new Set(sleepLogs.map(s => getAdherenceDateStr(s.timestamp)));
    const activeFoodDates = new Set(foodLogs.map(f => getAdherenceDateStr(f.timestamp)));
    
    const todayD = getAdherenceDate(currentTime);
    todayD.setHours(0, 0, 0, 0);
    const msPerDay = 24 * 60 * 60 * 1000;

    let latestConsecutiveWindow: string[] = [];
    
    for (let offset = 0; offset <= 30; offset++) {
      const d0 = new Date(todayD.getTime() - offset * msPerDay);
      const d1 = new Date(d0.getTime() - msPerDay);
      const d2 = new Date(d1.getTime() - msPerDay);

      const d0Str = d0.toDateString();
      const d1Str = d1.toDateString();
      const d2Str = d2.toDateString();

      const hasSleepStreak = activeSleepDates.has(d0Str) && activeSleepDates.has(d1Str) && activeSleepDates.has(d2Str);
      const hasFoodStreak = activeFoodDates.has(d0Str) && activeFoodDates.has(d1Str) && activeFoodDates.has(d2Str);

      if (hasSleepStreak && hasFoodStreak) {
         latestConsecutiveWindow = [d2Str, d1Str, d0Str];
         break;
      }
    }
    
    const sleepFor3Days = sleepLogs.filter(s => latestConsecutiveWindow.includes(getAdherenceDateStr(s.timestamp)));
    const foodFor3Days = foodLogs.filter(f => latestConsecutiveWindow.includes(getAdherenceDateStr(f.timestamp)));
    
    // calculate average sleep
    const totalSleepMins = sleepFor3Days.reduce((acc, s) => acc + s.totalMinutes, 0);
    const avgSleepMins = sleepFor3Days.length > 0 ? totalSleepMins / sleepFor3Days.length : 0;
    const avgSleepHours = avgSleepMins / 60;
    
    // calculate food
    const dailyCalsMap = new Map<string, number>();
    foodFor3Days.forEach(f => {
      const d = getAdherenceDateStr(f.timestamp);
      dailyCalsMap.set(d, (dailyCalsMap.get(d) || 0) + f.calories);
    });
    
    const dailyCalsValues = Array.from(dailyCalsMap.values());
    const avgCals = dailyCalsValues.length > 0 ? dailyCalsValues.reduce((a, b) => a + b, 0) / dailyCalsValues.length : 0;
    const avgProtein = (foodFor3Days.reduce((acc, f) => acc + f.protein, 0)) / (dailyCalsValues.length || 1);

    const calsDiff = avgCals - targetCals;

    // We need to score them to find the weakest point
    const scores = [];
    
    // Sleep score (proxy for the 3 days)
    let sScore = 100;
    if (avgSleepHours < 6) sScore = 30;
    else if (avgSleepHours < 7) sScore = 60;
    
    // Nutrition score (proxy for the 3 days)
    let nScore = 100;
    if (Math.abs(calsDiff) > targetCals * 0.15) nScore = 40; // Severe deficit/surplus
    else if (Math.abs(calsDiff) > 100) nScore = 70;
    if (avgProtein < targetPro * 0.8) nScore = Math.min(nScore, 35); // Protein deficiency
    
    // Consistency score (did they log both sleep and food for all 3 days?)
    let daysWithBoth = 0;
    latestConsecutiveWindow.forEach(d => {
       if (activeSleepDates.has(d) && activeFoodDates.has(d)) daysWithBoth++;
    });
    const cScore = (daysWithBoth / 3) * 100;
    
    scores.push({ name: 'sleep', score: sScore });
    scores.push({ name: 'nutrition', score: nScore });
    scores.push({ name: 'consistency', score: cScore });
    
    scores.sort((a, b) => a.score - b.score);
    const weakest = scores[0];

    if (weakest.score >= 85) {
       return {
          windowId: latestConsecutiveWindow.join('|'),
          title: "Optimize Recovery",
          current: "All systems nominal",
          target: "Maintain consistency",
          actions: [
             "Recovery baseline is strong.",
             "Continue current nutrition and sleep habits.",
             "Prioritize long-term routine adherence."
          ]
       };
    }

    if (weakest.name === 'sleep') {
      const formattedAvg = Math.floor(avgSleepHours) + "h " + Math.round((avgSleepHours - Math.floor(avgSleepHours)) * 60) + "m";
      return {
         windowId: latestConsecutiveWindow.join('|'),
         title: "Increase Sleep",
         current: `${formattedAvg} avg`,
         target: "7h 0m+ daily",
         actions: [
             "Increase sleep duration to hit a 7-9 hour target.",
             "Sleep 45–60 minutes earlier.",
             "Maintain consistent wake-up time.",
             "Reduce late-night screen exposure."
         ]
      };
    }

     if (weakest.name === 'nutrition') {
      if (avgCals < targetCals - 400) {
         return {
            windowId: latestConsecutiveWindow.join('|'),
            title: "Severe Calorie Deficit",
            current: `${formatCalories(avgCals)} avg`,
            target: formatCalories(targetCals),
            actions: [
               "Increase caloric intake immediately.",
               "Avoid prolonged under-fueling.",
               "Prioritize recovery and performance."
            ]
         }
      } else if (avgCals < targetCals - 100) {
         return {
            windowId: latestConsecutiveWindow.join('|'),
            title: "Consistent Calorie Deficit",
            current: `${formatCalories(avgCals)} avg`,
            target: formatCalories(targetCals),
            actions: [
               "Increase intake by 150–250 kcal.",
               "Improve recovery nutrition.",
               "Add calories around training."
            ]
         }
      } else if (avgCals > targetCals + 100) {
         return {
            windowId: latestConsecutiveWindow.join('|'),
            title: "Consistent Calorie Surplus",
            current: `${formatCalories(avgCals)} avg`,
            target: formatCalories(targetCals),
            actions: [
               "Reduce daily intake by 100–150 kcal.",
               "Prioritize lean protein.",
               "Reduce unnecessary snack calories."
            ]
         }
      } else if (avgProtein < targetPro * 0.8) {
         return {
            windowId: latestConsecutiveWindow.join('|'),
            title: "Increase Protein",
            current: `${formatMacro(avgProtein)} avg`,
            target: `${formatMacro(targetPro)} daily`,
            actions: [
               "Protein is required for muscle repair and central nervous system recovery.",
               "Aim to eat protein with every meal.",
               "Consider a high-quality whey or plant protein supplement."
            ]
         };
      } else {
         return {
            windowId: latestConsecutiveWindow.join('|'),
            title: "Improve Consistency",
            current: "Variable intake",
            target: `Hit ${formatCalories(targetCals)}`,
            actions: [
               "Your daily energy intake is fluctuating.",
               "Stabilize your calories to provide a predictable environment.",
               "Hit your target ±100kcal daily."
            ]
         };
      }
    }

    return {
       windowId: latestConsecutiveWindow.join('|'),
       title: "Log Data Consistently",
       current: `${formatPercentage(cScore)} logged`,
       target: "100%",
       actions: [
          "Missing logs create blind spots in your recovery data.",
          "Log your nutrition and sleep daily to allow accurate trending."
       ]
    };
  }, [recoveryData, targetPro, targetCals, sleepLogs, foodLogs]);

  const windowId = recommendationData ? recommendationData.windowId : null;

  useEffect(() => {
     if (recommendationData && windowId && !recoveryData.isLocked) {
        const storedStr = localStorage.getItem('vaelor_rec_history') || '[]';
        try {
           const history = JSON.parse(storedStr);
           const strRec = JSON.stringify(recommendationData);
           const exists = history.find((h: any) => h.windowId === windowId);
           
           if (!exists || exists.rec !== strRec) {
              const filtered = history.filter((h: any) => h.windowId !== windowId);
              filtered.unshift({
                 windowId,
                 timestamp: Date.now(),
                 rec: strRec
              });
              localStorage.setItem('vaelor_rec_history', JSON.stringify(filtered.slice(0, 30)));
           }
        } catch(e) {}
     }
  }, [recommendationData, windowId, recoveryData.isLocked]);

  return (
    <div onScroll={onScroll} className="flex flex-col h-full bg-[#030305] text-zinc-100 no-scrollbar relative overflow-y-auto w-full p-6" style={{ paddingBottom: 'calc(4.5rem + env(safe-area-inset-bottom))' }}>
      <div className="relative z-10 flex flex-col space-y-8 max-w-lg mx-auto w-full pt-4">
        
        {/* Header */}
        <div className="space-y-1">
          <motion.h1 
            initial={{ opacity: 0, y: -10 }}
            animate={{ opacity: 1, y: 0 }}
            transition={{ duration: 0.6, ease: [0.16, 1, 0.3, 1] }}
            className="text-3xl font-light tracking-tight text-white mb-2"
          >
            Readiness
          </motion.h1>
          <motion.p 
            initial={{ opacity: 0, y: 10 }}
            animate={{ opacity: 1, y: 0 }}
            transition={{ duration: 0.6, delay: 0.1, ease: [0.16, 1, 0.3, 1] }}
            className="text-sm font-light text-zinc-400"
          >
            Systemic recovery and biological homeostasis.
          </motion.p>
        </div>

        {/* SECTION 1: Recovery Score Hero */}
        <motion.div 
          initial={{ opacity: 0, scale: 0.95 }}
          animate={{ opacity: 1, scale: 1 }}
          transition={{ duration: 0.6, delay: 0.1 }}
          className="flex flex-col items-center justify-center py-6"
        >
          <div className="relative w-40 h-40 flex items-center justify-center">
            {/* The Ring */}
            <svg width="160" height="160" viewBox="0 0 160 160" className="transform -rotate-90">
              <circle cx="80" cy="80" r="74" fill="none" stroke="#111" strokeWidth="4" />
              <motion.circle 
                cx="80" cy="80" r="74" 
                fill="none" 
                stroke="url(#purpleGradient)" 
                strokeWidth="4" 
                strokeLinecap="round"
                strokeDasharray={465}
                initial={{ strokeDashoffset: 465 }}
                animate={{ strokeDashoffset: !recoveryData.isLocked ? 465 - ((recoveryData.finalScore / 100) * 465) : 465 }}
                transition={{ duration: 1.5, ease: "easeOut", delay: 0.3 }}
                style={{ filter: "drop-shadow(0px 0px 8px rgba(139,92,246,0.2))" }}
              />
              <defs>
                <linearGradient id="purpleGradient" x1="0%" y1="0%" x2="100%" y2="100%">
                  <stop offset="0%" stopColor="#8b5cf6" />
                  <stop offset="100%" stopColor="#3b82f6" />
                </linearGradient>
              </defs>
            </svg>
            <div className="absolute inset-0 flex flex-col items-center justify-center">
              <span className="text-4xl font-light tracking-tighter text-white">{!recoveryData.isLocked ? formatScore(recoveryData.finalScore) : '--'}</span>
            </div>
          </div>
          <div className="mt-4 text-center max-w-xs mx-auto">
            <span className="text-xs text-white/70 tracking-widest font-sans uppercase block mb-1">System Readiness Score</span>
            <span className="text-[10px] text-zinc-500 font-light leading-relaxed">Measures recovery quality, nutritional adherence, consistency, and physiological preparedness.</span>
          </div>
        </motion.div>

        {/* SECTION 2: CNS READINESS CARD OR LOCKED MESSAGE */}
        {recoveryData.isLocked ? (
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
                   Recovery insights unlock after 3 consecutive days of tracking. Please log sleep and nutrition consistently to build your baseline.
                 </p>
               </div>
            </div>
          </motion.div>
        ) : (
          <motion.div 
            initial={{ opacity: 0, y: 20 }}
            animate={{ opacity: 1, y: 0 }}
            transition={{ duration: 0.6, delay: 0.2 }}
            className="flex flex-col border border-white/5 bg-[#0a0a0c]/80 rounded-2xl relative overflow-hidden"
          >
            <div className="absolute inset-0 bg-gradient-to-br from-indigo-500/[0.03] to-purple-500/[0.02] pointer-events-none" />
            <button 
              onClick={() => setIsCnsExpanded(!isCnsExpanded)}
              className="p-5 flex flex-col w-full text-left relative z-10 transition-colors hover:bg-white/[0.02]"
            >
              <div className="flex items-center gap-3 mb-2 w-full">
                <Activity className={`w-4 h-4 ${recoveryData.iconColor}`} />
                <span className="text-[10px] uppercase font-sans tracking-[0.2em] text-zinc-500">Recovery Readiness</span>
                <div className="flex-1" />
                <span className={`text-[10px] font-mono tracking-wider ${recoveryData.cnsColor}`}>{recoveryData.cnsStatus}</span>
                <ChevronDown className={`w-4 h-4 text-zinc-500 transition-transform duration-200 ml-1 ${isCnsExpanded ? 'rotate-180' : ''}`} />
              </div>
              <p className="text-sm font-light text-zinc-300 leading-relaxed max-w-[90%] mt-1">
                {recoveryData.cnsSub}
              </p>
            </button>
            <AnimatePresence>
              {isCnsExpanded && (
                <motion.div
                  initial={{ height: 0, opacity: 0 }}
                  animate={{ height: "auto", opacity: 1 }}
                  exit={{ height: 0, opacity: 0 }}
                  transition={{ duration: 0.2 }}
                  className="overflow-hidden relative z-10"
                >
                  <div className="px-5 pb-5 pt-1 border-t border-white/5">
                    <p className="text-xs font-light text-zinc-400 leading-relaxed">
                      {recoveryData.cnsExpanded}
                    </p>
                  </div>
                </motion.div>
              )}
            </AnimatePresence>
          </motion.div>
        )}

        {/* SECTION 3: RECOVERY FACTORS SECTION */}
        <motion.div 
          initial={{ opacity: 0, y: 20 }}
          animate={{ opacity: 1, y: 0 }}
          transition={{ duration: 0.6, delay: 0.3 }}
          className="grid grid-cols-2 gap-3.5"
        >
          {[
            { label: "Sleep Engine", score: recoveryData.sleepScore, icon: <Moon className="w-4 h-4 text-white" /> },
            { label: "Nutrition Base", score: recoveryData.nutritionScore, icon: <Zap className="w-4 h-4 text-white" /> },
            { label: "Consistency", score: recoveryData.consistencyScore, icon: <ShieldCheck className="w-4 h-4 text-white" /> }
          ].map((factor, i) => (
            <div key={i} className="p-4 rounded-xl bg-[#0a0a0c] border border-white/5 flex flex-col justify-between aspect-square hover:bg-[#111114] hover:border-white/10 transition-all duration-500 relative group">
              <div className="absolute inset-0 rounded-xl bg-gradient-to-tr from-white/[0.02] to-transparent opacity-0 group-hover:opacity-100 transition-opacity duration-700 pointer-events-none" />
              <div className="flex justify-between items-center text-zinc-400 relative z-10 w-full">
                {factor.icon}
                <span className="text-[10px] sm:text-[11px] font-sans tracking-wider uppercase text-white font-semibold text-right max-w-[80%] leading-tight">{factor.label}</span>
              </div>
              <div className="space-y-1 mt-auto pt-4 flex flex-col z-10 relative">
                <span className="text-[10px] uppercase font-sans text-zinc-500 block">Status Level</span>
                <span className="text-3xl md:text-4xl font-medium tracking-tight font-sans text-white">
                  {!recoveryData.isLocked ? formatPercentage(factor.score) : '--'}
                </span>
              </div>
            </div>
          ))}

          <button 
            disabled={recoveryData.isLocked}
            onClick={() => setShowRecommendations(true)} 
            className={`p-4 rounded-xl relative group text-left transition-all duration-500 flex flex-col justify-between aspect-square ${
              recoveryData.isLocked 
                ? 'bg-[#0a0a0c] border-white/5 opacity-50 cursor-not-allowed' 
                : 'bg-gradient-to-br from-zinc-800 to-black border-white/10 hover:border-white/20'
            }`}
          >
            <div className="flex justify-between items-start text-zinc-400 relative z-10 w-full">
               <Activity className={`w-4 h-4 ${recoveryData.isLocked ? 'text-zinc-600' : 'text-white'}`} />
               <span className={`text-[10px] sm:text-[11px] font-sans tracking-wider uppercase font-semibold text-right max-w-[80%] leading-tight ${recoveryData.isLocked ? 'text-zinc-500' : 'text-white'}`}>Improve Recovery</span>
            </div>
            <div className="space-y-1 mt-auto flex flex-col z-10 relative">
               <span className={`text-[10px] uppercase font-sans block ${recoveryData.isLocked ? 'text-zinc-600' : 'text-zinc-400'}`}>Action Plan</span>
               <span className={`text-sm font-light ${recoveryData.isLocked ? 'text-zinc-500' : 'text-zinc-200'}`}>View Data-Driven Steps</span>
            </div>
          </button>
        </motion.div>

        {/* SECTION 4: SLEEP ANALYSIS GRAPH */}
        <motion.div 
          initial={{ opacity: 0, y: 20 }}
          animate={{ opacity: 1, y: 0 }}
          transition={{ duration: 0.6, delay: 0.4 }}
          className="flex flex-col border border-white/5 bg-[#0a0a0c]/80 p-5 rounded-2xl relative overflow-hidden"
        >
          <div className="flex items-center justify-between mb-6">
            <span className="text-[10px] uppercase font-sans tracking-[0.2em] text-zinc-500">Sleep Duration (7D)</span>
          </div>
          
          <div className="flex items-end justify-between h-32 gap-2 relative z-10">
            {graphData.arr.map((day, i) => {
              const heightPct = (day.hours / graphData.maxHrs) * 100;
              let barColor = 'bg-zinc-400';
              if (day.hours >= 7) barColor = 'bg-white shadow-[0_0_10px_rgba(255,255,255,0.15)]';
              else if (day.hours > 0 && day.hours < 6) barColor = 'bg-red-500 shadow-[0_0_15px_rgba(239,68,68,0.4)]';
              else if (day.hours === 0) barColor = 'bg-white/10';

              return (
                <div key={i} className="flex flex-col items-center justify-end h-full flex-1 gap-2 group">
                  <div className="w-full flex justify-center h-full items-end relative">
                    <motion.div 
                      initial={{ height: 0 }}
                      animate={{ height: `${day.hours > 0 ? Math.max(5, heightPct) : 0}%` }}
                      transition={{ duration: 0.8, delay: 0.2 + (i * 0.05), ease: "easeOut" }}
                      className={`w-full max-w-[20px] rounded-sm transition-all duration-300 ${barColor}`}
                    />
                    {day.hours > 0 && (
                      <div className="absolute -top-7 text-[9px] text-white font-sans tracking-tight bg-black/80 px-1.5 py-0.5 rounded backdrop-blur-sm pointer-events-none whitespace-nowrap z-20 border border-white/10">
                        {Math.floor(day.hours)}h {Math.round((day.hours - Math.floor(day.hours)) * 60)}m
                      </div>
                    )}
                  </div>
                  <span className={`text-[9px] font-sans uppercase ${i === 0 ? 'text-white' : 'text-zinc-600'}`}>{day.dayLabel}</span>
                </div>
              );
            })}
            {!recoveryData.hasData && (
              <div className="absolute inset-0 flex items-center justify-center">
                <span className="text-xs text-zinc-600 font-sans tracking-wide">Awaiting sleep logs.</span>
              </div>
            )}
          </div>
        </motion.div>

        {/* SECTION 5: RECOVERY INSIGHT CARD & STREAK */}
        <motion.div 
          initial={{ opacity: 0, y: 20 }}
          animate={{ opacity: 1, y: 0 }}
          transition={{ duration: 0.6, delay: 0.5 }}
          className="flex flex-col gap-3"
        >
          <div className="p-4 rounded-xl border border-indigo-500/10 bg-indigo-500/[0.02]">
            <p className="text-sm font-light text-indigo-100 leading-relaxed">
              {recoveryData.insight}
            </p>
          </div>
          
          <div className="flex items-center gap-3 p-4 rounded-xl border border-white/5 bg-[#0a0a0c]">
            <div className="w-8 h-8 rounded-full bg-white/5 flex items-center justify-center">
              <Moon className="w-4 h-4 text-purple-400" />
            </div>
            <div className="flex flex-col">
               <span className="text-sm font-light text-white">{recoveryData.hasData ? recoveryData.nightsAbove7 : 0} Nights</span>
               <span className="text-[10px] text-zinc-500 font-sans uppercase tracking-widest">Achieved &gt; 7 Hours Sleep</span>
            </div>
          </div>
        </motion.div>

      </div>

      {/* Recommendations Bottom Sheet */}
      <AnimatePresence>
        {showRecommendations && recommendationData && (
          <div className="fixed inset-0 z-50 flex items-end sm:items-center justify-center p-4 sm:p-6" style={{ zIndex: 9999 }}>
            <motion.div
              initial={{ opacity: 0 }}
              animate={{ opacity: 1 }}
              exit={{ opacity: 0 }}
              transition={{ duration: 0.3 }}
              className="absolute inset-0 bg-black/60 backdrop-blur-sm"
              onClick={() => setShowRecommendations(false)}
            />
            <motion.div
              initial={{ opacity: 0, scale: 0.95, y: 40 }}
              animate={{ opacity: 1, scale: 1, y: 0 }}
              exit={{ opacity: 0, scale: 0.95, y: 40 }}
              transition={{ duration: 0.4, type: "spring", bounce: 0.2 }}
              className="relative w-full max-w-sm bg-[#0a0a0a] border border-white/10 rounded-[32px] overflow-hidden flex flex-col mt-auto sm:mt-0"
              onClick={(e) => e.stopPropagation()}
            >
              <div className="p-8 pb-10 flex flex-col gap-6">
                <div className="flex items-start justify-between">
                  <div className="flex flex-col gap-1">
                    <span className="text-[10px] sm:text-xs font-sans tracking-[0.2em] uppercase text-zinc-500">Action Plan</span>
                    <h2 className="text-2xl font-light text-white tracking-tight leading-tight">{recommendationData.title}</h2>
                  </div>
                  <button onClick={() => setShowRecommendations(false)} className="p-2 -mr-2 -mt-2 text-zinc-500 hover:text-white transition-colors bg-[#111] rounded-full">
                    <X className="w-5 h-5" />
                  </button>
                </div>
                
                <div className="flex gap-4">
                   <div className="flex-1 flex flex-col gap-1 p-4 bg-white/5 rounded-2xl">
                      <span className="text-[10px] uppercase font-sans tracking-wider text-zinc-500">Current</span>
                      <span className="text-lg font-light text-white">{recommendationData.current}</span>
                   </div>
                   <div className="flex-1 flex flex-col gap-1 p-4 bg-white/5 rounded-2xl border border-white/10">
                      <span className="text-[10px] uppercase font-sans tracking-wider text-zinc-500">Target</span>
                      <span className="text-lg font-light text-white">{recommendationData.target}</span>
                   </div>
                </div>

                <div className="p-4 bg-white/[0.03] border border-white/5 rounded-2xl flex flex-col gap-3">
                  {recommendationData.actions?.map((step, idx) => (
                    <div key={idx} className="flex items-start gap-3">
                      <div className="mt-0.5 justify-center flex items-center bg-white/10 rounded-full p-0.5 shrink-0">
                        {/* A tiny checkmark inside a circle, or just a checkmark */}
                        <svg className="w-3 h-3 text-white" fill="none" viewBox="0 0 24 24" stroke="currentColor" strokeWidth={3}>
                           <path strokeLinecap="round" strokeLinejoin="round" d="M5 13l4 4L19 7" />
                        </svg>
                      </div>
                      <span className="text-sm leading-relaxed text-zinc-300 font-light">{step}</span>
                    </div>
                  ))}
                </div>
              </div>
            </motion.div>
          </div>
        )}
      </AnimatePresence>
    </div>
  );
}

