import { AnimatePresence, motion } from "motion/react";
import { Copy as DashboardIcon, Utensils, Dumbbell, BarChart2, Moon } from "lucide-react";
import React from "react";
import { useLocation, useNavigate } from "react-router-dom";
import { BACKGROUND, BORDER, TEXT } from "../styles/colors";
import { FONT } from "../styles/typography";
import { RADIUS } from "../styles/radii";

interface MainAppLayoutProps {
  children?: React.ReactNode;
  showDock: boolean;
}

export function MainAppLayout({ children, showDock }: MainAppLayoutProps) {
  const location = useLocation();
  const navigate = useNavigate();

  // Extract active tab from location name, fallback to dashboard
  const tabPath = location.pathname.replace('/preview-', '/').replace('/', '') || 'dashboard';
  // Standardize active tab
  const activeTab = ['dashboard', 'nutrition', 'training', 'progress', 'recovery'].includes(tabPath) ? tabPath : 'dashboard';

  const basePath = location.pathname.startsWith('/preview-') ? '/preview-' : '/';

  const tabs = [
    { id: 'dashboard', label: 'Dashboard', icon: <DashboardIcon className="w-[18px] h-[18px]" /> },
    { id: 'nutrition', label: 'Nutrition', icon: <Utensils className="w-[18px] h-[18px]" /> },
    { id: 'training', label: 'Training', icon: <Dumbbell className="w-[18px] h-[18px]" /> },
    { id: 'progress', label: 'Progress', icon: <BarChart2 className="w-[18px] h-[18px]" /> },
    { id: 'recovery', label: 'Recovery', icon: <Moon className="w-[18px] h-[18px]" /> },
  ] as const;

  const handleTabChange = (tabId: string) => {
    navigate(`${basePath}${tabId}`);
  };

  return (
    <div className={`w-full h-full relative overflow-hidden ${BACKGROUND.canvas}`}>
      {children}

      {/* Floating Navigation Dock — DS v2 reference (raised-blur surface, tokenized
          border/radius/type). 11px label = navigation-chrome tier (same sanctioned
          sub-12px exception as badges), kept to preserve the dock's compact layout. */}
      <AnimatePresence>
        {showDock && (
          <motion.div
            initial={{ opacity: 0, y: 20 }}
            animate={{ opacity: 1, y: 0 }}
            exit={{ opacity: 0, y: 20 }}
            transition={{ duration: 0.3, ease: [0.16, 1, 0.3, 1] }}
            className="absolute bottom-2 left-1/2 -translate-x-1/2 z-50 pointer-events-auto"
            style={{ bottom: 'calc(0.5rem + env(safe-area-inset-bottom))' }}
          >
            <div className={`flex items-center gap-1 px-1.5 py-1.5 ${RADIUS.full} ${BACKGROUND.raisedBlur} backdrop-blur-2xl border ${BORDER.default} shadow-[var(--nav-dock-shadow)] relative group`}>
              <div className={`absolute inset-0 ${RADIUS.full} border ${BORDER.hairline} pointer-events-none`} />
              <div className={`absolute inset-0 ${RADIUS.full} bg-gradient-to-b from-white/10 to-transparent opacity-0 group-hover:opacity-[0.03] transition-opacity duration-500 pointer-events-none`} />

              {tabs.map(tab => {
                const isActive = activeTab === tab.id;
                return (
                  <button
                    key={tab.id}
                    onClick={() => handleTabChange(tab.id)}
                    className={`relative w-[3.75rem] h-11 ${RADIUS.full} flex flex-col items-center justify-center gap-[3px] transition-all duration-400 ${
                      isActive
                        ? TEXT.primary
                        : `${TEXT.disabled} hover:${TEXT.secondary}`
                    }`}
                  >
                    {isActive && (
                      <motion.div
                        layoutId="activeDockTab"
                        className={`absolute inset-0 bg-[var(--nav-active-pill)] ${RADIUS.full} shadow-[0_0_15px_rgba(255,255,255,0.03)_inset]`}
                        transition={{ type: "spring", bounce: 0, duration: 0.5 }}
                      />
                    )}
                    <div className="relative z-10 flex flex-col items-center gap-[3px]">
                      {tab.icon}
                      <span className={`${FONT.body} text-[11px] tracking-[0.08em] font-medium`}>
                        {tab.label}
                      </span>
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
