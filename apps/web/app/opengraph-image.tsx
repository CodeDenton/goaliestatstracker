import { readFile } from "node:fs/promises"
import { join } from "node:path"
import { ImageResponse } from "next/og"
import { IMAGE_ALT, SITE_NAME } from "@/lib/site"

// The card shown when a link to any page is shared (Reddit, X, Discord, iMessage...): an overhead
// shot of a goalie in his crease with the wordmark. Built once at build time from files in assets/.
export const alt = IMAGE_ALT
export const size = { width: 1200, height: 630 }
export const contentType = "image/png"

export default async function OpenGraphImage() {
  const [photo, font] = await Promise.all([
    readFile(join(process.cwd(), "assets/og-photo.jpg")),
    readFile(join(process.cwd(), "assets/Geist-ExtraBold.ttf")),
  ])
  const src = `data:image/jpeg;base64,${photo.toString("base64")}`

  return new ImageResponse(
    (
      <div style={{ width: "100%", height: "100%", display: "flex", position: "relative" }}>
        <img src={src} alt="" width={1200} height={630} style={{ position: "absolute", top: 0, left: 0 }} />
        <div
          style={{
            position: "absolute",
            top: 0,
            left: 0,
            width: 1200,
            height: 630,
            background: "linear-gradient(to top, rgba(32, 20, 12, 0.88) 0%, rgba(32, 20, 12, 0.45) 30%, rgba(32, 20, 12, 0) 55%)",
          }}
        />
        <div
          style={{
            position: "absolute",
            left: 64,
            bottom: 52,
            fontFamily: "Geist",
            fontSize: 112,
            color: "#ffffff",
            letterSpacing: -4,
            textShadow: "0 4px 24px rgba(0, 0, 0, 0.35)",
          }}
        >
          {SITE_NAME}
        </div>
      </div>
    ),
    { ...size, fonts: [{ name: "Geist", data: font, weight: 800, style: "normal" }] },
  )
}
