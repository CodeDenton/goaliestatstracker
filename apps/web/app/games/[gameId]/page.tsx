import type { Metadata } from "next"
import Breadcrumbs from "@/components/Breadcrumbs"
import { notFound } from "next/navigation"
import ExpectedGoals from "@/components/games/ExpectedGoals"
import GoalieRow from "@/components/games/GoalieRow"
import LiveRefresher, { LIVE_REFRESH_MS, PRE_GAME_REFRESH_MS } from "@/components/games/LiveRefresher"
import ShotMap from "@/components/games/ShotMap"
import StartTime from "@/components/games/StartTime"
import TeamGoalies from "@/components/games/TeamGoalies"
import TeamLogo from "@/components/games/TeamLogo"
import XgTimeline from "@/components/games/XgTimeline"
import { HIGH_DANGER_XG, formatXg } from "@/lib/danger"
import { fetchGame, finalLabel, formatDay, periodLabel, type GameDetail, type GoalieLine, type Shot, type TeamSide } from "@/lib/games"
import { fetchGoalies, type GoalieStats } from "@/lib/goalies"
import {
  fetchLiveGame, firstShotFaced, liveClock, gameSeconds, hasStarted, highDanger, isInProgress, saveOfGame, type LiveGame, type LiveState,
} from "@/lib/live"
import { preview } from "@/lib/site"

type Props = { params: Promise<{ gameId: string }> }

// No games are built ahead of time: each is rendered on its first visit, then served from cache.
export async function generateStaticParams() {
  return []
}

// How long a rendered game stays cached. It has to be declared here: a page first rendered on a visit doesn't
// pass its data requests' lifetimes on to Vercel's cache, which then keeps the page forever, so a live game
// froze at whatever moment it was first opened. 20 seconds matches the live data (lib/live.ts); a stored
// game re-renders from its hourly-cached data, so the extra renders are cheap.
export const revalidate = 20

// A stored game once the nightly import has it; until then, straight from the NHL's live feed.
const load = async (gameId: string): Promise<GameDetail | LiveGame | null> =>
  (await fetchGame(gameId)) ?? (await fetchLiveGame(gameId))

const liveOf = (detail: GameDetail | LiveGame): LiveState | null => ("live" in detail ? detail.live : null)

export async function generateMetadata({ params }: Props): Promise<Metadata> {
  const detail = await load((await params).gameId)
  if (!detail) return preview("Game not found · CreaseVision")
  const { away, home } = detail.game
  const live = liveOf(detail)
  if (live && !hasStarted(live.gameState)) {
    return preview(`${away.abbreviation} at ${home.abbreviation} · CreaseVision`, `Both teams' goalies before ${away.abbreviation} at ${home.abbreviation}.`)
  }
  const tag = live && isInProgress(live.gameState) ? " (live)" : ""
  return preview(
    `${away.abbreviation} ${away.score}–${home.score} ${home.abbreviation}${tag} · CreaseVision`,
    `Both goalies' shot maps and expected goals from ${away.abbreviation} at ${home.abbreviation}.`,
  )
}

export default async function GamePage({ params }: Props) {
  const detail = await load((await params).gameId)
  if (!detail) notFound()
  const { game, shots } = detail
  const { away, home } = game
  const live = liveOf(detail)
  const started = !live || hasStarted(live.gameState)
  const playing = live != null && isInProgress(live.gameState)
  const day = game.gameDate ? formatDay(game.gameDate) : "Today"

  return (
    <main className="mx-auto flex max-w-6xl flex-col gap-7 px-6 pt-7 pb-20 font-sans">
      <LiveRefresher every={playing ? LIVE_REFRESH_MS : !started ? PRE_GAME_REFRESH_MS : null} />
      <Breadcrumbs trail={[{ href: "/games", label: "Games" }, { label: `${away.abbreviation} at ${home.abbreviation} · ${day}` }]} />

      {started ? <Scoreboard detail={detail} live={live} day={day} /> : <Upcoming away={away} home={home} live={live!} day={day} />}

      {started ? (
        <Played shots={shots} away={away} home={home} live={live} />
      ) : (
        <PreGame away={away} home={home} />
      )}
    </main>
  )
}

