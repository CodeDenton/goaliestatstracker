"use client"
import { useState } from "react"
import { formatPct } from "@/lib/games"
import { DIVERGING, ordinal, type ZoneDetail } from "@/lib/goalies"

// The offensive zone seen from the blue line, net at the bottom, drawn in rink feet: x runs
// across the ice from -42.5 to 42.5, d is the distance up-ice from the goal line.
const SCALE = 6.4
const WIDTH = 600
const BLUE_LINE_Y = 104
const GOAL_LINE_Y = BLUE_LINE_Y + 64 * SCALE
const END_BOARDS_Y = GOAL_LINE_Y + 11 * SCALE
const HEIGHT = END_BOARDS_Y + 4
const LEFT = WIDTH / 2 - 42.5 * SCALE
const RIGHT = WIDTH / 2 + 42.5 * SCALE
const CORNER = 26 * SCALE
const px = (x: number) => WIDTH / 2 + x * SCALE
const py = (d: number) => GOAL_LINE_Y - d * SCALE

// labelY, where set, moves the text off rink markings (the crease, the net) drawn over the zone.
type Box = { label: string; x0: number; x1: number; y0: number; y1: number; labelY?: number; oneLine?: boolean }

// Two bands above the blue line are for shots from outside the zone; they aren't to scale.
const ABOVE = (label: string, y0: number, y1: number): Box => ({ label, x0: LEFT, x1: RIGHT, y0, y1 })
const IN = (label: string, xa: number, xb: number, da: number, db: number): Box =>
  ({ label, x0: px(xa), x1: px(xb), y0: py(db), y1: py(da) })

/** Each NHL shot area, keyed by the name the NHL sends. */
const ZONES: Record<string, Box> = {
  "Beyond Red Line": ABOVE("Beyond red line", 4, 50),
  "Offensive Neutral Zone": ABOVE("Neutral zone", 50, BLUE_LINE_Y),
  "L Point": IN("Left point", -42.5, -12, 50, 64),
  "Center Point": IN("Center point", -12, 12, 50, 64),
  "R Point": IN("Right point", 12, 42.5, 50, 64),
  "Outside L": IN("Outside left", -42.5, -12, 32, 50),
  "High Slot": IN("High slot", -12, 12, 32, 50),
  "Outside R": IN("Outside right", 12, 42.5, 32, 50),
  "L Circle": IN("Left circle", -42.5, -12, 12, 32),
  "Low Slot": IN("Low slot", -12, 12, 12, 32),
  "R Circle": IN("Right circle", 12, 42.5, 12, 32),
  "L Corner": IN("Left corner", -42.5, -20, 0, 12),
  "L Net Side": IN("Left net side", -20, -7, 0, 12),
  "Crease": { ...IN("Crease", -7, 7, 0, 12), labelY: py(12) + 24 },
  "R Net Side": IN("Right net side", 7, 20, 0, 12),
  "R Corner": IN("Right corner", 20, 42.5, 0, 12),
  "Behind the Net": { label: "Behind the net", x0: LEFT, x1: RIGHT, y0: GOAL_LINE_Y, y1: END_BOARDS_Y, labelY: END_BOARDS_Y - 26, oneLine: true },
}

// One hue, light to dark, by share of all shots faced.
const SEQUENTIAL = [
  { max: 0.02, fill: "#f6efe8", ink: "#2a211c" },
  { max: 0.04, fill: "#e6d3c2", ink: "#2a211c" },
  { max: 0.07, fill: "#c9a78a", ink: "#2a211c" },
  { max: 0.11, fill: "#8f6646", ink: "#ffffff" },
  { max: Infinity, fill: "#5c3a21", ink: "#ffffff" },
]
const NO_DATA = { fill: "#f3f1ee", ink: "#8f8279" }

/** The rink's plain-English name for an NHL shot area, e.g. "R Point" → "Right point". */
export const zoneLabel = (area: string) => ZONES[area]?.label ?? area

export const zoneShots = (zone: ZoneDetail) => (zone.savePctg > 0 ? Math.round(zone.saves / zone.savePctg) : 0)

