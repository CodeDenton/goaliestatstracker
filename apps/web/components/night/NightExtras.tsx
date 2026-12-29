import Link from "next/link"
import GoalieAvatar from "@/components/games/GoalieAvatar"
import { formatXg } from "@/lib/danger"
import { periodLabel } from "@/lib/games"
import { fmtGsax } from "@/lib/gsax"
import type { NightPick, SaveOfTheNight } from "@/lib/nights"

const Card = ({ label, children }: { label: string; children: React.ReactNode }) => (
  <section aria-label={label} className="flex flex-col gap-3 rounded-2xl border border-line bg-card p-5">
    <h2 className="text-xs font-semibold uppercase tracking-[0.08em] text-muted">{label}</h2>
    {children}
  </section>
)

/** The lowest GSAx among goalies who faced 10 or more shots. */
export const RoughNight = ({ pick }: { pick: NightPick }) => (
  <Card label="Rough night">
    <Link href={`/games/${pick.gameId}`} className="group flex items-center gap-3.5">
      <GoalieAvatar name={pick.name} src={pick.headshot} team={pick.team} size={52} />
      <span className="flex min-w-0 flex-col">
        <span className="font-semibold text-ink group-hover:text-cocoa">{pick.name ?? pick.team}</span>
        <span className="text-sm text-muted">
          {pick.team} vs {pick.opponent} · {pick.goalsAgainst} goals on {pick.shotsAgainst} shots
        </span>
      </span>
      <span className="ml-auto font-mono text-lg font-semibold text-ink-soft">{fmtGsax(pick.gsax)}<span className="ml-1 text-xs font-normal text-muted">GSAx</span></span>
    </Link>
  </Card>
)

/** The hardest shot anyone stopped, linking to its game's shot map, where it is ringed. */
export const SaveOfTheNightCard = ({ save }: { save: SaveOfTheNight }) => (
  <Card label="Save of the night">
    <Link href={`/games/${save.gameId}#shot-map`} className="group flex items-center gap-3.5">
      <GoalieAvatar name={save.goalieName} src={save.headshot} team={save.team} size={52} />
      <span className="flex min-w-0 flex-col">
        <span className="font-semibold text-ink group-hover:text-cocoa">{save.goalieName ?? save.team}</span>
        <span className="text-sm text-muted">
          Stopped {save.shooter ?? "a shot"}
          {save.period != null && ` · ${periodLabel(save.period)} ${save.timeInPeriod ?? ""}`.trimEnd()}
        </span>
      </span>
      <span className="ml-auto font-mono text-lg font-semibold text-ink-soft">{formatXg(save.xg)}<span className="ml-1 text-xs font-normal text-muted">xG</span></span>
    </Link>
  </Card>
)

/** Everyone else who could have won, best first. */
export const NightRanking = ({ ranking }: { ranking: NightPick[] }) => (
  <section aria-label="The rest of the night" className="flex flex-col gap-3 rounded-2xl border border-line bg-card p-5">
    <div className="flex items-baseline gap-3 text-xs font-semibold uppercase tracking-[0.08em] text-muted">
      <h2 className="flex-1">The rest of the night</h2>
      <span aria-hidden="true" className="w-14 text-right">GSAx</span>
      <span aria-hidden="true" className="w-12 text-right">Score</span>
    </div>
    <ol className="flex flex-col">
      {ranking.map((pick, i) => (
        <li key={pick.goalieId} className="border-t border-line-soft first:border-t-0">
          <Link href={`/games/${pick.gameId}`} className="group flex items-center gap-3 py-2.5">
            <span className="w-5 text-right font-mono text-sm text-faint">{i + 2}</span>
            <GoalieAvatar name={pick.name} src={pick.headshot} team={pick.team} size={32} />
            <span className="min-w-0 flex-1 truncate text-[15px]">
              <span className="font-medium text-ink group-hover:text-cocoa">{pick.name ?? pick.team}</span>
              <span className="text-muted"> · {pick.team} · {pick.saves}/{pick.shotsAgainst}</span>
            </span>
            <span className="w-14 text-right font-mono text-sm text-muted">{fmtGsax(pick.gsax)}</span>
            <span className="w-12 text-right font-mono text-sm font-semibold text-ink">{pick.score.toFixed(2)}</span>
          </Link>
        </li>
      ))}
    </ol>
  </section>
)
