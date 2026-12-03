import { render, screen } from "@testing-library/react"
import { describe, expect, it } from "vitest"
import type { TeamSide } from "@/lib/games"
import ExpectedGoals from "./ExpectedGoals"

const side = (abbreviation: string, goalieId: number): TeamSide => ({
  abbreviation, name: abbreviation, score: 0,
  goalies: [{ goalieId, name: null, headshot: null, starter: true, decision: null, shotsAgainst: null, saves: null, goalsAgainst: null, savePctg: null, gsax: null }],
})

describe("ExpectedGoals", () => {
  it("credits each team with the xG of the shots the other team's goalie faced", () => {
    const shots = [{ goalieId: 2, xg: 1.2 }, { goalieId: 2, xg: 1.6 }, { goalieId: 1, xg: 3.1 }, { goalieId: 1, xg: null }]
    render(<ExpectedGoals away={side("VAN", 1)} home={side("BOS", 2)} shots={shots} />)
    expect(screen.getByLabelText("Expected goals").textContent).toBe("Expected goalsVAN 2.8–3.1 BOS")
  })

  it("shows nothing before the game's shots are scored", () => {
    const { container } = render(<ExpectedGoals away={side("VAN", 1)} home={side("BOS", 2)} shots={[{ goalieId: 2, xg: null }]} />)
    expect(container.textContent).toBe("")
  })
})
