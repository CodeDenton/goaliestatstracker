// The site's form controls, shared by the filter panels on the Goalies and Games pages.

export const control =
  "h-11 w-full rounded-lg border border-line-strong bg-card text-sm text-ink transition-colors hover:border-cocoa/50 focus:border-cocoa focus:outline-none focus:ring-2 focus:ring-cocoa/15"
export const fieldLabel = "mb-1.5 block text-[11px] font-semibold uppercase tracking-wider text-muted"
export const panel = "rounded-2xl border border-line bg-card/70 p-5 shadow-[0_1px_2px_rgba(42,33,28,0.04)]"

const Chevron = () => (
  <svg aria-hidden viewBox="0 0 16 16" className="pointer-events-none absolute right-3.5 top-1/2 h-4 w-4 -translate-y-1/2 text-muted">
    <path d="M4 6l4 4 4-4" fill="none" stroke="currentColor" strokeWidth="1.6" strokeLinecap="round" strokeLinejoin="round" />
  </svg>
)

/** A native select with room for its own arrow, so the text never runs into it. */
const Select = ({ id, value, onChange, children, label, compact = false }: {
  id: string; value: string; onChange: (value: string) => void; children: React.ReactNode
  /** For a select with no visible label. */
  label?: string
  compact?: boolean
}) => (
  <div className="relative">
    <select
      id={id}
      value={value}
      aria-label={label}
      onChange={(e) => onChange(e.target.value)}
      className={`${control} ${compact ? "!h-10" : ""} appearance-none pl-3.5 pr-11 cursor-pointer`}
    >
      {children}
    </select>
    <Chevron />
  </div>
)

export default Select
