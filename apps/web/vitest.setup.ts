import { cleanup } from "@testing-library/react"
import { afterEach } from "vitest"

// Testing Library only unmounts between tests by itself when Vitest's globals are on.
afterEach(cleanup)

// Browser features jsdom lacks. Reduced motion is reported, so nothing animates in tests.
class NoopIntersectionObserver {
  readonly root = null
  readonly rootMargin = ""
  readonly thresholds = []
  observe() {}
  unobserve() {}
  disconnect() {}
  takeRecords() { return [] }
}
globalThis.IntersectionObserver ??= NoopIntersectionObserver as unknown as typeof IntersectionObserver
window.matchMedia ??= (query: string) => ({
  matches: true, media: query, onchange: null,
  addListener() {}, removeListener() {}, addEventListener() {}, removeEventListener() {}, dispatchEvent: () => false,
})
