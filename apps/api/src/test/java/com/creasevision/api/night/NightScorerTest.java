package com.creasevision.api.night;

import static com.creasevision.api.night.NightFixtures.NIGHT;
import static com.creasevision.api.night.NightFixtures.concat;
import static com.creasevision.api.night.NightFixtures.game;
import static com.creasevision.api.night.NightFixtures.goalie;
import static com.creasevision.api.night.NightFixtures.saves;
import static com.creasevision.api.night.NightFixtures.shot;
import static com.creasevision.api.night.NightFixtures.team;
import static org.assertj.core.api.Assertions.assertThat;
import static org.assertj.core.api.Assertions.within;

import java.util.List;
import java.util.Map;
import java.util.stream.Collectors;

import org.junit.jupiter.api.Test;

import com.creasevision.api.night.NightScorer.Night;
import com.creasevision.api.night.NightScorer.Pick;
import com.creasevision.api.night.NightScorer.RubricItem;
import com.creasevision.api.service.GameService.GameDetail;
import com.creasevision.api.service.GameService.GoalieLine;
import com.creasevision.api.service.GameService.Shot;

class NightScorerTest {

    @Test
    void scoresEachInputAndAddsThemUp() {
        // 30 shots: 26 routine saves, 3 high-danger saves at 0.4 (big saves too), and one high-danger goal at 0.2.
        // Raw xG is 26*0.02 + 3*0.4 + 0.2 = 1.92, scaled to an xGA of 1.92 (scale 1), so GSAx = 1.92 - 1 = 0.92.
        List<Shot> faced = concat(saves(1, 26, 0.02), saves(1, 3, 0.4), List.of(shot(1, 0.2, true)));
        GameDetail detail = game(10, team("LAK", 3, goalie(1, "W", 30, 1, 1.92, 0.92)), team("VAN", 1, goalie(2, "L", 20, 3, 2.0, -1.0)),
                concat(faced, saves(2, 17, 0.05), List.of(shot(2, 0.3, true), shot(2, 0.3, true), shot(2, 0.3, true))));

        Pick lak = byGoalie(NightScorer.score(NIGHT, "stored", List.of(detail))).get(1L);
        Map<String, RubricItem> rubric = lak.rubric().stream().collect(Collectors.toMap(RubricItem::input, r -> r));

        assertThat(rubric.get("gsax").points()).isEqualTo(0.92);
        // 3 high-danger saves against an expected 3*0.6 + 0.8 = 2.6: 0.4 extra, worth 0.2.
        assertThat(rubric.get("highDangerSaves").value()).isCloseTo(0.4, within(0.001));
        assertThat(rubric.get("highDangerSaves").points()).isEqualTo(0.2);
        assertThat(rubric.get("workload").value()).isEqualTo(30);
        assertThat(rubric.get("workload").points()).isEqualTo(0.25);
        assertThat(rubric.get("bigSaves").value()).isEqualTo(3);
        assertThat(rubric.get("bigSaves").points()).isEqualTo(0.75);
        assertThat(rubric.get("win").points()).isEqualTo(0.5);
        assertThat(rubric).doesNotContainKey("shutout");
        assertThat(lak.score()).isEqualTo(2.62);
    }

    @Test
    void scalesEachShotLikeTheSeasonFiguresBeforeCountingExpectedHighDangerSaves() {
        // Raw xG 0.5 on one high-danger save, but the goalie's season-scaled xGA is 0.4: the shot counts as 0.4.
        List<Shot> faced = concat(List.of(shot(1, 0.5, false)), saves(1, 21, 0.0));
        GameDetail detail = game(10, team("LAK", 1, goalie(1, "W", 22, 0, 0.4, 0.4)), team("VAN", 0), faced);

        RubricItem hd = rubricOf(NightScorer.score(NIGHT, "stored", List.of(detail)).winner(), "highDangerSaves");

        assertThat(hd.value()).isEqualTo(0.4);
    }

    @Test
    void aShutoutReplacesTheWinButOnlyForAGoalieWhoPlayedTheWholeGame() {
        GoalieLine solo = goalie(1, "W", 25, 0, 1.0, 1.0);
        Night alone = NightScorer.score(NIGHT, "stored", List.of(game(10, team("LAK", 2, solo), team("VAN", 0), saves(1, 25, 0.04))));
        assertThat(rubricOf(alone.winner(), "shutout").points()).isEqualTo(1.0);
        assertThat(alone.winner().rubric()).extracting(RubricItem::input).doesNotContain("win");

        // Two goalies shared it: no shutout for either, and the one with the decision gets the win.
        Night shared = NightScorer.score(NIGHT, "stored", List.of(game(10,
                team("LAK", 2, solo, goalie(3, null, 5, 0, 0.2, 0.2)), team("VAN", 0), concat(saves(1, 25, 0.04), saves(3, 5, 0.04)))));
        assertThat(shared.winner().rubric()).extracting(RubricItem::input).contains("win").doesNotContain("shutout");
    }

    @Test
    void creditsTheWinFromTheScoreWhenTheLiveFeedHasNoDecision() {
        Night night = NightScorer.score(NIGHT, "live", List.of(game(10,
                team("LAK", 3, goalie(1, null, 24, 1, 1.5, 0.5)), team("VAN", 1, goalie(2, null, 20, 3, 1.0, -2.0)),
                concat(saves(1, 23, 0.06), List.of(shot(1, 0.1, true)), saves(2, 17, 0.05)))));

        assertThat(night.winner().goalieId()).isEqualTo(1L);
        assertThat(night.winner().rubric()).extracting(RubricItem::input).contains("win");
        assertThat(byGoalie(night).get(2L).rubric()).extracting(RubricItem::input).doesNotContain("win");
    }

