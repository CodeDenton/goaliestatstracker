import GoalieGrid from "@/components/GoalieGrid"
import { fetchGoalies } from "@/lib/goalies"
import { currentSeasonLabel } from "@/lib/season"

const Home = async () => {
  const goalies = await fetchGoalies()

  return (
    <main className="min-h-screen bg-paper text-ink font-sans">
      <GoalieGrid goalies={goalies} season={currentSeasonLabel()} />

      <footer className="border-t border-line py-5">
        <div className="max-w-7xl mx-auto px-6 text-center text-xs text-muted">
          © 2026 CreaseVision · Data via NHL Public API
        </div>
      </footer>
    </main>
  )
}

export default Home
