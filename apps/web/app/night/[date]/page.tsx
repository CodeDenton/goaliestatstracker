import type { Metadata } from "next"
import Link from "next/link"
import { notFound } from "next/navigation"
import { connection } from "next/server"
import Breadcrumbs from "@/components/Breadcrumbs"
import NightArchive from "@/components/night/NightArchive"
import { NightRanking, RoughNight, SaveOfTheNightCard } from "@/components/night/NightExtras"
import NightWinner from "@/components/night/NightWinner"
import {
  allNights, fetchLatestNight, fetchNight, fetchNightArchive, neighbours, nightLabel, pickName, shortNight, statLine, type Night,
} from "@/lib/nights"
import { preview } from "@/lib/site"

type Props = { params: Promise<{ date: string }> }

export async function generateMetadata({ params }: Props): Promise<Metadata> {
  const { date } = await params
  const result = await fetchNight(date)
  const winner = result.kind === "night" ? result.night.winner : null
  if (!winner) return preview(`Goalie of the Night · CreaseVision`)
  const who = pickName(winner)
  const title = `Goalie of the Night, ${shortNight(date)}: ${who} · CreaseVision`
  const description = `${who}: ${statLine(winner).join(", ")}.`
  return preview(title, description, { url: `/night/${date}/opengraph-image`, alt: `${who}, Goalie of the Night for ${shortNight(date)}` })
}

// Rendered per visit, like game pages: a night read from the live feed changes once the import stores it, and a
// page cached while games were still on would say "in progress" for good. The data underneath is fetch-cached.
export default async function NightPage({ params }: Props) {
  await connection()
  const { date } = await params
  const [result, archive, latest] = await Promise.all([fetchNight(date), fetchNightArchive(), fetchLatestNight()])
  if (result.kind === "missing") notFound()
  const nights = allNights(archive, latest)
  const { previous, next } = neighbours(nights, date)

  return (
    <main className="mx-auto flex max-w-6xl flex-col gap-7 px-6 pt-7 pb-20 font-sans">
      <Breadcrumbs trail={[{ href: "/night", label: "Goalie of the Night" }, { label: shortNight(date) }]} />

      {/* The other-night links share the label's row, so on a phone they don't wedge between the date and the note. */}
      <header className="animate-rise flex flex-col gap-1">
        <div className="flex items-center justify-between gap-4">
          <p className="text-sm text-muted">Goalie of the Night</p>
          <nav aria-label="Other nights" className="flex gap-2 text-sm">
            {previous && <NightLink date={previous} label={`← ${shortNight(previous)}`} />}
            {next && <NightLink date={next} label={`${shortNight(next)} →`} />}
          </nav>
        </div>
        <h1 className="text-3xl font-medium tracking-tight text-ink">{nightLabel(date)}</h1>
      </header>

      {result.kind === "in-progress" ? (
        <p className="rounded-2xl border border-line bg-card p-6 text-ink-soft">
          Not every game on this night has finished yet. The Goalie of the Night is picked as soon as the last one ends.
        </p>
      ) : (
        <Recap night={result.night} />
      )}

      {nights.length > 0 && <NightArchive nights={nights} current={date} />}
    </main>
  )
}

const NightLink = ({ date, label }: { date: string; label: string }) => (
  <Link href={`/night/${date}`} className="rounded-full border border-line bg-card px-3.5 py-1.5 font-medium text-ink-soft transition-colors hover:border-cocoa hover:text-cocoa">
    {label}
  </Link>
)

const SOURCE_NOTE: Record<string, string> = {
  live: "From the NHL's live feed. The numbers are confirmed once the night's games are imported, usually by morning.",
  unverified: "The NHL couldn't be reached, so this is from the games already imported. One or more may be missing.",
}

const Recap = ({ night }: { night: Night }) => {
  const { winner, roughNight, saveOfTheNight, ranking } = night
  if (!winner) {
    return <p className="rounded-2xl border border-line bg-card p-6 text-ink-soft">This night&apos;s games haven&apos;t been scored yet.</p>
  }
  const rest = ranking.filter((pick) => pick.goalieId !== winner.goalieId)
  return (
    <>
      {SOURCE_NOTE[night.source] && <p className="-mt-3 text-sm text-muted">{SOURCE_NOTE[night.source]}</p>}
      <NightWinner pick={winner} />
      {(roughNight || saveOfTheNight) && (
        <div className="grid grid-cols-1 gap-5 md:grid-cols-2">
          {saveOfTheNight && <SaveOfTheNightCard save={saveOfTheNight} />}
          {roughNight && <RoughNight pick={roughNight} />}
        </div>
      )}
      {rest.length > 0 && <NightRanking ranking={rest} />}
    </>
  )
}
