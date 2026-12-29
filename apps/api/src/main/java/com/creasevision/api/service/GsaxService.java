package com.creasevision.api.service;

import java.time.LocalDate;
import java.util.ArrayList;
import java.util.Comparator;
import java.util.HashMap;
import java.util.List;
import java.util.Map;
import java.util.stream.Collectors;

import org.springframework.cache.annotation.Cacheable;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;

import com.creasevision.api.model.Game;
import com.creasevision.api.model.GoalieGameStats;
import com.creasevision.api.repository.GameRepository;
import com.creasevision.api.repository.GoalieGameStatsRepository;
import com.creasevision.api.repository.GoalieGameXg;
import com.creasevision.api.repository.ShotEventRepository;
import com.creasevision.api.xg.XgModel;

/**
 * Goals saved above expected: the goals an average goalie would have allowed on the same shots, minus
 * the goals actually allowed. Expected goals are scaled so the league's total matches its actual goals
 * each season, so the league's GSAx sums to zero and a model that runs a little high or low across the
 * whole league doesn't push every goalie the same way.
 */
@Service
public class GsaxService {
    private final ShotEventRepository shots;
    private final GoalieGameStatsRepository gameStats;
    private final GameRepository games;
    private final XgModel model;

    public GsaxService(ShotEventRepository shots, GoalieGameStatsRepository gameStats, GameRepository games, XgModel model) {
        this.shots = shots;
        this.gameStats = gameStats;
        this.games = games;
        this.model = model;
    }

    /** Every goalie's GSAx for the season, keyed by goalie id. Goalies without scored shots are absent. Cached until the next refresh. */
    @Cacheable("goalie-gsax")
    @Transactional(readOnly = true)
    public Map<Long, GoalieGsax> season(String season) {
        List<GoalieGameXg> rows = shots.expectedGoalsByGoalieAndGame(season, model.name());
        if (rows.stream().mapToDouble(GoalieGameXg::expectedGoals).sum() == 0) return Map.of();
        double scale = scaleOf(rows);

        List<Long> gameIds = rows.stream().map(GoalieGameXg::gameId).distinct().toList();
        Map<Long, LocalDate> gameDates = games.findAllById(gameIds).stream()
                .collect(Collectors.toMap(Game::getId, Game::getGameDate));
        record Line(long goalieId, long gameId) { }
        Map<Line, Integer> timeOnIce = gameStats.findByGameIdIn(gameIds).stream()
                .filter(line -> line.getTimeOnIceSeconds() != null)
                .collect(Collectors.toMap(line -> new Line(line.getGoalieId(), line.getGameId()),
                        GoalieGameStats::getTimeOnIceSeconds, Integer::sum));

        Map<Long, List<GoalieGameXg>> byGoalie = rows.stream().collect(Collectors.groupingBy(GoalieGameXg::goalieId));
        Map<Long, GoalieGsax> result = new HashMap<>();
        byGoalie.forEach((goalieId, goalieRows) -> {
            List<GoalieGameXg> ordered = new ArrayList<>(goalieRows);
            ordered.sort(Comparator.comparing((GoalieGameXg row) -> gameDates.get(row.gameId()),
                    Comparator.nullsFirst(Comparator.naturalOrder())).thenComparing(GoalieGameXg::gameId));
            List<GameGsax> gameLines = new ArrayList<>();
            int shotsFaced = 0, goalsAgainst = 0, seconds = 0;
            double expected = 0;
            for (GoalieGameXg row : ordered) {
                double gameExpected = row.expectedGoals() * scale;
                shotsFaced += row.shots();
                goalsAgainst += row.goals();
                expected += gameExpected;
                seconds += timeOnIce.getOrDefault(new Line(goalieId, row.gameId()), 0);
                // The running total is rounded once from the exact sum, so the trend ends on the season figure.
                gameLines.add(new GameGsax(row.gameId(), gameDates.get(row.gameId()), round(gameExpected, 2),
                        round(gameExpected - row.goals(), 2), round(expected - goalsAgainst, 2)));
            }
            double gsax = expected - goalsAgainst;
            result.put(goalieId, new GoalieGsax(shotsFaced, round(expected, 2), goalsAgainst, round(gsax, 2),
                    seconds == 0 ? null : round(gsax * 3600 / seconds, 3), gameLines));
        });
        return result;
    }

    /**
     * The factor that makes the league's expected goals match its actual goals this season, for scoring shots
     * outside the stored season figures (live games) the same way. 1 before any shot is scored.
     */
    @Cacheable("gsax-scale")
    @Transactional(readOnly = true)
    public double scale(String season) {
        return scaleOf(shots.expectedGoalsByGoalieAndGame(season, model.name()));
    }

    private static double scaleOf(List<GoalieGameXg> rows) {
        double leagueXg = rows.stream().mapToDouble(GoalieGameXg::expectedGoals).sum();
        long leagueGoals = rows.stream().mapToLong(GoalieGameXg::goals).sum();
        return leagueXg == 0 ? 1 : leagueGoals / leagueXg;
    }

    private static double round(double value, int places) {
        double factor = Math.pow(10, places);
        return Math.round(value * factor) / factor;
    }

    /** One game's expected goals against and GSAx (both season-scaled), and the season GSAx after it. */
    public record GameGsax(Long gameId, LocalDate gameDate, double expectedGoalsAgainst, double gsax, double seasonGsax) {
    }

    /** A goalie's season: shots with xG, expected and actual goals against, GSAx, GSAx per 60 minutes, and each game. */
    public record GoalieGsax(int shots, double expectedGoalsAgainst, int goalsAgainst, double gsax, Double gsaxPer60,
            List<GameGsax> games) {
    }
}
