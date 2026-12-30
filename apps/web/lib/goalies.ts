// Types and helpers for the goalie pages. Shapes match GoalieDTO and GoalieGameLogService in the API.

import type { GameGsax } from "@/components/GsaxTrend"

// Below this many shots faced, save percentage and GSAx are mostly luck.
export const MIN_SHOTS = 150

export type LocationCode = "all" | "high" | "mid" | "long"

export type LocationSummary = {
  locationCode: LocationCode
  goalsAgainst: number
  saves: number
  savePctg: number
  savePctgLeagueAvg: number
  savePctgPercentile: number
}

export type ZoneDetail = { area: string; saves: number; savePctg: number; savePctgPercentile: number }

export type GoalieStats = {
  player: {
    id: number
    firstName: { default: string }
    lastName: { default: string }
    headshot: string | null
    sweaterNumber: number | null
    team: { abbrev: string | null; commonName: { default: string | null }; teamLogo?: { light: string | null; dark: string | null } }
    gamesPlayed: number | null
    wins: number | null
    losses: number | null
    overtimeLosses: number | null
    savePctg: number | null
    goalsAgainstAvg: number | null
  }
  shotLocationSummary: LocationSummary[]
  shotLocationDetails: ZoneDetail[]
  gsax: {
    shots: number
    expectedGoalsAgainst: number
    goalsAgainst: number
    gsax: number
    gsaxPer60: number | null
    games: (GameGsax & { expectedGoalsAgainst: number })[]
  } | null
  /** Absent from older API responses; null until the goalie has a stored shot. */
  reboundControl?: ReboundControl | null
}

/**
 * Freezes and rebounds per 100 saves against the league on the same shots (ReboundControlService in the API).
 * The rates are null until a save has an outcome; the ranks are null under `minSaves` saves.
 */
export type ReboundControl = {
  saves: number
  freezes: number
  rebounds: number
  freezesPer100: number | null
  expectedFreezesPer100: number | null
  reboundsPer100: number | null
  expectedReboundsPer100: number | null
  /** Expected rebounds minus actual, from exact counts. */
  reboundsPrevented: number | null
  goalsSaved: number | null
  freezeRank: number | null
  reboundRank: number | null
  rankedGoalies: number
  minSaves: number
  firstShots: number
  firstShotGoals: number
}

/** A signed number that never reads "+0.0": the sign comes from the rounded value. */
export const signed = (v: number, places = 1) => {
  const text = Math.abs(v).toFixed(places)
  return Number(text) === 0 ? text : `${v > 0 ? "+" : "−"}${text}`
}

/** Freezes above expected per 100 saves: positive means more than the league would on the same shots. */
export const freezesAbove = (r: ReboundControl | null | undefined) =>
  r?.freezesPer100 == null || r.expectedFreezesPer100 == null ? null : r.freezesPer100 - r.expectedFreezesPer100

/** Rebounds allowed below expected per 100 saves: positive means fewer second chances than the league allows. */
export const reboundsPrevented = (r: ReboundControl | null | undefined) =>
  r?.reboundsPer100 == null || r.expectedReboundsPer100 == null ? null : r.expectedReboundsPer100 - r.reboundsPer100

export type GameLogRow = {
  gameId: number
  gameDate: string
  team: string | null
  opponent: string | null
  teamScore: number | null
  opponentScore: number | null
  decision: string | null
  starter: boolean | null
  timeOnIceSeconds: number | null
  shotsAgainst: number | null
  saves: number | null
  goalsAgainst: number | null
  savePctg: number | null
}

const api = (path: string) => `${process.env.NEXT_PUBLIC_API_URL}${path}`
const HOURLY = { next: { revalidate: 3600 } }

/** Every goalie this season: the page needs them all to rank one against the league. */
export async function fetchGoalies(): Promise<GoalieStats[]> {
  const res = await fetch(api("/api/goalies"), HOURLY)
  if (!res.ok) throw new Error(`Goalies API failed with ${res.status}`)
  return res.json()
}

/** The goalie's games, newest first; dressed-as-backup games with no ice time are left out. */
export async function fetchGameLog(goalieId: number): Promise<GameLogRow[]> {
  const res = await fetch(api(`/api/goalies/${goalieId}/games?size=100`), HOURLY)
  if (!res.ok) throw new Error(`Game log API failed with ${res.status}`)
  const page: { rows: GameLogRow[] } = await res.json()
  return page.rows.filter((row) => (row.timeOnIceSeconds ?? 0) > 0)
}

// The NHL sends these rows in no fixed order, so look each one up by its code.
export const locationSummary = (goalie: GoalieStats, code: LocationCode) =>
  goalie.shotLocationSummary?.find((row) => row.locationCode === code)

