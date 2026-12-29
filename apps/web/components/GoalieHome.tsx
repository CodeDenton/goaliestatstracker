import GoalieGrid from "@/components/GoalieGrid"
import LiveStrip from "@/components/LiveStrip"
import { fetchGoalies } from "@/lib/goalies"
import { fetchTodayOrNull } from "@/lib/live"
import { fetchSeasonLabel } from "@/lib/season"

const Home = async () => {
  const [goalies, season, today] = await Promise.all([fetchGoalies(), fetchSeasonLabel(), fetchTodayOrNull()])

  return (
    <main className="min-h-screen bg-paper text-ink font-sans">
      <LiveStrip today={today} />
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
