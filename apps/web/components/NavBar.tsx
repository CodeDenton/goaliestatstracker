"use client"
import { useState } from "react"
import Link from "next/link"
import { usePathname } from "next/navigation"

const links = [
  { href: "/", label: "Goalies" },
  { href: "/games", label: "Games" },
  { href: "/analyst", label: "AI Analyst" },
  { href: "/about", label: "About" },
]

const Navbar = () => {
  const pathname = usePathname()
  const [open, setOpen] = useState(false)
  // A game page (/games/123) still highlights Games, and a goalie's profile highlights Goalies.
  const isActive = (href: string) => (href === "/" ? pathname === "/" || pathname.startsWith("/goalies") : pathname.startsWith(href))

  return (
    <nav className="sticky top-0 z-50 border-b border-line bg-paper">
      <div className="mx-auto flex max-w-7xl items-center justify-between px-6 py-4">
        <div className="flex items-baseline gap-2">
          <Link href="/" className="text-xl font-semibold tracking-tight text-cocoa transition-colors hover:text-cocoa-dark">
            CreaseVision
          </Link>
          <span className="text-sm text-faint">by Denton</span>
        </div>

        <div className="hidden items-center gap-8 text-sm md:flex">
          {links.map(({ href, label }) => (
            <Link
              key={href}
              href={href}
              aria-current={isActive(href) ? "page" : undefined}
              className={`border-b-2 py-1 transition-colors ${
                isActive(href) ? "border-cocoa font-medium text-ink" : "border-transparent text-muted hover:text-ink"
              }`}
            >
              {label}
            </Link>
          ))}
        </div>

        <button
          type="button"
          aria-expanded={open}
          aria-controls="mobile-nav"
          aria-label={open ? "Close menu" : "Open menu"}
          onClick={() => setOpen((o) => !o)}
          className="-mr-2 flex h-10 w-10 items-center justify-center rounded-lg text-ink transition-colors hover:bg-sand/60 md:hidden"
        >
          <svg aria-hidden viewBox="0 0 18 18" className="h-[18px] w-[18px]" fill="none" stroke="currentColor" strokeWidth="1.5" strokeLinecap="round">
            {open ? <path d="M4 4l10 10M14 4L4 14" /> : <path d="M3 5h12M3 9h12M3 13h12" />}
          </svg>
        </button>
      </div>

      {open && (
        <div id="mobile-nav" className="border-t border-line px-6 py-2 md:hidden">
          {links.map(({ href, label }) => (
            <Link
              key={href}
              href={href}
              onClick={() => setOpen(false)}
              aria-current={isActive(href) ? "page" : undefined}
              className={`flex h-11 items-center text-base transition-colors ${
                isActive(href) ? "font-medium text-ink" : "text-muted hover:text-ink"
              }`}
            >
              {label}
            </Link>
          ))}
        </div>
      )}
    </nav>
  )
}

export default Navbar
