import { Suspense } from "react"
import GoalieGrid from "@/components/GoalieGrid"
import LiveStrip from "@/components/LiveStrip"
import NightHomeCard from "@/components/night/NightHomeCard"
import { fetchGoalies } from "@/lib/goalies"
import { fetchTodayOrNull } from "@/lib/live"
import { fetchLatestNight } from "@/lib/nights"
import { fetchSeasonLabel } from "@/lib/season"

const Home = async () => {
  const [goalies, season] = await Promise.all([fetchGoalies(), fetchSeasonLabel()])

  return (
    <main className="min-h-screen bg-paper text-ink font-sans">
      {/* Extras that stream in after the list, so a slow answer (up to their 3s timeout) never holds it up. */}
      <Suspense fallback={null}>
        <LiveStripLoader />
      </Suspense>
      <Suspense fallback={null}>
        <NightCardLoader />
      </Suspense>
      <GoalieGrid goalies={goalies} season={season} />

      <footer className="border-t border-line py-5">
        <div className="max-w-7xl mx-auto px-6 text-center text-xs text-muted">
          © 2026 CreaseVision · Data via NHL Public API
        </div>
      </footer>
    </main>
  )
}

const LiveStripLoader = async () => <LiveStrip today={await fetchTodayOrNull()} />
const NightCardLoader = async () => <NightHomeCard night={await fetchLatestNight()} />

export default Home
