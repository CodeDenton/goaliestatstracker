import { connection } from "next/server"
import GoalieHome from "@/components/GoalieHome"

// Rendered per visit rather than at build time, so a deploy can't fail while the API on Render is
// asleep or slow. Visits stay fast because the API responses are fetch-cached hourly (lib/goalies.ts,
// lib/season.ts) and served stale while they refresh. If the API can't be reached, app/error.tsx shows.
const page = async () => {
  await connection()
  return <GoalieHome />
}

export default page
