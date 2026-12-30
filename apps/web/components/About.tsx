import AboutNav from "@/components/about/AboutNav"
import CountUp from "@/components/about/CountUp"
import { DROPPED, GROUPS } from "@/components/Methodology"

const SECTIONS = [
  ...GROUPS.map(({ id, title }) => ({ id, title })),
  { id: "not-used", title: "Tested, not used" },
  { id: "built-by", title: "Built by" },
]

const About = () => (
  <main className="mx-auto flex max-w-6xl flex-col px-6 pt-7 pb-20 font-sans">
    <Hero />

    <div className="mt-14 grid grid-cols-1 gap-12 lg:grid-cols-[190px_1fr]">
      <aside className="hidden lg:block">
        <AboutNav sections={SECTIONS} />
      </aside>

      <div className="flex min-w-0 flex-col gap-16">
        {GROUPS.map((group, index) => (
          <section key={group.id} id={group.id} aria-labelledby={`${group.id}-title`} className="scroll-mt-24">
            <p className="text-xs font-semibold tabular-nums text-faint">{String(index + 1).padStart(2, "0")}</p>
            <h2 id={`${group.id}-title`} className="mt-1 text-2xl font-bold tracking-tight text-ink md:text-3xl">{group.title}</h2>
            <p className="mt-2 max-w-2xl text-ink-soft">{group.intro}</p>
            <Visual group={group.id} />
            {/* Two flowing columns, so a short card stacks under another instead of sitting beside a tall one. */}
            <div className={`mt-6 gap-4 ${group.stats.length > 1 ? "md:columns-2" : ""}`}>
              {group.stats.map((stat) => (
                <article key={stat.id} id={stat.id}
                  className="reveal mb-4 break-inside-avoid scroll-mt-24 rounded-2xl border border-line bg-card p-5 transition-shadow hover:shadow-[0_6px_24px_-12px_rgba(62,39,21,0.35)]">
                  <h3 className="text-base font-semibold text-ink">{stat.name}</h3>
                  <p className="mt-1 text-sm text-ink-soft">{stat.tracks}</p>
                  <ul className="mt-3 flex flex-col gap-1.5 border-t border-line-soft pt-3 text-sm text-muted">
                    {stat.how.map((line) => (
                      <li key={line} className="flex gap-2.5">
                        <span aria-hidden="true" className="mt-[7px] size-1.5 shrink-0 rounded-full bg-line-strong" />
                        <span>{line}</span>
                      </li>
                    ))}
                  </ul>
                </article>
              ))}
            </div>
          </section>
        ))}

        <section id="not-used" aria-labelledby="not-used-title" className="scroll-mt-24">
          <p className="text-xs font-semibold tabular-nums text-faint">{String(GROUPS.length + 1).padStart(2, "0")}</p>
          <h2 id="not-used-title" className="mt-1 text-2xl font-bold tracking-tight text-ink md:text-3xl">Tested, not used</h2>
          <p className="mt-2 max-w-2xl text-ink-soft">
            Checked on 2026-27 data by comparing each goalie&apos;s odd and even games. None of these repeat, so none describe the goalie.
          </p>
          <div className="mt-6 grid grid-cols-1 gap-3 sm:grid-cols-2 lg:grid-cols-3">
            {DROPPED.map(({ name, detail, why }) => (
              <div key={name} className="reveal rounded-2xl border border-dashed border-line-strong bg-paper p-4">
                <div className="flex items-baseline justify-between gap-2">
                  <h3 className="font-semibold text-ink">{name}</h3>
                  <span className="rounded-full bg-sand px-2 py-0.5 text-[10px] font-bold uppercase tracking-wider text-cocoa">Not used</span>
                </div>
                <p className="mt-0.5 text-xs text-faint">{detail}</p>
                <p className="mt-2 text-sm text-muted">{why}</p>
              </div>
            ))}
          </div>
        </section>

        <section id="built-by" aria-labelledby="built-by-title"
          className="reveal scroll-mt-24 flex flex-col gap-5 rounded-3xl bg-cocoa-dark p-7 text-white md:flex-row md:items-center md:justify-between md:p-9">
          <div className="max-w-xl">
            <h2 id="built-by-title" className="text-2xl font-bold tracking-tight">Built by a goalie</h2>
            <p className="mt-2 text-white/75">
              I&apos;m Denton, a former goaltender and computer science student at the University of British Columbia. Feedback,
              bugs and hockey talk are all welcome.
            </p>
          </div>
          <a href="mailto:dentonmanders@gmail.com"
            className="inline-flex shrink-0 items-center gap-2 self-start rounded-full bg-white px-5 py-2.5 text-sm font-semibold text-cocoa-dark transition-transform hover:-translate-y-0.5 md:self-auto">
            Email me <span className="arrow">→</span>
          </a>
        </section>

        <p className="text-xs text-muted">© 2026 CreaseVision · Data via NHL Public API · Not affiliated with the NHL</p>
      </div>
    </div>
  </main>
)

