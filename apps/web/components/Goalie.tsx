import Link from "next/link"
import type { GoalieStats } from "@/lib/goalies"
import { fmtGsax } from "@/lib/gsax"
import { metricById, type Metric } from "@/lib/goalieMetrics"

// The grid under the headline number; whichever stat is the headline drops out.
const DETAIL = ["savePctg", "gsax", "gaa", "highSv", "shots", "gamesPlayed", "winPct"].map(metricById)
const RECENT_GAMES = 10

type Props = {
  data: GoalieStats
  rank: number
  metric: Metric
}

const Goalie = ({ data, rank, metric }: Props) => {
  const { player } = data
  const teamLogo = player.team?.teamLogo?.light ?? player.team?.teamLogo?.dark
  const value = metric.value(data)
  const detail = DETAIL.filter((m) => m.id !== metric.id).slice(0, 6)

  const record = player.wins == null ? null : `${player.wins}–${player.losses ?? 0}–${player.overtimeLosses ?? 0}`
  const identity = [player.sweaterNumber != null && `#${player.sweaterNumber}`, player.team?.commonName?.default ?? player.team?.abbrev]
    .filter(Boolean).join(" · ")

  const recent = (data.gsax?.games ?? []).slice(-RECENT_GAMES)
  const recentGsax = recent.reduce((sum, g) => sum + g.gsax, 0)

  return (
    <Link
      href={`/goalies/${player.id}`}
      className="group relative flex h-full flex-col overflow-hidden rounded-2xl border border-line bg-card transition-all duration-200 hover:-translate-y-0.5 hover:border-cocoa/60 hover:shadow-[0_8px_24px_-12px_rgba(42,33,28,0.25)]"
    >
      {/* Identity */}
      <div className="relative flex items-center gap-3.5 overflow-hidden px-5 py-4 border-b border-line-soft bg-paper/60">
        {teamLogo && (
          <img src={teamLogo} alt="" className="pointer-events-none absolute -right-3 -top-4 h-24 w-24 opacity-[0.12] transition-opacity group-hover:opacity-20" />
        )}
        {player.headshot ? (
          <img src={player.headshot} alt="" className="h-14 w-14 shrink-0 rounded-full bg-sand object-cover border border-line-strong" />
        ) : (
          <div className="h-14 w-14 shrink-0 rounded-full bg-sand border border-line-strong" />
        )}
        <div className="min-w-0">
          <div className="truncate text-[15px] font-semibold tracking-tight text-ink">
            {player.firstName.default} {player.lastName.default}
          </div>
          {identity && <div className="truncate text-xs text-muted">{identity}</div>}
          {record && <div className="mt-0.5 text-[11px] tabular-nums text-ink-soft">{record} <span className="text-faint">W–L–OT</span></div>}
        </div>
        <span className="absolute right-3 top-3 rounded-full px-2 py-0.5 text-[10px] font-bold tabular-nums bg-card text-muted ring-1 ring-line">
          #{rank}
        </span>
      </div>

      <div className="flex flex-1 flex-col px-5 pt-4 pb-4">
        {/* Headline: the stat the list is sorted by */}
        <div className="text-[10px] font-semibold uppercase tracking-wider text-muted">{metric.label}</div>
        <div className="text-3xl font-bold leading-tight tracking-tight tabular-nums text-ink">
          {value == null ? "—" : metric.format(value)}
        </div>

        {/* Detail */}
        <dl className="mt-4 mb-4 grid grid-cols-3 gap-x-3 gap-y-3">
          {detail.map((m) => {
            const v = m.value(data)
            return (
              <div key={m.id}>
                <dt className="text-[10px] uppercase tracking-wider text-muted">{m.short}</dt>
                <dd className="text-sm font-semibold tabular-nums text-ink">{v == null ? "—" : m.format(v)}</dd>
              </div>
            )
          })}
        </dl>

        <div className="mt-auto flex items-baseline justify-between gap-2 border-t pt-3 text-[11px] border-line-soft text-muted">
          {recent.length > 0 ? (
            <span title={`Goals saved above expected over the last ${recent.length} games`}>
              Last {recent.length}: <span className="font-semibold tabular-nums text-ink">{fmtGsax(recentGsax)}</span> GSAx
            </span>
          ) : <span />}
          <span className="font-semibold transition-colors transition-colors group-hover:text-cocoa">View profile <span className="arrow">→</span></span>
        </div>
      </div>
    </Link>
  )
}

export default Goalie
