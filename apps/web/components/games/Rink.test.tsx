import { render } from "@testing-library/react"
import { describe, expect, it } from "vitest"
import Rink, { FACEOFF_DOT } from "./Rink"

describe("Rink", () => {
  it("draws the eight red faceoff dots pale, so they never look like high-danger shots", () => {
    const { container } = render(<Rink label="rink" />)
    const dots = [...container.querySelectorAll('circle[r="1"]')]
    expect(dots).toHaveLength(8)
    dots.forEach((dot) => expect(dot.getAttribute("fill")).toBe(FACEOFF_DOT))
  })
})
