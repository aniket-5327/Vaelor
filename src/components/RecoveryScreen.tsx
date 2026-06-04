import React, { useMemo, useState, useEffect } from "react";
import { motion, AnimatePresence } from "motion/react";
import { Moon, Activity, Zap, ShieldCheck, ChevronDown, X } from "lucide-react";
import { OnboardingAnswers, FoodLog, SleepLog, WeightLog } from "../types";

import { getAdherenceDate, getAdherenceDateStr } from "../utils/timeTracker";
import { formatPercentage, formatCalories, formatMacro, formatScore } from "../utils/formatters";

interface RecoveryScreenProps {
  answers: OnboardingAnswers;
  foodLogs: FoodLog[];
  sleepLogs: SleepLog[];
  weightLogs: WeightLog[];
  onScroll?: (e: React.UIEvent<HTMLDivElement>) => void;
  biomechanics: any;
}

export function RecoveryScreen({ answers, foodLogs, sleepLogs, weightLogs, onScroll, biomechanics }: RecoveryScreenProps) {
  const [currentTime, setCurrentTime] = useState(Date.now());
  const [isCnsExpanded, setIsCnsExpanded] = useState(false);
  const [showRecommendations, setShowRecommendations] = useState(false);

  useEffect(() => {
    const interval = setInterval(() => setCurrentTime(Date.now()), 60000); // UI updates every min automatically
    return () => clearInterval(interval);
  }, []);

  const metrics = biomechanics;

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
        cnsSub = "Recovery optimal. Body and nervous system primed for training.";
        cnsExpanded = "Your recovery systems are functioning efficiently. Sleep consistency and nutritional adherence are supporting strong recovery output.";
        cnsColor = "text-emerald-400 font-bold";
        iconColor = "text-emerald-500";
      } else if (finalScore >= 60) {
        cnsStatus = "Moderate Fatigue";
        cnsColor = "text-white font-bold";
        iconColor = "text-indigo-500";
        cnsExpanded = "Recovery quality is slightly reduced. Improving sleep consistency and nutritional execution may improve readiness.";
        if (sleepScore < 75) {
          cnsSub = "Recovery improving but still limited by recent fatigue.";
        } else if (nutritionScore < 75) {
          cnsSub = "Recovery improving but still limited by calorie/protein drift.";
        } else {
          cnsSub = "Recovery improving but still limited by tracking consistency.";
        }
      } else {
        cnsStatus = "Under Recovered";
        cnsColor = "text-white font-bold";
        iconColor = "text-red-500";
        cnsExpanded = "Your body is currently showing signs of incomplete recovery. Prioritize sleep, calorie adherence, and reduced systemic stress.";
        if (sleepScore < 60 && nutritionScore < 60) {
          cnsSub = "Recovery below target due to sleep and nutrition trends.";
        } else if (sleepScore < 60) {
          cnsSub = "Recovery below target due to suboptimal sleep trends.";
        } else if (nutritionScore < 60) {
          cnsSub = "Recovery below target due to suboptimal nutrition trends.";
        } else {
          cnsSub = "Recovery below target due to tracking consistency.";
        }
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

  const actionableMessage = useMemo(() => {
    if (recoveryData.isLocked) return "Log data to unlock recommendations";
    
    const factors = [
      { name: "sleep", score: recoveryData.sleepScore },
      { name: "nutrition", score: recoveryData.nutritionScore },
      { name: "consistency", score: recoveryData.consistencyScore }
    ];
    
    factors.sort((a, b) => a.score - b.score);
    const weakest = factors[0];
    
    if (weakest.score >= 85) {
      return "Maintain optimal habits";
    }
    
    if (weakest.name === "sleep") {
      return "Increase sleep consistency";
    }
    
    if (weakest.name === "nutrition") {
      if (recommendationData && recommendationData.title === "Increase Protein") {
        return "Meet protein target daily";
      }
      return "Reduce calorie drift";
    }
    
    return "Improve tracking consistency";
  }, [recoveryData.isLocked, recoveryData.sleepScore, recoveryData.nutritionScore, recoveryData.consistencyScore, recommendationData]);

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
            className="text-sm font-light text-white"
          >
            Track recovery, sleep, and training readiness.
          </motion.p>
        </div>

        {/* SECTION 1: Recovery Score Hero */}
        <motion.div 
          initial={{ opacity: 0, scale: 0.95 }}
          animate={{ opacity: 1, scale: 1 }}
          transition={{ duration: 0.6, delay: 0.1 }}
          className="flex flex-col items-center justify-center py-6"
        >
          <div className="relative w-44 h-44 flex items-center justify-center">
            <div className="absolute inset-4 rounded-full bg-gradient-to-b from-white/[0.01] to-transparent blur-md pointer-events-none" />
            <svg width="176" height="176" viewBox="0 0 176 176" className="transform -rotate-90">
              <circle cx="88" cy="88" r="84" fill="none" stroke="rgba(255,255,255,0.02)" strokeWidth="1" />
              <circle cx="88" cy="88" r="76" fill="none" stroke="#0d0d11" strokeWidth="8" />
              <motion.circle 
                cx="88" cy="88" r="76" 
                fill="none" 
                stroke="url(#premiumRecoveryGradient)" 
                strokeWidth="8" 
                strokeLinecap="round"
                strokeDasharray={477}
                initial={{ strokeDashoffset: 477 }}
                animate={{ strokeDashoffset: !recoveryData.isLocked ? 477 - ((recoveryData.finalScore / 100) * 477) : 477 }}
                transition={{ duration: 1.5, ease: [0.16, 1, 0.3, 1], delay: 0.3 }}
                style={{ filter: "drop-shadow(0px 0px 10px rgba(139,92,246,0.35))" }}
              />
              <circle cx="88" cy="88" r="68" fill="none" stroke="rgba(255,255,255,0.03)" strokeWidth="1" />
              <defs>
                <linearGradient id="premiumRecoveryGradient" x1="0%" y1="0%" x2="100%" y2="100%">
                  <stop offset="0%" stopColor="#a78bfa" />
                  <stop offset="50%" stopColor="#8b5cf6" />
                  <stop offset="100%" stopColor="#3b82f6" />
                </linearGradient>
              </defs>
            </svg>
            <div className="absolute inset-0 flex flex-col items-center justify-center">
              <span className="text-5xl font-light tracking-tighter text-white font-sans">{!recoveryData.isLocked ? formatScore(recoveryData.finalScore) : '--'}</span>
            </div>
          </div>
          <div className="mt-4 text-center max-w-xs mx-auto">
            <span className="text-sm font-semibold text-white tracking-widest font-sans uppercase block mb-1">System Readiness Score</span>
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
          className="flex flex-col gap-3.5"
        >
          {/* Top Row: Sleep Engine and Consistency in a 2-column grid */}
          <div className="grid grid-cols-2 gap-3.5">
            {[
              { label: "Sleep Engine", score: recoveryData.sleepScore, icon: <Moon className="w-4 h-4 text-purple-400" /> },
              { label: "Consistency", score: recoveryData.consistencyScore, icon: <ShieldCheck className="w-4 h-4 text-emerald-400" /> }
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
          </div>

          {/* Second Row: Improve Recovery Action Card (Full Width Rectangle) */}
          <button 
            disabled={recoveryData.isLocked}
            onClick={() => setShowRecommendations(true)} 
            className={`w-full p-4 rounded-2xl border transition-all duration-300 relative overflow-hidden group flex items-center justify-between text-left ${
              recoveryData.isLocked 
                ? 'bg-[#0a0a0c] border-white/5 opacity-50 cursor-not-allowed' 
                : 'bg-[#0a0a0c] border-white/5 hover:border-white/10 hover:bg-[#111114]'
            }`}
          >
            <div className="flex items-center gap-4 relative z-10">
               <div className="w-10 h-10 rounded-full bg-white/[0.03] border border-white/5 flex items-center justify-center">
                  <Activity className={`w-5 h-5 ${recoveryData.isLocked ? 'text-zinc-600' : 'text-purple-400'}`} />
               </div>
               <div className="flex flex-col gap-0.5">
                  <span className="text-[10px] uppercase font-sans tracking-[0.15em] text-zinc-500">Action Plan</span>
                  <span className="text-sm font-medium text-white tracking-wide">
                     {recoveryData.isLocked ? "Log data to unlock recommendations" : actionableMessage}
                  </span>
               </div>
            </div>
            {!recoveryData.isLocked && (
               <ChevronDown className="w-5 h-5 text-zinc-500 group-hover:text-white transition-colors duration-200" />
            )}
          </button>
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

