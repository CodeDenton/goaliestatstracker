import type { Metadata } from "next"
import Breadcrumbs from "@/components/Breadcrumbs"
import { fetchSeasonLabel } from "@/lib/season"
import { preview } from "@/lib/site"
import { notFound } from "next/navigation"
import GsaxTrend from "@/components/GsaxTrend"
import GoalieAvatar from "@/components/games/GoalieAvatar"
import GameLog from "@/components/goalie/GameLog"
import NightBadge from "@/components/goalie/NightBadge"
import ZoneSection from "@/components/goalie/ZoneSection"
import { NHL_TEAMS, formatPct } from "@/lib/games"
import { fmtGsax } from "@/lib/gsax"
import { fetchNightArchive, nightsWonBy } from "@/lib/nights"
import {
  MIN_SHOTS, ageOn, fetchBio, fetchGameLog, fetchGoalies, formatHeight, leagueRank, locationSummary, divergingFill, ordinal, shotsFaced,
  type GoalieStats, type LocationCode,
} from "@/lib/goalies"

type Props = { params: Promise<{ goalieId: string }> }

// No goalies are built ahead of time: each is rendered on its first visit, then served from cache.
export async function generateStaticParams() {
  return []
}

async function findGoalie(goalieId: string) {
  const goalies = await fetchGoalies()
  const goalie = goalies.find((g) => String(g.player.id) === goalieId)
  return goalie ? { goalie, goalies } : null
}

const fullName = (goalie: GoalieStats) => `${goalie.player.firstName.default} ${goalie.player.lastName.default}`

export async function generateMetadata({ params }: Props): Promise<Metadata> {
  const found = await findGoalie((await params).goalieId)
  if (!found) return preview("Goalie not found · CreaseVision")
  const { goalie } = found
  const team = goalie.player.team.commonName.default
  return preview(
    `${fullName(goalie)} · CreaseVision`,
    `${fullName(goalie)}${team ? ` (${team})` : ""}: save percentage, goals saved above expected and shot maps this season.`,
  )
}

const DANGER: { code: LocationCode; label: string; blurb: string }[] = [
  { code: "high", label: "High danger", blurb: "Slot and crease" },
  { code: "mid", label: "Mid range", blurb: "Circles and high slot" },
  { code: "long", label: "Long range", blurb: "Points and outside" },
]

