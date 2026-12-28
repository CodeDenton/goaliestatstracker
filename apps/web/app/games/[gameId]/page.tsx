import type { Metadata } from "next"
import Breadcrumbs from "@/components/Breadcrumbs"
import { notFound } from "next/navigation"
import ExpectedGoals from "@/components/games/ExpectedGoals"
import GoalieRow from "@/components/games/GoalieRow"
import ShotMap from "@/components/games/ShotMap"
import TeamLogo from "@/components/games/TeamLogo"
import { fetchGame, finalLabel, formatDay, type TeamSide } from "@/lib/games"
import { preview } from "@/lib/site"

type Props = { params: Promise<{ gameId: string }> }

// No games are built ahead of time: each is rendered on its first visit, then served from cache.
export async function generateStaticParams() {
  return []
}

export async function generateMetadata({ params }: Props): Promise<Metadata> {
  const detail = await fetchGame((await params).gameId)
  if (!detail) return { title: "Game not found · CreaseVision" }
  const { away, home } = detail.game
  return preview(
    `${away.abbreviation} ${away.score}–${home.score} ${home.abbreviation} · CreaseVision`,
    `Both goalies' shot maps and expected goals from ${away.abbreviation} at ${home.abbreviation}.`,
  )
}

export default async function GamePage({ params }: Props) {
  const detail = await fetchGame((await params).gameId)
  if (!detail) notFound()
  const { game } = detail
  const { away, home } = game
  const awayWon = (away.score ?? 0) > (home.score ?? 0)

  return (
    <main className="mx-auto flex max-w-6xl flex-col gap-7 px-6 pt-7 pb-20 font-sans">
      <Breadcrumbs trail={[{ href: "/games", label: "Games" }, { label: `${away.abbreviation} at ${home.abbreviation} · ${formatDay(game.gameDate)}` }]} />

      <section aria-label="Final score" className="animate-rise flex flex-col items-center gap-2.5">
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
          {finalLabel(game.lastPeriodType)} · {formatDay(game.gameDate)}
        </p>
        <ExpectedGoals away={away} home={home} />
      </section>

      <div className="grid grid-cols-1 gap-5 md:grid-cols-2">
        <GoalieCard team={away} />
        <GoalieCard team={home} reverse />
      </div>

      {detail.shots.length > 0 ? (
        <ShotMap shots={detail.shots} away={away} home={home} />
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

const GoalieCard = ({ team, reverse = false }: { team: TeamSide; reverse?: boolean }) => (
  <section aria-label={`${team.name} goaltending`} className="flex flex-col gap-4 rounded-2xl border border-line bg-card p-5">
    {team.goalies.length === 0 && <p className="text-muted">No goalie data for {team.name}.</p>}
    {team.goalies.map((goalie) => (
      <GoalieRow key={goalie.goalieId} goalie={goalie} team={team} reverse={reverse} />
    ))}
  </section>
)
