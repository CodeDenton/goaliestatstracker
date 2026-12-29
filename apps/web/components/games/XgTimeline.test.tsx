import { render, screen } from "@testing-library/react"
import { describe, expect, it } from "vitest"
import { goalieLine, shot, teamSide } from "@/lib/test-fixtures"
import XgTimeline from "./XgTimeline"

const away = teamSide({ abbreviation: "LAK", goalies: [goalieLine({ goalieId: 1 })] })
const home = teamSide({ abbreviation: "VAN", goalies: [goalieLine({ goalieId: 2 })] })

describe("XgTimeline", () => {
  it("labels each team's total and lists them by period for screen readers", () => {
    render(<XgTimeline away={away} home={home} shots={[
      shot({ goalieId: 2, period: 1, timeInPeriod: "03:00", xg: 0.25 }),
      shot({ goalieId: 1, period: 2, timeInPeriod: "04:00", xg: 0.5, goal: true }),
    ]} />)

    expect(screen.getByRole("img").getAttribute("aria-label")).toBe("Expected goals: LAK 0.3, VAN 0.5")
    const rows = screen.getAllByRole("row").slice(1).map((r) => r.textContent)
    expect(rows).toEqual(["1st0.250.00", "2nd0.250.50"])
  })

  it("draws nothing without a shot", () => {
    const { container } = render(<XgTimeline away={away} home={home} shots={[]} />)
    expect(container.innerHTML).toBe("")
  })

  it("adds overtime once the game reaches it", () => {
    render(<XgTimeline away={away} home={home} shots={[shot({ goalieId: 2, period: 4, timeInPeriod: "01:00" })]} />)
    expect(screen.getAllByText("OT").length).toBeGreaterThan(0)
  })
})
