// How each stat on the site is calculated. Each entry's id is its anchor (/about#gsax), linked from the stat's
// section on goalie profiles. Numbers set in the API (floors, Goalie of the Night points) are mirrored here by hand.

import { HIGH_DANGER_XG, MEDIUM_DANGER_XG } from "@/lib/danger"

type Stat = { id: string; name: string; tracks: string; how: readonly string[] }

const pct = (share: number) => `${Math.round(share * 100)}%`

export const STATS = [
  {
    id: "save-pct",
    name: "Save %",
    tracks: "Share of shots on goal stopped.",
    how: ["Saves ÷ shots on goal, from the NHL."],
  },
  {
    id: "xg",
    name: "Expected goals (xG)",
    tracks: "The chance a shot on goal goes in, for an average NHL goalie.",
    how: [
      "Our own model: gradient-boosted trees (XGBoost), trained on 225,185 regular-season shots on goal from 2023-24 to 2025-26.",
      "Inputs: distance and angle to the net, shot type, strength (power play, short-handed, extra attacker), overtime, rebound (same team shot within 3 seconds, and how far across the crease the puck moved), rush (from the other end within 4 seconds), the play before the shot and how fast the puck moved since.",
      "Not modelled: missed and blocked shots, penalty shots, empty-net shots, shootouts, playoffs.",
      "Tested on 2025-26 before it was part of training: AUC 0.773 (0.5 is a coin flip, 1.0 perfect).",
    ],
  },
  {
    id: "gsax",
    name: "Goals saved above expected (GSAx)",
    tracks: "Goals an average goalie would have allowed on the same shots, minus the goals actually allowed. Positive is better than average.",
    how: [
      "Sum of xG on every shot on goal faced, minus goals allowed, at all strengths.",
      "Scaled each season so the league's expected goals equal its actual goals. The league's GSAx adds up to zero.",
      "Shots on goal only. Sites that also count missed shots (MoneyPuck, Evolving-Hockey) give different totals for the same goalie.",
      "Empty-net goals, shootouts and penalty shots are left out.",
    ],
  },
  {
    id: "gsax-per-60",
    name: "GSAx/60",
    tracks: "GSAx per 60 minutes played, to compare starters and backups.",
    how: ["GSAx × 3600 ÷ seconds played."],
  },
  {
    id: "expected-gaa",
    name: "Expected GAA (xGA)",
    tracks: "Goals against an average goalie would allow per 60 minutes on the same shots.",
    how: ["Season-scaled xG faced × 60 ÷ minutes played. Compare with GAA: lower actual than expected is good."],
  },
  {
    id: "shot-danger",
    name: "Shot danger (game pages)",
    tracks: "How dangerous each shot on goal was.",
    how: [
      `From xG: low under ${pct(MEDIUM_DANGER_XG)}, medium ${pct(MEDIUM_DANGER_XG)}–${pct(HIGH_DANGER_XG)}, high ${pct(HIGH_DANGER_XG)} and up.`,
      `High-danger saves: saves on shots of ${pct(HIGH_DANGER_XG)} xG or more.`,
    ],
  },
  {
    id: "danger-zones",
    name: "By shot danger (profiles)",
    tracks: "Save % by where shots come from: high danger (slot and crease), mid range, long range.",
    how: ["The NHL's own zones and percentiles (NHL EDGE), not our xG."],
  },
  {
    id: "freezes",
    name: "Freezes",
    tracks: "How often a save ends with the goalie covering the puck and play stopping. Per 100 saves.",
    how: [
      "A save is frozen when the next event is a stoppage the NHL logs as the goalie stopping play after a shot.",
      "Expected: the league's freeze rate on the same kinds of shots (shot type × distance band × 5-on-5 or not), added up over the goalie's saves.",
      "Shown with the gap: freezes minus expected.",
    ],
  },
  {
    id: "rebounds",
    name: "Rebounds allowed",
    tracks: "How often a save gives the shooting team a second shot within 3 seconds. Per 100 saves.",
    how: [
      "Rebound: a shot attempt (on goal, missed or blocked) by the same team within 3 seconds of the save, in the same period.",
      "Expected: the league's rebound rate on the same kinds of shots, as for freezes.",
      "Rebound shots on goal go in 17.9% of the time, against 10.8% for all shots (2026-27, first 625 games).",
    ],
  },
  {
    id: "rebound-goals",
    name: "Goals saved by rebound control",
    tracks: "Goals prevented by giving up fewer rebounds than the league would on the same shots.",
    how: [
      "(Expected rebounds − rebounds allowed) × the share of the league's rebounds that become goals.",
      "Freezes and rebounds are ranked from 250 saves. Under that, the numbers show but aren't ranked.",
      "Freezes above expected repeat from one half of a goalie's games to the other far better than save % does (r = 0.38 vs 0.04 at half a season). Rebounds allowed: r = 0.19.",
    ],
  },
  {
    id: "first-shot",
    name: "First shot",
    tracks: "Saves on the first shot faced in each game played.",
    how: ["First shot by period and game clock. About 20 per goalie by midseason, too few to rank."],
  },
  {
    id: "goalie-of-the-night",
    name: "Goalie of the Night",
    tracks: "The best goalie performance of each night's games.",
    how: [
      "Score in goals: GSAx, plus 0.5 per high-danger save beyond expected, 0.05 per shot over 25, 0.25 per save on a 30%+ xG shot, 0.5 for a win, 1 for a shutout.",
      "Needs 20 shots to win unless nobody reached 20 that night.",
      "Rough night: lowest GSAx among goalies with 10+ shots, only if it is negative.",
    ],
  },
] as const satisfies readonly Stat[]

