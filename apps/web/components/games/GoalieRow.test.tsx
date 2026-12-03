import { render, screen } from "@testing-library/react"
import { describe, expect, it } from "vitest"
import type { GoalieLine, TeamSide } from "@/lib/games"
import GoalieRow from "./GoalieRow"

const team: TeamSide = { abbreviation: "BOS", name: "Bruins", score: 3, goalies: [] }
const line = (gsax: number | null): GoalieLine => ({
  goalieId: 2, name: "Jeremy Swayman", headshot: null, starter: true, decision: "W",
  shotsAgainst: 30, saves: 28, goalsAgainst: 2, savePctg: 28 / 30, gsax,
})

describe("GoalieRow", () => {
  it("shows the game's goals saved above expected, signed", () => {
    render(<GoalieRow goalie={line(1.42)} team={team} reverse={false} />)
    expect(screen.getByText("+1.4 GSAx")).toBeTruthy()
  })

  it("leaves it out when the goalie's shots weren't scored", () => {
    render(<GoalieRow goalie={line(null)} team={team} reverse={false} />)
    expect(screen.queryByText(/GSAx/)).toBeNull()
    expect(screen.getByText("28 saves on 30 shots · 2 GA")).toBeTruthy()
  })
})
