import { ImageResponse } from "next/og"
import { SITE_DESCRIPTION, SITE_NAME } from "@/lib/site"

// The card shown when a link to any page is shared (Reddit, X, Discord, iMessage...).
export const alt = `${SITE_NAME}: ${SITE_DESCRIPTION}`
export const size = { width: 1200, height: 630 }
export const contentType = "image/png"

const PAPER = "#f3f1ee"
const INK = "#2a211c"
const MUTED = "#6e625a"
const COCOA = "#5c3a21"
const LINE = "#d6ccc2"

// The crease seen from above: long, mid and high danger as rings around the net, darkest closest in.
const ZONES = [
  { size: 400, fill: "#eadfd5" },
  { size: 280, fill: "#c9ad95" },
  { size: 160, fill: "#8f6646" },
]

export default function OpenGraphImage() {
  return new ImageResponse(
    (
      <div style={{ width: "100%", height: "100%", display: "flex", background: PAPER, color: INK, padding: 72 }}>
        <div style={{ display: "flex", flexDirection: "column", justifyContent: "space-between", width: 620 }}>
          <div style={{ display: "flex", flexDirection: "column" }}>
            <div style={{ fontSize: 84, fontWeight: 700, color: COCOA, letterSpacing: -2 }}>{SITE_NAME}</div>
            <div style={{ fontSize: 36, lineHeight: 1.3, marginTop: 20, color: INK }}>
              NHL goalie stats, shot maps and danger zones, updated every night.
            </div>
          </div>
          <div style={{ display: "flex", gap: 14 }}>
            {["Save %", "GSAx", "Shot maps", "AI Analyst"].map((label) => (
              <div
                key={label}
                style={{ fontSize: 24, color: MUTED, border: `2px solid ${LINE}`, borderRadius: 999, padding: "10px 22px", background: "#ffffff" }}
              >
                {label}
              </div>
            ))}
          </div>
        </div>
        <div style={{ flex: 1, display: "flex", alignItems: "flex-end", justifyContent: "center", position: "relative" }}>
          {ZONES.map((zone) => (
            <div
              key={zone.size}
              style={{
                position: "absolute",
                bottom: -72,
                width: zone.size,
                height: zone.size / 2,
                borderTopLeftRadius: zone.size / 2,
                borderTopRightRadius: zone.size / 2,
                background: zone.fill,
                border: `3px solid ${PAPER}`,
                borderBottom: "none",
              }}
            />
          ))}
          <div style={{ position: "absolute", bottom: -72, width: 96, height: 36, background: COCOA, borderTopLeftRadius: 8, borderTopRightRadius: 8 }} />
        </div>
      </div>
    ),
    size,
  )
}
