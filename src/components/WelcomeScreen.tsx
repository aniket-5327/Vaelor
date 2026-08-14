import { useState } from "react";
import { useNavigate } from "react-router-dom";
import { motion } from "motion/react";
import { Heart, Brain, Shield, Check, Info, X } from "lucide-react";
import { FONT, TYPE } from "../styles/typography";
import { COLOR, TEXT, BORDER, SURFACE, BACKGROUND } from "../styles/colors";
import { RADIUS } from "../styles/radii";
import { button } from "../styles/buttons";
import { LEGAL_ROUTES } from "../config/legal";
import { HEALTH_DATA_CATEGORIES } from "../utils/consent";

interface WelcomeScreenProps {
  onStart: () => void;
  onRestore: () => void;
  hasSavedProfile: boolean;
  onGoogleSignIn: () => Promise<boolean> | void;
  isAuthed: boolean;
  autherName?: string;
  isAuthLoading: boolean;
  authError?: string | null;
  onClearError?: () => void;
  onLogout?: () => void;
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
  // Gate Google Sign-In behind explicit Terms acceptance and separate Health Data Consent (Task 30).
  const [agreedToTerms, setAgreedToTerms] = useState(false);
  const [agreedToHealthConsent, setAgreedToHealthConsent] = useState(false);
  const [showCategoriesModal, setShowCategoriesModal] = useState(false);

  const canSignIn = agreedToTerms && agreedToHealthConsent;

  const handleSignInClick = () => {
    if (!canSignIn) return;
    onGoogleSignIn();
  };
  const renderAuthControls = (isDesktop: boolean) => (
    <div className={isDesktop ? "flex flex-col gap-2.5 w-full" : "flex flex-col items-center gap-3 w-full"}>
      <button
        onClick={handleSignInClick}
        disabled={isAuthLoading || !canSignIn}
        className={`w-full ${button("primary", isDesktop ? "md" : "lg")} font-normal uppercase tracking-[0.2em] text-xs gap-2.5`}
      >
        {isAuthLoading ? (
          <span className={`animate-pulse tracking-widest ${FONT.body} text-xs`}>Connecting...</span>
        ) : (
          <>
            <svg className="w-3.5 h-3.5 fill-current shrink-0" viewBox="0 0 24 24">
              <path d="M12.24 10.285V13.4h6.86c-.277 1.56-1.602 4.585-6.86 4.585-4.54 0-8.24-3.765-8.24-8.4s3.7-8.4 8.24-8.4c2.58 0 4.307 1.095 5.298 2.045l2.465-2.37C18.435 1.21 15.62 0 12.24 0 5.58 0 0 5.37 0 12s5.58 12 12.24 12c6.96 0 11.57-4.89 11.57-11.79 0-.795-.085-1.4-.195-1.925H12.24z"/>
            </svg>
            Sign In with Google
          </>
        )}
      </button>

      {/* Checkbox 1: Terms acceptance & Privacy Policy acknowledgement */}
      <div className="flex items-start gap-2.5 w-full px-1">
        <button
          type="button"
          role="checkbox"
          aria-checked={agreedToTerms}
          aria-label="I have read and agree to the Privacy Policy and Terms"
          onClick={() => setAgreedToTerms((v) => !v)}
          className={`mt-px shrink-0 w-4 h-4 rounded-[5px] border flex items-center justify-center transition-colors ${
            agreedToTerms ? "bg-[var(--sandbox-header-bg)] border-[var(--sandbox-header-bg)]" : `${SURFACE.subtle} ${BORDER.default} hover:${BORDER.strong}`
          }`}
        >
          {agreedToTerms && <Check className="w-3 h-3 text-[var(--sandbox-header-ink)]" strokeWidth={3} />}
        </button>
        <p className={`text-xs leading-relaxed ${TEXT.tertiary} text-left`}>
          I have read and agree to the{" "}
          <button
            type="button"
            onClick={() => navigate(LEGAL_ROUTES.privacy)}
            className={`${TEXT.secondary} underline underline-offset-2 hover:${TEXT.primary} transition-colors`}
          >
            Privacy Policy
          </button>{" "}
          and{" "}
          <button
            type="button"
            onClick={() => navigate(LEGAL_ROUTES.terms)}
            className={`${TEXT.secondary} underline underline-offset-2 hover:${TEXT.primary} transition-colors`}
          >
            Terms
          </button>
          .
        </p>
      </div>

      {/* Checkbox 2: Explicit Health Data Processing Consent (Task 30 / DPDP Act 2023) */}
      <div className="flex items-start gap-2.5 w-full px-1 mt-0.5">
        <button
          type="button"
          role="checkbox"
          aria-checked={agreedToHealthConsent}
          aria-label="I consent to Vaelor processing my health and fitness data"
          onClick={() => setAgreedToHealthConsent((v) => !v)}
          className={`mt-0.5 shrink-0 w-4 h-4 rounded-[5px] border flex items-center justify-center transition-colors ${
            agreedToHealthConsent ? "bg-[var(--sandbox-header-bg)] border-[var(--sandbox-header-bg)]" : `${SURFACE.subtle} ${BORDER.default} hover:${BORDER.strong}`
          }`}
        >
          {agreedToHealthConsent && <Check className="w-3 h-3 text-[var(--sandbox-header-ink)]" strokeWidth={3} />}
        </button>
        <div className="flex-1 text-left">
          <span className={`text-xs font-semibold ${TEXT.primary} block`}>Health &amp; fitness data</span>
          <p className={`text-xs leading-relaxed ${TEXT.tertiary} mt-0.5`}>
            I consent to Vaelor processing my health &amp; fitness data to provide app features.
          </p>
          <button
            type="button"
            onClick={() => setShowCategoriesModal(true)}
            className={`${TEXT.secondary} underline underline-offset-2 hover:${TEXT.primary} text-xs inline-flex items-center gap-0.5 mt-1`}
          >
            View details <Info className="w-3 h-3 inline" />
          </button>
        </div>
      </div>
    </div>
  );

