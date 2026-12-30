import { afterEach, describe, expect, it, vi } from "vitest"
import { allNights, fetchLatestNight, fetchNight, fetchNightArchive, neighbours, nightsWonBy, nightLabel, pickName, rubricChips, shortNight, statLine } from "./nights"
import { night, nightPick } from "./test-fixtures"

describe("rubricChips", () => {
  it("shows only the inputs that counted, GSAx always first", () => {
    expect(rubricChips(nightPick().rubric).map((c) => c.label)).toEqual([
      "+3.1 GSAx", "+2.1 high-danger saves vs expected", "29 shots", "Shutout",
    ])
  })

  it("keeps GSAx even at zero, counts in the singular, and skips inputs it doesn't know", () => {
    const chips = rubricChips([
      { input: "gsax", value: 0, points: 0 },
      { input: "bigSaves", value: 1, points: 0.25 },
      { input: "win", value: 1, points: 0.5 },
      { input: "reboundControl", value: 3, points: 0.4 },
    ])
    expect(chips.map((c) => c.label)).toEqual(["0.0 GSAx", "1 big save", "Win"])
    expect(chips.map((c) => c.points)).toEqual([0, 0.25, 0.5])
  })
})

describe("preview text", () => {
  it("never prints null when the NHL leaves something out", () => {
    expect(statLine(nightPick())).toEqual(["SJS", "29 saves on 29", "+3.1 GSAx"])
    const sparse = nightPick({ name: null, team: null, saves: null })
    expect(statLine(sparse)).toEqual(["+3.1 GSAx"])
    expect(pickName(sparse)).toBe("Unknown goalie")
    expect(pickName(nightPick({ name: null }))).toBe("SJS")
  })
})

describe("the list of nights", () => {
  const archive = [
    { date: "2026-12-27", winner: nightPick() },
    { date: "2026-12-26", winner: nightPick() },
    { date: "2026-12-22", winner: nightPick() },
  ]

  it("adds the latest night when the import hasn't stored it yet, and only then", () => {
    expect(allNights(archive, night({ date: "2026-12-28" })).map((n) => n.date)).toEqual(["2026-12-28", "2026-12-27", "2026-12-26", "2026-12-22"])
    expect(allNights(archive, night({ date: "2026-12-27" }))).toBe(archive)
    expect(allNights(archive, night({ date: "2026-12-28", winner: null }))).toBe(archive)
    expect(allNights(archive, null)).toBe(archive)
  })

  it("finds the nights a goalie won", () => {
    const won = [{ date: "2026-12-28", winner: nightPick({ goalieId: 7 }) }, ...archive]
    expect(nightsWonBy(won, 7)).toEqual(["2026-12-28"])
    expect(nightsWonBy(won, 8477968)).toEqual(["2026-12-27", "2026-12-26", "2026-12-22"])
    expect(nightsWonBy(won, 1)).toEqual([])
  })

  it("links to the nights either side, skipping days without games", () => {
    expect(neighbours(archive, "2026-12-26")).toEqual({ previous: "2026-12-22", next: "2026-12-27" })
    expect(neighbours(archive, "2026-12-27")).toEqual({ previous: "2026-12-26", next: null })
    expect(neighbours(archive, "2026-12-22")).toEqual({ previous: null, next: "2026-12-26" })
    // A night not in the list yet, such as one still being played, still gets its neighbours.
    expect(neighbours(archive, "2026-12-29")).toEqual({ previous: "2026-12-27", next: null })
  })

  it("labels a date without shifting it a day in any time zone", () => {
    expect(nightLabel("2026-12-28")).toBe("Monday, December 28")
    expect(shortNight("2026-01-01")).toBe("Jan 1")
  })
})

describe("fetching nights", () => {
  afterEach(() => {
    vi.unstubAllGlobals()
    vi.restoreAllMocks()
  })

  const answer = (status: number, body: unknown = {}) => vi.fn(async () => new Response(JSON.stringify(body), { status }))

  it("tells a finished night from one still being played and a date without games", async () => {
    vi.stubGlobal("fetch", answer(200, night()))
    const found = await fetchNight("2026-12-28")
    expect(found.kind === "night" && found.night.winner?.name).toBe("Alex Nedeljkovic")

    vi.stubGlobal("fetch", answer(409))
    expect(await fetchNight("2026-12-29")).toEqual({ kind: "in-progress" })
    vi.stubGlobal("fetch", answer(404))
    expect(await fetchNight("2026-07-04")).toEqual({ kind: "missing" })
  })

  it("doesn't ask the API about something that isn't a date", async () => {
    const fetch = answer(200, night())
    vi.stubGlobal("fetch", fetch)
    expect(await fetchNight("yesterday")).toEqual({ kind: "missing" })
    expect(fetch).not.toHaveBeenCalled()
  })

  it("fails loudly when the API is down, so the page shows its error screen", async () => {
    vi.stubGlobal("fetch", answer(503))
    await expect(fetchNight("2026-12-28")).rejects.toThrow("503")
  })

  it("gives up on a slow night when asked to, so a link preview isn't left waiting", async () => {
    vi.stubGlobal("fetch", vi.fn((_url: string, init?: RequestInit) => new Promise((_resolve, reject) => {
      init?.signal?.addEventListener("abort", () => reject(init.signal!.reason))
    })))
    await expect(fetchNight("2026-12-28", 10)).rejects.toThrow()
  })

  it("gives up on a slow archive when asked to, instead of holding up a profile", async () => {
    vi.spyOn(console, "error").mockImplementation(() => {})
    vi.stubGlobal("fetch", vi.fn((_url: string, init?: RequestInit) => new Promise((_resolve, reject) => {
      init?.signal?.addEventListener("abort", () => reject(init.signal!.reason))
    })))
    expect(await fetchNightArchive(10)).toEqual([])
  })

  it("gives the home card nothing when the latest night fails, instead of failing the home page", async () => {
    vi.spyOn(console, "error").mockImplementation(() => {})
    vi.stubGlobal("fetch", answer(503))
    expect(await fetchLatestNight()).toBeNull()
    vi.stubGlobal("fetch", vi.fn(async () => { throw new TypeError("fetch failed") }))
    expect(await fetchLatestNight()).toBeNull()
  })
})
