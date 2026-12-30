// Goalie of the Night: types and helpers for /api/nights. Shapes match NightScorer and NightService in the API.

import type { GameSummary } from "./games"
import { withFullNames } from "./live"
import { fmtGsax } from "./gsax"

export type RubricItem = {
  /** gsax, highDangerSaves, workload, bigSaves, win or shutout; new inputs may appear. */
  input: string
  /** GSAx, extra high-danger saves, shots faced, big saves, or 1 for a win or shutout. */
  value: number
  points: number
}

export type NightPick = {
  goalieId: number
  name: string | null
  headshot: string | null
  team: string | null
  gameId: number
  opponent: string | null
  shotsAgainst: number | null
  saves: number | null
  goalsAgainst: number | null
  gsax: number
  score: number
  rubric: RubricItem[]
}

export type SaveOfTheNight = {
  goalieId: number | null
  goalieName: string | null
  headshot: string | null
  team: string | null
  shooter: string | null
  gameId: number
  eventId: number | null
  xg: number
  period: number | null
  timeInPeriod: string | null
}

export type Night = {
  date: string
  /** "stored" once imported, "live" from the NHL's feed before that, "unverified" when only stored games could be read. */
  source: string
  winner: NightPick | null
  roughNight: NightPick | null
  saveOfTheNight: SaveOfTheNight | null
  ranking: NightPick[]
  games: GameSummary[]
}

export type ArchivedNight = { date: string; winner: NightPick }
export type NightArchive = { season: string; nights: ArchivedNight[] }

const api = (path: string) => `${process.env.NEXT_PUBLIC_API_URL}${path}`
// A finished night only changes once, when the nightly import replaces the live feed's numbers. A minute keeps a
// night that has just finished from waiting long behind an "in progress" answer.
const A_MINUTE = { next: { revalidate: 60 } }
// The archive only changes with the nightly import, and the night pages add the latest night themselves. Hourly
// also keeps goalie profiles, which read it for the badge, regenerating on their usual hourly cycle.
const HOURLY = { next: { revalidate: 3600 } }
/** For an extra on a page that works without it (the home card, the profile badge): a slow answer is dropped. */
export const EXTRA_TIMEOUT_MS = 3000

const withNames = (night: Night): Night => ({ ...night, games: night.games.map(withFullNames) })

export type NightResult =
  | { kind: "night"; night: Night }
  /** Some of the night's games are still being played. */
  | { kind: "in-progress" }
  /** No regular-season games that day, not played yet, or not a date. */
  | { kind: "missing" }

/** One night. Throws if the API fails, or is slower than timeoutMs when given, so the page shows its error screen. */
export async function fetchNight(date: string, timeoutMs?: number): Promise<NightResult> {
  if (!/^\d{4}-\d{2}-\d{2}$/.test(date)) return { kind: "missing" }
  const res = await fetch(api(`/api/nights/${date}`), { ...A_MINUTE, signal: timeoutMs ? AbortSignal.timeout(timeoutMs) : undefined })
  if (res.status === 409) return { kind: "in-progress" }
  if (res.status === 404 || res.status === 400) return { kind: "missing" }
  if (!res.ok) throw new Error(`Night API failed with ${res.status}`)
  return { kind: "night", night: withNames(await res.json()) }
}

/** The most recent finished night, or null if there isn't one or the API fails or is slow. */
export async function fetchLatestNight(): Promise<Night | null> {
  try {
    const res = await fetch(api("/api/nights/latest"), { ...A_MINUTE, signal: AbortSignal.timeout(EXTRA_TIMEOUT_MS) })
    if (!res.ok) return null
    return withNames(await res.json())
  } catch (error) {
    console.error("Latest night failed", error)
    return null
  }
}

/**
 * The season's stored nights, newest first, or an empty list if the API fails. With timeoutMs, a slow answer
 * also gives an empty list: the archive takes the API several seconds to rebuild after each refresh.
 */
