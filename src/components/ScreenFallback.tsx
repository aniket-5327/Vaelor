import { BACKGROUND, TEXT } from "../styles/colors";
import { FONT } from "../styles/typography";

/**
 * Lightweight Suspense fallback for lazily-loaded route/tab screens.
 * Matches the app's OLED-black canvas so the chunk-fetch flash is unobtrusive.
 */
export function ScreenFallback() {
  return (
    <div className={`w-full h-full flex items-center justify-center ${BACKGROUND.canvas} ${FONT.body}`}>
      <span className={`text-xs uppercase tracking-[0.3em] ${TEXT.disabled} animate-pulse select-none`}>
        Loading
      </span>
    </div>
  );
}
