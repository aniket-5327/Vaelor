import React, { useState, useEffect } from "react";
import { Wifi, Battery, Signal } from "lucide-react";
import DesktopShell from "./DesktopShell";

interface LuxuryDeviceShellProps {
  children: React.ReactNode;
}

export default function LuxuryDeviceShell({ children }: LuxuryDeviceShellProps) {
  const [deviceTime, setDeviceTime] = useState("");

  useEffect(() => {
    const updateTime = () => {
      const now = new Date();
      let hours = now.getHours();
      const minutes = now.getMinutes().toString().padStart(2, '0');
      hours = hours % 12;
      hours = hours ? hours : 12; // the hour '0' should be '12'
      setDeviceTime(`${hours}:${minutes}`);
    };
    
    updateTime();
    const interval = setInterval(updateTime, 10000);
    return () => clearInterval(interval);
  }, []);

  return (
    <div id="device-shell-wrapper" className="min-h-[100dvh] lg:h-[100dvh] w-full bg-[#020202] flex items-center justify-center p-0 md:p-6 overflow-hidden relative selection:bg-zinc-800">
      
      {/* Luxury theatrical background lighting */}
      <div className="absolute top-[-20%] left-[-10%] w-[50%] h-[50%] bg-zinc-400/[0.01] rounded-full blur-[120px] pointer-events-none" />

      {/* Desktop-only navigation rail (lg+) in the empty space beside the
          centered phone. Self-gating and fully additive — renders nothing on
          mobile/tablet and nothing on non-app routes. */}
      <DesktopShell />

      {/* Main Chassis Frame: Constrains to a premium phone on desktop, remains fluid on true mobile.
          lg clip fix (adaptive, no hardcoded gutter): the wrapper is pinned to the viewport height
          (lg:h-[100dvh]); the chassis then takes lg:h-full — its share of that height, with the
          wrapper padding subtracted by the browser via the content box — capped at lg:max-h-[880px].
          So it shrinks to fit short 13"–16" laptops and holds 880px on taller desktops.
          md (768–1023px) is intentionally left unchanged. */}
      <div className="w-full h-[100dvh] md:h-[880px] lg:h-full lg:max-h-[880px] md:max-w-[420px] md:rounded-[50px] bg-[#050505] border-0 md:border-[10px] md:border-zinc-900 md:shadow-[0_0_80px_rgba(0,0,0,0.85),_0_0_0_1px_rgba(255,255,255,0.03)] flex flex-col overflow-hidden relative" style={{ transform: 'translateZ(0)' }}>
        
        {/* Mock Smart Carrier Status Bar (renders on desktop shell, vanishes on native mobile to keep index clean) */}
        <div className="hidden md:flex justify-between items-center px-8 pt-5 pb-3 bg-[#050505] shrink-0 select-none z-[40]">
          {/* Hour clock */}
          <span className="text-xs font-semibold tracking-wide text-zinc-300 font-sans">
            {deviceTime || "12:00"}
          </span>

          {/* Dynamic Island Chamber notch placeholder */}
          <div className="w-24 h-[18px] bg-black rounded-full border border-zinc-900/40 relative left-[4px] shadow-inner flex items-center justify-end px-3">
            <div className="w-1.5 h-1.5 rounded-full bg-zinc-900" />
          </div>

          {/* Core system status indicators */}
          <div className="flex items-center gap-1.5 text-zinc-400">
            <Signal className="w-3.5 h-3.5 text-zinc-300" />
            <Wifi className="w-3.5 h-3.5 text-zinc-300" />
            <Battery className="w-4 h-4 text-zinc-300" />
          </div>
        </div>

        {/* Embedded App View Space */}
        <div className="flex-1 w-full relative overflow-hidden bg-[#050505]">
          {children}
          <div id="vaelor-modal-root" className="absolute inset-0 pointer-events-none z-[9999]" />
        </div>

        {/* Mock native iOS bottom bar (only on desktop chassis) */}
        <div className="hidden md:flex justify-center items-center py-3.5 bg-[#050505] shrink-0 select-none z-[40]">
          <div className="w-32 h-1 bg-zinc-800 rounded-full" />
        </div>

      </div>
    </div>
  );
}
