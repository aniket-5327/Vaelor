import { AnimatePresence, motion } from "motion/react";
import { Copy as DashboardIcon, Utensils, BarChart2, Moon } from "lucide-react";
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
  const activeTab = ['dashboard', 'nutrition', 'progress', 'recovery'].includes(tabPath) ? tabPath : 'dashboard';

  const basePath = location.pathname.startsWith('/preview-') ? '/preview-' : '/';

  const tabs = [
    { id: 'dashboard', label: 'Dashboard', icon: <DashboardIcon className="w-[18px] h-[18px]" /> },
    { id: 'nutrition', label: 'Nutrition', icon: <Utensils className="w-[18px] h-[18px]" /> },
    { id: 'progress', label: 'Progress', icon: <BarChart2 className="w-[18px] h-[18px]" /> },
    { id: 'recovery', label: 'Recovery', icon: <Moon className="w-[18px] h-[18px]" /> },
  ] as const;

  const handleTabChange = (tabId: string) => {
    navigate(`${basePath}${tabId}`);
  };

  return (
    <div className={`w-full h-full relative overflow-hidden ${BACKGROUND.canvas}`}>
      {children}

      {/* Safe-area filler — collapses to zero height on Android 3-button / desktop
          (env(safe-area-inset-bottom) = 0). On gesture-nav / iPhone home-indicator
          it fills the inset region with the same frosted surface as the pill above,
          so no app background strip is visible below the dock. Rendered in sync with
          showDock so it appears and disappears with the pill. */}
      {showDock && (
        <div
          className={`absolute bottom-0 inset-x-0 z-[49] pointer-events-none ${BACKGROUND.raisedBlur} backdrop-blur-2xl`}
          style={{ height: 'env(safe-area-inset-bottom)' }}
        />
      )}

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
            className="absolute left-1/2 -translate-x-1/2 z-50 pointer-events-auto"
            style={{ bottom: 'env(safe-area-inset-bottom)' }}
          >
            <div className={`flex items-center gap-1 px-1.5 py-1.5 ${RADIUS.full} ${BACKGROUND.raisedBlur} backdrop-blur-2xl border ${BORDER.default} shadow-[0_8px_32px_rgba(0,0,0,0.6),0_0_0_1px_rgba(255,255,255,0.02)_inset] relative group`}>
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
                        ? 'text-zinc-100'
                        : `${TEXT.disabled} hover:text-zinc-300`
                    }`}
                  >
                    {isActive && (
                      <motion.div
                        layoutId="activeDockTab"
                        className={`absolute inset-0 bg-white/[0.08] ${RADIUS.full} shadow-[0_0_15px_rgba(255,255,255,0.03)_inset]`}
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
