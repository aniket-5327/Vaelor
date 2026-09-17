export type PageGlowVariant = "dashboard" | "training" | "nutrition" | "recovery" | "progress";

interface AmbientPageGlowProps {
  variant: PageGlowVariant;
  className?: string;
}

/**
 * AmbientPageGlow renders a subtle, diffuse under-glass light source tailored
 * to each major screen's atmospheric identity.
 *
 * Runs 100% on the GPU compositor thread using CSS radial gradients, opacity,
 * and transform. Automatically pauses in backgrounded WebViews and disables
 * animations under prefers-reduced-motion.
 */
export function AmbientPageGlow({ variant, className = "" }: AmbientPageGlowProps) {
  return (
    <div
      aria-hidden="true"
      className={`page-glow-container pointer-events-none absolute inset-x-0 top-0 overflow-hidden z-0 select-none ${className}`}
    >
      <div className={`page-glow-canvas page-glow-${variant}`}>
        <div className="page-glow-light" />
      </div>
    </div>
  );
}

export default AmbientPageGlow;
