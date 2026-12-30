import { fireEvent, render, screen } from "@testing-library/react"
import { describe, expect, it, vi } from "vitest"
import Navbar from "./NavBar"

vi.mock("next/navigation", () => ({ usePathname: () => "/games/2025020001" }))

describe("Navbar", () => {
  it("opens the phone menu and closes it once a link is picked", () => {
    render(<Navbar />)
    expect(document.getElementById("mobile-nav")).toBeNull()

    fireEvent.click(screen.getByRole("button", { name: "Open menu" }))
    const menu = document.getElementById("mobile-nav")!
    const games = Array.from(menu.querySelectorAll("a")).find((a) => a.textContent === "Games")!
    expect(games.getAttribute("aria-current")).toBe("page")

    fireEvent.click(games)
    expect(document.getElementById("mobile-nav")).toBeNull()
  })
})
