package com.creasevision.api.live;

import java.time.LocalDate;
import java.util.ArrayList;
import java.util.Comparator;
import java.util.HashMap;
import java.util.List;
import java.util.Map;
import java.util.Set;
import java.util.concurrent.ExecutorService;
import java.util.concurrent.Executors;
import java.util.concurrent.Future;

import org.slf4j.Logger;
import org.slf4j.LoggerFactory;
import org.springframework.stereotype.Service;

import com.creasevision.api.ingestion.NhlShotEventRow;
import com.creasevision.api.ingestion.PlayByPlayParser;
import com.creasevision.api.model.ShotZone;
import com.creasevision.api.service.GameService.GameSummary;
import com.creasevision.api.service.GameService.GoalieLine;
import com.creasevision.api.service.GameService.Shot;
import com.creasevision.api.service.GameService.TeamSide;
import com.creasevision.api.service.GsaxService;
import com.creasevision.api.service.NotFoundException;
import com.creasevision.api.xg.XgModel;
import com.creasevision.api.xg.XgShot;
import com.fasterxml.jackson.databind.JsonNode;

/**
 * Games that aren't stored yet (upcoming, live, or finished since the nightly import), read straight from the
 * NHL in the same shape as stored games, with every shot scored by the xG model. Regular season only, because
 * that's what the model learned from.
 */
@Service
public class LiveGameService {
    private static final Logger log = LoggerFactory.getLogger(LiveGameService.class);
    private static final int REGULAR_SEASON = 2;
    private static final Set<String> NOT_STARTED = Set.of("FUT", "PRE");
    // OVER: play has ended (often after overtime or a shootout) but the result isn't official yet.
    private static final Set<String> FINISHED = Set.of("OVER", "FINAL", "OFF");
    // Today's games that get goalie lines: the ones being played or just finished, for the home strip.
    private static final Set<String> WITH_GOALIES = Set.of("LIVE", "CRIT", "OVER");

    private final NhlLiveClient nhl;
    private final XgModel model;
    private final GsaxService gsax;

    public LiveGameService(NhlLiveClient nhl, XgModel model, GsaxService gsax) {
        this.nhl = nhl;
        this.model = model;
        this.gsax = gsax;
    }

    /** One game as it stands now. */
    public LiveGame game(long gameId) {
        JsonNode pbp = nhl.playByPlay(gameId);
        if (pbp.path("gameType").asInt() != REGULAR_SEASON) {
            throw new NotFoundException("Game " + gameId + " is not a regular-season game.");
        }
        String state = text(pbp, "gameState");
        LiveState live = liveState(pbp);
        if (state == null || NOT_STARTED.contains(state)) {
            JsonNode matchup = nhl.landing(gameId).path("matchup").path("goalieComparison");
            return new LiveGame(summary(pbp, teamGoalies(matchup.path("awayTeam")), teamGoalies(matchup.path("homeTeam"))),
                    List.of(), live);
        }

        JsonNode box = nhl.boxscore(gameId);
        String home = pbp.path("homeTeam").path("abbrev").asText();
        double scale = gsax.scale(pbp.path("season").asText());
        List<ScoredShot> scored = PlayByPlayParser.shotEvents(pbp).stream()
                .map(row -> new ScoredShot(row, model.expectedGoals(XgShot.of(row, row.defendingTeam().equals(home)))))
                .toList();
        Map<Long, JsonNode> roster = new HashMap<>();
        for (JsonNode spot : pbp.path("rosterSpots")) roster.put(spot.path("playerId").asLong(), spot);
        JsonNode goalies = box.path("playerByGameStats");
        return new LiveGame(
                summary(pbp, playedGoalies(goalies.path("awayTeam").path("goalies"), scored, roster, scale),
                        playedGoalies(goalies.path("homeTeam").path("goalies"), scored, roster, scale)),
                scored.stream().map(LiveGameService::shot).toList(), live);
    }

