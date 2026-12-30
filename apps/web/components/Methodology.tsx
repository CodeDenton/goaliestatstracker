// How each stat on the site is calculated, grouped for the About page. Each stat's id is its anchor
// (/about#gsax), linked from the stat's section on goalie profiles. Numbers set in the API (floors,
// Goalie of the Night points) are mirrored here by hand.

import { HIGH_DANGER_XG, MEDIUM_DANGER_XG } from "@/lib/danger"

/** abbr: the short code the About page shows beside the stat; formula: how it's worked out, in one line. */
type Stat = { id: string; abbr: string; name: string; tracks: string; formula?: string; how: readonly string[] }
type Group = { id: string; title: string; intro: string; stats: readonly Stat[] }

const pct = (share: number) => `${Math.round(share * 100)}%`

/** The xG model's headline figures (model/README.md). Update after retraining. */
export const MODEL = { trainingShots: 225185, auc: 0.773, distanceAngleAuc: 0.719, inputs: 26, testSeason: "2025-26" }

/** What the season's saves led to, from the goalie depth research (2026-27, first 625 games). */
export const AFTER_SAVE = { saves: 30400, playOn: 0.604, frozen: 0.278, rebound: 0.118, reboundScored: 0.179, allScored: 0.108 }

const pct1 = (share: number) => `${(share * 100).toFixed(1)}%`

