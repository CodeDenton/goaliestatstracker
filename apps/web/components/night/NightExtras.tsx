import Link from "next/link"
import GoalieAvatar from "@/components/games/GoalieAvatar"
import { formatXg } from "@/lib/danger"
import { periodLabel } from "@/lib/games"
import { fmtGsax } from "@/lib/gsax"
import type { NightPick, SaveOfTheNight } from "@/lib/nights"

const Card = ({ label, children }: { label: string; children: React.ReactNode }) => (
  <section aria-label={label} className="flex flex-col gap-3 rounded-2xl border border-line bg-card p-5">
    <h2 className="text-sm text-muted">{label}</h2>
    {children}
  </section>
)

/** The lowest GSAx among goalies who faced 10 or more shots. */
export const RoughNight = ({ pick }: { pick: NightPick }) => (
  <Card label="Rough night">
    <Link href={`/games/${pick.gameId}`} className="group flex items-center gap-4">
      <GoalieAvatar name={pick.name} src={pick.headshot} team={pick.team} size={52} />
      <span className="flex min-w-0 flex-col">
        <span className="font-medium text-ink group-hover:text-cocoa">{pick.name ?? pick.team}</span>
        <span className="text-sm text-muted">
          {pick.team} vs {pick.opponent} · {pick.goalsAgainst} goals on {pick.shotsAgainst} shots
        </span>
      </span>
      <span className="ml-auto shrink-0 text-lg font-medium tabular-nums text-ink-soft">{fmtGsax(pick.gsax)}<span className="ml-1 text-xs font-normal text-muted">GSAx</span></span>
    </Link>
  </Card>
)

/** The hardest shot anyone stopped, linking to its game's shot map, where it is ringed. */
export const SaveOfTheNightCard = ({ save }: { save: SaveOfTheNight }) => (
  <Card label="Save of the night">
    <Link href={`/games/${save.gameId}#shot-map`} className="group flex items-center gap-4">
      <GoalieAvatar name={save.goalieName} src={save.headshot} team={save.team} size={52} />
      <span className="flex min-w-0 flex-col">
        <span className="font-medium text-ink group-hover:text-cocoa">{save.goalieName ?? save.team}</span>
        <span className="text-sm text-muted">
          Stopped {save.shooter ?? "a shot"}
          {save.period != null && ` · ${periodLabel(save.period)} ${save.timeInPeriod ?? ""}`.trimEnd()}
        </span>
      </span>
      <span className="ml-auto shrink-0 text-lg font-medium tabular-nums text-ink-soft">{formatXg(save.xg)}<span className="ml-1 text-xs font-normal text-muted">xG</span></span>
    </Link>
  </Card>
)

/** Everyone else who could have won, best first. */
export const NightRanking = ({ ranking }: { ranking: NightPick[] }) => (
  <section aria-label="The rest of the night" className="flex flex-col gap-3 rounded-2xl border border-line bg-card p-5">
    <div className="flex items-baseline gap-3 text-sm text-muted">
      <h2 className="flex-1">The rest of the night</h2>
      <span aria-hidden="true" className="w-12 text-right sm:w-14">GSAx</span>
      <span aria-hidden="true" className="w-11 text-right sm:w-12">Score</span>
    </div>
    <ol className="flex flex-col">
      {ranking.map((pick, i) => (
        <li key={pick.goalieId} className="border-t border-line-soft first:border-t-0">
          <Link href={`/games/${pick.gameId}`} className="group flex items-center gap-3 py-2.5">
            <span className="w-5 text-right text-sm tabular-nums text-faint">{i + 2}</span>
            {/* On a phone the avatar goes and the team and saves drop under the name, so the name isn't cut off. */}
            <span className="hidden shrink-0 sm:block"><GoalieAvatar name={pick.name} src={pick.headshot} team={pick.team} size={32} /></span>
            <span className="flex min-w-0 flex-1 flex-col text-base sm:flex-row sm:gap-1">
              <span className="truncate font-medium text-ink group-hover:text-cocoa">{pick.name ?? pick.team}</span>
              <span className="truncate text-sm text-muted sm:text-base"><span className="hidden sm:inline">· </span>{pick.team} · {pick.saves}/{pick.shotsAgainst}</span>
            </span>
            <span className="w-12 shrink-0 text-right text-sm tabular-nums text-muted sm:w-14">{fmtGsax(pick.gsax)}</span>
            <span className="w-11 shrink-0 text-right text-sm font-medium tabular-nums text-ink sm:w-12">{pick.score.toFixed(2)}</span>
          </Link>
        </li>
      ))}
    </ol>
  </section>
)
