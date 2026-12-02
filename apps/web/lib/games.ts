// Types and helpers for the Games pages. Shapes match GameService in the API.

export const SEASON = process.env.NEXT_PUBLIC_NHL_SEASON ?? "20262027"
export const PAGE_SIZE = 30

export type GoalieLine = {
  goalieId: number
  name: string | null
  headshot: string | null
  starter: boolean
  decision: string | null
  shotsAgainst: number | null
  saves: number | null
  goalsAgainst: number | null
  savePctg: number | null
}

export type TeamSide = {
  abbreviation: string | null
  name: string | null
  score: number | null
  goalies: GoalieLine[]
}

export type GameSummary = {
  gameId: number
  gameDate: string
  gameState: string | null
  lastPeriodType: string | null
  away: TeamSide
  home: TeamSide
}

export type GamesPage = { season: string; page: number; size: number; total: number; rows: GameSummary[] }

/** x and y are NHL rink feet (nets at x = ±89); attackedNetX is the net the shot was aimed at. */
export type Shot = {
  goalieId: number
  x: number
  y: number
  attackedNetX: number | null
  goal: boolean
  shooter: string | null
  shotType: string | null
  period: number | null
  timeInPeriod: string | null
}

export type GameDetail = { game: GameSummary; shots: Shot[] }

const api = (path: string) => `${process.env.NEXT_PUBLIC_API_URL}${path}`

// Finished games don't change, and new ones arrive once a night, so an hour of caching is plenty.
export async function fetchGames(page: number, team?: string): Promise<GamesPage> {
  const params = new URLSearchParams({ season: SEASON, page: String(page), size: String(PAGE_SIZE) })
  if (team) params.set("team", team)
  const res = await fetch(api(`/api/games?${params}`), { next: { revalidate: 3600 } })
  if (!res.ok) throw new Error(`Games API failed with ${res.status}`)
  return res.json()
}

export async function fetchGame(gameId: string): Promise<GameDetail | null> {
  const res = await fetch(api(`/api/games/${encodeURIComponent(gameId)}`), { next: { revalidate: 3600 } })
  if (res.status === 404 || res.status === 400) return null
  if (!res.ok) throw new Error(`Game API failed with ${res.status}`)
  return res.json()
}

export const NHL_TEAMS: { abbreviation: string; name: string }[] = [
  ["ANA", "Anaheim Ducks"], ["BOS", "Boston Bruins"], ["BUF", "Buffalo Sabres"], ["CAR", "Carolina Hurricanes"],
  ["CBJ", "Columbus Blue Jackets"], ["CGY", "Calgary Flames"], ["CHI", "Chicago Blackhawks"], ["COL", "Colorado Avalanche"],
  ["DAL", "Dallas Stars"], ["DET", "Detroit Red Wings"], ["EDM", "Edmonton Oilers"], ["FLA", "Florida Panthers"],
  ["LAK", "Los Angeles Kings"], ["MIN", "Minnesota Wild"], ["MTL", "Montréal Canadiens"], ["NJD", "New Jersey Devils"],
  ["NSH", "Nashville Predators"], ["NYI", "New York Islanders"], ["NYR", "New York Rangers"], ["OTT", "Ottawa Senators"],
  ["PHI", "Philadelphia Flyers"], ["PIT", "Pittsburgh Penguins"], ["SEA", "Seattle Kraken"], ["SJS", "San Jose Sharks"],
  ["STL", "St. Louis Blues"], ["TBL", "Tampa Bay Lightning"], ["TOR", "Toronto Maple Leafs"], ["UTA", "Utah Mammoth"],
  ["VAN", "Vancouver Canucks"], ["VGK", "Vegas Golden Knights"], ["WPG", "Winnipeg Jets"], ["WSH", "Washington Capitals"],
].map(([abbreviation, name]) => ({ abbreviation, name }))

export const teamLogo = (abbreviation: string | null) =>
  abbreviation ? `https://assets.nhle.com/logos/nhl/svg/${abbreviation}_light.svg` : null

/** The API's headshot, or the NHL's standard headshot URL for that goalie, team and season. */
export const headshotUrl = (goalie: GoalieLine, team: string | null) =>
  goalie.headshot ?? (team ? `https://assets.nhle.com/mugs/nhl/${SEASON}/${team}/${goalie.goalieId}.png` : null)

export const initials = (name: string | null) =>
  (name ?? "?").split(" ").filter(Boolean).map((part) => part[0]).slice(0, 2).join("").toUpperCase()

export const finalLabel = (lastPeriodType: string | null) =>
  lastPeriodType === "OT" ? "Final · OT" : lastPeriodType === "SO" ? "Final · SO" : "Final"

// The NHL reports an overtime or shootout loss as "O".
export const decisionLabel = (decision: string | null) =>
  decision === "W" ? "W" : decision === "L" ? "L" : decision === "O" ? "OTL" : null

export const periodLabel = (period: number | null) =>
  period == null ? "" : period <= 3 ? ["1st", "2nd", "3rd"][period - 1] : period === 4 ? "OT" : `${period - 3}OT`

export const savePct = (saves: number | null, shots: number | null) =>
  shots ? (saves ?? 0) / shots : null

export const formatPct = (value: number | null) =>
  value == null ? "—" : value >= 1 ? "1.000" : value.toFixed(3).replace(/^0/, "")

export const formatDay = (isoDate: string) =>
  new Date(`${isoDate}T12:00:00Z`).toLocaleDateString("en-US", {
    weekday: "long", month: "long", day: "numeric", timeZone: "UTC",
  })

/** Zone bands, measured from the net the shot was aimed at. Mirrors ShotZone.java in the API. */
export const ZONES = [
  { code: "INNER_SLOT", label: "Inner slot", maxFeet: 20 },
  { code: "SLOT", label: "Slot", maxFeet: 40 },
  { code: "PERIMETER", label: "Perimeter", maxFeet: Infinity },
] as const

export const shotDistance = (shot: Shot) => {
  const netX = shot.attackedNetX ?? (shot.x >= 0 ? 89 : -89)
  return Math.hypot(netX - shot.x, shot.y)
}

export const zoneOf = (shot: Shot) => ZONES.find((zone) => shotDistance(shot) <= zone.maxFeet)!.code
