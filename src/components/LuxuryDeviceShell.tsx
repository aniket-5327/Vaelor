import React, { useState, useEffect } from "react";
import { useLocation } from "react-router-dom";
import { Wifi, Battery, Signal } from "lucide-react";
import { BACKGROUND, TEXT } from "../styles/colors";

interface LuxuryDeviceShellProps {
  children: React.ReactNode;
}

function DeviceStatusBarTime() {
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
    <span className={`text-xs font-semibold tracking-wide ${TEXT.secondary} font-sans`}>
      {deviceTime || "12:00"}
    </span>
  );
}

export default function LuxuryDeviceShell({ children }: LuxuryDeviceShellProps) {
  const { pathname } = useLocation();
  const isPreview = import.meta.env.DEV && pathname.startsWith('/preview-');

  // Preview routes (/preview-*) simulate a physical device for marketing/QA
  // screenshots — this mockup chassis must stay phone-sized at every viewport,
  // unaffected by the standard app's desktop layout below.
  if (isPreview) {
    return (
      <div id="device-shell-wrapper" className={`min-h-[100dvh] md:h-[100dvh] w-full ${BACKGROUND.canvas} flex items-center justify-center p-0 md:p-6 overflow-hidden relative selection:bg-zinc-800`}>

        {/* Luxury theatrical background lighting */}
        <div className="absolute top-[-20%] left-[-10%] w-[50%] h-[50%] bg-zinc-400/[0.01] rounded-full blur-[120px] pointer-events-none" />

        {/* Main Chassis Frame: Constrains to a premium phone on desktop, remains fluid on true mobile.
            Adaptive clip fix (no hardcoded gutter): from md up, the wrapper is pinned to the viewport
            height (md:h-[100dvh]); the chassis then takes md:h-full — its share of that height, with the
            wrapper padding subtracted by the browser via the content box — capped at md:max-h-[880px].
            So it shrinks to fit short windows (non-maximized desktop, tablets, 13"–16" laptops) and holds
            880px on taller viewports. This keeps the iOS bar + floating nav dock inside the fold at every
            size. True mobile (<768px) stays full-bleed h-[100dvh]. */}
        <div className={`w-full h-[100dvh] md:h-full md:max-h-[880px] md:max-w-[420px] md:rounded-[50px] ${BACKGROUND.canvas} border-0 md:border-[10px] md:border-zinc-900 md:shadow-[0_0_80px_rgba(0,0,0,0.85),_0_0_0_1px_rgba(255,255,255,0.03)] flex flex-col overflow-hidden relative`} style={{ transform: 'translateZ(0)' }}>

          {/* Mock Smart Carrier Status Bar (renders on desktop shell, vanishes on native mobile to keep index clean) */}
          <div className={`hidden md:flex justify-between items-center px-8 pt-5 pb-3 ${BACKGROUND.canvas} shrink-0 select-none z-[40]`}>
            {/* Hour clock */}
            <DeviceStatusBarTime />

            {/* Dynamic Island Chamber notch placeholder */}
            <div className={`w-24 h-[18px] ${BACKGROUND.canvas} rounded-full border border-zinc-900/40 relative left-[4px] shadow-inner flex items-center justify-end px-3`}>
              <div className="w-1.5 h-1.5 rounded-full bg-zinc-900" />
            </div>

            {/* Core system status indicators */}
            <div className={`flex items-center gap-1.5 ${TEXT.tertiary}`}>
              <Signal className={`w-3.5 h-3.5 ${TEXT.secondary}`} />
              <Wifi className={`w-3.5 h-3.5 ${TEXT.secondary}`} />
              <Battery className={`w-4 h-4 ${TEXT.secondary}`} />
            </div>
          </div>

          {/* Embedded App View Space — @container: screens size their internal
              grids off this box's actual width, not the raw viewport, so
              content stays single-column here even on a wide monitor (this
              box is always phone-width, viewport breakpoints would wrongly
              fire and squeeze a multi-column layout into it). */}
          <div className={`@container flex-1 w-full relative overflow-hidden ${BACKGROUND.canvas}`}>
            {children}
            <div id="vaelor-modal-root" className="absolute inset-0 pointer-events-none z-[9999]" />
          </div>

          {/* Mock native iOS bottom bar (only on desktop chassis) */}
          <div className={`hidden md:flex justify-center items-center py-3.5 ${BACKGROUND.canvas} shrink-0 select-none z-[40]`}>
            <div className="w-32 h-1 bg-zinc-800 rounded-full" />
          </div>

        </div>
      </div>
    );
  }

  // Standard app routes: identical to the mobile mockup below 768px (full-bleed,
  // no chrome — same as before this branch existed). From 768px up, no phone
  // bezel/status-bar/home-bar chrome renders (that mockup is preview-only) —
  // the app simply fills the viewport height, capped/centered at 1600px from
  // 1280px up so content doesn't stretch into unreadable line lengths on
  // ultrawide monitors.
  return (
    <div id="device-shell-wrapper" className={`min-h-[100dvh] w-full ${BACKGROUND.canvas} overflow-hidden relative selection:bg-zinc-800`}>

      {/* Luxury theatrical background lighting */}
      <div className="absolute top-[-20%] left-[-10%] w-[50%] h-[50%] bg-zinc-400/[0.01] rounded-full blur-[120px] pointer-events-none" />

      <div className={`w-full h-[100dvh] xl:max-w-[1600px] xl:mx-auto ${BACKGROUND.canvas} flex flex-col overflow-hidden relative`} style={{ transform: 'translateZ(0)' }}>
        <div className={`@container flex-1 w-full relative overflow-hidden ${BACKGROUND.canvas}`}>
          {children}
          <div id="vaelor-modal-root" className="absolute inset-0 pointer-events-none z-[9999]" />
        </div>
      </div>
    </div>
  );
}
