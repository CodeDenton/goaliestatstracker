"use client"
import { useState } from "react"
import { initials } from "@/lib/games"

// The goalie's NHL headshot, falling back to initials when there is none or it fails to load.
const GoalieAvatar = ({ name, src, size }: { name: string | null; src: string | null; size: number }) => {
  const [failed, setFailed] = useState(false)
  const style = { width: size, height: size }

  if (!src || failed) {
    return (
      <span
        style={{ ...style, fontSize: Math.round(size * 0.32) }}
        className="inline-flex shrink-0 items-center justify-center rounded-full border border-line-strong bg-sand font-bold text-cocoa"
        aria-hidden="true"
      >
        {initials(name)}
      </span>
    )
  }
  return (
    // eslint-disable-next-line @next/next/no-img-element
    <img
      src={src}
      alt=""
      style={style}
      onError={() => setFailed(true)}
      className="shrink-0 rounded-full border border-line-strong bg-sand object-cover"
    />
  )
}

export default GoalieAvatar
