import { afterEach, describe, expect, it, vi } from "vitest"
import { HIGH_DANGER_XG } from "./danger"
import { bestLiveGoalie, fetchTodayOrNull, firstShotFaced, gameSeconds, hasStarted, highDanger, isInProgress, liveClock, saveOfGame, scaleFor, tonightCards, withFullNames, xgTimeline } from "./live"
import { gameSummary, goalieLine, liveState, shot, teamSide } from "./test-fixtures"

// Goalie 1 plays for the away team, goalie 2 for the home team.
const AWAY = new Set([1])

describe("game states", () => {
  it("counts a game as started from puck drop on", () => {
    expect(["FUT", "PRE", null].map(hasStarted)).toEqual([false, false, false])
    expect(["LIVE", "CRIT", "OVER", "FINAL", "OFF"].map(hasStarted)).toEqual([true, true, true, true, true])
  })

  it("only refreshes games being played: OVER is finished, just not official", () => {
    expect(["LIVE", "CRIT"].map(isInProgress)).toEqual([true, true])
    expect(["FUT", "OVER", "FINAL", "OFF", null].map(isInProgress)).toEqual([false, false, false, false, false])
  })
})

describe("gameSeconds", () => {
  it("counts from puck drop across periods", () => {
    expect(gameSeconds(1, "00:00")).toBe(0)
    expect(gameSeconds(2, "08:14")).toBe(1694)
    expect(gameSeconds(4, "01:30")).toBe(3690)
  })

  it("is null without a period or a readable time", () => {
    expect(gameSeconds(null, "05:00")).toBeNull()
    expect(gameSeconds(1, null)).toBeNull()
    expect(gameSeconds(1, "soon")).toBeNull()
  })
})

describe("xgTimeline", () => {
  it("adds each team's expected goals shot by shot: shots on the away goalie are the home team's", () => {
    const points = xgTimeline([
      shot({ goalieId: 2, period: 1, timeInPeriod: "02:00", xg: 0.1 }),
      shot({ goalieId: 1, period: 1, timeInPeriod: "05:00", xg: 0.3, goal: true }),
      shot({ goalieId: 2, period: 2, timeInPeriod: "01:00", xg: 0.2 }),
    ], AWAY)

    expect(points.map((p) => p.seconds)).toEqual([0, 120, 300, 1260])
    expect(points.at(-1)!.away).toBeCloseTo(0.3)
    expect(points.at(-1)!.home).toBeCloseTo(0.3)
    expect(points.map((p) => p.goal)).toEqual([null, null, "home", null])
  })

  it("follows game time even when the shots arrive out of order", () => {
    const points = xgTimeline([
      shot({ goalieId: 2, period: 2, timeInPeriod: "05:00", xg: 0.2 }),
      shot({ goalieId: 2, period: 1, timeInPeriod: "10:00", xg: 0.1 }),
    ], AWAY)
    expect(points.map((p) => p.seconds)).toEqual([0, 600, 1500])
    expect(points.map((p) => p.away)).toEqual([0, 0.1, expect.closeTo(0.3)])
  })

  it("scales each team so its line ends at the header's figure", () => {
    const points = xgTimeline([shot({ goalieId: 2, xg: 0.5 }), shot({ goalieId: 1, xg: 0.5 })], AWAY, { away: 0.9, home: 1.1 })
    expect(points.at(-1)!.away).toBeCloseTo(0.45)
    expect(points.at(-1)!.home).toBeCloseTo(0.55)
  })

  it("still marks a goal the model didn't score, and skips shots without a time", () => {
    const points = xgTimeline([shot({ goalieId: 2, xg: null, goal: true }), shot({ goalieId: 2, period: null })], AWAY)
    expect(points).toHaveLength(2)
    expect(points[1]).toMatchObject({ away: 0, goal: "away" })
  })
})

describe("scaleFor", () => {
  it("is the header's scaled xGA over the shots' raw xG", () => {
    const goalies = [goalieLine({ goalieId: 1, expectedGoalsAgainst: 0.9 })]
    expect(scaleFor(goalies, [shot({ goalieId: 1, xg: 0.5 }), shot({ goalieId: 1, xg: 0.5 }), shot({ goalieId: 2, xg: 3 })])).toBeCloseTo(0.9)
  })

  it("is 1 when nothing was scored", () => {
    expect(scaleFor([goalieLine({ goalieId: 1 })], [shot({ goalieId: 1, xg: null })])).toBe(1)
  })
})

describe("saveOfGame", () => {
  it("is the save with the highest expected goals, ignoring goals", () => {
    const best = shot({ eventId: 7, xg: 0.4 })
    expect(saveOfGame([shot({ xg: 0.6, goal: true }), shot({ xg: 0.2 }), best, shot({ xg: null })])).toBe(best)
  })

  it("is null with no scored saves", () => {
    expect(saveOfGame([shot({ xg: null }), shot({ goal: true })])).toBeNull()
  })
})

