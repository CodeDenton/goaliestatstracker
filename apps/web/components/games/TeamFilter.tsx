"use client"
import { useRouter } from "next/navigation"
import Select from "@/components/ui/Select"
import { NHL_TEAMS } from "@/lib/games"

const TeamFilter = ({ team }: { team?: string }) => {
  const router = useRouter()
  return (
    <div className="w-full sm:w-64">
      <Select
        id="team"
        label="Team"
        compact
        value={team ?? ""}
        onChange={(value) => router.push(value ? `/games?team=${value}` : "/games")}
      >
        <option value="">All teams</option>
        {NHL_TEAMS.map(({ abbreviation, name }) => (
          <option key={abbreviation} value={abbreviation}>{name}</option>
        ))}
      </Select>
    </div>
  )
}

export default TeamFilter
