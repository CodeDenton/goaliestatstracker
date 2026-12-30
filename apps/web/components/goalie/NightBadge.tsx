import Link from "next/link"
import { shortNight } from "@/lib/nights"

/** "Goalie of the Night ×3" on a profile's dark hero, with a link to each of those nights. Hidden at none. */
const NightBadge = ({ dates }: { dates: string[] }) => {
  if (dates.length === 0) return null
  return (
    <div className="mt-3 flex flex-wrap items-center gap-x-4 gap-y-1 text-sm">
      <span className="inline-flex items-center gap-2 font-medium text-white">
        <svg aria-hidden viewBox="0 0 16 16" className="h-3.5 w-3.5">
          <path d="M8 1.5l1.9 4 4.4.5-3.3 3 .9 4.3L8 11.1l-3.9 2.2.9-4.3-3.3-3 4.4-.5z" fill="currentColor" />
        </svg>
        Goalie of the Night ×{dates.length}
      </span>
      <ul aria-label="Nights won" className="flex flex-wrap gap-x-3 gap-y-1">
        {dates.map((date) => (
          <li key={date}>
            <Link
              href={`/night/${date}`}
              className="text-white/70 underline decoration-white/30 underline-offset-4 transition-colors hover:text-white hover:decoration-white"
            >
              {shortNight(date)}
            </Link>
          </li>
        ))}
      </ul>
    </div>
  )
}

export default NightBadge
