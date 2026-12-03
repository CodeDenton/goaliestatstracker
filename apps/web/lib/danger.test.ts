import { describe, expect, it } from "vitest"
import { dangerOf, formatXg } from "./danger"

describe("dangerOf", () => {
  it("splits shots at 6% and 15% xG", () => {
    expect(dangerOf(0.0599)).toBe("low")
    expect(dangerOf(0.06)).toBe("medium")
    expect(dangerOf(0.1499)).toBe("medium")
    expect(dangerOf(0.15)).toBe("high")
    expect(dangerOf(0.9)).toBe("high")
  })

  it("has no tier for a shot the model didn't score", () => {
    expect(dangerOf(null)).toBeNull()
  })
})

describe("formatXg", () => {
  it("shows a whole percentage", () => {
    expect(formatXg(0.183)).toBe("18%")
    expect(formatXg(0.004)).toBe("<1%")
    expect(formatXg(null)).toBe("—")
  })
})
