package com.creasevision.api.service;

import java.util.HashMap;
import java.util.List;
import java.util.Map;

import org.springframework.cache.annotation.Cacheable;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;

import com.creasevision.api.ingestion.NhlShotEventRow.AfterSave;
import com.creasevision.api.model.ShotZone;
import com.creasevision.api.repository.SaveRow;
import com.creasevision.api.repository.ShotEventRepository;

/**
 * How often the league's saves lead to a rebound or a freeze, by kind of shot. A point shot is far easier to
 * freeze than a one-timer from the slot, so a goalie's rebound control is judged against the shots he faced:
 * his expected rate is the league rate for each of his saves' buckets.
 */
@Service
public class SaveOutcomeRates {
    private final ShotEventRepository shots;

    public SaveOutcomeRates(ShotEventRepository shots) {
        this.shots = shots;
    }

    /** The league's counts for each bucket this season. Cleared with every refresh and import. */
    @Cacheable("save-outcome-rates")
    @Transactional(readOnly = true)
    public Rates rates(String season) {
        return Rates.of(shots.savesWithOutcome(season));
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

    public static String bucket(SaveRow save) {
        return bucket(save.shotType(), save.xCoordinate(), save.yCoordinate(), save.attackedNetX(), save.situationCode());
    }

    /** Saves, and how many led to a rebound or a freeze. */
    public record Counts(long saves, long rebounds, long freezes) {
        static final Counts NONE = new Counts(0, 0, 0);

        Counts plus(String afterSave) {
            return new Counts(saves + 1, rebounds + (AfterSave.REBOUND.equals(afterSave) ? 1 : 0),
                    freezes + (AfterSave.FROZEN.equals(afterSave) ? 1 : 0));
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
        static Rates of(List<SaveRow> saves) {
            Map<String, Counts> buckets = new HashMap<>();
            Counts league = Counts.NONE;
            for (SaveRow save : saves) {
                buckets.merge(bucket(save), Counts.NONE.plus(save.afterSave()),
                        (a, b) -> new Counts(a.saves() + b.saves(), a.rebounds() + b.rebounds(), a.freezes() + b.freezes()));
                league = league.plus(save.afterSave());
            }
            return new Rates(Map.copyOf(buckets), league);
        }

        /** The league rate for a save's bucket; the league-wide rate for a bucket with no saves yet. */
        public Counts forBucket(String bucket) {
            Counts counts = buckets.get(bucket);
            return counts == null || counts.saves() == 0 ? league : counts;
        }
    }
}
