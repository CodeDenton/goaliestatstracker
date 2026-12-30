"use client"
import { useEffect, useMemo, useRef, useState } from "react"
import { periodLabel, type Shot, type TeamSide } from "@/lib/games"
import { scaleFor, xgTimeline, type TimelinePoint } from "@/lib/live"

// Two team colours checked for colour-blind separation and contrast on white (dataviz validator).
export const AWAY_COLOR = "#257de0"
export const HOME_COLOR = "#b5651d"

// The chart is drawn at its real width, so its labels stay 11-12px on a phone instead of shrinking.
const WIDTH = 720
// Height follows width, within limits, so the lines keep their slope on a phone and on a wide screen.
const heightFor = (width: number) => Math.round(Math.min(320, Math.max(200, width * 0.32)))
const PAD = { left: 36, right: 64, top: 22, bottom: 26 }
const PERIOD = 1200

type Team = "away" | "home"

/** The value of a step line at a moment: the last point at or before it. */
const at = (points: TimelinePoint[], seconds: number) => {
  let last = points[0]
  for (const p of points) {
    if (p.seconds > seconds) break
    last = p
  }
  return last
}

const clockAt = (seconds: number) => {
  const period = Math.min(Math.floor(seconds / PERIOD) + 1, 4)
  const into = seconds - (period - 1) * PERIOD
  return `${periodLabel(period)} ${Math.floor(into / 60)}:${String(Math.floor(into % 60)).padStart(2, "0")}`
}

/**
 * Each team's expected goals added up through the game, with goals marked. A steeper line is a team
 * getting better chances. `nowSeconds` carries a live game's lines on to the current moment.
 */
