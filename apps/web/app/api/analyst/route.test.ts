import { beforeEach, describe, expect, it, vi } from "vitest"

const { checkRateLimit, stream } = vi.hoisted(() => ({ checkRateLimit: vi.fn(), stream: vi.fn() }))
vi.mock("@vercel/firewall", () => ({ checkRateLimit }))
vi.mock("@anthropic-ai/sdk", () => ({
  default: class {
    messages = { stream }
  },
}))

import { POST } from "./route"

const send = (body: BodyInit, headers: Record<string, string> = {}) =>
  POST(new Request("https://site.test/api/analyst", {
    method: "POST",
    headers: { "content-type": "application/json", ...headers },
    body,
    duplex: "half",
  } as RequestInit) as never)

const ask = () => send(JSON.stringify({ question: "Who is the best goalie?", history: [] }))

/** A body streamed in chunks with no Content-Length, the way a client can dodge a header check. */
const chunked = (bytes: number) =>
  new ReadableStream<Uint8Array>({
    start(controller) {
      for (let sent = 0; sent < bytes; sent += 1024) controller.enqueue(new Uint8Array(1024).fill(32))
      controller.close()
    },
  })

const goalie = {
  player: {
    firstName: { default: "Linus" }, lastName: { default: "Ullmark" }, team: { commonName: { default: "Senators" } },
    gamesPlayed: 23, wins: 18, losses: 4, overtimeLosses: 1, goalsAgainstAvg: 1.78, savePctg: 0.928,
  },
}

describe("Analyst route", () => {
  beforeEach(() => {
    checkRateLimit.mockReset().mockResolvedValue({ rateLimited: false })
    stream.mockReset().mockReturnValue((async function* () {
      yield { type: "content_block_delta", delta: { type: "text_delta", text: "Ullmark." } }
    })())
    vi.stubGlobal("fetch", vi.fn(async () => Response.json([goalie])))
  })

  it("checks the analyst-chat rule before answering", async () => {
    const res = await ask()

    expect(res.status).toBe(200)
    expect(await res.text()).toBe("Ullmark.")
    expect(checkRateLimit.mock.calls.map(([id]) => id)).toEqual(["analyst-chat"])
  })

  it("tells a rate-limited visitor to take a break, without calling Claude", async () => {
    checkRateLimit.mockResolvedValue({ rateLimited: true })

    const res = await ask()

    expect(res.status).toBe(429)
    expect(await res.text()).toMatch(/take a break/)
    expect(res.headers.get("X-Analyst-Notice")).toBe("1")
    expect(stream).not.toHaveBeenCalled()
  })

  it("refuses while the rule is missing, so a forgotten rule can't leave it unprotected", async () => {
    checkRateLimit.mockResolvedValue({ rateLimited: false, error: "not-found" })

    expect((await ask()).status).toBe(503)
    expect(stream).not.toHaveBeenCalled()
  })

  it("refuses a body past the size limit even when no Content-Length says so", async () => {
    const res = await send(chunked(64 * 1024))

    expect(res.status).toBe(413)
    expect(stream).not.toHaveBeenCalled()
  })

  it("refuses a body that isn't JSON", async () => {
    expect((await send("not json")).status).toBe(400)
  })

  it("breaks the answer, rather than ending it quietly, when Claude fails partway", async () => {
    const error = vi.spyOn(console, "error").mockImplementation(() => {})
    stream.mockReturnValue((async function* () {
      yield { type: "content_block_delta", delta: { type: "text_delta", text: "Ullm" } }
      throw new Error("overloaded")
    })())

    const res = await ask()

    expect(res.status).toBe(200)
    await expect(res.text()).rejects.toThrow()
    expect(error).toHaveBeenCalledWith("Analyst answer failed partway", expect.any(Error))
    error.mockRestore()
  })

  it("answers with a proper error, not a broken reply, when Claude fails before saying anything", async () => {
    const error = vi.spyOn(console, "error").mockImplementation(() => {})
    stream.mockReturnValue((async function* () {
      throw new Error("overloaded")
    })())

    const res = await ask()

    expect(res.status).toBe(500)
    expect(await res.text()).toBe("Something went wrong. Please try again.")
    error.mockRestore()
  })

  it("sends the goalie data as compact JSON", async () => {
    await ask()

    const data: string = stream.mock.calls[0][0].messages[0].content
    expect(data).toContain('{"name":"Linus Ullmark","team":"Senators"')
    expect(data).not.toContain("\n  ")
  })

  it("answers with an error, not an empty reply, when Claude returns no text", async () => {
    stream.mockReturnValue((async function* () {})())

    const res = await ask()

    expect(res.status).toBe(502)
    expect(res.headers.get("X-Analyst-Notice")).toBe("1")
  })

  it("stops Claude when the visitor leaves mid-answer", async () => {
    const error = vi.spyOn(console, "error").mockImplementation(() => {})
    stream.mockImplementation((_params: unknown, { signal }: { signal: AbortSignal }) => (async function* () {
      yield { type: "content_block_delta", delta: { type: "text_delta", text: "Ullm" } }
      await new Promise((_, reject) => signal.addEventListener("abort", () => reject(new Error("aborted"))))
    })())

    const res = await ask()
    const reader = res.body!.getReader()
    await reader.read()
    await reader.cancel()

    const { signal } = stream.mock.calls[0][1] as { signal: AbortSignal }
    expect(signal.aborted).toBe(true)
    await new Promise((resolve) => setTimeout(resolve, 0))
    expect(error).not.toHaveBeenCalled()
    error.mockRestore()
  })
})
