import type { Metadata } from "next"
import AboutPage from "@/components/About"
import { preview } from "@/lib/site"

export const metadata: Metadata = preview("About · CreaseVision")

export default function Page() {
  return <AboutPage />
}