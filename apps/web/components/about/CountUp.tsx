"use client"

import { useEffect, useMemo, useRef } from "react"

const DURATION_MS = 1200

/**
 * A number that counts up from zero once, unless the visitor asks for less motion. The final value is rendered
 * first; each frame writes the text directly, so the count costs no React renders.
 */
const CountUp = ({ value, decimals = 0 }: { value: number; decimals?: number }) => {
  const ref = useRef<HTMLSpanElement>(null)
  const format = useMemo(
    () => new Intl.NumberFormat("en-US", { minimumFractionDigits: decimals, maximumFractionDigits: decimals }), [decimals])
  useEffect(() => {
    const el = ref.current
    if (!el || window.matchMedia("(prefers-reduced-motion: reduce)").matches) return
    const start = performance.now()
    let frame = requestAnimationFrame(function tick(now) {
      const t = Math.min(1, (now - start) / DURATION_MS)
      el.textContent = format.format(value * (1 - Math.pow(1 - t, 3)))
      if (t < 1) frame = requestAnimationFrame(tick)
    })
    return () => {
      cancelAnimationFrame(frame)
      el.textContent = format.format(value)
    }
  }, [value, format])
  return <span ref={ref}>{format.format(value)}</span>
}

export default CountUp
