import type { Metadata } from "next"

// The address to advertise. Link previews, the sitemap and robots.txt use it for absolute URLs.
export const SITE_URL = "https://creasevision.vercel.app"
export const SITE_NAME = "CreaseVision"
export const SITE_DESCRIPTION = "Visualizing NHL goalie performance through shot maps, danger zones, and advanced metrics."

// The card from app/opengraph-image.tsx. A page that sets its own openGraph loses the inherited
// image, so every page names it.
const IMAGE = { url: "/opengraph-image", width: 1200, height: 630, alt: `${SITE_NAME}: ${SITE_DESCRIPTION}` }

/** Link-preview tags for a page. Next replaces a parent's openGraph whole, so each page sends all of it. */
export function preview(title: string, description = SITE_DESCRIPTION): Pick<Metadata, "title" | "description" | "openGraph"> {
  return {
    title,
    description,
    openGraph: { title, description, siteName: SITE_NAME, type: "website", locale: "en_US", images: [IMAGE] },
  }
}
