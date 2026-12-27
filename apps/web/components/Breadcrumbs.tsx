import Link from "next/link"

/** Where this page sits: "Goalies › Adin Hill". Every step but the last links back up. */
const Breadcrumbs = ({ trail }: { trail: { href?: string; label: string }[] }) => (
  <nav aria-label="Breadcrumb" className="animate-rise">
    <ol className="flex flex-wrap items-center gap-1.5 text-sm">
      {trail.map(({ href, label }, i) => (
        <li key={label} className="flex items-center gap-1.5">
          {i > 0 && (
            <svg aria-hidden viewBox="0 0 16 16" className="h-3.5 w-3.5 text-faint">
              <path d="M6 4l4 4-4 4" fill="none" stroke="currentColor" strokeWidth="1.6" strokeLinecap="round" strokeLinejoin="round" />
            </svg>
          )}
          {href ? (
            <Link
              href={href}
              className="rounded-full px-2.5 py-1 font-medium text-muted transition-colors hover:bg-sand/60 hover:text-cocoa"
            >
              {label}
            </Link>
          ) : (
            <span aria-current="page" className="rounded-full bg-card px-2.5 py-1 font-semibold text-ink ring-1 ring-line">
              {label}
            </span>
          )}
        </li>
      ))}
    </ol>
  </nav>
)

export default Breadcrumbs
