import Link from "next/link"
import GoalieAvatar from "@/components/games/GoalieAvatar"
import type { TeamSide } from "@/lib/games"
import { fmtGsax, gsaxColor } from "@/lib/gsax"
import { recentGsax, type GoalieStats } from "@/lib/goalies"

export const FORM_GAMES = 5

/**
 * Before puck drop: the team's goalies with their season GSAx and recent form. The NHL doesn't say who
 * starts until the game does, so none is singled out.
 */
const TeamGoalies = ({ team, stats, reverse = false }: { team: TeamSide; stats: Map<number, GoalieStats>; reverse?: boolean }) => (
  <section aria-label={`${team.name} goalies`} className="flex flex-col gap-4 rounded-2xl border border-line bg-card p-5">
    <h2 className={`text-[13px] font-medium text-muted ${reverse ? "text-right" : ""}`}>{team.name} goalies</h2>
    {team.goalies.length === 0 && <p className="text-muted">No goalies listed yet.</p>}
    {team.goalies.map((goalie) => {
      const season = stats.get(goalie.goalieId)
      const form = season ? recentGsax(season, FORM_GAMES) : null
      return (
        <Link
          key={goalie.goalieId}
          href={`/goalies/${goalie.goalieId}`}
          className={`flex items-center gap-4 rounded-xl p-1 transition-colors hover:bg-paper ${reverse ? "flex-row-reverse text-right" : ""}`}
        >
          <GoalieAvatar name={goalie.name} src={goalie.headshot} team={team.abbreviation} size={56} />
          <div className="flex min-w-0 flex-1 flex-col gap-0.5">
            <span className="text-lg font-bold tracking-tight">{goalie.name ?? "Unknown goalie"}</span>
            {season?.gsax ? (
              <span className="text-sm text-ink-soft">
                <span className="font-semibold" style={{ color: gsaxColor(season.gsax.gsax) }}>{fmtGsax(season.gsax.gsax)}</span> GSAx this season
                {form && form.games > 0 && (
                  <>
                    {" · "}
                    <span className="font-semibold" style={{ color: gsaxColor(form.total, "game") }}>{fmtGsax(form.total)}</span>
                    {` last ${form.games}`}
                  </>
                )}
              </span>
            ) : (
              <span className="text-sm text-muted">No games this season yet</span>
            )}
          </div>
        </Link>
      )
    })}
  </section>
)

export default TeamGoalies