const Scoreboard = ({ detail, live, day }: { detail: GameDetail; live: LiveState | null; day: string }) => {
  const { game } = detail
  const { away, home } = game
  const playing = live != null && isInProgress(live.gameState)
  const awayAhead = (away.score ?? 0) > (home.score ?? 0)
  const homeAhead = (home.score ?? 0) > (away.score ?? 0)
  return (
    <section aria-label={playing ? "Live score" : "Final score"} className="animate-rise flex flex-col items-center gap-2.5">
      <div className="flex flex-wrap items-center justify-center gap-7">
        <TeamHeading team={away} strong={!homeAhead} reverse />
        <div className="flex items-center gap-4 font-mono text-5xl font-semibold tracking-tight">
          <span className={homeAhead ? "text-faint" : "text-ink"}>{away.score}</span>
          <span className="text-4xl text-line-strong">–</span>
          <span className={awayAhead ? "text-faint" : "text-ink"}>{home.score}</span>
        </div>
        <TeamHeading team={home} strong={!awayAhead} />
      </div>
      {playing ? (
        <p className="flex items-center gap-2.5 text-[15px] text-muted">
          <span className="inline-flex items-center gap-1.5 rounded-full bg-cocoa px-2.5 py-0.5 text-xs font-bold tracking-wider text-white">
            <span aria-hidden="true" className="h-1.5 w-1.5 animate-pulse rounded-full bg-white" />LIVE
          </span>
          <span className="font-medium text-ink-soft">{liveClock(live)}</span>
          <span>· Updates automatically</span>
        </p>
      ) : (
        <p className="text-[15px] text-muted">{finalLabel(game.lastPeriodType)} · {day}</p>
      )}
      <ExpectedGoals away={away} home={home} />
    </section>
  )
}

const Upcoming = ({ away, home, live, day }: { away: TeamSide; home: TeamSide; live: LiveState; day: string }) => (
  <section aria-label="Upcoming game" className="animate-rise flex flex-col items-center gap-2.5">
    <div className="flex flex-wrap items-center justify-center gap-7">
      <TeamHeading team={away} strong reverse />
      <span className="text-2xl font-medium text-faint">at</span>
      <TeamHeading team={home} strong />
    </div>
    <p className="text-[15px] text-muted">
      {live.startTimeUtc ? <>Starts <StartTime iso={live.startTimeUtc} /></> : "Start time to be announced"} · {day}
    </p>
  </section>
)

// Season figures for each listed goalie. Without them the cards still show who the goalies are.
const seasonStats = async (): Promise<Map<number, GoalieStats>> => {
  try {
    return new Map((await fetchGoalies()).map((g) => [g.player.id, g]))
  } catch (error) {
    console.error("Season goalie stats failed for a pre-game page", error)
    return new Map()
  }
}

const PreGame = async ({ away, home }: { away: TeamSide; home: TeamSide }) => {
  const stats = await seasonStats()
  return (
    <>
      <div className="grid grid-cols-1 gap-5 md:grid-cols-2">
        <TeamGoalies team={away} stats={stats} />
        <TeamGoalies team={home} stats={stats} reverse />
      </div>
      <p className="text-center text-sm text-muted">
        Starters are confirmed at puck drop. This page goes live then, with every shot and both goalies&apos; expected goals.
      </p>
    </>
  )
}

