import { readFile } from "node:fs/promises"
import { join } from "node:path"
import { ImageResponse } from "next/og"
import { connection } from "next/server"
import { EXTRA_TIMEOUT_MS, fetchNight, pickName, rubricChips, shortNight, statLine } from "@/lib/nights"
import { SITE_NAME } from "@/lib/site"

// A night's winner card for link previews, in the look of the site's own card (app/opengraph-image.tsx):
// the crease photo, darkened, with the winner over it.
export const alt = "Goalie of the Night"
export const size = { width: 1200, height: 630 }
export const contentType = "image/png"

const asset = (name: string) => readFile(join(process.cwd(), "assets", name))

// The headshot inlined, so a slow or missing NHL image leaves it out instead of failing the card.
async function headshot(url: string | null): Promise<string | null> {
  if (!url) return null
  try {
    const res = await fetch(url, { signal: AbortSignal.timeout(EXTRA_TIMEOUT_MS) })
    if (!res.ok) return null
    return `data:image/png;base64,${Buffer.from(await res.arrayBuffer()).toString("base64")}`
  } catch {
    return null
  }
}

export default async function NightImage({ params }: { params: Promise<{ date: string }> }) {
  // Per request: a card made while the night was still being played would otherwise be kept without a winner.
  await connection()
  const { date } = await params
  // Link previews give up after a few seconds and then keep the broken image, so a slow API gets the plain card.
  const [photo, bold, regular, result] = await Promise.all([
    asset("og-photo.jpg"), asset("Geist-ExtraBold.ttf"), asset("Geist-Regular.ttf"), fetchNight(date, EXTRA_TIMEOUT_MS).catch(() => null),
  ])
  const winner = result?.kind === "night" ? result.night.winner : null
  const face = await headshot(winner?.headshot ?? null)
  const extras = winner ? rubricChips(winner.rubric).filter((c) => c.input === "shutout" || c.input === "bigSaves").map((c) => c.label) : []
  const line = winner ? [...statLine(winner), ...extras].join("  ·  ") : ""

  return new ImageResponse(
    (
      <div style={{ width: "100%", height: "100%", display: "flex", position: "relative", fontFamily: "Geist" }}>
        <img src={`data:image/jpeg;base64,${photo.toString("base64")}`} alt="" width={1200} height={630} style={{ position: "absolute", top: 0, left: 0 }} />
        <div
          style={{
            position: "absolute", top: 0, left: 0, width: 1200, height: 630,
            // Dark enough that the photo is only texture: the goalie in it isn't the night's winner.
            background: "linear-gradient(to right, rgba(32, 20, 12, 0.95) 0%, rgba(32, 20, 12, 0.9) 55%, rgba(32, 20, 12, 0.84) 100%)",
          }}
        />
        {winner && (
          <div style={{ position: "absolute", left: 64, top: 64, right: 64, display: "flex", alignItems: "center", gap: 48 }}>
            <div
              style={{
                width: 260, height: 260, borderRadius: 130, background: "#eadfd5", display: "flex", overflow: "hidden",
                border: "6px solid rgba(255, 255, 255, 0.85)", flexShrink: 0,
              }}
            >
              {face && <img src={face} alt="" width={260} height={260} style={{ objectFit: "cover" }} />}
            </div>
            <div style={{ display: "flex", flexDirection: "column", gap: 14, minWidth: 0 }}>
              <div style={{ fontSize: 30, fontWeight: 800, color: "#eadfd5", letterSpacing: 3 }}>
                {`GOALIE OF THE NIGHT · ${shortNight(date).toUpperCase()}`}
              </div>
              <div style={{ fontSize: 88, fontWeight: 800, color: "#ffffff", letterSpacing: -3, lineHeight: 1 }}>{pickName(winner)}</div>
              <div style={{ fontSize: 34, fontWeight: 400, color: "#f3f1ee" }}>{line}</div>
            </div>
          </div>
        )}
        <div style={{ position: "absolute", left: 64, bottom: 48, fontSize: winner ? 56 : 112, fontWeight: 800, color: "#ffffff", letterSpacing: winner ? -2 : -4 }}>
          {SITE_NAME}
        </div>
      </div>
    ),
    {
      ...size,
      fonts: [
        { name: "Geist", data: bold, weight: 800, style: "normal" },
        { name: "Geist", data: regular, weight: 400, style: "normal" },
      ],
    },
  )
}
