import { render } from "@testing-library/react"
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest"
import LiveRefresher, { REFRESH_MS } from "./LiveRefresher"

const refresh = vi.fn()
vi.mock("next/navigation", () => ({ useRouter: () => ({ refresh }) }))

const setHidden = (hidden: boolean) => {
  Object.defineProperty(document, "hidden", { configurable: true, get: () => hidden })
  document.dispatchEvent(new Event("visibilitychange"))
}

describe("LiveRefresher", () => {
  beforeEach(() => {
    vi.useFakeTimers()
    refresh.mockClear()
    setHidden(false)
  })
  afterEach(() => vi.useRealTimers())

  it("refreshes the page every 30 seconds while the game is live", () => {
    render(<LiveRefresher live />)
    vi.advanceTimersByTime(REFRESH_MS * 3)
    expect(refresh).toHaveBeenCalledTimes(3)
  })

  it("stops once the page renders the game as finished", () => {
    const { rerender } = render(<LiveRefresher live />)
    rerender(<LiveRefresher live={false} />)
    vi.advanceTimersByTime(REFRESH_MS * 3)
    expect(refresh).not.toHaveBeenCalled()
  })

  it("pauses in a hidden tab and catches up when it's shown again", () => {
    render(<LiveRefresher live />)
    setHidden(true)
    vi.advanceTimersByTime(REFRESH_MS * 3)
    expect(refresh).not.toHaveBeenCalled()

    setHidden(false)
    expect(refresh).toHaveBeenCalledTimes(1)
    vi.advanceTimersByTime(REFRESH_MS)
    expect(refresh).toHaveBeenCalledTimes(2)
  })
})