const XgTimeline = ({ shots, away, home, nowSeconds = null }: {
  shots: Shot[]; away: TeamSide; home: TeamSide; nowSeconds?: number | null
}) => {
  const [hover, setHover] = useState<number | null>(null)
  const [width, setWidth] = useState(WIDTH)
  const frame = useRef<HTMLDivElement>(null)
  useEffect(() => {
    const el = frame.current
    if (!el || typeof ResizeObserver === "undefined") return
    const observer = new ResizeObserver(([entry]) => setWidth(Math.max(280, Math.round(entry.contentRect.width))))
    observer.observe(el)
    return () => observer.disconnect()
  }, [])
  const points = useMemo(() => {
    const awayGoalies = new Set(away.goalies.map((g) => g.goalieId))
    // A team's xG is what the other team's goalies faced, scaled like the header's numbers.
    return xgTimeline(shots, awayGoalies, { away: scaleFor(home.goalies, shots), home: scaleFor(away.goalies, shots) })
  }, [shots, away, home])
  if (points.length < 2) return null

  const last = points[points.length - 1]
  const end = Math.max(nowSeconds ?? 0, last.seconds)
  const overtime = end > 3 * PERIOD
  const domain = overtime ? 3 * PERIOD + 300 : 3 * PERIOD
  const top = Math.max(1, Math.ceil(Math.max(last.away, last.home) * 2) / 2)
  const x = (s: number) => PAD.left + (Math.min(s, domain) / domain) * (width - PAD.left - PAD.right)
  const height = heightFor(width)
  const y = (v: number) => PAD.top + (1 - v / top) * (height - PAD.top - PAD.bottom)
  const finish = { ...last, seconds: end, goal: null }
  const series = [...points, finish]

  const path = (team: Team) =>
    series.map((p, i) => (i === 0 ? `M${x(p.seconds).toFixed(1)},${y(p[team]).toFixed(1)}` : `H${x(p.seconds).toFixed(1)}V${y(p[team]).toFixed(1)}`)).join("")

  // End labels sit at each line's end; nudge them apart when the lines finish close together.
  let awayLabel = y(last.away)
  let homeLabel = y(last.home)
  if (Math.abs(awayLabel - homeLabel) < 14) {
    const mid = (awayLabel + homeLabel) / 2
    const awayOnTop = last.away >= last.home
    awayLabel = mid + (awayOnTop ? -7 : 7)
    homeLabel = mid + (awayOnTop ? 7 : -7)
  }

  const shown = hover == null ? null : at(points, hover)
  const onMove = (event: React.MouseEvent<SVGSVGElement>) => {
    const box = event.currentTarget.getBoundingClientRect()
    const svgX = ((event.clientX - box.left) / box.width) * width
    const seconds = ((svgX - PAD.left) / (width - PAD.left - PAD.right)) * domain
    setHover(seconds < 0 || seconds > end ? null : seconds)
  }

  const periodLines = [PERIOD, 2 * PERIOD, ...(overtime ? [3 * PERIOD] : [])]
  const periodNames = [1, 2, 3, ...(overtime ? [4] : [])]
  const ticks = top <= 2 ? [0, top / 2, top] : [0, Math.round(top / 2), top]

  return (
    <section aria-label="Expected goals over the game" className="flex flex-col gap-4 rounded-2xl border border-line bg-card px-6 py-5">
      <div className="flex flex-wrap items-baseline justify-between gap-3">
        <h2 className="text-base font-medium">Expected goals over the game</h2>
        <ul aria-label="Legend" className="flex items-center gap-4 text-sm text-ink-soft">
          {([[away, AWAY_COLOR], [home, HOME_COLOR]] as const).map(([team, color]) => (
            <li key={color} className="flex items-center gap-2">
              <span className="h-0.5 w-4 rounded-full" style={{ background: color }} />{team.abbreviation}
            </li>
          ))}
          <li className="flex items-center gap-2">
            <span className="h-2.5 w-2.5 rounded-full border-2 border-white bg-ink-soft shadow-[0_0_0_1px_var(--color-ink-soft)]" />Goal
          </li>
        </ul>
      </div>
      <div ref={frame} className="relative">
        <svg
          viewBox={`0 0 ${width} ${height}`}
          className="h-auto w-full cursor-crosshair"
          role="img"
          aria-label={`Expected goals: ${away.abbreviation} ${last.away.toFixed(1)}, ${home.abbreviation} ${last.home.toFixed(1)}`}
          onMouseMove={onMove}
          onMouseLeave={() => setHover(null)}
        >
          {ticks.map((v) => (
            <g key={v}>
              <line x1={PAD.left} x2={width - PAD.right} y1={y(v)} y2={y(v)} stroke="#eee9e3" />
              <text x={PAD.left - 8} y={y(v) + 4} textAnchor="end" fontSize={11} fill="#8f8279" className="tabular-nums">{v}</text>
            </g>
          ))}
          {periodLines.map((s) => (
            <line key={s} x1={x(s)} x2={x(s)} y1={PAD.top - 6} y2={height - PAD.bottom} stroke="#d6ccc2" strokeDasharray="3 3" />
          ))}
          {periodNames.map((p) => {
            const from = (p - 1) * PERIOD
            const to = Math.min(p === 4 ? domain : p * PERIOD, domain)
            return (
              <text key={p} x={(x(from) + x(to)) / 2} y={height - 8} textAnchor="middle" fontSize={11} fill="#8f8279">
                {periodLabel(p)}
              </text>
            )
          })}
          <path d={path("away")} fill="none" stroke={AWAY_COLOR} strokeWidth={2} strokeLinejoin="round" />
          <path d={path("home")} fill="none" stroke={HOME_COLOR} strokeWidth={2} strokeLinejoin="round" />
          {points.filter((p) => p.goal).map((p, i) => (
            <circle
              key={i}
              cx={x(p.seconds)}
              cy={y(p[p.goal!])}
              r={4.5}
              fill={p.goal === "away" ? AWAY_COLOR : HOME_COLOR}
              stroke="#ffffff"
              strokeWidth={2}
            />
          ))}
          <text x={x(end) + 8} y={awayLabel + 4} fontSize={12} fontWeight={500} fill="#2a211c" className="tabular-nums">
            {away.abbreviation} {last.away.toFixed(1)}
          </text>
          <text x={x(end) + 8} y={homeLabel + 4} fontSize={12} fontWeight={500} fill="#2a211c" className="tabular-nums">
            {home.abbreviation} {last.home.toFixed(1)}
          </text>
          {hover != null && (
            <line x1={x(hover)} x2={x(hover)} y1={PAD.top} y2={height - PAD.bottom} stroke="#54473f" strokeWidth={1} />
          )}
        </svg>
        {shown && hover != null && (
          <div
            role="status"
            style={{ left: `${(x(hover) / width) * 100}%`, transform: `translateX(${x(hover) > width * 0.7 ? "-105%" : "8px"})` }}
            className="pointer-events-none absolute top-1 rounded-[10px] bg-ink px-3 py-2 text-[13px] whitespace-nowrap text-white"
          >
            <div className="font-medium">{clockAt(hover)}</div>
            <div className="flex items-center gap-2"><span className="h-0.5 w-3 rounded-full" style={{ background: AWAY_COLOR }} />{away.abbreviation} {shown.away.toFixed(2)}</div>
            <div className="flex items-center gap-2"><span className="h-0.5 w-3 rounded-full" style={{ background: HOME_COLOR }} />{home.abbreviation} {shown.home.toFixed(2)}</div>
          </div>
        )}
      </div>
      <table className="sr-only">
        <caption>Expected goals at the end of each period</caption>
        <thead><tr><th>Period</th><th>{away.abbreviation}</th><th>{home.abbreviation}</th></tr></thead>
        <tbody>
          {periodNames.filter((p) => (p - 1) * PERIOD < end).map((p) => {
            const point = at(points, Math.min(p * PERIOD, end))
            return <tr key={p}><td>{periodLabel(p)}</td><td>{point.away.toFixed(2)}</td><td>{point.home.toFixed(2)}</td></tr>
          })}
        </tbody>
      </table>
    </section>
  )
}

export default XgTimeline
