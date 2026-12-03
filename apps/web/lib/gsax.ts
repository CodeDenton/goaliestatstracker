/** Goals saved above expected, signed to one decimal: +4.3, -1.2. */
export const fmtGsax = (v: number) => `${v > 0 ? "+" : ""}${v.toFixed(1)}`

// Neutral near zero: a goal or two either way is noise over a season. One game's GSAx is far
// smaller, so a game uses a quarter of the season's cutoffs.
export const gsaxColor = (v: number, scale: "season" | "game" = "season") => {
  const unit = scale === "game" ? 0.25 : 1
  return v >= 8 * unit ? "#047857"
    : v >= 3 * unit ? "#4d7c0f"
    : v > -3 * unit ? "#6e625a"
    : v > -8 * unit ? "#c2410c"
    : "#b91c1c"
}
