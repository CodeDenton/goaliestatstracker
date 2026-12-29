import type { Metadata } from "next"
import Link from "next/link"
import GameCard from "@/components/games/GameCard"
import LiveRefresher, { LIVE_REFRESH_MS, PRE_GAME_REFRESH_MS } from "@/components/games/LiveRefresher"
import { fetchTodayOrNull, hasStarted, isInProgress, tonightCards } from "@/lib/live"
import { seasonLabel } from "@/lib/season"
import { preview } from "@/lib/site"
import TeamFilter from "@/components/games/TeamFilter"
import { fetchGames, formatDay, NHL_TEAMS, PAGE_SIZE } from "@/lib/games"

export const metadata: Metadata = preview("Games · CreaseVision", "Every NHL game this season, with both goalies' shot maps.")

type Props = { searchParams: Promise<{ team?: string; page?: string }> }

export default async function GamesPage({ searchParams }: Props) {
  const params = await searchParams
  const team = NHL_TEAMS.some((t) => t.abbreviation === params.team) ? params.team : undefined
  const page = Math.max(0, Number.parseInt(params.page ?? "0", 10) || 0)
  // Today's games lead the first page only. If the live feed is down the section is simply left out.
  const [data, today] = await Promise.all([fetchGames(page, team), page === 0 ? fetchTodayOrNull() : null])
  const season = seasonLabel(data.season)
  const todays = (today?.games ?? []).filter(({ game }) => !team || game.away.abbreviation === team || game.home.abbreviation === team)
  const tonight = tonightCards(todays, data.rows)
  // Every 30 seconds while a game is on; every minute before puck drop, so the cards go live by themselves.
  const refreshEvery = todays.some(({ live }) => isInProgress(live.gameState)) ? LIVE_REFRESH_MS
    : todays.some(({ live }) => !hasStarted(live.gameState)) ? PRE_GAME_REFRESH_MS : null

  // A game stored overnight can still be on the NHL's "today" for a while: show it once, in Tonight.
  const tonightIds = new Set(tonight.map(({ game }) => game.gameId))
  const rows = data.rows.filter((game) => !tonightIds.has(game.gameId))
  // Rows arrive newest first, and grouping keeps that order.
  const days = Object.entries(Object.groupBy(rows, (game) => game.gameDate))

  const pageLink = (target: number) => `/games?${new URLSearchParams({ ...(team ? { team } : {}), page: String(target) })}`
  const hasOlder = (page + 1) * PAGE_SIZE < data.total

  return (
    <main className="mx-auto flex max-w-6xl flex-col gap-7 px-6 pt-8 pb-20 font-sans">
      <h1 className="sr-only">NHL games, {season} regular season</h1>
      <div className="flex flex-wrap items-center justify-between gap-3">
        <p className="text-sm text-muted">
          <span className="font-semibold text-cocoa">{data.total.toLocaleString()}</span> game{data.total !== 1 ? "s" : ""}
          {team ? ` · ${NHL_TEAMS.find((t) => t.abbreviation === team)?.name}` : ""}
          {` · ${season} regular season`}
        </p>
        <TeamFilter team={team} />
      </div>

      <LiveRefresher every={refreshEvery} />

      {tonight.length > 0 && (
        <section aria-label="Tonight" className="flex flex-col gap-3.5">
          <h2 className="text-[13px] font-semibold uppercase tracking-[0.08em] text-cocoa">
            Tonight{today ? ` · ${formatDay(today.date)}` : ""}
          </h2>
          <div className="grid grid-cols-[repeat(auto-fill,minmax(320px,1fr))] gap-3.5">
            {tonight.map(({ game, live }, i) => (
              <div key={game.gameId} className="animate-rise" style={{ animationDelay: `${Math.min(i, 8) * 35}ms` }}>
                <GameCard game={game} live={live} />
              </div>
            ))}
          </div>
        </section>
      )}

      {rows.length === 0 && tonight.length === 0 && <p className="text-muted">No games yet{team ? " for this team" : ""}.</p>}

      {team ? (
        // One team plays at most once a day, so day headings would each hold a single card.
        <div className="grid grid-cols-[repeat(auto-fill,minmax(320px,1fr))] gap-3.5">
          {rows.map((game, i) => (
            <div key={game.gameId} className="animate-rise" style={{ animationDelay: `${Math.min(i, 8) * 35}ms` }}>
              <GameCard game={game} showDate />
            </div>
          ))}
        </div>
      ) : days.map(([day, games]) => (
        <section key={day} className="flex flex-col gap-3.5">
          <h2 className="text-[13px] font-semibold uppercase tracking-[0.08em] text-muted">{formatDay(day)}</h2>
          <div className="grid grid-cols-[repeat(auto-fill,minmax(320px,1fr))] gap-3.5">
            {games?.map((game, i) => (
              <div key={game.gameId} className="animate-rise" style={{ animationDelay: `${Math.min(i, 8) * 35}ms` }}>
                <GameCard game={game} />
              </div>
            ))}
          </div>
        </section>
      ))}

      {(page > 0 || hasOlder) && (
        <nav aria-label="More games" className="flex justify-between text-sm font-semibold">
          {page > 0 ? <Link href={pageLink(page - 1)} className="inline-flex items-center gap-1.5 rounded-full border border-line-strong bg-card px-4 py-2 text-cocoa shadow-sm transition-all hover:border-cocoa hover:shadow"><span className="arrow-back">←</span> Newer games</Link> : <span />}
          {hasOlder && <Link href={pageLink(page + 1)} className="inline-flex items-center gap-1.5 rounded-full border border-line-strong bg-card px-4 py-2 text-cocoa shadow-sm transition-all hover:border-cocoa hover:shadow">Older games <span className="arrow">→</span></Link>}
        </nav>
      )}
    </main>
  )
}
