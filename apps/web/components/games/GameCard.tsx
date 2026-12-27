import Link from "next/link"
import { finalLabel, formatCardDay, type GameSummary, type TeamSide } from "@/lib/games"
import GoalieAvatar from "./GoalieAvatar"
import TeamLogo from "./TeamLogo"

const TeamRow = ({ side, won }: { side: TeamSide; won: boolean }) => {
  const starter = side.goalies[0]
  return (
    <div className="flex items-center gap-3">
      <TeamLogo abbreviation={side.abbreviation} size={36} />
      <div className="flex min-w-0 flex-1 flex-col gap-1">
        <span className={`text-[15px] font-semibold ${won ? "text-ink" : "text-ink-soft"}`}>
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
      <span className={`min-w-7 text-right font-mono text-[26px] font-semibold ${won ? "text-ink" : "text-faint"}`}>
        {side.score}
      </span>
    </div>
  )
}

/** `showDate` puts the day on the card, for lists that aren't grouped under day headings. */
const GameCard = ({ game, showDate = false }: { game: GameSummary; showDate?: boolean }) => {
  const awayWon = (game.away.score ?? 0) > (game.home.score ?? 0)
  return (
    <Link
      href={`/games/${game.gameId}`}
      aria-label={`${game.away.name} ${game.away.score} at ${game.home.name} ${game.home.score}, open shot maps`}
      className="group flex h-full flex-col gap-3 rounded-2xl border border-line bg-card px-[18px] py-4 transition-all duration-200 hover:-translate-y-0.5 hover:border-cocoa hover:shadow-[0_8px_24px_-12px_rgba(42,33,28,0.25)] focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-cocoa"
    >
      <TeamRow side={game.away} won={awayWon} />
      <TeamRow side={game.home} won={!awayWon} />
      <div className="flex items-center justify-between border-t border-line-soft pt-2.5 text-[13px]">
        <span className="font-medium text-muted">
          {showDate && <span className="text-ink-soft">{formatCardDay(game.gameDate)} · </span>}
          {finalLabel(game.lastPeriodType)}
        </span>
        <span className="font-semibold text-cocoa">Shot maps <span className="arrow">→</span></span>
      </div>
    </Link>
  )
}

export default GameCard