const Played = ({ shots, away, home, live }: { shots: Shot[]; away: TeamSide; home: TeamSide; live: LiveState | null }) => {
  const best = saveOfGame(shots)
  const playing = live != null && isInProgress(live.gameState)
  const now = playing ? liveSeconds(live) : null
  const hasTimes = shots.some((s) => s.period != null)
  return (
    <>
      <div className="grid grid-cols-1 gap-5 md:grid-cols-2">
        <GoalieCard team={away} shots={shots} />
        <GoalieCard team={home} shots={shots} reverse />
      </div>

      {best && <SaveOfTheGame shot={best} goalies={[...away.goalies, ...home.goalies]} />}

      {hasTimes && <XgTimeline shots={shots} away={away} home={home} nowSeconds={now} />}

      {shots.length > 0 ? (
        <ShotMap shots={shots} away={away} home={home} highlightEventId={best?.eventId ?? null} />
      ) : (
        <p className="rounded-2xl border border-line bg-card p-6 text-muted">
          {playing ? "No shots on goal yet." : "Shot locations for this game aren't available yet."}
        </p>
      )}
    </>
  )
}

// The live clock counts down; the chart counts up from puck drop. Regular-season overtime is 5 minutes.
const liveSeconds = (live: LiveState) => {
  if (live.period == null) return null
  const length = live.period >= 4 ? 300 : 1200
  const left = live.inIntermission ? 0 : gameSeconds(1, live.clock)
  if (left == null) return null
  return gameSeconds(live.period, "00:00")! + (length - left)
}

const SaveOfTheGame = ({ shot, goalies }: { shot: Shot; goalies: GoalieLine[] }) => {
  const goalie = goalies.find((g) => g.goalieId === shot.goalieId)?.name ?? "The goalie"
  return (
    <section aria-label="Save of the game" className="flex flex-wrap items-baseline gap-x-3 gap-y-1 rounded-2xl border border-line bg-card px-[22px] py-4">
      <h2 className="text-xs font-semibold uppercase tracking-[0.08em] text-muted">Save of the game</h2>
      <p className="text-[15px] text-ink-soft">
        <span className="font-semibold text-ink">{goalie}</span> stopped {shot.shooter ?? "a shot"}
        {" "}from {shot.distanceFeet} ft, a {formatXg(shot.xg)} chance
        {shot.period != null && `, ${periodLabel(shot.period)} ${shot.timeInPeriod ?? ""}`.trimEnd()}. It&apos;s ringed on the shot map.
      </p>
    </section>
  )
}

const goalieDetails = (goalie: GoalieLine, shots: Shot[]) => {
  const lines: string[] = []
  const danger = highDanger(shots, goalie.goalieId, HIGH_DANGER_XG)
  if (danger.shots > 0) lines.push(`High danger: ${danger.saves} of ${danger.shots} saved`)
  if (!goalie.starter) {
    const first = firstShotFaced(shots, goalie.goalieId)
    if (first?.period != null) lines.push(`First shot faced: ${periodLabel(first.period)} ${first.timeInPeriod ?? ""}`.trimEnd())
  }
  return lines
}

const TeamHeading = ({ team, strong, reverse = false }: { team: TeamSide; strong: boolean; reverse?: boolean }) => (
  <div className={`flex items-center gap-3.5 ${reverse ? "flex-row-reverse" : ""}`}>
    <TeamLogo abbreviation={team.abbreviation} size={52} />
    <span className={`text-[22px] font-semibold ${strong ? "text-ink" : "text-ink-soft"}`}>{team.name}</span>
  </div>
)

const GoalieCard = ({ team, shots, reverse = false }: { team: TeamSide; shots: Shot[]; reverse?: boolean }) => (
  <section aria-label={`${team.name} goaltending`} className="flex flex-col gap-4 rounded-2xl border border-line bg-card p-5">
    {team.goalies.length === 0 && <p className="text-muted">No goalie data for {team.name}.</p>}
    {team.goalies.map((goalie) => (
      <GoalieRow key={goalie.goalieId} goalie={goalie} team={team} reverse={reverse} details={goalieDetails(goalie, shots)} />
    ))}
  </section>
)
