import React, { useRef, useEffect, useState } from "react";
import { motion, useScroll, useTransform, useInView, useMotionValueEvent } from "motion/react";
import { Activity, Moon, Zap, ChevronDown, Cpu, Network, ShieldCheck, Lock, ActivitySquare } from "lucide-react";

interface IntroSequenceScreenProps {
  onComplete: () => void;
  onSkip: () => void;
}

const FloatingCard = ({ text, delay, className, icon: Icon }: any) => (
  <motion.div
    initial={{ opacity: 0, y: 20 }}
    whileInView={{ opacity: 1, y: 0 }}
    viewport={{ once: false, margin: "-10%" }}
    transition={{ duration: 1.5, delay }}
    className={`absolute border border-white/5 bg-white/[0.015] backdrop-blur-md px-3 py-1.5 rounded-full text-[9px] uppercase tracking-widest text-zinc-500 whitespace-nowrap pointer-events-none flex items-center gap-2 ${className}`}
  >
    {Icon && <Icon className="w-3 h-3 text-white/30" />}
    {text}
  </motion.div>
);

const MetricCounter = ({ value, label, delay = 0, suffix = "" }: { value: number, label: string, delay?: number, suffix?: string }) => {
  const [count, setCount] = useState(0);
  const nodeRef = useRef(null);
  const inView = useInView(nodeRef, { once: false, margin: "-10%" });

  useEffect(() => {
    if (inView) {
       let start = 0;
       const end = value;
       if (start === end) return;
       const duration = 1500;
       let startTimestamp: number | null = null;
       const step = (timestamp: number) => {
         if (!startTimestamp) startTimestamp = timestamp;
         const progress = Math.min((timestamp - startTimestamp) / duration, 1);
         const ease = progress === 1 ? 1 : 1 - Math.pow(2, -10 * progress);
         setCount(Math.floor(ease * end));
         if (progress < 1) {
           window.requestAnimationFrame(step);
         }
       };
       window.requestAnimationFrame(step);
    } else {
       setCount(0);
    }
  }, [inView, value]);

  return (
    <motion.div ref={nodeRef} initial={{ opacity: 0, y: 15 }} whileInView={{ opacity: 1, y: 0 }} transition={{ duration: 0.8, delay }} className="flex flex-col gap-1 items-start bg-[#050505]/80 border border-white/5 p-4 rounded-xl w-32 relative overflow-hidden group shadow-lg backdrop-blur-sm z-10 hidden sm:flex">
      <div className="absolute inset-0 bg-gradient-to-br from-white/[0.02] to-transparent opacity-0 group-hover:opacity-100 transition-opacity" />
      <span className="text-3xl font-light tracking-tighter text-white mb-0.5 drop-shadow-[0_0_8px_rgba(255,255,255,0.2)]">{count}{suffix}</span>
      <span className="text-[9px] uppercase tracking-widest text-zinc-500 font-sans">{label}</span>
      <div className="absolute top-0 right-0 w-8 h-8 bg-white/5 rounded-bl-full flex items-start justify-end p-1.5 opacity-50">
        <Activity className="w-2.5 h-2.5 text-white/30" />
      </div>
    </motion.div>
  );
};


const InlineProgressMeter = ({ label, percentage, delay = 0 }: { label: string, percentage: number, delay?: number }) => {
  const nodeRef = useRef(null);
  const inView = useInView(nodeRef, { once: false, margin: "-10%" });

  return (
    <motion.div 
      ref={nodeRef}
      initial={{ opacity: 0, y: 10 }}
      whileInView={{ opacity: 1, y: 0 }}
      transition={{ duration: 0.8, delay }}
      className="flex flex-col gap-2 w-full max-w-[200px]"
    >
      <div className="flex justify-between items-end">
        <span className="text-[9px] uppercase tracking-widest text-zinc-500 font-sans">{label}</span>
        <span className="text-[10px] font-mono text-zinc-400">{percentage}%</span>
      </div>
      <div className="h-1 w-full bg-white/5 rounded-full overflow-hidden">
        <motion.div 
          initial={{ width: 0 }}
          animate={{ width: inView ? `${percentage}%` : 0 }}
          transition={{ duration: 1.5, ease: "easeOut", delay: delay + 0.2 }}
          className="h-full bg-white/60 shadow-[0_0_8px_rgba(255,255,255,0.4)]"
        />
      </div>
    </motion.div>
  );
};

