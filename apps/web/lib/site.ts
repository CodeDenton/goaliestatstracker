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
// image, so every page names it. Discord and others cache the image by its URL, so bump the
// version whenever the card changes, or they keep showing the old one.
const IMAGE = { url: "/opengraph-image?v=2", width: 1200, height: 630, alt: IMAGE_ALT }

/** Link-preview tags for a page. Next replaces a parent's openGraph whole, so each page sends all of it. */
export function preview(title: string, description = SITE_DESCRIPTION): Pick<Metadata, "title" | "description" | "openGraph"> {
  return {
    title,
    description,
    openGraph: { title, description, siteName: SITE_NAME, type: "website", locale: "en_US", images: [IMAGE] },
  }
}
