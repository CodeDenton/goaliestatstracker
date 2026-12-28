import type { Metadata } from "next"
import { preview } from "@/lib/site"

// The page is a client component, which can't export metadata.
export const metadata: Metadata = preview("AI Analyst · CreaseVision", "Ask an AI analyst anything about NHL goalie performance this season.")

export default function AnalystLayout({ children }: { children: React.ReactNode }) {
  return children
}
