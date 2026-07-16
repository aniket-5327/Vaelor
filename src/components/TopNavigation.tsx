import { User } from "lucide-react";
import { BACKGROUND, BORDER, TEXT, SURFACE } from "../styles/colors";
import { FONT } from "../styles/typography";
import { RADIUS } from "../styles/radii";

interface TopNavigationProps {
  onOpenProfile: () => void;
}

// DS v2 reference: tokenized colors/typography/radii. Wordmark + profile use the
// label treatment (Inter, uppercase, 0.08em) at >=12px — no 0.3em / 10px holdovers.
export function TopNavigation({ onOpenProfile }: TopNavigationProps) {
  return (
    <div className={`absolute top-0 left-0 right-0 pl-4 pr-6 pt-6 pb-2 border-b ${BORDER.hairline} flex justify-between items-center ${BACKGROUND.canvasBlur} backdrop-blur-md z-[100]`}>
      {/* Minimal product wordmark — Outfit, small and elegant. Replaces the
          bitmap logo; no oversized branding, no decorative effects. */}
      <span className={`${FONT.display} text-lg font-semibold tracking-tight ${TEXT.primary} select-none leading-none`}>
        Vaelor
      </span>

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