/** An anchor on the About page, checked at compile time. */
export type StatId = (typeof STATS)[number]["id"]

const DROPPED = [
  { name: "Consistency (good starts, blow-ups)", why: "No repeat from game to game; mostly follows GSAx." },
  { name: "Save % after allowing a goal", why: "No repeat." },
  { name: "Cold shots (6+ minutes since the last)", why: "No repeat." },
  { name: "Shot volume", why: "40+ shot games: .927, under 20: .870. Caused by the score (leading teams get outshot), not by goalies." },
  { name: "Rest and back-to-backs", why: "No measurable effect." },
  { name: "Puck-playing", why: "The NHL doesn't publish goalie tracking or puck touches." },
]

const Methodology = () => (
  <section aria-labelledby="stats" className="mb-16">
    <h2 id="stats" className="mb-2 text-2xl font-bold tracking-tight text-ink">How the stats work</h2>
    <p className="mb-8 text-sm text-muted">Data: NHL public API play-by-play and NHL EDGE. Regular season only.</p>
    <div className="flex flex-col divide-y divide-line">
      {STATS.map((stat) => (
        <article key={stat.id} id={stat.id} className="scroll-mt-24 py-5">
          <h3 className="text-base font-semibold text-ink">{stat.name}</h3>
          <p className="mt-1 text-sm text-ink-soft">{stat.tracks}</p>
          <ul className="mt-2 list-disc space-y-1 pl-5 text-sm text-muted">
            {stat.how.map((line) => <li key={line}>{line}</li>)}
          </ul>
        </article>
      ))}
    </div>
    <h3 className="mt-10 text-base font-semibold text-ink">Tested and not used</h3>
    <p className="mt-1 mb-3 text-sm text-ink-soft">Checked on 2026-27 data and left out because they don&apos;t measure the goalie.</p>
    <dl className="grid grid-cols-1 gap-x-6 gap-y-2 text-sm sm:grid-cols-[max-content_1fr]">
      {DROPPED.map(({ name, why }) => (
        <div key={name} className="contents">
          <dt className="font-medium text-ink">{name}</dt>
          <dd className="text-muted">{why}</dd>
        </div>
      ))}
    </dl>
  </section>
)

export default Methodology
