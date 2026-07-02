import { useState } from "react";
import { useNavigate } from "react-router-dom";
import { motion } from "motion/react";
import { Heart, Brain, Shield, Check } from "lucide-react";
import { FONT, TYPE } from "../styles/typography";
import { COLOR, TEXT } from "../styles/colors";
import { LEGAL_ROUTES } from "../config/legal";

interface WelcomeScreenProps {
  onStart: () => void;
  onRestore: () => void;
  hasSavedProfile: boolean;
  onGoogleSignIn: () => void;
  isAuthed: boolean;
  autherName?: string;
  isAuthLoading: boolean;
  authError?: string | null;
  onClearError?: () => void;
  onLogout: () => void;
}

/**
 * Welcome hero vertical rhythm, in px. Locked during the brand visual-lock pass
 * and centralized here so the composition is tuned in one place instead of via
 * scattered inline pixels.
 *
 * Intentionally NOT folded into a flex `gap`: the gaps are non-uniform
 * (symbol→wordmark ≠ wordmark→tagline ≠ tagline→features) and `symbolDrop` sits
 * inside a `justify-center` column, so it only shifts the mark down by ~half its
 * value — seating it just below true optical center. A single `gap` cannot
 * reproduce this without moving the locked layout.
 */
const HERO_RHYTHM = {
  symbolDrop: 40,        // space above the VAE symbol
  symbolToWordmark: 44,  // VAE symbol → VAELOR wordmark
  wordmarkToTagline: 40, // VAELOR wordmark → tagline
} as const;

