import { beforeEach, describe, expect, it, vi } from "vitest"

const { checkRateLimit, stream } = vi.hoisted(() => ({ checkRateLimit: vi.fn(), stream: vi.fn() }))
vi.mock("@vercel/firewall", () => ({ checkRateLimit }))
vi.mock("@anthropic-ai/sdk", () => ({
  default: class {
    messages = { stream }
  },
}))

import { POST } from "./route"

const ask = () =>
  POST(new Request("https://site.test/api/analyst", {
    method: "POST",
    headers: { "content-type": "application/json" },
    body: JSON.stringify({ question: "Who is the best goalie?", history: [] }),
  }) as never)

const goalie = {
  player: {
    firstName: { default: "Linus" }, lastName: { default: "Ullmark" }, team: { commonName: { default: "Senators" } },
    gamesPlayed: 23, wins: 18, losses: 4, overtimeLosses: 1, goalsAgainstAvg: 1.78, savePctg: 0.928,
  },
}

describe("Analyst route", () => {
  beforeEach(() => {
    checkRateLimit.mockReset().mockResolvedValue({ rateLimited: false })
    stream.mockReset().mockResolvedValue((async function* () {
      yield { type: "content_block_delta", delta: { type: "text_delta", text: "Ullmark." } }
    })())
    vi.stubGlobal("fetch", vi.fn(async () => Response.json([goalie])))
  })

  it("checks both the per-minute and the hourly limit", async () => {
    const res = await ask()

    expect(res.status).toBe(200)
    expect(await res.text()).toBe("Ullmark.")
    expect(checkRateLimit.mock.calls.map(([id]) => id)).toEqual(["analyst-chat", "analyst-hourly"])
  })

  it("turns the visitor away without calling Claude once the hourly cap is hit", async () => {
    checkRateLimit.mockImplementation(async (id: string) => ({ rateLimited: id === "analyst-hourly" }))

    expect((await ask()).status).toBe(429)
    expect(stream).not.toHaveBeenCalled()
  })

  it("refuses while either rule is missing, so a forgotten rule can't leave it unprotected", async () => {
    checkRateLimit.mockImplementation(async (id: string) =>
      id === "analyst-hourly" ? { rateLimited: false, error: "not-found" } : { rateLimited: false })

    expect((await ask()).status).toBe(503)
    expect(stream).not.toHaveBeenCalled()
  })

  it("sends the goalie data as compact JSON", async () => {
    await ask()

    const data: string = stream.mock.calls[0][0].messages[0].content
    expect(data).toContain('{"name":"Linus Ullmark","team":"Senators"')
    expect(data).not.toContain("\n  ")
  })
})
