// How dangerous a shot was, from its expected goals (xG): the model's chance it goes in.
// The cutoffs split the 2025-26 season's shots into roughly 45% low, 27% medium and 28% high;
// high-danger shots scored 24% of the time and produced 65% of all goals. They were set for the
// xg-xgboost model trained in model/; check them again after retraining.

export type Danger = "low" | "medium" | "high"

export const MEDIUM_DANGER_XG = 0.06
export const HIGH_DANGER_XG = 0.15

export const dangerOf = (xg: number | null): Danger | null =>
  xg == null ? null : xg >= HIGH_DANGER_XG ? "high" : xg >= MEDIUM_DANGER_XG ? "medium" : "low"

export const DANGER_LABELS: Record<Danger, string> = { low: "Low danger", medium: "Medium danger", high: "High danger" }

/** A whole percentage: 18%, or <1% for long shots. */
export const formatXg = (xg: number | null) =>
  xg == null ? "—" : xg < 0.005 ? "<1%" : `${Math.round(xg * 100)}%`
