"use client"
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

  return (
    <nav className="sticky top-0 z-50 border-b border-line bg-paper">
        <div className="max-w-7xl mx-auto px-6 py-4 flex items-center justify-between">
          <div className="flex items-center gap-3">
            <Link href="/" className="text-xl font-bold tracking-tight text-cocoa transition-colors duration-200 hover:text-[#8f6646]">
              CreaseVision
            </Link>
            <span className="font-serif italic text-base text-muted pt-1 font-normal tracking-wide">
              by Denton
            </span>
          </div>
          <div className="flex items-center gap-8 text-sm">
            {links.map(({ href, label }) => {
              // A game page (/games/123) still highlights Games.
              const active = href === "/" ? pathname === "/" : pathname.startsWith(href)
              return (
                <Link
                  key={href}
                  href={href}
                  aria-current={active ? "page" : undefined}
                  className={`py-1 transition-colors ${
                    active
                      ? "text-ink font-semibold border-b-2 border-cocoa"
                      : "text-muted hover:text-ink border-b-2 border-transparent"
                  }`}
                >
                  {label}
                </Link>
              )
            })}
          </div>
        </div>
      </nav>
  );
};

export default Navbar
