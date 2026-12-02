"use client"
import { useState } from "react"
import Rink from "./Rink"
import {
  formatPct, periodLabel, shotDistance, zoneOf, ZONES, type GameDetail, type Shot, type TeamSide,
} from "@/lib/games"

type Side = "away" | "home"
type PlacedShot = Shot & { index: number; side: Side; left: number; top: number }

const SHOT_TYPES: Record<string, string> = {
  wrist: "Wrist", snap: "Snap", slap: "Slap", "tip-in": "Tip-in", backhand: "Backhand", deflected: "Deflection",
  "wrap-around": "Wraparound", poke: "Poke", bat: "Batted", "between-legs": "Between the legs", cradle: "Cradle",
}

// The away goalie defends the left net and the home goalie the right, so every shot is
// turned around (180°) if needed to sit in front of the goalie who faced it.
function place(shot: Shot, index: number, side: Side): PlacedShot {
  const aimedAt = shot.attackedNetX ?? (shot.x >= 0 ? 89 : -89)
  const flip = aimedAt !== (side === "away" ? -89 : 89)
  const x = flip ? -shot.x : shot.x
  const y = flip ? -shot.y : shot.y
  return { ...shot, index, side, left: ((x + 100) / 200) * 100, top: ((42.5 - y) / 85) * 100 }
}

const sideName = (team: TeamSide) =>
  team.goalies.length === 1 ? team.goalies[0].name ?? team.abbreviation : `${team.abbreviation} goalies`

const ShotMap = ({ detail }: { detail: GameDetail }) => {
  const { away, home } = detail.game
  const [period, setPeriod] = useState<number | null>(null)
  const [selected, setSelected] = useState<number | null>(null)

  const awayGoalies = new Set(away.goalies.map((g) => g.goalieId))
  const goalieNames = new Map([...away.goalies, ...home.goalies].map((g) => [g.goalieId, g.name]))
  const placed = detail.shots.map((shot, i) => place(shot, i, awayGoalies.has(shot.goalieId) ? "away" : "home"))
  const visible = placed.filter((s) => period === null || (period === 4 ? (s.period ?? 0) >= 4 : s.period === period))
  const picked = visible.find((s) => s.index === selected)
  const periods = [null, 1, 2, 3, ...(placed.some((s) => (s.period ?? 0) >= 4) ? [4] : [])]
  const goals = visible.filter((s) => s.goal).length

  return (
    <div className="flex flex-col gap-7">
      <section aria-label="Shot map" className="flex flex-col gap-3.5">
        <div className="relative aspect-[200/85] w-full">
          <Rink label={`NHL rink. ${away.name} goalie defends the left net, ${home.name} the right.`} />
          {visible.map((s) => (
            <button
              key={s.index}
              type="button"
              aria-label={`${s.goal ? "Goal" : "Save"} by ${s.shooter ?? "unknown shooter"}, ${periodLabel(s.period)} ${s.timeInPeriod ?? ""}`}
              onMouseEnter={() => setSelected(s.index)}
              onFocus={() => setSelected(s.index)}
              onClick={() => setSelected(s.index)}
              onMouseLeave={() => setSelected(null)}
              onBlur={() => setSelected(null)}
              style={{ left: `${s.left}%`, top: `${s.top}%` }}
              className={`absolute -translate-x-1/2 -translate-y-1/2 cursor-pointer rounded-full p-0 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-cocoa ${
                s.goal
                  ? "z-[2] h-[17px] w-[17px] border-2 border-white bg-[#ff7a2f] shadow-[0_0_0_1.5px_#a8410c]"
                  : "z-[1] h-3 w-3 border-2 border-[#4a3b32] bg-white"
              } ${selected === s.index ? "z-[3] shadow-[0_0_0_3px_#5c3a21]" : ""}`}
            />
          ))}
          {picked && <Tooltip shot={picked} goalie={goalieNames.get(picked.goalieId) ?? null} />}
        </div>

        <div className="flex justify-between text-[13px] font-medium text-muted">
          <span>← Shots on {sideName(away)} ({away.abbreviation})</span>
          <span>Shots on {sideName(home)} ({home.abbreviation}) →</span>
        </div>

        <div className="flex flex-wrap items-center justify-between gap-4">
          <div role="group" aria-label="Filter by period" className="flex flex-wrap gap-2">
            {periods.map((p) => (
              <button
                key={p ?? "all"}
                type="button"
                aria-pressed={period === p}
                onClick={() => { setPeriod(p); setSelected(null) }}
                className={`h-10 rounded-full border px-4 text-sm font-semibold transition-colors ${
                  period === p ? "border-cocoa bg-cocoa text-white" : "border-line-strong text-ink-soft hover:border-cocoa hover:text-ink"
                }`}
              >
                {p === null ? "All game" : periodLabel(p)}
              </button>
            ))}
          </div>
          <div className="flex flex-wrap items-center gap-[18px] text-sm text-ink-soft">
            <span className="flex items-center gap-2"><span className="h-3 w-3 rounded-full border-2 border-[#4a3b32] bg-white" />Save</span>
            <span className="flex items-center gap-2"><span className="h-[15px] w-[15px] rounded-full border-2 border-white bg-[#ff7a2f] shadow-[0_0_0_1px_#a8410c]" />Goal</span>
            <span className="text-muted">{visible.length} shots · {goals} {goals === 1 ? "goal" : "goals"}</span>
          </div>
        </div>
      </section>

      <div className="grid grid-cols-1 gap-5 md:grid-cols-2">
        {([[away, "away"], [home, "home"]] as const).map(([team, side]) => (
          <ZoneTable key={side} title={`${sideName(team)} by zone`} shots={visible.filter((s) => s.side === side)} />
        ))}
      </div>
    </div>
  )
}

