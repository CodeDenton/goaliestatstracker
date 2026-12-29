import { render, screen } from "@testing-library/react"
import { describe, expect, it } from "vitest"
import { gsaxColor } from "@/lib/gsax"
import { goalieLine, teamSide } from "@/lib/test-fixtures"
import GoalieRow from "./GoalieRow"

const swayman = (gsax: number | null) => goalieLine({
  goalieId: 2, name: "Jeremy Swayman", decision: "W", shotsAgainst: 30, saves: 28, goalsAgainst: 2, savePctg: 28 / 30, gsax,
})

describe("GoalieRow", () => {
  it("shows the game's goals saved above expected, coloured on a game scale", () => {
    render(<GoalieRow goalie={swayman(1.42)} team={teamSide()} reverse={false} />)
    const gsax = screen.getByText("+1.4 GSAx")
    expect(gsax.style.color).toBe(hexToRgb(gsaxColor(1.42, "game")))
  })

  it("leaves it out when the goalie's shots weren't scored", () => {
    render(<GoalieRow goalie={swayman(null)} team={teamSide()} reverse={false} />)
    expect(screen.queryByText(/GSAx/)).toBeNull()
    expect(screen.getByText("28 saves on 30 shots · 2 GA")).toBeTruthy()
  })

  it("adds extra lines such as high-danger saves", () => {
    render(<GoalieRow goalie={swayman(1.42)} team={teamSide()} reverse={false} details={["High danger: 6 of 7 saved"]} />)
    expect(screen.getByText("High danger: 6 of 7 saved")).toBeTruthy()
  })
})

const hexToRgb = (hex: string) => {
  const [r, g, b] = [1, 3, 5].map((i) => parseInt(hex.slice(i, i + 2), 16))
  return `rgb(${r}, ${g}, ${b})`
}
