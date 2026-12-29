// Builders for the game types in tests, so a new field means one edit here.
import type { GameSummary, GoalieLine, Shot, TeamSide } from "./games"
import type { LiveState } from "./live"
import type { Night, NightPick } from "./nights"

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

export const nightPick = (overrides: Partial<NightPick> = {}): NightPick => ({
  goalieId: 8477968, name: "Alex Nedeljkovic", headshot: null, team: "SJS", gameId: 2026020624, opponent: "WPG",
  shotsAgainst: 29, saves: 29, goalsAgainst: 0, gsax: 3.1, score: 5.36,
  rubric: [
    { input: "gsax", value: 3.1, points: 3.1 },
    { input: "highDangerSaves", value: 2.12, points: 1.06 },
    { input: "workload", value: 29, points: 0.2 },
    { input: "bigSaves", value: 0, points: 0 },
    { input: "shutout", value: 1, points: 1 },
  ],
  ...overrides,
})

export const night = (overrides: Partial<Night> = {}): Night => ({
  date: "2026-12-28", source: "stored", winner: nightPick(),
  roughNight: nightPick({ goalieId: 8478010, name: "Andrei Vasilevskiy", team: "TBL", opponent: "FLA", saves: 20, goalsAgainst: 6, shotsAgainst: 26, gsax: -2.8, score: -2.1 }),
  saveOfTheNight: {
    goalieId: 8481033, goalieName: "Akira Schmid", headshot: null, team: "FLA", shooter: "Nino Niederreiter",
    gameId: 2026020621, eventId: 786, xg: 0.5037, period: 2, timeInPeriod: "19:05",
  },
  ranking: [nightPick(), nightPick({ goalieId: 2, name: "Justus Annunen", team: "NSH", score: 2.16, gsax: 1.4 })],
  games: [],
  ...overrides,
})
