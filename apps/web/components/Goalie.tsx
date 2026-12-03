"use client"
import { useState } from "react"
import GoalieModal from "./GoalieModal"
import { fmtGsax } from "./GsaxTrend"

const fmtSv = (v: number) => v.toFixed(3).substring(1)
const fmtGAA = (v: number) => v.toFixed(2)
 

const svColor = (v: number) =>
  v >= 0.94 ? "#047857"
    : v >= 0.91 ? "#4d7c0f"
      : v >= 0.89 ? "#b45309"
        : v >= 0.86 ? "#c2410c"
          : "#b91c1c"

const gaaColor = (v: number) =>
  v <= 2.0 ? "#047857"
  : v <= 2.5 ? "#4d7c0f"
  : v <= 3.0 ? "#b45309"
  : v <= 3.5 ? "#c2410c"
  : "#b91c1c"

const gpColor = (v: number) =>
  v >= 60 ? "#047857"
  : v >= 50 ? "#4d7c0f"
  : v >= 30 ? "#b45309"
  : v >= 20 ? "#c2410c"
  : "#b91c1c"

const winsColor = (v : number) =>
  v >= 30 ? "#047857"
  : v >= 20 ? "#4d7c0f"
  : v >= 15 ? "#b45309"
  : v >= 10 ? "#c2410c"
  : "#b91c1c"

// Neutral near zero: a goal or two either way is noise.
export const gsaxColor = (v: number) =>
  v >= 8 ? "#047857"
  : v >= 3 ? "#4d7c0f"
  : v > -3 ? "#6e625a"
  : v > -8 ? "#c2410c"
  : "#b91c1c"

const Goalie = ({ data, rank, sortBy }: any) => {

  //View goalie JSON
  // console.log(data)

  const [showModal, setShowModal] = useState(false)

  const teamLogo = data?.player?.team?.teamLogo?.light ?? data?.player?.team?.teamLogo?.dark
  const firstName = data?.player?.firstName?.default
  const lastName = data?.player?.lastName?.default
  const headshot = data?.player?.headshot

  const all = data?.shotLocationSummary?.[0]
  const sv = all?.savePctg ?? 0
  const shots = (all?.goalsAgainst ?? 0) + (all?.saves ?? 0)
  const saves = all?.saves ?? 0
  const pct = all?.savePctgPercentile ?? 0

  const gaa = data?.player?.goalsAgainstAvg ?? 0
  const gp = data?.player?.gamesPlayed ?? 0
  const wins = data?.player?.wins ?? 0
  const gsax = data?.gsax?.gsax as number | undefined


  return (
    <>
      <div
        onClick={() => setShowModal(true)}
        className="group relative bg-card border border-line rounded-2xl p-5 cursor-pointer transition-all duration-200 hover:-translate-y-1 hover:border-cocoa"
      >
        {/* Rank badge */}
        <div className="absolute top-3 left-3 text-[10px] font-bold text-muted tabular-nums">
          #{rank}
        </div>
        {/* Team logo watermark */}
        {teamLogo && (
          <img
            src={teamLogo}
            className="absolute right-4 top-4 w-10 h-10 opacity-10 group-hover:opacity-15 transition-opacity"
          />
        )}

        {/* Headshot */}
        <div className="flex justify-center mb-4">
          {headshot && (
            <img
              src={headshot}
              className="w-16 h-16 rounded-full border border-line-strong bg-sand object-cover"
            />
          )}
        </div>

        {/* Name */}
        <div className="text-center mb-4">
          <div className="text-sm font-semibold text-ink tracking-tight">
            {firstName} {lastName}
          </div>
          <div className="text-[10px] text-muted uppercase tracking-widest mt-0.5">
            {data?.player?.team?.abbrev ?? "NHL"}
          </div>
        </div>

        {/* Divider */}
        <div className="h-px bg-line-soft mb-4" />

        {/* Save % / GAA */}

        <div className="text-center mb-4">
          <div
            className="text-3xl font-bold tracking-tight tabular-nums"
             style={{ color: sortBy === 'gsax' ? (gsax === undefined ? "#8f8279" : gsaxColor(gsax)) : sortBy === 'gaa' ? gaaColor(gaa) : sortBy === 'gamesPlayed' ? gpColor(gp) : sortBy === "savePctg" ? svColor(sv) : winsColor(wins)}}
          >
            {sortBy === 'gsax'
              ? (gsax === undefined ? "—" : fmtGsax(gsax))
              : sortBy === 'gaa'
              ? fmtGAA(gaa)
              : sortBy === 'gamesPlayed' ? gp
              : sortBy === 'wins' ? wins
              : fmtSv(sv)}
          </div>
          <div className="text-[9px] text-muted uppercase tracking-widest mt-1">
            {sortBy === 'gsax' ? 'Goals Saved Above Expected' : sortBy === 'gaa' ? 'Goals Against Avg' : sortBy === 'savePctg' ? 'Save %' : sortBy === 'gamesPlayed' ? 'Games Played' : 'Wins'}
          </div>
        </div>

        {/* Stats row */}
        <div className="grid grid-cols-3 gap-2 text-center">
          {[
            { label: "Shots", value: shots },
            { label: "Saves", value: saves },
            { label: "Pctile", value: `${Math.round(pct * 100)}th` },
          ].map(({ label, value }) => (
            <div key={label} className="bg-paper rounded-lg py-2">
              <div className="text-xs font-semibold text-ink">{value}</div>
              <div className="text-[9px] text-muted uppercase tracking-wider mt-0.5">{label}</div>
            </div>
          ))}
        </div>

        {/* View Zone Map */}
        <div className="mt-4 text-center text-[9px] text-muted uppercase tracking-wider group-hover:text-cocoa transition-colors">
          View zone map →
        </div>
      </div>

      {showModal && (
        <GoalieModal
          data={data}
          firstName={firstName}
          lastName={lastName}
          headshot={headshot}
          teamLogo={teamLogo}
          onClose={() => setShowModal(false)}
        />
      )}
    </>
  )
}

export default Goalie