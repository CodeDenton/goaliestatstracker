import { render, screen } from "@testing-library/react"
import userEvent from "@testing-library/user-event"
import { describe, expect, it, vi } from "vitest"
import GoalieTable from "./GoalieTable"
import type { GoalieStats } from "@/lib/goalies"

const goalie = {
  player: {
    id: 1, firstName: { default: "Linus" }, lastName: { default: "Ullmark" }, headshot: null, sweaterNumber: 35,
    team: { abbrev: "OTT", commonName: { default: "Senators" } },
    gamesPlayed: 23, wins: 18, losses: 4, overtimeLosses: 1, savePctg: 0.928, goalsAgainstAvg: 1.78,
  },
  shotLocationSummary: [{ locationCode: "all", saves: 516, goalsAgainst: 40, savePctg: 0.928, savePctgLeagueAvg: 0.89, savePctgPercentile: 1 }],
  shotLocationDetails: [],
  gsax: null,
} as unknown as GoalieStats

describe("GoalieTable", () => {
  it("shows each goalie's stats and marks the sorted column", () => {
    render(<GoalieTable goalies={[goalie]} sortId="gaa" reversed={false} onSort={() => {}} />)

    expect(screen.getByRole("link", { name: /Linus Ullmark/ }).getAttribute("href")).toBe("/goalies/1")
    expect(screen.getByText("18–4–1")).toBeTruthy()
    // Lower GAA is better, so best first is ascending.
    expect(screen.getByRole("columnheader", { name: /^GAA/ }).getAttribute("aria-sort")).toBe("ascending")
    expect(screen.getByRole("columnheader", { name: /^Sv%/ }).getAttribute("aria-sort")).toBeNull()
  })

  it("sorts by a column when its header is clicked", async () => {
    const onSort = vi.fn()
    render(<GoalieTable goalies={[goalie]} sortId="savePctg" reversed={false} onSort={onSort} />)

    await userEvent.click(screen.getByRole("button", { name: /GSAx\/60/ }))

    expect(onSort).toHaveBeenCalledWith("gsaxPer60")
  })
})
