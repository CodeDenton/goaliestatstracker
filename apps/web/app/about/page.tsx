import type { Metadata } from "next"
import AboutPage from "@/components/About"
import { preview } from "@/lib/site"

export const metadata: Metadata = preview("About · CreaseVision", "How CreaseVision calculates every goalie stat: expected goals, GSAx, rebound control and more.")

export default function Page() {
  return <AboutPage />
}