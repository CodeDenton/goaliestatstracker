import { fmtPoints, rubricChips, type RubricItem } from "@/lib/nights"

/**
 * The inputs that made up a night score, one chip each with the points it added. No prose. With a limit, the
 * chips worth the most points are kept.
 */
const RubricChips = ({ rubric, limit, points = true }: { rubric: RubricItem[]; limit?: number; points?: boolean }) => {
  const all = rubricChips(rubric)
  const chips = limit == null ? all : [...all].sort((a, b) => b.points - a.points).slice(0, limit)
  return (
    <ul className="flex flex-wrap gap-2">
      {chips.map((chip) => (
        <li
          key={chip.input}
          className="inline-flex items-center gap-2 rounded-full border border-line bg-paper px-3 py-1 text-[13px] text-ink-soft"
        >
          <span className="font-medium text-ink">{chip.label}</span>
          {points && <span className="font-mono text-xs text-muted">{fmtPoints(chip.points)}</span>}
        </li>
      ))}
    </ul>
  )
}

export default RubricChips