    @Test
    void needsTwentyShotsToWinAndRanksEveryoneElseBestFirst() {
        Night night = NightScorer.score(NIGHT, "stored", List.of(
                game(10, team("LAK", 2, goalie(1, "W", 19, 0, 3.0, 3.0)), team("VAN", 1, goalie(2, "L", 30, 2, 2.5, 0.5)),
                        concat(saves(1, 19, 0.0), saves(2, 28, 0.05), List.of(shot(2, 0.1, true), shot(2, 0.1, true)))),
                game(11, team("EDM", 4, goalie(3, "W", 28, 1, 2.6, 1.6)), team("CGY", 1, goalie(4, "L", 22, 4, 1.0, -3.0)),
                        concat(saves(3, 27, 0.05), List.of(shot(3, 0.1, true)), saves(4, 18, 0.03)))));

        assertThat(night.ranking()).extracting(Pick::goalieId).containsExactly(3L, 2L, 4L);
        assertThat(night.winner().goalieId()).isEqualTo(3L);
    }

    @Test
    void aQuietNightStillHasAWinnerWhenNobodyFacedTwentyShots() {
        Night night = NightScorer.score(NIGHT, "stored", List.of(
                game(10, team("LAK", 1, goalie(1, "W", 15, 0, 0.6, 0.6)), team("VAN", 0, goalie(2, "L", 18, 1, 1.2, 0.2)),
                        concat(saves(1, 15, 0.04), saves(2, 17, 0.06), List.of(shot(2, 0.1, true))))));

        assertThat(night.winner().goalieId()).isEqualTo(1L);
        assertThat(night.ranking()).extracting(Pick::goalieId).containsExactly(1L, 2L);
    }

    @Test
    void theRoughNightIsTheLowestGsaxWithTenShotsAndNeverTheWinner() {
        Night night = NightScorer.score(NIGHT, "stored", List.of(
                game(10, team("LAK", 5, goalie(1, "W", 25, 1, 2.0, 1.0)), team("VAN", 1,
                        goalie(2, null, 12, 4, 1.0, -3.0), goalie(5, "L", 9, 1, 0.1, -0.9)),
                        concat(saves(1, 24, 0.05), saves(2, 8, 0.05), saves(5, 8, 0.01))),
                game(11, team("EDM", 2, goalie(3, "W", 30, 1, 1.5, 0.5)), team("CGY", 1, goalie(4, "L", 9, 2, 0.1, -5.0)),
                        concat(saves(3, 29, 0.05), saves(4, 7, 0.01)))));

        // Goalie 4 had the worst GSAx but faced only 9 shots.
        assertThat(night.roughNight().goalieId()).isEqualTo(2L);
    }

    @Test
    void aNightWhereEveryonePlayedWellHasNoRoughNight() {
        Night night = NightScorer.score(NIGHT, "stored", List.of(
                game(10, team("LAK", 2, goalie(1, "W", 25, 1, 2.0, 1.0)), team("VAN", 1, goalie(2, "L", 22, 2, 2.4, 0.4)),
                        concat(saves(1, 24, 0.08), saves(2, 20, 0.1)))));

        assertThat(night.roughNight()).isNull();
    }

    @Test
    void theSaveOfTheNightIsTheHardestShotAnyoneStopped() {
        Night night = NightScorer.score(NIGHT, "stored", List.of(
                game(10, team("LAK", 2, goalie(1, "W", 25, 1, 2.0, 1.0)), team("VAN", 1, goalie(2, "L", 22, 2, 1.0, -1.0)),
                        List.of(shot(1, 0.45, false, 101), shot(2, 0.7, true, 102))),
                game(11, team("EDM", 2, goalie(3, "W", 25, 1, 2.0, 1.0)), team("CGY", 1, goalie(4, "L", 22, 2, 1.0, -1.0)),
                        List.of(shot(4, 0.52, false, 201), shot(3, 0.3, false, 202)))));

        assertThat(night.saveOfTheNight()).satisfies(save -> {
            assertThat(save.goalieId()).isEqualTo(4L);
            assertThat(save.team()).isEqualTo("CGY");
            assertThat(save.gameId()).isEqualTo(11L);
            assertThat(save.eventId()).isEqualTo(201);
            assertThat(save.xg()).isEqualTo(0.52);
            assertThat(save.shooter()).isEqualTo("Shooter 201");
        });
    }

    @Test
    void aNightWithNoScoredGoaliesHasNoWinnerButStillListsItsGames() {
        Night night = NightScorer.score(NIGHT, "stored", List.of(
                game(10, team("LAK", 2, goalie(1, "W", 25, 1, null, null)), team("VAN", 1), List.of())));

        assertThat(night.winner()).isNull();
        assertThat(night.roughNight()).isNull();
        assertThat(night.saveOfTheNight()).isNull();
        assertThat(night.games()).hasSize(1);
    }

    private static Map<Long, Pick> byGoalie(Night night) {
        return night.ranking().stream().collect(Collectors.toMap(Pick::goalieId, p -> p));
    }

    private static RubricItem rubricOf(Pick pick, String input) {
        return pick.rubric().stream().filter(r -> r.input().equals(input)).findFirst().orElseThrow();
    }
}
