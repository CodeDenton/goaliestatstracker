import { render, screen } from "@testing-library/react"
import { describe, expect, it } from "vitest"
import { gameSummary, goalieLine, liveState, teamSide } from "@/lib/test-fixtures"
import LiveStrip from "./LiveStrip"

const liveGame = gameSummary({
  away: teamSide({ abbreviation: "LAK", score: 1, goalies: [goalieLine({ goalieId: 1, name: "Anton Forsberg", gsax: -0.7 })] }),
  home: teamSide({ abbreviation: "VAN", score: 2, goalies: [goalieLine({ goalieId: 2, name: "Kevin Lankinen", gsax: 0.94 })] }),
})

describe("LiveStrip", () => {
  it("lists live games with the score, clock and the best goalie, linking to each game", () => {
    render(<LiveStrip today={{ date: "2026-12-28", games: [
      { game: liveGame, live: liveState() },
      { game: gameSummary({ gameId: 2 }), live: liveState({ gameState: "FUT" }) },
      { game: gameSummary({ gameId: 3 }), live: liveState({ gameState: "OFF" }) },
    ] }} />)

    const links = screen.getAllByRole("link")
    expect(links).toHaveLength(1)
    expect(links[0].getAttribute("href")).toBe("/games/2026020625")
    expect(links[0].textContent).toBe("LiveLAK 1–2 VAN2nd · 08:14· Kevin Lankinen +0.9 GSAx")
  })

  it("is hidden when nothing is live or the live feed is down", () => {
    const { container, rerender } = render(<LiveStrip today={{ date: "2026-12-28", games: [{ game: liveGame, live: liveState({ gameState: "FINAL" }) }] }} />)
    expect(container.innerHTML).toBe("")
    rerender(<LiveStrip today={null} />)
    expect(container.innerHTML).toBe("")
  })
})
