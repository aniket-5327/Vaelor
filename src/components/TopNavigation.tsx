import { User } from "lucide-react";
import { BACKGROUND, BORDER, TEXT } from "../styles/colors";
import { FONT } from "../styles/typography";
import { RADIUS } from "../styles/radii";

interface TopNavigationProps {
  onOpenProfile: () => void;
}

// DS v2 reference: tokenized colors/typography/radii. Wordmark + profile use the
// label treatment (Inter, uppercase, 0.08em) at >=12px — no 0.3em / 10px holdovers.
export function TopNavigation({ onOpenProfile }: TopNavigationProps) {
  return (
    <div className={`absolute top-0 left-0 right-0 px-6 pt-6 pb-2 border-b ${BORDER.hairline} flex justify-between items-center ${BACKGROUND.canvasBlur} backdrop-blur-md z-[100]`}>
      <div className="flex items-center gap-2">
        <div className="h-5 w-5 rounded-full border-2 border-white/80 shrink-0 shadow-[0_0_10px_rgba(255,255,255,0.1)]" />
        <span className={`${FONT.body} ${TEXT.primary} text-sm font-medium uppercase tracking-[0.08em]`}>VAELOR</span>
      </div>

      <button
        onClick={onOpenProfile}
        className={`flex items-center gap-2 ${FONT.body} ${TEXT.primary} text-xs font-medium uppercase tracking-[0.08em] hover:text-zinc-200 active:scale-[0.98] transition-all group`}
      >
        <span>Profile</span>
        <div className={`w-6 h-6 ${RADIUS.full} bg-white/5 border ${BORDER.default} flex items-center justify-center group-hover:bg-white/10 group-hover:shadow-[0_0_12px_rgba(255,255,255,0.15)] transition-all`}>
          <User className="w-3 h-3" />
        </div>
      </button>
    </div>
  );
}
