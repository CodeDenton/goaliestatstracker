// Games that aren't stored yet (upcoming, live, or finished since the nightly import), read through the
// API's /api/live endpoints. Shapes match LiveGameService in the API; a live game has the same shape as a
// stored one plus where it stands.

import { NHL_TEAMS, periodLabel, type GameDetail, type GameSummary, type GoalieLine, type Shot, type TeamSide } from "./games"

export type LiveState = {
  gameState: string | null
  /** Null before puck drop. 4 is overtime. */
  period: number | null
  periodType: string | null
  /** Time left in the period, "mm:ss"; null before puck drop. */
  clock: string | null
  inIntermission: boolean
  startTimeUtc: string | null
}

export type LiveGame = GameDetail & { live: LiveState }
export type TodayGame = { game: GameSummary; live: LiveState }
export type Today = { date: string; games: TodayGame[] }

const api = (path: string) => `${process.env.NEXT_PUBLIC_API_URL}${path}`
// The NHL's feed changes about every 20 seconds, so a fresher copy would show nothing new.
const LIVE = { next: { revalidate: 20 } }

// The NHL's live feed names teams by nickname ("Kings"); stored games use the full name, so live games do too.
const fullName = (team: TeamSide): TeamSide =>
  ({ ...team, name: NHL_TEAMS.find((t) => t.abbreviation === team.abbreviation)?.name ?? team.name })
export const withFullNames = (game: GameSummary): GameSummary => ({ ...game, away: fullName(game.away), home: fullName(game.home) })

/**
 * Null when the NHL has no such game or it isn't a regular-season game. Never cached here: the game page
 * refreshes every 30 seconds and should show what the API has now. The API keeps each NHL answer for 15
 * seconds, so viewers don't add load on the NHL.
 */
export async function fetchLiveGame(gameId: string): Promise<LiveGame | null> {
  const res = await fetch(api(`/api/live/games/${encodeURIComponent(gameId)}`), { cache: "no-store" })
  if (res.status === 404 || res.status === 400) return null
  if (!res.ok) throw new Error(`Live game API failed with ${res.status}`)
  const live: LiveGame = await res.json()
  return { ...live, game: withFullNames(live.game) }
}

// Today's games are extras on pages that work without them, so a slow answer is dropped rather than waited for.
const TODAY_TIMEOUT_MS = 3000

export async function fetchToday(): Promise<Today> {
  const res = await fetch(api("/api/live/today"), { ...LIVE, signal: AbortSignal.timeout(TODAY_TIMEOUT_MS) })
  if (!res.ok) throw new Error(`Today API failed with ${res.status}`)
  const today: Today = await res.json()
  return { ...today, games: today.games.map(({ game, live }) => ({ game: withFullNames(game), live })) }
}

/** Today's games, or null when the live API fails or is slow: the sections that use it just stay hidden. */
export async function fetchTodayOrNull(): Promise<Today | null> {
  try {
    return await fetchToday()
  } catch (error) {
    console.error("Today's games failed", error)
    return null
  }
}

const NOT_STARTED = new Set(["FUT", "PRE"])
const IN_PROGRESS = new Set(["LIVE", "CRIT"])

export const hasStarted = (state: string | null) => state != null && !NOT_STARTED.has(state)
/** Being played now, so worth refreshing. OVER (ended, result not yet official) counts as finished. */
export const isInProgress = (state: string | null) => state != null && IN_PROGRESS.has(state)

/** Where a live game stands: "2nd · 08:14", "2nd intermission", "Shootout". */
export function liveClock(live: LiveState): string {
  const period = live.periodType === "SO" ? "Shootout" : periodLabel(live.period)
  if (live.inIntermission) return `${period} intermission`
  return live.clock ? `${period} · ${live.clock}` : period
}

/** The goalie having the best night so far: the highest live GSAx in the game. Null until a shot is scored. */
export function bestLiveGoalie(game: GameSummary): { goalie: GoalieLine; team: TeamSide } | null {
  let best: { goalie: GoalieLine; team: TeamSide } | null = null
  for (const team of [game.away, game.home]) {
    for (const goalie of team.goalies) {
      if (goalie.gsax == null) continue
      if (!best || goalie.gsax > best.goalie.gsax!) best = { goalie, team }
    }
  }
  return best
}

