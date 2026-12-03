"use client"
import { useState } from "react"

export type GameGsax = { gameId: number; gameDate: string | null; gsax: number }

const WIDTH = 168
const HEIGHT = 72
const PAD = 6

export const fmtGsax = (v: number) => `${v > 0 ? "+" : ""}${v.toFixed(1)}`

const fmtDay = (date: string | null) =>
  date ? new Date(`${date}T12:00:00`).toLocaleDateString("en-US", { month: "short", day: "numeric" }) : "—"

/** Season GSAx added up game by game: rising lines are hot stretches, falling ones cold. */
const GsaxTrend = ({ games }: { games: GameGsax[] }) => {
  const [hovered, setHovered] = useState<number | null>(null)
  if (games.length < 2) return null

  const points = games.reduce<(GameGsax & { total: number })[]>(
    (acc, game) => [...acc, { ...game, total: (acc.at(-1)?.total ?? 0) + game.gsax }],
    [],
  )
  const values = [0, ...points.map((p) => p.total)]
  const min = Math.min(...values)
  const max = Math.max(...values)
  const span = max - min || 1
  const x = (i: number) => PAD + (i / (points.length - 1)) * (WIDTH - PAD * 2)
  const y = (v: number) => PAD + ((max - v) / span) * (HEIGHT - PAD * 2)
  const path = points.map((p, i) => `${i === 0 ? "M" : "L"}${x(i).toFixed(1)},${y(p.total).toFixed(1)}`).join(" ")

  const shown = points[hovered ?? points.length - 1]

  const onMove = (event: React.MouseEvent<SVGSVGElement>) => {
    const box = event.currentTarget.getBoundingClientRect()
    const ratio = (event.clientX - box.left) / box.width
    setHovered(Math.round(Math.min(1, Math.max(0, (ratio * WIDTH - PAD) / (WIDTH - PAD * 2))) * (points.length - 1)))
  }

  return (
    <figure className="mt-2">
      <svg
        viewBox={`0 0 ${WIDTH} ${HEIGHT}`}
        className="w-full h-auto cursor-crosshair"
        role="img"
        aria-label={`Season GSAx by game, ending at ${fmtGsax(points[points.length - 1].total)}`}
        onMouseMove={onMove}
        onMouseLeave={() => setHovered(null)}
      >
        <line x1={PAD} x2={WIDTH - PAD} y1={y(0)} y2={y(0)} stroke="#d6ccc2" strokeWidth={1} strokeDasharray="3 3" />
        <path d={path} fill="none" stroke="#5c3a21" strokeWidth={2} strokeLinejoin="round" strokeLinecap="round" />
        {hovered !== null && (
          <line x1={x(hovered)} x2={x(hovered)} y1={PAD} y2={HEIGHT - PAD} stroke="#d6ccc2" strokeWidth={1} />
        )}
        <circle
          cx={x(hovered ?? points.length - 1)}
          cy={y(shown.total)}
          r={4}
          fill="#5c3a21"
          stroke="#ffffff"
          strokeWidth={2}
        />
      </svg>
      <figcaption className="flex justify-between text-[10px] text-muted tabular-nums mt-1">
        <span>{fmtDay(shown.gameDate)}</span>
        <span>
          game <span className="font-semibold text-ink">{fmtGsax(shown.gsax)}</span> · season{" "}
          <span className="font-semibold text-ink">{fmtGsax(shown.total)}</span>
        </span>
      </figcaption>
    </figure>
  )
}

export default GsaxTrend
