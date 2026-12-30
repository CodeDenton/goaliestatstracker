import { describe, expect, it } from "vitest"
import { recentGsax, type GoalieStats } from "@/lib/goalies"
import { meetsMinimum, metricById, sortGoalies } from "@/lib/goalieMetrics"

const goalie = (id: number, { gaa, gsax, shots = 0, gp = 0 }: { gaa?: number; gsax?: number; shots?: number; gp?: number }) =>
  ({
    player: { id, firstName: { default: "G" }, lastName: { default: String(id) }, goalsAgainstAvg: gaa ?? null, gamesPlayed: gp },
    shotLocationSummary: [{ locationCode: "all", saves: shots, goalsAgainst: 0, savePctg: 1, savePctgLeagueAvg: 0.9, savePctgPercentile: 0.5 }],
    shotLocationDetails: [],
    gsax: gsax == null ? null : { gsax },
  }) as unknown as GoalieStats

const ids = (gs: GoalieStats[]) => gs.map((g) => g.player.id)

describe("sortGoalies", () => {
  it("puts the lowest GAA first, since lower is better", () => {
    const gs = [goalie(1, { gaa: 3.1 }), goalie(2, { gaa: 2.2 }), goalie(3, { gaa: 2.8 })]
    expect(ids(sortGoalies(gs, metricById("gaa")))).toEqual([2, 3, 1])
    expect(ids(sortGoalies(gs, metricById("gaa"), true))).toEqual([1, 3, 2])
  })

  it("keeps goalies with no value last in either direction", () => {
    const gs = [goalie(1, {}), goalie(2, { gsax: -4 }), goalie(3, { gsax: 6 })]
    expect(ids(sortGoalies(gs, metricById("gsax")))).toEqual([3, 2, 1])
    expect(ids(sortGoalies(gs, metricById("gsax"), true))).toEqual([2, 3, 1])
  })
})

describe("meetsMinimum", () => {
  it("filters by shots faced or games played", () => {
    const g = goalie(1, { shots: 200, gp: 8 })
    expect(meetsMinimum(g, "shots", 150)).toBe(true)
    expect(meetsMinimum(g, "games", 10)).toBe(false)
    expect(meetsMinimum(g, "none", 10)).toBe(true)
  })
})

describe("recentGsax", () => {
  it("adds up the newest games, which come last", () => {
    const games = [5, 1, -1, 2].map((gsax, i) => ({ gameId: i, gameDate: null, gsax, seasonGsax: 0, expectedGoalsAgainst: 0 }))
    const g = { ...goalie(1, {}), gsax: { games } } as unknown as GoalieStats

    expect(recentGsax(g, 3)).toEqual({ games: 3, total: 2 })
    expect(recentGsax(goalie(2, {}))).toEqual({ games: 0, total: 0 })
  })

  it("ranks rebound control by goals saved and freezes above expected, unmeasured goalies last", () => {
    const rc = (goalsSaved: number | null, freezesPer100: number | null, expected: number | null) =>
      ({ goalsSaved, freezesPer100, expectedFreezesPer100: expected, saves: 300, minSaves: 250 }) as GoalieStats["reboundControl"]
    const gs = [
      { ...goalie(1, {}), reboundControl: rc(-1.2, 20, 28) },
      { ...goalie(2, {}), reboundControl: null },
      { ...goalie(3, {}), reboundControl: rc(2.5, 35, 28) },
    ] as GoalieStats[]
    expect(sortGoalies(gs, metricById("reboundGoals")).map((g) => g.player.id)).toEqual([3, 1, 2])
    expect(metricById("freezesAbove").value(gs[2])).toBeCloseTo(7)
    expect(metricById("freezesAbove").format(7)).toBe("+7.0")
    expect(metricById("freezesAbove").value(gs[1])).toBeNull()
    expect(metricById("freezesAbove").format(-0.03)).toBe("0.0")
    // Under the floor, freezes don't sort.
    const callUp = { ...goalie(4, {}), reboundControl: { ...rc(0.1, 66.7, 28)!, saves: 6 } } as GoalieStats
    expect(metricById("freezesAbove").value(callUp)).toBeNull()
  })
})
