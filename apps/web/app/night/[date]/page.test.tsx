import { render, screen } from "@testing-library/react"
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest"
import { night } from "@/lib/test-fixtures"
import NightPage from "./page"

vi.mock("next/server", () => ({ connection: async () => {} }))
vi.mock("next/navigation", () => ({ notFound: () => { throw new Error("NEXT_NOT_FOUND") } }))

const archive = { season: "20262027", nights: [
  { date: "2026-12-28", winner: night().winner },
  { date: "2026-12-27", winner: night().winner },
] }

// Answers by path: the night asked for, the latest night and the archive.
function api(nightStatus: number, body: unknown = night()) {
  vi.stubGlobal("fetch", vi.fn(async (url: string) => {
    if (url.endsWith("/api/nights")) return new Response(JSON.stringify(archive))
    if (url.endsWith("/latest")) return new Response(JSON.stringify(night()))
    return new Response(JSON.stringify(body), { status: nightStatus })
  }))
}

const page = async (date: string) => render(await NightPage({ params: Promise.resolve({ date }) }))

describe("night page", () => {
  beforeEach(() => vi.spyOn(console, "error").mockImplementation(() => {}))
  afterEach(() => {
    vi.unstubAllGlobals()
    vi.restoreAllMocks()
  })

  it("shows the winner with the scoring rubric, the night's extras and the other nights", async () => {
    api(200)
    await page("2026-12-28")

    expect(screen.getByRole("heading", { level: 1 }).textContent).toBe("Monday, December 28")
    const winner = screen.getByRole("region", { name: "Goalie of the Night" })
    expect(winner.textContent).toContain("Alex Nedeljkovic")
    expect(winner.textContent).toContain("Scoring rubric")
    expect(winner.textContent).toContain("Shutout+1.00")
    expect(screen.getByRole("region", { name: "Save of the night" }).querySelector("a")?.getAttribute("href")).toBe("/games/2026020621#shot-map")
    expect(screen.getByRole("region", { name: "Rough night" }).textContent).toContain("Andrei Vasilevskiy")
    expect(screen.getByRole("region", { name: "The rest of the night" }).textContent).toContain("Justus Annunen")
    expect(screen.getByRole("link", { name: "← Dec 27" }).getAttribute("href")).toBe("/night/2026-12-27")
    expect(screen.queryByText(/live feed/)).toBeNull()
  })

  it("says when the numbers come from the live feed", async () => {
    api(200, night({ source: "live" }))
    await page("2026-12-28")
    expect(screen.getByText(/From the NHL's live feed/)).toBeTruthy()
  })

  it("says a night still being played isn't decided yet", async () => {
    api(409)
    await page("2026-12-29")
    expect(screen.getByText(/Not every game on this night has finished yet/)).toBeTruthy()
    expect(screen.queryByRole("region", { name: "Goalie of the Night" })).toBeNull()
  })

  it("is not found for a day without games", async () => {
    api(404)
    await expect(page("2026-07-04")).rejects.toThrow("NEXT_NOT_FOUND")
  })

  it("fails to the error screen when the API is down", async () => {
    api(503)
    await expect(page("2026-12-28")).rejects.toThrow("503")
  })
})
