"use client"
import { useMemo, useState } from "react"
import Rink from "./Rink"
import { formatPct, periodLabel, ZONES, type Shot, type TeamSide } from "@/lib/games"
import { DANGER_LABELS, dangerOf, formatXg, type Danger } from "@/lib/danger"

type Side = "away" | "home"
type PlacedShot = Shot & { index: number; side: Side; left: number; top: number }

// One look for each kind of dot, shared by the rink and the legend. Saves are coloured by danger,
// white to yellow to red; goals are green and larger with a dark ring, so they stand out by size
// as well as colour for readers who can't tell red from green. Every save keeps a dark outline so
// the pale dots show on the ice.
type DotKind = Danger | "goal" | "unknown"
const DOT: Record<DotKind, string> = {
  low: "h-3 w-3 border-2 border-ink-soft bg-white",
  medium: "h-3 w-3 border-2 border-ink-soft bg-[#f2b705]",
  high: "h-3 w-3 border-2 border-ink-soft bg-[#d62828]",
  // Shots the model didn't score (penalty shots, unknown net).
  unknown: "h-3 w-3 border-2 border-faint bg-line",
  goal: "h-[17px] w-[17px] border-2 border-white bg-[#14a37f] shadow-[0_0_0_1.5px_#0b5c47]",
}
const LEGEND: DotKind[] = ["low", "medium", "high", "goal"]
const kindOf = (shot: Shot): DotKind => (shot.goal ? "goal" : dangerOf(shot.xg) ?? "unknown")
const kindLabel = (kind: DotKind) => (kind === "goal" ? "Goal" : kind === "unknown" ? "Not rated" : DANGER_LABELS[kind])

// Most NHL shot types just need a capital letter; these read better renamed.
const SHOT_TYPE_NAMES: Record<string, string> = {
  deflected: "Deflection", "wrap-around": "Wraparound", bat: "Batted", "between-legs": "Between the legs",
}
const shotTypeName = (type: string | null) =>
  !type ? "Shot" : SHOT_TYPE_NAMES[type] ?? type[0].toUpperCase() + type.slice(1)

const isOvertime = (shot: Shot) => (shot.period ?? 0) >= 4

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

const ShotMap = ({ shots, away, home }: { shots: Shot[]; away: TeamSide; home: TeamSide }) => {
  const [period, setPeriod] = useState<number | null>(null)
  const [selected, setSelected] = useState<number | null>(null)
  const [highDangerOnly, setHighDangerOnly] = useState(false)

  const placed = useMemo(() => {
    const awayGoalies = new Set(away.goalies.map((g) => g.goalieId))
    return shots.map((shot, i) => place(shot, i, awayGoalies.has(shot.goalieId) ? "away" : "home"))
  }, [shots, away])
  const visible = useMemo(
    () => placed
      .filter((s) => period === null || (period === 4 ? isOvertime(s) : s.period === period))
      .filter((s) => !highDangerOnly || dangerOf(s.xg) === "high"),
    [placed, period, highDangerOnly],
  )
  const goalieNames = useMemo(
    () => new Map([...away.goalies, ...home.goalies].map((g) => [g.goalieId, g.name])),
    [away, home],
  )

  const picked = visible.find((s) => s.index === selected)
  const periods = [null, 1, 2, 3, ...(placed.some(isOvertime) ? [4] : [])]
  // Games imported before shooters and periods were saved have neither until they're re-imported.
  const hasDetails = placed.some((s) => s.period != null)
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
              data-danger={kindOf(s)}
              aria-label={[
                `${s.goal ? "Goal" : "Save"} by ${s.shooter ?? "unknown shooter"}`,
                dangerOf(s.xg) && `${DANGER_LABELS[dangerOf(s.xg)!].toLowerCase()}, ${formatXg(s.xg)} xG`,
                `${periodLabel(s.period)} ${s.timeInPeriod ?? ""}`.trim(),
              ].filter(Boolean).join(", ")}
              onMouseEnter={() => setSelected(s.index)}
              onFocus={() => setSelected(s.index)}
              onClick={() => setSelected(s.index)}
              onMouseLeave={() => setSelected(null)}
              onBlur={() => setSelected(null)}
              style={{ left: `${s.left}%`, top: `${s.top}%` }}
              className={`absolute -translate-x-1/2 -translate-y-1/2 cursor-pointer rounded-full p-0 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-cocoa ${
                s.goal ? `z-[2] ${DOT.goal}` : `z-[1] ${DOT[kindOf(s)]}`
              } ${selected === s.index ? "z-[3] shadow-[0_0_0_3px_var(--color-cocoa)]" : ""}`}
            />
          ))}
          {picked && <Tooltip shot={picked} goalie={goalieNames.get(picked.goalieId) ?? null} />}
        </div>

        <div className="flex justify-between text-[13px] font-medium text-muted">
          <span>← Shots on {sideName(away)} ({away.abbreviation})</span>
          <span>Shots on {sideName(home)} ({home.abbreviation}) →</span>
        </div>

        <div className="flex flex-wrap items-center justify-between gap-4">
          {!hasDetails ? (
            <p className="text-sm text-muted">Shooters and periods for this game are still being loaded.</p>
          ) : (
          <div role="group" aria-label="Filter by period" className="flex flex-wrap gap-2">
            {periods.map((p) => (
              <button
                key={p ?? "all"}
                type="button"
                aria-pressed={period === p}
                onClick={() => setPeriod(p)}
                className={`h-10 rounded-full border px-4 text-sm font-semibold transition-colors ${
                  period === p ? "border-cocoa bg-cocoa text-white" : "border-line-strong text-ink-soft hover:border-cocoa hover:text-ink"
                }`}
              >
                {p === null ? "All game" : periodLabel(p)}
              </button>
            ))}
          </div>
          )}
          <div role="group" aria-label="Filter by danger" className="flex gap-2">
            {[false, true].map((only) => (
              <button
                key={String(only)}
                type="button"
                aria-pressed={highDangerOnly === only}
                onClick={() => setHighDangerOnly(only)}
                className={`h-10 rounded-full border px-4 text-sm font-semibold transition-colors ${
                  highDangerOnly === only ? "border-cocoa bg-cocoa text-white" : "border-line-strong text-ink-soft hover:border-cocoa hover:text-ink"
                }`}
              >
                {only ? "High danger only" : "All shots"}
              </button>
            ))}
          </div>
        </div>
        <div className="flex flex-wrap items-center justify-between gap-4 text-sm text-ink-soft">
          <ul aria-label="Legend" className="flex flex-wrap items-center gap-[18px]">
            {LEGEND.map((kind) => (
              <li key={kind} className="flex items-center gap-2"><span className={`rounded-full ${DOT[kind]}`} />{kindLabel(kind)}</li>
            ))}
          </ul>
          <span className="text-muted">{visible.length} shots · {goals} {goals === 1 ? "goal" : "goals"}</span>
        </div>
      </section>

      <div className="grid grid-cols-1 gap-5 md:grid-cols-2">
        <ZoneTable title={`${sideName(away)} by zone`} shots={visible} side="away" />
        <ZoneTable title={`${sideName(home)} by zone`} shots={visible} side="home" />
      </div>
    </div>
  )
}