// Sits above the dot, or below it near the top boards, and shifts inward near the side boards.
const Tooltip = ({ shot, goalie }: { shot: PlacedShot; goalie: string | null }) => {
  const below = shot.top < 28
  const shiftX = shot.left < 14 ? "-8%" : shot.left > 86 ? "-92%" : "-50%"
  const type = shot.shotType ? SHOT_TYPES[shot.shotType] ?? shot.shotType : "Shot"
  return (
    <div
      role="status"
      style={{
        left: `${shot.left}%`, top: `${shot.top}%`,
        transform: `translate(${shiftX}, ${below ? "18px" : "calc(-100% - 18px)"})`,
      }}
      className="pointer-events-none absolute z-[5] rounded-[10px] bg-ink px-3 py-2.5 whitespace-nowrap"
    >
      <div className={`text-sm font-bold ${shot.goal ? "text-[#ffb08a]" : "text-white"}`}>
        {shot.goal ? "GOAL" : "Save"} · {shot.shooter ?? "Unknown shooter"}
      </div>
      <div className="mt-0.5 text-[13px] text-[#e7ded6]">
        {type} · {Math.round(shotDistance(shot))} ft · {periodLabel(shot.period)} {shot.timeInPeriod}
        {goalie ? ` · on ${goalie}` : ""}
      </div>
    </div>
  )
}

const ZoneTable = ({ title, shots }: { title: string; shots: PlacedShot[] }) => (
  <section className="flex flex-col gap-2.5 rounded-2xl border border-line bg-card px-[22px] py-5">
    <h2 className="text-base font-semibold">{title}</h2>
    <table className="w-full border-collapse text-sm">
      <thead>
        <tr className="border-b border-line text-left text-muted">
          <th scope="col" className="py-2 font-medium">Zone</th>
          <th scope="col" className="py-2 text-right font-medium">Shots</th>
          <th scope="col" className="py-2 text-right font-medium">Saves</th>
          <th scope="col" className="py-2 text-right font-medium">SV%</th>
        </tr>
      </thead>
      <tbody>
        {ZONES.map((zone) => {
          const inZone = shots.filter((s) => zoneOf(s) === zone.code)
          const saves = inZone.filter((s) => !s.goal).length
          return (
            <tr key={zone.code} className="border-b border-line-soft">
              <td className="py-2.5">{zone.label}</td>
              <td className="py-2.5 text-right font-mono">{inZone.length}</td>
              <td className="py-2.5 text-right font-mono">{saves}</td>
              <td className="py-2.5 text-right font-mono">{formatPct(inZone.length ? saves / inZone.length : null)}</td>
            </tr>
          )
        })}
      </tbody>
    </table>
    <p className="text-[13px] text-muted">Inner slot is within 20 ft of the net, slot within 40 ft.</p>
  </section>
)

export default ShotMap
