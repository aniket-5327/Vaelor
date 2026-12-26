import React, { useState, useEffect } from "react";

interface NumericInputProps extends Omit<React.InputHTMLAttributes<HTMLInputElement>, 'onChange' | 'value'> {
  value: number | "";
  onChange: (value: number | "") => void;
  allowDecimals?: boolean;
}

/** Coerce the native `min`/`max` attribute (string | number | undefined) into a usable number. */
const toBound = (raw: string | number | undefined): number | undefined => {
  if (raw === undefined || raw === null || raw === "") return undefined;
  const n = typeof raw === "number" ? raw : parseFloat(raw);
  return isNaN(n) ? undefined : n;
};

export function NumericInput({ value, onChange, allowDecimals = false, className, ...props }: NumericInputProps) {
  const [internalValue, setInternalValue] = useState<string>(value === "" ? "" : value.toString());

  const min = toBound(props.min);
  const max = toBound(props.max);

  // Sync from prop changes (e.g. submitting form and clearing it)
  useEffect(() => {
    if (value === "") {
      setInternalValue("");
    } else if (value.toString() !== internalValue && parseFloat(value.toString()) !== parseFloat(internalValue)) {
      setInternalValue(value.toString());
    }
  }, [value]);

  /**
   * Range enforcement is split across two events on purpose.
   *
   * `min`/`max` used to be passed straight through to the native input as
   * decorative attributes — the browser never enforces them for typed input, so
   * `-500` or `999999999` reached the consumer verbatim and was persisted.
   *
   * Clamping BOTH bounds on every keystroke would be hostile: with `min=20`,
   * typing "150" would see "1" rewritten to "20" mid-entry. So:
   *   - on change: reject NaN, and clamp the UPPER bound plus any negative value
   *     (appending more digits to a negative never makes it valid, and appending
   *     digits to an over-max value only makes it worse — neither can be
   *     "in-progress typing" toward a legal number);
   *   - on blur: clamp the LOWER bound, once the user has finished typing.
   * The net guarantee is that a value outside [min, max] is never committed.
   */
  const clampUpper = (n: number): number => {
    let out = n;
    if (max !== undefined && out > max) out = max;
    // A negative reading is always terminal — clamp it to the floor immediately.
    if (out < 0) out = min !== undefined ? Math.max(min, 0) : 0;
    return out;
  };

  const clampFull = (n: number): number => {
    let out = clampUpper(n);
    if (min !== undefined && out < min) out = min;
    return out;
  };

  const handleChange = (e: React.ChangeEvent<HTMLInputElement>) => {
    const rawValue = e.target.value;
    setInternalValue(rawValue);

    if (rawValue === "") {
      onChange("");
      return;
    }

    const parsed = allowDecimals ? parseFloat(rawValue) : Number(rawValue);
    if (isNaN(parsed) || !isFinite(parsed)) return;

    const normalized = allowDecimals ? parsed : Math.trunc(parsed);
    const clamped = clampUpper(normalized);
    if (clamped !== parsed || (!allowDecimals && rawValue !== clamped.toString())) {
      setInternalValue(clamped.toString());
    }
    onChange(clamped);
  };

  const handleFocus = (e: React.FocusEvent<HTMLInputElement>) => {
    e.target.select();
    if (props.onFocus) {
      props.onFocus(e);
    }
  };

  const handleBlur = (e: React.FocusEvent<HTMLInputElement>) => {
    const rawValue = e.target.value;

    if (rawValue !== "") {
      const parsed = allowDecimals ? parseFloat(rawValue) : Number(rawValue);
      if (isNaN(parsed) || !isFinite(parsed)) {
        // Unparseable leftovers ("-", "e", "+") never become a committed number.
        setInternalValue("");
        if (value !== "") onChange("");
      } else {
        const normalized = allowDecimals ? parsed : Math.trunc(parsed);
        const clamped = clampFull(normalized);
        setInternalValue(clamped.toString());
        if (clamped !== value) onChange(clamped);
      }
    }

    if (props.onBlur) {
      props.onBlur(e);
    }
  };

  return (
    <input
      // Spread first so caller-supplied attributes can never shadow the
      // handlers below — previously `{...props}` came last, which meant a
      // caller passing `onFocus` silently replaced the select-on-focus
      // behaviour (and would now have replaced range enforcement on blur).
      {...props}
      type="number"
      value={internalValue}
      onChange={handleChange}
      onFocus={handleFocus}
      onBlur={handleBlur}
      className={className ? `tabular-nums ${className}` : "tabular-nums"}
    />
  );
}
