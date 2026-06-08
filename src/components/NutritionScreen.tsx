/**
 * NutritionScreen — Nutrition Tab
 *
 * Foundation placeholder for the food logging ecosystem.
 * Full migration (food modal, templates, NI, recent foods) happens in a later phase.
 */

import React from "react";
import { Utensils, ScanBarcode, Sparkles, LayoutTemplate } from "lucide-react";

interface NutritionScreenProps {
  onScroll?: (e: React.UIEvent<HTMLDivElement>) => void;
}

export function NutritionScreen({ onScroll }: NutritionScreenProps) {
  return (
    <div
      className="w-full h-full overflow-y-auto bg-[#050505] font-sans"
      onScroll={onScroll}
      style={{ paddingBottom: "calc(6rem + env(safe-area-inset-bottom))" }}
    >
      {/* ── Header ─────────────────────────────────────────────────────────── */}
      <div
        className="px-6 pt-6 pb-4"
        style={{ paddingTop: "max(1.5rem, env(safe-area-inset-top))" }}
      >
        <h1 className="text-2xl font-light text-white tracking-tight">
          Nutrition
        </h1>
        <p className="text-[11px] text-zinc-500 tracking-wide mt-1 leading-relaxed">
          Home of food logging, templates, barcode scanning, and nutritional intelligence.
        </p>
      </div>

      {/* ── Main content ───────────────────────────────────────────────────── */}
      <div className="px-6 pt-2 flex flex-col gap-4">

        {/* Coming Soon card */}
        <div className="rounded-2xl border border-amber-500/20 bg-amber-500/[0.04] px-5 py-6 flex flex-col items-center gap-3 text-center">
          <div className="w-10 h-10 rounded-full bg-amber-500/10 border border-amber-500/20 flex items-center justify-center">
            <Utensils className="w-5 h-5 text-amber-400" />
          </div>
          <div>
            <p className="text-sm font-light text-white tracking-wide">
              Nutrition Hub Coming Soon
            </p>
            <p className="text-[11px] text-zinc-500 mt-1 leading-relaxed">
              Food logging is being migrated here.
            </p>
          </div>
        </div>

        {/* Feature preview pills */}
        <div className="flex flex-col gap-2">
          <p className="text-[10px] uppercase font-mono tracking-[0.15em] text-zinc-600 mb-1">
            What's coming
          </p>

          {[
            { icon: <Utensils className="w-4 h-4" />, label: "Food Logging", desc: "Log meals with Nutritional Intelligence search" },
            { icon: <LayoutTemplate className="w-4 h-4" />, label: "Meal Templates", desc: "Save and log your regular meals in one tap" },
            { icon: <ScanBarcode className="w-4 h-4" />, label: "Barcode Scanner", desc: "Scan packaged food for instant macro data" },
            { icon: <Sparkles className="w-4 h-4" />, label: "Nutritional Intelligence", desc: "700+ foods with precise macro breakdowns" },
          ].map((feature) => (
            <div
              key={feature.label}
              className="flex items-start gap-3.5 px-4 py-3.5 rounded-xl bg-white/[0.025] border border-white/[0.06]"
            >
              <div className="mt-0.5 text-zinc-500 shrink-0">{feature.icon}</div>
              <div className="flex flex-col gap-0.5 min-w-0">
                <span className="text-xs font-light text-zinc-300 tracking-wide">
                  {feature.label}
                </span>
                <span className="text-[10px] text-zinc-600 leading-relaxed">
                  {feature.desc}
                </span>
              </div>
            </div>
          ))}
        </div>
      </div>
    </div>
  );
}
