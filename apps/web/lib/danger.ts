// How dangerous a shot was, from its expected goals (xG): the model's chance it goes in.
// The cutoffs were set for the xg-xgboost model trained in model/; check them and DANGER_SPLIT again after
// retraining. The colours are theme tokens (--color-danger-*), shared by the shot map and the About page.

export type Danger = "low" | "medium" | "high"

export const MEDIUM_DANGER_XG = 0.06
export const HIGH_DANGER_XG = 0.15

export const dangerOf = (xg: number | null): Danger | null =>
  xg == null ? null : xg >= HIGH_DANGER_XG ? "high" : xg >= MEDIUM_DANGER_XG ? "medium" : "low"

/** How the cutoffs split the 2025-26 season's shots on goal, and what the high-danger ones did. */
export const DANGER_SPLIT = {
  season: "2025-26",
  shares: { low: 0.45, medium: 0.27, high: 0.28 } as Record<Danger, number>,
  highScoredRate: 0.24,
  highShareOfGoals: 0.65,
}

export const DANGER_LABELS: Record<Danger, string> = { low: "Low danger", medium: "Medium danger", high: "High danger" }

/** A whole percentage: 18%, or <1% for long shots. */
export const formatXg = (xg: number | null) =>
  xg == null ? "—" : xg < 0.005 ? "<1%" : `${Math.round(xg * 100)}%`
