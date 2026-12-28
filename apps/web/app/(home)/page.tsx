import { connection } from "next/server"
import GoalieHome from "@/components/GoalieHome"

// Rendered per visit rather than at build time, so a deploy can't fail while the API on Render is
// asleep or slow. Visits stay fast: the goalie data itself is cached for an hour (lib/goalies.ts).
const page = async () => {
  await connection()
  return <GoalieHome />
}

export default page