export const shotsFaced = (goalie: GoalieStats) => {
  const all = locationSummary(goalie, "all")
  return (all?.goalsAgainst ?? 0) + (all?.saves ?? 0)
}

/** 1-based rank among qualified goalies, best first, or null if this goalie isn't qualified. */
export function leagueRank(goalies: GoalieStats[], goalieId: number, value: (g: GoalieStats) => number | null | undefined) {
  const ranked = goalies
    .filter((g) => shotsFaced(g) >= MIN_SHOTS && value(g) != null)
    .sort((a, b) => (value(b) as number) - (value(a) as number))
  const index = ranked.findIndex((g) => g.player.id === goalieId)
  return index < 0 ? null : { rank: index + 1, of: ranked.length }
}

export const RECENT_GAMES = 10

/** GSAx over the goalie's most recent games. `gsax.games` arrives oldest first, so the last entries are the newest. */
export function recentGsax(goalie: GoalieStats, count = RECENT_GAMES) {
  const games = (goalie.gsax?.games ?? []).slice(-count)
  return { games: games.length, total: games.reduce((sum, game) => sum + game.gsax, 0) }
}

export const ordinal = (n: number) => {
  const suffixes = ["th", "st", "nd", "rd"]
  const v = n % 100
  return n + (suffixes[(v - 20) % 10] || suffixes[v] || suffixes[0])
}

export const svColor = (v: number) =>
  v >= 0.94 ? "#047857"
  : v >= 0.91 ? "#4d7c0f"
  : v >= 0.89 ? "#b45309"
  : v >= 0.86 ? "#c2410c"
  : "#b91c1c"

// Diverging by league percentile: orange below average, teal above, grey in the middle.
// Teal rather than green keeps the two arms apart for red-green colorblind readers.
export const DIVERGING = [
  { max: 0.15, fill: "#b4441c", ink: "#ffffff" },
  { max: 0.3, fill: "#e07b45", ink: "#2a211c" },
  { max: 0.42, fill: "#f3c09c", ink: "#2a211c" },
  { max: 0.58, fill: "#e9e4de", ink: "#2a211c" },
  { max: 0.7, fill: "#a9d6cb", ink: "#2a211c" },
  { max: 0.85, fill: "#4aa392", ink: "#2a211c" },
  { max: Infinity, fill: "#0f6b5c", ink: "#ffffff" },
]
/** The diverging color for a 0–1 league percentile or rank share. */
export const divergingFill = (share: number) => (DIVERGING.find((s) => share < s.max) ?? DIVERGING[DIVERGING.length - 1]).fill

export const formatToi = (seconds: number | null) =>
  seconds == null ? "—" : `${Math.floor(seconds / 60)}:${String(seconds % 60).padStart(2, "0")}`

export const formatShortDay = (isoDate: string) =>
  new Date(`${isoDate}T12:00:00Z`).toLocaleDateString("en-US", { month: "short", day: "numeric", timeZone: "UTC" })

export type GoalieBio = {
  heightInInches: number | null
  weightInPounds: number | null
  birthDate: string | null
  birthCity: { default: string } | null
  birthStateProvince?: { default: string } | null
  birthCountry: string | null
  shootsCatches: string | null
  heroImage: string | null
  draftDetails?: { year: number; teamAbbrev: string; round: number; pickInRound: number; overallPick: number } | null
  featuredStats?: { regularSeason?: { subSeason?: { shutouts?: number } } }
  careerTotals?: {
    regularSeason?: { gamesPlayed: number; wins: number; savePctg: number; goalsAgainstAvg: number; shutouts: number }
  }
}

/**
 * Biography, draft and NHL career totals, straight from NHL's player page. It changes rarely, so
 * it is cached for a day. The page still renders without it if NHL is down.
 */
export async function fetchBio(goalieId: number): Promise<GoalieBio | null> {
  try {
    const res = await fetch(`https://api-web.nhle.com/v1/player/${goalieId}/landing`, { next: { revalidate: 86400 } })
    return res.ok ? await res.json() : null
  } catch {
    return null
  }
}

export const formatHeight = (inches: number | null) => (inches == null ? null : `${Math.floor(inches / 12)}′${inches % 12}″`)

export const ageOn = (birthDate: string | null, today = new Date()) => {
  if (!birthDate) return null
  const born = new Date(`${birthDate}T12:00:00Z`)
  const hadBirthday = today.getUTCMonth() > born.getUTCMonth()
    || (today.getUTCMonth() === born.getUTCMonth() && today.getUTCDate() >= born.getUTCDate())
  return today.getUTCFullYear() - born.getUTCFullYear() - (hadBirthday ? 0 : 1)
}
