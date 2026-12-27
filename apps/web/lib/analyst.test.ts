import { describe, expect, it } from "vitest"
import { historyFor, type Message } from "./analyst"

const turn = (i: number): Message[] => [
  { role: "user", content: `question ${i}` },
  { role: "assistant", content: `answer ${i}` },
]

describe("historyFor", () => {
  it("sends only the most recent messages the route accepts, however long the chat runs", () => {
    const chat: Message[] = [{ role: "assistant", content: "Hey!" }, ...[1, 2, 3, 4, 5, 6].flatMap(turn)]

    const history = historyFor(chat)

    expect(history).toHaveLength(8)
    expect(history[0]).toEqual({ role: "user", content: "question 3" })
    expect(history.at(-1)).toEqual({ role: "assistant", content: "answer 6" })
  })

  it("leaves out the greeting, site notices and empty answers", () => {
    const chat: Message[] = [
      { role: "assistant", content: "Hey!" },
      { role: "user", content: "question 1" },
      { role: "assistant", content: "Too many questions at once.", error: true },
      { role: "user", content: "question 2" },
      { role: "assistant", content: "" },
    ]

    expect(historyFor(chat)).toEqual([
      { role: "user", content: "question 1" },
      { role: "user", content: "question 2" },
    ])
  })
})
