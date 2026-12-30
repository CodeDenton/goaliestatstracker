"use client"
import Link from "next/link"
import { useState } from "react"
import TeamLogo from "@/components/games/TeamLogo"
import { decisionLabel, formatPct } from "@/lib/games"
import { fmtGsax } from "@/lib/gsax"
import { formatShortDay, formatToi, type GameLogRow } from "@/lib/goalies"

const RECENT = 10

// Colour only where it carries the story: the result, and a game clearly above or below expected.
const decisionColor = (label: string | null) =>
  label === "W" ? "text-good-strong" : label === "L" || label === "OTL" ? "text-bad-strong" : "text-faint"
const gsaxClass = (v: number) => (v >= 0.5 ? "text-good-strong" : v <= -0.5 ? "text-bad-strong" : "text-ink-soft")

const GameLog = ({ rows, gsaxByGame }: { rows: GameLogRow[]; gsaxByGame: Record<number, number> }) => {
  const [showAll, setShowAll] = useState(false)
  if (rows.length === 0) return <p className="text-sm text-muted">No games played yet this season.</p>
  const shown = showAll ? rows : rows.slice(0, RECENT)

  return (
    <div>
      <div className="overflow-x-auto">
        <table className="w-full min-w-[640px] text-sm tabular-nums">
          <thead>
            <tr className="border-b border-line text-left text-xs text-muted">
              <th className="py-2 font-medium">Date</th>
              <th className="py-2 font-medium">Opponent</th>
              <th className="py-2 font-medium">Result</th>
              <th className="py-2 text-right font-medium">SA</th>
              <th className="py-2 text-right font-medium">SV</th>
              <th className="py-2 text-right font-medium">GA</th>
              <th className="py-2 text-right font-medium">SV%</th>
              <th className="py-2 text-right font-medium">GSAx</th>
              <th className="py-2 text-right font-medium">TOI</th>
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
                    <span className={`mr-2 inline-block w-8 font-medium ${decisionColor(decision)}`}>{decision ?? "—"}</span>
                    <span className="text-ink-soft">{row.teamScore}–{row.opponentScore}</span>
                    {row.starter === false && <span className="ml-2 text-xs text-faint">Relief</span>}
                  </td>
                  <td className="py-2 text-right">{row.shotsAgainst ?? "—"}</td>
                  <td className="py-2 text-right">{row.saves ?? "—"}</td>
                  <td className="py-2 text-right">{row.goalsAgainst ?? "—"}</td>
                  <td className="py-2 text-right">
                    {formatPct(row.savePctg)}
                  </td>
                  <td className={`py-2 text-right font-medium ${gsax === undefined ? "text-faint" : gsaxClass(gsax)}`}>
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
          type="button"
          className="mt-4 rounded-lg border border-line px-4 py-2 text-xs font-medium text-ink-soft transition-colors hover:border-cocoa hover:text-ink"
        >
          {showAll ? `Show last ${RECENT}` : `Show all ${rows.length} games`}
        </button>
      )}
    </div>
  )
}

export default GameLog
