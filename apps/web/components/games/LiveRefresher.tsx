"use client"
import { useRouter } from "next/navigation"
import { useEffect } from "react"

export const LIVE_REFRESH_MS = 30_000
export const PRE_GAME_REFRESH_MS = 60_000

/**
 * Re-renders the page every `every` milliseconds, or never when it's null: every 30 seconds during a game,
 * every minute before one so the page goes live at puck drop. It pauses while the tab is hidden and catches
 * up as soon as it's shown again. Once a refresh renders the game as finished, the page passes null and it stops.
 */
const LiveRefresher = ({ every }: { every: number | null }) => {
  const router = useRouter()
  useEffect(() => {
    if (every == null) return
    let timer: ReturnType<typeof setInterval> | null = null
    const start = () => { timer ??= setInterval(() => router.refresh(), every) }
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
  }, [every, router])
  return null
}

export default LiveRefresher
