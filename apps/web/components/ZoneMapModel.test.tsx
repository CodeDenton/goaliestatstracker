import { render, screen } from "@testing-library/react"
import { describe, expect, it } from "vitest"
import ZoneMapModel from "./ZoneMapModel"

const perfect = Array.from({ length: 17 }, (_, i) => ({
  area: `Zone ${i}`, saves: 5, savePctg: 1, savePctgPercentile: 0.5, goalsAgainst: 0,
}))

describe("ZoneMapModel", () => {
  it("prints a perfect save percentage as 1.000, not .1000", () => {
    render(<ZoneMapModel mode="save" isOpen onClose={() => {}} shotData={perfect} goalieInfo={{ firstName: "A", lastName: "B", headshot: "", teamLogo: "" }} />)
    expect(screen.getAllByText("1.000").length).toBeGreaterThan(0)
    expect(screen.queryByText(".1000")).toBeNull()
  })
})