export const GROUPS = [
  {
    id: "basics",
    title: "Saves and goals",
    intro: "Save % treats every shot the same. Expected goals weighs each one by how likely it was to go in.",
    stats: [
      {
        id: "save-pct",
        abbr: "SV%",
        name: "Save %",
        tracks: "Share of shots on goal stopped.",
        formula: "saves ÷ shots on goal",
        how: ["Straight from the NHL."],
      },
      {
        id: "gsax",
        abbr: "GSAx",
        name: "Goals saved above expected",
        tracks: "Goals an average goalie would have allowed on the same shots, minus the goals actually allowed. Positive is better than average.",
        formula: "Σ xG faced − goals allowed",
        how: [
          "Every shot on goal faced, at all strengths.",
          "Scaled each season so the league's expected goals equal its actual goals. The league's GSAx adds up to zero.",
          "Shots on goal only. Sites that also count missed shots (MoneyPuck, Evolving-Hockey) give different totals for the same goalie.",
          "Empty-net goals, shootouts and penalty shots are left out.",
        ],
      },
      {
        id: "gsax-per-60",
        abbr: "/60",
        name: "GSAx per 60",
        tracks: "GSAx per 60 minutes played, to compare starters and backups.",
        formula: "GSAx × 3600 ÷ seconds played",
        how: [],
      },
      {
        id: "expected-gaa",
        abbr: "xGA",
        name: "Expected GAA",
        tracks: "Goals against an average goalie would allow per 60 minutes on the same shots.",
        formula: "Σ xG faced × 60 ÷ minutes played",
        how: ["Season-scaled, like GSAx. An actual GAA below it is good."],
      },
    ],
  },
  {
    id: "model",
    title: "The expected goals model",
    intro: "Every shot on goal gets a chance of going in, from our own model.",
    stats: [
      {
        id: "xg",
        abbr: "xG",
        name: "Expected goals",
        tracks: "The chance a shot on goal goes in, for an average NHL goalie.",
        formula: "P(goal | where, how and after what the shot came)",
        how: [
          `Gradient-boosted trees (XGBoost), trained on ${MODEL.trainingShots.toLocaleString("en-US")} regular-season shots on goal from 2023-24 to 2025-26.`,
          "Inputs: distance and angle to the net, shot type, strength (power play, short-handed, extra attacker), overtime, rebound (same team shot within 3 seconds, and how far across the crease the puck moved), rush (from the other end within 4 seconds), the play before the shot and how fast the puck moved since.",
          "Not modelled: missed and blocked shots, penalty shots, empty-net shots, shootouts, playoffs.",
          `Tested on ${MODEL.testSeason} before it was part of training: AUC ${MODEL.auc} (0.5 is a coin flip, 1.0 perfect).`,
        ],
      },
    ],
  },
  {
    id: "danger",
    title: "Shot danger",
    intro: "Two different danger measures: ours from xG on game pages, the NHL's by location on profiles.",
    stats: [
      {
        id: "shot-danger",
        abbr: "HD",
        name: "Shot danger, game pages",
        tracks: "How dangerous each shot on goal was, from its xG.",
        formula: `low < ${pct(MEDIUM_DANGER_XG)} ≤ medium < ${pct(HIGH_DANGER_XG)} ≤ high`,
        how: [`High-danger saves: saves on shots of ${pct(HIGH_DANGER_XG)} xG or more.`],
      },
      {
        id: "danger-zones",
        abbr: "ZONE",
        name: "Shot danger, profiles",
        tracks: "Save % by where shots come from: high danger (slot and crease), mid range, long range.",
        how: ["The NHL's own zones and percentiles (NHL EDGE), not our xG."],
      },
    ],
  },
  {
    id: "rebounds",
    title: "Rebound control",
    intro: "What happens after a save, compared with the league on the same kinds of shots.",
    stats: [
      {
        id: "freezes",
        abbr: "FRZ",
        name: "Freezes",
        tracks: "How often a save ends with the goalie covering the puck and play stopping.",
        formula: "frozen saves ÷ saves × 100, vs expected",
        how: [
          "A save is frozen when the next event is a stoppage the NHL logs as the goalie stopping play after a shot.",
          "Expected: the league's freeze rate on the same kinds of shots (shot type × distance band × 5-on-5 or not), added up over the goalie's saves.",
        ],
      },
      {
        id: "rebounds",
        abbr: "REB",
        name: "Rebounds allowed",
        tracks: "How often a save gives the shooting team a second shot within 3 seconds.",
        formula: "rebounds ÷ saves × 100, vs expected",
        how: [
          "Rebound: a shot attempt (on goal, missed or blocked) by the same team within 3 seconds of the save, in the same period.",
          "Expected: the league's rebound rate on the same kinds of shots, as for freezes.",
          `Rebound shots on goal go in ${pct1(AFTER_SAVE.reboundScored)} of the time, against ${pct1(AFTER_SAVE.allScored)} for all shots.`,
        ],
      },
      {
        id: "rebound-goals",
        abbr: "RGS",
        name: "Goals saved by rebound control",
        tracks: "Goals prevented by giving up fewer rebounds than the league would on the same shots.",
        formula: "(expected − actual rebounds) × league rebound goal rate",
        how: [
          "Freezes and rebounds are ranked from 250 saves. Under that, the numbers show but aren't ranked.",
          "Freezes above expected repeat from one half of a goalie's games to the other far better than save % does (r = 0.38 vs 0.04 at half a season). Rebounds allowed: r = 0.19.",
        ],
      },
      {
        id: "first-shot",
        abbr: "1ST",
        name: "First shot",
        tracks: "Saves on the first shot faced in each game played.",
        formula: "first shots saved ÷ games played",
        how: ["First shot by period and game clock. About 20 per goalie by midseason, too few to rank."],
      },
    ],
  },
  {
    id: "night",
    title: "Goalie of the Night",
    intro: "One winner every night, scored in goals.",
    stats: [
      {
        id: "goalie-of-the-night",
        abbr: "GOTN",
        name: "Goalie of the Night",
        tracks: "The best goalie performance of each night's games.",
        formula: "GSAx + high-danger bonus + workload + big saves + result",
        how: [
          "Bonuses: 0.5 per high-danger save beyond expected, 0.05 per shot over 25, 0.25 per save on a 30%+ xG shot, 0.5 for a win, 1 for a shutout.",
          "Needs 20 shots to win unless nobody reached 20 that night.",
          "Rough night: lowest GSAx among goalies with 10+ shots, only if it is negative.",
        ],
      },
    ],
  },
] as const satisfies readonly Group[]

/** An anchor on the About page, checked at compile time. */
export type StatId = (typeof GROUPS)[number]["stats"][number]["id"]
export type GroupId = (typeof GROUPS)[number]["id"]

/** The page's closing sections, after the stat groups. */
export const NOT_USED = { id: "not-used", title: "Tested, not used" } as const
export const BUILT_BY = { id: "built-by", title: "Built by a goalie" } as const

/** Every section of the page in order, for its side menu. */
export const SECTIONS = [...GROUPS.map(({ id, title }) => ({ id, title })), NOT_USED, BUILT_BY]

export const DROPPED = [
  { name: "Consistency", detail: "Good starts and blow-ups", why: "No repeat from game to game; mostly follows GSAx." },
  { name: "After a goal", detail: "Save % on the next shots", why: "No repeat." },
  { name: "Cold shots", detail: "6+ minutes since the last", why: "No repeat." },
  { name: "Shot volume", detail: "40+ shots: .927, under 20: .870", why: "Caused by the score: leading teams get outshot." },
  { name: "Rest", detail: "Back-to-backs, days off", why: "No measurable effect." },
  { name: "Puck-playing", detail: "Leaving the crease", why: "The NHL doesn't publish goalie tracking." },
]
