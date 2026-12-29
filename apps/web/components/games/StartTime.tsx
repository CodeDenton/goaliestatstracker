"use client"
import { useSyncExternalStore } from "react"

const format = (iso: string, timeZone?: string) =>
  new Date(iso).toLocaleTimeString("en-US", { hour: "numeric", minute: "2-digit", timeZone, timeZoneName: "short" })

const never = () => () => {}

/** Puck drop in the visitor's own time zone. The server can't know it, so it renders Eastern time first. */
const StartTime = ({ iso }: { iso: string }) => {
  const text = useSyncExternalStore(never, () => format(iso), () => format(iso, "America/New_York"))
  return <time dateTime={iso}>{text}</time>
}

export default StartTime
