import { redirect } from "next/navigation"
import { connection } from "next/server"
import NightArchive from "@/components/night/NightArchive"
import { fetchLatestNight, fetchNightArchive } from "@/lib/nights"
import { preview } from "@/lib/site"

export const metadata = preview("Goalie of the Night · CreaseVision", "The best goalie performance of every NHL night, scored on GSAx and the saves behind it.")

// The most recent finished night. If the API can't say which, the season's list still lets a visitor pick one.
export default async function LatestNight() {
  await connection()
  const latest = await fetchLatestNight()
  if (latest) redirect(`/night/${latest.date}`)
  const nights = await fetchNightArchive()
  return (
    <main className="mx-auto flex max-w-6xl flex-col gap-7 px-6 pt-7 pb-20 font-sans">
      <h1 className="text-3xl font-bold tracking-tight text-ink">Goalie of the Night</h1>
      {nights.length > 0 ? (
        <NightArchive nights={nights} />
      ) : (
        <p className="rounded-2xl border border-line bg-card p-6 text-muted">The nights can&apos;t be loaded right now. Try again in a minute.</p>
      )}
    </main>
  )
}
