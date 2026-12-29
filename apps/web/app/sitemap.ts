import type { MetadataRoute } from "next"
import { connection } from "next/server"
import { fetchGoalies } from "@/lib/goalies"
import { fetchNightArchive } from "@/lib/nights"
import { SITE_URL } from "@/lib/site"

// Built per request, like the home page, so a slow API can't fail a deploy.
export default async function sitemap(): Promise<MetadataRoute.Sitemap> {
  await connection()
  const pages: MetadataRoute.Sitemap = ["", "/games", "/night", "/analyst", "/about"].map((path) => ({
    url: `${SITE_URL}${path}`,
    changeFrequency: "daily",
  }))
  // A finished night doesn't change, apart from the import confirming it.
  const nights = (await fetchNightArchive()).map((n) => ({ url: `${SITE_URL}/night/${n.date}`, changeFrequency: "weekly" as const }))
  try {
    const goalies = await fetchGoalies()
    return [...pages, ...nights, ...goalies.map((g) => ({ url: `${SITE_URL}/goalies/${g.player.id}`, changeFrequency: "daily" as const }))]
  } catch (error) {
    console.error("Sitemap is missing goalie pages: the goalies API failed", error)
    return [...pages, ...nights] // still list the main pages
  }
}
