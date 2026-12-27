import { afterEach, describe, expect, it, vi } from "vitest"
import { fetchSeasonLabel, seasonLabel } from "./season"

describe("seasonLabel", () => {
  it("writes a season id the way the site shows it", () => {
    expect(seasonLabel("20262027")).toBe("2026–27")
    expect(seasonLabel("20992100")).toBe("2099–00")
  })

  it("rejects anything that isn't an NHL season id", () => {
    expect(() => seasonLabel("2026-27")).toThrow(/20262027/)
  })
})

describe("fetchSeasonLabel", () => {
  afterEach(() => vi.unstubAllGlobals())

  it("labels the season the API reports", async () => {
    vi.stubGlobal("fetch", vi.fn(async () => Response.json({ season: "20272028" })))
    await expect(fetchSeasonLabel()).resolves.toBe("2027–28")
  })

  it("gives no label, rather than an error, when the API can't say", async () => {
    vi.stubGlobal("fetch", vi.fn(async () => new Response("Not found", { status: 404 })))
    await expect(fetchSeasonLabel()).resolves.toBeNull()

    vi.stubGlobal("fetch", vi.fn(async () => { throw new TypeError("fetch failed") }))
    await expect(fetchSeasonLabel()).resolves.toBeNull()
  })
})
