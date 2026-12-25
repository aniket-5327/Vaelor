import { AnimatePresence, motion, useReducedMotion } from "motion/react";
import { Copy as DashboardIcon, Utensils, Dumbbell, BarChart2, Moon } from "lucide-react";
import React from "react";
import { useLocation, useNavigate } from "react-router-dom";
import { BACKGROUND, BORDER, TEXT } from "../styles/colors";
import { RADIUS } from "../styles/radii";

interface MainAppLayoutProps {
  children?: React.ReactNode;
  showDock: boolean;
}

export function MainAppLayout({ children, showDock }: MainAppLayoutProps) {
  const prefersReducedMotion = useReducedMotion();
  const location = useLocation();
  const navigate = useNavigate();

  // Extract active tab from location name, fallback to dashboard
  const tabPath = (import.meta.env.DEV ? location.pathname.replace('/preview-', '/') : location.pathname).replace(/^\//, '') || 'dashboard';
  const rootTab = tabPath.split('/')[0];
  // Standardize active tab
  const activeTab = ['dashboard', 'nutrition', 'training', 'progress', 'recovery'].includes(rootTab) ? rootTab : 'dashboard';

  const basePath = import.meta.env.DEV && location.pathname.startsWith('/preview-') ? '/preview-' : '/';

  const tabs = [
    { id: 'dashboard', label: 'Dashboard', icon: <DashboardIcon className="w-[22px] h-[22px]" /> },
    { id: 'nutrition', label: 'Nutrition', icon: <Utensils className="w-[22px] h-[22px]" /> },
    { id: 'training', label: 'Training', icon: <Dumbbell className="w-[22px] h-[22px]" /> },
    { id: 'progress', label: 'Progress', icon: <BarChart2 className="w-[22px] h-[22px]" /> },
    { id: 'recovery', label: 'Recovery', icon: <Moon className="w-[22px] h-[22px]" /> },
  ] as const;

  const handleTabChange = (tabId: string) => {
    navigate(`${basePath}${tabId}`);
  };

  return (
    <div className={`w-full h-full relative overflow-hidden ${BACKGROUND.canvas}`}>
      {children}

      {/* Floating Navigation Dock — DS v2 reference (raised-blur surface, tokenized
          border/radius). Icon-only: no labels, so each tab is a compact 44px
          square (matches BUTTON_SIZE.icon) instead of the wider label+icon
          stack, keeping the capsule narrow. Icons render bright white with a
          soft glow on the active tab, layered on top of the existing active-pill
          highlight for the selected indicator. */}
      <AnimatePresence>
        {showDock && (
          <motion.div
            initial={prefersReducedMotion ? false : { opacity: 0, y: 20 }}
            animate={{ opacity: 1, y: 0 }}
            exit={prefersReducedMotion ? { opacity: 0 } : { opacity: 0, y: 20 }}
            transition={prefersReducedMotion ? { duration: 0 } : { duration: 0.25, ease: [0.16, 1, 0.3, 1] }}
            className="absolute bottom-2 left-1/2 -translate-x-1/2 z-50 pointer-events-auto"
            style={{ bottom: 'calc(0.5rem + env(safe-area-inset-bottom))' }}
          >
            <div className={`flex items-center gap-1 px-1.5 py-1.5 ${RADIUS.full} ${BACKGROUND.raisedBlur} backdrop-blur-2xl border ${BORDER.default} shadow-[var(--nav-dock-shadow)] relative group`}>
              <div className={`absolute inset-0 ${RADIUS.full} border ${BORDER.hairline} pointer-events-none`} />
              <div className={`absolute inset-0 ${RADIUS.full} bg-gradient-to-b from-[var(--surface-hover)] to-transparent opacity-0 group-hover:opacity-[0.03] transition-opacity duration-500 pointer-events-none`} />

              {tabs.map(tab => {
                const isActive = activeTab === tab.id;
                return (
                  <button
                    key={tab.id}
                    onClick={() => handleTabChange(tab.id)}
                    aria-label={tab.label}
                    className={`relative w-11 h-11 ${RADIUS.full} flex items-center justify-center transition-[transform,color] duration-150 active:scale-95 ease-out ${TEXT.primary}`}
                  >
                    {isActive && (
                      <motion.div
                        layoutId={prefersReducedMotion ? undefined : "activeDockTab"}
                        className={`absolute inset-0 bg-[var(--nav-active-pill)] ${RADIUS.full} shadow-[0_0_15px_rgba(255,255,255,0.03)_inset]`}
                        transition={prefersReducedMotion ? { duration: 0 } : { type: "spring", bounce: 0, duration: 0.35 }}
                      />
                    )}
                    <div
                      className="relative z-10 flex items-center justify-center"
                      style={isActive ? { filter: "drop-shadow(0 0 6px var(--glow-white))" } : undefined}
                    >
                      {tab.icon}
                    </div>
                  </button>
                );
              })}
            </div>
          </motion.div>
        )}
      </AnimatePresence>
    </div>
  );
}