describe("highDanger", () => {
  it("counts one goalie's high-danger shots and saves", () => {
    const shots = [
      shot({ goalieId: 1, xg: HIGH_DANGER_XG }), shot({ goalieId: 1, xg: 0.3, goal: true }),
      shot({ goalieId: 1, xg: 0.05 }), shot({ goalieId: 2, xg: 0.5 }),
    ]
    expect(highDanger(shots, 1, HIGH_DANGER_XG)).toEqual({ shots: 2, saves: 1 })
  })
})

it("finds when a relief goalie faced his first shot", () => {
  const first = shot({ goalieId: 3, period: 2, timeInPeriod: "12:40" })
  expect(firstShotFaced([shot({ goalieId: 1 }), first, shot({ goalieId: 3, period: 3 })], 3)).toBe(first)
  expect(firstShotFaced([shot({ goalieId: 1 })], 3)).toBeNull()
  // Event order isn't always game order.
  const earlier = shot({ goalieId: 3, period: 1, timeInPeriod: "19:00" })
  expect(firstShotFaced([first, earlier], 3)).toBe(earlier)
})

describe("liveClock", () => {
  it("says where the game stands", () => {
    expect(liveClock(liveState())).toBe("2nd · 08:14")
    expect(liveClock(liveState({ inIntermission: true }))).toBe("2nd intermission")
    expect(liveClock(liveState({ period: 4, periodType: "OT", clock: "03:10" }))).toBe("OT · 03:10")
    expect(liveClock(liveState({ period: 5, periodType: "SO", clock: null }))).toBe("Shootout")
  })
})

describe("bestLiveGoalie", () => {
  it("picks the highest live GSAx from either team", () => {
    const lankinen = goalieLine({ goalieId: 2, name: "Kevin Lankinen", gsax: 0.9 })
    const game = gameSummary({
      away: teamSide({ goalies: [goalieLine({ goalieId: 1, gsax: -0.7 })] }),
      home: teamSide({ abbreviation: "VAN", goalies: [lankinen, goalieLine({ goalieId: 3, gsax: null })] }),
    })
    expect(bestLiveGoalie(game)).toEqual({ goalie: lankinen, team: game.home })
  })

  it("is null until a shot is scored", () => {
    expect(bestLiveGoalie(gameSummary({ away: teamSide({ goalies: [goalieLine()] }) }))).toBeNull()
  })
})

it("gives live games the full team names stored games use", () => {
  const game = withFullNames(gameSummary({ away: teamSide({ abbreviation: "LAK", name: "Kings" }), home: teamSide({ abbreviation: "XXX", name: "Mystery" }) }))
  expect([game.away.name, game.home.name]).toEqual(["Los Angeles Kings", "Mystery"])
})

describe("fetchTodayOrNull", () => {
  afterEach(() => {
    vi.unstubAllGlobals()
    vi.restoreAllMocks()
  })

  it("is null when the live API is down, so its sections just stay hidden", async () => {
    vi.spyOn(console, "error").mockImplementation(() => {})
    vi.stubGlobal("fetch", vi.fn(async () => new Response("{}", { status: 503 })))
    expect(await fetchTodayOrNull()).toBeNull()
    vi.stubGlobal("fetch", vi.fn(async () => { throw new TypeError("fetch failed") }))
    expect(await fetchTodayOrNull()).toBeNull()
  })

  it("gives up on a slow answer instead of holding up the page", async () => {
    vi.spyOn(console, "error").mockImplementation(() => {})
    const fetch = vi.fn(async (_: unknown, init?: RequestInit) => {
      expect(init?.signal).toBeInstanceOf(AbortSignal)
      throw new DOMException("The operation timed out.", "TimeoutError")
    })
    vi.stubGlobal("fetch", fetch)
    expect(await fetchTodayOrNull()).toBeNull()
    expect(fetch).toHaveBeenCalledOnce()
  })
})

describe("tonightCards", () => {
  const stored = gameSummary({ gameId: 1, away: teamSide({ goalies: [goalieLine({ name: "Thatcher Demko" })] }) })
  const fromFeed = gameSummary({ gameId: 1 })

  it("shows a finished game's stored card, which has its goalies", () => {
    expect(tonightCards([{ game: fromFeed, live: liveState({ gameState: "OFF" }) }], [stored])).toEqual([{ game: stored, live: null }])
  })

  it("keeps the live card for games being played or not yet stored", () => {
    const live = liveState()
    expect(tonightCards([{ game: fromFeed, live }], [stored])).toEqual([{ game: fromFeed, live }])
    const final = liveState({ gameState: "FINAL" })
    expect(tonightCards([{ game: fromFeed, live: final }], [])).toEqual([{ game: fromFeed, live: final }])
  })
})
