import React from "react";
import { User } from "lucide-react";

interface TopNavigationProps {
  onOpenProfile: () => void;
}

export function TopNavigation({ onOpenProfile }: TopNavigationProps) {
  return (
    <div className="absolute top-0 left-0 right-0 p-6 pb-2 border-b border-white/5 flex justify-between items-center bg-[#050505]/80 backdrop-blur-md z-[100]">
      <div className="flex items-center gap-2">
        <div className="h-5 w-5 rounded-full border-2 border-white/80 shrink-0 shadow-[0_0_10px_rgba(255,255,255,0.1)]"></div>
        <span className="text-sm font-light tracking-[0.3em] uppercase text-white">VAELOR</span>
      </div>

      <button 
        onClick={onOpenProfile}
        className="flex items-center gap-1.5 text-[10px] font-sans uppercase text-white hover:text-zinc-200 active:scale-95 transition-all group"
      >
        <span className="tracking-widest">Profile</span>
        <div className="w-6 h-6 rounded-full bg-white/5 border border-white/10 flex items-center justify-center group-hover:bg-white/10 group-hover:shadow-[0_0_12px_rgba(255,255,255,0.15)] transition-all">
          <User className="w-3 h-3" />
        </div>
      </button>
    </div>
  );
}
