import React, { useState, useEffect } from "react";

interface NumericInputProps extends Omit<React.InputHTMLAttributes<HTMLInputElement>, 'onChange' | 'value'> {
  value: number | "";
  onChange: (value: number | "") => void;
  allowDecimals?: boolean;
}

export function NumericInput({ value, onChange, allowDecimals = false, className, ...props }: NumericInputProps) {
  const [internalValue, setInternalValue] = useState<string>(value === "" ? "" : value.toString());

  // Sync from prop changes (e.g. submitting form and clearing it)
  useEffect(() => {
    if (value === "") {
      setInternalValue("");
    } else if (value.toString() !== internalValue && parseFloat(value.toString()) !== parseFloat(internalValue)) {
      setInternalValue(value.toString());
    }
  }, [value]);

  const handleChange = (e: React.ChangeEvent<HTMLInputElement>) => {
    const rawValue = e.target.value;
    setInternalValue(rawValue);
    
    if (rawValue === "") {
      onChange("");
      return;
    }

    const parsed = allowDecimals ? parseFloat(rawValue) : parseInt(rawValue, 10);
    if (!isNaN(parsed)) {
      onChange(parsed);
    }
  };

  const handleFocus = (e: React.FocusEvent<HTMLInputElement>) => {
    e.target.select();
    if (props.onFocus) {
      props.onFocus(e);
    }
  };

  return (
    <input
      type="number"
      value={internalValue}
      onChange={handleChange}
      onFocus={handleFocus}
      className={className}
      {...props}
    />
  );
}
