// The season the site shows. It comes from NHL_SEASON, the same setting the API reads, so a rollover is
// that one value on Render (API) and Vercel (web). Read on the server; client components get the label as a prop.

const DEFAULT_SEASON = "20262027"

/** An NHL season id such as "20262027" as the site writes it: "2026–27". */
export function seasonLabel(seasonId: string) {
  if (!/^\d{8}$/.test(seasonId)) throw new Error(`NHL season must look like 20262027, got "${seasonId}".`)
  return `${seasonId.slice(0, 4)}–${seasonId.slice(6)}`
}

export const currentSeason = () => process.env.NHL_SEASON?.trim() || DEFAULT_SEASON

export const currentSeasonLabel = () => seasonLabel(currentSeason())
