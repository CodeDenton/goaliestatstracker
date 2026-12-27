"use client"
import { useMemo, useState, useSyncExternalStore } from "react"
import Goalie from "./Goalie"
import GoalieTable from "./GoalieTable"
import Select, { control, fieldLabel as label, panel } from "@/components/ui/Select"
import { MIN_SHOTS, type GoalieStats } from "@/lib/goalies"
import { NHL_TEAMS } from "@/lib/games"
import {
  METRICS, MINIMUM_PRESETS, meetsMinimum, metricById, sortGoalies,
  type MinimumBasis,
} from "@/lib/goalieMetrics"

const DEFAULTS = { sort: "savePctg", team: "", min: "shots" as MinimumBasis, minValue: MIN_SHOTS, reversed: false }

// The Cards / Table choice is kept in the browser, so Back from a profile and later visits open the same view.
// useSyncExternalStore renders "cards" on the server and during hydration, then switches to the saved view.
type View = "cards" | "table"
const VIEW_KEY = "goalies-view"
const viewListeners = new Set<() => void>()
const readView = (): View => (localStorage.getItem(VIEW_KEY) === "table" ? "table" : "cards")
const saveView = (view: View) => {
  localStorage.setItem(VIEW_KEY, view)
  viewListeners.forEach((listener) => listener())
}
const subscribeView = (listener: () => void) => {
  viewListeners.add(listener)
  window.addEventListener("storage", listener)
  return () => { viewListeners.delete(listener); window.removeEventListener("storage", listener) }
}

const GROUPS = Array.from(new Set(METRICS.map((m) => m.group)))

const teamName = (abbrev: string) => NHL_TEAMS.find((t) => t.abbreviation === abbrev)?.name ?? abbrev

