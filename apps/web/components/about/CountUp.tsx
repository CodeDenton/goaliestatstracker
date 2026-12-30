"use client"

import { useEffect, useRef, useState } from "react"

/** A number that counts up from zero once, unless the visitor asks for less motion. Renders the final value first. */
const CountUp = ({ value, decimals = 0, durationMs = 1200 }: { value: number; decimals?: number; durationMs?: number }) => {
  const [shown, setShown] = useState(value)
  const started = useRef(false)
  useEffect(() => {
    if (started.current || window.matchMedia("(prefers-reduced-motion: reduce)").matches) return
    started.current = true
    const start = performance.now()
    let frame = requestAnimationFrame(function tick(now) {
      const t = Math.min(1, (now - start) / durationMs)
      setShown(value * (1 - Math.pow(1 - t, 3)))
      if (t < 1) frame = requestAnimationFrame(tick)
    })
    return () => cancelAnimationFrame(frame)
  }, [value, durationMs])
  return <>{shown.toLocaleString("en-US", { minimumFractionDigits: decimals, maximumFractionDigits: decimals })}</>
}

export default CountUp