/**
 * The cards for Tonight. A finished game the nightly import has already stored shows its stored card, which
 * has the goalies; the live feed leaves them off finished games. `live` is null for those.
 */
export function tonightCards(games: TodayGame[], stored: GameSummary[]): { game: GameSummary; live: LiveState | null }[] {
  const byId = new Map(stored.map((g) => [g.gameId, g]))
  return games.map(({ game, live }) => {
    const finished = hasStarted(live.gameState) && !isInProgress(live.gameState)
    const kept = finished ? byId.get(game.gameId) : undefined
    return kept ? { game: kept, live: null } : { game, live }
  })
}

const REGULATION_PERIOD = 20 * 60

/** Seconds since puck drop: "08:14" into the 2nd is 1694. Null without a period or time. */
export function gameSeconds(period: number | null, timeInPeriod: string | null): number | null {
  const match = timeInPeriod?.match(/^(\d+):(\d{2})$/)
  if (period == null || !match) return null
  return (period - 1) * REGULATION_PERIOD + Number(match[1]) * 60 + Number(match[2])
}

/**
 * Shots in the order they happened. Stored shots come in the NHL's event order, which a play fixed after the
 * fact can break. Shots without a time keep their place at the end.
 */
export function inGameOrder(shots: Shot[]): Shot[] {
  const at = (s: Shot) => gameSeconds(s.period, s.timeInPeriod) ?? Number.POSITIVE_INFINITY
  return [...shots].sort((a, b) => at(a) - at(b))
}

export type TimelinePoint = { seconds: number; away: number; home: number; goal: "away" | "home" | null }

/**
 * Each team's expected goals added up shot by shot, in game order. A team's xG is what the other team's
 * goalies faced. Unscored shots add nothing but goals still show. `scale` brings each team's raw total in
 * line with the season-scaled figures in the header, so the lines end where the header says.
 */
export function xgTimeline(shots: Shot[], awayGoalieIds: Set<number>, scale = { away: 1, home: 1 }): TimelinePoint[] {
  const points: TimelinePoint[] = [{ seconds: 0, away: 0, home: 0, goal: null }]
  let away = 0
  let home = 0
  for (const shot of inGameOrder(shots)) {
    const seconds = gameSeconds(shot.period, shot.timeInPeriod)
    if (seconds == null) continue
    // A shot on the away goalie was taken by the home team.
    const shooter = awayGoalieIds.has(shot.goalieId) ? "home" : "away"
    const xg = shot.xg ?? 0
    if (shooter === "away") away += xg * scale.away
    else home += xg * scale.home
    points.push({ seconds, away, home, goal: shot.goal ? shooter : null })
  }
  return points
}

/** Season-scaled xG over raw xG for the shots a team's goalies faced; 1 when either is missing. */
export function scaleFor(goalies: GoalieLine[], shots: Shot[]): number {
  const ids = new Set(goalies.map((g) => g.goalieId))
  const raw = shots.filter((s) => ids.has(s.goalieId)).reduce((sum, s) => sum + (s.xg ?? 0), 0)
  const scaled = goalies.reduce((sum, g) => sum + (g.expectedGoalsAgainst ?? 0), 0)
  return raw > 0 && scaled > 0 ? scaled / raw : 1
}

/** The hardest shot anyone stopped: the save with the highest xG. Null with no scored saves. */
export function saveOfGame(shots: Shot[]): Shot | null {
  let best: Shot | null = null
  for (const shot of shots) {
    if (shot.goal || shot.xg == null) continue
    if (!best || shot.xg > best.xg!) best = shot
  }
  return best
}

/** High-danger shots this goalie faced and how many he stopped. */
export function highDanger(shots: Shot[], goalieId: number, threshold: number) {
  const faced = shots.filter((s) => s.goalieId === goalieId && s.xg != null && s.xg >= threshold)
  return { shots: faced.length, saves: faced.filter((s) => !s.goal).length }
}

/** The first shot a goalie faced: for a relief goalie, roughly when he came in. */
export const firstShotFaced = (shots: Shot[], goalieId: number) =>
  inGameOrder(shots).find((s) => s.goalieId === goalieId) ?? null
