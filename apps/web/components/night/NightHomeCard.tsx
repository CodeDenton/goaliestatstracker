import Link from "next/link"
import GoalieAvatar from "@/components/games/GoalieAvatar"
import { rubricChips, shortNight, type Night } from "@/lib/nights"

/**
 * Last night's winner on the home page, linking to the recap: the one dark band on the page, in the look of
 * the About hero and the night's share card. Hidden when there's none or the API failed.
 */
const NightHomeCard = ({ night }: { night: Night | null }) => {
  const pick = night?.winner
  if (!night || !pick) return null
  const highlights = [...rubricChips(pick.rubric)].sort((a, b) => b.points - a.points).slice(0, 3)
  return (
    <div className="mx-auto max-w-7xl px-6 pt-6">
      <Link
        href={`/night/${night.date}`}
        aria-label={`Goalie of the Night, ${shortNight(night.date)}: ${pick.name ?? pick.team}`}
        className="group relative flex flex-wrap items-center gap-x-6 gap-y-4 overflow-hidden rounded-2xl bg-cocoa-dark px-6 py-6 text-white transition-colors hover:bg-cocoa md:px-8"
      >
        {/* The crease from the site's icon, faint behind the link. */}
        <svg aria-hidden viewBox="0 0 400 140" className="pointer-events-none absolute right-24 bottom-0 hidden h-full text-white/10 lg:block">
          <path d="M80 140 A120 120 0 0 1 320 140" fill="none" stroke="currentColor" strokeWidth="3" />
          <path d="M150 140 L150 100 Q200 82 250 100 L250 140" fill="none" stroke="currentColor" strokeWidth="2" />
        </svg>

        <GoalieAvatar name={pick.name} src={pick.headshot} team={pick.team} size={72} />
        <span className="relative flex min-w-0 flex-col gap-1">
          <span className="text-sm text-white/60">Goalie of the Night · {shortNight(night.date)}</span>
          <span className="text-2xl font-medium tracking-tight">{pick.name ?? pick.team}</span>
          <span className="text-sm text-white/75">
            {pick.team} · {pick.saves} saves on {pick.shotsAgainst}
          </span>
        </span>
        <ul className="relative hidden flex-1 flex-wrap gap-x-4 gap-y-1 text-sm text-white/75 md:flex">
          {highlights.map((h) => <li key={h.input}>{h.label}</li>)}
        </ul>
        <span className="relative ml-auto text-sm font-medium text-white">
          See the night <span aria-hidden className="inline-block transition-transform group-hover:translate-x-0.5">→</span>
        </span>
      </Link>
    </div>
  )
}

export default NightHomeCard
