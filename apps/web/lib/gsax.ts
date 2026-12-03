/** Goals saved above expected, signed to one decimal: +4.3, -1.2. */
export const fmtGsax = (v: number) => `${v > 0 ? "+" : ""}${v.toFixed(1)}`

// Neutral near zero: a goal or two either way is noise.
export const gsaxColor = (v: number) =>
  v >= 8 ? "#047857"
  : v >= 3 ? "#4d7c0f"
  : v > -3 ? "#6e625a"
  : v > -8 ? "#c2410c"
  : "#b91c1c"
