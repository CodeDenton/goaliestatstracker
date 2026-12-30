import { render, screen } from "@testing-library/react"
import { describe, expect, it } from "vitest"
import About from "./About"
import { GROUPS } from "./Methodology"

describe("About", () => {

  it("gives every stat a unique anchor", () => {
    const { container } = render(<About />)
    expect(container.querySelectorAll("dl > div[id]")).toHaveLength(new Set(GROUPS.flatMap((g) => g.stats.map((s) => s.id))).size)
  })

  it("lists what was tested and left out, and offers only email", () => {
    render(<About />)
    expect(screen.getByText("Puck-playing")).toBeTruthy()
    expect(screen.getByRole("link", { name: /Email me/ }).getAttribute("href")).toMatch(/^mailto:/)
    expect(screen.queryByRole("link", { name: /GitHub/ })).toBeNull()
  })
})