// Sits above the dot, or below it near the top boards, and shifts inward near the side boards.
const Tooltip = ({ shot, goalie }: { shot: PlacedShot; goalie: string | null }) => {
  const below = shot.top < 28
  const shiftX = shot.left < 14 ? "-8%" : shot.left > 86 ? "-92%" : "-50%"
  return (
    <div
      role="status"
      style={{
        left: `${shot.left}%`, top: `${shot.top}%`,
        transform: `translate(${shiftX}, ${below ? "18px" : "calc(-100% - 18px)"})`,
      }}
      className="pointer-events-none absolute z-[5] rounded-[10px] bg-ink px-3 py-2.5 whitespace-nowrap"
    >
      <div className={`text-sm font-bold ${shot.goal ? "text-[#6ee7c5]" : "text-white"}`}>
        {shot.goal ? "GOAL" : "Save"}{shot.shooter ? ` · ${shot.shooter}` : ""}
      </div>
      {shot.xg != null && (
        <div className="mt-0.5 text-[13px] font-semibold text-white">{DANGER_LABELS[dangerOf(shot.xg)!]} · {formatXg(shot.xg)} xG</div>
      )}
      <div className="mt-0.5 text-[13px] text-sand">
        {[
          shotTypeName(shot.shotType),
          `${shot.distanceFeet} ft`,
          shot.period != null && `${periodLabel(shot.period)} ${shot.timeInPeriod ?? ""}`.trim(),
          goalie && `on ${goalie}`,
        ].filter(Boolean).join(" · ")}
      </div>
    </div>
  )
}

const ZoneTable = ({ title, shots, side }: { title: string; shots: PlacedShot[]; side: Side }) => {
  const rows = useMemo(() => ZONES.map((zone) => {
    const inZone = shots.filter((s) => s.side === side && s.zone === zone.code)
    const saves = inZone.filter((s) => !s.goal).length
    return { ...zone, shots: inZone.length, saves }
  }), [shots, side])

  return (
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
          {rows.map((row) => (
            <tr key={row.code} className="border-b border-line-soft">
              <td className="py-2.5">{row.label}</td>
              <td className="py-2.5 text-right font-mono">{row.shots}</td>
              <td className="py-2.5 text-right font-mono">{row.saves}</td>
              <td className="py-2.5 text-right font-mono">{formatPct(row.shots ? row.saves / row.shots : null)}</td>
            </tr>
          ))}
        </tbody>
      </table>
      <p className="text-[13px] text-muted">Inner slot is within 20 ft of the net, slot within 40 ft.</p>
    </section>
  )
}

export default ShotMap
