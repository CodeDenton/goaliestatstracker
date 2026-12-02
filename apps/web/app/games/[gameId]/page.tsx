import type { Metadata } from "next"
import Link from "next/link"
import { notFound } from "next/navigation"
import GoalieAvatar from "@/components/games/GoalieAvatar"
import ShotMap from "@/components/games/ShotMap"
import TeamLogo from "@/components/games/TeamLogo"
import {
  decisionLabel, fetchGame, finalLabel, formatDay, formatPct, headshotUrl, savePct, type GoalieLine, type TeamSide,
} from "@/lib/games"

type Props = { params: Promise<{ gameId: string }> }

export async function generateMetadata({ params }: Props): Promise<Metadata> {
  const detail = await fetchGame((await params).gameId)
  if (!detail) return { title: "Game not found · CreaseVision" }
  const { away, home } = detail.game
  return { title: `${away.abbreviation} ${away.score}–${home.score} ${home.abbreviation} · CreaseVision` }
}

export default async function GamePage({ params }: Props) {
  const detail = await fetchGame((await params).gameId)
  if (!detail) notFound()
  const { game } = detail
  const { away, home } = game
  const awayWon = (away.score ?? 0) > (home.score ?? 0)
  // Each team's shots on goal are the shots the other team's goalies faced.
  const shotsBy = (opponent: TeamSide) => opponent.goalies.reduce((sum, g) => sum + (g.shotsAgainst ?? 0), 0)

  return (
    <main className="mx-auto flex max-w-6xl flex-col gap-7 px-6 pt-7 pb-20 font-sans">
      <Link href="/games" className="self-start py-2.5 text-sm font-semibold text-cocoa">← All games</Link>

      <section aria-label="Final score" className="flex flex-col items-center gap-2.5">
        <div className="flex flex-wrap items-center justify-center gap-7">
          <TeamHeading team={away} won={awayWon} reverse />
          <div className="flex items-center gap-4 font-mono text-5xl font-semibold tracking-tight">
            <span className={awayWon ? "text-ink" : "text-faint"}>{away.score}</span>
            <span className="text-4xl text-line-strong">–</span>
            <span className={awayWon ? "text-faint" : "text-ink"}>{home.score}</span>
          </div>
          <TeamHeading team={home} won={!awayWon} />
        </div>
        <p className="text-[15px] text-muted">
          {finalLabel(game.lastPeriodType)} · {formatDay(game.gameDate)} · Shots on goal {shotsBy(home)}–{shotsBy(away)}
        </p>
      </section>

      <div className="grid grid-cols-1 gap-5 md:grid-cols-2">
        <GoalieCard team={away} align="left" />
        <GoalieCard team={home} align="right" />
      </div>

      {detail.shots.length > 0 ? (
        <ShotMap detail={detail} />
      ) : (
        <p className="rounded-2xl border border-line bg-card p-6 text-muted">Shot locations for this game aren&apos;t available yet.</p>
      )}
    </main>
  )
}

const TeamHeading = ({ team, won, reverse = false }: { team: TeamSide; won: boolean; reverse?: boolean }) => (
  <div className={`flex items-center gap-3.5 ${reverse ? "flex-row-reverse" : ""}`}>
    <TeamLogo abbreviation={team.abbreviation} size={52} />
    <span className={`text-[22px] font-semibold ${won ? "text-ink" : "text-ink-soft"}`}>{team.name}</span>
  </div>
)

const GoalieCard = ({ team, align }: { team: TeamSide; align: "left" | "right" }) => (
  <section aria-label={`${team.name} goaltending`} className="flex flex-col gap-4 rounded-2xl border border-line bg-card p-5">
    {team.goalies.length === 0 && <p className="text-muted">No goalie data for {team.name}.</p>}
    {team.goalies.map((goalie) => (
      <GoalieRow key={goalie.goalieId} goalie={goalie} team={team} reverse={align === "right"} />
    ))}
  </section>
)

const GoalieRow = ({ goalie, team, reverse }: { goalie: GoalieLine; team: TeamSide; reverse: boolean }) => {
  const decision = decisionLabel(goalie.decision)
  return (
    <div className={`flex items-center gap-4 ${reverse ? "flex-row-reverse text-right" : ""}`}>
      <GoalieAvatar name={goalie.name} src={headshotUrl(goalie, team.abbreviation)} size={76} />
      <div className="flex min-w-0 flex-1 flex-col gap-1">
        <span className="text-[13px] font-medium text-muted">{team.name}{goalie.starter ? "" : " · relief"}</span>
        <span className="text-[22px] font-bold tracking-tight">{goalie.name ?? "Unknown goalie"}</span>
        <span className="text-sm text-ink-soft">
          {goalie.saves ?? 0} saves on {goalie.shotsAgainst ?? 0} shots · {goalie.goalsAgainst ?? 0} GA
        </span>
      </div>
      <div className="flex flex-col items-center gap-1.5">
        <span className="font-mono text-3xl font-semibold">{formatPct(savePct(goalie.saves, goalie.shotsAgainst))}</span>
        {decision && (
          <span className={`rounded-full px-2.5 py-0.5 text-xs font-bold tracking-wider ${
            decision === "W" ? "bg-cocoa text-white" : "bg-sand text-cocoa"
          }`}>
            {decision}
          </span>
        )}
      </div>
    </div>
  )
}
