import Link from "next/link"
import { RECENT_GAMES, recentGsax, type GoalieStats } from "@/lib/goalies"
import { fmtGsax } from "@/lib/gsax"
import { metricById, type Metric } from "@/lib/goalieMetrics"

// Columns left to right. Each sorts by its metric; the record column sorts by wins.
const COLUMNS: { metric: Metric; header: string; title?: string }[] = [
  { metric: metricById("gamesPlayed"), header: "GP", title: "Games played" },
  { metric: metricById("wins"), header: "W–L–OT", title: "Record (sorts by wins)" },
  { metric: metricById("savePctg"), header: "Sv%", title: "Save percentage" },
  { metric: metricById("gsax"), header: "GSAx", title: "Goals saved above expected" },
  { metric: metricById("gsaxPer60"), header: "GSAx/60", title: "GSAx per 60 minutes" },
  { metric: metricById("gaa"), header: "GAA", title: "Goals against average" },
  { metric: metricById("xga"), header: "xGA", title: "Expected goals against" },
  { metric: metricById("highSv"), header: "HD Sv%", title: "High-danger save percentage" },
  { metric: metricById("midSv"), header: "Mid Sv%", title: "Mid-range save percentage" },
  { metric: metricById("longSv"), header: "Long Sv%", title: "Long-range save percentage" },
  { metric: metricById("reboundGoals"), header: "Reb GS", title: "Goals saved by rebound control" },
  { metric: metricById("freezesAbove"), header: "Frz +/-", title: "Freezes above expected per 100 saves" },
  { metric: metricById("shots"), header: "Shots", title: "Shots faced" },
  { metric: metricById("saves"), header: "Saves" },
  { metric: metricById("winPct"), header: "Win %", title: "Wins as a share of decisions" },
]

type Props = {
  goalies: GoalieStats[]
  sortId: string
  reversed: boolean
  /** Clicking the sorted column flips its order; any other column sorts by it, best first. */
  onSort: (metricId: string) => void
}

const SortArrow = ({ active, reversed, higherIsBetter }: { active: boolean; reversed: boolean; higherIsBetter: boolean }) => {
  // Best first means descending for higher-is-better stats and ascending for the rest.
  const descending = higherIsBetter !== reversed
  return (
    <svg aria-hidden viewBox="0 0 10 10" className={`h-2.5 w-2.5 shrink-0 transition-opacity ${active ? "opacity-100" : "opacity-0 group-hover:opacity-40"}`}>
      <path d={descending ? "M2 3.5l3 3 3-3" : "M2 6.5l3-3 3 3"} fill="none" stroke="currentColor" strokeWidth="1.5" strokeLinecap="round" strokeLinejoin="round" />
    </svg>
  )
}

// The header and hovered rows share one opaque tint (#f8f6f3), so the pinned columns match the cells beside them.
const GoalieTable = ({ goalies, sortId, reversed, onSort }: Props) => (
  <div className="animate-rise overflow-hidden rounded-2xl border border-line bg-card">
    <div className="overflow-x-auto">
      <table className="w-full min-w-[1100px] border-collapse text-sm tabular-nums">
        <thead>
          <tr className="border-b border-line bg-[#f8f6f3] text-[11px] uppercase tracking-wider text-muted">
            <th scope="col" className="sticky left-0 z-20 w-14 min-w-14 bg-[#f8f6f3] py-3 pl-5 pr-2 text-left font-semibold">#</th>
            <th scope="col" className="sticky left-14 z-20 bg-[#f8f6f3] px-3 py-3 text-left font-semibold shadow-[1px_0_0_var(--color-line)]">Goalie</th>
            {COLUMNS.map(({ metric, header, title }) => {
              const active = metric.id === sortId
              return (
                <th
                  key={metric.id}
                  scope="col"
                  aria-sort={active ? (metric.higherIsBetter !== reversed ? "descending" : "ascending") : undefined}
                  className={`px-3 py-0 text-right font-semibold ${active ? "bg-sand/50 text-cocoa" : ""}`}
                >
                  <button
                    type="button"
                    title={title}
                    onClick={() => onSort(metric.id)}
                    className="group inline-flex w-full items-center justify-end gap-1 whitespace-nowrap py-3 uppercase tracking-wider transition-colors hover:text-ink"
                  >
                    {header}
                    {/* A click on another column sorts it best first, so its preview arrow shows that, not the current order. */}
                    <SortArrow active={active} reversed={active ? reversed : false} higherIsBetter={metric.higherIsBetter} />
                  </button>
                </th>
              )
            })}
            <th scope="col" className="whitespace-nowrap px-3 py-3 pr-5 text-right font-semibold" title={`GSAx over the last ${RECENT_GAMES} games`}>Last {RECENT_GAMES}</th>
          </tr>
        </thead>
        <tbody>
          {goalies.map((g, index) => {
            const { player } = g
            const recent = recentGsax(g)
            return (
              <tr key={player.id} className="group/row border-b border-line-soft last:border-0 transition-colors hover:bg-[#f8f6f3]">
                <td className="sticky left-0 z-10 w-14 min-w-14 bg-card py-2.5 pl-5 pr-2 text-xs font-semibold text-muted transition-colors group-hover/row:bg-[#f8f6f3]">
                  {index + 1}
                </td>
                <td className="sticky left-14 z-10 bg-card px-3 py-2.5 shadow-[1px_0_0_var(--color-line-soft)] transition-colors group-hover/row:bg-[#f8f6f3]">
                  <Link href={`/goalies/${player.id}`} className="flex items-center gap-2.5 whitespace-nowrap">
                    {player.headshot ? (
                      <img src={player.headshot} alt="" className="h-8 w-8 shrink-0 rounded-full border border-line-strong bg-sand object-cover" />
                    ) : (
                      <span className="h-8 w-8 shrink-0 rounded-full border border-line-strong bg-sand" />
                    )}
                    <span className="flex flex-col leading-tight">
                      <span className="font-semibold text-ink transition-colors hover:text-cocoa">
                        {player.firstName.default} {player.lastName.default}
                      </span>
                      <span className="text-[11px] text-muted">{player.team?.abbrev ?? "—"}</span>
                    </span>
                  </Link>
                </td>
                {COLUMNS.map(({ metric }) => {
                  const active = metric.id === sortId
                  const value = metric.value(g)
                  const text = metric.id === "wins"
                    ? (player.wins == null ? "—" : `${player.wins}–${player.losses ?? 0}–${player.overtimeLosses ?? 0}`)
                    : value == null ? "—" : metric.format(value)
                  return (
                    <td key={metric.id} className={`px-3 py-2.5 text-right whitespace-nowrap ${active ? "bg-sand/25 font-semibold text-ink" : "text-ink-soft"}`}>
                      {text}
                    </td>
                  )
                })}
                <td className="px-3 py-2.5 pr-5 text-right text-ink-soft">{recent.games ? fmtGsax(recent.total) : "—"}</td>
              </tr>
            )
          })}
        </tbody>
      </table>
    </div>
  </div>
)

export default GoalieTable