  return (
    <div id="welcome-screen" className={`flex flex-col justify-between h-full p-8 relative overflow-hidden ${BACKGROUND.canvas} font-sans pb-12`}>
      {/* Background ambient luxury glow — one ambient wash (radial gradient) instead of
          stacking a second blurred orb hotspot on top of it; keeps the first-impression
          screen calm rather than competing for focus. */}
      <div className="absolute inset-0 bg-[radial-gradient(ellipse_at_top,_var(--tw-gradient-stops))] from-[var(--card-sheen)] via-[var(--bg-canvas)] to-[var(--bg-canvas)] pointer-events-none" />
      <div className="absolute inset-x-0 top-0 h-[30vh] bg-gradient-to-b from-[var(--card-sheen)] to-transparent pointer-events-none" />

      {/* Top Brand Tag Subtlety & Desktop Header */}
      <motion.div 
        initial={{ opacity: 0, y: -10 }}
        animate={{ opacity: 1, y: 0 }}
        transition={{ duration: 1, ease: [0.16, 1, 0.3, 1] }}
        className="flex justify-between items-center z-30 w-full pb-4 relative min-h-[56px]"
      >
        {/* Biometric Sync & Version badges on left */}
        <div className="flex items-center gap-2.5 z-10">
          <div className={`flex items-center gap-2 px-3 py-1.5 ${RADIUS.full} ${SURFACE.subtle} border ${BORDER.hairline} text-xs font-sans ${TEXT.tertiary} backdrop-blur-md shadow-sm relative overflow-hidden group hover:${SURFACE.default} transition-colors cursor-default`}>
            <div className="absolute inset-0 bg-gradient-to-r from-transparent via-[var(--surface-hover)] to-transparent skew-x-[-20deg] animate-shine pointer-events-none" />
            <span className={`w-1.5 h-1.5 ${RADIUS.full} ${TEXT.disabled} bg-current relative z-10 shadow-[0_0_8px_var(--glow-white)]`} />
            <span className={`relative z-10 ${TEXT.primary} font-medium ${FONT.body}`}>Cloud Sync</span>
          </div>

          <div className={`flex items-center gap-2 px-3 py-1.5 ${RADIUS.full} ${SURFACE.subtle} border ${BORDER.hairline} text-xs font-sans ${TEXT.tertiary} backdrop-blur-md shadow-sm relative overflow-hidden group hover:${SURFACE.default} transition-colors cursor-default`}>
            <span className={`w-1.5 h-1.5 ${RADIUS.full} ${COLOR.warning.solid} relative z-10 shadow-[0_0_8px_var(--icon-badge-glow-warning)] animate-pulse`} />
            <span className={`relative z-10 ${TEXT.primary} font-medium ${FONT.body}`}>v1.2</span>
          </div>
        </div>

        {/* Desktop Header Center Logo */}
        <div className="hidden lg:flex items-center absolute left-1/2 -translate-x-1/2 top-1 z-10 pointer-events-none">
          <img
            src="/vaelor-logo.png"
            alt="Vaelor"
            style={{
              display: 'block',
              width: '160px',
              height: '40px',
              objectFit: 'cover',
              objectPosition: 'center 42%',
            }}
          />
        </div>

        {/* Desktop Header Center-Right Controls: Login button & Checkboxes beside centered logo */}
        <div className="hidden lg:flex items-center gap-4 z-30 ml-auto">
          {!isAuthed ? (
            <div className={`p-4 ${RADIUS.lg} ${SURFACE.subtle} border ${BORDER.hairline} backdrop-blur-md shadow-xl w-84 shrink-0`}>
              {renderAuthControls(true)}
            </div>
          ) : (
            <div className="flex items-center gap-3">
              {autherName && (
                <div className={`px-3 py-2 ${RADIUS.md} ${SURFACE.subtle} border ${BORDER.hairline} text-xs font-sans ${TEXT.tertiary} uppercase`}>
                  ATHLETE : <span className={`${TEXT.primary} font-semibold ml-1`}>{autherName}</span>
                </div>
              )}
              {hasSavedProfile ? (
                <button onClick={onRestore} className={`${button("primary", "md")} text-xs uppercase tracking-wider`}>
                  Enter Dashboard
                </button>
              ) : (
                <button onClick={onStart} className={`${button("primary", "md")} text-xs uppercase tracking-wider`}>
                  Begin Onboarding
                </button>
              )}
            </div>
          )}
        </div>
      </motion.div>

      {/* Premium Notification Center */}
      {authError && (
        <motion.div 
          initial={{ opacity: 0, y: -10 }}
          animate={{ opacity: 1, y: 0 }}
          className={`z-50 w-full max-w-sm mx-auto my-3 p-4 ${RADIUS.md} border ${BORDER.hairline} ${BACKGROUND.raisedBlur} backdrop-blur-md shadow-[var(--shadow-raised)] relative`}
        >
          <div className="flex flex-col gap-2">
            <div className="flex justify-between items-center">
              <span className={`text-xs font-sans tracking-[0.25em] ${TEXT.tertiary} uppercase font-semibold`}>
SIGN-IN STATUS
              </span>
              {onClearError && (
                <button
                  onClick={onClearError}
                  className={`text-xs font-sans tracking-widest ${TEXT.disabled} hover:${TEXT.secondary} transition-colors uppercase font-light`}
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

        {/* VAELOR Wordmark — the logo's own typography, cropped from the brand PNG. */}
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
            className={`flex items-center justify-center px-4 py-2.5 ${RADIUS.md} ${SURFACE.subtle} border ${BORDER.hairline} text-xs font-sans tracking-[0.2em] ${TEXT.disabled} uppercase backdrop-blur-md shadow-sm`}
          >
            ATHLETE ACCOUNT : <span className={`${TEXT.primary} font-semibold ml-1.5`}>{autherName}</span>
          </motion.div>
        ) : (
          <motion.p
            initial={{ opacity: 0 }}
            animate={{ opacity: 1 }}
            transition={{ duration: 1.4, delay: 0.4 }}
            className={`text-xs ${TEXT.primary} font-sans font-medium tracking-[0.4em] uppercase text-center ml-[0.4em] max-w-[280px]`}
          >
            Precision Physique Tracking
          </motion.p>
        )}
        
        {/* Subtle Luxury Features Row */}
        <motion.div
          initial={{ opacity: 0, y: 10 }}
          animate={{ opacity: 1, y: 0 }}
          transition={{ duration: 1.2, delay: 0.5 }}
          className={`grid grid-cols-3 gap-3 w-full max-w-sm mt-8 border-t border-b ${BORDER.hairline} py-5 bg-gradient-to-r from-transparent via-[var(--card-sheen)] to-transparent`}
        >
          {/* Performance */}
          <div className="flex flex-col items-center">
            <motion.div
              animate={{
                opacity: [0.6, 1, 0.6]
              }}
              transition={{ duration: 3, repeat: Infinity, ease: "easeInOut" }}
              style={{ filter: "drop-shadow(0 0 4px rgba(245,158,11,0.5))" }}
            >
              <Heart className={`w-3.5 h-3.5 ${COLOR.warning.text} mb-2`} />
            </motion.div>
            <span className={`text-xs uppercase font-sans tracking-widest ${TEXT.primary} font-medium`}>Performance</span>
          </div>

          {/* Insights */}
          <div className={`flex flex-col items-center border-l border-r ${BORDER.hairline} px-2`}>
            <motion.div
              animate={{
                opacity: [0.6, 1, 0.6]
              }}
              transition={{ duration: 3, repeat: Infinity, ease: "easeInOut", delay: 0.5 }}
              style={{ filter: "drop-shadow(0 0 4px rgba(129,140,248,0.5))" }}
            >
              <Brain className={`w-3.5 h-3.5 ${COLOR.intelligence.text} mb-2`} />
            </motion.div>
            <span className={`text-xs uppercase font-sans tracking-widest ${TEXT.primary} font-medium`}>Insights</span>
          </div>

          {/* Recovery */}
          <div className="flex flex-col items-center">
            <motion.div
              animate={{
                opacity: [0.6, 1, 0.6]
              }}
              transition={{ duration: 3, repeat: Infinity, ease: "easeInOut", delay: 1 }}
              style={{ filter: "drop-shadow(0 0 4px rgba(16,185,129,0.5))" }}
            >
              <Shield className={`w-3.5 h-3.5 ${COLOR.success.text} mb-2`} />
            </motion.div>
            <span className={`text-xs uppercase font-sans tracking-widest ${TEXT.primary} font-medium`}>Recovery</span>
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
            <div className="lg:hidden w-full">
              {renderAuthControls(false)}
            </div>
            
            {/* Modal for Disclosed Health Data Categories */}
            {showCategoriesModal && (
              <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-black/70 backdrop-blur-sm">
                <div className={`w-full max-w-md max-h-[80vh] flex flex-col p-6 ${RADIUS.lg} ${BACKGROUND.canvas} border ${BORDER.default} shadow-2xl relative overflow-hidden`}>
                  <div className="flex justify-between items-center pb-3 border-b border-[var(--border-hairline)] mb-4">
                    <h3 className={`text-sm font-semibold ${TEXT.primary} uppercase tracking-wider`}>Health Data Processing Consent</h3>
                    <button
                      onClick={() => setShowCategoriesModal(false)}
                      className={`p-1 ${TEXT.tertiary} hover:${TEXT.primary} transition-colors`}
                    >
                      <X className="w-4 h-4" />
                    </button>
                  </div>
                  <p className={`text-xs ${TEXT.secondary} mb-4 leading-relaxed`}>
                    In accordance with applicable privacy laws (including India's DPDP Act 2023), Vaelor requires your explicit consent to collect, store, and process the following categories of health and fitness data solely to provide app features:
                  </p>
                  <div className="flex-1 overflow-y-auto space-y-3 pr-1">
                    {HEALTH_DATA_CATEGORIES.map((cat) => (
                      <div key={cat.key} className={`p-3 ${RADIUS.md} ${SURFACE.subtle} border ${BORDER.hairline}`}>
                        <div className={`text-xs font-semibold ${TEXT.primary} mb-1`}>{cat.label}</div>
                        <div className={`text-xs ${TEXT.tertiary} leading-normal`}>{cat.description}</div>
                      </div>
                    ))}
                  </div>
                  <button
                    onClick={() => {
                      setAgreedToHealthConsent(true);
                      setShowCategoriesModal(false);
                    }}
                    className={`w-full mt-4 ${button("primary", "md")} text-xs font-semibold uppercase tracking-wider`}
                  >
                    I Agree & Grant Consent
                  </button>
                </div>
              </div>
            )}
          </>
        ) : (
          <>
            {hasSavedProfile ? (
              <>
                <button
                  onClick={onRestore}
                  className={`w-full ${button("primary", "lg")} font-normal uppercase tracking-[0.2em] text-xs`}
                >
                  <span className="relative z-10 flex items-center justify-center gap-2">
                    Enter Dashboard
                  </span>
                </button>

                <button
                  id="btn-start-analysis"
                  onClick={onStart}
                  className={`w-full ${button("secondary", "lg")} font-light uppercase tracking-[0.2em] text-xs`}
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
                  className={`w-full ${button("primary", "lg")} relative group overflow-hidden font-light uppercase tracking-[0.2em] text-xs`}
                >
                  <div className="absolute inset-0 bg-gradient-to-r from-transparent via-[var(--surface-hover)] to-transparent translate-x-[-100%] group-hover:translate-x-[100%] transition-transform duration-1000 ease-in-out" />

                  <span className="relative z-10 flex items-center justify-center gap-2">
                    Begin Onboarding UI
                  </span>
                </button>

                <button
                  onClick={onLogout}
                  className={`w-full ${button("ghost", "md")} font-light uppercase tracking-[0.2em] text-xs`}
                >
                  <span className="relative z-10 flex items-center justify-center gap-2">
                    Logout
                  </span>
                </button>
              </>
            )}
          </>
        )}

        <div className="flex flex-col items-center gap-1.5 text-center mt-4">
          <div className="flex flex-col items-center">
            <div className={`text-xs ${TEXT.primary} font-sans font-medium tracking-[0.4em] uppercase text-center ml-[0.4em]`}>
              Designed and built in India
            </div>
            {/* Minimalist Flag Stripe with luxury dynamic breathing glow.
                Flag colors (#FF9933/#138808) are the real Indian tricolor,
                not brand accents — intentionally left as raw hex. */}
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
              className={`mt-3 flex w-14 h-[2px] ${RADIUS.full} overflow-hidden`}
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
