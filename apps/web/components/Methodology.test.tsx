import { render, screen } from "@testing-library/react"
import { describe, expect, it } from "vitest"
import Methodology, { STATS } from "./Methodology"

describe("Methodology", () => {
  it("gives every stat its own anchor", () => {
    const { container } = render(<Methodology />)
    for (const stat of STATS) expect(container.querySelector(`#${stat.id}`)?.textContent).toContain(stat.name)
    // The anchors goalie profiles link to.
    for (const id of ["gsax", "freezes", "danger-zones"]) expect(container.querySelector(`#${id}`)).toBeTruthy()
    expect(new Set(STATS.map((s) => s.id)).size).toBe(STATS.length)
  })

  it("lists what was tested and left out", () => {
    render(<Methodology />)
    expect(screen.getByText("Puck-playing")).toBeTruthy()
  })
})
