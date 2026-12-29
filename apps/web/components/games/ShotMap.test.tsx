import { fireEvent, render, screen, within } from "@testing-library/react"
import { describe, expect, it } from "vitest"
import { goalieLine, shot, teamSide } from "@/lib/test-fixtures"
import ShotMap from "./ShotMap"

const away = teamSide({ abbreviation: "VAN", name: "Canucks", goalies: [goalieLine({ goalieId: 1, name: "Thatcher Demko" })] })
const home = teamSide({ abbreviation: "BOS", name: "Bruins", goalies: [goalieLine({ goalieId: 2, name: "Jeremy Swayman" })] })

const shots = [
  shot({ goalieId: 2, xg: 0.02, shooter: "Low Shooter" }),
  shot({ goalieId: 2, xg: 0.1, shooter: "Medium Shooter" }),
  shot({ goalieId: 2, xg: 0.25, shooter: "High Shooter" }),
  shot({ goalieId: 2, xg: 0.3, goal: true, shooter: "Goal Scorer" }),
  shot({ goalieId: 2, xg: 0.04, goal: true, shooter: "Fluke Scorer" }),
  shot({ goalieId: 2, xg: null, shooter: "Unscored Shooter" }),
]

const dot = (shooter: string) => screen.getByRole("button", { name: new RegExp(shooter) })
const dots = () => [...screen.getByRole("region", { name: "Shot map" }).querySelectorAll<HTMLElement>("[data-kind]")]

describe("ShotMap", () => {
  it("colours each save by danger and every goal the same", () => {
    render(<ShotMap shots={shots} away={away} home={home} />)
    const kinds = {
      "Low Shooter": "low", "Medium Shooter": "medium", "High Shooter": "high",
      "Goal Scorer": "goal", "Fluke Scorer": "goal", "Unscored Shooter": "unknown",
    }
    Object.entries(kinds).forEach(([shooter, kind]) => expect(dot(shooter).dataset.kind).toBe(kind))
  })

  it("names the danger in each dot's label for screen readers", () => {
    render(<ShotMap shots={shots} away={away} home={home} />)
    expect(dot("High Shooter").getAttribute("aria-label")).toContain("high danger, 25% xG")
  })

  it("can show only high-danger shots, goals included", () => {
    render(<ShotMap shots={shots} away={away} home={home} />)
    fireEvent.click(screen.getByRole("button", { name: "High danger only" }))
    expect(dots().map((d) => d.getAttribute("aria-label"))).toEqual([
      expect.stringContaining("High Shooter"), expect.stringContaining("Goal Scorer"),
    ])
    expect(screen.getByText(/2 shots · 1 goal/)).toBeTruthy()

    fireEvent.click(screen.getByRole("button", { name: "All shots" }))
    expect(dots()).toHaveLength(6)
  })

  it("shows the danger and xG in the tooltip", () => {
    render(<ShotMap shots={shots} away={away} home={home} />)
    fireEvent.mouseEnter(dot("High Shooter"))
    expect(screen.getByRole("status").textContent).toContain("High danger · 25% xG")
  })

  it("rings the save of the game and says so", () => {
    const withIds = shots.map((s, i) => ({ ...s, eventId: i + 100 }))
    render(<ShotMap shots={withIds} away={away} home={home} highlightEventId={102} />)
    expect(dot("High Shooter").getAttribute("aria-label")).toMatch(/save of the game$/)
    expect(dot("High Shooter").className).toContain("outline-ink")
    expect(dot("Medium Shooter").className).not.toContain("outline-ink")

    fireEvent.mouseEnter(dot("High Shooter"))
    expect(screen.getByRole("status").textContent).toMatch(/^Save of the game · High Shooter/)
  })

  it("keeps the save of the game on the rink when a filter would hide it, without counting it", () => {
    const mixed = [shot({ goalieId: 2, period: 1, xg: 0.02, shooter: "First" }), shot({ goalieId: 2, period: 3, xg: 0.4, shooter: "Third", eventId: 9 })]
    render(<ShotMap shots={mixed} away={away} home={home} highlightEventId={9} />)
    fireEvent.click(screen.getByRole("button", { name: "1st" }))
    expect(dot("Third")).toBeTruthy()
    expect(screen.getByText("1 shots · 0 goals")).toBeTruthy()
  })

  it("explains every colour in the legend", () => {
    render(<ShotMap shots={shots} away={away} home={home} />)
    const legend = screen.getByRole("list", { name: "Legend" })
    expect(within(legend).getAllByRole("listitem").map((i) => i.textContent)).toEqual(
      ["Low danger", "Medium danger", "High danger", "Goal"],
    )
  })
})
