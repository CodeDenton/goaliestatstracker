import type { Metadata } from "next"

// The address to advertise. Link previews, the sitemap and robots.txt use it for absolute URLs.
export const SITE_URL = "https://creasevision.vercel.app"
export const SITE_NAME = "CreaseVision"
// Where page metadata (the preview card's image) points. A Vercel preview build points at itself, so a
// change to the card can be checked there before it reaches the live site.
export const METADATA_BASE =
  process.env.VERCEL_ENV === "preview" && process.env.VERCEL_URL ? `https://${process.env.VERCEL_URL}` : SITE_URL
export const SITE_DESCRIPTION = "Visualizing NHL goalie performance through shot maps, danger zones, and advanced metrics."
export const IMAGE_ALT = `${SITE_NAME}: a goalie in his crease, seen from above`

// The card from app/opengraph-image.tsx. A page that sets its own openGraph loses the inherited
// image, so every page names it.
const IMAGE = { url: "/opengraph-image", width: 1200, height: 630, alt: IMAGE_ALT }

/**
 * Link-preview tags for a page. Next replaces a parent's openGraph whole, so each page sends all of it. A page
 * with its own card passes it as image; every other page shows the site's.
 */
export function preview(
  title: string,
  description = SITE_DESCRIPTION,
  image: { url: string; alt: string } = IMAGE,
): Pick<Metadata, "title" | "description" | "openGraph" | "twitter"> {
  const card = { width: 1200, height: 630, ...image }
  return {
    title,
    description,
    openGraph: { title, description, siteName: SITE_NAME, type: "website", locale: "en_US", images: [card] },
    twitter: { card: "summary_large_image", images: [card] },
  }
}
