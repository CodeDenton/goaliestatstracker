import { connection } from "next/server"
import GoalieHome from "@/components/GoalieHome"

// Rendered per visit rather than at build time, so a deploy can't fail while the API on Render is
// asleep or slow. Visits stay fast because the API responses are fetch-cached hourly (lib/goalies.ts,
// lib/season.ts) and served stale while they refresh. If the API can't be reached, app/error.tsx shows.
// The live strip is the exception: today's games are cached for 20 seconds, and if they fail or take over
// 3 seconds the strip is just left out (lib/live.ts, fetchTodayOrNull).
const page = async () => {
  await connection()
  return <GoalieHome />
}

export default page
