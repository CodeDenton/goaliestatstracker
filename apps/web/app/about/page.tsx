import type { Metadata } from "next"
import AboutPage from "@/components/About"
import { preview } from "@/lib/site"

export const metadata: Metadata = preview("About · CreaseVision", "How CreaseVision measures NHL goalies: shot maps, danger zones and goals saved above expected.")

export default function Page() {
  return <AboutPage />
}