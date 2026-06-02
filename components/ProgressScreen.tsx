import React, { useState, useEffect } from "react";
import { motion, AnimatePresence } from "motion/react";
import { Plus, Check, Target, Activity, Flame, ChevronRight, Apple, X, ChevronDown, Moon, Scale, Trash2 } from "lucide-react";
import { OnboardingAnswers, FoodLog, SleepLog, WeightLog } from "../types";
import { calculatePhysiqueCore } from "../utils/bioCalculators";
import { getAdherenceDate, getAdherenceDateStr, isSameAdherenceDay } from "../utils/timeTracker";
import { formatScore, formatWeight, formatCalories, formatMacro, formatPercentage } from "../utils/formatters";
import { NumericInput } from "./NumericInput";

interface ProgressScreenProps {
  answers: OnboardingAnswers;
  foodLogs: FoodLog[];
  sleepLogs: SleepLog[];
  weightLogs: WeightLog[];
  onAddFoodLog: (log: FoodLog) => void;
  onAddSleepLog: (log: SleepLog) => void;
  onAddWeightLog: (log: WeightLog) => void;
  onDeleteWeightLog: (id: string) => void;
  onDeleteSleepLog: (id: string) => void;
  onScroll?: (e: React.UIEvent<HTMLDivElement>) => void;
}

