package com.creasevision.api.service;

import java.time.LocalDate;
import java.util.Comparator;
import java.util.HashMap;
import java.util.List;
import java.util.Map;
import java.util.function.Function;
import java.util.stream.Collectors;

import org.springframework.cache.annotation.Cacheable;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;

import com.creasevision.api.model.Game;
import com.creasevision.api.model.Goalie;
import com.creasevision.api.model.GoalieGameStats;
import com.creasevision.api.model.ShotZone;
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
    private final GsaxService gsax;

    public GameService(GameRepository games, TeamRepository teams, GoalieGameStatsRepository goalieStats,
            GoalieRepository goalies, ShotEventRepository shots, GsaxService gsax) {
        this.games = games;
        this.teams = teams;
        this.goalieStats = goalieStats;
        this.goalies = goalies;
        this.shots = shots;
        this.gsax = gsax;
    }

    // Cleared after every NHL refresh (NhlIngestionService), so new games appear the next morning.
    @Cacheable("game-index")
    @Transactional(readOnly = true)
    public Page games(String season, String team, int page, int size) {
        if (season == null || !season.matches("\\d{8}") || page < 0 || size < 1 || size > 100) {
            throw new IllegalArgumentException("Invalid game-index request.");
        }
        Map<Integer, Team> teamsById = byId(teams.findAll());
        List<Game> matching = games.findBySeasonIdAndGameTypeOrderByGameDateDescIdDesc(season, REGULAR_SEASON).stream()
                .filter(g -> team == null || playedIn(team, teamsById.get(g.getHomeTeamId()))
                        || playedIn(team, teamsById.get(g.getAwayTeamId())))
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
                        ShotZone.classify(s.getXCoordinate(), s.getYCoordinate(), s.getAttackedNetX()),
                        (int) Math.round(ShotZone.distance(s.getXCoordinate(), s.getYCoordinate(), s.getAttackedNetX())),
                        "GOAL".equals(s.getOutcome()), s.getShooterName(), s.getShotType(), s.getPeriod(),
                        s.getTimeInPeriod(), s.getXg()))
                .toList();
        Map<Integer, Team> gameTeams = byId(teams.findAllById(List.of(game.getHomeTeamId(), game.getAwayTeamId())));
        return new GameDetail(summaries(List.of(game), gameTeams).getFirst(), shotList);
    }

    // Loads every goalie line and goalie for these games in two queries, however many games there are.
    private List<GameSummary> summaries(List<Game> page, Map<Integer, Team> teamsById) {
        List<GoalieGameStats> lines = page.isEmpty() ? List.of()
                : goalieStats.findByGameIdIn(page.stream().map(Game::getId).toList());
        Map<Long, Goalie> goaliesById = goalies.findAllById(lines.stream().map(GoalieGameStats::getGoalieId).toList())
                .stream().collect(Collectors.toMap(Goalie::getId, Function.identity()));
        Map<Long, List<GoalieGameStats>> linesByGame = lines.stream()
                .collect(Collectors.groupingBy(GoalieGameStats::getGameId));
        Map<GoalieGame, Double> gameGsax = gameGsax(page);
        return page.stream().map(g -> {
            List<GoalieGameStats> gameLines = linesByGame.getOrDefault(g.getId(), List.of());
            return new GameSummary(g.getId(), g.getGameDate(), g.getGameState(), g.getLastPeriodType(),
                    side(g, teamsById.get(g.getAwayTeamId()), g.getAwayTeamId(), g.getAwayScore(), gameLines, goaliesById, gameGsax),
                    side(g, teamsById.get(g.getHomeTeamId()), g.getHomeTeamId(), g.getHomeScore(), gameLines, goaliesById, gameGsax));
        }).toList();
    }

    private record GoalieGame(Long goalieId, Long gameId) { }

    // Each goalie's GSAx in each of these games, from the season figures (one cached lookup per season).
    private Map<GoalieGame, Double> gameGsax(List<Game> page) {
        Map<GoalieGame, Double> result = new HashMap<>();
        page.stream().map(Game::getSeasonId).distinct().forEach(season -> gsax.season(season).forEach((goalieId, line) ->
                line.games().forEach(game -> result.put(new GoalieGame(goalieId, game.gameId()), game.gsax()))));
        return result;
    }

    private TeamSide side(Game game, Team team, Integer teamId, Integer score, List<GoalieGameStats> gameLines,
            Map<Long, Goalie> goaliesById, Map<GoalieGame, Double> gameGsax) {
        String abbreviation = team == null ? null : team.getAbbreviation();
        List<GoalieLine> teamGoalies = gameLines.stream()
                .filter(line -> line.getTeamId().equals(teamId))
                // Starter first; a backup who never went in is left out.
                .filter(line -> Boolean.TRUE.equals(line.getIsStarter())
                        || line.getTimeOnIceSeconds() != null && line.getTimeOnIceSeconds() > 0)
                .sorted(Comparator.comparing((GoalieGameStats line) -> !Boolean.TRUE.equals(line.getIsStarter())))
                .map(line -> goalieLine(line, goaliesById.get(line.getGoalieId()),
                        headshotFallback(game.getSeasonId(), abbreviation, line.getGoalieId()),
                        gameGsax.get(new GoalieGame(line.getGoalieId(), game.getId()))))
                .toList();
        return new TeamSide(abbreviation, team == null ? null : team.getCommonName(), score, teamGoalies);
    }

    private static GoalieLine goalieLine(GoalieGameStats line, Goalie goalie, String fallbackHeadshot, Double gsax) {
        String headshot = goalie == null || goalie.getHeadshot() == null ? fallbackHeadshot : goalie.getHeadshot();
        return new GoalieLine(line.getGoalieId(), goalie == null ? null : goalie.displayName(), headshot,
                Boolean.TRUE.equals(line.getIsStarter()), line.getDecision(), line.getShotsAgainst(), line.getSaves(),
                line.getGoalsAgainst(), line.getSavePctg(), gsax);
    }

    // The NHL's standard headshot location, for goalies whose profile we haven't stored (e.g. call-ups).
    private static String headshotFallback(String seasonId, String team, Long goalieId) {
        return team == null ? null : "https://assets.nhle.com/mugs/nhl/" + seasonId + "/" + team + "/" + goalieId + ".png";
    }

    private static boolean playedIn(String abbreviation, Team team) {
        return team != null && abbreviation.equalsIgnoreCase(team.getAbbreviation());
    }

    private static Map<Integer, Team> byId(List<Team> list) {
        return list.stream().collect(Collectors.toMap(Team::getId, Function.identity()));
    }

    public record Page(String season, int page, int size, int total, List<GameSummary> rows) { }

    public record GameSummary(Long gameId, LocalDate gameDate, String gameState, String lastPeriodType,
            TeamSide away, TeamSide home) { }

    public record TeamSide(String abbreviation, String name, Integer score, List<GoalieLine> goalies) { }

    /** gsax is this game's goals saved above expected; null when none of the goalie's shots were scored. */
    public record GoalieLine(Long goalieId, String name, String headshot, boolean starter, String decision,
            Integer shotsAgainst, Integer saves, Integer goalsAgainst, Double savePctg, Double gsax) { }

    /**
     * x and y are NHL rink coordinates in feet; attackedNetX (+89 or -89) is the net the shot was aimed at.
     * zone and distanceFeet use the same rules as every other zone stat (ShotZone). Periods 1-3 are
     * regulation and 4 is overtime. xg is the model's chance the shot went in; null when it wasn't scored.
     */
    public record Shot(Long goalieId, Integer x, Integer y, Integer attackedNetX, String zone, int distanceFeet,
            boolean goal, String shooter, String shotType, Integer period, String timeInPeriod, Double xg) { }

    public record GameDetail(GameSummary game, List<Shot> shots) { }
}
