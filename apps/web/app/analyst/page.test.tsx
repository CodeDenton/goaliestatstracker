import { fireEvent, render, screen } from "@testing-library/react"
import { afterEach, describe, expect, it, vi } from "vitest"
import AnalystPage from "./page"

describe("AnalystPage", () => {
  afterEach(() => vi.unstubAllGlobals())

  it("sends a suggested question as soon as it's clicked, and shows the answer", async () => {
    const fetch = vi.fn(async () => new Response("Shesterkin leads at .930."))
    vi.stubGlobal("fetch", fetch)
    render(<AnalystPage />)

    fireEvent.click(screen.getByRole("button", { name: "Who has the best save percentage this season?" }))

    expect(await screen.findByText("Shesterkin leads at .930.")).toBeTruthy()
    expect(JSON.parse((fetch.mock.calls[0] as unknown as [string, RequestInit])[1].body as string))
      .toEqual({ question: "Who has the best save percentage this season?", history: [] })
    // The suggestions make way once the conversation starts.
    expect(screen.queryByText("Try one of these")).toBeNull()
  })
})
