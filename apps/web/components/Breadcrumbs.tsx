import Link from "next/link"

/** Where this page sits: "Goalies › Adin Hill". Every step but the last links back up. */
const Breadcrumbs = ({ trail }: { trail: { href?: string; label: string }[] }) => (
  <nav aria-label="Breadcrumb" className="animate-rise">
    <ol className="flex flex-wrap items-center gap-2 text-sm">
      {trail.map(({ href, label }, i) => (
        <li key={label} className="flex items-center gap-2">
          {i > 0 && (
            <svg aria-hidden viewBox="0 0 16 16" className="h-3.5 w-3.5 text-faint">
              <path d="M6 4l4 4-4 4" fill="none" stroke="currentColor" strokeWidth="1.6" strokeLinecap="round" strokeLinejoin="round" />
            </svg>
          )}
          {href ? (
            <Link
              href={href}
              className="text-muted transition-colors hover:text-cocoa"
            >
              {label}
            </Link>
          ) : (
            <span aria-current="page" className="font-medium text-ink">
              {label}
            </span>
          )}
        </li>
      ))}
    </ol>
  </nav>
)

export default Breadcrumbs
