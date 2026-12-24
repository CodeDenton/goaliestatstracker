import { fireEvent, render, screen } from "@testing-library/react"
import { describe, expect, it, vi } from "vitest"
import ZoneRink from "./ZoneRink"

const zone = (area: string, saves: number, savePctg: number) => ({ area, saves, savePctg, savePctgPercentile: 0.5 })

describe("ZoneRink", () => {
  it("places each zone by its NHL name, whatever order the rows arrive in", () => {
    render(<ZoneRink mode="save" active={null} onActive={() => {}}
      zones={[zone("Crease", 18, 0.75), zone("Behind the Net", 8, 1)]} />)
    expect(screen.getByRole("button", { name: /^Crease: \.750 save percentage on 24 shots/ })).toBeTruthy()
    expect(screen.getByRole("button", { name: /^Behind the net: 1\.000 save percentage on 8 shots/ })).toBeTruthy()
    expect(screen.getByRole("button", { name: /^Low slot: no shots/ })).toBeTruthy()
  })

  it("reports the zone under the pointer so the table can highlight it", () => {
    const onActive = vi.fn()
    render(<ZoneRink mode="shot" active={null} onActive={onActive} zones={[zone("High Slot", 9, 0.9)]} />)
    fireEvent.mouseEnter(screen.getByRole("button", { name: /^High slot/ }))
    expect(onActive).toHaveBeenCalledWith("High Slot")
  })
})
