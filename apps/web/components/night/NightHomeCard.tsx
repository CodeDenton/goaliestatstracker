import Link from "next/link"
import GoalieAvatar from "@/components/games/GoalieAvatar"
import RubricChips from "@/components/night/RubricChips"
import { shortNight, type Night } from "@/lib/nights"

/** Last night's winner on the home page, linking to the recap. Hidden when there's none or the API failed. */
const NightHomeCard = ({ night }: { night: Night | null }) => {
  const pick = night?.winner
  if (!night || !pick) return null
  return (
    <div className="mx-auto max-w-7xl px-6 pt-6">
      <Link
        href={`/night/${night.date}`}
        aria-label={`Goalie of the Night, ${shortNight(night.date)}: ${pick.name ?? pick.team}`}
        className="group flex flex-wrap items-center gap-4 rounded-2xl border border-line bg-card px-5 py-4 transition-colors hover:border-cocoa"
      >
        <GoalieAvatar name={pick.name} src={pick.headshot} team={pick.team} size={56} />
        <span className="flex min-w-0 flex-col gap-0.5">
          <span className="text-xs font-semibold uppercase tracking-[0.08em] text-muted">Goalie of the Night · {shortNight(night.date)}</span>
          <span className="text-lg font-semibold text-ink group-hover:text-cocoa">
            {pick.name ?? pick.team} <span className="font-normal text-muted">· {pick.team} · {pick.saves} saves on {pick.shotsAgainst}</span>
          </span>
        </span>
        <span className="hidden flex-1 md:block">
          <RubricChips rubric={pick.rubric} limit={3} points={false} />
        </span>
        <span className="ml-auto text-sm font-medium text-cocoa">See the night →</span>
      </Link>
    </div>
  )
}

export default NightHomeCard