/** `season` is the label for the season shown, e.g. "2026–27". */
const GoalieGrid = ({ goalies, season }: { goalies: GoalieStats[]; season: string }) => {
  const [search, setSearch] = useState("")
  const [team, setTeam] = useState(DEFAULTS.team)
  const [sortId, setSortId] = useState(DEFAULTS.sort)
  const [reversed, setReversed] = useState(DEFAULTS.reversed)
  const [basis, setBasis] = useState<MinimumBasis>(DEFAULTS.min)
  const [minimum, setMinimum] = useState(DEFAULTS.minValue)
  const view = useSyncExternalStore(subscribeView, readView, (): View => "cards")

  const sortByColumn = (id: string) => {
    if (id === sortId) setReversed((r) => !r)
    else { setSortId(id); setReversed(false) }
  }

  const metric = metricById(sortId)

  const teams = useMemo(
    () => Array.from(new Set(goalies.map((g) => g.player.team?.abbrev).filter((t): t is string => !!t)))
      .sort((a, b) => teamName(a).localeCompare(teamName(b))),
    [goalies],
  )

  const matching = goalies
    .filter((g) => !team || g.player.team?.abbrev === team)
    .filter((g) => `${g.player.firstName.default} ${g.player.lastName.default}`.toLowerCase().includes(search.trim().toLowerCase()))
  // A name search always finds the goalie, however little they've played.
  const applyMinimum = search.trim() === ""
  const qualified = matching.filter((g) => !applyMinimum || meetsMinimum(g, basis, minimum))
  const shown = sortGoalies(qualified, metric, reversed)
  const hidden = matching.length - qualified.length

  const savePctgs = shown.map((g) => METRICS[0].value(g)).filter((v): v is number => v != null)
  const avgSv = savePctgs.reduce((sum, v) => sum + v, 0) / (savePctgs.length || 1)

  const isDefault = sortId === DEFAULTS.sort && !reversed && !team && basis === DEFAULTS.min && minimum === DEFAULTS.minValue && !search
  const reset = () => {
    setSearch(""); setTeam(DEFAULTS.team); setSortId(DEFAULTS.sort); setReversed(false)
    setBasis(DEFAULTS.min); setMinimum(DEFAULTS.minValue)
  }

  const minimumUnit = basis === "games" ? "games played" : "shots faced"

  return (
    <>
      <h1 className="sr-only">NHL goalies, {season} regular season</h1>

      {/* Controls */}
      <div className="max-w-7xl mx-auto px-6 pt-8">
        <div className={panel}>
          <div className="grid grid-cols-1 gap-x-5 gap-y-4 sm:grid-cols-2 lg:grid-cols-[minmax(0,1.1fr)_minmax(0,1fr)_minmax(0,1.6fr)_minmax(0,1.3fr)]">
            <div>
              <label htmlFor="goalie-search" className={label}>Search</label>
              <div className="relative">
                <svg aria-hidden viewBox="0 0 16 16" className="pointer-events-none absolute left-3.5 top-1/2 h-4 w-4 -translate-y-1/2 text-faint">
                  <circle cx="7" cy="7" r="4.5" fill="none" stroke="currentColor" strokeWidth="1.6" />
                  <path d="M10.5 10.5L14 14" stroke="currentColor" strokeWidth="1.6" strokeLinecap="round" />
                </svg>
                <input
                  id="goalie-search"
                  type="search"
                  value={search}
                  onChange={(e) => setSearch(e.target.value)}
                  placeholder="Goalie name"
                  className={`${control} pl-10 pr-3.5 placeholder-faint`}
                />
              </div>
            </div>

            <div>
              <label htmlFor="goalie-team" className={label}>Team</label>
              <Select id="goalie-team" value={team} onChange={setTeam}>
                <option value="">All teams</option>
                {teams.map((t) => <option key={t} value={t}>{teamName(t)}</option>)}
              </Select>
            </div>

            <div>
              <label htmlFor="goalie-sort" className={label}>Sort by</label>
              <div className="flex gap-2">
                <div className="min-w-0 flex-1">
                  <Select id="goalie-sort" value={sortId} onChange={(id) => { setSortId(id); setReversed(false) }}>
                    {GROUPS.map((group) => (
                      <optgroup key={group} label={group}>
                        {METRICS.filter((m) => m.group === group).map((m) => (
                          <option key={m.id} value={m.id}>{m.label}</option>
                        ))}
                      </optgroup>
                    ))}
                  </Select>
                </div>
                <div role="group" aria-label="Order" className="flex h-11 shrink-0 rounded-lg border border-line-strong bg-paper p-1">
                  {[false, true].map((worstFirst) => (
                    <button
                      key={String(worstFirst)}
                      type="button"
                      aria-pressed={reversed === worstFirst}
                      onClick={() => setReversed(worstFirst)}
                      className={`rounded-md px-3 text-xs font-semibold transition-colors ${
                        reversed === worstFirst ? "bg-card text-ink shadow-sm" : "text-muted hover:text-ink"
                      }`}
                    >
                      {worstFirst ? "Worst" : "Best"}
                    </button>
                  ))}
                </div>
              </div>
            </div>

            <div>
              <label htmlFor="goalie-min" className={label}>Minimum</label>
              <div className="flex gap-2">
                <div className="min-w-0 flex-1">
                  <Select
                    id="goalie-min"
                    value={basis}
                    onChange={(value) => {
                      const next = value as MinimumBasis
                      if (next !== "none" && next !== basis) setMinimum(next === "shots" ? MIN_SHOTS : 10)
                      setBasis(next)
                    }}
                  >
                    <option value="shots">Shots faced</option>
                    <option value="games">Games played</option>
                    <option value="none">No minimum</option>
                  </Select>
                </div>
                {basis !== "none" && (
                  <div className="w-24 shrink-0">
                    <input
                      type="number"
                      min={0}
                      step={basis === "shots" ? 50 : 1}
                      value={minimum}
                      onChange={(e) => setMinimum(Math.max(0, Number(e.target.value) || 0))}
                      list={`presets-${basis}`}
                      aria-label={`Minimum ${minimumUnit}`}
                      className={`${control} px-3.5 tabular-nums`}
                    />
                    <datalist id={`presets-${basis}`}>
                      {MINIMUM_PRESETS[basis].map((v) => <option key={v} value={v} />)}
                    </datalist>
                  </div>
                )}
              </div>
            </div>
          </div>
        </div>

        {/* Summary */}
        <div className="flex flex-wrap items-center justify-between gap-2 px-1 pt-4 pb-5 text-xs text-muted">
          <p>
            <span className="font-semibold text-cocoa">{shown.length}</span> goalie{shown.length !== 1 ? "s" : ""}
            {team ? ` · ${teamName(team)}` : ""}
            {shown.length > 0 && <> · avg save % <span className="font-semibold text-ink tabular-nums">{avgSv.toFixed(3).substring(1)}</span></>}
            {` · ${season} regular season`}
            {applyMinimum && hidden > 0 && (
              <>
                {` · ${hidden} under ${minimum} ${minimumUnit} hidden · `}
                <button onClick={() => setBasis("none")} className="ml-1 rounded-full bg-sand/60 px-2.5 py-1 font-semibold text-cocoa transition-colors hover:bg-sand">Show all</button>
              </>
            )}
          </p>
          <div className="flex items-center gap-3">
            {!isDefault && (
              <button type="button" onClick={reset} className="rounded-full bg-sand/60 px-2.5 py-1 font-semibold text-cocoa transition-colors hover:bg-sand">
                Reset filters
              </button>
            )}
            <div role="group" aria-label="View" className="flex rounded-lg border border-line-strong bg-paper p-0.5">
              {([["cards", "Cards"], ["table", "Table"]] as const).map(([value, text]) => (
                <button
                  key={value}
                  type="button"
                  aria-pressed={view === value}
                  onClick={() => saveView(value)}
                  className={`flex items-center gap-1.5 rounded-md px-2.5 py-1 font-semibold transition-colors ${
                    view === value ? "bg-card text-ink shadow-sm" : "text-muted hover:text-ink"
                  }`}
                >
                  <svg aria-hidden viewBox="0 0 16 16" className="h-3.5 w-3.5">
                    {value === "cards"
                      ? <path d="M2.5 2.5h4.5v4.5H2.5zM9 2.5h4.5v4.5H9zM2.5 9h4.5v4.5H2.5zM9 9h4.5v4.5H9z" fill="none" stroke="currentColor" strokeWidth="1.4" strokeLinejoin="round" />
                      : <path d="M2.5 3.5h11M2.5 6.5h11M2.5 9.5h11M2.5 12.5h11" fill="none" stroke="currentColor" strokeWidth="1.4" strokeLinecap="round" />}
                  </svg>
                  {text}
                </button>
              ))}
            </div>
          </div>
        </div>
      </div>

      {/* Goalie grid */}
      <section className="max-w-7xl mx-auto px-6 pb-16">
        {shown.length === 0 ? (
          <p className="py-16 text-center text-sm text-muted">No goalies match these filters.</p>
        ) : view === "table" ? (
          <GoalieTable goalies={shown} sortId={sortId} reversed={reversed} onSort={sortByColumn} />
        ) : (
          <div className="grid grid-cols-[repeat(auto-fill,minmax(250px,1fr))] gap-5">
            {shown.map((g, index) => (
              <div key={g.player.id} className="animate-rise" style={{ animationDelay: `${Math.min(index, 12) * 30}ms` }}>
                <Goalie data={g} rank={index + 1} metric={metric} />
              </div>
            ))}
          </div>
        )}
      </section>
    </>
  )
}

export default GoalieGrid