export default function IntroSequenceScreen({ onComplete, onSkip }: IntroSequenceScreenProps) {
  const containerRef = useRef<HTMLDivElement>(null);
  const [scrollPercent, setScrollPercent] = useState(0);
  
  // Smooth scroll progress
  const { scrollYProgress } = useScroll({
    container: containerRef,
  });

  useMotionValueEvent(scrollYProgress, "change", (latest) => {
    setScrollPercent(Math.round(latest * 100));
  });

  // Timeline line
  const lineHeight = useTransform(scrollYProgress, [0, 1], ["0%", "100%"]);
  const strokeDashoffset = useTransform(scrollYProgress, [0, 1], [2 * Math.PI * 46, 0]);

  return (
    <div 
      ref={containerRef}
      className="flex flex-col h-full bg-[#030305] text-white overflow-y-auto no-scrollbar relative font-sans scroll-smooth"
    >
      {/* Background Ambience */}
      <div className="fixed inset-0 pointer-events-none">
        <div className="absolute inset-0 bg-[linear-gradient(rgba(255,255,255,0.015)_1px,transparent_1px),linear-gradient(90deg,rgba(255,255,255,0.015)_1px,transparent_1px)] bg-[size:32px_32px] [mask-image:radial-gradient(ellipse_at_center,black,transparent_80%)]" />
        <div className="absolute top-[10%] left-1/4 w-[50vw] h-[50vw] bg-cyan-500/[0.015] rounded-full blur-[100px]" />
        <div className="absolute top-[40%] right-1/4 w-[60vw] h-[60vw] bg-purple-500/[0.015] rounded-full blur-[120px]" />
        <div className="absolute bottom-[10%] left-1/3 w-[70vw] h-[70vw] bg-emerald-500/[0.015] rounded-full blur-[150px]" />
      </div>

      {/* Skip Button */}
      <button 
        onClick={onSkip}
        className="fixed top-6 right-6 z-50 text-[10px] uppercase tracking-[0.2em] text-white/40 hover:text-white transition-colors"
      >
        Skip
      </button>

      {/* Progress Timeline Indicator */}
      <div className="fixed left-6 top-0 bottom-0 w-[2px] bg-white/[0.02] z-40 hidden sm:block">
        <motion.div 
          className="w-full bg-gradient-to-b from-transparent via-cyan-400/90 to-cyan-500 shadow-[0_0_16px_rgba(6,182,212,0.8)] relative"
          style={{ height: lineHeight }}
        >
          <div className="absolute bottom-0 left-1/2 -translate-x-1/2 w-[4px] h-[30px] bg-white rounded-full shadow-[0_0_15px_rgba(255,255,255,1)]" />
        </motion.div>
      </div>

      {/* SECTION 1 — OPENING */}
      <section className="min-h-screen w-full flex flex-col items-center justify-center relative px-8 overflow-hidden">
        
        <FloatingCard text="Biological Calibration Active" delay={0.3} className="top-[15%] right-[5%] hidden sm:flex" icon={Activity} />
        <FloatingCard text="CNS Signal Detected" delay={0.6} className="bottom-[15%] left-[5%]" icon={Network} />

        <motion.div
           initial={{ opacity: 0, y: 30 }}
           whileInView={{ opacity: 1, y: 0 }}
           viewport={{ once: false, margin: "-20%" }}
           transition={{ duration: 1.2, ease: [0.16, 1, 0.3, 1] }}
           className="text-center relative z-10 w-full max-w-3xl flex flex-col items-center justify-center"
        >
          <div className="flex items-center gap-2 mb-8 opacity-70">
            <div className="w-1.5 h-1.5 bg-cyan-500/80 rounded-full animate-pulse shadow-[0_0_8px_rgba(6,182,212,0.6)]" />
            <span className="text-[9px] font-mono tracking-[0.2em] uppercase text-zinc-500">System Initialization Sequence</span>
          </div>

          <h1 className="text-4xl sm:text-5xl md:text-6xl font-semibold tracking-tighter mb-6 text-white leading-tight">
            Your body is already<br/>speaking.
          </h1>
          <p className="text-xs sm:text-sm font-light text-zinc-400 tracking-[0.2em] uppercase mb-16">
            VAELOR translates the signal.
          </p>
          <div className="flex justify-center w-full">
            <InlineProgressMeter label="Assessment Preparation" percentage={14} delay={0.8} />
          </div>
        </motion.div>
        
        <motion.div 
          animate={{ y: [0, 5, 0], opacity: [0.3, 0.8, 0.3] }}
          transition={{ duration: 2, repeat: Infinity, ease: "easeInOut" }}
          className="absolute bottom-12 flex flex-col items-center gap-2"
        >
          <div className="w-[1px] h-16 bg-gradient-to-b from-white/30 to-transparent" />
          <ChevronDown className="w-4 h-4 text-white/40" />
        </motion.div>
      </section>

      {/* SECTION 2 — THE PROBLEM */}
      <section className="min-h-screen w-full flex flex-col justify-center relative px-10 sm:px-20 overflow-hidden">
        
        <FloatingCard text="Recovery Variability Mapping" delay={0.4} className="top-[15%] right-[10%]" icon={Activity} />

        <div className="absolute right-[5%] top-[40%]">
          <MetricCounter value={42} label="Average Readiness" delay={0.5} suffix="%" />
        </div>

        <motion.div 
           initial={{ opacity: 0 }} 
           whileInView={{ opacity: 1 }} 
           transition={{ duration: 0.8 }} 
           className="mb-8 flex items-center gap-2 max-w-[280px]"
        >
          <div className="h-[1px] flex-1 bg-gradient-to-r from-amber-500/0 via-amber-500/40 to-transparent" />
          <span className="text-[9px] font-mono tracking-widest uppercase text-amber-500/60">Diagnostic Mode</span>
        </motion.div>

        <motion.div
          initial={{ opacity: 0, x: -30 }}
          whileInView={{ opacity: 1, x: 0 }}
          viewport={{ once: false, margin: "-20%" }}
          transition={{ duration: 1.2, ease: [0.16, 1, 0.3, 1] }}
          className="flex flex-col gap-6 border-l w-[2px] border-amber-500/20 pl-8 relative z-10"
        >
          <div className="absolute -left-[2px] top-0 bottom-0 w-[3px] bg-gradient-to-b from-amber-500/0 via-amber-500/80 to-amber-500/0 opacity-50 shadow-[0_0_12px_rgba(245,158,11,0.5)]" />
          <h2 className="text-4xl sm:text-5xl font-semibold tracking-tighter text-white/90">Most people train<br/>blindly.</h2>
          <p className="text-sm sm:text-base font-light text-zinc-400 leading-relaxed max-w-[340px] mb-8">
            They chase intensity without understanding recovery, adaptation, or biological readiness.
          </p>
          <InlineProgressMeter label="Load Analysis" percentage={42} delay={0.6} />
        </motion.div>
      </section>

      {/* SECTION 3 — THE SYSTEM */}
      <section className="min-h-screen w-full flex flex-col justify-center relative px-10 sm:px-20">
        <FloatingCard text="Syncing Biological Inputs" delay={0.2} className="top-[15%] right-[10%]" icon={Cpu} />

        <div className="absolute left-[10%] top-[40%] hidden md:block">
          <MetricCounter value={88} label="Adherence Index" delay={0.4} suffix="%" />
        </div>

        <div className="flex flex-col gap-16 relative z-10 sm:ml-auto max-w-[400px]">
          
          <motion.div
            initial={{ opacity: 0, x: 20 }}
            whileInView={{ opacity: 1, x: 0 }}
            viewport={{ once: false, margin: "-20%" }}
            transition={{ duration: 0.8, ease: [0.16, 1, 0.3, 1] }}
            className="flex gap-8 relative"
          >
            <div className="flex flex-col items-center">
              <div className="w-10 h-10 rounded-full border border-cyan-500/30 bg-cyan-500/10 flex items-center justify-center relative z-10 shadow-[0_0_16px_rgba(6,182,212,0.2)]">
                <Zap className="w-4 h-4 text-cyan-400" />
              </div>
            </div>
            <div className="flex flex-col gap-1.5 pt-1">
              <span className="text-2xl font-semibold text-white tracking-tight">Nutrition</span>
              <span className="text-sm font-light text-zinc-400 leading-relaxed">Energy calibration and macro adherence.</span>
              <span className="text-[10px] font-mono uppercase tracking-widest text-cyan-500 mt-1">Metabolic Core</span>
            </div>
          </motion.div>

          <motion.div
            initial={{ opacity: 0, x: 20 }}
            whileInView={{ opacity: 1, x: 0 }}
            viewport={{ once: false, margin: "-20%" }}
            transition={{ duration: 0.8, delay: 0.1, ease: [0.16, 1, 0.3, 1] }}
            className="flex gap-8 relative"
          >
            <div className="flex flex-col items-center">
              <div className="w-10 h-10 rounded-full border border-purple-500/30 bg-purple-500/10 flex items-center justify-center relative z-10 shadow-[0_0_16px_rgba(168,85,247,0.2)]">
                <Moon className="w-4 h-4 text-purple-400" />
              </div>
            </div>
            <div className="flex flex-col gap-1.5 pt-1">
              <span className="text-2xl font-semibold text-white tracking-tight">Recovery</span>
              <span className="text-sm font-light text-zinc-400 leading-relaxed">Sleep quality, CNS readiness, and fatigue.</span>
              <span className="text-[10px] font-mono uppercase tracking-widest text-purple-500 mt-1">Neural Baseline</span>
            </div>
          </motion.div>

          <motion.div
            initial={{ opacity: 0, x: 20 }}
            whileInView={{ opacity: 1, x: 0 }}
            viewport={{ once: false, margin: "-20%" }}
            transition={{ duration: 0.8, delay: 0.2, ease: [0.16, 1, 0.3, 1] }}
            className="flex gap-8"
          >
            <div className="flex flex-col items-center">
              <div className="w-10 h-10 rounded-full border border-emerald-500/30 bg-emerald-500/10 flex items-center justify-center relative z-10 shadow-[0_0_16px_rgba(16,185,129,0.2)]">
                <Activity className="w-4 h-4 text-emerald-400" />
              </div>
            </div>
            <div className="flex flex-col gap-1.5 pt-1">
              <span className="text-2xl font-semibold text-white tracking-tight">Execution</span>
              <span className="text-sm font-light text-zinc-400 leading-relaxed">Consistency compounds physiological change.</span>
              <span className="text-[10px] font-mono uppercase tracking-widest text-emerald-500 mt-1">Load Analysis</span>
            </div>
          </motion.div>

        </div>
      </section>

      {/* SECTION 4 — THE PHILOSOPHY */}
      <section className="min-h-screen w-full flex flex-col items-center justify-center relative px-8 overflow-hidden">
        <div className="absolute inset-0 bg-[radial-gradient(ellipse_at_center,_var(--tw-gradient-stops))] from-emerald-900/10 via-transparent to-transparent pointer-events-none" />
        
        <FloatingCard text="Adaptive Physique System" delay={0.4} className="top-[15%] left-[10%]" icon={Cpu} />

        <div className="absolute right-[5%] bottom-[20%] hidden md:block">
          <MetricCounter value={91} label="System Readiness" delay={0.6} suffix="%" />
        </div>

        <motion.div
          initial={{ opacity: 0, scale: 0.95 }}
          whileInView={{ opacity: 1, scale: 1 }}
          viewport={{ once: false, margin: "-20%" }}
          transition={{ duration: 1, ease: [0.16, 1, 0.3, 1] }}
          className="text-center relative z-10 w-full"
        >
          <h2 className="text-4xl sm:text-5xl md:text-6xl font-semibold tracking-tighter mb-6 text-white leading-tight">Progress is not random.</h2>
          <p className="text-sm sm:text-base font-light text-zinc-400 leading-relaxed max-w-[320px] mx-auto">
            Physique transformation is a measurable biological process.
          </p>

          <div className="flex flex-wrap justify-center gap-3 mt-10 max-w-md mx-auto mb-16">
             {["Recovery Adaptation", "Nutritional Precision", "Biological Consistency", "Systemic Load Balance"].map((chip, i) => (
                <motion.span 
                  key={i}
                  initial={{ opacity: 0, y: 15 }}
                  whileInView={{ opacity: 1, y: 0 }}
                  viewport={{ once: false }}
                  transition={{ duration: 0.5, delay: 0.2 + (i * 0.1) }}
                  className="px-4 py-2 rounded-full border border-emerald-500/20 bg-emerald-500/[0.03] text-[10px] uppercase tracking-widest text-emerald-400/80 shadow-[0_0_12px_rgba(16,185,129,0.05)]"
                >
                  {chip}
                </motion.span>
             ))}
          </div>

          <div className="flex justify-center mt-12 opacity-80">
            <InlineProgressMeter label="Adaptive Model Active" percentage={82} delay={1.0} />
          </div>
        </motion.div>
      </section>

      {/* SECTION 5 — BIOMETRIC INTERFACE */}
      <section className="min-h-screen w-full flex flex-col items-center justify-center gap-4 relative px-8 py-20 overflow-hidden">
        <FloatingCard text="Neural Recovery Monitoring" delay={0.6} className="top-[10%] right-[5%]" icon={Network} />

        <div className="absolute left-[5%] bottom-[15%] hidden md:block">
          <MetricCounter value={76} label="Nutritional Precision" delay={0.3} suffix="%" />
        </div>

        <div className="w-full max-w-sm flex flex-col gap-4 relative z-10">
          <motion.div className="flex items-center gap-2 w-full justify-center mb-6 opacity-80">
            <span className="text-[9px] font-mono tracking-[0.2em] uppercase text-zinc-500">Building Adaptive Profile</span>
            <div className="flex gap-1.5 ml-2">
              <motion.div animate={{ opacity: [0.2, 1, 0.2], height: [4, 12, 4] }} transition={{ duration: 1, repeat: Infinity, delay: 0 }} className="w-1 bg-white/40 rounded-full" />
              <motion.div animate={{ opacity: [0.2, 1, 0.2], height: [6, 16, 6] }} transition={{ duration: 1, repeat: Infinity, delay: 0.2 }} className="w-1 bg-white/40 rounded-full" />
              <motion.div animate={{ opacity: [0.2, 1, 0.2], height: [4, 12, 4] }} transition={{ duration: 1, repeat: Infinity, delay: 0.4 }} className="w-1 bg-white/40 rounded-full" />
            </div>
          </motion.div>

          {[
            { icon: <Moon className="w-4 h-4 text-purple-400" />, label: "Sleep Engine", desc: "Monitoring recovery inputs", value: "READY", statusColor: "text-purple-400" },
            { icon: <Zap className="w-4 h-4 text-amber-400" />, label: "Energy Balance", desc: "Preparing metabolic model", value: "SYNCING", statusColor: "text-amber-400" },
            { icon: <Activity className="w-4 h-4 text-emerald-400" />, label: "CNS Readiness", desc: "Awaiting baseline signals", value: "AWAITING DATA", statusColor: "text-emerald-400" }
          ].map((card, i) => (
            <motion.div
              key={i}
              initial={{ opacity: 0, scale: 0.95, y: 15 }}
              whileInView={{ opacity: 1, scale: 1, y: 0 }}
              viewport={{ once: false, margin: "-10%" }}
              transition={{ duration: 0.6, delay: i * 0.1, ease: [0.16, 1, 0.3, 1] }}
              className="w-full flex items-center justify-between p-5 rounded-2xl bg-[#0a0a0c] border border-white/5 relative overflow-hidden z-10 shadow-[0_8px_30px_rgba(0,0,0,0.5)]"
            >
              <div className="absolute inset-0 bg-gradient-to-r from-white/[0.02] to-transparent pointer-events-none" />
              <div className="flex items-center gap-4 relative z-10 flex-1">
                <div className="w-10 h-10 shrink-0 rounded-full border border-white/5 bg-white/[0.02] flex items-center justify-center">
                  {card.icon}
                </div>
                <div className="flex flex-col text-left">
                  <span className="text-sm font-medium tracking-wide text-white">{card.label}</span>
                  <span className="text-[10px] font-light text-zinc-500 whitespace-nowrap">{card.desc}</span>
                </div>
              </div>
              <div className="w-[100px] flex justify-end shrink-0 text-right">
                <span className={`text-[9px] uppercase font-mono tracking-widest relative z-10 font-bold ${card.statusColor}`}>{card.value}</span>
              </div>
            </motion.div>
          ))}
        </div>
      </section>

      {/* SECTION 5.5 — SYSTEM CALIBRATION & TRUST */}
      <section className="min-h-screen w-full flex flex-col items-center justify-center relative px-8 overflow-hidden">
        <div className="absolute inset-0 bg-[radial-gradient(ellipse_at_center,_var(--tw-gradient-stops))] from-cyan-900/5 via-transparent to-transparent pointer-events-none" />
        
        <div className="relative w-48 h-48 flex items-center justify-center mt-10 z-10">
          <svg width="100%" height="100%" viewBox="0 0 100 100" className="transform -rotate-90 overflow-visible">
            <circle cx="50" cy="50" r="46" fill="none" stroke="rgba(255,255,255,0.03)" strokeWidth="1" />
            <motion.circle 
              cx="50" cy="50" r="46" 
              fill="none" 
              stroke="rgba(16,185,129,0.8)" 
              strokeWidth="2" 
              strokeDasharray={2 * Math.PI * 46} 
              style={{ strokeDashoffset }} 
              strokeLinecap="round" 
              className="drop-shadow-[0_0_12px_rgba(16,185,129,0.5)]" 
            />
          </svg>
          <div className="absolute inset-0 flex flex-col items-center justify-center">
            <span className="text-4xl sm:text-5xl font-light tracking-tighter text-white drop-shadow-[0_0_10px_rgba(255,255,255,0.2)]">
              {scrollPercent}%
            </span>
          </div>
        </div>

        <div className="flex flex-col items-center gap-8 mt-6 z-10 w-full max-w-sm">
          <div className="h-5 relative overflow-hidden flex justify-center w-full">
            <motion.div
              animate={{ y: [0, -20, -40, -60, -80, 0] }}
              transition={{ duration: 12, repeat: Infinity, ease: "linear" }}
              className="flex flex-col items-center gap-0"
            >
               <span className="h-5 flex items-center text-[10px] sm:text-xs font-mono tracking-widest uppercase text-emerald-400/70">Synchronizing biological inputs</span>
               <span className="h-5 flex items-center text-[10px] sm:text-xs font-mono tracking-widest uppercase text-emerald-400/70">Building adaptive profile</span>
               <span className="h-5 flex items-center text-[10px] sm:text-xs font-mono tracking-widest uppercase text-emerald-400/70">Analyzing recovery architecture</span>
               <span className="h-5 flex items-center text-[10px] sm:text-xs font-mono tracking-widest uppercase text-emerald-400/70">Initializing metabolic calibration</span>
               <span className="h-5 flex items-center text-[10px] sm:text-xs font-mono tracking-widest uppercase text-emerald-400/70">CNS mapping active</span>
               <span className="h-5 flex items-center text-[10px] sm:text-xs font-mono tracking-widest uppercase text-emerald-400/70">Synchronizing biological inputs</span>
            </motion.div>
          </div>

          <div className="flex flex-wrap justify-center gap-3 w-full mt-4">
               <motion.div initial={{ opacity: 0, scale: 0.95 }} whileInView={{ opacity: 1, scale: 1 }} viewport={{ once: false }} transition={{ duration: 0.6, delay: 0.2 }} className="px-3 py-1.5 rounded-full bg-[#050505]/80 backdrop-blur-sm border border-white/5 flex items-center gap-2 shadow-[0_4px_10px_rgba(0,0,0,0.5)]">
                 <ShieldCheck className="w-3 h-3 text-emerald-500/80" />
                 <span className="text-[9px] uppercase tracking-widest text-zinc-400 font-medium">Privacy Focused</span>
               </motion.div>
               <motion.div initial={{ opacity: 0, scale: 0.95 }} whileInView={{ opacity: 1, scale: 1 }} viewport={{ once: false }} transition={{ duration: 0.6, delay: 0.3 }} className="px-3 py-1.5 rounded-full bg-[#050505]/80 backdrop-blur-sm border border-white/5 flex items-center gap-2 shadow-[0_4px_10px_rgba(0,0,0,0.5)]">
                 <Lock className="w-3 h-3 text-cyan-500/80" />
                 <span className="text-[9px] uppercase tracking-widest text-zinc-400 font-medium">Secure Local Storage</span>
               </motion.div>
               <motion.div initial={{ opacity: 0, scale: 0.95 }} whileInView={{ opacity: 1, scale: 1 }} viewport={{ once: false }} transition={{ duration: 0.6, delay: 0.4 }} className="px-3 py-1.5 rounded-full bg-[#050505]/80 backdrop-blur-sm border border-white/5 flex items-center gap-2 shadow-[0_4px_10px_rgba(0,0,0,0.5)]">
                 <ActivitySquare className="w-3 h-3 text-purple-500/80" />
                 <span className="text-[9px] uppercase tracking-widest text-zinc-400 font-medium">Adaptive Intelligence</span>
               </motion.div>
          </div>
        </div>
      </section>

      {/* SECTION 6 — THE IDENTITY */}
      <section className="min-h-screen w-full flex flex-col items-center justify-center relative px-8 overflow-hidden">
        <div className="absolute inset-0 bg-[radial-gradient(ellipse_at_center,_var(--tw-gradient-stops))] from-purple-900/10 via-transparent to-transparent pointer-events-none" />
        
        <FloatingCard text="Macro Adherence Tracking" delay={0.4} className="top-[25%] left-[5%]" icon={Activity} />

        <motion.div
          initial={{ opacity: 0, filter: "blur(4px)", y: 20 }}
          whileInView={{ opacity: 1, filter: "blur(0px)", y: 0 }}
          viewport={{ once: false, margin: "-20%" }}
          transition={{ duration: 1.2, ease: [0.16, 1, 0.3, 1] }}
          className="text-center relative z-10 w-full flex flex-col items-center justify-center"
        >
          <div className="flex items-center gap-2 mb-8 opacity-80">
            <div className="w-1.5 h-1.5 bg-purple-500 rounded-full animate-pulse shadow-[0_0_8px_rgba(168,85,247,0.8)]" />
            <span className="text-[9px] font-mono tracking-widest uppercase text-purple-400">System Ready</span>
          </div>

          <h2 className="text-4xl sm:text-5xl md:text-6xl font-semibold tracking-tighter leading-tight mb-6 text-white/95">
            Built for disciplined<br/>individuals.
          </h2>
          <p className="text-[10px] sm:text-xs font-sans text-purple-400/80 tracking-[0.3em] uppercase max-w-sm mx-auto mb-16">
            Not motivation. Systems.
          </p>

          <div className="flex justify-center mt-12 opacity-80">
            <InlineProgressMeter label="Final System Checks" percentage={98} delay={0.6} />
          </div>
        </motion.div>
      </section>

      {/* SECTION 7 — TRANSITION TO ONBOARDING */}
      <section className="min-h-screen w-full flex flex-col items-center justify-center relative px-8 overflow-hidden">
        
        <motion.div
          initial={{ opacity: 0, scale: 0.95 }}
          whileInView={{ opacity: 1, scale: 1 }}
          viewport={{ once: false, margin: "-20%" }}
          transition={{ duration: 1, ease: [0.16, 1, 0.3, 1] }}
          className="w-full max-w-sm border border-white/5 bg-white/[0.02] p-8 md:p-10 rounded-3xl text-center flex flex-col items-center relative overflow-hidden z-10 backdrop-blur-md shadow-2xl"
        >
          <div className="absolute inset-0 bg-gradient-to-br from-white/[0.03] to-transparent pointer-events-none" />
          
          <div className="w-16 h-16 mb-8 rounded-full bg-white/5 border border-white/10 flex items-center justify-center relative">
            <div className="absolute inset-0 rounded-full border border-white/20 animate-ping opacity-20" />
            <Activity className="w-6 h-6 text-white/60" />
          </div>

          <h3 className="text-2xl font-light tracking-tight mb-2 relative z-10 text-white/95">Initialize Assessment</h3>
          <p className="text-sm font-light text-zinc-500 mb-10 relative z-10">Build your biological profile.</p>

          <button 
            onClick={onComplete}
            className="w-full py-4 px-6 rounded-xl bg-white text-black font-sans text-xs uppercase tracking-widest font-bold hover:bg-zinc-200 transition-colors relative z-10 shadow-[0_0_24px_rgba(255,255,255,0.15)] focus:outline-none focus:ring-4 focus:ring-white/20"
          >
            Continue
          </button>
        </motion.div>
      </section>

      {/* Bottom Padding */}
      <div className="h-12 w-full" />
    </div>
  );
}
