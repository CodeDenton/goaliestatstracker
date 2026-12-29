// Builders for the game types in tests, so a new field means one edit here.
import type { GameSummary, GoalieLine, Shot, TeamSide } from "./games"
import type { LiveState } from "./live"

export const goalieLine = (overrides: Partial<GoalieLine> = {}): GoalieLine => ({
  goalieId: 1, name: null, headshot: null, starter: true, decision: null, shotsAgainst: null, saves: null,
  goalsAgainst: null, savePctg: null, expectedGoalsAgainst: null, gsax: null, ...overrides,
})

export const teamSide = (overrides: Partial<TeamSide> = {}): TeamSide => ({
  abbreviation: "BOS", name: "Bruins", score: 0, goalies: [], ...overrides,
})

export const shot = (overrides: Partial<Shot> = {}): Shot => ({
  goalieId: 1, x: 80, y: 0, attackedNetX: 89, zone: "INNER_SLOT", distanceFeet: 9, goal: false,
  shooter: null, shotType: "wrist", period: 1, timeInPeriod: "05:00", xg: 0.1, eventId: null, ...overrides,
})

export const liveState = (overrides: Partial<LiveState> = {}): LiveState => ({
  gameState: "LIVE", period: 2, periodType: "REG", clock: "08:14", inIntermission: false,
  startTimeUtc: "2026-12-29T03:00:00Z", ...overrides,
})

export const gameSummary = (overrides: Partial<GameSummary> = {}): GameSummary => ({
  gameId: 2026020625, gameDate: "2026-12-28", gameState: "LIVE", lastPeriodType: null,
  away: teamSide({ abbreviation: "LAK", name: "Kings", score: 1 }),
  home: teamSide({ abbreviation: "VAN", name: "Canucks", score: 2 }),
  ...overrides,
})
