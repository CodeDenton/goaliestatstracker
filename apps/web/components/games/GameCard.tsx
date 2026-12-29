import Link from "next/link"
import { finalLabel, formatCardDay, type GameSummary, type TeamSide } from "@/lib/games"
import { hasStarted, isInProgress, liveClock, type LiveState } from "@/lib/live"
import GoalieAvatar from "./GoalieAvatar"
import StartTime from "./StartTime"
import TeamLogo from "./TeamLogo"

const TeamRow = ({ side, strong, started }: { side: TeamSide; strong: boolean; started: boolean }) => {
  // Before puck drop the goalies listed are the team's, not the starter, so none is shown.
  const starter = started ? side.goalies[0] : undefined
  return (
    <div className="flex items-center gap-3">
      <TeamLogo abbreviation={side.abbreviation} size={36} />
      <div className="flex min-w-0 flex-1 flex-col gap-1">
        <span className={`text-[15px] font-semibold ${strong ? "text-ink" : "text-ink-soft"}`}>
          {side.name ?? side.abbreviation}
        </span>
        {starter && (
          <span className="flex items-center gap-1.5 truncate text-[13px] text-muted">
            <GoalieAvatar name={starter.name} src={starter.headshot} team={side.abbreviation} size={20} />
            <span className="truncate">
              {starter.name ?? "Unknown goalie"} · {starter.saves ?? 0} saves on {starter.shotsAgainst ?? 0}
            </span>
          </span>
        )}
      </div>
      {started && (
        <span className={`min-w-7 text-right font-mono text-[26px] font-semibold ${strong ? "text-ink" : "text-faint"}`}>
          {side.score}
        </span>
      )}
    </div>
  )
}

export const LivePill = () => (
  <span className="inline-flex items-center gap-1.5 rounded-full bg-cocoa px-2 py-0.5 text-[11px] font-bold tracking-wider text-white">
    <span aria-hidden="true" className="h-1.5 w-1.5 animate-pulse rounded-full bg-white" />LIVE
  </span>
)

/**
 * A game in the list. `live` is where a game from today's live feed stands: before puck drop the card shows
 * the start time, during the game the score and clock. Stored games leave it out and show their final.
 * `showDate` puts the day on the card, for lists that aren't grouped under day headings.
 */
const GameCard = ({ game, live = null, showDate = false }: { game: GameSummary; live?: LiveState | null; showDate?: boolean }) => {
  const started = !live || hasStarted(live.gameState)
  const playing = live != null && isInProgress(live.gameState)
  const awayAhead = (game.away.score ?? 0) > (game.home.score ?? 0)
  const homeAhead = (game.home.score ?? 0) > (game.away.score ?? 0)
  const away = game.away.name ?? game.away.abbreviation
  const home = game.home.name ?? game.home.abbreviation
  const label = !started
    ? `${away} at ${home}, upcoming, see both teams' goalies`
    : `${away} ${game.away.score} at ${home} ${game.home.score}${playing ? ", live" : ""}, open shot maps`
  return (
    <Link
      href={`/games/${game.gameId}`}
      aria-label={label}
      className="group flex h-full flex-col gap-3 rounded-2xl border border-line bg-card px-[18px] py-4 transition-all duration-200 hover:-translate-y-0.5 hover:border-cocoa hover:shadow-[0_8px_24px_-12px_rgba(42,33,28,0.25)] focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-cocoa"
    >
      <TeamRow side={game.away} strong={!started || !homeAhead} started={started} />
      <TeamRow side={game.home} strong={!started || !awayAhead} started={started} />
      <div className="flex items-center justify-between border-t border-line-soft pt-2.5 text-[13px]">
        <span className="flex items-center gap-2 font-medium text-muted">
          {showDate && game.gameDate && <span className="text-ink-soft">{formatCardDay(game.gameDate)} · </span>}
          {!started && live ? (
            live.startTimeUtc ? <span>Starts <StartTime iso={live.startTimeUtc} /></span> : "Time to be announced"
          ) : playing ? (
            <><LivePill /><span className="text-ink-soft">{liveClock(live)}</span></>
          ) : (
            finalLabel(game.lastPeriodType)
          )}
        </span>
        <span className="font-semibold text-cocoa">{started ? "Shot maps" : "Goalies"} <span className="arrow">→</span></span>
      </div>
    </Link>
  )
}

export default GameCard
