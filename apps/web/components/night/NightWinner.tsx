import Link from "next/link"
import GoalieAvatar from "@/components/games/GoalieAvatar"
import RubricChips from "@/components/night/RubricChips"
import type { NightPick } from "@/lib/nights"

/** The Goalie of the Night: who, their line, the night score and the scoring rubric behind it. */
const NightWinner = ({ pick }: { pick: NightPick }) => (
  <section aria-label="Goalie of the Night" className="animate-rise flex flex-col gap-5 rounded-2xl border border-line bg-card p-6">
    <div className="flex flex-wrap items-center gap-5">
      <GoalieAvatar name={pick.name} src={pick.headshot} team={pick.team} size={104} />
      <div className="flex min-w-0 flex-1 flex-col gap-1">
        <p className="text-xs font-semibold uppercase tracking-[0.08em] text-muted">Goalie of the Night</p>
        <h2 className="text-3xl font-bold tracking-tight text-ink">
          <Link href={`/goalies/${pick.goalieId}`} className="hover:text-cocoa">{pick.name ?? pick.team}</Link>
        </h2>
        <p className="text-[15px] text-ink-soft">
          {pick.team} vs {pick.opponent} · {pick.saves} saves on {pick.shotsAgainst} shots ·{" "}
          <Link href={`/games/${pick.gameId}`} className="font-medium text-cocoa underline-offset-2 hover:underline">See the game</Link>
        </p>
      </div>
      <div className="flex w-full items-baseline gap-2 sm:w-auto sm:flex-col sm:items-end sm:gap-0">
        <span className="font-mono text-5xl font-semibold tracking-tight text-ink">{pick.score.toFixed(2)}</span>
        <span className="text-xs text-muted">night score</span>
      </div>
    </div>
    <div className="flex flex-col gap-2.5 border-t border-line-soft pt-4">
      <h3 className="text-xs font-semibold uppercase tracking-[0.08em] text-muted">Scoring rubric</h3>
      <RubricChips rubric={pick.rubric} />
    </div>
  </section>
)

export default NightWinner
