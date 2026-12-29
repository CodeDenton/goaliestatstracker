"use client"
import { useRouter } from "next/navigation"
import { useEffect } from "react"

export const REFRESH_MS = 30_000

/**
 * Re-renders the page every 30 seconds while a game is being played. It pauses while the tab is hidden and
 * catches up as soon as it's shown again. Once a refresh renders the game as finished, it stops.
 */
const LiveRefresher = ({ live }: { live: boolean }) => {
  const router = useRouter()
  useEffect(() => {
    if (!live) return
    let timer: ReturnType<typeof setInterval> | null = null
    const start = () => { timer ??= setInterval(() => router.refresh(), REFRESH_MS) }
    const stop = () => {
      if (timer) clearInterval(timer)
      timer = null
    }
    const onVisibility = () => {
      if (document.hidden) return stop()
      router.refresh()
      start()
    }
    if (!document.hidden) start()
    document.addEventListener("visibilitychange", onVisibility)
    return () => {
      stop()
      document.removeEventListener("visibilitychange", onVisibility)
    }
  }, [live, router])
  return null
}

export default LiveRefresher
