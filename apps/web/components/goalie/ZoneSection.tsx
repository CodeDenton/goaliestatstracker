"use client"
import { useState } from "react"
import ZoneRink, { zoneShots } from "@/components/goalie/ZoneRink"
import { formatPct } from "@/lib/games"
import { divergingFill, ordinal, type ZoneDetail } from "@/lib/goalies"

// Below this many saves a zone's save percentage swings on a single goal.
const MIN_ZONE_SAVES = 5

const ZoneSection = ({ zones }: { zones: ZoneDetail[] }) => {
  const [mode, setMode] = useState<"save" | "shot">("save")
  const [active, setActive] = useState<string | null>(null)

  if (zones.length === 0) {
    return <p className="text-sm text-muted">Zone data isn&apos;t available for this goalie yet.</p>
  }

  const ranked = [...zones].sort((a, b) =>
    mode === "save" ? b.savePctg - a.savePctg || b.saves - a.saves : zoneShots(b) - zoneShots(a))

  return (
    <div className="grid grid-cols-1 gap-8 lg:grid-cols-[minmax(0,1fr)_320px]">
      <div>
        <div className="mb-4 inline-flex rounded-full border border-line bg-paper p-1" role="group" aria-label="Map view">
          {([["save", "Save %"], ["shot", "Shot volume"]] as const).map(([value, label]) => (
            <button
              key={value}
              onClick={() => setMode(value)}
              aria-pressed={mode === value}
              className={`rounded-full px-4 py-1.5 text-xs font-semibold transition-colors ${
                mode === value ? "bg-cocoa text-white" : "text-ink-soft hover:text-ink"
              }`}
            >
              {label}
            </button>
          ))}
        </div>
        <div className="mx-auto max-w-[560px]">
          <ZoneRink zones={zones} mode={mode} active={active} onActive={setActive} />
        </div>
      </div>

      <div>
        <h3 className="mb-2 text-[11px] font-bold uppercase tracking-widest text-cocoa">
          {mode === "save" ? "Every zone, best to worst" : "Where the shots come from"}
        </h3>
        <table className="w-full text-sm tabular-nums" onMouseLeave={() => setActive(null)}>
          <thead>
            <tr className="border-b border-line text-left text-[10px] uppercase tracking-wider text-muted">
              <th className="py-1.5 font-semibold">Zone</th>
              <th className="py-1.5 text-right font-semibold">Shots</th>
              <th className="py-1.5 text-right font-semibold">SV%</th>
              <th className="py-1.5 text-right font-semibold">Pctile</th>
            </tr>
          </thead>
          <tbody>
            {ranked.map((zone) => {
              const thin = zone.saves < MIN_ZONE_SAVES
              return (
                <tr
                  key={zone.area}
                  onMouseEnter={() => setActive(zone.area)}
                  className={`border-b border-line-soft last:border-0 transition-colors ${active === zone.area ? "bg-sand/60" : ""} ${thin ? "text-faint" : "text-ink"}`}
                >
                  <td className="py-1.5 pl-1 pr-2">
                    <span className="flex items-center gap-2">
                      <span className="h-2.5 w-2.5 shrink-0 rounded-sm" style={{ background: thin ? "#eee9e3" : divergingFill(zone.savePctgPercentile) }} />
                      {zone.area}
                    </span>
                  </td>
                  <td className="py-1.5 text-right">{zoneShots(zone)}</td>
                  <td className={`py-1.5 text-right ${thin ? "" : "font-semibold"}`}>{formatPct(zone.savePctg)}</td>
                  <td className="py-1.5 pr-1 text-right">{ordinal(Math.round(zone.savePctgPercentile * 100))}</td>
                </tr>
              )
            })}
          </tbody>
        </table>
        <p className="mt-2 text-[11px] leading-snug text-muted">
          Grey rows have fewer than {MIN_ZONE_SAVES} saves, too few to read much into. Hover a row to find it on the rink.
        </p>
      </div>
    </div>
  )
}

export default ZoneSection
