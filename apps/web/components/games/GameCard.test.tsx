import { render, screen } from "@testing-library/react"
import { describe, expect, it } from "vitest"
import { gameSummary, goalieLine, liveState, teamSide } from "@/lib/test-fixtures"
import GameCard from "./GameCard"

const goalies = (name: string) => [goalieLine({ name, saves: 9, shotsAgainst: 11 })]

describe("GameCard", () => {
  it("shows a stored game's final", () => {
    render(<GameCard game={gameSummary({ lastPeriodType: "OT" })} />)
    expect(screen.getByText("Final · OT")).toBeTruthy()
    expect(screen.getByRole("link").getAttribute("aria-label")).toBe("Kings 1 at Canucks 2, open shot maps")
  })

  it("shows a live game's score, clock and starters", () => {
    render(<GameCard game={gameSummary({ away: teamSide({ name: "Kings", score: 1, goalies: goalies("Anton Forsberg") }) })} live={liveState()} />)
    expect(screen.getByText("Live")).toBeTruthy()
    expect(screen.getByText("2nd · 08:14")).toBeTruthy()
    expect(screen.getByText("Anton Forsberg").parentElement!.textContent).toBe("Anton Forsberg· 9 saves on 11")
    expect(screen.getByRole("link").getAttribute("aria-label")).toMatch(/, live, open shot maps$/)
  })

  it("shows the start time before puck drop, with no score or goalie, since starters aren't known", () => {
    const game = gameSummary({
      gameState: "FUT",
      away: teamSide({ name: "Kings", score: null, goalies: goalies("Anton Forsberg") }),
      home: teamSide({ name: "Canucks", score: null }),
    })
    render(<GameCard game={game} live={liveState({ gameState: "FUT", period: null, clock: null })} />)
    expect(screen.getByText(/^Starts/)).toBeTruthy()
    expect(screen.getByRole("time").getAttribute("dateTime")).toBe("2026-12-29T03:00:00Z")
    expect(screen.queryByText(/Forsberg/)).toBeNull()
    expect(screen.getByText("Goalies")).toBeTruthy()
  })

  it("reads the abbreviation to screen readers when a name is missing", () => {
    const game = gameSummary({ away: teamSide({ abbreviation: "UTA", name: null, score: 1 }), home: teamSide({ abbreviation: "VAN", name: null, score: 2 }) })
    render(<GameCard game={game} />)
    expect(screen.getByRole("link").getAttribute("aria-label")).toBe("UTA 1 at VAN 2, open shot maps")
  })

  it("marks a finished game from the live feed as final", () => {
    render(<GameCard game={gameSummary({ gameState: "OFF", lastPeriodType: "SO" })} live={liveState({ gameState: "OFF" })} />)
    expect(screen.getByText("Final · SO")).toBeTruthy()
    expect(screen.queryByText("Live")).toBeNull()
  })
})