export default function WelcomeScreen({
  onStart, 
  onRestore, 
  hasSavedProfile,
  onGoogleSignIn,
  isAuthed,
  autherName,
  isAuthLoading,
  authError,
  onClearError,
  onLogout
}: WelcomeScreenProps) {
  const navigate = useNavigate();
  // Gate Google Sign-In behind an explicit legal-agreement tick.
  const [agreedToLegal, setAgreedToLegal] = useState(false);
  // Vaelor is 18+ (India DPDP treats under-18 as children requiring parental
  // consent, which the app does not support). Self-attestation gates sign-in
  // alongside the legal tick; both must be checked.
  const [confirmedAge, setConfirmedAge] = useState(false);
  const canSignIn = agreedToLegal && confirmedAge;
  return (
    <div id="welcome-screen" className="flex flex-col justify-between h-full p-8 relative overflow-hidden bg-[#050505] font-sans pb-12">
      {/* Background ambient luxury glow and dimensional gradients */}
      <div className="absolute inset-0 bg-[radial-gradient(ellipse_at_top,_var(--tw-gradient-stops))] from-zinc-800/10 via-[#050505] to-[#050505] pointer-events-none" />
      <div className="absolute inset-x-0 top-0 h-[30vh] bg-gradient-to-b from-white/[0.02] to-transparent pointer-events-none" />
      <div className="absolute top-[25%] left-1/2 -translate-x-1/2 w-96 h-96 bg-zinc-400/[0.02] rounded-full blur-[100px] pointer-events-none" />

      {/* Top Brand Tag Subtlety */}
      <motion.div 
        initial={{ opacity: 0, y: -10 }}
        animate={{ opacity: 1, y: 0 }}
        transition={{ duration: 1, ease: [0.16, 1, 0.3, 1] }}
        className="flex justify-between items-center z-10 w-full pb-4"
      >
        {/* Biometric Sync badge in top-left */}
        <div className={`flex items-center gap-2 px-3 py-1.5 rounded-full bg-white/[0.02] border border-white/5 text-[11px] font-sans ${TEXT.tertiary} backdrop-blur-md shadow-sm relative overflow-hidden group hover:bg-white/[0.04] transition-colors cursor-default`}>
          <div className="absolute inset-0 bg-gradient-to-r from-transparent via-white/10 to-transparent skew-x-[-20deg] animate-shine pointer-events-none" />
          <span className="w-1.5 h-1.5 rounded-full bg-zinc-400 relative z-10 shadow-[0_0_8px_rgba(255,255,255,0.8)]" />
          <span className={`relative z-10 text-white/90 font-medium ${FONT.body}`}>Cloud Sync</span>
        </div>

        {/* v1.2 version badge in top-right with shimmer/glow */}
        <div className={`flex items-center gap-2 px-3 py-1.5 rounded-full bg-white/[0.02] border border-white/5 text-[11px] font-sans ${TEXT.tertiary} backdrop-blur-md shadow-sm relative overflow-hidden group hover:bg-white/[0.04] transition-colors cursor-default`}>
          <div className="absolute inset-0 bg-gradient-to-r from-transparent via-white/10 to-transparent skew-x-[-20deg] animate-shine pointer-events-none" />
          <span className="w-1.5 h-1.5 rounded-full bg-amber-400 relative z-10 shadow-[0_0_8px_rgba(245,158,11,0.8)] animate-pulse" />
          <span className={`relative z-10 text-white/90 font-medium ${FONT.body}`}>v1.2</span>
        </div>
      </motion.div>

      {/* Premium Notification Center */}
      {authError && (
        <motion.div 
          initial={{ opacity: 0, y: -10 }}
          animate={{ opacity: 1, y: 0 }}
          className="z-50 w-full max-w-sm mx-auto my-3 p-4 rounded-xl border border-white/5 bg-zinc-950/80 backdrop-blur-md shadow-[0_12px_40px_rgba(0,0,0,0.8)] relative"
        >
          <div className="flex flex-col gap-2">
            <div className="flex justify-between items-center">
              <span className={`text-[11px] font-sans tracking-[0.25em] ${TEXT.tertiary} uppercase font-semibold`}>
                SYSTEM CALIBRATION
              </span>
              {onClearError && (
                <button 
                  onClick={onClearError}
                  className={`text-[11px] font-sans tracking-widest ${TEXT.disabled} hover:text-zinc-200 transition-colors uppercase font-light`}
                >
                  dismiss
                </button>
              )}
            </div>
            <p className={`${TYPE.body.secondary} tracking-wide`}>
              {authError}
            </p>
          </div>
        </motion.div>
      )}

      {/* Center Cinematic Branding */}
      <div className="flex-1 flex flex-col justify-center items-center text-center px-4 z-10 w-full mt-2 pb-10">
        {/* VAE Symbol */}
        <motion.div
           initial={{ opacity: 0, scale: 0.95 }}
           animate={{ opacity: 1, scale: 1 }}
           transition={{ duration: 1.2, ease: [0.16, 1, 0.3, 1] }}
           style={{ marginTop: HERO_RHYTHM.symbolDrop, marginBottom: HERO_RHYTHM.symbolToWordmark }}
        >
          <img
            src="/vaelor-logo.png"
            aria-hidden="true"
            alt=""
            style={{
              display: 'block',
              width: '288px',
              maxWidth: '90vw',
              height: '72px',
              objectFit: 'cover',
              objectPosition: 'center 42%',
              margin: '0 auto',
            }}
          />
        </motion.div>

        {/* VAELOR Wordmark — the logo's own typography, cropped from the brand PNG.
            Slightly expanded (was 320×24) for presence; objectFit:cover keeps the
            exact lettering with no distortion. */}
        <motion.div
           initial={{ opacity: 0, y: 8 }}
           animate={{ opacity: 1, y: 0 }}
           transition={{ duration: 1.2, delay: 0.15, ease: [0.16, 1, 0.3, 1] }}
           style={{ marginBottom: HERO_RHYTHM.wordmarkToTagline }}
        >
          <img
            src="/vaelor-logo.png"
            alt="Vaelor"
            style={{
              display: 'block',
              width: '352px',
              maxWidth: '90vw',
              height: '26px',
              objectFit: 'cover',
              objectPosition: 'center 65%',
              margin: '0 auto',
            }}
          />
        </motion.div>

        {isAuthed && autherName ? (
          <motion.div 
            initial={{ opacity: 0, y: 10 }}
            animate={{ opacity: 1, y: 0 }}
            transition={{ duration: 1.4, delay: 0.4 }}
            className={`flex items-center justify-center px-4 py-2.5 rounded-xl bg-white/[0.02] border border-white/5 text-[11px] font-sans tracking-[0.2em] ${TEXT.disabled} uppercase backdrop-blur-md shadow-sm`}
          >
            ATHLETE ACCOUNT : <span className="text-white font-semibold ml-1.5">{autherName}</span>
          </motion.div>
        ) : (
          <motion.p 
            initial={{ opacity: 0 }}
            animate={{ opacity: 1 }}
            transition={{ duration: 1.4, delay: 0.4 }}
            className={`text-[11px] ${TEXT.primary} font-sans font-medium tracking-[0.4em] uppercase text-center ml-[0.4em] max-w-[280px]`}
          >
            Precision Physique Intelligence
          </motion.p>
        )}
        
        {/* Subtle Luxury Features Row */}
        <motion.div
          initial={{ opacity: 0, y: 10 }}
          animate={{ opacity: 1, y: 0 }}
          transition={{ duration: 1.2, delay: 0.5 }}
          className="grid grid-cols-3 gap-3 w-full max-w-sm mt-8 border-t border-b border-white/[0.05] py-5 bg-gradient-to-r from-transparent via-white/[0.01] to-transparent"
        >
          {/* Performance: Heart + Amber Glow */}
          <div className="flex flex-col items-center">
            <motion.div
              animate={{
                opacity: [0.6, 1, 0.6]
              }}
              transition={{ duration: 3, repeat: Infinity, ease: "easeInOut" }}
              style={{ filter: "drop-shadow(0 0 4px rgba(245,158,11,0.5))" }}
            >
              <Heart className="w-3.5 h-3.5 text-amber-500 mb-2" />
            </motion.div>
            <span className={`text-[11px] uppercase font-sans tracking-widest ${TEXT.primary} font-medium`}>Performance</span>
            <motion.span 
              animate={{
                boxShadow: [
                  "0 0 2px rgba(245,158,11,0.2)",
                  "0 0 8px rgba(245,158,11,0.8)",
                  "0 0 2px rgba(245,158,11,0.2)"
                ]
              }}
              transition={{ duration: 3, repeat: Infinity, ease: "easeInOut" }}
              className="w-1 h-1 rounded-full bg-amber-400 mt-2" 
            />
          </div>

          {/* Insights: Brain + Cyan Glow */}
          <div className="flex flex-col items-center border-l border-r border-white/5 px-2">
            <motion.div
              animate={{
                opacity: [0.6, 1, 0.6]
              }}
              transition={{ duration: 3, repeat: Infinity, ease: "easeInOut", delay: 0.5 }}
              style={{ filter: "drop-shadow(0 0 4px rgba(129,140,248,0.5))" }}
            >
              <Brain className={`w-3.5 h-3.5 ${COLOR.intelligence.text} mb-2`} />
            </motion.div>
            <span className={`text-[11px] uppercase font-sans tracking-widest ${TEXT.primary} font-medium`}>Insights</span>
            <motion.span 
              animate={{
                boxShadow: [
                  "0 0 2px rgba(129,140,248,0.2)",
                  "0 0 8px rgba(129,140,248,0.8)",
                  "0 0 2px rgba(129,140,248,0.2)"
                ]
              }}
              transition={{ duration: 3, repeat: Infinity, ease: "easeInOut", delay: 0.5 }}
              className="w-1 h-1 rounded-full bg-indigo-400 mt-2" 
            />
          </div>

          {/* Recovery: Shield + Emerald Glow */}
          <div className="flex flex-col items-center">
            <motion.div
              animate={{
                opacity: [0.6, 1, 0.6]
              }}
              transition={{ duration: 3, repeat: Infinity, ease: "easeInOut", delay: 1 }}
              style={{ filter: "drop-shadow(0 0 4px rgba(16,185,129,0.5))" }}
            >
              <Shield className="w-3.5 h-3.5 text-emerald-400 mb-2" />
            </motion.div>
            <span className={`text-[11px] uppercase font-sans tracking-widest ${TEXT.primary} font-medium`}>Recovery</span>
            <motion.span 
              animate={{
                boxShadow: [
                  "0 0 2px rgba(16,185,129,0.2)",
                  "0 0 8px rgba(16,185,129,0.8)",
                  "0 0 2px rgba(16,185,129,0.2)"
                ]
              }}
              transition={{ duration: 3, repeat: Infinity, ease: "easeInOut", delay: 1 }}
              className="w-1 h-1 rounded-full bg-emerald-400 mt-2" 
            />
          </div>
        </motion.div>
      </div>

      {/* Bottom Launch Button */}
      <motion.div 
        initial={{ opacity: 0, y: 20 }}
        animate={{ opacity: 1, y: 0 }}
        transition={{ duration: 1.2, delay: 0.6, ease: [0.16, 1, 0.3, 1] }}
        className="flex flex-col items-center gap-3 z-10 w-full max-w-[280px] mx-auto pb-4 mt-2"
      >
        {!isAuthed ? (
          <>
            <button
              onClick={onGoogleSignIn}
              disabled={isAuthLoading || !canSignIn}
              className={`w-full active:scale-[0.98] transition-all duration-300 relative group font-normal py-4 px-6 rounded-2xl font-sans text-[11px] tracking-[0.2em] uppercase overflow-hidden flex items-center justify-center gap-2.5 ${
                canSignIn
                  ? "bg-white text-zinc-950 shadow-[0_4px_24px_rgba(255,255,255,0.15)]"
                  : "bg-white/10 text-white/30 cursor-not-allowed"
              }`}
            >
              {isAuthLoading ? (
                <span className={`animate-pulse tracking-widest ${FONT.body} text-[11px] text-zinc-700`}>Connecting...</span>
              ) : (
                <>
                  <svg className="w-3.5 h-3.5 fill-current" viewBox="0 0 24 24">
                    <path d="M12.24 10.285V13.4h6.86c-.277 1.56-1.602 4.585-6.86 4.585-4.54 0-8.24-3.765-8.24-8.4s3.7-8.4 8.24-8.4c2.58 0 4.307 1.095 5.298 2.045l2.465-2.37C18.435 1.21 15.62 0 12.24 0 5.58 0 0 5.37 0 12s5.58 12 12.24 12c6.96 0 11.57-4.89 11.57-11.79 0-.795-.085-1.4-.195-1.925H12.24z"/>
                  </svg>
                  Sign In with Google
                </>
              )}
            </button>

            {/* Age attestation gate — Vaelor is 18+. Both this and the legal tick
                must be checked before Sign In with Google is enabled. */}
            <div className="flex items-start gap-2.5 w-full px-1">
              <button
                type="button"
                role="checkbox"
                aria-checked={confirmedAge}
                aria-label="I confirm I am 18 years of age or older"
                onClick={() => setConfirmedAge((v) => !v)}
                className={`mt-px shrink-0 w-4 h-4 rounded-[5px] border flex items-center justify-center transition-colors ${
                  confirmedAge ? "bg-white border-white" : "bg-white/[0.03] border-white/20 hover:border-white/40"
                }`}
              >
                {confirmedAge && <Check className="w-3 h-3 text-zinc-950" strokeWidth={3} />}
              </button>
              <p className={`text-[10px] leading-relaxed ${TEXT.tertiary} text-left`}>
                I confirm I am 18 years of age or older.
              </p>
            </div>

            {/* Legal agreement gate — the tick must be checked before the
                Google Sign-In button above is enabled. */}
            <div className="flex items-start gap-2.5 w-full px-1">
              <button
                type="button"
                role="checkbox"
                aria-checked={agreedToLegal}
                aria-label="I have read and agree to the Privacy Policy and Terms"
                onClick={() => setAgreedToLegal((v) => !v)}
                className={`mt-px shrink-0 w-4 h-4 rounded-[5px] border flex items-center justify-center transition-colors ${
                  agreedToLegal ? "bg-white border-white" : "bg-white/[0.03] border-white/20 hover:border-white/40"
                }`}
              >
                {agreedToLegal && <Check className="w-3 h-3 text-zinc-950" strokeWidth={3} />}
              </button>
              <p className={`text-[10px] leading-relaxed ${TEXT.tertiary} text-left`}>
                I have read and agree to the{" "}
                <button
                  type="button"
                  onClick={() => navigate(LEGAL_ROUTES.privacy)}
                  className="text-white/80 underline underline-offset-2 hover:text-white transition-colors"
                >
                  Privacy Policy
                </button>{" "}
                and{" "}
                <button
                  type="button"
                  onClick={() => navigate(LEGAL_ROUTES.terms)}
                  className="text-white/80 underline underline-offset-2 hover:text-white transition-colors"
                >
                  Terms
                </button>
                .
              </p>
            </div>
          </>
        ) : (
          <>
            {hasSavedProfile ? (
              <>
                <button
                  onClick={onRestore}
                  className="w-full active:scale-[0.98] transition-all duration-300 relative group bg-white text-zinc-950 font-normal py-4 px-6 rounded-2xl font-sans text-[11px] tracking-[0.2em] uppercase shadow-[0_4px_24px_rgba(255,255,255,0.15)] overflow-hidden"
                >
                  <span className="relative z-10 flex items-center justify-center gap-2">
                    Enter Dashboard
                  </span>
                </button>
                
                <button
                  id="btn-start-analysis"
                  onClick={onStart}
                  className="w-full active:scale-[0.98] transition-all duration-300 relative group bg-white/5 border border-white/10 text-white/50 hover:text-white/90 hover:bg-white/10 hover:border-white/20 py-3 px-6 rounded-2xl font-sans font-light text-[11px] tracking-[0.2em] uppercase overflow-hidden"
                >
                  <span className="relative z-10 flex items-center justify-center gap-2">
                    New Core Assessment
                  </span>
                </button>
              </>
            ) : (
              <>
                <button
                  id="btn-start-analysis"
                  onClick={onStart}
                  className="w-full active:scale-[0.98] transition-all duration-300 relative group bg-white/5 border border-white/10 text-white/90 hover:bg-white/10 hover:border-white/20 py-4 px-6 rounded-2xl font-sans font-light text-[11px] tracking-[0.2em] uppercase shadow-[0_0_20px_rgba(255,255,255,0.03),inset_0_0_15px_rgba(255,255,255,0.02)] overflow-hidden"
                >
                  <div className="absolute inset-0 bg-gradient-to-r from-white/0 via-white/[0.05] to-white/0 translate-x-[-100%] group-hover:translate-x-[100%] transition-transform duration-1000 ease-in-out" />
                  
                  <span className="relative z-10 flex items-center justify-center gap-2">
                    Begin Onboarding UI
                  </span>
                </button>

                <button
                  onClick={onLogout}
                  className="w-full active:scale-[0.98] transition-all duration-300 relative group bg-white/5 border border-white/10 text-red-500 hover:text-red-400 hover:bg-white/10 hover:border-white/20 py-4 px-6 rounded-2xl font-sans font-light text-[11px] tracking-[0.2em] uppercase shadow-[0_0_20px_rgba(239,68,68,0.1),inset_0_0_15px_rgba(239,68,68,0.02)] overflow-hidden"
                >
                  <div className="absolute inset-0 bg-gradient-to-r from-red-500/0 via-red-500/[0.05] to-red-500/0 translate-x-[-100%] group-hover:translate-x-[100%] transition-transform duration-1000 ease-in-out" />
                  
                  <span className="relative z-10 flex items-center justify-center gap-2 [text-shadow:0_0_8px_rgba(239,68,68,0.5)] font-semibold">
                    Logout
                  </span>
                </button>
              </>
            )}
          </>
        )}

        <div className="flex flex-col items-center gap-1.5 text-center mt-4">
          <div className="flex flex-col items-center">
            <div className={`text-[11px] ${TEXT.primary} font-sans font-medium tracking-[0.4em] uppercase text-center ml-[0.4em]`}>
              Designed and built in India
            </div>
            {/* Minimalist Flag Stripe with luxury dynamic breathing glow */}
            <motion.div 
              animate={{ 
                opacity: [0.6, 1, 0.6]
              }}
              transition={{
                duration: 2.5,
                repeat: Infinity,
                ease: "easeInOut"
              }}
              style={{ filter: "drop-shadow(0 0 6px rgba(255,255,255,0.5))" }}
              className="mt-3 flex w-14 h-[2px] rounded-full overflow-hidden"
            >
              <div className="flex-1 bg-[#FF9933] shadow-[0_0_6px_#FF9933]"></div>
              <div className="flex-1 bg-white shadow-[0_0_6px_#ffffff]"></div>
              <div className="flex-1 bg-[#138808] shadow-[0_0_6px_#138808]"></div>
            </motion.div>
          </div>
        </div>
      </motion.div>
    </div>
  );
}
