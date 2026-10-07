"use client";

import type { ComponentProps } from "react";
import { cleanWeightText } from "@/lib/format";
import { inputClass } from "./styles";

/** Shown whenever the box is empty, so nobody has to guess whether to type a comma or a dot. */
export const WEIGHT_PLACEHOLDER = "Contoh: 2,5";

type Props = Omit<ComponentProps<"input">, "value" | "onChange" | "type" | "inputMode" | "placeholder"> & {
  value: string;
  onValueChange: (text: string) => void;
};

/**
 * The one text box for every weight in the app (customer estimate, staff scale reading, walk-in nota).
 * The Indonesian comma is the decimal separator: a typed "." turns into "," as it is typed.
 */
export function WeightInput({ value, onValueChange, className = "", ...rest }: Props) {
  return (
    <input
      {...rest}
      value={value}
      onChange={(event) => onValueChange(cleanWeightText(event.target.value))}
      inputMode="decimal"
      autoComplete="off"
      placeholder={WEIGHT_PLACEHOLDER}
      className={`${inputClass} font-mono text-lg font-semibold ${className}`}
    />
  );
}
