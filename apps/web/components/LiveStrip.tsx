import Link from "next/link"
import { LivePill } from "@/components/games/GameCard"
import { fmtGsax } from "@/lib/gsax"
import { bestLiveGoalie, isInProgress, liveClock, type Today } from "@/lib/live"

/**
 * A slim bar of the games being played now, each with the goalie having the best night. Hidden when nothing
 * is live. It doesn't refresh itself: the home page renders per visit and today's games are cached 20s.
 */
const LiveStrip = ({ today }: { today: Today | null }) => {
  const live = (today?.games ?? []).filter(({ live }) => isInProgress(live.gameState))
  if (live.length === 0) return null
  return (
    <nav aria-label="Live games" className="mx-auto max-w-7xl px-6 pt-6">
      <ul className="flex gap-2.5 overflow-x-auto pb-1">
        {live.map(({ game, live: state }) => {
          const best = bestLiveGoalie(game)
          return (
            <li key={game.gameId} className="shrink-0">
              <Link
                href={`/games/${game.gameId}`}
                className="flex items-center gap-2.5 rounded-full border border-line bg-card py-1.5 pr-4 pl-2 text-[13px] text-ink-soft transition-colors hover:border-cocoa"
              >
                <LivePill />
                <span className="font-mono font-semibold text-ink">
                  {game.away.abbreviation} {game.away.score}–{game.home.score} {game.home.abbreviation}
                </span>
                <span className="text-muted">{liveClock(state)}</span>
                {best && (
                  <span>· {best.goalie.name ?? best.team.abbreviation} <span className="font-semibold">{fmtGsax(best.goalie.gsax!)}</span> GSAx</span>
                )}
              </Link>
            </li>
          )
        })}
      </ul>
    </nav>
  )
}

export default LiveStrip