const step = <T extends { max: number }>(scale: T[], value: number) => scale.find((s) => value < s.max) ?? scale[scale.length - 1]

const ZoneRink = ({ zones, mode, active, onActive }: {
  zones: ZoneDetail[]
  mode: "save" | "shot"
  active: string | null
  onActive: (area: string | null) => void
}) => {
  const [pointer, setPointer] = useState<{ x: number; y: number } | null>(null)
  const byArea = new Map(zones.map((z) => [z.area, z]))
  const totalShots = zones.reduce((sum, z) => sum + zoneShots(z), 0) || 1
  const activeZone = active ? byArea.get(active) : undefined
  const activeBox = active ? ZONES[active] : undefined

  const colorOf = (zone: ZoneDetail | undefined) => {
    if (!zone || zoneShots(zone) === 0) return NO_DATA
    return mode === "save" ? step(DIVERGING, zone.savePctgPercentile) : step(SEQUENTIAL, zoneShots(zone) / totalShots)
  }

  // The rink's outline: square at the blue line, rounded corners at the end boards.
  const rink = `M${LEFT},${BLUE_LINE_Y} H${RIGHT} V${END_BOARDS_Y - CORNER} Q${RIGHT},${END_BOARDS_Y} ${RIGHT - CORNER},${END_BOARDS_Y}
    H${LEFT + CORNER} Q${LEFT},${END_BOARDS_Y} ${LEFT},${END_BOARDS_Y - CORNER} Z`

  return (
    <div className="relative select-none" onMouseLeave={() => { onActive(null); setPointer(null) }}>
      <svg viewBox={`0 0 ${WIDTH} ${HEIGHT}`} className="w-full" role="img" aria-label="Save percentage by shot zone on the offensive zone">
        <defs>
          <clipPath id="rink-shape"><path d={rink} /></clipPath>
        </defs>

        {Object.entries(ZONES).map(([area, box]) => {
          // A zone with no shots reads as empty, not as a .000 save percentage.
          const found = byArea.get(area)
          const zone = found && zoneShots(found) > 0 ? found : undefined
          const color = colorOf(zone)
          const insideRink = box.y0 >= BLUE_LINE_Y
          const w = box.x1 - box.x0
          const h = box.y1 - box.y0
          const cx = box.x0 + w / 2
          const cy = box.labelY ?? box.y0 + h / 2
          const short = box.oneLine || h < 70
          const value = zone ? (mode === "save" ? formatPct(zone.savePctg) : String(zoneShots(zone))) : "—"
          return (
            <g
              key={area}
              tabIndex={0}
              role="button"
              aria-label={`${box.label}: ${zone ? `${formatPct(zone.savePctg)} save percentage on ${zoneShots(zone)} shots` : "no shots"}`}
              onMouseEnter={() => onActive(area)}
              onMouseMove={(e) => {
                const r = e.currentTarget.ownerSVGElement!.getBoundingClientRect()
                setPointer({ x: (e.clientX - r.left) / r.width, y: (e.clientY - r.top) / r.height })
              }}
              onFocus={() => { onActive(area); setPointer({ x: cx / WIDTH, y: cy / HEIGHT }) }}
              onBlur={() => onActive(null)}
              className="cursor-pointer outline-none"
            >
              <rect
                x={box.x0 + 1.5} y={box.y0 + 1.5} width={w - 3} height={h - 3} rx={insideRink ? 4 : 8}
                fill={color.fill}
                clipPath={insideRink ? "url(#rink-shape)" : undefined}
                opacity={active && active !== area ? 0.55 : 1}
                style={{ transition: "opacity 120ms ease" }}
              />
              <text x={cx} y={short ? cy + 4 : cy - 6} textAnchor="middle" fill={color.ink} fontSize={short ? 13 : 17} fontWeight={600}
                className="tabular-nums" style={{ pointerEvents: "none" }}>
                {short ? `${box.label} · ${value}` : value}
              </text>
              {!short && (
                <text x={cx} y={cy + 13} textAnchor="middle" fill={color.ink} opacity={0.75} fontSize={10.5} fontWeight={500}
                  style={{ pointerEvents: "none" }}>
                  {box.label}
                </text>
              )}
            </g>
          )
        })}

        {/* Rink markings sit on top of the zones and ignore the pointer. */}
        <g style={{ pointerEvents: "none" }}>
          <path d={rink} fill="none" stroke="#54473f" strokeWidth={2.5} />
          <line x1={LEFT} x2={RIGHT} y1={BLUE_LINE_Y} y2={BLUE_LINE_Y} stroke="#2453a6" strokeWidth={6} opacity={0.75} />
          <line x1={LEFT + 12} x2={RIGHT - 12} y1={GOAL_LINE_Y} y2={GOAL_LINE_Y} stroke="#d2262f" strokeWidth={2} opacity={0.8} />
          {[-22, 22].map((x) => (
            <g key={x}>
              <circle cx={px(x)} cy={py(20)} r={15 * SCALE} fill="none" stroke="#d2262f" strokeWidth={1.5} opacity={0.45} />
            </g>
          ))}
          <path d={`M${px(-6)},${GOAL_LINE_Y} A${6 * SCALE},${6 * SCALE} 0 0 1 ${px(6)},${GOAL_LINE_Y}`}
            fill="#6b9bd6" fillOpacity={0.35} stroke="#d2262f" strokeWidth={1.5} opacity={0.9} />
          <rect x={px(-3)} y={GOAL_LINE_Y} width={6 * SCALE} height={3.3 * SCALE} rx={4} fill="none" stroke="#2a211c" strokeWidth={2} opacity={0.7} />
          {activeBox && (
            <rect x={activeBox.x0 + 1.5} y={activeBox.y0 + 1.5} width={activeBox.x1 - activeBox.x0 - 3} height={activeBox.y1 - activeBox.y0 - 3}
              rx={4} fill="none" stroke="#2a211c" strokeWidth={2.5} />
          )}
        </g>
      </svg>

      {activeBox && pointer && (
        <div
          className="pointer-events-none absolute z-10 w-48 rounded-xl bg-ink px-3.5 py-3 text-white shadow-lg"
          style={{
            left: `${pointer.x * 100}%`, top: `${pointer.y * 100}%`,
            transform: `translate(${pointer.x > 0.6 ? "calc(-100% - 14px)" : "14px"}, ${pointer.y > 0.7 ? "-100%" : "-50%"})`,
          }}
        >
          <div className="text-xs text-line-strong">{activeBox.label}</div>
          {activeZone && zoneShots(activeZone) > 0 ? (
            <>
              <div className="mt-1 flex items-baseline gap-2 tabular-nums">
                <span className="text-2xl font-medium">{formatPct(activeZone.savePctg)}</span>
                <span className="text-xs text-line-strong">{ordinal(Math.round(activeZone.savePctgPercentile * 100))} pctile</span>
              </div>
              <div className="mt-1 text-xs text-line-strong tabular-nums">
                {zoneShots(activeZone)} shots · {activeZone.saves} saves · {zoneShots(activeZone) - activeZone.saves} goals
              </div>
              <div className="text-xs text-line-strong tabular-nums">
                {Math.round((zoneShots(activeZone) / totalShots) * 100)}% of all shots faced
              </div>
            </>
          ) : (
            <div className="mt-1 text-sm text-line-strong">No shots from here</div>
          )}
        </div>
      )}

      <Legend mode={mode} />
    </div>
  )
}

const Legend = ({ mode }: { mode: "save" | "shot" }) => {
  const scale = mode === "save" ? DIVERGING : SEQUENTIAL
  const [low, mid, high] = mode === "save" ? ["Worse than league", "League average", "Better"] : ["Fewer shots", "", "More shots"]
  return (
    <div className="mx-auto mt-3 max-w-md">
      <div className="flex gap-0.5">
        {scale.map((s) => <span key={s.fill} className="h-2.5 flex-1 first:rounded-l-full last:rounded-r-full" style={{ background: s.fill }} />)}
      </div>
      <div className="mt-1 flex justify-between text-[11px] text-muted">
        <span>{low}</span><span>{mid}</span><span>{high}</span>
      </div>
    </div>
  )
}

export default ZoneRink
