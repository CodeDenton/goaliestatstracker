import { render, screen } from "@testing-library/react"
import { describe, expect, it } from "vitest"
import { goalieLine, teamSide } from "@/lib/test-fixtures"
import ExpectedGoals from "./ExpectedGoals"

describe("ExpectedGoals", () => {
  it("credits each team with the expected goals the other team's goalies faced", () => {
    const away = teamSide({ abbreviation: "VAN", goalies: [goalieLine({ expectedGoalsAgainst: 3.1 })] })
    const home = teamSide({ abbreviation: "BOS", goalies: [goalieLine({ expectedGoalsAgainst: 2.2 }), goalieLine({ expectedGoalsAgainst: 0.6 })] })
    render(<ExpectedGoals away={away} home={home} />)
    expect(screen.getByLabelText("Expected goals").textContent).toBe("Expected goalsVAN 2.8–3.1 BOS")
  })

  it("shows nothing before the game's shots are scored", () => {
    const { container } = render(<ExpectedGoals away={teamSide({ goalies: [goalieLine()] })} home={teamSide({ goalies: [goalieLine()] })} />)
    expect(container.textContent).toBe("")
  })
})
