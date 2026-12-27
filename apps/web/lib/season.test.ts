import { afterEach, describe, expect, it, vi } from "vitest"
import { currentSeasonLabel, seasonLabel } from "./season"

describe("seasonLabel", () => {
  it("writes a season id the way the site shows it", () => {
    expect(seasonLabel("20262027")).toBe("2026–27")
    expect(seasonLabel("20992100")).toBe("2099–00")
  })

  it("rejects anything that isn't an NHL season id", () => {
    expect(() => seasonLabel("2026-27")).toThrow(/20262027/)
  })
})

describe("currentSeasonLabel", () => {
  afterEach(() => vi.unstubAllEnvs())

  it("follows NHL_SEASON, the setting the API reads", () => {
    vi.stubEnv("NHL_SEASON", "20272028")
    expect(currentSeasonLabel()).toBe("2027–28")
  })
})
