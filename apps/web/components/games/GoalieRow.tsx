import GoalieAvatar from "@/components/games/GoalieAvatar"
import { decisionLabel, formatPct, type GoalieLine, type TeamSide } from "@/lib/games"
import { fmtGsax, gsaxColor } from "@/lib/gsax"

/** `details` adds short lines under the stats, such as high-danger saves. */
const GoalieRow = ({ goalie, team, reverse, details = [] }: {
  goalie: GoalieLine; team: TeamSide; reverse: boolean; details?: string[]
}) => {
  const decision = decisionLabel(goalie.decision)
  return (
    <div className={`flex items-center gap-4 ${reverse ? "flex-row-reverse text-right" : ""}`}>
      <GoalieAvatar name={goalie.name} src={goalie.headshot} team={team.abbreviation} size={76} />
      <div className="flex min-w-0 flex-1 flex-col gap-1">
        <span className="text-[13px] font-medium text-muted">{team.name}{goalie.starter ? "" : " · relief"}</span>
        <span className="text-[22px] font-bold tracking-tight">{goalie.name ?? "Unknown goalie"}</span>
        <span className="text-sm text-ink-soft">
          {goalie.saves ?? 0} saves on {goalie.shotsAgainst ?? 0} shots · {goalie.goalsAgainst ?? 0} GA
        </span>
        {goalie.gsax != null && (
          <span className="text-sm font-semibold" style={{ color: gsaxColor(goalie.gsax, "game") }}>
            {fmtGsax(goalie.gsax)} GSAx
          </span>
        )}
        {details.map((line) => <span key={line} className="text-[13px] text-muted">{line}</span>)}
      </div>
      <div className="flex flex-col items-center gap-1.5">
        <span className="font-mono text-3xl font-semibold">{formatPct(goalie.savePctg)}</span>
        {decision && (
          <span className={`rounded-full px-2.5 py-0.5 text-xs font-bold tracking-wider ${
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
