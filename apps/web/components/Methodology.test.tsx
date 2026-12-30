import { render, screen } from "@testing-library/react"
import { describe, expect, it } from "vitest"
import Methodology, { STATS } from "./Methodology"

describe("Methodology", () => {
  it("gives every stat a unique anchor", () => {
    const { container } = render(<Methodology />)
    expect(container.querySelectorAll("article[id]")).toHaveLength(new Set(STATS.map((s) => s.id)).size)
  })

  it("lists what was tested and left out", () => {
    render(<Methodology />)
    expect(screen.getByText("Puck-playing")).toBeTruthy()
  })
})