export default async function GoaliePage({ params }: Props) {
  const found = await findGoalie((await params).goalieId)
  if (!found) notFound()
  const { goalie, goalies } = found
  const { player, gsax } = goalie
  const id = player.id
  // The badge is an extra: if the archive is slow (it's rebuilt after each refresh) the profile renders without it.
  const [gameLog, season, nights] = await Promise.all([fetchGameLog(id), fetchSeasonLabel(), fetchNightArchive({ timeoutMs: 3000 })])
  // NHL's season numbers can lag our own game log (or be missing for a goalie who barely played),
  // so fall back to totals from the games we have.
  const team = player.team.abbrev ?? gameLog[0]?.team ?? null
  const teamName = NHL_TEAMS.find((t) => t.abbreviation === team)?.name ?? player.team.commonName.default ?? "NHL"
  const logTotal = (field: "shotsAgainst" | "saves" | "goalsAgainst") => gameLog.reduce((sum, g) => sum + (g[field] ?? 0), 0)

  const all = locationSummary(goalie, "all")
  const shots = all ? shotsFaced(goalie) : logTotal("shotsAgainst")
  const saves = all ? all.saves : logTotal("saves")
  const goalsAgainst = all ? all.goalsAgainst : logTotal("goalsAgainst")
  const qualified = shots >= MIN_SHOTS
  const svRank = leagueRank(goalies, id, (g) => g.player.savePctg)
  const gsaxRank = leagueRank(goalies, id, (g) => g.gsax?.gsax)
  const gaaRank = leagueRank(goalies, id, (g) => (g.player.goalsAgainstAvg == null ? null : -g.player.goalsAgainstAvg))

  const gsaxByGame: Record<number, number> = Object.fromEntries((gsax?.games ?? []).map((g) => [g.gameId, g.gsax]))
  const recent = gameLog.slice(0, 10)
  const recentShots = recent.reduce((sum, g) => sum + (g.shotsAgainst ?? 0), 0)
  const recentSaves = recent.reduce((sum, g) => sum + (g.saves ?? 0), 0)
  const recentSv = recentShots > 0 ? recentSaves / recentShots : null
  const recentGsax = recent.some((g) => gsaxByGame[g.gameId] !== undefined)
    ? recent.reduce((sum, g) => sum + (gsaxByGame[g.gameId] ?? 0), 0)
    : null

  // Expected goals per 60 minutes of ice time, measured the same way as GAA, so the two compare directly.
  const minutes = gameLog.reduce((sum, g) => sum + (g.timeOnIceSeconds ?? 0), 0) / 60
  const expectedGaa = gsax && minutes > 0 ? (gsax.expectedGoalsAgainst * 60) / minutes : null
  const actualGaa = gsax && minutes > 0 ? (gsax.goalsAgainst * 60) / minutes : null
  const gaaGap = expectedGaa != null && actualGaa != null ? expectedGaa - actualGaa : null

  const bio = await fetchBio(id)
  const age = ageOn(bio?.birthDate ?? null)
  const career = bio?.careerTotals?.regularSeason
  const shutouts = bio?.featuredStats?.regularSeason?.subSeason?.shutouts
  const draft = bio?.draftDetails
  const birthplace = bio?.birthCity
    ? [bio.birthCity.default, bio.birthStateProvince?.default, bio.birthCountry].filter(Boolean).join(", ")
    : null
  const bioFacts: [string, string | null][] = bio ? [
    ["Age", age == null ? null : String(age)],
    ["Height", formatHeight(bio.heightInInches)],
    ["Weight", bio.weightInPounds == null ? null : `${bio.weightInPounds} lb`],
    ["Catches", bio.shootsCatches === "L" ? "Left" : bio.shootsCatches === "R" ? "Right" : null],
    ["Born", birthplace],
    ["Draft", draft ? `${draft.year} · Rd ${draft.round}, #${draft.overallPick} ${draft.teamAbbrev}` : "Undrafted"],
  ] : []
  const recentGames = [...recent].reverse().map((g) => ({ id: g.gameId, gsax: gsaxByGame[g.gameId] }))

  return (
    <main className="mx-auto flex max-w-6xl flex-col gap-6 px-6 pt-7 pb-20 font-sans">
      <Breadcrumbs trail={[{ href: "/", label: "Goalies" }, { label: fullName(goalie) }]} />

      <section aria-label={`${fullName(goalie)} season summary`} className="animate-rise overflow-hidden rounded-3xl border border-line bg-card">
        {/* Hero band */}
        <div className="relative overflow-hidden bg-cocoa-dark text-white">
          {bio?.heroImage && (
            <div
              aria-hidden="true"
              className="absolute inset-y-0 right-0 w-full bg-cover bg-center md:w-[62%]"
              // A mask, not a colored gradient, fades the photo in, so its left edge never shows as a seam.
              style={{
                backgroundImage: `url(${bio.heroImage})`,
                maskImage: "linear-gradient(90deg, transparent 0%, rgba(0,0,0,0.35) 35%, rgba(0,0,0,0.8) 100%)",
                WebkitMaskImage: "linear-gradient(90deg, transparent 0%, rgba(0,0,0,0.35) 35%, rgba(0,0,0,0.8) 100%)",
              }}
            />
          )}
          <div className="relative flex flex-col gap-6 p-7 md:p-9">
            <div className="flex flex-wrap items-center gap-5">
              <GoalieAvatar name={fullName(goalie)} src={player.headshot} team={team} size={104} />
              <div>
                <p className="text-xs font-semibold uppercase tracking-[0.2em] text-white/60">
                  {player.sweaterNumber != null && <>#{player.sweaterNumber} · </>}{teamName}
                </p>
                <h1 className="mt-1 text-4xl font-bold tracking-tight md:text-5xl">{fullName(goalie)}</h1>
                <p className="mt-2 text-sm text-white/80 tabular-nums">
                  {season && <>{season} · </>}{player.gamesPlayed ?? gameLog.length} GP ·{" "}
                  <span className="font-semibold text-white">{player.wins ?? 0}–{player.losses ?? 0}–{player.overtimeLosses ?? 0}</span>
                  {shutouts != null && <> · {shutouts} SO</>}
                </p>
                <div className="mt-3 empty:hidden">
                  <NightBadge dates={nightsWonBy(nights, id)} />
                </div>
              </div>
            </div>

            {bioFacts.length > 0 && (
              <dl className="flex max-w-3xl flex-wrap gap-x-7 gap-y-3">
                {bioFacts.filter(([, value]) => value).map(([label, value]) => (
                  <div key={label}>
                    <dt className="text-[10px] font-semibold uppercase tracking-widest text-white/55">{label}</dt>
                    <dd className="mt-0.5 text-sm font-semibold">{value}</dd>
                  </div>
                ))}
              </dl>
            )}

            {career && career.gamesPlayed > 0 && (
              <p className="text-xs text-white/70 tabular-nums">
                <span className="font-semibold uppercase tracking-widest text-white/55">NHL career</span>
                <span className="ml-3">
                  {career.gamesPlayed} GP · {career.wins} W · {formatPct(career.savePctg)} SV% · {career.goalsAgainstAvg.toFixed(2)} GAA · {career.shutouts} SO
                </span>
              </p>
            )}
          </div>
        </div>

        {!qualified && (
          <p className="border-b border-line bg-sand/50 px-7 py-3 text-sm text-ink-soft">
            {player.firstName.default} has faced {shots} shots this season. Under {MIN_SHOTS}, these rates say more about luck than
            skill, so they aren&apos;t ranked.
          </p>
        )}

        {/* Stats band: hairlines between cells in any column count */}
        <div className="grid grid-cols-2 gap-px bg-line-soft md:grid-cols-3 lg:grid-cols-6">
          <Stat label="Save %" value={player.savePctg == null ? "—" : formatPct(player.savePctg)}
            context={all ? `League avg ${formatPct(all.savePctgLeagueAvg)}` : undefined}>
            <RankMeter rank={svRank} />
          </Stat>
          <Stat label="GSAx" value={gsax ? fmtGsax(gsax.gsax) : "—"}
            context={gsax?.gsaxPer60 != null ? `${gsax.gsaxPer60 > 0 ? "+" : ""}${gsax.gsaxPer60.toFixed(2)} per 60` : undefined}>
            <RankMeter rank={gsaxRank} />
          </Stat>
          <Stat label="GAA" value={player.goalsAgainstAvg == null ? "—" : player.goalsAgainstAvg.toFixed(2)} context="Goals a game">
            <RankMeter rank={gaaRank} />
          </Stat>
          <Stat label="Shots faced" value={shots} context={`${saves} saves`}>
            <SplitBar parts={[{ value: saves, color: "#8f6646" }, { value: goalsAgainst, color: "#e07b45" }]} />
            <p className="mt-1.5 text-[11px] text-muted">{goalsAgainst} goals against</p>
          </Stat>
          <Stat label="Expected GAA" value={expectedGaa == null ? "—" : expectedGaa.toFixed(2)}
            context={gaaGap == null ? undefined : `${Math.abs(gaaGap).toFixed(2)} ${gaaGap >= 0 ? "fewer" : "more"} a game than expected`}>
            {expectedGaa != null && actualGaa != null && <ExpectedVsActual expected={expectedGaa} actual={actualGaa} />}
            {gsax && <p className="mt-1.5 text-[11px] text-muted">So far: {gsax.expectedGoalsAgainst.toFixed(1)} expected, {gsax.goalsAgainst} allowed</p>}
          </Stat>
          <Stat label={`Last ${recent.length}`} value={recentSv == null ? "—" : formatPct(recentSv)}
            context={recentGsax == null ? "Save %" : `Save % · ${fmtGsax(recentGsax)} GSAx`}>
            <GameStrip games={recentGames} />
          </Stat>
        </div>
      </section>

      {/* Danger splits */}
      {all && (
      <Section title="By shot danger" blurb="Save percentage by where shots come from, against the league average and percentile.">
        <div className="grid grid-cols-1 gap-4 md:grid-cols-3">
          {DANGER.map(({ code, label, blurb }) => {
            const row = locationSummary(goalie, code)
            if (!row) return null
            return (
              <div key={code} className="rounded-xl border border-line-soft bg-paper p-4">
                <div className="flex items-baseline justify-between">
                  <span className="text-sm font-semibold text-ink">{label}</span>
                  <span className="text-[11px] text-muted">{blurb}</span>
                </div>
                <div className="mt-2 flex items-baseline gap-2 tabular-nums">
                  <span className="text-3xl font-semibold tracking-tight text-ink">
                    {formatPct(row.savePctg)}
                  </span>
                  <span className="text-xs text-muted">league {formatPct(row.savePctgLeagueAvg)}</span>
                </div>
                <PercentileBar value={row.savePctgPercentile} />
                <div className="mt-3 flex justify-between text-xs text-ink-soft tabular-nums">
                  <span>{row.saves + row.goalsAgainst} shots</span>
                  <span>{row.goalsAgainst} goals</span>
                </div>
              </div>
            )
          })}
        </div>
      </Section>
      )}

      {/* GSAx */}
      {gsax && gsax.games.length >= 2 && (
        <Section
          title="Goals saved above expected, game by game"
          blurb="The season total after each game. Rising stretches are hot, falling ones cold. Hover to see any game."
        >
          <GsaxTrend games={gsax.games} size="large" />
        </Section>
      )}

      {/* Zones */}
      <Section title="Where pucks get past" blurb="All 17 NHL shot zones on the offensive zone, coloured by how this goalie compares to the league from each spot.">
        <ZoneSection zones={goalie.shotLocationDetails ?? []} />
      </Section>

      {/* Game log */}
      <Section title="Game log" blurb="Newest first. Click a date to open that game.">
        <GameLog rows={gameLog} gsaxByGame={gsaxByGame} />
      </Section>
    </main>
  )
}

const Stat = ({ label, value, context, children }: {
  label: string; value: string | number; context?: string; children?: React.ReactNode
}) => (
  <div className="flex flex-col bg-card px-5 py-5">
    <span className="text-[10px] font-bold uppercase tracking-widest text-muted">{label}</span>
    <span className="mt-1 text-[32px] font-semibold leading-none tracking-tight text-ink tabular-nums">{value}</span>
    {context && <span className="mt-1.5 text-xs text-ink-soft tabular-nums">{context}</span>}
    <div className="mt-auto pt-4">{children}</div>
  </div>
)

/** Where the goalie sits among qualified goalies: a full bar is first in the league. */
const RankMeter = ({ rank }: { rank: { rank: number; of: number } | null }) => {
  if (!rank) return <p className="text-[11px] text-faint">Not ranked</p>
  const share = rank.of > 1 ? (rank.of - rank.rank) / (rank.of - 1) : 1
  return (
    <div>
      <div className="h-1.5 rounded-full bg-line-soft">
        <div className="h-full rounded-full" style={{ width: `${Math.max(share * 100, 4)}%`, background: divergingFill(share) }} />
      </div>
      <p className="mt-1.5 text-[11px] text-muted tabular-nums">
        <span className="font-semibold text-ink">{ordinal(rank.rank)}</span> of {rank.of} qualified
      </p>
    </div>
  )
}

const SplitBar = ({ parts }: { parts: { value: number; color: string }[] }) => {
  const total = parts.reduce((sum, p) => sum + p.value, 0)
  if (total === 0) return null
  return (
    <div className="flex h-1.5 gap-0.5 overflow-hidden rounded-full">
      {parts.filter((p) => p.value > 0).map((p, i) => (
        <span key={i} style={{ width: `${(p.value / total) * 100}%`, background: p.color }} />
      ))}
    </div>
  )
}

/** Expected and actual goals a game on one scale, so the gap between them is the story. */
const ExpectedVsActual = ({ expected, actual }: { expected: number; actual: number }) => {
  const max = Math.max(expected, actual)
  const rows = [
    { label: "Exp", value: expected, color: "#d6ccc2" },
    { label: "Act", value: actual, color: actual <= expected ? "#4aa392" : "#e07b45" },
  ]
  return (
    <div className="flex flex-col gap-1">
      {rows.map((row) => (
        <div key={row.label} className="flex items-center gap-2 text-[10px] text-muted tabular-nums">
          <span className="w-6">{row.label}</span>
          <span className="h-1.5 rounded-full" style={{ width: `${(row.value / max) * 70}%`, background: row.color }} />
          <span>{row.value.toFixed(2)}</span>
        </div>
      ))}
    </div>
  )
}

/** One bar per recent game, oldest to newest: up and teal for saving more than expected. */
const GameStrip = ({ games }: { games: { id: number; gsax: number | undefined }[] }) => {
  const max = Math.max(1, ...games.map((g) => Math.abs(g.gsax ?? 0)))
  return (
    <div>
      <div className="flex h-9 items-center gap-[3px]" role="img"
        aria-label={`GSAx in each of the last ${games.length} games`}>
        {games.map((g) => {
          const v = g.gsax ?? 0
          const h = Math.max(2, (Math.abs(v) / max) * 16)
          return (
            <span key={g.id} className="relative flex h-full flex-1 flex-col justify-center" title={g.gsax === undefined ? "No xG" : fmtGsax(v)}>
              <span className="mx-auto w-full rounded-[2px]"
                style={{ height: h, background: g.gsax === undefined ? "#eee9e3" : v >= 0 ? "#4aa392" : "#e07b45",
                  transform: `translateY(${v >= 0 ? -h / 2 : h / 2}px)` }} />
            </span>
          )
        })}
      </div>
      <p className="mt-1 text-[11px] text-muted">GSAx by game, oldest to newest</p>
    </div>
  )
}

const PercentileBar = ({ value }: { value: number }) => (
  <div className="mt-3">
    <div className="relative h-1.5 rounded-full bg-line-soft">
      <div className="absolute inset-y-0 left-0 rounded-full" style={{ width: `${value * 100}%`, background: divergingFill(value) }} />
    </div>
    <div className="mt-1 text-[11px] text-muted">{ordinal(Math.round(value * 100))} percentile</div>
  </div>
)

const Section = ({ title, blurb, children }: { title: string; blurb?: string; children: React.ReactNode }) => (
  <section className="rounded-2xl border border-line bg-card p-6">
    <h2 className="text-lg font-semibold text-ink">{title}</h2>
    {blurb && <p className="mt-0.5 mb-4 text-sm text-muted">{blurb}</p>}
    {children}
  </section>
)
