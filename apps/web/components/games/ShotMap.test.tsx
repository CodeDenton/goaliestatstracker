import { fireEvent, render, screen, within } from "@testing-library/react"
import { describe, expect, it } from "vitest"
import type { Shot, TeamSide } from "@/lib/games"
import ShotMap from "./ShotMap"

const goalie = (goalieId: number, name: string) => ({
  goalieId, name, headshot: null, starter: true, decision: null,
  shotsAgainst: null, saves: null, goalsAgainst: null, savePctg: null, gsax: null,
})
const away: TeamSide = { abbreviation: "VAN", name: "Canucks", score: 2, goalies: [goalie(1, "Thatcher Demko")] }
const home: TeamSide = { abbreviation: "BOS", name: "Bruins", score: 3, goalies: [goalie(2, "Jeremy Swayman")] }

const shot = (overrides: Partial<Shot>): Shot => ({
  goalieId: 2, x: 80, y: 0, attackedNetX: 89, zone: "INNER_SLOT", distanceFeet: 9, goal: false,
  shooter: "Elias Pettersson", shotType: "wrist", period: 1, timeInPeriod: "05:00", xg: 0.1, ...overrides,
})

const shots = [
  shot({ xg: 0.02, shooter: "Low Shooter" }),
  shot({ xg: 0.1, shooter: "Medium Shooter" }),
  shot({ xg: 0.25, shooter: "High Shooter" }),
  shot({ xg: 0.3, goal: true, shooter: "Goal Scorer" }),
  shot({ xg: 0.04, goal: true, shooter: "Fluke Scorer" }),
  shot({ xg: null, shooter: "Unscored Shooter" }),
]

const dots = () => within(screen.getByRole("region", { name: "Shot map" })).getAllByRole("button", { name: /by / })

describe("ShotMap", () => {
  it("colours each save by danger and every goal the same", () => {
    render(<ShotMap shots={shots} away={away} home={home} />)
    const danger = Object.fromEntries(dots().map((d) => [d.getAttribute("aria-label")!.split(" by ")[1].split(",")[0], d.dataset.danger]))
    expect(danger).toEqual({
      "Low Shooter": "low", "Medium Shooter": "medium", "High Shooter": "high",
      "Goal Scorer": "goal", "Fluke Scorer": "goal", "Unscored Shooter": "unknown",
    })
  })

  it("names the danger in each dot's label for screen readers", () => {
    render(<ShotMap shots={shots} away={away} home={home} />)
    expect(screen.getByRole("button", { name: /High Shooter.*high danger, 25% xG/ })).toBeTruthy()
  })

  it("can show only high-danger shots, goals included", () => {
    render(<ShotMap shots={shots} away={away} home={home} />)
    fireEvent.click(screen.getByRole("button", { name: "High danger only" }))
    expect(dots().map((d) => d.getAttribute("aria-label")!.split(" by ")[1].split(",")[0])).toEqual(["High Shooter", "Goal Scorer"])
    expect(screen.getByText(/2 shots · 1 goal/)).toBeTruthy()

    fireEvent.click(screen.getByRole("button", { name: "All shots" }))
    expect(dots()).toHaveLength(6)
  })

  it("shows the danger and xG in the tooltip", () => {
    render(<ShotMap shots={shots} away={away} home={home} />)
    fireEvent.mouseEnter(screen.getByRole("button", { name: /High Shooter/ }))
    expect(screen.getByRole("status").textContent).toContain("High danger · 25% xG")
  })

  it("explains every colour in the legend", () => {
    render(<ShotMap shots={shots} away={away} home={home} />)
    const legend = screen.getByRole("list", { name: "Legend" })
    expect(within(legend).getAllByRole("listitem").map((i) => i.textContent)).toEqual(
      ["Low danger", "Medium danger", "High danger", "Goal"],
    )
  })
})