const Hero = () => (
  <section className="animate-rise relative overflow-hidden rounded-3xl bg-cocoa-dark text-white">
    {/* A goal crease and net, drawn in once. */}
    <svg aria-hidden="true" viewBox="0 0 400 300" className="absolute right-6 bottom-0 hidden h-[85%] text-white/15 md:block">
      <path className="draw" pathLength={1} d="M80 300 A120 120 0 0 1 320 300" fill="none" stroke="currentColor" strokeWidth="3" />
      <path className="draw draw-late" pathLength={1} d="M150 300 L150 255 Q200 235 250 255 L250 300" fill="none" stroke="currentColor" strokeWidth="2" />
      <path className="draw draw-late" pathLength={1} d="M0 300 L400 300" fill="none" stroke="currentColor" strokeWidth="2" />
    </svg>
    <div className="relative flex flex-col gap-8 p-7 md:p-10">
      <div className="max-w-2xl">
        <p className="text-xs font-semibold uppercase tracking-[0.2em] text-white/60">About CreaseVision</p>
        <h1 className="mt-2 text-4xl font-bold tracking-tight md:text-5xl">Goalie stats, explained.</h1>
        <p className="mt-4 text-lg text-white/80">
          Goalie-only analytics from NHL play-by-play and our own expected goals model. Every number on the site, and how
          it&apos;s worked out.
        </p>
      </div>
      <dl className="grid max-w-2xl grid-cols-3 gap-4">
        {[
          { label: "Shots the model learned from", value: <CountUp value={225185} /> },
          { label: "Model AUC on an unseen season", value: <CountUp value={0.773} decimals={3} /> },
          { label: "Details read from each shot", value: <CountUp value={26} /> },
        ].map(({ label, value }) => (
          <div key={label} className="border-l border-white/20 pl-4">
            <dd className="text-2xl font-semibold tabular-nums md:text-3xl">{value}</dd>
            <dt className="mt-1 text-[11px] leading-snug text-white/60">{label}</dt>
          </div>
        ))}
      </dl>
    </div>
  </section>
)

/** A small picture for each group, using real figures. */
const Visual = ({ group }: { group: string }) => {
  if (group === "basics") {
    return (
      <div className="reveal mt-6 flex flex-wrap items-center gap-3 rounded-2xl border border-line bg-card p-5 tabular-nums">
        <Term value="24.3" label="Expected goals" />
        <span className="text-2xl text-faint">−</span>
        <Term value="21" label="Goals allowed" />
        <span className="text-2xl text-faint">=</span>
        <Term value="+3.3" label="GSAx" strong />
        <span className="ml-auto text-xs text-faint">Example season</span>
      </div>
    )
  }
  if (group === "model") {
    return (
      <div className="reveal mt-6 flex flex-col gap-3 rounded-2xl border border-line bg-card p-5">
        <p className="text-xs font-semibold uppercase tracking-wider text-muted">How well it tells goals from saves (AUC, 2025-26)</p>
        <Bar label="Full model" value={0.773} fill="#5c3a21" />
        <Bar label="Distance and angle only" value={0.719} fill="#d6ccc2" />
        <p className="text-xs text-faint">0.5 is a coin flip. Shots-on-goal models usually land around 0.75–0.78.</p>
      </div>
    )
  }
  if (group === "danger") {
    return <Split title="2025-26 shots on goal by danger" parts={[
      { label: "Low", share: 0.45, fill: "#ffffff" },
      { label: "Medium", share: 0.27, fill: "#f2b705" },
      { label: "High", share: 0.28, fill: "#d62828" },
    ]} note="High-danger shots went in 24% of the time and produced 65% of goals." />
  }
  if (group === "rebounds") {
    return <Split title="What 30,400 saves led to (2026-27)" parts={[
      { label: "Play on", share: 0.604, fill: "#d6ccc2" },
      { label: "Frozen", share: 0.278, fill: "#4aa392" },
      { label: "Rebound", share: 0.118, fill: "#e07b45" },
    ]} note="Rebound shots on goal go in 17.9% of the time, against 10.8% for all shots." />
  }
  return null
}

const Term = ({ value, label, strong }: { value: string; label: string; strong?: boolean }) => (
  <div className={`rounded-xl px-4 py-2 ${strong ? "bg-[#0f6b5c] text-white" : "bg-paper"}`}>
    <div className="text-2xl font-semibold">{value}</div>
    <div className={`text-[11px] ${strong ? "text-white/75" : "text-muted"}`}>{label}</div>
  </div>
)

const Bar = ({ label, value, fill }: { label: string; value: number; fill: string }) => (
  <div className="grid grid-cols-[150px_1fr_44px] items-center gap-3 text-sm">
    <span className="text-ink-soft">{label}</span>
    <span className="h-2.5 overflow-hidden rounded-full bg-line-soft">
      {/* The scale starts at a coin flip (0.5), where the bar is empty. */}
      <span className="grow-x block h-full rounded-full" style={{ width: `${((value - 0.5) / 0.5) * 100}%`, background: fill }} />
    </span>
    <span className="text-right font-semibold tabular-nums text-ink">{value.toFixed(3)}</span>
  </div>
)

const Split = ({ title, parts, note }: { title: string; parts: { label: string; share: number; fill: string }[]; note: string }) => (
  <div className="reveal mt-6 rounded-2xl border border-line bg-card p-5">
    <p className="text-xs font-semibold uppercase tracking-wider text-muted">{title}</p>
    <div className="mt-3 flex h-3 gap-0.5 overflow-hidden rounded-full">
      {parts.map((p) => (
        <span key={p.label} className="grow-x h-full first:rounded-l-full last:rounded-r-full"
          style={{ width: `${p.share * 100}%`, background: p.fill, boxShadow: p.fill === "#ffffff" ? "inset 0 0 0 1px #d6ccc2" : undefined }} />
      ))}
    </div>
    <div className="mt-3 flex flex-wrap gap-x-5 gap-y-1 text-sm">
      {parts.map((p) => (
        <span key={p.label} className="flex items-center gap-2 text-ink-soft">
          <span aria-hidden="true" className="size-2.5 rounded-full" style={{ background: p.fill, boxShadow: "inset 0 0 0 1px #d6ccc2" }} />
          {p.label} <span className="font-semibold tabular-nums text-ink">{Math.round(p.share * 1000) / 10}%</span>
        </span>
      ))}
    </div>
    <p className="mt-2 text-xs text-faint">{note}</p>
  </div>
)

export default About
