import { render, screen } from "@testing-library/react"
import { describe, expect, it } from "vitest"
import { night } from "@/lib/test-fixtures"
import NightHomeCard from "./NightHomeCard"

describe("NightHomeCard", () => {
  it("shows last night's winner and links to the recap", () => {
    render(<NightHomeCard night={night()} />)
    const link = screen.getByRole("link", { name: "Goalie of the Night, Dec 28: Alex Nedeljkovic" })
    expect(link.getAttribute("href")).toBe("/night/2026-12-28")
    expect(link.textContent).toContain("29 saves on 29")
    expect(screen.getAllByRole("listitem").map((li) => li.textContent)).toEqual(["+3.1 GSAx", "+2.1 high-danger saves vs expected", "Shutout"])
  })

  it("is hidden when the API failed or the night has no winner", () => {
    const { container, rerender } = render(<NightHomeCard night={null} />)
    expect(container.innerHTML).toBe("")
    rerender(<NightHomeCard night={night({ winner: null })} />)
    expect(container.innerHTML).toBe("")
  })
})
