import GoalieAvatar from "@/components/games/GoalieAvatar"
import { decisionLabel, formatPct, type GoalieLine, type TeamSide } from "@/lib/games"
import { fmtGsax, gsaxTone } from "@/lib/gsax"

/** `details` adds short lines under the stats, such as high-danger saves. */
/** `reverse` mirrors the row for the home side, from md up; stacked on a phone both read left to right. */
const GoalieRow = ({ goalie, team, reverse, details = [] }: {
  goalie: GoalieLine; team: TeamSide; reverse: boolean; details?: string[]
}) => {
  const decision = decisionLabel(goalie.decision)
  return (
    <div className={`flex items-center gap-4 ${reverse ? "md:flex-row-reverse md:text-right" : ""}`}>
      <GoalieAvatar name={goalie.name} src={goalie.headshot} team={team.abbreviation} size={76} />
      <div className="flex min-w-0 flex-1 flex-col gap-1">
        <span className="text-sm text-muted">{team.name}{goalie.starter ? "" : " · relief"}</span>
        <span className="text-xl font-medium tracking-tight">{goalie.name ?? "Unknown goalie"}</span>
        <span className="text-sm text-ink-soft">
          {goalie.saves ?? 0} saves on {goalie.shotsAgainst ?? 0} shots · {goalie.goalsAgainst ?? 0} GA
        </span>
        {goalie.gsax != null && (
          <span className={`text-sm font-medium ${gsaxTone(goalie.gsax, "game")}`}>
            {fmtGsax(goalie.gsax)} GSAx
          </span>
        )}
        {details.map((line) => <span key={line} className="text-sm text-muted">{line}</span>)}
      </div>
      <div className="flex shrink-0 flex-col items-center gap-2">
        <span className="text-3xl font-medium tabular-nums">{formatPct(goalie.savePctg)}</span>
        {decision && (
          <span className={`rounded-full px-2.5 py-0.5 text-xs font-medium ${
            decision === "W" ? "bg-cocoa text-white" : "bg-sand text-cocoa"
          }`}>
            {decision}
          </span>
        )}
      </div>
    </div>
  )
}

export default GoalieRow
