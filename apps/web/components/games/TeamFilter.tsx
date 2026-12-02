"use client"
import { useRouter } from "next/navigation"
import { NHL_TEAMS } from "@/lib/games"

const TeamFilter = ({ team }: { team?: string }) => {
  const router = useRouter()
  return (
    <div className="flex flex-col gap-1.5">
      <label htmlFor="team" className="text-[13px] font-medium text-muted">Team</label>
      <select
        id="team"
        value={team ?? ""}
        onChange={(e) => router.push(e.target.value ? `/games?team=${e.target.value}` : "/games")}
        className="h-11 min-w-[220px] rounded-lg border border-line-strong bg-card px-3 text-[15px] text-ink focus:border-cocoa focus:outline-none"
      >
        <option value="">All teams</option>
        {NHL_TEAMS.map(({ abbreviation, name }) => (
          <option key={abbreviation} value={abbreviation}>{name}</option>
        ))}
      </select>
    </div>
  )
}

export default TeamFilter
