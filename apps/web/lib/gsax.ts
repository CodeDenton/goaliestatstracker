/** Goals saved above expected, signed to one decimal: +4.3, -1.2. */
export const fmtGsax = (v: number) => `${v > 0 ? "+" : ""}${v.toFixed(1)}`

// Neutral near zero: a goal or two either way is noise over a season. One game's GSAx is far
// smaller, so a game uses a quarter of the season's cutoff.
export const gsaxTone = (v: number, scale: "season" | "game" = "season") => {
  const cutoff = scale === "game" ? 0.75 : 3
  return v >= cutoff ? "text-good-strong" : v <= -cutoff ? "text-bad-strong" : "text-ink-soft"
}
