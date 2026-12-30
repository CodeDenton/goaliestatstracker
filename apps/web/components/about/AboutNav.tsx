"use client"

import { useEffect, useState } from "react"
import { SECTIONS } from "@/components/Methodology"

/** The page's sections, with the one being read highlighted. */
const AboutNav = () => {
  const [active, setActive] = useState<string>(SECTIONS[0].id)
  useEffect(() => {
    // The band from 20% to 35% down the screen: whichever section crosses it is the one being read.
    const observer = new IntersectionObserver((entries) => {
      const hit = entries.find((e) => e.isIntersecting)
      if (hit) setActive(hit.target.id)
    }, { rootMargin: "-20% 0px -65% 0px" })
    for (const { id } of SECTIONS) {
      const el = document.getElementById(id)
      if (el) observer.observe(el)
    }
    return () => observer.disconnect()
  }, [])

  return (
    <nav aria-label="On this page" className="sticky top-24 flex flex-col gap-0.5 border-l border-line">
      {SECTIONS.map(({ id, title }) => (
        <a key={id} href={`#${id}`} aria-current={active === id ? "true" : undefined}
          className={`-ml-px border-l-2 py-1.5 pl-4 text-sm transition-colors ${
            active === id ? "border-cocoa font-semibold text-ink" : "border-transparent text-muted hover:text-ink"}`}>
          {title}
        </a>
      ))}
    </nav>
  )
}

export default AboutNav