export async function fetchNightArchive(timeoutMs?: number): Promise<ArchivedNight[]> {
  try {
    const res = await fetch(api("/api/nights"), { ...HOURLY, signal: timeoutMs ? AbortSignal.timeout(timeoutMs) : undefined })
    if (!res.ok) throw new Error(`Night archive API failed with ${res.status}`)
    return ((await res.json()) as NightArchive).nights
  } catch (error) {
    console.error("Night archive failed", error)
    return []
  }
}

/**
 * Every night to list, newest first: the stored archive plus the latest night if the import hasn't stored it yet.
 */
export function allNights(archive: ArchivedNight[], latest: Night | null): ArchivedNight[] {
  if (!latest?.winner || archive.some((n) => n.date === latest.date)) return archive
  return [{ date: latest.date, winner: latest.winner }, ...archive].sort((a, b) => b.date.localeCompare(a.date))
}

/** The nights this goalie was Goalie of the Night, newest first. */
export const nightsWonBy = (nights: ArchivedNight[], goalieId: number): string[] =>
  nights.filter((n) => n.winner.goalieId === goalieId).map((n) => n.date)

/** The nights either side of `date` in the list, for previous and next links. */
export function neighbours(nights: ArchivedNight[], date: string): { previous: string | null; next: string | null } {
  // The list is newest first, so the previous night comes after this one.
  const older = nights.filter((n) => n.date < date).map((n) => n.date)
  const newer = nights.filter((n) => n.date > date).map((n) => n.date)
  return { previous: older.length ? older[0] : null, next: newer.length ? newer[newer.length - 1] : null }
}

const plural = (n: number, one: string, many = `${one}s`) => `${n} ${n === 1 ? one : many}`

/**
 * The rubric as short chips, only for inputs that moved the score: "+2.1 GSAx", "+1.3 high-danger saves vs
 * expected", "38 shots", "2 big saves", "Shutout". GSAx always shows, as the lead input. Unknown inputs are skipped.
 */
export function rubricChips(rubric: RubricItem[]): { input: string; label: string; points: number }[] {
  const chips: { input: string; label: string; points: number }[] = []
  for (const item of rubric) {
    if (item.input !== "gsax" && item.points === 0) continue
    const label =
      item.input === "gsax" ? `${fmtGsax(item.value)} GSAx`
      : item.input === "highDangerSaves" ? `${fmtGsax(item.value)} high-danger saves vs expected`
      : item.input === "workload" ? plural(item.value, "shot")
      : item.input === "bigSaves" ? plural(item.value, "big save")
      : item.input === "win" ? "Win"
      : item.input === "shutout" ? "Shutout"
      : null
    if (label) chips.push({ input: item.input, label, points: item.points })
  }
  return chips
}

/** Who a pick is: their name, or their team when the NHL left the name out. */
export const pickName = (pick: NightPick) => pick.name ?? pick.team ?? "Unknown goalie"

/** "SJS", "29 saves on 29", "+3.1 GSAx", leaving out whatever the NHL didn't give. */
export function statLine(pick: NightPick): string[] {
  const parts: string[] = []
  if (pick.team) parts.push(pick.team)
  if (pick.saves != null && pick.shotsAgainst != null) parts.push(`${pick.saves} saves on ${pick.shotsAgainst}`)
  parts.push(`${fmtGsax(pick.gsax)} GSAx`)
  return parts
}

/** Points as a signed number: +2.10, -0.40. */
export const fmtPoints = (points: number) => `${points > 0 ? "+" : ""}${points.toFixed(2)}`

/** "Monday, December 28" from "2026-12-28". */
export const nightLabel = (date: string) =>
  new Date(`${date}T12:00:00Z`).toLocaleDateString("en-US", { weekday: "long", month: "long", day: "numeric", timeZone: "UTC" })

/** "Dec 28" from "2026-12-28". */
export const shortNight = (date: string) =>
  new Date(`${date}T12:00:00Z`).toLocaleDateString("en-US", { month: "short", day: "numeric", timeZone: "UTC" })
