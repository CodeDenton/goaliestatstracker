package com.creasevision.api.service;

import static org.assertj.core.api.Assertions.assertThat;
import static org.assertj.core.api.Assertions.within;

import java.util.ArrayList;
import java.util.List;
import java.util.Map;

import org.junit.jupiter.api.Test;

import com.creasevision.api.repository.SeasonShot;
import com.creasevision.api.service.ReboundControlService.ReboundControl;

class ReboundControlServiceTest {
    private static final String SAME_SHOT = "wrist";

    @Test
    void measuresEachGoalieAgainstTheLeagueOnTheSameShots() {
        List<SeasonShot> shots = new ArrayList<>();
        // Every save is the same kind of shot, so the expected rate is the league rate: 300 saves each.
        // Goalie 1 freezes 120 and gives up 15 rebounds; goalie 2 freezes 60 and gives up 45, 9 of which go in.
        addSaves(shots, 1L, 120, 15, 0);
        addSaves(shots, 2L, 60, 45, 9);

        Map<Long, ReboundControl> result = ReboundControlService.of(shots);
        ReboundControl good = result.get(1L);
        ReboundControl poor = result.get(2L);

        // League: 180 freezes and 60 rebounds in 600 saves, so 30 and 10 per 100 are expected for both.
        assertThat(good.saves()).isEqualTo(300);
        assertThat(good.freezesPer100()).isEqualTo(40.0);
        assertThat(good.expectedFreezesPer100()).isEqualTo(30.0);
        assertThat(good.reboundsPer100()).isEqualTo(5.0);
        assertThat(good.expectedReboundsPer100()).isEqualTo(10.0);
        // 15 fewer rebounds than expected, and 9 of the league's 60 rebounds went in.
        assertThat(good.reboundsPrevented()).isEqualTo(15.0);
        assertThat(good.goalsSaved()).isCloseTo(15 * 9 / 60.0, within(0.01));
        assertThat(poor.goalsSaved()).isCloseTo(-15 * 9 / 60.0, within(0.01));
        assertThat(good.goalsSaved() + poor.goalsSaved()).isCloseTo(0, within(0.01));

        assertThat(good.freezeRank()).isEqualTo(1);
        assertThat(good.reboundRank()).isEqualTo(1);
        assertThat(poor.freezeRank()).isEqualTo(2);
        assertThat(good.rankedGoalies()).isEqualTo(2);
    }

    @Test
    void tiedGoaliesShareARank() {
        List<SeasonShot> shots = new ArrayList<>();
        addSaves(shots, 1L, 100, 20, 0);
        addSaves(shots, 2L, 100, 20, 0);
        addSaves(shots, 3L, 70, 30, 0);
        Map<Long, ReboundControl> result = ReboundControlService.of(shots);
        assertThat(result.get(1L).freezeRank()).isEqualTo(1);
        assertThat(result.get(2L).freezeRank()).isEqualTo(1);
        assertThat(result.get(3L).freezeRank()).isEqualTo(3);
    }

    @Test
    void goaliesUnderTheFloorAreMeasuredButNotRanked() {
        List<SeasonShot> shots = new ArrayList<>();
        addSaves(shots, 1L, 90, 30, 3);
        addSaves(shots, 2L, 10, 1, 0);
        shots.removeIf(s -> s.goalieId() == 2L && s.nhlEventId() > 100); // goalie 2: 100 saves

        ReboundControl backup = ReboundControlService.of(shots).get(2L);
        assertThat(backup.saves()).isEqualTo(100);
        assertThat(backup.freezesPer100()).isNotNull();
        assertThat(backup.freezeRank()).isNull();
        assertThat(backup.reboundRank()).isNull();
        assertThat(backup.rankedGoalies()).isEqualTo(1);
    }

    @Test
    void beforeOutcomesAreImportedOnlyTheFirstShotIsShown() {
        List<SeasonShot> shots = List.of(
                shot(1L, 10L, 2, "00:30", 50, "SAVE", null),
                shot(1L, 10L, 1, "05:10", 20, "GOAL", null),
                shot(1L, 10L, 1, "05:10", 21, "SAVE", null),
                shot(1L, 11L, 1, "02:00", 5, "SAVE", null));

        ReboundControl line = ReboundControlService.of(shots).get(1L);
        assertThat(line.saves()).isZero();
        assertThat(line.freezesPer100()).isNull();
        assertThat(line.goalsSaved()).isNull();
        assertThat(line.freezeRank()).isNull();
        // Game 10's first shot is the 1st-period goal (05:10, the lower event id), not the 2nd-period save.
        assertThat(line.firstShots()).isEqualTo(2);
        assertThat(line.firstShotGoals()).isEqualTo(1);
    }

    @Test
    void theFirstShotIsCountedForEachGoalieInAGame() {
        // A relief goalie's first shot counts for him.
        List<SeasonShot> shots = List.of(
                shot(1L, 10L, 1, "01:00", 3, "SAVE", null),
                shot(2L, 10L, 3, "04:00", 90, "GOAL", null));

        Map<Long, ReboundControl> result = ReboundControlService.of(shots);
        assertThat(result.get(1L).firstShotGoals()).isZero();
        assertThat(result.get(2L).firstShots()).isEqualTo(1);
        assertThat(result.get(2L).firstShotGoals()).isEqualTo(1);
    }

    // 300 saves of the same kind: `freezes` frozen, `rebounds` rebounds (`reboundGoals` of them scored), the rest play on.
    private static void addSaves(List<SeasonShot> shots, long goalieId, int freezes, int rebounds, int reboundGoals) {
        for (int i = 0; i < 300; i++) {
            String after = i < freezes ? "FROZEN" : i < freezes + rebounds ? "REBOUND" : "PLAY_ON";
            boolean goal = after.equals("REBOUND") && i - freezes < reboundGoals;
            shots.add(new SeasonShot(goalieId, 1000L + i / 30, 1, "10:00", i + 1, "SAVE", SAME_SHOT, 80, 0, 89, "1551", after, goal));
        }
    }

    private static SeasonShot shot(long goalieId, long gameId, int period, String time, int eventId, String outcome, String after) {
        return new SeasonShot(goalieId, gameId, period, time, eventId, outcome, SAME_SHOT, 80, 0, 89, "1551", after, false);
    }
}
