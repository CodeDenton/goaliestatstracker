"use client"
import { useMemo, useState } from "react"
import Rink from "./Rink"
import { formatPct, periodLabel, ZONES, type Shot, type TeamSide } from "@/lib/games"
import { DANGER_LABELS, dangerOf, formatXg, type Danger } from "@/lib/danger"

type Side = "away" | "home"

// One look for each kind of dot, shared by the rink and the legend. Saves are coloured by danger,
// white to yellow to red; goals are green and larger with a dark ring, so they stand out by size
// as well as colour for readers who can't tell red from green. Every save keeps a dark outline so
// the pale dots show on the ice.
type DotKind = Danger | "goal" | "unknown"
type PlacedShot = Shot & { index: number; side: Side; left: number; top: number; danger: Danger | null; kind: DotKind }
const DOT: Record<DotKind, string> = {
  low: "h-3 w-3 border-2 border-ink-soft bg-white",
  medium: "h-3 w-3 border-2 border-ink-soft bg-danger-medium",
  high: "h-3 w-3 border-2 border-ink-soft bg-danger-high",
  // Shots the model didn't score (penalty shots, unknown net).
  unknown: "h-3 w-3 border-2 border-faint bg-line",
  goal: "h-[17px] w-[17px] border-2 border-white bg-[#14a37f] shadow-[0_0_0_1.5px_#0b5c47]",
}
const LEGEND: Record<Danger | "goal", string> = { ...DANGER_LABELS, goal: "Goal" }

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
  const danger = dangerOf(shot.xg)
  const kind: DotKind = shot.goal ? "goal" : danger ?? "unknown"
  return { ...shot, index, side, left: ((x + 100) / 200) * 100, top: ((42.5 - y) / 85) * 100, danger, kind }
}

const sideName = (team: TeamSide) =>
  team.goalies.length === 1 ? team.goalies[0].name ?? team.abbreviation : `${team.abbreviation} goalies`

