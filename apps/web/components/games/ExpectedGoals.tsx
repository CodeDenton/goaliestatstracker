import type { TeamSide } from "@/lib/games"

// The expected goals a team's goalies faced: the other team's xG. Null until scored.
const faced = (team: TeamSide) => {
  const scored = team.goalies.filter((g) => g.expectedGoalsAgainst != null)
  return scored.length === 0 ? null : scored.reduce((sum, g) => sum + g.expectedGoalsAgainst!, 0)
}

/** Each team's expected goals, from the same season-scaled figures as each goalie's GSAx. */
const ExpectedGoals = ({ away, home }: { away: TeamSide; home: TeamSide }) => {
  const awayXg = faced(home)
  const homeXg = faced(away)
  if (awayXg == null && homeXg == null) return null
  const show = (xg: number | null) => (xg == null ? "—" : xg.toFixed(1))
  return (
    <p aria-label="Expected goals" className="flex items-center gap-2 text-base text-ink-soft tabular-nums">
      <span className="text-sm text-muted">Expected goals</span>
      <span className="font-medium">{away.abbreviation} {show(awayXg)}</span>
      <span className="text-line-strong">–</span>
      <span className="font-medium">{show(homeXg)} {home.abbreviation}</span>
    </p>
  )
}

export default ExpectedGoals
