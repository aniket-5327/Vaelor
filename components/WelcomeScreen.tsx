import { useState } from "react";
import { motion, AnimatePresence } from "motion/react";
import { Heart, Brain, Shield, Terminal, CheckCircle2, AlertTriangle, Cpu } from "lucide-react";
import { firebaseConfig, CLOUD_SYNC_ENABLED, db } from "../utils/firebase";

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
  const [showDiagnostics, setShowDiagnostics] = useState(false);

  const isInitialized = db !== null;
  const currentHostname = window.location.hostname;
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
        <div className="flex items-center gap-2 px-3 py-1.5 rounded-full bg-white/[0.02] border border-white/5 text-[9px] font-sans text-zinc-400 backdrop-blur-md shadow-sm relative overflow-hidden group hover:bg-white/[0.04] transition-colors cursor-default">
          <div className="absolute inset-0 bg-gradient-to-r from-transparent via-white/10 to-transparent skew-x-[-20deg] animate-shine pointer-events-none" />
          <span className="w-1.5 h-1.5 rounded-full bg-zinc-400 relative z-10 shadow-[0_0_8px_rgba(255,255,255,0.8)]" />
          <span className="relative z-10 text-white/90 font-medium font-mono">Biometric Sync</span>
        </div>

        {/* v1.2 version badge in top-right with shimmer/glow */}
        <div className="flex items-center gap-2 px-3 py-1.5 rounded-full bg-white/[0.02] border border-white/5 text-[9px] font-sans text-zinc-400 backdrop-blur-md shadow-sm relative overflow-hidden group hover:bg-white/[0.04] transition-colors cursor-default">
          <div className="absolute inset-0 bg-gradient-to-r from-transparent via-white/10 to-transparent skew-x-[-20deg] animate-shine pointer-events-none" />
          <span className="w-1.5 h-1.5 rounded-full bg-amber-400 relative z-10 shadow-[0_0_8px_rgba(245,158,11,0.8)] animate-pulse" />
          <span className="relative z-10 text-white/90 font-medium font-mono">v1.2</span>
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
              <span className="text-[9px] font-sans tracking-[0.25em] text-zinc-400 uppercase font-semibold">
                SYSTEM CALIBRATION
              </span>
              {onClearError && (
                <button 
                  onClick={onClearError}
                  className="text-[9px] font-sans tracking-widest text-zinc-500 hover:text-zinc-200 transition-colors uppercase font-light"
                >
                  dismiss
                </button>
              )}
            </div>
            <p className="text-[9.5px] text-zinc-400 tracking-wide font-light leading-relaxed">
              {authError}
            </p>
          </div>
        </motion.div>
      )}

      {/* Center Cinematic Branding */}
      <div className="flex-1 flex flex-col justify-center items-center text-center px-4 z-10 w-full mt-2 pb-10">
        <motion.div
           initial={{ opacity: 0, scale: 0.95 }}
           animate={{ opacity: 1, scale: 1 }}
           transition={{ duration: 1.2, ease: [0.16, 1, 0.3, 1] }}
           className="relative mb-8"
        >
          {/* Custom V Emblem Logo Image */}
          <div className="h-32 w-32 mx-auto flex items-center justify-center relative">
            <img 
              src="/v-logo-1.png" 
              alt="Vaelor Logo" 
              className="w-full h-full object-contain relative z-10 drop-shadow-[0_4px_12px_rgba(0,0,0,0.4)]"
              onError={(e) => {
                e.currentTarget.style.display = 'none';
                if (e.currentTarget.nextElementSibling) {
                  e.currentTarget.nextElementSibling.classList.remove('hidden');
                }
              }}
            />
            
            {/* Fallback placeholder until user uploads the file */}
            <div className="hidden flex-col items-center justify-center text-center absolute inset-0 z-20">
              <span className="text-[10px] uppercase text-zinc-600 tracking-widest border border-dashed border-zinc-800 p-2 rounded-lg bg-black/50 backdrop-blur-sm">
                Awaiting<br/>Logo
              </span>
            </div>
          </div>
        </motion.div>

        <motion.h1 
          initial={{ opacity: 0, y: 10 }}
          animate={{ opacity: 1, y: 0 }}
          transition={{ duration: 1.2, delay: 0.2, ease: [0.16, 1, 0.3, 1] }}
          className="text-[32px] font-light tracking-[0.35em] uppercase text-white/90 mb-1.5"
        >
          VAELOR
        </motion.h1>

        <motion.div
          initial={{ opacity: 0, y: 5 }}
          animate={{ opacity: 1, y: 0 }}
          transition={{ duration: 1.2, delay: 0.3, ease: [0.16, 1, 0.3, 1] }}
          className="text-[9px] font-sans text-zinc-500 uppercase tracking-[0.2em] mb-4"
        >
          Built for disciplined self-improvement.
        </motion.div>

        {isAuthed && autherName ? (
          <motion.div 
            initial={{ opacity: 0, y: 10 }}
            animate={{ opacity: 1, y: 0 }}
            transition={{ duration: 1.4, delay: 0.4 }}
            className="flex items-center justify-center px-4 py-2.5 rounded-xl bg-white/[0.02] border border-white/5 text-[9px] font-sans tracking-[0.2em] text-zinc-500 uppercase backdrop-blur-md shadow-sm"
          >
            ATHLETE ACCOUNT : <span className="text-white font-semibold ml-1.5">{autherName}</span>
          </motion.div>
        ) : (
          <motion.p 
            initial={{ opacity: 0 }}
            animate={{ opacity: 1 }}
            transition={{ duration: 1.4, delay: 0.4 }}
            className="text-[10px] font-light tracking-[0.2em] text-zinc-500/90 max-w-[280px] uppercase"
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
                filter: [
                  "drop-shadow(0 0 1px rgba(245,158,11,0.2))",
                  "drop-shadow(0 0 6px rgba(245,158,11,0.7))",
                  "drop-shadow(0 0 1px rgba(245,158,11,0.2))"
                ]
              }}
              transition={{ duration: 3, repeat: Infinity, ease: "easeInOut" }}
            >
              <Heart className="w-3.5 h-3.5 text-amber-500 mb-2" />
            </motion.div>
            <span className="text-[8px] uppercase font-sans tracking-widest text-white font-medium">Performance</span>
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
                filter: [
                  "drop-shadow(0 0 1px rgba(6,182,212,0.2))",
                  "drop-shadow(0 0 6px rgba(6,182,212,0.7))",
                  "drop-shadow(0 0 1px rgba(6,182,212,0.2))"
                ]
              }}
              transition={{ duration: 3, repeat: Infinity, ease: "easeInOut", delay: 0.5 }}
            >
              <Brain className="w-3.5 h-3.5 text-cyan-400 mb-2" />
            </motion.div>
            <span className="text-[8px] uppercase font-sans tracking-widest text-white font-medium">Insights</span>
            <motion.span 
              animate={{
                boxShadow: [
                  "0 0 2px rgba(6,182,212,0.2)",
                  "0 0 8px rgba(6,182,212,0.8)",
                  "0 0 2px rgba(6,182,212,0.2)"
                ]
              }}
              transition={{ duration: 3, repeat: Infinity, ease: "easeInOut", delay: 0.5 }}
              className="w-1 h-1 rounded-full bg-cyan-400 mt-2" 
            />
          </div>

          {/* Recovery: Shield + Emerald Glow */}
          <div className="flex flex-col items-center">
            <motion.div
              animate={{
                filter: [
                  "drop-shadow(0 0 1px rgba(16,185,129,0.2))",
                  "drop-shadow(0 0 6px rgba(16,185,129,0.7))",
                  "drop-shadow(0 0 1px rgba(16,185,129,0.2))"
                ]
              }}
              transition={{ duration: 3, repeat: Infinity, ease: "easeInOut", delay: 1 }}
            >
              <Shield className="w-3.5 h-3.5 text-emerald-400 mb-2" />
            </motion.div>
            <span className="text-[8px] uppercase font-sans tracking-widest text-white font-medium">Recovery</span>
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
          <button
            onClick={onGoogleSignIn}
            disabled={isAuthLoading}
            className="w-full active:scale-[0.98] transition-all duration-300 relative group bg-white text-zinc-950 font-normal py-4 px-6 rounded-2xl font-sans text-[11px] tracking-[0.2em] uppercase shadow-[0_4px_24px_rgba(255,255,255,0.15)] overflow-hidden flex items-center justify-center gap-2.5 disabled:opacity-50"
          >
            {isAuthLoading ? (
              <span className="animate-pulse tracking-widest font-mono text-[9px] text-zinc-700">Calibrating Cloud Sync...</span>
            ) : (
              <>
                <svg className="w-3.5 h-3.5 fill-current" viewBox="0 0 24 24">
                  <path d="M12.24 10.285V13.4h6.86c-.277 1.56-1.602 4.585-6.86 4.585-4.54 0-8.24-3.765-8.24-8.4s3.7-8.4 8.24-8.4c2.58 0 4.307 1.095 5.298 2.045l2.465-2.37C18.435 1.21 15.62 0 12.24 0 5.58 0 0 5.37 0 12s5.58 12 12.24 12c6.96 0 11.57-4.89 11.57-11.79 0-.795-.085-1.4-.195-1.925H12.24z"/>
                </svg>
                Sign In with Google
              </>
            )}
          </button>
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
                  className="w-full active:scale-[0.98] transition-all duration-300 relative group bg-white/5 border border-white/10 text-white/50 hover:text-white/90 hover:bg-white/10 hover:border-white/20 py-3 px-6 rounded-2xl font-sans font-light text-[10px] tracking-[0.2em] uppercase overflow-hidden"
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
            <div className="text-[9px] text-white font-sans font-medium tracking-[0.4em] uppercase text-center ml-[0.4em]">
              Designed and built in India
            </div>
            {/* Minimalist Flag Stripe with luxury dynamic breathing glow */}
            <motion.div 
              animate={{ 
                filter: [
                  "drop-shadow(0 0 2px rgba(255,255,255,0.2))",
                  "drop-shadow(0 0 8px rgba(255,255,255,0.75))",
                  "drop-shadow(0 0 2px rgba(255,255,255,0.2))"
                ]
              }}
              transition={{
                duration: 2.5,
                repeat: Infinity,
                ease: "easeInOut"
              }}
              className="mt-3 flex w-14 h-[2px] rounded-full overflow-hidden"
            >
              <div className="flex-1 bg-[#FF9933] shadow-[0_0_6px_#FF9933]"></div>
              <div className="flex-1 bg-white shadow-[0_0_6px_#ffffff]"></div>
              <div className="flex-1 bg-[#138808] shadow-[0_0_6px_#138808]"></div>
            </motion.div>
          </div>

          {/* System Diagnostics Trigger */}
          <button
            type="button"
            onClick={() => setShowDiagnostics(!showDiagnostics)}
            className="mt-4 px-2.5 py-1 rounded border border-white/5 bg-white/[0.01] text-[8px] font-mono tracking-widest text-zinc-500 hover:text-zinc-300 hover:border-white/10 uppercase transition-all duration-200 flex items-center gap-1.5 cursor-pointer focus:outline-none"
          >
            <Terminal className="w-2.5 h-2.5 text-zinc-500" />
            {showDiagnostics ? "Hide Panel" : "Show Diagnostics"}
          </button>
        </div>
      </motion.div>

      {/* Diagnostics Panel Modal/Drawer overlay */}
      <AnimatePresence>
        {showDiagnostics && (
          <motion.div
            initial={{ opacity: 0, y: 15 }}
            animate={{ opacity: 1, y: 0 }}
            exit={{ opacity: 0, y: 15 }}
            transition={{ duration: 0.3, ease: [0.16, 1, 0.3, 1] }}
            className="absolute bottom-6 inset-x-6 z-50 p-5 rounded-2xl border border-white/10 bg-zinc-950/95 backdrop-blur-xl shadow-[0_24px_50px_rgba(0,0,0,0.9)] max-h-[85vh] overflow-y-auto"
          >
            <div className="flex justify-between items-center border-b border-white/5 pb-3 mb-4">
              <div className="flex items-center gap-2">
                <Cpu className="w-4 h-4 text-zinc-400" />
                <span className="text-[10px] font-sans tracking-[0.2em] text-white uppercase font-bold">
                  VAELOR CORE INTERFACE
                </span>
              </div>
              <button 
                onClick={() => setShowDiagnostics(false)}
                className="text-[9px] font-mono tracking-widest text-zinc-400 hover:text-white uppercase transition-colors"
              >
                Close [esc]
              </button>
            </div>

            <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
              <div className="space-y-3">
                <div className="border border-white/5 rounded-xl p-3 bg-white/[0.01]">
                  <span className="block text-[8px] font-mono tracking-widest text-zinc-500 uppercase mb-1">PROJECT CONFIGURATION</span>
                  <div className="space-y-1.5">
                    <div className="flex justify-between text-[10px] font-mono text-zinc-400">
                      <span>PROJECT_ID:</span>
                      <span className="text-white select-all">{firebaseConfig.projectId || "MISSING"}</span>
                    </div>
                    <div className="flex justify-between text-[10px] font-mono text-zinc-400">
                      <span>AUTH_DOMAIN:</span>
                      <span className="text-white select-all">{firebaseConfig.authDomain || "MISSING"}</span>
                    </div>
                    <div className="flex justify-between text-[10px] font-mono text-zinc-400">
                      <span>HOSTNAME:</span>
                      <span className="text-white select-all">{currentHostname}</span>
                    </div>
                    <div className="flex justify-between text-[10px] font-mono text-zinc-400">
                      <span>SYNC ENGINE:</span>
                      <span className={CLOUD_SYNC_ENABLED ? "text-emerald-400 font-bold" : "text-amber-500 font-bold"}>
                        {CLOUD_SYNC_ENABLED ? "CLOUD_SYNC_ACTIVE" : "STANDBY_OFFLINE_ONLY"}
                      </span>
                    </div>
                  </div>
                </div>

                <div className="border border-white/5 rounded-xl p-3 bg-white/[0.01]">
                  <span className="block text-[8px] font-mono tracking-widest text-zinc-500 uppercase mb-1">FIREBASE CORE SERVICE</span>
                  <div className="space-y-1.5">
                    <div className="flex justify-between items-center text-[10px] font-mono text-zinc-400">
                      <span>INIT_STATUS:</span>
                      <span className="flex items-center gap-1">
                        {isInitialized ? (
                          <>
                            <CheckCircle2 className="w-3.5 h-3.5 text-emerald-400" />
                            <span className="text-emerald-400 font-bold">INITIALIZATION_SUCCESS</span>
                          </>
                        ) : (
                          <>
                            <AlertTriangle className="w-3.5 h-3.5 text-rose-500" />
                            <span className="text-rose-500 font-bold">UNINITIALIZED</span>
                          </>
                        )}
                      </span>
                    </div>
                    <div className="flex justify-between text-[10px] font-mono text-zinc-400">
                      <span>FIRESTORE CACHE:</span>
                      <span className="text-emerald-400">PERSISTENT_INDEXEDDB_CACHE</span>
                    </div>
                  </div>
                </div>
              </div>

              <div className="space-y-3">
                <div className="border border-white/5 rounded-xl p-3 bg-white/[0.01] h-full flex flex-col justify-between">
                  <div>
                    <span className="block text-[8px] font-mono tracking-widest text-zinc-500 uppercase mb-2">DOMAIN AUTHORIZATION MANUAL</span>
                    <p className="text-[10px] text-zinc-400 leading-relaxed space-y-2">
                      Authentication popups will report <code className="text-rose-400">auth/unauthorized-domain</code> if your console project settings are outdated.
                    </p>
                    <ul className="text-[9.5px] text-zinc-400 space-y-1.5 mt-2 list-decimal list-inside leading-relaxed">
                      <li>Open the <a href="https://console.firebase.google.com/" target="_blank" rel="noopener noreferrer" className="text-white underline hover:text-zinc-300">Firebase Console</a></li>
                      <li>Go to <strong className="text-white">Authentication</strong> &gt; <strong className="text-white">Settings</strong> &gt; <strong className="text-white">Authorized domains</strong></li>
                      <li>Double check that the exact host <code className="text-emerald-400 select-all font-mono italic">{currentHostname}</code> page is listed</li>
                      <li>Confirm that the Secrets variables (<code className="text-zinc-300">VITE_FIREBASE_API_KEY</code>, <code className="text-zinc-300">VITE_FIREBASE_AUTH_DOMAIN</code> etc.) are inputted correctly with no trailing whitespaces.</li>
                    </ul>
                  </div>
                  <div className="border-t border-white/5 pt-2 mt-2">
                    <p className="text-[8px] font-mono text-zinc-500 leading-normal">
                      A rebuild is NOT needed after domain changes. Host additions are immediately applied on Firebase's authentication servers.
                    </p>
                  </div>
                </div>
              </div>
            </div>
          </motion.div>
        )}
      </AnimatePresence>
    </div>
  );
}
