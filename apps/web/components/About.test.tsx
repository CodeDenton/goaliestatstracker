import { render, screen } from "@testing-library/react"
import { beforeAll, describe, expect, it, vi } from "vitest"
import About from "./About"
import { STATS } from "./Methodology"

describe("About", () => {
  beforeAll(() => {
    // jsdom has neither; the page asks for reduced motion so nothing animates in tests.
    vi.stubGlobal("IntersectionObserver", class { observe() {} disconnect() {} })
    vi.stubGlobal("matchMedia", () => ({ matches: true }))
  })

  it("gives every stat a unique anchor", () => {
    const { container } = render(<About />)
    expect(container.querySelectorAll("article[id]")).toHaveLength(new Set(STATS.map((s) => s.id)).size)
  })

  it("lists what was tested and left out, and offers only email", () => {
    render(<About />)
    expect(screen.getByText("Puck-playing")).toBeTruthy()
    expect(screen.getByRole("link", { name: /Email me/ }).getAttribute("href")).toMatch(/^mailto:/)
    expect(screen.queryByRole("link", { name: /GitHub/ })).toBeNull()
  })
})
