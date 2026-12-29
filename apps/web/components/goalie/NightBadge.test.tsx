import { render, screen } from "@testing-library/react"
import { describe, expect, it } from "vitest"
import NightBadge from "./NightBadge"

describe("NightBadge", () => {
  it("counts the nights won and links to each one", () => {
    render(<NightBadge dates={["2026-12-22", "2026-12-08", "2026-11-12"]} />)
    expect(screen.getByText("Goalie of the Night ×3")).toBeTruthy()
    expect(screen.getAllByRole("link").map((a) => [a.textContent, a.getAttribute("href")])).toEqual([
      ["Dec 22", "/night/2026-12-22"],
      ["Dec 8", "/night/2026-12-08"],
      ["Nov 12", "/night/2026-11-12"],
    ])
  })

  it("is hidden for a goalie who hasn't won one", () => {
    const { container } = render(<NightBadge dates={[]} />)
    expect(container.innerHTML).toBe("")
  })
})
