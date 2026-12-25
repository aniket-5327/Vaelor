import { COLOR, SURFACE, BORDER, TEXT } from "../../styles/colors";
import { RADIUS } from "../../styles/radii";

export type IntensityValue = 1 | 2 | 3 | 4 | 5;

export interface IntensityConfigItem {
  level: IntensityValue;
  label: string;
  description: string;
  badgeClass: string;
  activeClass: string;
}

export const INTENSITY_CONFIG: Record<IntensityValue, IntensityConfigItem> = {
  1: {
    level: 1,
    label: "Very Easy",
    description: "You could have done 5+ more reps before failure.",
    badgeClass: COLOR.success.text,
    activeClass: `${COLOR.success.tint} ${COLOR.success.border} ${COLOR.success.text} font-bold ring-1 ${COLOR.success.ring}`,
  },
  2: {
    level: 2,
    label: "Easy",
    description: "You could have done about 4–5 more reps before failure.",
    badgeClass: COLOR.info.text,
    activeClass: `${COLOR.info.tint} ${COLOR.info.border} ${COLOR.info.text} font-bold ring-1 ${COLOR.info.ring}`,
  },
  3: {
    level: 3,
    label: "Moderate",
    description: "You could have done about 2–3 more reps before failure.",
    badgeClass: COLOR.intelligence.text,
    activeClass: `${COLOR.intelligence.tint} ${COLOR.intelligence.border} ${COLOR.intelligence.text} font-bold ring-1 ${COLOR.intelligence.ring}`,
  },
  4: {
    level: 4,
    label: "Hard",
    description: "You could have done about 1 more rep before failure.",
    badgeClass: COLOR.warning.text,
    activeClass: `${COLOR.warning.tint} ${COLOR.warning.border} ${COLOR.warning.text} font-bold ring-1 ${COLOR.warning.ring}`,
  },
  5: {
    level: 5,
    label: "Max Effort",
    description: "You reached failure or had approximately 0 reps left in reserve.",
    badgeClass: COLOR.danger.text,
    activeClass: `${COLOR.danger.tint} ${COLOR.danger.border} ${COLOR.danger.text} font-bold ring-1 ${COLOR.danger.ring}`,
  },
};

export const INTENSITY_LEVELS: IntensityValue[] = [1, 2, 3, 4, 5];

export interface IntensitySelectorProps {
  value: IntensityValue;
  onChange: (val: IntensityValue) => void;
  title?: string;
  subtitle?: string;
  compact?: boolean;
}

export function IntensitySelector({
  value,
  onChange,
  title = "Effort / Intensity",
  subtitle,
  compact = false,
}: IntensitySelectorProps) {
  const current = INTENSITY_CONFIG[value] ?? INTENSITY_CONFIG[3];

  return (
    <div className={`flex flex-col ${compact ? "gap-1.5" : "gap-2"}`}>
      <div className="flex items-center justify-between gap-2 min-w-0">
        <div className="flex flex-col min-w-0">
          <span className={`text-xs uppercase tracking-[0.15em] ${TEXT.disabled} font-bold truncate`}>
            {title}
          </span>
          {subtitle && (
            <span className={`text-xs ${TEXT.tertiary} leading-snug`}>
              {subtitle}
            </span>
          )}
        </div>
        <span className={`text-xs ${current.badgeClass} font-semibold tabular-nums shrink-0 whitespace-nowrap`}>
          {current.level} · {current.label}
        </span>
      </div>

      <div className="grid grid-cols-5 gap-2" role="radiogroup" aria-label={title}>
        {INTENSITY_LEVELS.map((level) => {
          const isSelected = value === level;
          const cfg = INTENSITY_CONFIG[level];
          return (
            <button
              key={level}
              type="button"
              role="radio"
              aria-checked={isSelected}
              onClick={() => onChange(level)}
              aria-label={`${level} — ${cfg.label}: ${cfg.description}`}
              className={`py-2.5 ${RADIUS.md} border text-xs font-semibold transition-all active:scale-[0.98] ${
                isSelected
                  ? cfg.activeClass
                  : `${SURFACE.subtle} ${BORDER.default} ${TEXT.secondary} hover:${TEXT.primary} hover:bg-[var(--surface-hover)]`
              }`}
            >
              {level}
            </button>
          );
        })}
      </div>

      <p className={`text-[11px] ${TEXT.secondary} leading-relaxed`}>
        {current.description}
      </p>
    </div>
  );
}
