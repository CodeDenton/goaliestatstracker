"use client"
import Link from "next/link"
import { useState } from "react"
import TeamLogo from "@/components/games/TeamLogo"
import { decisionLabel, formatPct } from "@/lib/games"
import { fmtGsax, gsaxColor } from "@/lib/gsax"
import { formatShortDay, formatToi, svColor, type GameLogRow } from "@/lib/goalies"

const RECENT = 10

const decisionColor = (label: string | null) =>
  label === "W" ? "text-[#047857]" : label === "L" ? "text-[#b91c1c]" : label === "OTL" ? "text-[#b45309]" : "text-faint"

const GameLog = ({ rows, gsaxByGame }: { rows: GameLogRow[]; gsaxByGame: Record<number, number> }) => {
  const [showAll, setShowAll] = useState(false)
  if (rows.length === 0) return <p className="text-sm text-muted">No games played yet this season.</p>
  const shown = showAll ? rows : rows.slice(0, RECENT)

  return (
    <div>
      <div className="overflow-x-auto">
        <table className="w-full min-w-[640px] text-sm tabular-nums">
          <thead>
            <tr className="border-b border-line text-left text-[10px] uppercase tracking-wider text-muted">
              <th className="py-2 font-semibold">Date</th>
              <th className="py-2 font-semibold">Opponent</th>
              <th className="py-2 font-semibold">Result</th>
              <th className="py-2 text-right font-semibold">SA</th>
              <th className="py-2 text-right font-semibold">SV</th>
              <th className="py-2 text-right font-semibold">GA</th>
              <th className="py-2 text-right font-semibold">SV%</th>
              <th className="py-2 text-right font-semibold">GSAx</th>
              <th className="py-2 text-right font-semibold">TOI</th>
            </tr>
          </thead>
          <tbody>
            {shown.map((row) => {
              const decision = decisionLabel(row.decision)
              const gsax = gsaxByGame[row.gameId]
              return (
                <tr key={row.gameId} className="border-b border-line-soft last:border-0 hover:bg-paper">
                  <td className="py-2 text-ink-soft">
                    <Link href={`/games/${row.gameId}`} className="hover:text-cocoa hover:underline">
                      {formatShortDay(row.gameDate)}
                    </Link>
                  </td>
                  <td className="py-2">
                    <span className="flex items-center gap-2">
                      <TeamLogo abbreviation={row.opponent} size={22} />
                      {row.opponent ?? "—"}
                    </span>
                  </td>
                  <td className="py-2">
                    <span className={`mr-2 inline-block w-8 font-bold ${decisionColor(decision)}`}>{decision ?? "—"}</span>
                    <span className="text-ink-soft">{row.teamScore}–{row.opponentScore}</span>
                    {row.starter === false && <span className="ml-2 text-[10px] uppercase tracking-wider text-faint">relief</span>}
                  </td>
                  <td className="py-2 text-right">{row.shotsAgainst ?? "—"}</td>
                  <td className="py-2 text-right">{row.saves ?? "—"}</td>
                  <td className="py-2 text-right">{row.goalsAgainst ?? "—"}</td>
                  <td className="py-2 text-right font-semibold" style={row.savePctg == null ? undefined : { color: svColor(row.savePctg) }}>
                    {formatPct(row.savePctg)}
                  </td>
                  <td className="py-2 text-right font-semibold" style={gsax === undefined ? undefined : { color: gsaxColor(gsax, "game") }}>
                    {gsax === undefined ? "—" : fmtGsax(gsax)}
                  </td>
                  <td className="py-2 text-right text-ink-soft">{formatToi(row.timeOnIceSeconds)}</td>
                </tr>
              )
            })}
          </tbody>
        </table>
      </div>
      {rows.length > RECENT && (
        <button
          onClick={() => setShowAll(!showAll)}
          className="mt-3 rounded-lg border border-line px-4 py-2 text-xs font-semibold text-ink-soft hover:border-cocoa hover:text-ink"
        >
          {showAll ? `Show last ${RECENT}` : `Show all ${rows.length} games`}
        </button>
      )}
    </div>
  )
}

export default GameLog
