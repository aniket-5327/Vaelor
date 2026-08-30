import { User } from "lucide-react";
import { BACKGROUND, BORDER, TEXT, SURFACE, COLOR, PALETTE } from "../styles/colors";
import { FONT } from "../styles/typography";
import { RADIUS } from "../styles/radii";

type ActiveTab = 'dashboard' | 'nutrition' | 'training' | 'progress' | 'recovery' | 'weekly-report';

interface TopNavigationProps {
  onOpenProfile: () => void;
  activeTab?: ActiveTab;
}

// Logo tint per active tab, per product direction: neutral/white = Dashboard's
// home, warning/amber ("yellow") = Nutrition, info/sky = Training's own page
// identity, success/emerald ("green") = Progress, intelligence/indigo
// ("purple" — see LEGACY_COLOR_MAP) = Recovery + its Weekly Report (both
// Vaelor Plus-gated, kept paired).
const TAB_LOGO_HEX: Record<ActiveTab, string> = {
  dashboard: PALETTE.zinc[50],
  nutrition: COLOR.warning.hex.base,
  training: COLOR.info.hex.base,
  progress: COLOR.success.hex.base,
  recovery: COLOR.intelligence.hex.base,
  'weekly-report': COLOR.intelligence.hex.base,
};

// DS v2 reference: tokenized colors/radii. Profile control uses the label
// treatment (Inter, uppercase, 0.08em) at >=12px — no 0.3em / 10px holdovers.
export function TopNavigation({ onOpenProfile, activeTab }: TopNavigationProps) {
  const logoTint = activeTab ? TAB_LOGO_HEX[activeTab] : COLOR.success.hex.base;

  return (
    <div
      style={{ paddingTop: 'calc(1.5rem + env(safe-area-inset-top, 0px))' }}
      className={`absolute top-0 left-0 right-0 pl-2 pr-6 pb-2 border-b ${BORDER.hairline} flex justify-between items-center ${BACKGROUND.canvasBlur} backdrop-blur-md z-[100]`}
    >
      {/* Vaelor mark, tinted to the active page's semantic color via a CSS mask
          (the source PNG is a flat white silhouette, so a mask + background-color
          recolors it losslessly instead of needing per-color image exports).
          The mask is cropped to just the symbol glyph — the source file is a
          1254x1254 combined lockup (symbol y:414-688, wordmark y:783-840 below
          it) — sized/positioned in real px so the crop lands pixel-exact rather
          than approximated via percentages. */}
      <div
        aria-label="Vaelor"
        role="img"
        className="shrink-0 select-none transition-[background-color] duration-300"
        style={{
          width: "76.95px",
          height: "28px",
          backgroundColor: logoTint,
          WebkitMaskImage: "url(/vaelor-logo.png)",
          maskImage: "url(/vaelor-logo.png)",
          WebkitMaskPosition: "-26.67px -42.31px",
          maskPosition: "-26.67px -42.31px",
          WebkitMaskSize: "128.15px 128.15px",
          maskSize: "128.15px 128.15px",
          WebkitMaskRepeat: "no-repeat",
          maskRepeat: "no-repeat",
        }}
      />

      <button
        onClick={onOpenProfile}
        className={`relative flex items-center gap-2 ${FONT.body} ${TEXT.primary} text-xs font-medium uppercase tracking-[0.08em] hover:${TEXT.secondary} active:scale-[0.98] transition-all group before:absolute before:-inset-3 before:content-['']`}
      >
        <span>Profile</span>
        <div className={`w-6 h-6 ${RADIUS.full} ${SURFACE.default} border ${BORDER.default} flex items-center justify-center group-hover:bg-[var(--surface-hover)] group-hover:shadow-[0_0_12px_var(--glow-white)] transition-all`}>
          <User className="w-3 h-3" />
        </div>
      </button>
    </div>
  );
}
