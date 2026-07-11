import { useState } from "react";
import { motion, AnimatePresence } from "motion/react";
import { ChevronRight, ChevronLeft, Sparkles, Check, HelpCircle, X } from "lucide-react";
import { OnboardingAnswers, PhysiqueGoal, ActivityLevel, TrainingExperience } from "../types";
import { TYPE } from "../styles/typography";
import { TEXT, BORDER, BACKGROUND } from "../styles/colors";
import { ELEVATION, BACKDROP } from "../styles/elevation";

interface OnboardingFlowProps {
  onComplete: (answers: OnboardingAnswers) => void;
  onBackToWelcome: () => void;
}

export default function OnboardingFlow({ onComplete, onBackToWelcome }: OnboardingFlowProps) {
  const [step, setStep] = useState(1);
  const [direction, setDirection] = useState<number | string>(1); // numeric for steps, string for quote transitions
  const [showQuotePage, setShowQuotePage] = useState(false);

  // Onboarding answers state
  const [goal, setGoal] = useState<PhysiqueGoal>("Aesthetic Physique");
  const [gender, setGender] = useState<"male" | "female" | "other">("male");
  const [age, setAge] = useState<number>(28);
  const [height, setHeight] = useState<number>(178); // in cm
  const [weight, setWeight] = useState<number>(76); // in kg
  const [activityLevel, setActivityLevel] = useState<ActivityLevel>("Moderately Active");
  const [bodyFatPercentage, setBodyFatPercentage] = useState<number>(18);
  const [trainingExperience, setTrainingExperience] = useState<TrainingExperience>("0–1 Years");
  const [biggestFrustrations, setBiggestFrustrations] = useState<string[]>([]);
  const [desiredPhysiqueStyle, setDesiredPhysiqueStyle] = useState<string>("Lean aesthetic");
  const [firstName, setFirstName] = useState<string>("");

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

  const openEstimator = () => {
    // Height in parent state is always in cm
    const initialHeightStr = heightUnit === "ft" 
      ? (height / 2.54).toFixed(1) 
      : height.toString();

    // Weight in parent state is in the active weightUnit (kg or lbs)
    const initialWeightStr = weight.toString();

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

  const handleBlur = (field: string, value: string) => {
    setTouched(prev => ({ ...prev, [field]: true }));
    
    const parsed = parseFloat(value);
    let errorMsg = "";
    if (value === "") {
      errorMsg = "Field cannot be empty.";
    } else if (isNaN(parsed) || parsed <= 0) {
      errorMsg = "Must be a positive number.";
    }
    
    setErrors(prev => {
      const updated = { ...prev };
      if (errorMsg) {
        updated[field] = errorMsg;
      } else {
        delete updated[field];
      }
      return updated;
    });
  };

  const calculateBodyFat = () => {
    const newErrors: Record<string, string> = {};
    
    const parsedWaist = parseFloat(estWaist);
    const parsedNeck = parseFloat(estNeck);
    const parsedHeight = parseFloat(estHeight);
    const parsedWeight = parseFloat(estWeight);
    const parsedAge = parseFloat(estAge);
    const parsedHip = gender === "female" ? parseFloat(estHip) : 0;

    if (!estWaist || isNaN(parsedWaist) || parsedWaist <= 0) {
      newErrors.waist = "Please enter a valid waist circumference.";
    }
    if (!estNeck || isNaN(parsedNeck) || parsedNeck <= 0) {
      newErrors.neck = "Please enter a valid neck circumference.";
    }
    if (gender === "female") {
      if (!estHip || isNaN(parsedHip) || parsedHip <= 0) {
        newErrors.hip = "Please enter a valid hip circumference.";
      }
    }
    if (!estHeight || isNaN(parsedHeight) || parsedHeight <= 0) {
      newErrors.height = "Please enter a valid height.";
    }
    if (!estWeight || isNaN(parsedWeight) || parsedWeight <= 0) {
      newErrors.weight = "Please enter a valid weight.";
    }
    if (!estAge || isNaN(parsedAge) || parsedAge <= 0) {
      newErrors.age = "Please enter a valid age.";
    }

    if (Object.keys(newErrors).length > 0) {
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

    // Validate relationships
    if (wIn <= nIn) {
      newErrors.waist = "Waist must be larger than neck.";
      setErrors(newErrors);
      return;
    }
    if (gender === "female" && (wIn + hipIn <= nIn)) {
      newErrors.hip = "Waist + hip must be larger than neck.";
      setErrors(newErrors);
      return;
    }

    // Navy formula BFP estimation (inch-calibrated inputs)
    let bfpVal = 0;
    if (gender === "female") {
      bfpVal = 495 / (1.29579 - 0.35004 * Math.log10(wIn + hipIn - nIn) + 0.22100 * Math.log10(hIn)) - 450;
    } else {
      bfpVal = 495 / (1.0324 - 0.19077 * Math.log10(wIn - nIn) + 0.15456 * Math.log10(hIn)) - 450;
    }

    const finalBFP = Math.max(5, Math.min(50, Math.round(bfpVal)));

    // Success! Update parent states
    setBodyFatPercentage(finalBFP);
    setAge(Math.round(parsedAge));
    
    if (heightUnit === "ft") {
      setHeight(Math.round(parsedHeight * 2.54)); // stored profile height is always cm
    } else {
      setHeight(Math.round(parsedHeight));
    }
    
    setWeight(Math.round(parsedWeight));

    // Show confirmation overlay, close modal
    setShowEstimator(false);
    setShowConfirmation(true);
    setTimeout(() => {
      setShowConfirmation(false);
    }, 2000);
  };

  // Unit system helpers
  const [heightUnit, setHeightUnit] = useState<"cm" | "ft">("cm");
  const [weightUnit, setWeightUnit] = useState<"kg" | "lbs">("kg");

  // Handle steps navigation
  const nextStep = () => {
    if (showQuotePage) return;
    
    // Prevent skipping step 1 if firstName is empty
    if (step === 1 && !firstName.trim()) {
      return;
    }
    
    if (step < 11) {
      setDirection('quote-enter');
      setShowQuotePage(true);
      setTimeout(() => {
        setDirection('quote-exit');
        setShowQuotePage(false);
        setStep(prev => prev + 1);
      }, 2000);
    } else {
      // Complete!
      const answers: OnboardingAnswers = {
        firstName: firstName.trim(),
        goal,
        gender,
        age,
        height: Math.round(heightUnit === "ft" ? height : height),
        weight: Math.round(weightUnit === "lbs" ? weight / 2.20462 : weight),
        activityLevel,
        bodyFatPercentage,
        trainingExperience,
        biggestFrustrations,
        desiredPhysiqueStyle,
        weightUnit,
        heightUnit,
      };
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

  // Convert Height cm to feet/inches representation for display if needed
  const cmToFtIn = (cm: number) => {
    const totalInches = cm / 2.54;
    const feet = Math.floor(totalInches / 12);
    const inches = Math.round(totalInches % 12);
    return `${feet}'${inches}"`;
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
               goal === 'Athletic Performance' ? 'Function dictates form. Optimize the engine.' :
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
      case 8:
        // Activity Level
        return activityLevel === 'Sedentary' ? 'Every great transformation begins with a single movement.' :
               activityLevel === 'Moderately Active' ? 'Consistency is the invisible bridge to mastery.' :
               'Elite output requires elite recovery.';
      case 9:
        // Training Experience
        return trainingExperience === '0–1 Years' ? 'The steepest gains are always first. Every rep from here compounds.' :
               trainingExperience === '1–2 Years' ? 'The foundation is built. Now we engineer the precision layer.' :
               trainingExperience === '2–4 Years' ? 'Advanced progress demands advanced inputs. Precision separates plateaus from peaks.' :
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
    <div id="onboarding-flow-container" className="flex flex-col h-full bg-[#050505] px-6 py-8 relative overflow-hidden font-sans select-none">
      
      {/* Dynamic Subtle Progress Header */}
      <div className="flex items-center justify-between mb-8 z-10">
        <button
          onClick={prevStep}
          className="p-2 rounded-xl bg-[var(--sandbox-chip-bg)] border border-[var(--border-default)] text-[var(--text-tertiary)] active:scale-95 transition-transform hover:border-[var(--border-strong)]"
        >
          <ChevronLeft className="w-4 h-4" />
        </button>
        <span className={`text-[11px] font-sans tracking-[0.2em] ${TEXT.disabled}`}>
          STEP {step} OF 11
        </span>
        <div className="w-16 h-[2px] bg-[var(--surface-default)] rounded-full relative overflow-hidden">
          <div
            className="h-full bg-[var(--text-primary)] transition-all duration-300 ease-out"
            style={{ width: `${(step / 11) * 100}%` }}
          />
        </div>
      </div>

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
                    { name: "Athletic Performance", sub: "Build strength, speed, and endurance", context: "Performance focus" },
                    { name: "Aesthetic Physique", sub: "Perfect proportions and visible definition", context: "Symmetry focus" }
                  ] as const).map((g) => (
                    <button
                      key={g.name}
                      onClick={() => setGoal(g.name)}
                      className={`flex justify-between items-center p-4 rounded-xl border text-left transition-all duration-200 active:scale-[0.99] ${
                        goal === g.name
                          ? "bg-[var(--sandbox-header-bg-hover)] border-[var(--sandbox-header-bg)] text-[var(--sandbox-header-ink)]"
                          : "bg-[var(--sandbox-chip-bg)] border-[var(--border-default)] text-[var(--sandbox-chip-text)] hover:border-[var(--border-strong)]"
                      }`}
                    >
                      <div className="space-y-0.5">
                        <span className="text-xs font-semibold tracking-wider">{g.name}</span>
                        <p className={`text-[11px] ${goal === g.name ? "text-[var(--sandbox-header-ink-muted)]" : "text-[var(--text-tertiary)]"}`}>{g.sub}</p>
                      </div>
                      <span className={`text-[11px] font-sans tracking-widest uppercase px-2 py-0.5 rounded-full ${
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
                      className={`flex flex-col items-center justify-center py-6 rounded-xl border transition-all duration-200 active:scale-[0.98] ${
                        gender === g.id
                          ? "bg-[var(--sandbox-header-bg-hover)] border-[var(--sandbox-header-bg)] text-[var(--sandbox-header-ink)]"
                          : "bg-[var(--sandbox-chip-bg)] border-[var(--border-default)] text-[var(--text-tertiary)] hover:border-[var(--border-strong)]"
                      }`}
                    >
                      <span className="text-xs font-semibold uppercase tracking-widest">{g.label}</span>
                    </button>
                  ))}
                </div>
                <div className="p-4 rounded-xl bg-[var(--surface-default)] border border-[var(--border-hairline)] flex gap-3 text-[11px] text-[var(--text-tertiary)] leading-relaxed">
                  <HelpCircle className="w-4 h-4 text-[var(--text-tertiary)] shrink-0 mt-0.5" />
                  <span>Vaelor respects identity. Biological gender is used purely to compute standard clinical metabolic rate constants (Mifflin-St Jeor).</span>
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
                
                <div className="flex flex-col items-center justify-center py-10">
                  <div className="text-5xl font-heading font-extrabold tracking-tight text-[var(--text-primary)] mb-6">
                    {age} <span className="text-sm font-light text-[var(--text-tertiary)] uppercase tracking-widest">years</span>
                  </div>
                  <div className="w-full px-4">
                    <input
                      type="range"
                      min="16"
                      max="85"
                      value={age}
                      onChange={(e) => setAge(parseInt(e.target.value))}
                      className="w-full bg-[var(--surface-default)] rounded-lg appearance-none h-1.5 focus:outline-none"
                      style={{ accentColor: "var(--slider-accent)" }}
                    />
                    <div className="flex justify-between text-[11px] font-sans text-zinc-600 mt-2">
                      <span>16</span>
                      <span>35</span>
                      <span>55</span>
                      <span>85</span>
                    </div>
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

                <div className="flex items-center justify-between bg-[var(--sandbox-chip-bg)] p-1.5 rounded-xl w-fit mx-auto border border-[var(--border-default)]">
                  <button 
                    onClick={() => {
                      setHeightUnit("cm");
                      // Standard equivalent if was ft
                    }}
                    className={`text-[11px] tracking-wider uppercase px-3 py-1.5 rounded-md font-sans transition-all ${
                      heightUnit === "cm" ? "bg-[var(--sandbox-header-bg)] border border-[var(--border-hairline)] text-[var(--sandbox-header-ink)]" : "text-[var(--text-disabled)] hover:text-[var(--text-secondary)]"
                    }`}
                  >
                    Metric (cm)
                  </button>
                  <button 
                    onClick={() => {
                      setHeightUnit("ft");
                    }}
                    className={`text-[11px] tracking-wider uppercase px-3 py-1.5 rounded-md font-sans transition-all ${
                      heightUnit === "ft" ? "bg-[var(--sandbox-header-bg)] border border-[var(--border-hairline)] text-[var(--sandbox-header-ink)]" : "text-[var(--text-disabled)] hover:text-[var(--text-secondary)]"
                    }`}
                  >
                    Imperial (ft/in)
                  </button>
                </div>

                <div className="flex flex-col items-center justify-center py-6">
                  <div className="text-5xl font-heading font-extrabold tracking-tight text-[var(--text-primary)] mb-6 flex items-baseline gap-1">
                    {heightUnit === "cm" ? (
                      <>
                        {height} <span className="text-xs uppercase tracking-widest font-sans text-[var(--text-tertiary)]">cm</span>
                      </>
                    ) : (
                      <>
                        {cmToFtIn(height)} <span className="text-xs uppercase tracking-widest font-sans text-[var(--text-tertiary)]">ft</span>
                      </>
                    )}
                  </div>
                  
                  <div className="w-full px-4">
                    <input
                      type="range"
                      min="135"
                      max="215"
                      value={height}
                      onChange={(e) => setHeight(parseInt(e.target.value))}
                      className="w-full bg-[var(--surface-default)] rounded-lg appearance-none h-1.5 focus:outline-none"
                      style={{ accentColor: "var(--slider-accent)" }}
                    />
                    <div className="flex justify-between text-[11px] font-sans text-zinc-600 mt-2">
                      <span>{heightUnit === "ft" ? cmToFtIn(135) : "135 cm"}</span>
                      <span>{heightUnit === "ft" ? cmToFtIn(175) : "175 cm"}</span>
                      <span>{heightUnit === "ft" ? cmToFtIn(215) : "215 cm"}</span>
                    </div>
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

                <div className="flex items-center justify-between bg-[var(--sandbox-chip-bg)] p-1.5 rounded-xl w-fit mx-auto border border-[var(--border-default)]">
                  <button 
                    onClick={() => {
                      if (weightUnit === "lbs") {
                        setWeightUnit("kg");
                        setWeight(Math.round(weight / 2.20462));
                      }
                    }}
                    className={`text-[11px] tracking-wider uppercase px-3 py-1.5 rounded-md font-sans transition-all ${
                      weightUnit === "kg" ? "bg-[var(--sandbox-header-bg)] border border-[var(--border-hairline)] text-[var(--sandbox-header-ink)]" : "text-[var(--text-disabled)] hover:text-[var(--text-secondary)]"
                    }`}
                  >
                    Kg
                  </button>
                  <button 
                    onClick={() => {
                      if (weightUnit === "kg") {
                        setWeightUnit("lbs");
                        setWeight(Math.round(weight * 2.20462));
                      }
                    }}
                    className={`text-[11px] tracking-wider uppercase px-3 py-1.5 rounded-md font-sans transition-all ${
                      weightUnit === "lbs" ? "bg-[var(--sandbox-header-bg)] border border-[var(--border-hairline)] text-[var(--sandbox-header-ink)]" : "text-[var(--text-disabled)] hover:text-[var(--text-secondary)]"
                    }`}
                  >
                    Lbs
                  </button>
                </div>

                <div className="flex flex-col items-center justify-center py-6">
                  <div className="text-5xl font-heading font-extrabold tracking-tight text-[var(--text-primary)] mb-6 flex items-baseline gap-1">
                    {weight} <span className="text-xs uppercase tracking-widest font-sans text-[var(--text-tertiary)]">{weightUnit}</span>
                  </div>
                  
                  <div className="w-full px-4">
                    <input
                      type="range"
                      min={weightUnit === "kg" ? "40" : "90"}
                      max={weightUnit === "kg" ? "150" : "330"}
                      value={weight}
                      onChange={(e) => setWeight(parseInt(e.target.value))}
                      className="w-full bg-[var(--surface-default)] rounded-lg appearance-none h-1.5 focus:outline-none"
                      style={{ accentColor: "var(--slider-accent)" }}
                    />
                    <div className="flex justify-between text-[11px] font-sans text-zinc-600 mt-2">
                      <span>{weightUnit === "kg" ? "40 kg" : "90 lbs"}</span>
                      <span>{weightUnit === "kg" ? "95 kg" : "210 lbs"}</span>
                      <span>{weightUnit === "kg" ? "150 kg" : "330 lbs"}</span>
                    </div>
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
                  <div className="text-5xl font-heading font-extrabold tracking-tight text-[var(--text-primary)] mb-1">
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
                      value={bodyFatPercentage}
                      onChange={(e) => setBodyFatPercentage(parseInt(e.target.value))}
                      className="w-full bg-[var(--surface-default)] rounded-lg appearance-none h-1.5 focus:outline-none"
                      style={{ accentColor: "var(--slider-accent)" }}
                    />
                    <div className="flex justify-between text-[11px] font-sans text-zinc-600 mt-2">
                      <span>5% (Extremely Shredded)</span>
                      <span>25%</span>
                      <span>45% (High)</span>
                    </div>
                  </div>

                  <div className="mt-6 flex flex-col items-center space-y-1.5 text-center">
                    <span className="text-[11px] text-[var(--text-tertiary)] font-sans">Not sure about your body fat percentage?</span>
                    <button
                      type="button"
                      onClick={openEstimator}
                      className="text-[11px] text-[var(--text-primary)] hover:text-[var(--text-secondary)] font-semibold tracking-wider uppercase border border-[var(--border-strong)] bg-[var(--sandbox-chip-bg)] hover:bg-[var(--surface-hover)] px-4 py-2 rounded-xl transition-all active:scale-95 animate-none"
                    >
                      Measure Instead
                    </button>
                  </div>
                </div>

                {/* Sub-visual silhouettes representation based on % */}
                <div className="grid grid-cols-4 gap-2.5 mt-2">
                  {[8, 15, 22, 32].map((val) => (
                    <button
                      key={val}
                      onClick={() => setBodyFatPercentage(val)}
                      className={`py-3 rounded-lg border text-center font-sans text-[11px] transition-all ${
                        bodyFatPercentage === val 
                          ? "bg-[var(--sandbox-header-bg)] border-[var(--border-strong)] text-[var(--sandbox-header-ink)] font-semibold"
                          : "bg-[var(--surface-default)] border-[var(--border-default)] text-[var(--text-disabled)] hover:border-[var(--border-strong)]"
                      }`}
                    >
                      {val}% Silhouette
                    </button>
                  ))}
                </div>
              </div>
            )}

            {/* STEP 8: ACTIVITY LEVEL */}
            {step === 8 && (
              <div id="step-activity" className="flex flex-col space-y-6">
                <div className="space-y-2 mb-6">
                  <span className="text-[5rem] sm:text-[6rem] leading-none mb-4 font-heading font-black text-[var(--text-primary)] block opacity-10 tracking-tighter">08</span>
                  <h2 className="text-[1.35rem] leading-tight sm:text-[1.75rem] font-bold font-heading text-[var(--text-primary)] tracking-tight">How active is your current lifestyle?</h2>
                  <p className="text-xs text-[var(--text-tertiary)] leading-relaxed">Helps us calculate your daily energy expenditure.</p>
                </div>
                <div className="grid grid-cols-1 gap-2.5">
                  {([
                    { name: "Sedentary", label: "Mostly sitting", sub: "Desk job, very little daily movement (< 3k steps/day)" },
                    { name: "Lightly Active", label: "Light daily movement", sub: "Some daily walking, light exercise 1-2 days/week" },
                    { name: "Moderately Active", label: "Regular exercise", sub: "Consistent workouts 3-5 days/week" },
                    { name: "Very Active", label: "Hard daily training", sub: "Intense workouts 6-7 days/week" },
                    { name: "Extra Active", label: "Extreme daily demands", sub: "Training twice daily or very heavy physical labor" }
                  ] as const).map((act) => (
                    <button
                      key={act.name}
                      onClick={() => setActivityLevel(act.name)}
                      className={`flex flex-col text-left p-4 rounded-xl border transition-all duration-200 active:scale-[0.99] ${
                        activityLevel === act.name
                          ? "bg-[var(--sandbox-header-bg-hover)] border-[var(--sandbox-header-bg)] text-[var(--sandbox-header-ink)]"
                          : "bg-[var(--sandbox-chip-bg)] border-[var(--border-default)] text-[var(--sandbox-chip-text)] hover:border-[var(--border-strong)]"
                      }`}
                    >
                      <div className="flex justify-between items-center w-full">
                        <span className="text-xs font-semibold tracking-wider">{act.name}</span>
                        <span className={`text-[11px] font-sans uppercase ${activityLevel === act.name ? "text-[var(--sandbox-header-ink-muted)]" : "text-[var(--text-tertiary)]"}`}>
                          {act.label}
                        </span>
                      </div>
                      <p className={`text-[11px] leading-snug mt-1 ${activityLevel === act.name ? "text-[var(--sandbox-header-ink-muted)]" : "text-[var(--text-tertiary)]"}`}>
                        {act.sub}
                      </p>
                    </button>
                  ))}
                </div>
              </div>
            )}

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
                    { id: "0–1 Years", label: "0–1 Years", sub: "Novice", cap: "Ready for rapid initial progress" },
                    { id: "1–2 Years", label: "1–2 Years", sub: "Intermediate", cap: "Focused on consistent development" },
                    { id: "2–4 Years", label: "2–4 Years", sub: "Advanced", cap: "Requires advanced training methods" },
                    { id: "4+ Years", label: "4+ Years", sub: "Elite", cap: "Pushing biological limits" },
                  ] as { id: TrainingExperience; label: string; sub: string; cap: string }[]).map((exp) => (
                    <button
                      key={exp.id}
                      onClick={() => setTrainingExperience(exp.id)}
                      className={`flex flex-col items-center justify-between p-4 py-6 rounded-xl border text-center transition-all duration-200 aspect-[5/6] active:scale-[0.98] ${
                        trainingExperience === exp.id
                          ? "bg-[var(--sandbox-header-bg-hover)] border-[var(--sandbox-header-bg)] text-[var(--sandbox-header-ink)]"
                          : "bg-[var(--sandbox-chip-bg)] border-[var(--border-default)] text-[var(--text-tertiary)] hover:border-[var(--border-strong)]"
                      }`}
                    >
                      <div className="flex flex-col items-center w-full">
                        <span className="text-xs font-semibold tracking-wider uppercase">{exp.label}</span>
                        <span className={`text-[11px] font-sans block mt-1 ${trainingExperience === exp.id ? "text-[var(--sandbox-header-ink-muted)]" : "text-[var(--text-tertiary)]"}`}>
                          {exp.sub}
                        </span>
                      </div>
                      <p className={`text-[11px] leading-relaxed block ${trainingExperience === exp.id ? "text-[var(--sandbox-header-ink-muted)]" : "text-[var(--text-tertiary)]"}`}>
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
                  <p className="text-xs text-[var(--text-tertiary)] leading-relaxed">Select all that apply to help us precisely calibrate your plan.</p>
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
                        className={`flex justify-between items-center p-3.5 rounded-xl border text-left transition-all duration-150 active:scale-[0.99] ${
                          isSelected
                            ? "bg-[var(--sandbox-header-bg-hover)] border-[var(--sandbox-header-bg)] text-[var(--sandbox-header-ink)] font-medium"
                            : "bg-[var(--sandbox-chip-bg)] border-[var(--border-default)] text-[var(--text-tertiary)] hover:border-[var(--border-strong)]"
                        }`}
                      >
                        <span className="text-xs">{frust}</span>
                        {isSelected && <Check className="w-4 h-4 text-black shrink-0 ml-2" />}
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
                  {[
                    { style: "Lean aesthetic", desc: "Clean and visible lines, model-like definition (e.g., 8-11% body fat)" },
                    { style: "Athletic", desc: "Strong, functional, and fit appearance (e.g., 11-14% body fat)" },
                    { style: "Muscular", desc: "Significant muscle size and strength focus (e.g., 13-16% body fat)" },
                    { style: "Shredded", desc: "Extremely low body fat, highly defined appearance" },
                    { style: "Balanced", desc: "Healthy mixture of strength, tone, and long-term wellness" }
                  ].map((item) => (
                    <button
                      key={item.style}
                      onClick={() => setDesiredPhysiqueStyle(item.style)}
                      className={`flex flex-col text-left p-4 rounded-xl border transition-all duration-150 active:scale-[0.99] ${
                        desiredPhysiqueStyle === item.style
                          ? "bg-[var(--sandbox-header-bg-hover)] border-[var(--sandbox-header-bg)] text-[var(--sandbox-header-ink)] font-semibold"
                          : "bg-[var(--sandbox-chip-bg)] border-[var(--border-default)] text-[var(--sandbox-chip-text)] hover:border-[var(--border-strong)]"
                      }`}
                    >
                      <span className="text-xs tracking-wide">{item.style}</span>
                      <span className={`text-[11px] mt-0.5 ${desiredPhysiqueStyle === item.style ? "text-[var(--sandbox-header-ink-muted)]" : "text-[var(--text-tertiary)]"}`}>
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
                  <p className="text-xs text-[var(--text-tertiary)] leading-relaxed">We'll build your intelligence profile around you from the start.</p>
                </div>
                <div className="flex flex-col mb-4">
                  <input
                    type="text"
                    value={firstName}
                    onChange={(e) => setFirstName(e.target.value)}
                    placeholder="Enter your first name"
                    className="w-full bg-[var(--surface-default)] border border-[var(--border-default)] rounded-xl px-5 py-4 text-[var(--text-primary)] text-sm focus:outline-none focus:border-[var(--focus-border)] focus:bg-[var(--surface-hover)] transition-all font-sans"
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
          disabled={step === 1 && !firstName.trim()}
          className={`w-full active:scale-[0.98] transition-transform duration-100 border py-4 px-6 rounded-2xl font-sans font-light text-xs tracking-widest uppercase flex items-center justify-center gap-2 ${step === 1 && !firstName.trim() ? "bg-[var(--surface-default)] border-[var(--border-hairline)] text-[var(--text-disabled)] cursor-not-allowed" : "bg-[var(--sandbox-chip-bg)] border-[var(--border-default)] hover:bg-[var(--surface-hover)] text-[var(--text-primary)]"}`}
        >
          <span>{step === 11 ? "Generate Intelligence Profile" : "Continue"}</span>
          <ChevronRight className="w-4 h-4" />
        </button>

        <div className="flex justify-center gap-1.5 items-center text-[11px] font-sans text-zinc-600">
          <Sparkles className="w-3.5 h-3.5" />
          <span>Biological constants mapped mathematically</span>
        </div>
      </div>

      {/* Full Screen Quote Overlay */}
      <AnimatePresence>
        {showQuotePage && (
          <motion.div
            key="quote-overlay"
            initial={{ x: "15%", opacity: 0 }}
            animate={{ x: 0, opacity: 1 }}
            exit={{ y: "-30%", opacity: 0 }}
            transition={{ duration: 0.25, ease: "easeOut" }}
            className="absolute inset-0 bg-[#050505] z-50 flex items-center justify-center p-8 will-change-transform"
          >
            <motion.div className="text-center w-full max-w-sm">
              <h2 className="text-3xl font-bold font-sans text-[var(--text-primary)] tracking-wide leading-relaxed flex flex-wrap justify-center gap-x-2 gap-y-1">
                {getMotivatingQuote().split(" ").map((word, index) => (
                  <motion.span
                    key={index}
                    initial={{ opacity: 0, x: -10 }}
                    animate={{ opacity: 1, x: 0 }}
                    transition={{ delay: 0.05 + index * 0.05, duration: 0.2, ease: "easeOut" }}
                  >
                    {word}
                  </motion.span>
                ))}
              </h2>
            </motion.div>
          </motion.div>
        )}
      </AnimatePresence>

      {/* Body Fat Estimator Modal */}
      <AnimatePresence>
        {showEstimator && (
          <motion.div
            key="estimator-modal"
            initial={{ opacity: 0 }}
            animate={{ opacity: 1 }}
            exit={{ opacity: 0 }}
            transition={{ duration: 0.25, ease: "easeOut" }}
            className={`fixed inset-0 ${BACKDROP.scrim} backdrop-blur-sm z-50 flex items-center justify-center p-4`}
          >
            <motion.div
              initial={{ scale: 0.95, y: 15, opacity: 0 }}
              animate={{ scale: 1, y: 0, opacity: 1 }}
              exit={{ scale: 0.95, y: 15, opacity: 0 }}
              transition={{ duration: 0.25, ease: "easeOut" }}
              className={`${BACKGROUND.surface} border ${BORDER.strong} rounded-2xl w-full max-w-md overflow-hidden flex flex-col max-h-[90vh] ${ELEVATION.raised}`}
            >
              {/* Header */}
              <div className={`flex items-center justify-between p-5 border-b ${BORDER.default} ${BACKGROUND.surface}`}>
                <h3 className={`text-sm font-bold tracking-[0.2em] uppercase ${TEXT.primary} font-heading`}>
                  Body Fat Estimator
                </h3>
                <button
                  type="button"
                  onClick={() => setShowEstimator(false)}
                  className={`p-1 rounded-lg border ${BORDER.default} hover:${BORDER.strong} ${TEXT.tertiary} hover:${TEXT.primary} transition-colors`}
                >
                  <X className="w-4 h-4" />
                </button>
              </div>

              {/* Scrollable Form Body */}
              <div className={`flex-1 overflow-y-auto p-6 space-y-5 no-scrollbar ${BACKGROUND.surface} ${TEXT.primary}`}>
                {/* Age */}
                <div className="space-y-1.5">
                  <label className={`${TYPE.label} block`}>
                    Age
                  </label>
                  <input
                    type="text"
                    inputMode="numeric"
                    pattern="[0-9]*"
                    value={estAge}
                    onChange={(e) => setEstAge(e.target.value.replace(/[^0-9]/g, ''))}
                    onBlur={(e) => handleBlur("age", e.target.value)}
                    className="w-full bg-[var(--bg-surface)] border border-[var(--border-strong)] rounded-xl px-4 py-3 text-[var(--text-primary)] text-xs focus:outline-none focus:border-[var(--focus-border)] transition-all font-sans"
                    placeholder="Enter age (e.g. 28)"
                  />
                  {touched.age && errors.age && (
                    <span className="text-[11px] text-red-500 font-sans tracking-wide block">
                      {errors.age}
                    </span>
                  )}
                </div>

                {/* Height */}
                <div className="space-y-1.5">
                  <label className={`${TYPE.label} block`}>
                    Height ({heightUnit === "ft" ? "in" : "cm"})
                  </label>
                  <input
                    type="text"
                    inputMode="decimal"
                    value={estHeight}
                    onChange={(e) => setEstHeight(e.target.value.replace(/[^0-9.]/g, ''))}
                    onBlur={(e) => handleBlur("height", e.target.value)}
                    className="w-full bg-[var(--bg-surface)] border border-[var(--border-strong)] rounded-xl px-4 py-3 text-[var(--text-primary)] text-xs focus:outline-none focus:border-[var(--focus-border)] transition-all font-sans"
                    placeholder={heightUnit === "ft" ? "Enter height in inches (e.g. 70)" : "Enter height in cm (e.g. 178)"}
                  />
                  {touched.height && errors.height && (
                    <span className="text-[11px] text-red-500 font-sans tracking-wide block">
                      {errors.height}
                    </span>
                  )}
                </div>

                {/* Weight */}
                <div className="space-y-1.5">
                  <label className={`${TYPE.label} block`}>
                    Weight ({weightUnit})
                  </label>
                  <input
                    type="text"
                    inputMode="decimal"
                    value={estWeight}
                    onChange={(e) => setEstWeight(e.target.value.replace(/[^0-9.]/g, ''))}
                    onBlur={(e) => handleBlur("weight", e.target.value)}
                    className="w-full bg-[var(--bg-surface)] border border-[var(--border-strong)] rounded-xl px-4 py-3 text-[var(--text-primary)] text-xs focus:outline-none focus:border-[var(--focus-border)] transition-all font-sans"
                    placeholder={`Enter weight in ${weightUnit}`}
                  />
                  {touched.weight && errors.weight && (
                    <span className="text-[11px] text-red-500 font-sans tracking-wide block">
                      {errors.weight}
                    </span>
                  )}
                </div>

                {/* Waist Circumference */}
                <div className="space-y-1.5">
                  <label className={`${TYPE.label} block`}>
                    Waist Circumference ({heightUnit === "ft" ? "in" : "cm"})
                  </label>
                  <input
                    type="text"
                    inputMode="decimal"
                    value={estWaist}
                    onChange={(e) => setEstWaist(e.target.value.replace(/[^0-9.]/g, ''))}
                    onBlur={(e) => handleBlur("waist", e.target.value)}
                    className="w-full bg-[var(--bg-surface)] border border-[var(--border-strong)] rounded-xl px-4 py-3 text-[var(--text-primary)] text-xs focus:outline-none focus:border-[var(--focus-border)] transition-all font-sans"
                    placeholder={heightUnit === "ft" ? "Enter waist in inches" : "Enter waist in cm"}
                  />
                  {touched.waist && errors.waist && (
                    <span className="text-[11px] text-red-500 font-sans tracking-wide block">
                      {errors.waist}
                    </span>
                  )}
                </div>

                {/* Neck Circumference */}
                <div className="space-y-1.5">
                  <label className={`${TYPE.label} block`}>
                    Neck Circumference ({heightUnit === "ft" ? "in" : "cm"})
                  </label>
                  <input
                    type="text"
                    inputMode="decimal"
                    value={estNeck}
                    onChange={(e) => setEstNeck(e.target.value.replace(/[^0-9.]/g, ''))}
                    onBlur={(e) => handleBlur("neck", e.target.value)}
                    className="w-full bg-[var(--bg-surface)] border border-[var(--border-strong)] rounded-xl px-4 py-3 text-[var(--text-primary)] text-xs focus:outline-none focus:border-[var(--focus-border)] transition-all font-sans"
                    placeholder={heightUnit === "ft" ? "Enter neck in inches" : "Enter neck in cm"}
                  />
                  {touched.neck && errors.neck && (
                    <span className="text-[11px] text-red-500 font-sans tracking-wide block">
                      {errors.neck}
                    </span>
                  )}
                </div>

                {/* Hip Circumference - FEMALE ONLY */}
                {gender === "female" && (
                  <div className="space-y-1.5">
                    <label className={`${TYPE.label} block`}>
                      Hip Circumference ({heightUnit === "ft" ? "in" : "cm"})
                    </label>
                    <input
                      type="text"
                      inputMode="decimal"
                      value={estHip}
                      onChange={(e) => setEstHip(e.target.value.replace(/[^0-9.]/g, ''))}
                      onBlur={(e) => handleBlur("hip", e.target.value)}
                      className="w-full bg-[var(--bg-surface)] border border-[var(--border-strong)] rounded-xl px-4 py-3 text-[var(--text-primary)] text-xs focus:outline-none focus:border-[var(--focus-border)] transition-all font-sans"
                      placeholder={heightUnit === "ft" ? "Enter hip in inches" : "Enter hip in cm"}
                    />
                    {touched.hip && errors.hip && (
                      <span className="text-[11px] text-red-500 font-sans tracking-wide block">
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
                  className="w-full bg-[var(--sandbox-header-bg)] hover:bg-[var(--sandbox-header-bg-hover)] text-[var(--sandbox-header-ink)] border border-[var(--sandbox-header-bg)] py-3.5 px-6 rounded-xl font-sans font-semibold text-xs tracking-widest uppercase flex items-center justify-center gap-2 active:scale-[0.98] transition-all"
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
            <div className={`${BACKGROUND.surface} border ${BORDER.strong} px-8 py-6 rounded-2xl flex flex-col items-center space-y-3 ${ELEVATION.raised} pointer-events-auto`}>
              <div className={`w-10 h-10 rounded-full border ${BORDER.strong} flex items-center justify-center`}>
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
