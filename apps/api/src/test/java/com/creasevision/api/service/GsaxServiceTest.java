package com.creasevision.api.service;

import static org.assertj.core.api.Assertions.assertThat;
import static org.assertj.core.api.Assertions.within;
import static org.mockito.ArgumentMatchers.any;
import static org.mockito.Mockito.mock;
import static org.mockito.Mockito.when;

import java.time.LocalDate;
import java.util.List;
import java.util.Map;

import org.junit.jupiter.api.Test;

import com.creasevision.api.model.Game;
import com.creasevision.api.model.GoalieGameStats;
import com.creasevision.api.repository.GameRepository;
import com.creasevision.api.repository.GoalieGameStatsRepository;
import com.creasevision.api.repository.GoalieGameXg;
import com.creasevision.api.repository.ShotEventRepository;
import com.creasevision.api.xg.XgModel;

class GsaxServiceTest {
    private final ShotEventRepository shots = mock(ShotEventRepository.class);
    private final GoalieGameStatsRepository gameStats = mock(GoalieGameStatsRepository.class);
    private final GameRepository games = mock(GameRepository.class);
    private final XgModel model = mock(XgModel.class);
    private final GsaxService service = new GsaxService(shots, gameStats, games, model);

    @Test
    void scalesExpectedGoalsSoTheLeagueSumsToZero() {
        when(model.name()).thenReturn("xgb-test");
        // The model expects 10 goals across the league but 8 went in, so every xG is scaled by 0.8.
        when(shots.expectedGoalsByGoalieAndGame("20262027", "xgb-test")).thenReturn(List.of(
                new GoalieGameXg(1L, 100L, 30L, 3.0, 1L),
                new GoalieGameXg(1L, 101L, 25L, 2.0, 2L),
                new GoalieGameXg(2L, 100L, 40L, 5.0, 5L)));
        when(games.findAllById(any())).thenReturn(List.of(game(100L, LocalDate.of(2026, 10, 10)), game(101L, LocalDate.of(2026, 10, 8))));
        when(gameStats.findByGameIdIn(any())).thenReturn(List.of(
                line(1L, 100L, 3600), line(1L, 101L, 3600), line(2L, 100L, 3600), line(3L, 100L, 0)));

        Map<Long, GsaxService.GoalieGsax> season = service.season("20262027");

        GsaxService.GoalieGsax first = season.get(1L);
        assertThat(first.shots()).isEqualTo(55);
        assertThat(first.expectedGoalsAgainst()).isEqualTo(4.0);
        assertThat(first.goalsAgainst()).isEqualTo(3);
        assertThat(first.gsax()).isEqualTo(1.0);
        assertThat(first.gsaxPer60()).isEqualTo(0.5);
        // Oldest game first, for the trend line.
        assertThat(first.games()).extracting(GsaxService.GameGsax::gameId).containsExactly(101L, 100L);
        assertThat(first.games()).extracting(GsaxService.GameGsax::gsax).containsExactly(-0.4, 1.4);
        assertThat(first.games()).extracting(GsaxService.GameGsax::expectedGoalsAgainst).containsExactly(1.6, 2.4);
        assertThat(first.games()).extracting(GsaxService.GameGsax::seasonGsax).containsExactly(-0.4, 1.0);
        assertThat(season.get(2L).gsax()).isEqualTo(-1.0);
        assertThat(season.values().stream().mapToDouble(GsaxService.GoalieGsax::gsax).sum()).isCloseTo(0, within(1e-9));
    }

    @Test
    void scaleIsTheFactorThatMakesLeagueExpectedGoalsMatchActualGoals() {
        when(model.name()).thenReturn("xgb-test");
        when(shots.expectedGoalsByGoalieAndGame("20262027", "xgb-test")).thenReturn(List.of(
                new GoalieGameXg(1L, 100L, 30L, 3.0, 1L),
                new GoalieGameXg(2L, 100L, 40L, 7.0, 7L)));

        assertThat(service.scale("20262027")).isCloseTo(0.8, within(1e-12));
    }

    @Test
    void scaleIsOneBeforeAnyShotIsScored() {
        when(model.name()).thenReturn("xgb-test");
        when(shots.expectedGoalsByGoalieAndGame("20262027", "xgb-test")).thenReturn(List.of());

        assertThat(service.scale("20262027")).isEqualTo(1.0);
    }

    @Test
    void returnsNothingBeforeAnyShotIsScored() {
        when(model.name()).thenReturn("xgb-test");
        when(shots.expectedGoalsByGoalieAndGame("20262027", "xgb-test")).thenReturn(List.of());

        assertThat(service.season("20262027")).isEmpty();
    }

    private static Game game(long id, LocalDate date) {
        Game game = new Game();
        game.setId(id);
        game.setGameDate(date);
        return game;
    }

    private static GoalieGameStats line(long goalieId, long gameId, int seconds) {
        GoalieGameStats line = new GoalieGameStats();
        line.setGoalieId(goalieId);
        line.setGameId(gameId);
        line.setTimeOnIceSeconds(seconds);
        return line;
    }
}
