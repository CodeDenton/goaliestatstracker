import Link from "next/link"
import GoalieAvatar from "@/components/games/GoalieAvatar"
import { shortNight, type ArchivedNight } from "@/lib/nights"

/** Every night of the season so far, newest first, with its winner. */
const NightArchive = ({ nights, current }: { nights: ArchivedNight[]; current?: string }) => (
  <section aria-label="This season's nights" className="flex flex-col gap-3">
    <h2 className="text-xs font-semibold uppercase tracking-[0.08em] text-muted">This season</h2>
    <ul className="grid grid-cols-1 gap-2 sm:grid-cols-2 lg:grid-cols-3">
      {nights.map(({ date, winner }) => (
        <li key={date}>
          <Link
            href={`/night/${date}`}
            aria-current={date === current ? "page" : undefined}
            className={`flex items-center gap-3 rounded-xl border bg-card px-3 py-2 transition-colors hover:border-cocoa ${
              date === current ? "border-cocoa" : "border-line"
            }`}
          >
            <span className="w-14 shrink-0 text-sm font-medium text-muted">{shortNight(date)}</span>
            <GoalieAvatar name={winner.name} src={winner.headshot} team={winner.team} size={28} />
            <span className="min-w-0 flex-1 truncate text-sm font-medium text-ink">{winner.name ?? winner.team}</span>
            <span className="font-mono text-xs text-muted">{winner.score.toFixed(2)}</span>
          </Link>
        </li>
      ))}
    </ul>
  </section>
)

export default NightArchive
