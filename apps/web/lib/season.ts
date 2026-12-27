// The API decides the season (its NHL_SEASON); the web app only labels it. Read on the server;
// client components get the label as a prop.

/** An NHL season id such as "20262027" as the site writes it: "2026–27". */
export function seasonLabel(seasonId: string) {
  if (!/^\d{8}$/.test(seasonId)) throw new Error(`NHL season must look like 20262027, got "${seasonId}".`)
  return `${seasonId.slice(0, 4)}–${seasonId.slice(6)}`
}

/** The label for the season the API serves. Cached hourly, like the goalie data it labels. */
export async function fetchSeasonLabel() {
  const res = await fetch(`${process.env.NEXT_PUBLIC_API_URL}/api/season`, { next: { revalidate: 3600 } })
  if (!res.ok) throw new Error(`Season API failed with ${res.status}`)
  const { season }: { season: string } = await res.json()
  return seasonLabel(season)
}