export function ProgressScreen({ answers, foodLogs, sleepLogs, weightLogs, onAddFoodLog, onAddSleepLog, onAddWeightLog, onDeleteWeightLog, onDeleteSleepLog, onScroll }: ProgressScreenProps) {
  const [showModal, setShowModal] = useState(false);
  const [showSleepModal, setShowSleepModal] = useState(false);
  const [showWeightModal, setShowWeightModal] = useState(false);
  const [showFoodLog, setShowFoodLog] = useState(false);
  const [showSleepLogSection, setShowSleepLogSection] = useState(false);
  const [showWeightSection, setShowWeightSection] = useState(true);
  const [showWeeklySummary, setShowWeeklySummary] = useState(true);
  
  const foodLogRef = React.useRef<HTMLDivElement>(null);
  const sleepLogRef = React.useRef<HTMLDivElement>(null);
  const weightLogRef = React.useRef<HTMLDivElement>(null);
  const weeklySummaryRef = React.useRef<HTMLDivElement>(null);
  
  const [mealName, setMealName] = useState("");
  const [calories, setCalories] = useState<number | "">("");
  const [protein, setProtein] = useState<number | "">("");
  const [carbs, setCarbs] = useState<number | "">("");
  const [fats, setFats] = useState<number | "">("");
  
  const [sleepHours, setSleepHours] = useState<number | "">(8);
  const [sleepMinutes, setSleepMinutes] = useState<number | "">(0);
  const [sleepQuality, setSleepQuality] = useState<'Poor' | 'Fair' | 'Good' | 'Optimal'>('Good');

  const [weightValue, setWeightValue] = useState<number | "">(Math.round(answers.weight) || 75);

  const [currentTime, setCurrentTime] = useState(Date.now());

  useEffect(() => {
    const interval = setInterval(() => setCurrentTime(Date.now()), 60000);
    return () => clearInterval(interval);
  }, []);

  useEffect(() => {
    function handleClickOutside(event: MouseEvent) {
      const target = event.target as Node;
      if (foodLogRef.current && !foodLogRef.current.contains(target)) setShowFoodLog(false);
      if (sleepLogRef.current && !sleepLogRef.current.contains(target)) setShowSleepLogSection(false);
      if (weightLogRef.current && !weightLogRef.current.contains(target)) setShowWeightSection(false);
      if (weeklySummaryRef.current && !weeklySummaryRef.current.contains(target)) setShowWeeklySummary(false);
    }
    document.addEventListener("mousedown", handleClickOutside);
    return () => document.removeEventListener("mousedown", handleClickOutside);
  }, []);

  const handleSave = () => {
    onAddFoodLog({
      id: Date.now().toString(),
      name: mealName || "Custom Meal",
      calories: calories === "" ? 0 : calories,
      protein: protein === "" ? 0 : protein,
      carbs: carbs === "" ? 0 : carbs,
      fats: fats === "" ? 0 : fats,
      timestamp: Date.now()
    });
    setMealName("");
    setCalories("");
    setProtein("");
    setCarbs("");
    setFats("");
    setShowModal(false);
  };

  const handleSaveSleep = () => {
    const hours = typeof sleepHours === "number" ? sleepHours : 0;
    const minutes = typeof sleepMinutes === "number" ? sleepMinutes : 0;
    const total = (hours * 60) + minutes;
    if (isNaN(total) || total < 30 || total > 960) {
      // Invalid length or NaNs - just close modal and ignore
      setShowSleepModal(false);
      return;
    }
    
    onAddSleepLog({
      id: Date.now().toString(),
      totalMinutes: total,
      quality: sleepQuality,
      timestamp: Date.now()
    });
    setSleepHours(8);
    setSleepMinutes(0);
    setSleepQuality('Good');
    setShowSleepModal(false);
  };

  const handleSaveWeight = () => {
    if (weightValue === "" || isNaN(weightValue) || weightValue < 20 || weightValue > 500) {
      setShowWeightModal(false);
      return;
    }
    onAddWeightLog({
      id: Date.now().toString(),
      weight: weightValue,
      timestamp: Date.now()
    });
    setShowWeightModal(false);
  };

  const metrics = React.useMemo(() => {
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

  if (!metrics) return <div className="flex flex-col h-full bg-[#050505]" />;

  const targetCals = metrics.targetCalories;
  const targetPro = metrics.macros.protein.grams;
  const targetCarbs = metrics.macros.carbs.grams;
  const targetFats = metrics.macros.fats.grams;

  // Filter food logs for today only (4:30 AM reset)
  const todayLogs = foodLogs.filter(log => isSameAdherenceDay(log.timestamp, currentTime));

  const consumedCals = todayLogs.reduce((acc, log) => acc + log.calories, 0);
  const consumedPro = todayLogs.reduce((acc, log) => acc + log.protein, 0);
  const consumedCarbs = todayLogs.reduce((acc, log) => acc + log.carbs, 0);
  const consumedFats = todayLogs.reduce((acc, log) => acc + log.fats, 0);

  const remainingCals = targetCals - consumedCals;
  const calPercent = Math.min(100, Math.round((consumedCals / targetCals) * 100));

  const proPercent = Math.min(100, Math.round((consumedPro / targetPro) * 100));
  const carbPercent = Math.min(100, Math.round((consumedCarbs / targetCarbs) * 100));
  const fatPercent = Math.min(100, Math.round((consumedFats / targetFats) * 100));

  const isOverCals = remainingCals < 0;

  // Adherence tracking (Day 1 is today, Day 7 is 6 days ago)
  const adherenceDays = ["Day 1", "Day 2", "Day 3", "Day 4", "Day 5", "Day 6", "Day 7"];
  
  // Calculate if log exists for each of the last 7 adherence days
  const streak = adherenceDays.map((_, i) => {
    const daysAgo = i; // i=0 is Day 1 (today), i=6 is Day 7 (6 days ago)
    const targetDate = getAdherenceDateStr(currentTime - (daysAgo * 24 * 60 * 60 * 1000));
    return foodLogs.some(log => getAdherenceDateStr(log.timestamp) === targetDate);
  });

  const formatSleepTime = (mins: number) => {
    if (typeof mins !== 'number' || isNaN(mins)) return "0h 00m";
    const h = Math.floor(mins / 60);
    const m = mins % 60;
    return `${h}h ${m < 10 ? '0' : ''}${m}m`;
  };

  const sleepGraphData = React.useMemo(() => {
    const arr = [];
    let maxMins = 0;
    let minMins = 9999;
    let hasData = false;
    
    // Sort logs chronologically to map by entry index
    const sortedLogs = [...sleepLogs].sort((a, b) => a.timestamp - b.timestamp);
    
    // Group logs by Adherence Day so multiple logs on the same day are merged into one entry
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
          arr.push({ minutes: dailyTotals[i].minutes, dayOfWeek: dayLabel });
       } else {
          arr.push({ minutes: 0, dayOfWeek: dayLabel });
       }
    }

    arr.forEach(d => {
       if (d.minutes > 0) {
          if (d.minutes > maxMins) maxMins = d.minutes;
          if (d.minutes < minMins) minMins = d.minutes;
          hasData = true;
       }
    });

    if (!hasData) {
        maxMins = 480;
        minMins = 0;
    } else {
        let chartMinHours = Math.floor(minMins / 60) - 1;
        if (chartMinHours < 0) chartMinHours = 0;
        let chartMaxHours = Math.ceil(maxMins / 60) + 1;
        
        if (chartMaxHours <= chartMinHours) {
            chartMaxHours = chartMinHours + 2;
        }
        
        minMins = chartMinHours * 60;
        maxMins = chartMaxHours * 60;
    }

    return { arr, maxMins, minMins, hasData };
  }, [sleepLogs, currentTime]);

  const adherence = React.useMemo(() => {
    const todaySleep = sleepLogs.filter(s => isSameAdherenceDay(s.timestamp, currentTime));
    
    const loggedMeals = todayLogs.length > 0;
    const loggedSleep = todaySleep.length > 0;
    const hitProtein = consumedPro >= targetPro * 0.85; // 85% is reasonable
    const hitCalories = consumedCals > 0 && consumedCals <= targetCals * 1.1; // Cap at 10% over
    
    let score = 0;
    if (loggedMeals) score += 25;
    if (loggedSleep) score += 25;
    if (hitProtein) score += 25;
    if (hitCalories) score += 25;
    
    let pace = "Awaiting Data";
    let paceSub = "Log metrics to calculate physiological trajectory.";
    let paceColor = "text-zinc-400";
    
    if (loggedMeals || loggedSleep) {
      if (score >= 75) {
        pace = "Optimal Pace";
        paceSub = hitCalories ? "Energy balance strictly aligned with physique goals." : "Protein synthesis favored, excellent execution.";
        paceColor = "text-emerald-400";
      } else if (score >= 50) {
        pace = "On Track";
        paceSub = "Consistent, prioritize missing targets for acceleration.";
        paceColor = "text-blue-400";
      } else {
        pace = "Execution Deficit";
        paceSub = "Adherence low. Recalibrate daily habits.";
        paceColor = "text-amber-400";
      }
    }
    
    return { loggedMeals, loggedSleep, hitProtein, hitCalories, score, pace, paceSub, paceColor };
  }, [todayLogs, sleepLogs, consumedCals, consumedPro, targetCals, targetPro]);

  const weightGraphData = React.useMemo(() => {
    const arr: { weight: number; dayOfWeek: string }[] = [];
    let minW = 999;
    let maxW = 0;
    let hasData = false;
    
    // Sort logs chronologically to map by entry index
    const sortedLogs = [...weightLogs].sort((a, b) => a.timestamp - b.timestamp);
    
    // Process unique weight logs (assuming 1 primary entry per week/cycle block)
    const uniqueWeights: number[] = [];
    sortedLogs.forEach(log => {
      // Overwrite if same date, or keep latest
      // The user wants "Entry 1 -> Week 1" strictly. Let's just group by adherence date for cleanliness
       const dateStr = getAdherenceDateStr(log.timestamp);
       const existingIndex = uniqueWeights.findIndex((_, idx) => getAdherenceDateStr(sortedLogs[idx].timestamp) === dateStr);
       if (existingIndex !== -1) {
           uniqueWeights[existingIndex] = log.weight;
       } else {
           if (log.weight > 0) uniqueWeights.push(log.weight);
       }
    });
    
    for (let i = 0; i < 7; i++) {
       const dayLabel = `Week ${i + 1}`;
       if (i < uniqueWeights.length) {
          arr.push({ weight: uniqueWeights[i], dayOfWeek: dayLabel });
          hasData = true;
       } else {
          arr.push({ weight: 0, dayOfWeek: dayLabel });
       }
    }

    arr.forEach(d => {
       if (d.weight > 0) {
           if (d.weight < minW) minW = d.weight;
           if (d.weight > maxW) maxW = d.weight;
       }
    });

    if (!hasData) {
        minW = 0;
        maxW = 0;
    } else {
        let chartMin = Math.floor(minW) - 1;
        let chartMax = Math.ceil(maxW) + 1;
        
        if (chartMax <= chartMin) {
            chartMax = chartMin + 2;
        }
        
        minW = chartMin;
        maxW = chartMax;
    }

    const entriesThisCycle = arr.filter(a => a.weight > 0).length;
    
    return { arr, minW, maxW, hasData, entriesThisCycle };
  }, [weightLogs, currentTime]);

  const calorieGraphData = React.useMemo(() => {
    let firstLogTs = currentTime;
    if (foodLogs.length > 0) {
      firstLogTs = Math.min(...foodLogs.map(l => l.timestamp));
    }

    const startD = getAdherenceDate(firstLogTs);
    startD.setHours(0, 0, 0, 0);

    const currentD = getAdherenceDate(currentTime);
    currentD.setHours(0, 0, 0, 0);

    const msPerDay = 1000 * 60 * 60 * 24;
    const totalDays = Math.round((currentD.getTime() - startD.getTime()) / msPerDay);
    
    // Cycle starts every 7 days. If totalDays is negative (shouldn't happen), default to 0
    const cycleDayIndex = Math.max(0, totalDays) % 7;
    
    const cycleStartD = new Date(currentD.getTime());
    cycleStartD.setDate(cycleStartD.getDate() - cycleDayIndex);

    const arr = [];
    let maxCals = targetCals;
    let totalSurplus = 0;
    
    for (let i = 0; i < 7; i++) {
      const dayD = new Date(cycleStartD.getTime());
      dayD.setDate(cycleStartD.getDate() + i);
      const targetDateStr = dayD.toDateString();
      const displayDate = `Day ${i + 1}`;
      
      arr.push({ dateStr: targetDateStr, calories: 0, displayDate, isFuture: dayD.getTime() > currentD.getTime() });
    }
    
    foodLogs.forEach(log => {
      const logDateStr = getAdherenceDateStr(log.timestamp);
      const match = arr.find(a => a.dateStr === logDateStr);
      if (match) {
        match.calories += log.calories;
      }
    });

    let activeDays = 0;
    arr.forEach(d => {
      if (d.calories > maxCals) maxCals = d.calories;
      if (d.calories > 0) {
        totalSurplus += (d.calories - targetCals);
        activeDays++;
      }
    });

    maxCals = Math.round(maxCals * 1.15); // pad the top

    return { arr, maxCals, avgSurplusDeficit: activeDays > 0 ? totalSurplus / activeDays : 0, activeDays };
  }, [foodLogs, currentTime, targetCals]);

  const projectedWeightChange = React.useMemo(() => {
    if (calorieGraphData.activeDays < 3) return "Insufficient data";
    
    const kgPerWeek = (calorieGraphData.avgSurplusDeficit * 7) / 7700;
    const absChange = formatScore(Math.abs(kgPerWeek));
    
    let text = "";
    if (Math.abs(kgPerWeek) < 0.05) {
      text = "Maintaining current weight";
    } else if (kgPerWeek < 0) {
      text = `Losing ~${absChange} kg/week`;
    } else {
      text = `Gaining ~${absChange} kg/week`;
    }

    if (calorieGraphData.activeDays < 7) {
      return `Preliminary estimate: ${text}`;
    }
    return text;
  }, [calorieGraphData.avgSurplusDeficit, calorieGraphData.activeDays]);

  const hasLoggedWeightThisWeek = React.useMemo(() => {
    if (weightLogs.length === 0) return false;
    
    let firstLogTs = currentTime;
    if (weightLogs.length > 0) {
      firstLogTs = Math.min(...weightLogs.map(l => l.timestamp));
    }

    const startD = getAdherenceDate(firstLogTs);
    startD.setHours(0, 0, 0, 0);

    const currentD = getAdherenceDate(currentTime);
    currentD.setHours(0, 0, 0, 0);

    const msPerDay = 1000 * 60 * 60 * 24;
    const totalDays = Math.round((currentD.getTime() - startD.getTime()) / msPerDay);
    
    const cycleDayIndex = Math.max(0, totalDays) % 7;
    
    const cycleStartD = new Date(currentD.getTime());
    cycleStartD.setDate(cycleStartD.getDate() - cycleDayIndex);
    
    const cycleStartTs = cycleStartD.getTime();
    
    // Check if any weight log is within the current 7-day cycle
    return weightLogs.some(l => {
      const logD = getAdherenceDate(l.timestamp);
      return logD.getTime() >= cycleStartTs;
    });
  }, [weightLogs, currentTime]);

  const hasLoggedSleepToday = React.useMemo(() => {
    return sleepLogs.some(s => isSameAdherenceDay(s.timestamp, currentTime));
  }, [sleepLogs, currentTime]);

  return (
    <div onScroll={onScroll} className="flex flex-col h-full bg-[#050505] text-zinc-100 no-scrollbar relative overflow-y-auto w-full p-6" style={{ paddingBottom: 'calc(4.5rem + env(safe-area-inset-bottom))' }}>
      <div className="relative z-10 flex flex-col space-y-8 max-w-lg mx-auto w-full pt-4">

        {/* Header */}
        <div className="flex flex-col items-start gap-1">
          <motion.h1 
            initial={{ opacity: 0, y: 10 }}
            animate={{ opacity: 1, y: 0 }}
            transition={{ duration: 0.6, ease: [0.16, 1, 0.3, 1] }}
            className="text-3xl font-light tracking-tight text-white mb-2"
          >
            Progress & Macros
          </motion.h1>
          <motion.p 
            initial={{ opacity: 0, y: 10 }}
            animate={{ opacity: 1, y: 0 }}
            transition={{ duration: 0.6, delay: 0.1, ease: [0.16, 1, 0.3, 1] }}
            className="text-sm font-light text-zinc-500 max-w-sm"
          >
            Track your energy balance, macronutrient targets, and execution consistency.
          </motion.p>
        </div>

        {/* NEW SECTION: Goal Pace Indicator */}
        <motion.div 
          initial={{ opacity: 0, y: 20 }}
          animate={{ opacity: 1, y: 0 }}
          transition={{ duration: 0.6, delay: 0.15 }}
          className="flex flex-col border border-white/5 bg-[#0a0a0a]/80 p-5 rounded-2xl relative overflow-hidden"
        >
          <div className="absolute inset-0 bg-gradient-to-r from-emerald-500/[0.02] to-sky-500/[0.02] pointer-events-none" />
          <div className="flex items-center justify-between mb-2">
            <span className="text-[10px] uppercase font-sans tracking-[0.2em] text-zinc-500">Biological Trajectory</span>
            <span className={`text-[10px] font-mono tracking-wider ${adherence.paceColor}`}>{adherence.pace}</span>
          </div>
          <p className="text-sm font-light text-zinc-300 leading-relaxed max-w-[90%]">
            {adherence.paceSub}
          </p>
        </motion.div>

        {/* NEW SECTION: Habit Completion Row */}
        <motion.div 
          initial={{ opacity: 0, y: 20 }}
          animate={{ opacity: 1, y: 0 }}
          transition={{ duration: 0.6, delay: 0.2 }}
          className="flex flex-col gap-3"
        >
          <span className="text-[10px] uppercase font-sans tracking-[0.1em] text-zinc-500">Daily Execution</span>
          <div className="grid grid-cols-2 md:grid-cols-4 gap-2">
            {[
              { label: "Logged Meals", hit: adherence.loggedMeals },
              { label: "Logged Sleep", hit: adherence.loggedSleep },
              { label: "Protein Goal", hit: adherence.hitProtein },
              { label: "Calorie Target", hit: adherence.hitCalories }
            ].map((habit, i) => (
              <div key={i} className={`flex items-center gap-2 p-3 rounded-xl border ${habit.hit ? 'border-white/10 bg-white/5 text-white' : 'border-white/5 bg-[#0a0a0a] text-zinc-500'}`}>
                <div className={`w-4 h-4 rounded-full flex items-center justify-center shrink-0 border ${habit.hit ? 'bg-emerald-500/20 border-emerald-500/50' : 'bg-transparent border-zinc-700'}`}>
                  {habit.hit && <Check className="w-2.5 h-2.5 text-emerald-400" />}
                </div>
                <span className="text-[10px] font-sans tracking-wide truncate">{habit.label}</span>
              </div>
            ))}
          </div>
        </motion.div>

        {/* SECTION 1: Daily Energy Status */}
        <motion.div 
          initial={{ opacity: 0, y: 20 }}
          animate={{ opacity: 1, y: 0 }}
          transition={{ duration: 0.6, delay: 0.3 }}
          className="relative rounded-3xl border border-white/10 bg-[#0C0C0C]/80 p-8 overflow-hidden flex flex-col items-center text-center group"
        >
          <div className="absolute top-0 right-0 w-64 h-64 bg-blue-500/5 blur-[80px] rounded-full pointer-events-none" />
          <div className="absolute inset-x-0 bottom-0 h-1 bg-white/5">
            <motion.div 
              initial={{ width: 0 }} 
              animate={{ width: `${calPercent}%` }} 
              transition={{ duration: 1.5, ease: "easeOut" }}
              className={`h-full ${isOverCals ? 'bg-red-500 shadow-[0_0_10px_rgba(239,68,68,0.5)]' : 'bg-blue-500 shadow-[0_0_10px_rgba(59,130,246,0.5)]'}`} 
            />
          </div>

          <span className="text-[10px] uppercase font-sans tracking-[0.2em] text-zinc-500 mb-6 flex items-center gap-1.5">
            <Flame className="w-3 h-3" />
            Energy Balance
          </span>
          
          <div className="flex flex-col items-center justify-center mb-6 relative">
            <div className="text-5xl font-light tracking-tighter text-white flex items-baseline gap-1">
              {consumedCals}
              <span className="text-lg text-zinc-500">/ {targetCals}</span>
            </div>
            <span className="text-xs text-zinc-500 mt-2 font-sans tracking-wide">KCAL CONSUMED</span>
          </div>

          <div className={`px-4 py-1.5 rounded-full border border-white/5 backdrop-blur-sm text-[10px] font-sans tracking-wider uppercase flex items-center gap-1.5 ${isOverCals ? 'bg-red-500/10 text-red-400' : 'bg-emerald-500/10 text-emerald-400'}`}>
            {isOverCals ? (
              <>OVER TARGET BY {Math.abs(remainingCals)} KCAL</>
            ) : (
              <>{remainingCals} KCAL REMAINING</>
            )}
          </div>
        </motion.div>

        {/* SECTION 1.5: 7-Day Calorie Adherence */}
        <motion.div 
          initial={{ opacity: 0, y: 20 }}
          animate={{ opacity: 1, y: 0 }}
          transition={{ duration: 0.6, delay: 0.35 }}
          className="flex flex-col gap-4"
        >
          <div className="flex justify-between items-end">
            <span className="text-[10px] uppercase font-sans tracking-[0.1em] text-zinc-500">7-Day Calorie Adherence</span>
          </div>
          
          <div className="rounded-[24px] border border-white/5 bg-[#0A0A0A] p-6 overflow-hidden relative group">
            <div className="relative h-40 pt-4 pb-8 flex items-end justify-between space-x-1">
              {/* Chart Coordinate Container */}
              <div className="absolute inset-x-0 bottom-8 top-4 flex items-end justify-between">
                {/* Target Line (properly aligned relative to bars) */}
                <div 
                  className="absolute left-0 right-0 border-t border-dashed border-red-500/0 z-0 pointer-events-none"
                  style={{ bottom: `${(targetCals / calorieGraphData.maxCals) * 100}%` }} 
                >
                  <div className="absolute -top-3.5 left-0 font-sans tracking-widest text-[8px] text-white/50">TARGET {targetCals}</div>
                  <div className="absolute top-0 left-0 right-0 border-t border-dashed border-white/30" />
                </div>
                
                {calorieGraphData.arr.map((day, i) => {
                   const heightPct = Math.min(100, Math.max(2, (day.calories / calorieGraphData.maxCals) * 100));
                   const isOver = day.calories > targetCals + 100;
                   return (
                     <div key={i} className="flex flex-col items-center flex-1 group relative z-10 h-full justify-end">
                        {day.calories > 0 ? (
                           <div 
                             className={`w-full max-w-[12px] rounded-t-sm transition-all duration-500 group-hover:scale-105 opacity-100 relative flex justify-center ${isOver ? 'bg-red-500 shadow-[0_0_15px_rgba(239,68,68,0.4)]' : 'bg-white shadow-[0_0_10px_rgba(255,255,255,0.15)]'}`} 
                             style={{ height: `${heightPct}%` }}
                           >
                             <span className="absolute bottom-full mb-1.5 text-[9px] text-white font-sans whitespace-nowrap tracking-tighter">
                               {day.calories}
                             </span>
                           </div>
                        ) : (
                           <div className="w-[12px] h-[2px] bg-white/5 rounded-full" />
                        )}
                        <span className="absolute top-full mt-2 text-[9px] font-sans text-zinc-500 uppercase">{day.displayDate}</span>
                     </div>
                   )
                })}
              </div>
            </div>

            <div className="mt-2 pt-4 border-t border-white/5 flex items-center justify-between">
              <span className="text-[10px] font-sans uppercase tracking-wider text-zinc-500">Projected Trend</span>
              <span className={`text-[11px] font-sans tracking-wide ${projectedWeightChange === 'Insufficient data' ? 'text-zinc-500' : 'text-white'}`}>
                {projectedWeightChange}
              </span>
            </div>
          </div>
        </motion.div>

        {/* SECTION 2: Daily Macro Tracker */}
        <motion.div 
          initial={{ opacity: 0, y: 20 }}
          animate={{ opacity: 1, y: 0 }}
          transition={{ duration: 0.6, delay: 0.4 }}
          className="flex flex-col gap-4"
        >
          <div className="flex justify-between items-end">
            <span className="text-[10px] uppercase font-sans tracking-[0.1em] text-zinc-500">Macro Compliance</span>
          </div>
          
          <div className="flex flex-col gap-4">
            {/* Protein */}
            <div className="flex flex-col gap-2">
              <div className="flex justify-between items-center font-sans">
                <span className="text-xs text-zinc-300 font-medium">Protein</span>
                <span className="text-xs text-zinc-400">
                  <span className="text-white font-medium">{formatScore(consumedPro)}g</span> / {formatScore(targetPro)}g
                </span>
              </div>
              <div className="w-full h-2 bg-white/5 rounded-full overflow-hidden relative">
                <motion.div 
                  initial={{ width: 0 }} 
                  animate={{ width: `${proPercent}%` }} 
                  transition={{ duration: 1, delay: 0.5 }}
                  className={`h-full rounded-full ${consumedPro > targetPro ? 'bg-orange-400' : 'bg-white'}`} 
                />
              </div>
            </div>

            {/* Carbs */}
            <div className="flex flex-col gap-2">
              <div className="flex justify-between items-center font-sans">
                <span className="text-xs text-zinc-300 font-medium">Carbs</span>
                <span className="text-xs text-zinc-400">
                  <span className="text-white font-medium">{formatScore(consumedCarbs)}g</span> / {formatScore(targetCarbs)}g
                </span>
              </div>
              <div className="w-full h-2 bg-white/5 rounded-full overflow-hidden relative">
                <motion.div 
                   initial={{ width: 0 }} 
                   animate={{ width: `${carbPercent}%` }} 
                   transition={{ duration: 1, delay: 0.6 }}
                  className={`h-full rounded-full ${consumedCarbs > targetCarbs ? 'bg-orange-400' : 'bg-sky-400'}`} 
                />
              </div>
            </div>

            {/* Fats */}
            <div className="flex flex-col gap-2">
              <div className="flex justify-between items-center font-sans">
                <span className="text-xs text-zinc-300 font-medium">Fats</span>
                <span className="text-xs text-zinc-400">
                  <span className="text-white font-medium">{formatScore(consumedFats)}g</span> / {formatScore(targetFats)}g
                </span>
              </div>
              <div className="w-full h-2 bg-white/5 rounded-full overflow-hidden relative">
                <motion.div 
                   initial={{ width: 0 }} 
                   animate={{ width: `${fatPercent}%` }} 
                   transition={{ duration: 1, delay: 0.7 }}
                  className={`h-full rounded-full ${consumedFats > targetFats ? 'bg-orange-400' : 'bg-indigo-400'}`} 
                />
              </div>
            </div>
          </div>
        </motion.div>

        {/* SECTION 5: Daily Performance Summary */}
        <motion.div 
          initial={{ opacity: 0, y: 20 }}
          animate={{ opacity: 1, y: 0 }}
          transition={{ duration: 0.6, delay: 0.5 }}
          className="flex flex-col gap-3 relative rounded-[20px] border border-white/5 bg-[#0C0C0C]/50 p-5 mt-2"
        >
          <div className="flex items-center gap-2 mb-1">
             <Target className="w-4 h-4 text-zinc-400" />
             <span className="text-[10px] uppercase font-sans tracking-widest text-zinc-400">Daily Insight</span>
          </div>
          <p className="text-xs text-zinc-300 leading-relaxed font-light">
            {todayLogs.length === 0 ? "Awaiting nutritional entries to analyze your adherence." :
              isOverCals ? (
               "Caloric target exceeded slightly. Ensure protein targets are prioritized to optimize muscle preservation or growth. Monitor late-day carb intake."
            ) : (
               "Excellent calibration. You are maintaining a precise adherence range. Continue utilizing lean protein sources to sustain energy outputs."
            )}
          </p>
        </motion.div>

        {/* SECTION 3: Food Log Preview */}
        <motion.div 
          initial={{ opacity: 0, y: 20 }}
          animate={{ opacity: 1, y: 0 }}
          transition={{ duration: 0.6, delay: 0.6 }}
          className="mt-2"
        >
          <div ref={foodLogRef} className="border border-white/5 rounded-2xl overflow-hidden bg-[#0A0A0A]/80 shadow-[inset_0_1px_rgba(255,255,255,0.02)] relative group">
            <div className="absolute inset-0 bg-gradient-to-r from-indigo-500/[0.08] to-sky-500/[0.08] pointer-events-none" />
            <button 
              onClick={() => setShowFoodLog(!showFoodLog)}
              className="w-full flex justify-between items-center p-4 text-left bg-white/[0.04] hover:bg-white/[0.08] transition-colors duration-200 relative z-10"
            >
              <div className="flex items-center gap-2">
                <Apple className="w-4 h-4 text-sky-400" />
                <div className="space-y-0.5">
                  <span className="text-xs uppercase font-semibold tracking-wider text-white">Daily Food Log</span>
                  <p className="text-[10px] text-zinc-500 font-sans">{todayLogs.length} entries recorded today</p>
                </div>
              </div>
              <ChevronDown className={`w-4 h-4 text-zinc-400 transition-transform duration-200 ${showFoodLog ? 'rotate-180' : ''}`} />
            </button>
            
            <AnimatePresence>
            {showFoodLog && (
              <motion.div 
                initial={{ height: 0, opacity: 0 }}
                animate={{ height: "auto", opacity: 1 }}
                exit={{ height: 0, opacity: 0 }}
                transition={{ duration: 0.2, ease: "easeInOut" }}
                className="overflow-hidden"
              >
                <div className="p-4 border-t border-white/5 space-y-4 bg-black/40 relative z-10">
                  <div className="flex justify-between items-end">
                    <span className="text-[10px] uppercase font-sans tracking-[0.1em] text-zinc-500">Recorded Meals</span>
                    {todayLogs.length >= 10 ? (
                       <span className="text-[10px] uppercase font-sans tracking-[0.1em] text-zinc-500 bg-white/5 px-3 py-1.5 rounded-full border border-white/5">
                         Daily food entry limit reached
                       </span>
                    ) : (
                       <button 
                         onClick={(e) => { e.stopPropagation(); setShowModal(true); }}
                         className="text-[10px] uppercase font-sans tracking-[0.1em] text-white flex items-center gap-1 bg-white/5 hover:bg-white/10 px-3 py-1.5 rounded-full transition-all border border-white/5 disabled:opacity-50"
                       >
                         <Plus className="w-3 h-3" />
                         Add Item
                       </button>
                    )}
                  </div>
                  
                  <div className="flex flex-col gap-2">
                    {todayLogs.length === 0 ? (
                       <div className="p-8 rounded-[16px] bg-[#0A0A0A] border border-white/5 flex flex-col items-center justify-center text-center space-y-3">
                         <div className="w-12 h-12 rounded-full bg-white/5 flex items-center justify-center">
                           <Apple className="w-5 h-5 text-zinc-600" />
                         </div>
                         <p className="text-xs text-zinc-500 font-light max-w-[200px]">
                           No meals logged today.
                         </p>
                       </div>
                    ) : todayLogs.map((log) => (
                      <div key={log.id} className="p-4 rounded-[16px] bg-[#0A0A0A] border border-white/5 flex justify-between items-center hover:bg-[#0C0C0C] transition-colors cursor-pointer group">
                        <div className="flex items-center gap-3">
                          <div className="w-10 h-10 rounded-full bg-white/[0.03] border border-white/5 flex items-center justify-center">
                            <Apple className="w-4 h-4 text-zinc-500" />
                          </div>
                          <div className="flex flex-col">
                            <span className="text-sm text-zinc-200 font-light">{log.name}</span>
                            <span className="text-[10px] font-sans text-zinc-500 uppercase tracking-wider">{log.calories} KCAL</span>
                          </div>
                        </div>
                        <div className="flex items-center gap-4">
                           <div className="flex flex-col items-end gap-1">
                             <span className="text-[9px] uppercase font-sans tracking-widest text-zinc-500">P:{formatScore(log.protein)} / C:{formatScore(log.carbs)} / F:{formatScore(log.fats)}</span>
                           </div>
                           <ChevronRight className="w-4 h-4 text-zinc-600 group-hover:text-white transition-colors" />
                        </div>
                      </div>
                    ))}
                  </div>
                </div>
              </motion.div>
            )}
            </AnimatePresence>
          </div>
        </motion.div>

        {/* SECTION 4: Sleep Log Preview */}
        <motion.div 
          initial={{ opacity: 0, y: 20 }}
          animate={{ opacity: 1, y: 0 }}
          transition={{ duration: 0.6, delay: 0.7 }}
          className="mt-2"
        >
          <div ref={sleepLogRef} className="border border-white/5 rounded-2xl overflow-hidden bg-[#0A0A0A]/80 shadow-[inset_0_1px_rgba(255,255,255,0.02)] relative group">
            <div className="absolute inset-0 bg-gradient-to-r from-purple-500/[0.08] to-violet-500/[0.08] pointer-events-none" />
            <button 
              onClick={() => setShowSleepLogSection(!showSleepLogSection)}
              className="w-full flex justify-between items-center p-4 text-left bg-white/[0.04] hover:bg-white/[0.08] transition-colors duration-200 relative z-10"
            >
              <div className="flex items-center gap-2">
                <Moon className="w-4 h-4 text-purple-400" />
                <div className="space-y-0.5">
                  <span className="text-xs uppercase font-semibold tracking-wider text-white">Daily Sleep Log</span>
                  <p className="text-[10px] text-zinc-500 font-sans">{sleepLogs.length} entries recorded total</p>
                </div>
              </div>
              <ChevronDown className={`w-4 h-4 text-zinc-400 transition-transform duration-200 ${showSleepLogSection ? 'rotate-180' : ''}`} />
            </button>
            
            <AnimatePresence>
            {showSleepLogSection && (
              <motion.div 
                initial={{ height: 0, opacity: 0 }}
                animate={{ height: "auto", opacity: 1 }}
                exit={{ height: 0, opacity: 0 }}
                transition={{ duration: 0.2, ease: "easeInOut" }}
                className="overflow-hidden"
              >
                <div className="p-4 border-t border-white/5 space-y-4 bg-black/40 relative z-10">
                  <div className="flex justify-between items-end">
                    <span className="text-[10px] uppercase font-sans tracking-[0.1em] text-zinc-500">Recorded Sessions</span>
                    {hasLoggedSleepToday ? (
                       <span className="text-[10px] uppercase font-sans tracking-[0.1em] text-zinc-500 bg-white/5 px-3 py-1.5 rounded-full border border-white/5">
                         Sleep logged for cycle
                       </span>
                    ) : (
                       <button 
                         onClick={(e) => { e.stopPropagation(); setShowSleepModal(true); }}
                         className="text-[10px] uppercase font-sans tracking-[0.1em] text-white flex items-center gap-1 bg-white/5 hover:bg-white/10 px-3 py-1.5 rounded-full transition-all border border-white/5 disabled:opacity-50"
                       >
                         <Plus className="w-3 h-3" />
                         Add Record
                       </button>
                    )}
                  </div>
                  
                  <div className="flex flex-col gap-2">
                    <div className="flex items-end justify-between gap-1 h-32 pt-8 pb-2 mt-2 mb-4 border-b border-white/5">
                      {sleepGraphData.arr.map((day, i) => {
                         let heightPct = 0;
                         if (day.minutes > 0) {
                             if (sleepGraphData.maxMins === sleepGraphData.minMins) {
                                 heightPct = 50;
                             } else {
                                 const Math_max = Math.max;
                                 const range = sleepGraphData.maxMins - sleepGraphData.minMins;
                                 const ratio = (day.minutes - sleepGraphData.minMins) / range;
                                 heightPct = 10 + Math_max(0, ratio * 90);
                             }
                         }
                         return (
                           <div key={i} className="flex flex-col items-center gap-2 flex-1 group relative">
                             <div className="w-full relative flex items-end justify-center h-24">
                               {day.minutes > 0 ? (
                                  <div 
                                    className="w-full max-w-[12px] bg-gradient-to-t from-purple-500 to-fuchsia-300 rounded-t-sm transition-all duration-500 group-hover:scale-105 opacity-100 shadow-[0_0_15px_rgba(217,70,239,0.7)] relative flex justify-center" 
                                    style={{ height: `${heightPct}%` }}
                                  >
                                    <span className="absolute bottom-full mb-1.5 text-[9px] text-white font-sans whitespace-nowrap tracking-tighter">
                                      {formatSleepTime(day.minutes).replace(' 00m', '')}
                                    </span>
                                  </div>
                               ) : (
                                  <div className="w-[12px] h-[2px] bg-white/5 rounded-full" />
                               )}
                             </div>
                             <span className={`text-[9px] font-sans uppercase ${day.minutes > 0 ? 'text-white font-medium' : 'text-zinc-500'}`}>{day.dayOfWeek}</span>
                           </div>
                         )
                      })}
                    </div>

                    {sleepLogs.length === 0 ? (
                       <div className="p-8 rounded-[16px] bg-[#0A0A0A] border border-white/5 flex flex-col items-center justify-center text-center space-y-3">
                         <div className="w-12 h-12 rounded-full bg-white/5 flex items-center justify-center">
                           <Moon className="w-5 h-5 text-zinc-600" />
                         </div>
                         <p className="text-xs text-zinc-500 font-light max-w-[200px]">
                           No sleep records logged.
                         </p>
                       </div>
                    ) : sleepLogs.slice().reverse().map((log) => (
                      <div key={log.id} className="p-4 rounded-[16px] bg-[#0A0A0A] border border-white/5 flex flex-col gap-2 relative overflow-hidden group">
                        <div className="absolute inset-0 bg-gradient-to-r from-purple-500/[0.015] to-transparent pointer-events-none" />
                        <div className="flex justify-between items-center relative z-10">
                          <div className="flex items-center gap-2">
                            <Moon className="w-4 h-4 text-purple-400" />
                            <span className="text-sm text-zinc-200 font-light">{new Date(log.timestamp).toLocaleDateString()}</span>
                          </div>
                          <div className="flex items-center gap-3">
                            <span className="text-xs text-zinc-400 font-sans">{formatSleepTime(log.totalMinutes)}</span>
                            <button onClick={() => onDeleteSleepLog(log.id)} className="text-zinc-600 hover:text-red-400 transition-colors">
                              <Trash2 className="w-3.5 h-3.5" />
                            </button>
                          </div>
                        </div>
                        <div className="flex justify-between items-center relative z-10">
                          <span className="text-[10px] uppercase font-sans tracking-widest text-zinc-500">Quality: {log.quality}</span>
                        </div>
                      </div>
                    ))}
                  </div>
                </div>
              </motion.div>
            )}
            </AnimatePresence>
          </div>
        </motion.div>

        {/* NEW SECTION: Weekly Bodyweight Trend */}
        <motion.div 
          initial={{ opacity: 0, y: 20 }}
          animate={{ opacity: 1, y: 0 }}
          transition={{ duration: 0.6, delay: 0.6 }}
          className="mt-2"
        >
          <div ref={weightLogRef} className="border border-white/5 rounded-2xl overflow-hidden bg-[#0A0A0A]/80 shadow-[inset_0_1px_rgba(255,255,255,0.02)] relative group">
            <div className="absolute inset-0 bg-gradient-to-r from-emerald-500/[0.08] to-teal-500/[0.08] pointer-events-none" />
            <button 
              onClick={() => setShowWeightSection(!showWeightSection)}
              className="w-full flex justify-between items-center p-4 text-left bg-white/[0.04] hover:bg-white/[0.08] transition-colors duration-200 relative z-10"
            >
              <div className="flex items-center gap-2">
                <Scale className="w-4 h-4 text-emerald-400" />
                <div className="space-y-0.5">
                  <span className="text-xs uppercase font-semibold tracking-wider text-white">Weekly Weight Trend</span>
                  <p className="text-[10px] text-zinc-500 font-sans">{weightGraphData.entriesThisCycle} entries recorded this cycle</p>
                </div>
              </div>
              <ChevronDown className={`w-4 h-4 text-zinc-400 transition-transform duration-200 ${showWeightSection ? 'rotate-180' : ''}`} />
            </button>
            <AnimatePresence>
            {showWeightSection && (
              <motion.div
                initial={{ height: 0, opacity: 0 }}
                animate={{ height: "auto", opacity: 1 }}
                exit={{ height: 0, opacity: 0 }}
                transition={{ duration: 0.3 }}
                className="overflow-hidden relative z-10"
              >
                <div className="p-4 bg-black/40 backdrop-blur-sm border-t border-white/5">
                  
                  <div className="flex justify-between items-end">
                    <span className="text-[10px] uppercase font-sans tracking-[0.1em] text-zinc-500">Recorded Sessions</span>
                    {hasLoggedWeightThisWeek ? (
                       <span className="text-[10px] uppercase font-sans tracking-[0.1em] text-zinc-500 bg-white/5 px-3 py-1.5 rounded-full border border-white/5">
                         Weight logged for cycle
                       </span>
                    ) : (
                       <button 
                         onClick={(e) => { e.stopPropagation(); setShowWeightModal(true); }}
                         className="text-[10px] uppercase font-sans tracking-[0.1em] text-white flex items-center gap-1 bg-white/5 hover:bg-white/10 px-3 py-1.5 rounded-full transition-all border border-white/5 disabled:opacity-50"
                       >
                         <Plus className="w-3 h-3" />
                         Add Record
                       </button>
                    )}
                  </div>
                  
                  <div className="flex flex-col gap-2">
                    <div className="flex items-end justify-between gap-1 h-32 pt-8 pb-2 mt-2 mb-4 border-b border-white/5">
                      {weightGraphData.arr.map((day, i) => {
                         let heightPct = 0;
                         if (day.weight > 0) {
                             if (weightGraphData.maxW === weightGraphData.minW) {
                                 heightPct = 50;
                             } else {
                                 const Math_max = Math.max;
                                 const range = weightGraphData.maxW - weightGraphData.minW;
                                 const ratio = (day.weight - weightGraphData.minW) / range;
                                 heightPct = 10 + Math_max(0, ratio * 90);
                             }
                         }
                         
                         return (
                           <div key={i} className="flex flex-col items-center gap-2 flex-1 group relative">
                             <div className="w-full relative flex items-end justify-center h-24">
                               {day.weight > 0 ? (
                                  <div 
                                    className="w-full max-w-[12px] bg-gradient-to-t from-emerald-500 to-emerald-300 rounded-t-sm transition-all duration-500 group-hover:scale-105 opacity-100 shadow-[0_0_15px_rgba(16,185,129,0.7)] relative flex justify-center" 
                                    style={{ height: `${heightPct}%` }}
                                  >
                                    <span className="absolute bottom-full mb-1.5 text-[9px] text-white font-sans whitespace-nowrap tracking-tighter">
                                      {formatWeight(day.weight)}
                                    </span>
                                  </div>
                               ) : (
                                  <div className="w-[12px] h-[2px] bg-white/5 rounded-full" />
                               )}
                             </div>
                             <span className={`text-[9px] font-sans uppercase ${i === 0 ? 'text-white font-medium' : 'text-zinc-500'}`}>{day.dayOfWeek}</span>
                           </div>
                         )
                      })}
                    </div>

                    {weightLogs.length === 0 ? (
                       <div className="p-8 rounded-[16px] bg-[#0A0A0A] border border-white/5 flex flex-col items-center justify-center text-center space-y-3">
                         <div className="w-12 h-12 rounded-full bg-white/5 flex items-center justify-center">
                           <Scale className="w-5 h-5 text-zinc-600" />
                         </div>
                         <p className="text-xs text-zinc-500 font-light max-w-[200px]">
                           No weight records logged.
                         </p>
                       </div>
                    ) : weightLogs.slice().reverse().map((log) => (
                      <div key={log.id} className="p-4 rounded-[16px] bg-[#0A0A0A] border border-white/5 flex flex-col gap-2 relative overflow-hidden group">
                        <div className="absolute inset-0 bg-gradient-to-r from-emerald-500/[0.015] to-transparent pointer-events-none" />
                        <div className="flex justify-between items-center relative z-10">
                          <div className="flex items-center gap-2">
                            <Scale className="w-4 h-4 text-emerald-400" />
                            <span className="text-sm text-zinc-200 font-light">{new Date(log.timestamp).toLocaleDateString()}</span>
                          </div>
                          <div className="flex items-center gap-3">
                            <span className="text-xs text-zinc-400 font-sans">{formatWeight(log.weight)}</span>
                            <button onClick={() => onDeleteWeightLog(log.id)} className="text-zinc-600 hover:text-red-400 transition-colors">
                              <Trash2 className="w-3.5 h-3.5" />
                            </button>
                          </div>
                        </div>
                      </div>
                    ))}
                  </div>
                </div>
              </motion.div>
            )}
            </AnimatePresence>
          </div>
        </motion.div>

        {/* NEW SECTION: Weekly Summary Card */}
        <motion.div 
          initial={{ opacity: 0, y: 20 }}
          animate={{ opacity: 1, y: 0 }}
          transition={{ duration: 0.6, delay: 0.7 }}
          className="mt-2"
        >
          <div ref={weeklySummaryRef} className="border border-white/5 rounded-2xl overflow-hidden bg-[#0A0A0A]/80 shadow-[inset_0_1px_rgba(255,255,255,0.02)] relative group">
            <div className="absolute inset-0 bg-gradient-to-r from-white/[0.08] to-zinc-500/[0.08] pointer-events-none" />
            <button 
              onClick={() => setShowWeeklySummary(!showWeeklySummary)}
              className="w-full flex justify-between items-center p-4 text-left bg-white/[0.04] hover:bg-white/[0.08] transition-colors duration-200 relative z-10"
            >
              <div className="flex items-center gap-2">
                <Activity className="w-4 h-4 text-zinc-400" />
                <div className="space-y-0.5">
                  <span className="text-xs uppercase font-semibold tracking-wider text-white">7-Day Aggregation</span>
                  <p className="text-[10px] text-zinc-500 font-sans">Performance & Adherence Averages</p>
                </div>
              </div>
              <ChevronDown className={`w-4 h-4 text-zinc-400 transition-transform duration-200 ${showWeeklySummary ? 'rotate-180' : ''}`} />
            </button>
            <AnimatePresence>
            {showWeeklySummary && (
              <motion.div
                initial={{ height: 0, opacity: 0 }}
                animate={{ height: "auto", opacity: 1 }}
                exit={{ height: 0, opacity: 0 }}
                transition={{ duration: 0.3 }}
                className="overflow-hidden relative z-10"
              >
                <div className="p-4 bg-black/40 backdrop-blur-sm border-t border-white/5">
                  {sleepLogs.length > 0 || foodLogs.length > 0 || weightLogs.length > 0 ? (
                    <div className="grid grid-cols-2 gap-2">
                      <div className="p-4 bg-[#0a0a0a] rounded-xl border border-white/5 flex flex-col gap-1">
                        <span className="text-[10px] uppercase font-sans tracking-wider text-zinc-500">Weekly Sleep</span>
                        <span className="text-lg font-light text-white">{sleepLogs.length > 0 ? formatSleepTime(Math.round(sleepLogs.reduce((acc, l) => acc + l.totalMinutes, 0) / sleepLogs.length)) : 'No Data'}</span>
                      </div>
                      <div className="p-4 bg-[#0a0a0a] rounded-xl border border-white/5 flex flex-col gap-1">
                        <span className="text-[10px] uppercase font-sans tracking-wider text-zinc-500">Energy Int.</span>
                        <span className="text-lg font-light text-white">{foodLogs.length > 0 ? Math.round(foodLogs.reduce((acc, l) => acc + l.calories, 0) / Math.max(1, new Set(foodLogs.map(l => getAdherenceDateStr(l.timestamp))).size)) : 'No Data'} <span className="text-xs text-zinc-500">kcal</span></span>
                      </div>
                      <div className="p-4 bg-[#0a0a0a] rounded-xl border border-white/5 flex flex-col gap-1">
                        <span className="text-[10px] uppercase font-sans tracking-wider text-zinc-500">Protein Syn.</span>
                        <span className="text-lg font-light text-white">{foodLogs.length > 0 ? Math.round(foodLogs.reduce((acc, l) => acc + l.protein, 0) / Math.max(1, new Set(foodLogs.map(l => getAdherenceDateStr(l.timestamp))).size)) : 'No Data'} <span className="text-xs text-zinc-500">g</span></span>
                      </div>
                      <div className="p-4 bg-[#0a0a0a] rounded-xl border border-white/5 flex flex-col gap-1">
                        <span className="text-[10px] uppercase font-sans tracking-wider text-zinc-500">Adherence</span>
                        <span className="text-lg font-light text-white">{adherence.score}%</span>
                      </div>
                    </div>
                  ) : (
                    <div className="flex items-center justify-center p-6 bg-[#0a0a0a] rounded-xl border border-white/5">
                      <span className="text-xs font-light text-zinc-500 text-center">More data required to generate averages.</span>
                    </div>
                  )}
                </div>
              </motion.div>
            )}
            </AnimatePresence>
          </div>
        </motion.div>

      </div>

      {/* Modal */}
      <AnimatePresence>
        {showModal && (
          <div className="fixed inset-0 z-50 flex items-center justify-center p-4">
            <motion.div 
              initial={{ opacity: 0 }} 
              animate={{ opacity: 1 }} 
              exit={{ opacity: 0 }} 
              className="absolute inset-0 bg-black/80 backdrop-blur-sm"
              onClick={() => setShowModal(false)}
            />
            <motion.div 
              initial={{ opacity: 0, scale: 0.95, y: 20 }} 
              animate={{ opacity: 1, scale: 1, y: 0 }} 
              exit={{ opacity: 0, scale: 0.95, y: 20 }}
              className="relative w-full max-w-sm bg-[#0C0C0C] border border-white/10 rounded-3xl p-6 shadow-2xl flex flex-col gap-6"
            >
              <div className="flex justify-between items-center">
                <span className="text-sm font-light text-white tracking-wide">Log Food</span>
                <button onClick={() => setShowModal(false)} className="text-zinc-500 hover:text-white transition-colors">
                  <X className="w-5 h-5" />
                </button>
              </div>

              <div className="flex flex-col gap-4">
                <label className="text-xs text-zinc-400 font-sans uppercase tracking-widest">Food Name</label>
                <input 
                  type="text" 
                  value={mealName}
                  placeholder="Enter food name"
                  onChange={(e) => setMealName(e.target.value)}
                  className="w-full bg-white/5 border border-white/10 rounded-xl px-4 py-3 text-white text-sm outline-none focus:border-white/30 transition-all font-sans"
                />

                <div className="grid grid-cols-2 gap-4">
                   <div>
                     <label className="text-xs text-zinc-400 font-sans uppercase tracking-widest">Calories</label>
                     <NumericInput 
                       min="0"
                       value={calories}
                       placeholder="Calories"
                       onChange={(val) => setCalories(val)}
                       className="w-full bg-white/5 border border-white/10 rounded-xl px-4 py-3 text-white text-sm outline-none focus:border-white/30 transition-all font-sans mt-2"
                     />
                   </div>
                   <div>
                     <label className="text-xs text-emerald-400/80 font-sans uppercase tracking-widest">Protein (g)</label>
                     <NumericInput 
                       min="0"
                       value={protein}
                       placeholder="Protein (g)"
                       onChange={(val) => setProtein(val)}
                       className="w-full bg-white/5 border border-white/10 rounded-xl px-4 py-3 text-white text-sm outline-none focus:border-white/30 transition-all font-sans mt-2"
                     />
                   </div>
                   <div>
                     <label className="text-xs text-sky-400/80 font-sans uppercase tracking-widest">Carbs (g)</label>
                     <NumericInput 
                       min="0"
                       value={carbs}
                       placeholder="Carbs (g)"
                       onChange={(val) => setCarbs(val)}
                       className="w-full bg-white/5 border border-white/10 rounded-xl px-4 py-3 text-white text-sm outline-none focus:border-white/30 transition-all font-sans mt-2"
                     />
                   </div>
                   <div>
                     <label className="text-xs text-indigo-400/80 font-sans uppercase tracking-widest">Fats (g)</label>
                     <NumericInput 
                       min="0"
                       value={fats}
                       placeholder="Fat (g)"
                       onChange={(val) => setFats(val)}
                       className="w-full bg-white/5 border border-white/10 rounded-xl px-4 py-3 text-white text-sm outline-none focus:border-white/30 transition-all font-sans mt-2"
                     />
                   </div>
                </div>
              </div>

              <button 
                onClick={handleSave}
                className="w-full py-3.5 bg-blue-600 hover:bg-blue-500 text-white text-xs font-sans uppercase tracking-widest rounded-xl transition-all font-semibold mt-2"
              >
                Save Changes
              </button>
            </motion.div>
          </div>
        )}
      </AnimatePresence>

      <AnimatePresence>
        {showSleepModal && (
          <div className="fixed inset-0 z-50 flex items-center justify-center p-4">
            <motion.div 
              initial={{ opacity: 0 }} 
              animate={{ opacity: 1 }} 
              exit={{ opacity: 0 }} 
              className="absolute inset-0 bg-black/80 backdrop-blur-sm"
              onClick={() => setShowSleepModal(false)}
            />
            <motion.div 
              initial={{ opacity: 0, scale: 0.95, y: 20 }} 
              animate={{ opacity: 1, scale: 1, y: 0 }} 
              exit={{ opacity: 0, scale: 0.95, y: 20 }}
              className="relative w-full max-w-sm bg-[#0C0C0C] border border-white/10 rounded-3xl p-6 shadow-2xl flex flex-col gap-6 group"
            >
              <div className="absolute inset-0 bg-gradient-to-br from-purple-500/[0.02] to-violet-500/[0.02] pointer-events-none rounded-3xl" />
              <div className="flex justify-between items-center relative z-10">
                <span className="text-sm font-light text-white tracking-wide">Log Sleep</span>
                <button onClick={() => setShowSleepModal(false)} className="text-zinc-500 hover:text-white transition-colors">
                  <X className="w-5 h-5" />
                </button>
              </div>

              <div className="flex flex-col gap-4 relative z-10">
                <label className="text-xs text-purple-400/80 font-sans uppercase tracking-widest">Duration</label>
                <div className="flex gap-4">
                  <div className="flex-1 space-y-1">
                    <span className="text-[10px] uppercase font-sans tracking-widest text-zinc-500">Hours</span>
                    <NumericInput 
                      min="0" max="24"
                      value={sleepHours}
                      onChange={(val) => setSleepHours(val)}
                      className="w-full bg-white/5 border border-white/10 rounded-xl px-4 py-3 text-white text-lg font-light outline-none focus:border-purple-500/30 transition-all font-sans"
                    />
                  </div>
                  <div className="flex-1 space-y-1">
                    <span className="text-[10px] uppercase font-sans tracking-widest text-zinc-500">Minutes</span>
                    <NumericInput 
                      min="0" max="59"
                      value={sleepMinutes}
                      onChange={(val) => setSleepMinutes(val)}
                      className="w-full bg-white/5 border border-white/10 rounded-xl px-4 py-3 text-white text-lg font-light outline-none focus:border-purple-500/30 transition-all font-sans"
                    />
                  </div>
                </div>

                <label className="text-xs text-zinc-400 font-sans uppercase tracking-widest mt-2">Quality</label>
                <div className="grid grid-cols-2 gap-2">
                  {['Poor', 'Fair', 'Good', 'Optimal'].map(q => (
                    <button 
                      key={q}
                      onClick={() => setSleepQuality(q as any)}
                      className={`py-2 text-xs font-sans rounded-xl border transition-all ${sleepQuality === q ? 'bg-purple-900/40 text-purple-200 border-purple-500/50' : 'bg-transparent text-zinc-400 border-white/10 hover:border-white/30'}`}
                    >
                      {q}
                    </button>
                  ))}
                </div>
              </div>

              <button 
                onClick={handleSaveSleep}
                className="w-full py-3.5 bg-purple-600/80 hover:bg-purple-500/80 text-white text-xs font-sans uppercase tracking-widest rounded-xl transition-all font-semibold mt-2 relative z-10 border border-purple-500/50"
              >
                Save Record
              </button>
            </motion.div>
          </div>
        )}
      </AnimatePresence>
      {/* Weight Modal */}
      <AnimatePresence>
        {showWeightModal && (
          <div className="fixed inset-0 z-50 flex items-center justify-center p-4">
            <motion.div 
              initial={{ opacity: 0 }} 
              animate={{ opacity: 1 }} 
              exit={{ opacity: 0 }} 
              className="absolute inset-0 bg-black/80 backdrop-blur-sm"
              onClick={() => setShowWeightModal(false)}
            />
            <motion.div 
              initial={{ opacity: 0, scale: 0.95, y: 20 }} 
              animate={{ opacity: 1, scale: 1, y: 0 }} 
              exit={{ opacity: 0, scale: 0.95, y: 20 }}
              className="relative w-full max-w-sm bg-[#0C0C0C] border border-white/10 rounded-3xl p-6 shadow-2xl flex flex-col gap-6 group"
            >
              <div className="absolute inset-0 bg-gradient-to-br from-emerald-500/[0.02] to-teal-500/[0.02] pointer-events-none rounded-3xl" />
              <div className="flex justify-between items-center relative z-10">
                <span className="text-sm font-light text-white tracking-wide">Log Bodyweight</span>
                <button onClick={() => setShowWeightModal(false)} className="text-zinc-500 hover:text-white transition-colors">
                  <X className="w-5 h-5" />
                </button>
              </div>

              <div className="flex flex-col gap-4 relative z-10">
                <label className="text-xs text-emerald-400/80 font-sans uppercase tracking-widest">Weight (kg)</label>
                <div className="flex gap-4">
                  <NumericInput 
                    min="20" max="500"
                    allowDecimals={true}
                    value={weightValue}
                    onChange={(val) => setWeightValue(val)}
                    className="w-full bg-white/5 border border-white/10 rounded-xl px-4 py-3 text-white text-lg font-light outline-none focus:border-emerald-500/30 transition-all font-sans"
                  />
                </div>
              </div>

              <button 
                onClick={handleSaveWeight}
                className="w-full py-3.5 bg-emerald-600/80 hover:bg-emerald-500/80 text-white text-xs font-sans uppercase tracking-widest rounded-xl transition-all font-semibold mt-2 relative z-10 border border-emerald-500/50"
              >
                Save Record
              </button>
            </motion.div>
          </div>
        )}
      </AnimatePresence>
    </div>
  );
}
