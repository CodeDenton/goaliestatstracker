import { divergingFill, ordinal } from "@/lib/goalies"

/** Where the goalie sits among qualified goalies: a full bar is first in the league. */
const RankMeter = ({ rank }: { rank: { rank: number; of: number } | null }) => {
  if (!rank) return <p className="text-[11px] text-faint">Not ranked</p>
  const share = rank.of > 1 ? (rank.of - rank.rank) / (rank.of - 1) : 1
  return (
    <div>
      <div className="h-1.5 rounded-full bg-line-soft">
        <div className="h-full rounded-full" style={{ width: `${Math.max(share * 100, 4)}%`, background: divergingFill(share) }} />
      </div>
      <p className="mt-1.5 text-[11px] text-muted tabular-nums">
        <span className="font-semibold text-ink">{ordinal(rank.rank)}</span> of {rank.of} qualified
      </p>
    </div>
  )
}

export default RankMeter
