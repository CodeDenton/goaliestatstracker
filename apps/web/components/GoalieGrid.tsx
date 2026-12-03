"use client"
import { useState } from "react"
import Goalie from "./Goalie"

// Below this many shots faced, save percentage and GSAx are mostly luck.
const MIN_SHOTS = 150
type GoalieStats = {
  shotLocationSummary?: { locationCode?: string; goalsAgainst?: number; saves?: number }[]
  gsax?: { gsax: number } | null
}
// The NHL's all-locations summary row; the rows arrive in no fixed order.
const shotsFaced = (g: GoalieStats) => {
  const all = g.shotLocationSummary?.find((row) => row.locationCode === "all")
  return (all?.goalsAgainst ?? 0) + (all?.saves ?? 0)
}

const GoalieGrid = ({ goalies, avgSavePctg, totalGoalies }: any) => {
  const [selectedTeam, setSelectedTeam] = useState("ALL")
  const [search, setSearch] = useState("")
  const [qualifiedOnly, setQualifiedOnly] = useState(true)
  type SortOption = 'savePctg' | 'gsax' | 'gaa' | 'gamesPlayed' | 'wins'

  const [sortBy, setSortBy] = useState<SortOption>('savePctg')

  const sortedSavePctg = [...(goalies ?? [])].sort((a: any, b: any) => (b.player.savePctg ?? 0) - (a.player.savePctg ?? 0))
  const sortedGAA = [...(goalies ?? [])].sort((a: any, b: any) => (a.player.goalsAgainstAvg ?? 0) - (b.player.goalsAgainstAvg ?? 0))
  const sortedGP = [...(goalies ?? [])].sort((a: any, b: any) => (b.player.gamesPlayed ?? 0) - (a.player.gamesPlayed ?? 0))
  const sortedWins = [...(goalies ?? [])].sort((a: any, b: any) => (b.player.wins ?? 0) - (a.player.wins ?? 0))
  // Goalies without GSAx yet (no scored shots) sort last.
  const sortedGsax = [...(goalies ?? [])].sort((a: GoalieStats, b: GoalieStats) => (b.gsax?.gsax ?? -Infinity) - (a.gsax?.gsax ?? -Infinity))
  const sortedGoalies = sortBy === 'savePctg' ? sortedSavePctg : sortBy === 'gsax' ? sortedGsax : sortBy === 'gaa' ? sortedGAA : sortBy == "wins" ? sortedWins : sortedGP;

  const teams = ["ALL", ...Array.from(
    new Set((goalies ?? []).map((g: any) => g.player?.team?.abbrev).filter(Boolean))
  ).sort()] as string[]

  const matching = sortedGoalies
    .filter((g: any) => selectedTeam === "ALL" || g.player?.team?.abbrev === selectedTeam)
    .filter((g: any) => {
      const name = `${g.player?.firstName?.default} ${g.player?.lastName?.default}`.toLowerCase()
      return name.includes(search.toLowerCase())
    })
  // A name search always finds the goalie, however few shots they've faced.
  const applyMinimum = qualifiedOnly && search.trim() === ""
  const filtered = matching.filter((g: GoalieStats) => !applyMinimum || shotsFaced(g) >= MIN_SHOTS)
  const hidden = matching.length - filtered.length

  const filteredAvg = filtered.reduce((sum: number, g: any) => sum + (g.player?.savePctg ?? 0), 0) / (filtered.length || 1)
  const filteredTotal = filtered.length

  return (
    <>
      {/* Stats strip */}
      <div className="flex items-center gap-6 px-6 py-3 border-b border-line max-w-7xl mx-auto w-full">
        <div className="flex items-center gap-1.5">
          <span className="text-xs text-muted">Avg SV%</span>
          <span className="text-xs font-semibold text-cocoa">{filteredAvg.toFixed(3)}</span>
        </div>
        <div className="w-px h-3 bg-line-strong" />
        <div className="flex items-center gap-1.5">
          <span className="text-xs text-muted">Goalies</span>
          <span className="text-xs font-semibold text-ink">{filteredTotal}</span>
        </div>
        <div className="w-px h-3 bg-line-strong" />
        <div className="flex items-center gap-1.5">
          <span className="text-xs text-muted">Season</span>
          <span className="text-xs font-semibold text-ink">2026–27 Regular Season</span>
        </div>
      </div>

      {/* Search and Sort */}
      <div className="max-w-7xl mx-auto px-6 pt-6 pb-2 flex items-center gap-3">
        <input
          type="text"
          value={search}
          onChange={(e) => setSearch(e.target.value)}
          placeholder="Search goalie..."
          className="w-64 bg-card border border-line-strong rounded-lg px-4 py-2 text-sm text-ink placeholder-faint focus:outline-none focus:border-cocoa transition-colors"
        />
        <div className="flex gap-2">
          <button
            onClick={() => setSortBy('savePctg')}
            className={`px-4 py-2 rounded-lg text-[11px] font-semibold tracking-wide transition-all ${
              sortBy === 'savePctg'
                ? 'bg-cocoa border border-cocoa text-white'
                : 'bg-card border border-line text-ink-soft hover:border-cocoa hover:text-ink'
            }`}
          >
            SV%
          </button>
          <button
            onClick={() => setSortBy('gsax')}
            className={`px-4 py-2 rounded-lg text-[11px] font-semibold tracking-wide transition-all ${
              sortBy === 'gsax'
                ? 'bg-cocoa border border-cocoa text-white'
                : 'bg-card border border-line text-ink-soft hover:border-cocoa hover:text-ink'
            }`}
          >
            GSAx
          </button>
          <button
            onClick={() => setSortBy('gaa')}
            className={`px-4 py-2 rounded-lg text-[11px] font-semibold tracking-wide transition-all ${
              sortBy === 'gaa'
                ? 'bg-cocoa border border-cocoa text-white'
                : 'bg-card border border-line text-ink-soft hover:border-cocoa hover:text-ink'
            }`}
          >
            GAA
          </button>
           <button
            onClick={() => setSortBy('gamesPlayed')}
            className={`px-4 py-2 rounded-lg text-[11px] font-semibold tracking-wide transition-all ${
              sortBy === 'gamesPlayed'
                ? 'bg-cocoa border border-cocoa text-white'
                : 'bg-card border border-line text-ink-soft hover:border-cocoa hover:text-ink'
            }`}
          >
            GP
          </button>
          <button
            onClick={() => setSortBy('wins')}
            className={`px-4 py-2 rounded-lg text-[11px] font-semibold tracking-wide transition-all ${
              sortBy === 'wins'
                ? 'bg-cocoa border border-cocoa text-white'
                : 'bg-card border border-line text-ink-soft hover:border-cocoa hover:text-ink'
            }`}
          >
            WINS
          </button>
        </div>
        <label className="ml-auto flex items-center gap-2 text-xs text-ink-soft cursor-pointer select-none">
          <input
            type="checkbox"
            checked={qualifiedOnly}
            onChange={(e) => setQualifiedOnly(e.target.checked)}
            className="accent-cocoa"
          />
          {MIN_SHOTS}+ shots faced
        </label>
      </div>

      {/* Team filter */}
      <div className="max-w-7xl mx-auto px-6 pt-6 pb-4">
        <div className="flex flex-wrap gap-2">
          {teams.map((team) => (
            <button
              key={team}
              onClick={() => setSelectedTeam(team)}
              className={`px-3 py-1 rounded-lg text-[11px] font-semibold tracking-wide transition-all ${
                selectedTeam === team
                  ? "bg-cocoa border border-cocoa text-white"
                  : "bg-card border border-line text-ink-soft hover:border-cocoa hover:text-ink"
              }`}
            >
              {team}
            </button>
          ))}
        </div>
      </div>

      {/* Goalie grid */}
      <section className="max-w-7xl mx-auto px-6 pb-16">
        <div className="flex items-center justify-between mb-5">
          <p className="text-xs text-muted">
            {filtered.length} goalie{filtered.length !== 1 ? "s" : ""}
            {selectedTeam !== "ALL" ? ` · ${selectedTeam}` : ""}
            {hidden > 0 && (
              <>
                {` · ${hidden} under ${MIN_SHOTS} shots hidden · `}
                <button onClick={() => setQualifiedOnly(false)} className="font-semibold text-cocoa hover:underline">
                  Show all
                </button>
              </>
            )}
          </p>
        </div>
        <div className="grid grid-cols-[repeat(auto-fill,minmax(220px,1fr))] gap-5">
          {filtered.map((g: any, index: number) => (
            <Goalie key={g.player.id} data={g} rank={index + 1} sortBy={sortBy} />
          ))}
        </div>
      </section>
    </>
  )
}

export default GoalieGrid
