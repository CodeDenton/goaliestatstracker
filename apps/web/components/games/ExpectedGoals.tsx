import { expectedGoalsOn } from "@/lib/danger"
import type { TeamSide } from "@/lib/games"

type ShotXg = { goalieId: number; xg: number | null }

/** Each team's expected goals: the xG of the shots the other team's goalies faced. */
const ExpectedGoals = ({ away, home, shots }: { away: TeamSide; home: TeamSide; shots: ShotXg[] }) => {
  const awayXg = expectedGoalsOn(shots, new Set(home.goalies.map((g) => g.goalieId)))
  const homeXg = expectedGoalsOn(shots, new Set(away.goalies.map((g) => g.goalieId)))
  if (awayXg == null && homeXg == null) return null
  const show = (xg: number | null) => (xg == null ? "—" : xg.toFixed(1))
  return (
    <p aria-label="Expected goals" className="flex items-center gap-2.5 text-[15px] text-ink-soft">
      <span className="text-xs font-semibold uppercase tracking-[0.08em] text-muted">Expected goals</span>
      <span className="font-mono font-semibold">{away.abbreviation} {show(awayXg)}</span>
      <span className="text-line-strong">–</span>
      <span className="font-mono font-semibold">{show(homeXg)} {home.abbreviation}</span>
    </p>
  )
}

export default ExpectedGoals
