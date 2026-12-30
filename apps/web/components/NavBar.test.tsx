import { fireEvent, render, screen } from "@testing-library/react"
import { describe, expect, it, vi } from "vitest"
import Navbar from "./NavBar"

const path = vi.hoisted(() => ({ current: "/games/2025020001" }))
vi.mock("next/navigation", () => ({ usePathname: () => path.current }))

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

  it("highlights Goalies on a goalie's profile", () => {
    path.current = "/goalies/8476999"
    render(<Navbar />)
    const current = document.querySelector('a[aria-current="page"]')
    expect(current?.textContent).toBe("Goalies")
  })
})