    /** Today's regular-season games; live ones carry each goalie's live numbers. */
    public Today today() {
        JsonNode board = nhl.scoreNow();
        List<JsonNode> games = new ArrayList<>();
        for (JsonNode game : board.path("games")) if (game.path("gameType").asInt() == REGULAR_SEASON) games.add(game);
        try (ExecutorService executor = Executors.newVirtualThreadPerTaskExecutor()) {
            List<Future<TodayGame>> pending = games.stream().map(game -> executor.submit(() -> todayGame(game))).toList();
            List<TodayGame> result = new ArrayList<>();
            for (Future<TodayGame> future : pending) result.add(future.get());
            return new Today(date(board, "currentDate"), result);
        } catch (InterruptedException exception) {
            Thread.currentThread().interrupt();
            throw new NhlUnavailableException("Interrupted reading today's games", exception);
        } catch (java.util.concurrent.ExecutionException exception) {
            throw new NhlUnavailableException("Could not build today's games", exception.getCause());
        }
    }

    private TodayGame todayGame(JsonNode game) {
        try {
            return todayGameOrThrow(game);
        } catch (RuntimeException exception) {
            // One odd scoreboard line shouldn't take the whole board down: list what's readable.
            log.warn("Today's line for game {} failed", game.path("id").asLong(), exception);
            return new TodayGame(new GameSummary(game.path("id").asLong(), date(game, "gameDate"), text(game, "gameState"),
                    null, side(game.path("awayTeam"), List.of()), side(game.path("homeTeam"), List.of())), liveState(game));
        }
    }

    private TodayGame todayGameOrThrow(JsonNode game) {
        if (WITH_GOALIES.contains(text(game, "gameState"))) {
            try {
                LiveGame live = game(game.path("id").asLong());
                return new TodayGame(live.game(), live.live());
            } catch (RuntimeException exception) {
                // The scoreboard line is still worth showing without the goalies.
                log.warn("Live goalie lines for game {} failed", game.path("id").asLong(), exception);
            }
        }
        return new TodayGame(summary(game, List.of(), List.of()), liveState(game));
    }

    // Works on the play-by-play and on a scoreboard line: both carry the game's id, date, state and teams.
    private static GameSummary summary(JsonNode game, List<GoalieLine> awayGoalies, List<GoalieLine> homeGoalies) {
        String state = text(game, "gameState");
        String lastPeriodType = FINISHED.contains(state)
                ? firstText(game.path("gameOutcome"), "lastPeriodType", game.path("periodDescriptor"), "periodType")
                : null;
        return new GameSummary(game.path("id").asLong(), date(game, "gameDate"), state,
                lastPeriodType, side(game.path("awayTeam"), awayGoalies), side(game.path("homeTeam"), homeGoalies));
    }

    private static TeamSide side(JsonNode team, List<GoalieLine> goalies) {
        JsonNode name = team.hasNonNull("commonName") ? team.path("commonName") : team.path("name");
        return new TeamSide(text(team, "abbrev"), text(name, "default"),
                team.hasNonNull("score") ? team.path("score").asInt() : null, goalies);
    }

    private static LiveState liveState(JsonNode game) {
        String state = text(game, "gameState");
        boolean started = state != null && !NOT_STARTED.contains(state);
        JsonNode period = game.path("periodDescriptor");
        JsonNode clock = game.path("clock");
        return new LiveState(state,
                started && period.hasNonNull("number") ? period.path("number").asInt() : null,
                started ? text(period, "periodType") : null,
                started ? text(clock, "timeRemaining") : null,
                started && clock.path("inIntermission").asBoolean(false),
                text(game, "startTimeUTC"));
    }

    /** Before puck drop the NHL lists each team's goalies, not who will start, so none is marked starter. */
    private static List<GoalieLine> teamGoalies(JsonNode team) {
        List<GoalieLine> lines = new ArrayList<>();
        for (JsonNode goalie : team.path("leaders")) {
            lines.add(new GoalieLine(goalie.path("playerId").asLong(), fullName(goalie, goalie.path("name")),
                    text(goalie, "headshot"), false, null, null, null, null, null, null, null));
        }
        return lines;
    }

