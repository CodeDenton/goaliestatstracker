import RankMeter from "@/components/goalie/RankMeter"
import { formatPct } from "@/lib/games"
import { freezesAbove, reboundsPrevented, type ReboundControl } from "@/lib/goalies"

const signed = (v: number, places = 1) => `${v > 0 ? "+" : v < 0 ? "−" : ""}${Math.abs(v).toFixed(places)}`
const rankOf = (rank: number | null, of: number) => (rank == null ? null : { rank, of })

/** Freezes, rebounds and what they're worth, each against the league on the same shots; then the first shot of each game. */
const ReboundSection = ({ stats, firstName }: { stats: ReboundControl; firstName: string }) => {
  const frozenGap = freezesAbove(stats)
  const reboundGap = reboundsPrevented(stats)
  if (stats.freezesPer100 == null || frozenGap == null || reboundGap == null) return null
  const ranked = stats.freezeRank != null
  const fewerRebounds = Math.round((reboundGap * stats.saves) / 100)
  return (
    <div className="flex flex-col gap-4">
      <div className="grid grid-cols-1 gap-4 md:grid-cols-3">
        <Card label="Freezes" blurb="Covers the puck to stop play" value={stats.freezesPer100.toFixed(1)}
          league={stats.expectedFreezesPer100} gap={frozenGap} good={frozenGap >= 0}>
          <RankMeter rank={rankOf(stats.freezeRank, stats.rankedGoalies)} />
        </Card>
        <Card label="Rebounds allowed" blurb="A shot within 3 seconds of a save" value={(stats.reboundsPer100 ?? 0).toFixed(1)}
          league={stats.expectedReboundsPer100} gap={-reboundGap} good={reboundGap >= 0}>
          <RankMeter rank={rankOf(stats.reboundRank, stats.rankedGoalies)} />
        </Card>
        <div className="rounded-xl border border-line-soft bg-paper p-4">
          <div className="flex items-baseline justify-between">
            <span className="text-sm font-semibold text-ink">Goals saved</span>
            <span className="text-[11px] text-muted">By rebound control</span>
          </div>
          <div className="mt-2 text-3xl font-semibold tracking-tight text-ink tabular-nums">{signed(stats.goalsSaved ?? 0)}</div>
          <p className="mt-2 text-xs text-ink-soft tabular-nums">
            {fewerRebounds === 0 ? "As many rebounds as expected"
              : `${Math.abs(fewerRebounds)} ${fewerRebounds > 0 ? "fewer" : "more"} rebounds than expected`}, times how often a rebound goes in
          </p>
        </div>
      </div>
      <div className="flex flex-wrap gap-x-8 gap-y-2 text-sm text-ink-soft tabular-nums">
        {stats.firstShots > 0 && (
          <p>
            <span className="text-muted">First shot of each game: </span>
              <span className="font-semibold text-ink">{stats.firstShots - stats.firstShotGoals} of {stats.firstShots}</span> saved
              {" "}({formatPct((stats.firstShots - stats.firstShotGoals) / stats.firstShots)}). Too few shots to rank.
          </p>
        )}
        {!ranked && (
          <p>Ranked from {stats.minSaves} saves. {firstName} has made {stats.saves} so far.</p>
        )}
      </div>
    </div>
  )
}

/** A rate per 100 saves, the league's rate on the same shots, and the gap: teal when it helps the goalie. */
const Card = ({ label, blurb, value, league, gap, good, children }: {
  label: string; blurb: string; value: string; league: number | null; gap: number; good: boolean; children: React.ReactNode
}) => (
  <div className="rounded-xl border border-line-soft bg-paper p-4">
    <div className="flex items-baseline justify-between">
      <span className="text-sm font-semibold text-ink">{label}</span>
      <span className="text-[11px] text-muted">{blurb}</span>
    </div>
    <div className="mt-2 flex items-baseline gap-2 tabular-nums">
      <span className="text-3xl font-semibold tracking-tight text-ink">{value}</span>
      <span className="text-xs text-muted">per 100 saves</span>
    </div>
    <p className="mt-1 text-xs text-ink-soft tabular-nums">
      League on the same shots {league?.toFixed(1)} ·{" "}
      <span className={`font-semibold ${good ? "text-[#0f6b5c]" : "text-[#b4441c]"}`}>{signed(gap)}</span>
    </p>
    <div className="mt-3">{children}</div>
  </div>
)

export default ReboundSection
