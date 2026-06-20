/**
 * DesktopShell — Phase 1 desktop/laptop chrome (ADDITIVE, NAVIGATION-ONLY)
 *
 * Renders a single fixed navigation rail in the empty space to the LEFT of the
 * centered 420px phone chassis on laptops/desktops (lg+). Its only jobs are to
 * put some of the otherwise-empty desktop dead space to use and to offer
 * persistent desktop navigation alongside (and separate from) the phone's dock.
 *
 * Hard constraints honored:
 *  - Renders NOTHING below lg (1024px) and NOTHING on non-app routes, so the
 *    phone experience stays visually identical.
 *  - Navigation-only. No data is read or computed: no localStorage access, no
 *    business logic, no intelligence panel / profile summary / macro / TDEE /
 *    greeting / secondary dashboard. No Profile entry.
 *  - Scope is exactly four destinations: Dashboard, Nutrition, Progress,
 *    Recovery — the same router targets as the phone dock, so it adds no new
 *    data flow and the phone dock is left exactly as it is.
 *  - `position: fixed` and spatially confined to the left dead zone, so it never
 *    overlaps the centered chassis or its contained modals. Modal containment
 *    and the chassis's internal z-stacking are untouched.
 */

import { useLocation, useNavigate } from "react-router-dom";
import { Copy as DashboardIcon, Utensils, BarChart2, Moon } from "lucide-react";
import { TEXT } from "../styles/colors";
import { FONT } from "../styles/typography";
import { RADIUS } from "../styles/radii";

// Routes that constitute the authenticated, onboarded app surface. The rail only
// appears on these — it must never show before onboarding completes.
const APP_ROUTE_SEGMENTS = [
  "dashboard",
  "nutrition",
  "progress",
  "recovery",
  "weekly-report",
  "profile",
  "settings",
  "account",
  "about",
];

// The complete rail scope — Dashboard, Nutrition, Progress, Recovery. Nothing
// else. Ids/targets are identical to MainAppLayout's floating dock.
const NAV = [
  { id: "dashboard", label: "Dashboard", Icon: DashboardIcon },
  { id: "nutrition", label: "Nutrition", Icon: Utensils },
  { id: "progress", label: "Progress", Icon: BarChart2 },
  { id: "recovery", label: "Recovery", Icon: Moon },
] as const;

export default function DesktopShell() {
  const location = useLocation();
  const navigate = useNavigate();

  const isPreview = location.pathname.startsWith("/preview-");
  const basePath = isPreview ? "/preview-" : "/";
  const cleanPath = location.pathname.replace("/preview-", "/").replace(/^\//, "");
  const firstSeg = cleanPath.split("/")[0] || "";

  // Never render before onboarding completes or on auth/intro screens.
  if (!APP_ROUTE_SEGMENTS.includes(firstSeg)) return null;

  const activeTab = (["dashboard", "nutrition", "progress", "recovery"] as string[]).includes(firstSeg)
    ? firstSeg
    : "";
  const go = (id: string) => navigate(`${basePath}${id}`);

  return (
    <aside
      className={`hidden lg:flex fixed inset-y-0 left-0 z-20 w-[248px] flex-col gap-12 px-7 py-9 pointer-events-auto select-none ${FONT.body}`}
      aria-label="Desktop navigation"
    >
      {/* Brand mark — static chrome, mirrors the mobile TopNavigation wordmark */}
      <div className="flex items-center gap-2.5">
        <div className="h-5 w-5 rounded-full border-2 border-white/80 shrink-0 shadow-[0_0_10px_rgba(255,255,255,0.1)]" />
        <span className={`${TEXT.primary} text-sm font-medium uppercase tracking-[0.18em]`}>VAELOR</span>
      </div>

      {/* Primary navigation — same router targets as the phone dock */}
      <nav className="flex flex-col gap-1.5">
        {NAV.map(({ id, label, Icon }) => {
          const isActive = activeTab === id;
          return (
            <button
              key={id}
              onClick={() => go(id)}
              className={`group flex items-center gap-3 w-full px-3.5 py-3 ${RADIUS.md} transition-all duration-300 ${
                isActive
                  ? `bg-white/[0.08] ${TEXT.primary} shadow-[0_0_15px_rgba(255,255,255,0.03)_inset]`
                  : `${TEXT.disabled} hover:text-zinc-300 hover:bg-white/[0.03]`
              }`}
            >
              <Icon className="w-[18px] h-[18px] shrink-0" />
              <span className="text-sm font-medium tracking-[0.01em]">{label}</span>
            </button>
          );
        })}
      </nav>
    </aside>
  );
}
