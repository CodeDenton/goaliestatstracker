// What the goalie list can be sorted and filtered by.

import { fmtGsax } from "@/lib/gsax"
import { freezesAbove, locationSummary, signed as signedNumber, shotsFaced, type GoalieStats, type LocationCode } from "@/lib/goalies"

export type Metric = {
  id: string
  label: string
  /** Short name for the card and the sort menu. */
  short: string
  group: "Goaltending" | "Shot danger" | "Rebound control" | "Workload" | "Record"
  /** Whether a bigger number is the better one; sorting starts best first. */
  higherIsBetter: boolean
  value: (g: GoalieStats) => number | null
  format: (v: number) => string
}

const sv = (v: number) => (v >= 1 ? "1.000" : v.toFixed(3).substring(1))
const whole = (v: number) => String(Math.round(v))
const signed = (places: number) => (v: number) => signedNumber(v, places)

const dangerSv = (code: LocationCode) => (g: GoalieStats) => {
  const row = locationSummary(g, code)
  return row && row.saves + row.goalsAgainst > 0 ? row.savePctg : null
}

const decisions = (g: GoalieStats) => (g.player.wins ?? 0) + (g.player.losses ?? 0) + (g.player.overtimeLosses ?? 0)

export const METRICS: Metric[] = [
  {
    id: "savePctg", label: "Save %", short: "Save %", group: "Goaltending", higherIsBetter: true,
    value: (g) => locationSummary(g, "all")?.savePctg ?? g.player.savePctg, format: sv,
  },
  {
    id: "gsax", label: "Goals saved above expected", short: "GSAx", group: "Goaltending", higherIsBetter: true,
    value: (g) => g.gsax?.gsax ?? null, format: fmtGsax,
  },
  {
    id: "gsaxPer60", label: "GSAx per 60 minutes", short: "GSAx/60", group: "Goaltending", higherIsBetter: true,
    value: (g) => g.gsax?.gsaxPer60 ?? null, format: (v) => `${v > 0 ? "+" : ""}${v.toFixed(2)}`,
  },
  {
    id: "gaa", label: "Goals against average", short: "GAA", group: "Goaltending", higherIsBetter: false,
    value: (g) => g.player.goalsAgainstAvg, format: (v) => v.toFixed(2),
  },
  {
    id: "xga", label: "Expected goals against", short: "xGA", group: "Goaltending", higherIsBetter: false,
    value: (g) => g.gsax?.expectedGoalsAgainst ?? null, format: (v) => v.toFixed(1),
  },
  { id: "highSv", label: "High-danger save %", short: "HD Sv%", group: "Shot danger", higherIsBetter: true, value: dangerSv("high"), format: sv },
  { id: "midSv", label: "Mid-range save %", short: "Mid Sv%", group: "Shot danger", higherIsBetter: true, value: dangerSv("mid"), format: sv },
  { id: "longSv", label: "Long-range save %", short: "Long Sv%", group: "Shot danger", higherIsBetter: true, value: dangerSv("long"), format: sv },
  {
    id: "reboundGoals", label: "Goals saved by rebound control", short: "Rebound GS", group: "Rebound control", higherIsBetter: true,
    value: (g) => g.reboundControl?.goalsSaved ?? null, format: signed(1),
  },
  {
    id: "freezesAbove", label: "Freezes above expected (per 100 saves)", short: "Freezes +/-", group: "Rebound control",
    higherIsBetter: true, format: signed(1),
    // Unranked goalies sort last, as on their profiles: six saves can't put a call-up at the top.
    value: (g) => (g.reboundControl && g.reboundControl.saves >= g.reboundControl.minSaves ? freezesAbove(g.reboundControl) : null),
  },
  {
    id: "shots", label: "Shots faced", short: "Shots", group: "Workload", higherIsBetter: true,
    value: (g) => shotsFaced(g) || null, format: whole,
  },
  {
    id: "saves", label: "Saves", short: "Saves", group: "Workload", higherIsBetter: true,
    value: (g) => locationSummary(g, "all")?.saves ?? null, format: whole,
  },
  {
    id: "gamesPlayed", label: "Games played", short: "GP", group: "Workload", higherIsBetter: true,
    value: (g) => g.player.gamesPlayed, format: whole,
  },
  { id: "wins", label: "Wins", short: "Wins", group: "Record", higherIsBetter: true, value: (g) => g.player.wins, format: whole },
  { id: "losses", label: "Losses", short: "Losses", group: "Record", higherIsBetter: false, value: (g) => g.player.losses, format: whole },
  {
    id: "winPct", label: "Win % (of decisions)", short: "Win %", group: "Record", higherIsBetter: true,
    value: (g) => (decisions(g) > 0 ? (g.player.wins ?? 0) / decisions(g) : null),
    format: (v) => `${Math.round(v * 100)}%`,
  },
]

export const metricById = (id: string) => METRICS.find((m) => m.id === id) ?? METRICS[0]

export type MinimumBasis = "shots" | "games" | "none"

export const MINIMUM_PRESETS: Record<Exclude<MinimumBasis, "none">, number[]> = {
  shots: [50, 150, 300, 500, 800],
  games: [5, 10, 20, 30, 40],
}

export const meetsMinimum = (g: GoalieStats, basis: MinimumBasis, minimum: number) =>
  basis === "none" ? true
  : basis === "shots" ? shotsFaced(g) >= minimum
  : (g.player.gamesPlayed ?? 0) >= minimum

/**
 * Sorts best first, or worst first when `reversed`. Goalies without a value always go last:
 * a goalie with no GSAx yet isn't the worst by GSAx.
 */
export function sortGoalies(goalies: GoalieStats[], metric: Metric, reversed = false) {
  const bestFirst = metric.higherIsBetter !== reversed
  return [...goalies].sort((a, b) => {
    const x = metric.value(a)
    const y = metric.value(b)
    if (x == null || y == null) return x == null ? (y == null ? 0 : 1) : -1
    return bestFirst ? y - x : x - y
  })
}
