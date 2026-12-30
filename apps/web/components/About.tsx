import Methodology from "@/components/Methodology"

const About = () => {
  return (
    <main className="min-h-screen bg-paper text-ink font-sans">
      <div className="max-w-3xl mx-auto px-6 py-20">

        <section className="mb-16 animate-rise">
          <p className="text-[10px] uppercase tracking-[0.2em] text-cocoa mb-4">About</p>
          <h1 className="text-4xl md:text-5xl font-bold tracking-tight text-ink leading-tight mb-8">
            CreaseVision
          </h1>
          <div className="flex max-w-xl flex-col gap-5 text-lg font-light leading-relaxed text-ink-soft">
            <p>
              A goalie on a struggling team carries numbers that often lie. CreaseVision looks past general
              team stats and dives deep into the data that actually matters.
            </p>
            <p>
              I&apos;m Denton, a computer science student at the University of British Columbia and a former
              hockey goaltender. I spent years in the crease knowing a save percentage rarely tells the whole
              story, and CreaseVision is where those two sides meet.
            </p>
            <p>
              If you have feedback, find a bug, or just want to talk hockey and tech, please reach out.
            </p>
          </div>
          <div className="mt-8 flex gap-3">
            <a href="https://github.com/CodeDenton" target="_blank" rel="noopener noreferrer" className="inline-flex items-center gap-1.5 rounded-full border border-line-strong bg-card px-4 py-2 text-xs font-semibold text-cocoa shadow-sm transition-all hover:border-cocoa hover:shadow">
              GitHub <span className="arrow">→</span>
            </a>
            <a href="mailto:dentonmanders@gmail.com" className="inline-flex items-center gap-1.5 rounded-full border border-line-strong bg-card px-4 py-2 text-xs font-semibold text-cocoa shadow-sm transition-all hover:border-cocoa hover:shadow">
              Email <span className="arrow">→</span>
            </a>
          </div>
        </section>

        <Methodology />

        {/* Footer note */}
        <div className="border-t border-line pt-8">
          <p className="text-xs text-muted">
            © 2026 CreaseVision · Data via NHL Public API · Not affiliated with the NHL
          </p>
        </div>

      </div>
    </main>
  )
}

export default About