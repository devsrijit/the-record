const integer = new Intl.NumberFormat("en-US");

/** 22417 → "22,417". */
export const formatInt = (n: number): string => integer.format(n);

/** A share as a percentage: formatPercent(12, 949) → "1.26%". */
export const formatPercent = (part: number, whole: number, digits = 2): string =>
  `${((part / whole) * 100).toFixed(digits)}%`;

/** Typographic minus for signed values written with a hyphen: "-3.4" → "−3.4". */
export const signed = (value: string): string => value.replace("-", "−");
