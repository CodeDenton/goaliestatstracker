package com.creasevision.api.service;

import java.util.HashMap;
import java.util.List;
import java.util.Map;

import com.creasevision.api.ingestion.NhlShotEventRow.AfterSave;
import com.creasevision.api.model.ShotZone;
import com.creasevision.api.repository.SeasonShot;

/**
 * How often the league's saves lead to a rebound or a freeze, by kind of shot. A point shot is far easier to
 * freeze than a one-timer from the slot, so a goalie's rebound control is judged against the shots he faced:
 * his expected rate is the league rate for each of his saves' buckets.
 */
public final class SaveOutcomeRates {
    private SaveOutcomeRates() {
    }

    /** Shot type, distance band and strength: "wrist|15-30|EV". */
    public static String bucket(String shotType, Integer x, Integer y, Integer attackedNetX, String situationCode) {
        String band = "?";
        if (x != null && y != null) {
            double feet = ShotZone.distance(x, y, attackedNetX);
            band = feet < 15 ? "0-15" : feet < 30 ? "15-30" : feet < 45 ? "30-45" : "45+";
        }
        // 1551: both goalies in net, five skaters a side.
        String strength = "1551".equals(situationCode) ? "EV" : "OTHER";
        return (shotType == null ? "?" : shotType) + "|" + band + "|" + strength;
    }

    public static String bucket(SeasonShot shot) {
        return bucket(shot.shotType(), shot.xCoordinate(), shot.yCoordinate(), shot.attackedNetX(), shot.situationCode());
    }

    /** Saves, and how many led to a rebound, a rebound goal or a freeze. */
    public record Counts(long saves, long rebounds, long reboundGoals, long freezes) {
        static final Counts NONE = new Counts(0, 0, 0, 0);

        Counts plus(SeasonShot save) {
            boolean rebound = AfterSave.REBOUND.equals(save.afterSave());
            return new Counts(saves + 1, rebounds + (rebound ? 1 : 0),
                    reboundGoals + (rebound && Boolean.TRUE.equals(save.reboundGoal()) ? 1 : 0),
                    freezes + (AfterSave.FROZEN.equals(save.afterSave()) ? 1 : 0));
        }

        Counts plus(Counts other) {
            return new Counts(saves + other.saves, rebounds + other.rebounds, reboundGoals + other.reboundGoals,
                    freezes + other.freezes);
        }

        public double reboundRate() {
            return saves == 0 ? 0 : (double) rebounds / saves;
        }

        public double freezeRate() {
            return saves == 0 ? 0 : (double) freezes / saves;
        }
    }

    /** The league's counts per bucket and in all. */
    public record Rates(Map<String, Counts> buckets, Counts league) {
        /** From the season's saves that have an outcome; goals and saves imported before outcomes existed are skipped. */
        public static Rates of(List<SeasonShot> shots) {
            Map<String, Counts> buckets = new HashMap<>();
            Counts league = Counts.NONE;
            for (SeasonShot shot : shots) {
                if (!hasOutcome(shot)) continue;
                buckets.merge(bucket(shot), Counts.NONE.plus(shot), Counts::plus);
                league = league.plus(shot);
            }
            return new Rates(Map.copyOf(buckets), league);
        }

        /** The league rate for a save's bucket; the league-wide rate for a bucket with no saves yet. */
        public Counts forBucket(String bucket) {
            Counts counts = buckets.get(bucket);
            return counts == null || counts.saves() == 0 ? league : counts;
        }

        /** The share of rebounds that end up as goals; what each rebound given up costs on average. */
        public double reboundGoalRate() {
            return league.rebounds() == 0 ? 0 : (double) league.reboundGoals() / league.rebounds();
        }
    }

    static boolean hasOutcome(SeasonShot shot) {
        return !shot.goal() && shot.afterSave() != null;
    }
}
