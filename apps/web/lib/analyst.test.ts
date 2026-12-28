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

  it("shortens a long answer to what the route accepts, so it can't lock the chat", () => {
    const chat: Message[] = [
      { role: "assistant", content: "Hey!" },
      { role: "user", content: "compare everyone" },
      { role: "assistant", content: "x".repeat(4_000) },
    ]

    expect(historyFor(chat)[1].content).toHaveLength(2_000)
  })

  it("leaves out an answer that broke off partway", () => {
    const chat: Message[] = [
      { role: "assistant", content: "Hey!" },
      { role: "user", content: "question 1" },
      { role: "assistant", content: "Ullmark has the best sa", incomplete: true },
    ]

    expect(historyFor(chat)).toEqual([{ role: "user", content: "question 1" }])
  })

  it("starts on a question when the cut falls between a question and its answer", () => {
    // Question 2's answer was a notice, so the newest 8 real messages start with "answer 1".
    const chat: Message[] = [
      { role: "assistant", content: "Hey!" },
      ...turn(1),
      { role: "user", content: "question 2" },
      { role: "assistant", content: "Too many questions.", error: true },
      ...[3, 4, 5].flatMap(turn),
    ]

    const history = historyFor(chat)

    expect(history[0]).toEqual({ role: "user", content: "question 2" })
    expect(history).toHaveLength(7)
  })
})
