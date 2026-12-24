"use client"
import { useState } from "react"
import { fmtGsax } from "@/lib/gsax"

export type GameGsax = { gameId: number; gameDate: string | null; gsax: number; seasonGsax: number }

const SIZES = {
  small: { width: 168, height: 72, padX: 6, padY: 6, labels: false },
  large: { width: 720, height: 220, padX: 40, padY: 14, labels: true },
}

const fmtDay = (date: string | null) =>
  date ? new Date(`${date}T12:00:00`).toLocaleDateString("en-US", { month: "short", day: "numeric" }) : "—"

/** Season GSAx added up game by game: rising lines are hot stretches, falling ones cold. */
const GsaxTrend = ({ games, size = "small" }: { games: GameGsax[]; size?: keyof typeof SIZES }) => {
  const [hovered, setHovered] = useState<number | null>(null)
  if (games.length < 2) return null
  const { width, height, padX, padY, labels } = SIZES[size]

  const values = [0, ...games.map((g) => g.seasonGsax)]
  const min = Math.min(...values)
  const max = Math.max(...values)
  const span = max - min || 1
  const x = (i: number) => padX + (i / (games.length - 1)) * (width - padX * 2)
  const y = (v: number) => padY + ((max - v) / span) * (height - padY * 2)
  const path = games.map((g, i) => `${i === 0 ? "M" : "L"}${x(i).toFixed(1)},${y(g.seasonGsax).toFixed(1)}`).join(" ")
  // Shade above zero green and below it orange, so hot and cold stretches read at a glance.
  const area = `${path} L${x(games.length - 1).toFixed(1)},${y(0).toFixed(1)} L${x(0).toFixed(1)},${y(0).toFixed(1)} Z`

  const shown = games[hovered ?? games.length - 1]

  const onMove = (event: React.MouseEvent<SVGSVGElement>) => {
    const box = event.currentTarget.getBoundingClientRect()
    const ratio = (event.clientX - box.left) / box.width
    setHovered(Math.round(Math.min(1, Math.max(0, (ratio * width - padX) / (width - padX * 2))) * (games.length - 1)))
  }

  return (
    <figure className="mt-2">
      <svg
        viewBox={`0 0 ${width} ${height}`}
        className="w-full h-auto cursor-crosshair"
        role="img"
        aria-label={`Season GSAx by game, ending at ${fmtGsax(games[games.length - 1].seasonGsax)}`}
        onMouseMove={onMove}
        onMouseLeave={() => setHovered(null)}
      >
        {labels && (
          <>
            <defs>
              <clipPath id="gsax-above"><rect x={0} y={0} width={width} height={y(0)} /></clipPath>
              <clipPath id="gsax-below"><rect x={0} y={y(0)} width={width} height={height - y(0)} /></clipPath>
            </defs>
            <path d={area} fill="#4d7c0f" opacity={0.12} clipPath="url(#gsax-above)" />
            <path d={area} fill="#c2410c" opacity={0.12} clipPath="url(#gsax-below)" />
            {[max, 0, min].filter((v, i, all) => all.indexOf(v) === i).map((v) => (
              <text key={v} x={padX - 8} y={y(v) + 4} textAnchor="end" fontSize={11} fill="#8f8279" className="tabular-nums">
                {v === 0 ? "0" : fmtGsax(v)}
              </text>
            ))}
          </>
        )}
        <line x1={padX} x2={width - padX} y1={y(0)} y2={y(0)} stroke="#d6ccc2" strokeWidth={1} strokeDasharray="3 3" />
        <path d={path} fill="none" stroke="#5c3a21" strokeWidth={2} strokeLinejoin="round" strokeLinecap="round" />
        {hovered !== null && (
          <line x1={x(hovered)} x2={x(hovered)} y1={padY} y2={height - padY} stroke="#d6ccc2" strokeWidth={1} />
        )}
        <circle
          cx={x(hovered ?? games.length - 1)}
          cy={y(shown.seasonGsax)}
          r={4}
          fill="#5c3a21"
          stroke="#ffffff"
          strokeWidth={2}
        />
      </svg>
      <figcaption className={`flex justify-between text-muted tabular-nums mt-1 ${labels ? "text-xs" : "text-[10px]"}`}>
        <span>{fmtDay(shown.gameDate)}</span>
        <span>
          game <span className="font-semibold text-ink">{fmtGsax(shown.gsax)}</span> · season{" "}
          <span className="font-semibold text-ink">{fmtGsax(shown.seasonGsax)}</span>
        </span>
      </figcaption>
    </figure>
  )
}

export default GsaxTrend
