import type { MetadataRoute } from "next"
import { connection } from "next/server"
import { fetchGoalies } from "@/lib/goalies"
import { SITE_URL } from "@/lib/site"

// Built per request, like the home page, so a slow API can't fail a deploy.
export default async function sitemap(): Promise<MetadataRoute.Sitemap> {
  await connection()
  const pages: MetadataRoute.Sitemap = ["", "/games", "/analyst", "/about"].map((path) => ({
    url: `${SITE_URL}${path}`,
    changeFrequency: "daily",
  }))
  try {
    const goalies = await fetchGoalies()
    return [...pages, ...goalies.map((g) => ({ url: `${SITE_URL}/goalies/${g.player.id}`, changeFrequency: "daily" as const }))]
  } catch (error) {
    console.error("Sitemap is missing goalie pages: the goalies API failed", error)
    return pages // still list the main pages
  }
}
