package com.creasevision.api.service;

import java.time.LocalDate;
import java.util.Comparator;
import java.util.List;
import java.util.Map;
import java.util.function.Function;
import java.util.stream.Collectors;

import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;

import com.creasevision.api.model.Game;
import com.creasevision.api.model.Goalie;
import com.creasevision.api.model.GoalieGameStats;
import com.creasevision.api.model.ShotEvent;
import com.creasevision.api.model.Team;
import com.creasevision.api.repository.GameRepository;
import com.creasevision.api.repository.GoalieGameStatsRepository;
import com.creasevision.api.repository.GoalieRepository;
import com.creasevision.api.repository.ShotEventRepository;
import com.creasevision.api.repository.TeamRepository;

/** The games list and the single-game page: scores, each team's goalies, and every shot they faced. */
@Service
public class GameService {
    private static final short REGULAR_SEASON = 2;

    private final GameRepository games;
    private final TeamRepository teams;
    private final GoalieGameStatsRepository goalieStats;
    private final GoalieRepository goalies;
    private final ShotEventRepository shots;

    public GameService(GameRepository games, TeamRepository teams, GoalieGameStatsRepository goalieStats,
            GoalieRepository goalies, ShotEventRepository shots) {
        this.games = games;
        this.teams = teams;
        this.goalieStats = goalieStats;
        this.goalies = goalies;
        this.shots = shots;
    }

    @Transactional(readOnly = true)
    public Page games(String season, String team, int page, int size) {
        if (season == null || !season.matches("\\d{8}") || page < 0 || size < 1 || size > 100) {
            throw new IllegalArgumentException("Invalid game-index request.");
        }
        Map<Integer, Team> teamsById = teamsById();
        List<Game> matching = games.findBySeasonIdAndGameTypeOrderByGameDateDescIdDesc(season, REGULAR_SEASON).stream()
                .filter(g -> team == null || team.equalsIgnoreCase(abbreviation(teamsById, g.getHomeTeamId()))
                        || team.equalsIgnoreCase(abbreviation(teamsById, g.getAwayTeamId())))
                .toList();
        int from = Math.min(page * size, matching.size());
        List<Game> pageGames = matching.subList(from, Math.min(from + size, matching.size()));
        return new Page(season, page, size, matching.size(), summaries(pageGames, teamsById));
    }

    @Transactional(readOnly = true)
    public GameDetail game(Long id) {
        Game game = games.findById(id).orElseThrow(() -> new NotFoundException("Game " + id + " was not found."));
        List<Shot> shotList = shots.findByGameIdOrderByNhlEventIdAsc(id).stream()
                .map(s -> new Shot(s.getGoalieId(), s.getXCoordinate(), s.getYCoordinate(), s.getAttackedNetX(),
                        "GOAL".equals(s.getOutcome()), s.getShooterName(), s.getShotType(), s.getPeriod(),
                        s.getPeriodType(), s.getTimeInPeriod()))
                .toList();
        return new GameDetail(summaries(List.of(game), teamsById()).getFirst(), shotList);
    }

    // Loads every goalie line and goalie for these games in two queries, however many games there are.
    private List<GameSummary> summaries(List<Game> page, Map<Integer, Team> teamsById) {
        List<GoalieGameStats> lines = page.isEmpty() ? List.of()
                : goalieStats.findByGameIdIn(page.stream().map(Game::getId).toList());
        Map<Long, Goalie> goaliesById = goalies.findAllById(lines.stream().map(GoalieGameStats::getGoalieId).toList())
                .stream().collect(Collectors.toMap(Goalie::getId, Function.identity()));
        Map<Long, List<GoalieGameStats>> linesByGame = lines.stream()
                .collect(Collectors.groupingBy(GoalieGameStats::getGameId));
        return page.stream().map(g -> {
            List<GoalieGameStats> gameLines = linesByGame.getOrDefault(g.getId(), List.of());
            return new GameSummary(g.getId(), g.getGameDate(), g.getGameState(), g.getLastPeriodType(),
                    side(g.getAwayTeamId(), g.getAwayScore(), gameLines, teamsById, goaliesById),
                    side(g.getHomeTeamId(), g.getHomeScore(), gameLines, teamsById, goaliesById));
        }).toList();
    }

    private TeamSide side(Integer teamId, Integer score, List<GoalieGameStats> gameLines,
            Map<Integer, Team> teamsById, Map<Long, Goalie> goaliesById) {
        Team team = teamsById.get(teamId);
        List<GoalieLine> teamGoalies = gameLines.stream()
                .filter(line -> line.getTeamId().equals(teamId))
                // The starter first; a goalie who never got in (backup with no shots) is left out.
                .filter(line -> Boolean.TRUE.equals(line.getIsStarter()) || line.getShotsAgainst() != null && line.getShotsAgainst() > 0)
                .sorted(Comparator.comparing((GoalieGameStats line) -> !Boolean.TRUE.equals(line.getIsStarter())))
                .map(line -> goalieLine(line, goaliesById.get(line.getGoalieId())))
                .toList();
        return new TeamSide(team == null ? null : team.getAbbreviation(), team == null ? null : team.getCommonName(),
                score, teamGoalies);
    }

    private GoalieLine goalieLine(GoalieGameStats line, Goalie goalie) {
        String name = goalie == null || goalie.getLastName() == null ? null
                : ((goalie.getFirstName() == null ? "" : goalie.getFirstName() + " ") + goalie.getLastName());
        return new GoalieLine(line.getGoalieId(), name, goalie == null ? null : goalie.getHeadshot(),
                Boolean.TRUE.equals(line.getIsStarter()), line.getDecision(), line.getShotsAgainst(), line.getSaves(),
                line.getGoalsAgainst(), line.getSavePctg());
    }

    private Map<Integer, Team> teamsById() {
        return teams.findAll().stream().collect(Collectors.toMap(Team::getId, Function.identity()));
    }

    private static String abbreviation(Map<Integer, Team> teamsById, Integer id) {
        Team team = teamsById.get(id);
        return team == null ? null : team.getAbbreviation();
    }

    public record Page(String season, int page, int size, int total, List<GameSummary> rows) { }

    public record GameSummary(Long gameId, LocalDate gameDate, String gameState, String lastPeriodType,
            TeamSide away, TeamSide home) { }

    public record TeamSide(String abbreviation, String name, Integer score, List<GoalieLine> goalies) { }

    public record GoalieLine(Long goalieId, String name, String headshot, boolean starter, String decision,
            Integer shotsAgainst, Integer saves, Integer goalsAgainst, Double savePctg) { }

    /** x and y are NHL rink coordinates in feet; attackedNetX (+89 or -89) is the net the shot was aimed at. */
    public record Shot(Long goalieId, Integer x, Integer y, Integer attackedNetX, boolean goal, String shooter,
            String shotType, Integer period, String periodType, String timeInPeriod) { }

    public record GameDetail(GameSummary game, List<Shot> shots) { }
}
