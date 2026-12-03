import { describe, expect, it } from "vitest"
import { fmtGsax, gsaxColor } from "./gsax"

describe("gsaxColor", () => {
  it("keeps a season within ±3 neutral", () => {
    expect(gsaxColor(2.9)).toBe(gsaxColor(0))
    expect(gsaxColor(3)).not.toBe(gsaxColor(0))
  })

  it("colours a single game on a game-sized scale", () => {
    // +1.4 in one game is a strong night, though neutral for a season.
    expect(gsaxColor(1.4, "game")).not.toBe(gsaxColor(0, "game"))
    expect(gsaxColor(1.4)).toBe(gsaxColor(0))
    expect(gsaxColor(-2.5, "game")).toBe(gsaxColor(-10))
  })
})

describe("fmtGsax", () => {
  it("signs to one decimal", () => {
    expect(fmtGsax(1.42)).toBe("+1.4")
    expect(fmtGsax(-0.47)).toBe("-0.5")
  })
})
