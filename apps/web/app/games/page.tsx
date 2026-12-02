import type { Metadata } from "next"
import Link from "next/link"
import GameCard from "@/components/games/GameCard"
import TeamFilter from "@/components/games/TeamFilter"
import { fetchGames, formatDay, NHL_TEAMS, PAGE_SIZE, type GameSummary } from "@/lib/games"

export const metadata: Metadata = {
  title: "Games · CreaseVision",
  description: "Every NHL game this season, with both goalies' shot maps.",
}

type Props = { searchParams: Promise<{ team?: string; page?: string }> }

export default async function GamesPage({ searchParams }: Props) {
  const params = await searchParams
  const team = NHL_TEAMS.some((t) => t.abbreviation === params.team) ? params.team : undefined
  const page = Math.max(0, Number.parseInt(params.page ?? "0", 10) || 0)
  const data = await fetchGames(page, team)

  const days = new Map<string, GameSummary[]>()
  for (const game of data.rows) days.set(game.gameDate, [...(days.get(game.gameDate) ?? []), game])

  const pageLink = (target: number) => `/games?${new URLSearchParams({ ...(team ? { team } : {}), page: String(target) })}`
  const hasOlder = (page + 1) * PAGE_SIZE < data.total

  return (
    <main className="mx-auto flex max-w-6xl flex-col gap-9 px-6 pt-10 pb-20 font-sans">
      <div className="flex flex-wrap items-end justify-between gap-6">
        <div className="flex flex-col gap-2">
          <h1 className="text-3xl font-bold tracking-tight md:text-4xl">Games</h1>
          <p className="text-muted">Every game this season. Open one to see where each goalie faced every shot.</p>
        </div>
        <TeamFilter team={team} />
      </div>

      {data.rows.length === 0 && <p className="text-muted">No games yet{team ? " for this team" : ""}.</p>}

      {[...days].map(([day, games]) => (
        <section key={day} className="flex flex-col gap-3.5">
          <h2 className="text-[15px] font-semibold uppercase tracking-[0.08em] text-muted">{formatDay(day)}</h2>
          <div className="grid grid-cols-[repeat(auto-fill,minmax(320px,1fr))] gap-3.5">
            {games.map((game) => <GameCard key={game.gameId} game={game} />)}
          </div>
        </section>
      ))}

      {(page > 0 || hasOlder) && (
        <nav aria-label="More games" className="flex justify-between text-sm font-semibold">
          {page > 0 ? <Link href={pageLink(page - 1)} className="py-2 text-cocoa">← Newer games</Link> : <span />}
          {hasOlder && <Link href={pageLink(page + 1)} className="py-2 text-cocoa">Older games →</Link>}
        </nav>
      )}
    </main>
  )
}
