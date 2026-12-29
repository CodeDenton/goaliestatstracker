import GoalieGrid from "@/components/GoalieGrid"
import LiveStrip from "@/components/LiveStrip"
import NightHomeCard from "@/components/night/NightHomeCard"
import { fetchGoalies } from "@/lib/goalies"
import { fetchTodayOrNull } from "@/lib/live"
import { fetchLatestNight } from "@/lib/nights"
import { fetchSeasonLabel } from "@/lib/season"

const Home = async () => {
  const [goalies, season, today, night] = await Promise.all([fetchGoalies(), fetchSeasonLabel(), fetchTodayOrNull(), fetchLatestNight()])

  return (
    <main className="min-h-screen bg-paper text-ink font-sans">
      <LiveStrip today={today} />
      <NightHomeCard night={night} />
      <GoalieGrid goalies={goalies} season={season} />

      <footer className="border-t border-line py-5">
        <div className="max-w-7xl mx-auto px-6 text-center text-xs text-muted">
          © 2026 CreaseVision · Data via NHL Public API
        </div>
      </footer>
    </main>
  )
}

export default Home