/** `highlightEventId` rings one shot, such as the save of the game. */
const ShotMap = ({ shots, away, home, highlightEventId = null }: {
  shots: Shot[]; away: TeamSide; home: TeamSide; highlightEventId?: number | null
}) => {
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
      .filter((s) => !highDangerOnly || s.danger === "high"),
    [placed, period, highDangerOnly],
  )
  const goalieNames = useMemo(
    () => new Map([...away.goalies, ...home.goalies].map((g) => [g.goalieId, g.name])),
    [away, home],
  )

  // The ringed shot stays on the rink whatever the filters, though it isn't counted in them.
  const dots = useMemo(() => {
    const ringed = placed.find((s) => isHighlighted(s, highlightEventId))
    return ringed && !visible.includes(ringed) ? [...visible, ringed] : visible
  }, [placed, visible, highlightEventId])
  const picked = dots.find((s) => s.index === selected)
  const periods = [null, 1, 2, 3, ...(placed.some(isOvertime) ? [4] : [])]
  // Games imported before shooters and periods were saved have neither until they're re-imported.
  const hasDetails = placed.some((s) => s.period != null)
  const goals = visible.filter((s) => s.goal).length

  return (
    <div className="flex flex-col gap-7">
      <section aria-label="Shot map" className="flex flex-col gap-3.5">
        <div className="relative aspect-[200/85] w-full">
          <Rink label={`NHL rink. ${away.name} goalie defends the left net, ${home.name} the right.`} />
          {dots.map((s) => (
            <button
              key={s.index}
              type="button"
              data-kind={s.kind}
              aria-label={[
                `${s.goal ? "Goal" : "Save"} by ${s.shooter ?? "unknown shooter"}`,
                s.danger && `${DANGER_LABELS[s.danger].toLowerCase()}, ${formatXg(s.xg)} xG`,
                `${periodLabel(s.period)} ${s.timeInPeriod ?? ""}`.trim(),
                isHighlighted(s, highlightEventId) && "save of the game",
              ].filter(Boolean).join(", ")}
              onMouseEnter={() => setSelected(s.index)}
              onFocus={() => setSelected(s.index)}
              onClick={() => setSelected(s.index)}
              onMouseLeave={() => setSelected(null)}
              onBlur={() => setSelected(null)}
              style={{ left: `${s.left}%`, top: `${s.top}%` }}
              className={`absolute -translate-x-1/2 -translate-y-1/2 cursor-pointer rounded-full p-0 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-cocoa ${
                `${s.goal ? "z-[2]" : "z-[1]"} ${DOT[s.kind]}`
              } ${selected === s.index ? "z-[3] shadow-[0_0_0_3px_var(--color-cocoa)]" : ""} ${
                isHighlighted(s, highlightEventId) ? "z-[3] outline-2 outline-offset-[3px] outline-ink" : ""
              }`}
            />
          ))}
          {picked && (
            <Tooltip shot={picked} goalie={goalieNames.get(picked.goalieId) ?? null} saveOfGame={isHighlighted(picked, highlightEventId)} />
          )}
        </div>

        <div className="flex justify-between gap-4 text-sm text-muted">
          <span>← Shots on {sideName(away)} ({away.abbreviation})</span>
          <span>Shots on {sideName(home)} ({home.abbreviation}) →</span>
        </div>

        <div className="flex flex-wrap items-center justify-between gap-4">
          {!hasDetails ? (
            <p className="text-sm text-muted">Shooters and periods for this game are still being loaded.</p>
          ) : (
          <div role="group" aria-label="Filter by period" className={SEGMENTED}>
            {periods.map((p) => (
              <FilterPill key={p ?? "all"} pressed={period === p} onClick={() => setPeriod(p)}>
                {p === null ? "All game" : periodLabel(p)}
              </FilterPill>
            ))}
          </div>
          )}
          <div role="group" aria-label="Filter by danger" className={SEGMENTED}>
            {[false, true].map((only) => (
              <FilterPill key={String(only)} pressed={highDangerOnly === only} onClick={() => setHighDangerOnly(only)}>
                {only ? "High danger only" : "All shots"}
              </FilterPill>
            ))}
          </div>
        </div>
        <div className="flex flex-wrap items-center justify-between gap-4 text-sm text-ink-soft">
          <ul aria-label="Legend" className="flex flex-wrap items-center gap-x-5 gap-y-2">
            {Object.entries(LEGEND).map(([kind, label]) => (
              <li key={kind} className="flex items-center gap-2"><span className={`rounded-full ${DOT[kind as DotKind]}`} />{label}</li>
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

// One toggle per filter, in the look of the profile's Save % / Shot volume switch.
const SEGMENTED = "inline-flex flex-wrap rounded-full border border-line bg-paper p-1"

const FilterPill = ({ pressed, onClick, children }: { pressed: boolean; onClick: () => void; children: React.ReactNode }) => (
  <button
    type="button"
    aria-pressed={pressed}
    onClick={onClick}
    className={`h-8 rounded-full px-4 text-sm font-medium transition-colors ${
      pressed ? "bg-cocoa text-white" : "text-ink-soft hover:text-ink"
    }`}
  >
    {children}
  </button>
)

// Sits above the dot, or below it near the top boards, and shifts inward near the side boards.
const isHighlighted = (shot: Shot, eventId: number | null) => eventId != null && shot.eventId === eventId

const Tooltip = ({ shot, goalie, saveOfGame }: { shot: PlacedShot; goalie: string | null; saveOfGame: boolean }) => {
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
      <div className={`text-sm font-medium ${shot.goal ? "text-good" : "text-white"}`}>
        {shot.goal ? "Goal" : saveOfGame ? "Save of the game" : "Save"}{shot.shooter ? ` · ${shot.shooter}` : ""}
      </div>
      {shot.danger && (
        <div className="mt-0.5 text-[13px] font-medium text-white">{DANGER_LABELS[shot.danger]} · {formatXg(shot.xg)} xG</div>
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
      <h2 className="text-base font-medium">{title}</h2>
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
              <td className="py-2.5 text-right tabular-nums">{row.shots}</td>
              <td className="py-2.5 text-right tabular-nums">{row.saves}</td>
              <td className="py-2.5 text-right tabular-nums">{formatPct(row.shots ? row.saves / row.shots : null)}</td>
            </tr>
          ))}
        </tbody>
      </table>
      <p className="text-xs text-muted">Inner slot is within 20 ft of the net, slot within 40 ft.</p>
    </section>
  )
}

export default ShotMap
