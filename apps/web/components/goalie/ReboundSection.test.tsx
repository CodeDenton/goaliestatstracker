import { render, screen } from "@testing-library/react"
import { describe, expect, it } from "vitest"
import ReboundSection from "./ReboundSection"
import type { ReboundControl } from "@/lib/goalies"

const stats = (over: Partial<ReboundControl> = {}): ReboundControl => ({
  saves: 600, freezes: 221, rebounds: 56, freezesPer100: 36.9, expectedFreezesPer100: 28.2, reboundsPer100: 9.4,
  expectedReboundsPer100: 11.8, reboundsPrevented: 14.4, goalsSaved: 0.74, freezeRank: 1, reboundRank: 9, rankedGoalies: 60, minSaves: 250,
  firstShots: 15, firstShotGoals: 4, ...over,
})

describe("ReboundSection", () => {
  it("shows each rate against the league on the same shots, with ranks", () => {
    render(<ReboundSection stats={stats()} firstName="Sebastian" />)
    expect(screen.getByText("36.9")).toBeTruthy()
    expect(screen.getByText("+8.7")).toBeTruthy()
    // Fewer rebounds than the league is good, shown as a negative gap.
    expect(screen.getByText("−2.4")).toBeTruthy()
    expect(screen.getByText("+0.7")).toBeTruthy()
    expect(screen.getByText(/14 fewer rebounds than expected/)).toBeTruthy()
    expect(screen.getByText("1st")).toBeTruthy()
    expect(screen.getByText("9th")).toBeTruthy()
    expect(screen.getByText("11 of 15")).toBeTruthy()
    expect(screen.queryByText(/Ranked from/)).toBeNull()
  })

  it("never shows a sign on a number that rounds to zero", () => {
    render(<ReboundSection stats={stats({ goalsSaved: 0.04 })} firstName="Sebastian" />)
    expect(screen.getByText("0.0")).toBeTruthy()
  })

  it("explains why a goalie under the floor isn't ranked", () => {
    render(<ReboundSection stats={stats({ saves: 120, freezeRank: null, reboundRank: null })} firstName="Sebastian" />)
    expect(screen.getAllByText("Not ranked")).toHaveLength(2)
    expect(screen.getByText("Ranked from 250 saves. Sebastian has made 120 so far.")).toBeTruthy()
  })

  it("shows nothing before any save has an outcome", () => {
    const { container } = render(<ReboundSection stats={stats({ saves: 0, freezesPer100: null, expectedFreezesPer100: null,
      reboundsPer100: null, expectedReboundsPer100: null, reboundsPrevented: null, goalsSaved: null, freezeRank: null, reboundRank: null })} firstName="Sebastian" />)
    expect(container.innerHTML).toBe("")
  })
})
