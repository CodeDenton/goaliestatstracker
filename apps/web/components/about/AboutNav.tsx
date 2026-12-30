"use client"

import { useEffect, useState } from "react"

/** The page's sections, with the one being read highlighted. */
const AboutNav = ({ sections }: { sections: { id: string; title: string }[] }) => {
  const [active, setActive] = useState(sections[0]?.id)
  useEffect(() => {
    // A section counts as being read once its top passes the upper third of the screen.
    const observer = new IntersectionObserver(
      (entries) => {
        const visible = entries.filter((e) => e.isIntersecting).sort((a, b) => a.boundingClientRect.top - b.boundingClientRect.top)
        if (visible[0]) setActive(visible[0].target.id)
      },
      { rootMargin: "-20% 0px -65% 0px" },
    )
    for (const { id } of sections) {
      const el = document.getElementById(id)
      if (el) observer.observe(el)
    }
    return () => observer.disconnect()
  }, [sections])

  return (
    <nav aria-label="On this page" className="sticky top-24 flex flex-col gap-0.5 border-l border-line">
      {sections.map(({ id, title }) => (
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
