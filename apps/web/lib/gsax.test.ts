import { describe, expect, it } from "vitest"
import { fmtGsax, gsaxTone } from "./gsax"

describe("gsaxTone", () => {
  it("keeps a season within ±3 neutral", () => {
    expect(gsaxTone(2.9)).toBe("text-ink-soft")
    expect(gsaxTone(3)).toBe("text-good-strong")
    expect(gsaxTone(-3)).toBe("text-bad-strong")
  })

  it("colours a single game on a game-sized scale", () => {
    // +1.4 in one game is a strong night, though neutral for a season.
    expect(gsaxTone(1.4, "game")).toBe("text-good-strong")
    expect(gsaxTone(1.4)).toBe("text-ink-soft")
    expect(gsaxTone(-0.5, "game")).toBe("text-ink-soft")
  })
})

describe("fmtGsax", () => {
  it("signs to one decimal", () => {
    expect(fmtGsax(1.42)).toBe("+1.4")
    expect(fmtGsax(-0.47)).toBe("-0.5")
  })
})
