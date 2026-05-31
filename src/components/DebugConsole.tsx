import React, { useState } from 'react';
import { useLocation } from 'react-router-dom';

interface DebugConsoleProps {
  renderCount: number;
  globalCalorieTarget?: number;
  authState: string;
  profileExists: boolean;
  onboardingStarted: boolean;
  onboardingCompleted: boolean;
  calibrationComplete: boolean;
  currentRoute: string;
  activeListenerCount?: number;
  activeFirestoreSubs?: number;
  lastRouteTransition?: string;
  lastAuthTransition?: string;
  lastFirestoreRead?: string;
  lastFirestoreWrite?: string;
  // Firestore Diagnostic Fields
  fsDocExists?: string;
  fsProfileCompleted?: string;
  fsHasAnswers?: string;
  fsHasAnalysis?: string;
  fsLastWrite?: string;
}

export function DebugConsole({ 
  renderCount, 
  globalCalorieTarget,
  authState,
  profileExists,
  onboardingStarted,
  onboardingCompleted,
  calibrationComplete,
  currentRoute,
  activeListenerCount,
  activeFirestoreSubs,
  lastRouteTransition,
  lastAuthTransition,
  lastFirestoreRead,
  lastFirestoreWrite,
  fsDocExists,
  fsProfileCompleted,
  fsHasAnswers,
  fsHasAnalysis,
  fsLastWrite
}: DebugConsoleProps) {
  const [isOpen, setIsOpen] = useState(true); // Default open to inspect immediately

  if (!isOpen) {
    return (
      <button 
        onClick={() => setIsOpen(true)}
        className="fixed bottom-2 left-2 z-[9999] bg-zinc-900 border border-white/10 text-white p-1.5 rounded text-[8px] font-mono tracking-wider opacity-60 hover:opacity-100 uppercase cursor-pointer"
        id="debug-expand-btn"
      >
        [Show System Diagnostics]
      </button>
    );
  }

  return (
    <div 
      className="fixed bottom-2 left-2 z-[9999] w-72 bg-black/95 border border-emerald-500/30 p-3.5 rounded-xl text-[9px] text-zinc-300 font-mono shadow-[0_10px_30px_rgba(0,0,0,0.8)] flex flex-col gap-1.5 opacity-95 backdrop-blur-lg"
      id="debug-overlay-card"
    >
      <div className="flex justify-between items-center border-b border-white/10 pb-1.5 mb-1">
        <span className="text-emerald-400 font-bold tracking-widest text-[9px]">VAELOR SYSTEM OVERLAY</span>
        <button 
          onClick={() => setIsOpen(false)} 
          className="text-zinc-500 hover:text-white text-[10px] p-0.5 cursor-pointer"
          id="debug-close-btn"
        >
          ✕
        </button>
      </div>

      {fsDocExists && (
        <div className="bg-zinc-900/50 p-2 rounded border border-white/[0.05] mb-2 flex flex-col gap-1">
          <div className="text-[8px] text-amber-500 font-bold mb-1 uppercase">Firestore Document</div>
          <div className="flex justify-between"><span className="text-emerald-400/70">Exists:</span> <span className="text-white font-medium">{fsDocExists}</span></div>
          <div className="flex justify-between"><span className="text-emerald-400/70">Profile Completed:</span> <span className="text-white font-medium">{fsProfileCompleted}</span></div>
          <div className="flex justify-between"><span className="text-emerald-400/70">Answers Present:</span> <span className="text-white font-medium">{fsHasAnswers}</span></div>
          <div className="flex justify-between"><span className="text-emerald-400/70">Analysis Present:</span> <span className="text-white font-medium">{fsHasAnalysis}</span></div>
          <div className="flex justify-between"><span className="text-emerald-400/70">Last Write:</span> <span className="text-zinc-400 truncate max-w-[120px]">{fsLastWrite}</span></div>
        </div>
      )}

      <div className="flex justify-between border-b border-white/[0.03] pb-[3px]">

        <span className="text-zinc-500">authState:</span>
        <span className="text-white truncate max-w-[170px] font-medium" title={authState}>{authState}</span>
      </div>
      <div className="flex justify-between border-b border-white/[0.03] pb-[3px]">
        <span className="text-zinc-500">profileExists:</span>
        <span className={profileExists ? "text-emerald-400" : "text-amber-500"}>
          {profileExists ? "TRUE" : "FALSE"}
        </span>
      </div>
      <div className="flex justify-between border-b border-white/[0.03] pb-[3px]">
        <span className="text-zinc-500">onboardingStarted:</span>
        <span className={onboardingStarted ? "text-emerald-400" : "text-zinc-500"}>
          {onboardingStarted ? "TRUE" : "FALSE"}
        </span>
      </div>
      <div className="flex justify-between border-b border-white/[0.03] pb-[3px]">
        <span className="text-zinc-500">onboardingCompleted:</span>
        <span className={onboardingCompleted ? "text-emerald-400 font-bold" : "text-rose-500"}>
          {onboardingCompleted ? "TRUE" : "FALSE"}
        </span>
      </div>
      <div className="flex justify-between border-b border-white/[0.03] pb-[3px]">
        <span className="text-zinc-500">calibrationComplete:</span>
        <span className={calibrationComplete ? "text-emerald-400 font-bold" : "text-rose-500"}>
          {calibrationComplete ? "TRUE" : "FALSE"}
        </span>
      </div>
      <div className="flex justify-between border-b border-white/[0.03] pb-[3px]">
        <span className="text-zinc-500">currentRoute:</span>
        <span className="text-cyan-400 font-semibold">{currentRoute}</span>
      </div>
      <div className="flex justify-between border-b border-white/[0.03] pb-[3px]">
        <span className="text-zinc-500">renderCount:</span>
        <span className="text-zinc-400">{renderCount}</span>
      </div>
      <div className="flex justify-between border-b border-white/[0.03] pb-[3px]">
        <span className="text-zinc-500">activeListeners:</span>
        <span className="text-zinc-400">{activeListenerCount ?? 1}</span>
      </div>
      <div className="flex justify-between border-b border-white/[0.03] pb-[3px]">
        <span className="text-zinc-500">activeFsSubs:</span>
        <span className="text-zinc-400">{activeFirestoreSubs ?? 0}</span>
      </div>
      <div className="flex justify-between border-b border-white/[0.03] pb-[3px]">
        <span className="text-zinc-500 truncate mr-2">lastRouteTrans:</span>
        <span className="text-zinc-400 truncate text-right">{lastRouteTransition || '-'}</span>
      </div>
      <div className="flex justify-between border-b border-white/[0.03] pb-[3px]">
        <span className="text-zinc-500 truncate mr-2">lastAuthTrans:</span>
        <span className="text-zinc-400 truncate text-right">{lastAuthTransition || '-'}</span>
      </div>
      <div className="flex justify-between border-b border-white/[0.03] pb-[3px]">
        <span className="text-zinc-500 truncate mr-2">lastFsRead:</span>
        <span className="text-zinc-400 truncate text-right">{lastFirestoreRead || '-'}</span>
      </div>
      <div className="flex justify-between border-b border-white/[0.03] pb-[3px]">
        <span className="text-zinc-500 truncate mr-2">lastFsWrite:</span>
        <span className="text-zinc-400 truncate text-right">{lastFirestoreWrite || '-'}</span>
      </div>
      {globalCalorieTarget !== undefined && globalCalorieTarget > 0 && (
        <div className="flex justify-between text-emerald-400 font-semibold pt-0.5">
          <span>coreTargetDiet:</span>
          <span>{globalCalorieTarget} kcal</span>
        </div>
      )}
    </div>
  );
}
