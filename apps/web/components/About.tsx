import type { ReactNode } from "react"
import AboutNav from "@/components/about/AboutNav"
import CountUp from "@/components/about/CountUp"
import { AFTER_SAVE, BUILT_BY, DROPPED, GROUPS, MODEL, NOT_USED, type GroupId } from "@/components/Methodology"
import { DANGER_LABELS, DANGER_SPLIT } from "@/lib/danger"
import { fmtGsax } from "@/lib/gsax"

const About = () => (
  <main className="mx-auto flex max-w-6xl flex-col px-6 pt-7 pb-20 font-sans">
    <Hero />

    <div className="mt-14 grid grid-cols-1 gap-12 lg:grid-cols-[190px_1fr]">
      <aside className="hidden lg:block">
        <AboutNav />
      </aside>

      <div className="flex min-w-0 flex-col gap-16">
        {GROUPS.map((group, index) => (
          <section key={group.id} id={group.id} aria-labelledby={`${group.id}-title`} className="scroll-mt-24">
            <SectionHeading index={index} id={group.id} title={group.title}>{group.intro}</SectionHeading>
            {VISUALS[group.id]}
            {/* A spec sheet: one ruled row per stat, its short code on the left. */}
            <dl className="mt-8 border-t border-ink/80">
              {group.stats.map((stat) => (
                <div key={stat.id} id={stat.id}
                  className="reveal group/stat grid scroll-mt-24 grid-cols-1 gap-x-8 gap-y-3 border-b border-line py-6 md:grid-cols-[150px_1fr]">
                  <dt>
                    <span className="block font-mono text-3xl font-semibold tracking-tight text-line-strong transition-colors group-hover/stat:text-cocoa md:text-4xl">
                      {stat.abbr}
                    </span>
                    <span className="mt-1 block text-[11px] font-semibold uppercase tracking-widest text-muted">{stat.name}</span>
                  </dt>
                  <dd className="min-w-0">
                    <p className="text-lg leading-snug text-ink">{stat.tracks}</p>
                    {"formula" in stat && (
                      <p className="mt-3 inline-block border-l-2 border-cocoa bg-sand/50 px-3 py-1.5 font-mono text-[13px] text-cocoa-dark">
                        {stat.formula}
                      </p>
                    )}
                    {stat.how.length > 0 && (
                      <ul className="mt-3 flex flex-col gap-1 text-sm text-muted">
                        {stat.how.map((line) => (
                          <li key={line} className="flex gap-3">
                            <span aria-hidden="true" className="text-line-strong">—</span>
                            <span>{line}</span>
                          </li>
                        ))}
                      </ul>
                    )}
                  </dd>
                </div>
              ))}
            </dl>
          </section>
        ))}

        <section id={NOT_USED.id} aria-labelledby={`${NOT_USED.id}-title`} className="scroll-mt-24">
          <SectionHeading index={GROUPS.length} id={NOT_USED.id} title={NOT_USED.title}>
            Checked on 2026-27 data by comparing each goalie&apos;s odd and even games. None of these repeat, so none describe the goalie.
          </SectionHeading>
          <ul className="mt-8 border-t border-ink/80">
            {DROPPED.map(({ name, detail, why }) => (
              <li key={name} className="reveal grid grid-cols-1 gap-x-8 gap-y-1 border-b border-line py-4 md:grid-cols-[220px_1fr]">
                <div>
                  <span className="font-semibold text-faint line-through decoration-cocoa/60 decoration-2">{name}</span>
                  <span className="block text-xs text-faint">{detail}</span>
                </div>
                <p className="text-sm text-ink-soft">{why}</p>
              </li>
            ))}
          </ul>
        </section>

        <section id={BUILT_BY.id} aria-labelledby={`${BUILT_BY.id}-title`}
          className="reveal scroll-mt-24 flex flex-col gap-5 rounded-3xl bg-cocoa-dark p-7 text-white md:flex-row md:items-center md:justify-between md:p-9">
          <div className="max-w-xl">
            <h2 id={`${BUILT_BY.id}-title`} className="text-2xl font-bold tracking-tight">{BUILT_BY.title}</h2>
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

/** The numbered heading each section starts with; its h2 id is what the section's aria-labelledby names. */
const SectionHeading = ({ index, id, title, children }: { index: number; id: string; title: string; children: ReactNode }) => (
  <>
    <p className="text-xs font-semibold tabular-nums text-faint">{String(index + 1).padStart(2, "0")}</p>
    <h2 id={`${id}-title`} className="mt-1 text-2xl font-bold tracking-tight text-ink md:text-3xl">{title}</h2>
    <p className="mt-2 max-w-2xl text-ink-soft">{children}</p>
  </>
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
          { label: "Shots the model learned from", value: <CountUp value={MODEL.trainingShots} /> },
          { label: "Model AUC on an unseen season", value: <CountUp value={MODEL.auc} decimals={3} /> },
          { label: "Details read from each shot", value: <CountUp value={MODEL.inputs} /> },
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

const pct = (share: number, places = 0) => `${(share * 100).toFixed(places)}%`

const Term = ({ value, label, strong }: { value: string; label: string; strong?: boolean }) => (
  <div>
    <div className={`font-mono text-4xl font-semibold tracking-tight ${strong ? "text-good-strong" : "text-ink"}`}>{value}</div>
    <div className="mt-1 text-[11px] font-semibold uppercase tracking-widest text-muted">{label}</div>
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

// A thin edge on every segment and dot, so a pale fill (low danger is white) still shows on the white card.
const OUTLINE = "inset 0 0 0 1px var(--color-line-strong)"

const Split = ({ title, parts, note, places = 0 }: {
  title: string; parts: { label: string; share: number; fill: string }[]; note: string; places?: number
}) => (
  <div className="reveal mt-8 border-l-2 border-line-strong pl-5">
    <p className="text-xs font-semibold uppercase tracking-wider text-muted">{title}</p>
    <div className="mt-3 flex h-3 gap-0.5 overflow-hidden rounded-full">
      {parts.map((p) => (
        <span key={p.label} className="grow-x h-full first:rounded-l-full last:rounded-r-full"
          style={{ width: `${p.share * 100}%`, background: p.fill, boxShadow: OUTLINE }} />
      ))}
    </div>
    <div className="mt-3 flex flex-wrap gap-x-5 gap-y-1 text-sm">
      {parts.map((p) => (
        <span key={p.label} className="flex items-center gap-2 text-ink-soft">
          <span aria-hidden="true" className="size-2.5 rounded-full" style={{ background: p.fill, boxShadow: OUTLINE }} />
          {p.label} <span className="font-semibold tabular-nums text-ink">{pct(p.share, places)}</span>
        </span>
      ))}
    </div>
    <p className="mt-2 text-xs text-faint">{note}</p>
  </div>
)

/** A small picture for some groups, using real figures. */
const VISUALS: Partial<Record<GroupId, ReactNode>> = {
  basics: (
    <div className="reveal mt-8 flex flex-wrap items-end gap-x-5 gap-y-2 border-l-2 border-line-strong pl-5 tabular-nums">
      <Term value="24.3" label="Expected goals" />
      <span className="pb-5 font-mono text-3xl text-faint">−</span>
      <Term value="21" label="Goals allowed" />
      <span className="pb-5 font-mono text-3xl text-faint">=</span>
      <Term value={fmtGsax(24.3 - 21)} label="GSAx" strong />
      <span className="pb-6 text-xs text-faint">Example season</span>
    </div>
  ),
  model: (
    <div className="reveal mt-8 flex max-w-2xl flex-col gap-3 border-l-2 border-line-strong pl-5">
      <p className="text-xs font-semibold uppercase tracking-wider text-muted">How well it tells goals from saves (AUC, {MODEL.testSeason})</p>
      <Bar label="Full model" value={MODEL.auc} fill="var(--color-cocoa)" />
      <Bar label="Distance and angle only" value={MODEL.distanceAngleAuc} fill="var(--color-line-strong)" />
      <p className="text-xs text-faint">0.5 is a coin flip. Shots-on-goal models usually land around 0.75–0.78.</p>
    </div>
  ),
  danger: (
    <Split title={`${DANGER_SPLIT.season} shots on goal by danger`} parts={[
      { label: DANGER_LABELS.low, share: DANGER_SPLIT.shares.low, fill: "var(--color-card)" },
      { label: DANGER_LABELS.medium, share: DANGER_SPLIT.shares.medium, fill: "var(--color-danger-medium)" },
      { label: DANGER_LABELS.high, share: DANGER_SPLIT.shares.high, fill: "var(--color-danger-high)" },
    ]} note={`High-danger shots went in ${pct(DANGER_SPLIT.highScoredRate)} of the time and produced ${pct(DANGER_SPLIT.highShareOfGoals)} of goals.`} />
  ),
  rebounds: (
    <Split title={`What ${AFTER_SAVE.saves.toLocaleString("en-US")} saves led to (2026-27)`} parts={[
      { label: "Play on", share: AFTER_SAVE.playOn, fill: "var(--color-line-strong)" },
      { label: "Frozen", share: AFTER_SAVE.frozen, fill: "var(--color-good)" },
      { label: "Rebound", share: AFTER_SAVE.rebound, fill: "var(--color-bad)" },
    ]} places={1} note={`Rebound shots on goal go in ${pct(AFTER_SAVE.reboundScored, 1)} of the time, against ${pct(AFTER_SAVE.allScored, 1)} for all shots.`} />
  ),
}

export default About