    /**
     * The goalies who have played: official shots, saves and goals from the box score; xGA and GSAx from the
     * scored shots, scaled like the season figures, and null until one of the goalie's shots is scored. The box
     * score names the starter once the game is final; until then the starter is whoever faced the team's first shot.
     */
    private static List<GoalieLine> playedGoalies(JsonNode boxGoalies, List<ScoredShot> shots, Map<Long, JsonNode> roster,
            double scale) {
        record Played(JsonNode box, long id, int firstShot, int seconds) { }
        List<Played> played = new ArrayList<>();
        for (JsonNode goalie : boxGoalies) {
            long id = goalie.path("playerId").asLong();
            int firstShot = -1;
            for (int i = 0; i < shots.size(); i++) if (shots.get(i).row().goalieId() == id) { firstShot = i; break; }
            Integer seconds = PlayByPlayParser.clockSeconds(text(goalie, "toi"));
            int toi = seconds == null ? 0 : seconds;
            if (id > 0 && (toi > 0 || firstShot >= 0)) played.add(new Played(goalie, id, firstShot, toi));
        }
        // The NHL's starter first when it says; then whoever faced a shot first, then whoever has played longest.
        Comparator<Played> order = Comparator.comparing((Played p) -> !p.box().path("starter").asBoolean(false))
                .thenComparingInt(p -> p.firstShot() < 0 ? Integer.MAX_VALUE : p.firstShot())
                .thenComparing(Comparator.comparingInt(Played::seconds).reversed());
        played.sort(order);

        List<GoalieLine> lines = new ArrayList<>();
        for (int i = 0; i < played.size(); i++) {
            Played goalie = played.get(i);
            JsonNode box = goalie.box();
            double expected = 0;
            int scoredShots = 0, scoredGoals = 0;
            for (ScoredShot shot : shots) {
                if (shot.row().goalieId() != goalie.id() || shot.xg() == null) continue;
                expected += shot.xg() * scale;
                scoredShots++;
                if (shot.row().goal()) scoredGoals++;
            }
            JsonNode spot = roster.get(goalie.id());
            Integer shotsAgainst = integer(box, "shotsAgainst");
            lines.add(new GoalieLine(goalie.id(),
                    spot == null ? text(box.path("name"), "default") : fullName(spot, spot),
                    spot == null ? null : text(spot, "headshot"), i == 0, text(box, "decision"), shotsAgainst,
                    integer(box, "saves"), integer(box, "goalsAgainst"),
                    shotsAgainst == null || shotsAgainst == 0 ? null : box.path("savePctg").asDouble(),
                    scoredShots == 0 ? null : round(expected), scoredShots == 0 ? null : round(expected - scoredGoals)));
        }
        return lines;
    }

    private static Shot shot(ScoredShot scored) {
        NhlShotEventRow row = scored.row();
        return new Shot(row.goalieId(), row.xCoordinate(), row.yCoordinate(), row.attackedNetX(),
                ShotZone.classify(row.xCoordinate(), row.yCoordinate(), row.attackedNetX()),
                (int) Math.round(ShotZone.distance(row.xCoordinate(), row.yCoordinate(), row.attackedNetX())),
                row.goal(), row.shooterName(), row.shotType(), row.period(), row.timeInPeriod(), scored.xg(), row.eventId());
    }

    private static String fullName(JsonNode first, JsonNode fallbackName) {
        String name = (first.path("firstName").path("default").asText("") + " "
                + first.path("lastName").path("default").asText("")).trim();
        return name.isEmpty() ? text(fallbackName, "default") : name;
    }

    private static String firstText(JsonNode node, String field, JsonNode fallback, String fallbackField) {
        String value = text(node, field);
        return value != null ? value : text(fallback, fallbackField);
    }

    private static String text(JsonNode node, String field) {
        return node.hasNonNull(field) ? node.path(field).asText() : null;
    }

    private static LocalDate date(JsonNode node, String field) {
        try {
            return node.hasNonNull(field) ? LocalDate.parse(node.path(field).asText()) : null;
        } catch (java.time.format.DateTimeParseException exception) {
            return null;
        }
    }

    private static Integer integer(JsonNode node, String field) {
        return node.hasNonNull(field) ? node.path(field).asInt() : null;
    }

    private static double round(double value) {
        return Math.round(value * 100) / 100.0;
    }

    private record ScoredShot(NhlShotEventRow row, Double xg) { }

    /**
     * Where a game stands. period and clock are null before puck drop; clock is the time left in the period.
     * startTimeUtc is ISO-8601.
     */
    public record LiveState(String gameState, Integer period, String periodType, String clock, boolean inIntermission,
            String startTimeUtc) { }

    /** The same game and shots a stored game has, plus where it stands. */
    public record LiveGame(GameSummary game, List<Shot> shots, LiveState live) { }

    public record TodayGame(GameSummary game, LiveState live) { }

    public record Today(LocalDate date, List<TodayGame> games) { }
}
