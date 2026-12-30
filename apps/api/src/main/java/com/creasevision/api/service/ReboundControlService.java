package com.creasevision.api.service;

import java.util.ArrayList;
import java.util.Comparator;
import java.util.HashMap;
import java.util.List;
import java.util.Map;
import java.util.function.ToDoubleFunction;
import java.util.stream.Collectors;

import org.springframework.cache.annotation.Cacheable;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;

import com.creasevision.api.ingestion.NhlShotEventRow.AfterSave;
import com.creasevision.api.ingestion.PlayByPlayParser;
import com.creasevision.api.repository.SeasonShot;
import com.creasevision.api.repository.ShotEventRepository;
import com.creasevision.api.service.SaveOutcomeRates.Rates;

/**
 * Rebound control: how often a goalie's saves are frozen or give the shooters a second chance, against the league
 * rate for the same kinds of shots. Freezes above expected repeat from game to game far better than save %, so
 * this describes the goalie more than his luck. Also the first shot he faces in each game, shown but not ranked.
 */
@Service
public class ReboundControlService {
    /** Below this many saves the rates move too much from game to game to rank. Also stated in Methodology.tsx. */
    public static final int MIN_SAVES = 250;

    private final ShotEventRepository shots;

    public ReboundControlService(ShotEventRepository shots) {
        this.shots = shots;
    }

    /** Every goalie with a stored shot this season, keyed by goalie id. Cached until the next refresh. */
    @Cacheable("rebound-control")
    @Transactional(readOnly = true)
    public Map<Long, ReboundControl> season(String season) {
        return of(shots.seasonShots(season));
    }

    static Map<Long, ReboundControl> of(List<SeasonShot> seasonShots) {
        Rates rates = SaveOutcomeRates.Rates.of(seasonShots);
        Map<Long, List<SeasonShot>> byGoalie = seasonShots.stream().collect(Collectors.groupingBy(SeasonShot::goalieId));

        record Tally(long goalieId, long saves, long freezes, double expectedFreezes, long rebounds, double expectedRebounds,
                int firstShots, int firstShotGoals) {
            double freezesAbove() { return (freezes - expectedFreezes) / saves; }
            double reboundsPrevented() { return (expectedRebounds - rebounds) / saves; }
        }
        List<Tally> tallies = new ArrayList<>();
        byGoalie.forEach((goalieId, goalieShots) -> {
            long saves = 0, freezes = 0, rebounds = 0;
            double expectedFreezes = 0, expectedRebounds = 0;
            for (SeasonShot shot : goalieShots) {
                if (!SaveOutcomeRates.hasOutcome(shot)) continue;
                SaveOutcomeRates.Counts league = rates.forBucket(SaveOutcomeRates.bucket(shot));
                saves++;
                expectedFreezes += league.freezeRate();
                expectedRebounds += league.reboundRate();
                if (AfterSave.FROZEN.equals(shot.afterSave())) freezes++;
                if (AfterSave.REBOUND.equals(shot.afterSave())) rebounds++;
            }
            List<SeasonShot> firsts = firstShots(goalieShots);
            tallies.add(new Tally(goalieId, saves, freezes, expectedFreezes, rebounds, expectedRebounds, firsts.size(),
                    (int) firsts.stream().filter(SeasonShot::goal).count()));
        });

        List<Tally> qualified = tallies.stream().filter(t -> t.saves() >= MIN_SAVES).toList();
        Map<Long, Integer> freezeRanks = ranks(qualified, Tally::goalieId, Tally::freezesAbove);
        Map<Long, Integer> reboundRanks = ranks(qualified, Tally::goalieId, Tally::reboundsPrevented);
        double reboundGoalRate = rates.reboundGoalRate();

        Map<Long, ReboundControl> result = new HashMap<>();
        for (Tally t : tallies) {
            boolean measured = t.saves() > 0;
            result.put(t.goalieId(), new ReboundControl(t.saves(), t.freezes(), t.rebounds(),
                    measured ? per100(t.freezes(), t.saves()) : null, measured ? per100(t.expectedFreezes(), t.saves()) : null,
                    measured ? per100(t.rebounds(), t.saves()) : null, measured ? per100(t.expectedRebounds(), t.saves()) : null,
                    measured ? round(t.expectedRebounds() - t.rebounds(), 1) : null,
                    measured ? round((t.expectedRebounds() - t.rebounds()) * reboundGoalRate, 2) : null,
                    freezeRanks.get(t.goalieId()), reboundRanks.get(t.goalieId()), qualified.size(), MIN_SAVES,
                    t.firstShots(), t.firstShotGoals()));
        }
        return result;
    }

    // The first shot a goalie faced in each of his games, by period then game clock; the NHL's event ids break ties.
    private static List<SeasonShot> firstShots(List<SeasonShot> goalieShots) {
        Comparator<SeasonShot> inGameOrder = Comparator
                .comparing((SeasonShot s) -> s.period() == null ? Integer.MAX_VALUE : s.period())
                .thenComparing(s -> {
                    Integer seconds = PlayByPlayParser.clockSeconds(s.timeInPeriod());
                    return seconds == null ? Integer.MAX_VALUE : seconds;
                })
                .thenComparing(s -> s.nhlEventId() == null ? Integer.MAX_VALUE : s.nhlEventId());
        return goalieShots.stream()
                .collect(Collectors.groupingBy(SeasonShot::gameId, Collectors.minBy(inGameOrder)))
                .values().stream().flatMap(java.util.Optional::stream).toList();
    }

    // 1 is best: the biggest value. Equal values share a rank, and the next one skips ahead (1, 2, 2, 4).
    private static <T> Map<Long, Integer> ranks(List<T> rows, java.util.function.ToLongFunction<T> id, ToDoubleFunction<T> value) {
        List<T> ordered = rows.stream().sorted(Comparator.comparingDouble(value).reversed()).toList();
        Map<Long, Integer> ranks = new HashMap<>();
        for (int i = 0; i < ordered.size(); i++) {
            boolean tied = i > 0 && value.applyAsDouble(ordered.get(i)) == value.applyAsDouble(ordered.get(i - 1));
            ranks.put(id.applyAsLong(ordered.get(i)), tied ? ranks.get(id.applyAsLong(ordered.get(i - 1))) : i + 1);
        }
        return ranks;
    }

    private static double per100(double count, long saves) {
        return round(100 * count / saves, 1);
    }

    private static double round(double value, int places) {
        double factor = Math.pow(10, places);
        return Math.round(value * factor) / factor;
    }

    /**
     * One goalie's season. The rates are per 100 saves and null until a save has an outcome; the ranks are null
     * below {@code minSaves}, out of {@code rankedGoalies}; tied goalies share a rank. reboundsPrevented: expected
     * rebounds minus actual. goalsSaved: rebounds he didn't give up, compared with
     * the league on the same shots, times how often a rebound becomes a goal.
     */
    public record ReboundControl(long saves, long freezes, long rebounds, Double freezesPer100, Double expectedFreezesPer100,
            Double reboundsPer100, Double expectedReboundsPer100, Double reboundsPrevented, Double goalsSaved, Integer freezeRank, Integer reboundRank,
            int rankedGoalies, int minSaves, int firstShots, int firstShotGoals) {
    }
}
