package com.creasevision.api.live;

import static org.assertj.core.api.Assertions.assertThat;
import static org.assertj.core.api.Assertions.assertThatThrownBy;
import static org.assertj.core.api.Assertions.within;
import static org.mockito.Mockito.mock;
import static org.mockito.Mockito.never;
import static org.mockito.Mockito.verify;
import static org.mockito.Mockito.when;

import java.io.IOException;
import java.io.InputStream;
import java.util.List;

import org.junit.jupiter.api.BeforeEach;
import org.junit.jupiter.api.Test;

import com.creasevision.api.ingestion.NhlShotEventRow;
import com.creasevision.api.ingestion.PlayByPlayParser;
import com.creasevision.api.service.GameService.GoalieLine;
import com.creasevision.api.service.GameService.Shot;
import com.creasevision.api.service.GsaxService;
import com.creasevision.api.service.NotFoundException;
import com.creasevision.api.xg.XgModel;
import com.creasevision.api.xg.XgShot;
import com.fasterxml.jackson.databind.JsonNode;
import com.fasterxml.jackson.databind.ObjectMapper;
import com.fasterxml.jackson.databind.node.ObjectNode;

/** Fixtures are real NHL responses: LAK at VAN mid-second period, and CBJ at MTL before puck drop. */
class LiveGameServiceTest {
    private static final long LIVE = 2026020625L;
    private static final long UPCOMING = 2026020626L;
    private static final double SCALE = 0.9;

    private final ObjectMapper json = new ObjectMapper();
    private final NhlLiveClient nhl = mock(NhlLiveClient.class);
    private final GsaxService gsax = mock(GsaxService.class);
    private XgModel model;
    private LiveGameService service;

    @BeforeEach
    void setUp() throws IOException {
        model = new XgModel();
        service = new LiveGameService(nhl, model, gsax);
        when(gsax.scale("20262027")).thenReturn(SCALE);
        when(nhl.playByPlay(LIVE)).thenReturn(fixture("live-play-by-play.json"));
        when(nhl.boxscore(LIVE)).thenReturn(fixture("live-boxscore.json"));
        when(nhl.playByPlay(UPCOMING)).thenReturn(fixture("upcoming-play-by-play.json"));
        when(nhl.landing(UPCOMING)).thenReturn(fixture("upcoming-landing.json"));
    }

    @Test
    void scoresEveryLiveShotWithTheModel() throws IOException {
        LiveGameService.LiveGame game = service.game(LIVE);

        JsonNode pbp = fixture("live-play-by-play.json");
        List<NhlShotEventRow> rows = PlayByPlayParser.shotEvents(pbp);
        assertThat(game.shots()).hasSize(rows.size()).isNotEmpty();
        // Every shot in this stretch is one the model scores (no empty nets or penalty shots yet).
        assertThat(game.shots()).extracting(Shot::xg).doesNotContainNull();
        for (int i = 0; i < rows.size(); i++) {
            NhlShotEventRow row = rows.get(i);
            Shot shot = game.shots().get(i);
            assertThat(shot.eventId()).isEqualTo(row.eventId());
            assertThat(shot.xg()).isEqualTo(model.expectedGoals(XgShot.of(row, row.defendingTeam().equals("VAN"))));
        }
    }

    @Test
    void reportsWhereTheGameStands() {
        LiveGameService.LiveGame game = service.game(LIVE);

        assertThat(game.live()).isEqualTo(new LiveGameService.LiveState("LIVE", 2, "REG", "17:14", false,
                "2026-12-29T02:30:00Z"));
        assertThat(game.game().gameState()).isEqualTo("LIVE");
        assertThat(game.game().lastPeriodType()).isNull();
        assertThat(game.game().away().abbreviation()).isEqualTo("LAK");
        assertThat(game.game().away().name()).isEqualTo("Kings");
        assertThat(game.game().away().score()).isEqualTo(1);
        assertThat(game.game().home().score()).isEqualTo(2);
    }

    @Test
    void listsOnlyTheGoaliesWhoHavePlayedWithOfficialTotalsAndScaledExpectedGoals() {
        LiveGameService.LiveGame game = service.game(LIVE);

        // Each team dressed two goalies; the backups haven't played, so they're left out.
        GoalieLine kings = single(game.game().away().goalies());
        assertThat(kings.goalieId()).isEqualTo(8476341L);
        assertThat(kings.name()).isEqualTo("Anton Forsberg");
        assertThat(kings.headshot()).contains("8476341");
        assertThat(kings.starter()).isTrue();
        assertThat(kings.shotsAgainst()).isEqualTo(7);
        assertThat(kings.saves()).isEqualTo(5);
        assertThat(kings.goalsAgainst()).isEqualTo(2);
        GoalieLine canucks = single(game.game().home().goalies());
        assertThat(canucks.goalieId()).isEqualTo(8480947L);
        assertThat(canucks.shotsAgainst()).isEqualTo(canucks.saves() + canucks.goalsAgainst());

        for (GoalieLine goalie : List.of(kings, canucks)) {
            List<Shot> faced = game.shots().stream()
                    .filter(shot -> shot.goalieId().equals(goalie.goalieId()) && shot.xg() != null).toList();
            double expected = faced.stream().mapToDouble(Shot::xg).sum() * SCALE;
            long goals = faced.stream().filter(Shot::goal).count();
            assertThat(goalie.expectedGoalsAgainst()).isCloseTo(expected, within(0.006));
            assertThat(goalie.gsax()).isCloseTo(expected - goals, within(0.006));
        }
    }

    @Test
    void putsTheGoalieWhoFacedTheFirstShotFirstWhenTwoHavePlayed() throws IOException {
        // A relief goalie: the backup has played too, and faced one of the later shots.
        JsonNode pbp = fixture("live-play-by-play.json");
        List<NhlShotEventRow> rows = PlayByPlayParser.shotEvents(pbp);
        NhlShotEventRow lastOnKings = rows.reversed().stream().filter(row -> row.goalieId() == 8476341L).findFirst().orElseThrow();
        for (JsonNode play : pbp.path("plays")) {
            if (play.path("eventId").asInt() == lastOnKings.eventId()) ((ObjectNode) play.path("details")).put("goalieInNetId", 8484857L);
        }
        JsonNode box = fixture("live-boxscore.json");
        ((ObjectNode) box.path("playerByGameStats").path("awayTeam").path("goalies").get(1)).put("toi", "01:30");
        when(nhl.playByPlay(LIVE)).thenReturn(pbp);
        when(nhl.boxscore(LIVE)).thenReturn(box);

        List<GoalieLine> kings = service.game(LIVE).game().away().goalies();

        assertThat(kings).extracting(GoalieLine::goalieId).containsExactly(8476341L, 8484857L);
        assertThat(kings).extracting(GoalieLine::starter).containsExactly(true, false);
        assertThat(kings.get(1).name()).isEqualTo("Carter George");
    }

    @Test
    void listsEachTeamsGoaliesBeforePuckDropWithoutPickingAStarter() {
        LiveGameService.LiveGame game = service.game(UPCOMING);

        assertThat(game.shots()).isEmpty();
        assertThat(game.live().gameState()).isEqualTo("FUT");
        assertThat(game.live().period()).isNull();
        assertThat(game.live().clock()).isNull();
        assertThat(game.live().startTimeUtc()).isNotBlank();
        assertThat(game.game().away().goalies()).extracting(GoalieLine::name).containsExactly("Cam Talbot", "Jet Greaves");
        assertThat(game.game().away().goalies()).noneMatch(GoalieLine::starter);
        assertThat(game.game().away().goalies()).allMatch(goalie -> goalie.shotsAgainst() == null);
        verify(nhl, never()).boxscore(UPCOMING);
    }

    @Test
    void refusesGamesOutsideTheRegularSeason() throws IOException {
        ObjectNode playoff = (ObjectNode) fixture("live-play-by-play.json");
        playoff.put("gameType", 3);
        when(nhl.playByPlay(LIVE)).thenReturn(playoff);

        assertThatThrownBy(() -> service.game(LIVE)).isInstanceOf(NotFoundException.class);
    }

    @Test
    void listsTodaysGamesWithLiveGoalieLinesForTheLiveOne() throws IOException {
        when(nhl.scoreNow()).thenReturn(fixture("score-now.json"));

        LiveGameService.Today today = service.today();

        assertThat(today.date()).hasToString("2026-12-28");
        assertThat(today.games()).hasSize(7);
        LiveGameService.TodayGame live = today.games().stream().filter(g -> g.game().gameId() == LIVE).findFirst().orElseThrow();
        assertThat(live.live().gameState()).isEqualTo("LIVE");
        assertThat(live.game().away().goalies()).extracting(GoalieLine::goalieId).containsExactly(8476341L);
        LiveGameService.TodayGame finished = today.games().getFirst();
        assertThat(finished.game().gameState()).isEqualTo("OFF");
        assertThat(finished.game().lastPeriodType()).isEqualTo("OT");
        assertThat(finished.game().away().name()).isEqualTo("Golden Knights");
        assertThat(finished.game().away().goalies()).isEmpty();
    }

    @Test
    void stillListsALiveGameWhenItsGoalieLinesFail() throws IOException {
        when(nhl.scoreNow()).thenReturn(fixture("score-now.json"));
        when(nhl.boxscore(LIVE)).thenThrow(new NhlUnavailableException("down", null));

        LiveGameService.TodayGame live = service.today().games().stream()
                .filter(g -> g.game().gameId() == LIVE).findFirst().orElseThrow();

        assertThat(live.live().gameState()).isEqualTo("LIVE");
        assertThat(live.game().away().goalies()).isEmpty();
    }

    @Test
    void leavesExpectedGoalsEmptyForAGoalieWhoHasNotFacedAScoredShot() throws IOException {
        // The backup has just come in: on the ice, but no shots yet.
        JsonNode box = fixture("live-boxscore.json");
        ((ObjectNode) box.path("playerByGameStats").path("awayTeam").path("goalies").get(1)).put("toi", "00:40");
        when(nhl.boxscore(LIVE)).thenReturn(box);

        GoalieLine relief = service.game(LIVE).game().away().goalies().get(1);

        assertThat(relief.goalieId()).isEqualTo(8484857L);
        assertThat(relief.expectedGoalsAgainst()).isNull();
        assertThat(relief.gsax()).isNull();
    }

    @Test
    void trustsTheNhlsStarterOnceTheBoxScoreNamesOne() throws IOException {
        // Once a game is final the box score marks the starter, even if the other goalie faced the first shot.
        JsonNode box = fixture("live-boxscore.json");
        ((ObjectNode) box.path("playerByGameStats").path("awayTeam").path("goalies").get(1)).put("toi", "05:00").put("starter", true);
        when(nhl.boxscore(LIVE)).thenReturn(box);

        List<GoalieLine> kings = service.game(LIVE).game().away().goalies();

        assertThat(kings).extracting(GoalieLine::goalieId).containsExactly(8484857L, 8476341L);
        assertThat(kings).extracting(GoalieLine::starter).containsExactly(true, false);
    }

    @Test
    void treatsAGameThatIsOverButNotYetOfficialAsFinishedWithItsGoalies() throws IOException {
        JsonNode board = fixture("score-now.json");
        for (JsonNode game : board.path("games")) if (game.path("id").asLong() == LIVE) ((ObjectNode) game).put("gameState", "OVER");
        ObjectNode pbp = (ObjectNode) fixture("live-play-by-play.json");
        pbp.put("gameState", "OVER");
        when(nhl.scoreNow()).thenReturn(board);
        when(nhl.playByPlay(LIVE)).thenReturn(pbp);

        LiveGameService.TodayGame over = service.today().games().stream()
                .filter(g -> g.game().gameId() == LIVE).findFirst().orElseThrow();

        assertThat(over.game().gameState()).isEqualTo("OVER");
        assertThat(over.game().lastPeriodType()).isEqualTo("REG");
        assertThat(over.game().away().goalies()).isNotEmpty();
    }

    @Test
    void stillListsTheOtherGamesWhenOneScoreboardLineIsMalformed() throws IOException {
        JsonNode board = fixture("score-now.json");
        ((ObjectNode) board.path("games").get(0)).remove("gameDate");
        ((ObjectNode) board.path("games").get(0)).put("gameState", "LIVE");
        when(nhl.scoreNow()).thenReturn(board);
        when(nhl.playByPlay(2026020619L)).thenThrow(new NhlUnavailableException("down", null));

        LiveGameService.Today today = service.today();

        assertThat(today.games()).hasSize(7);
        assertThat(today.games().getFirst().game().gameDate()).isNull();
        assertThat(today.games().getFirst().game().away().abbreviation()).isEqualTo("VGK");
    }

    private static GoalieLine single(List<GoalieLine> goalies) {
        assertThat(goalies).hasSize(1);
        return goalies.getFirst();
    }

    private JsonNode fixture(String name) throws IOException {
        try (InputStream in = getClass().getResourceAsStream("/live/" + name)) {
            return json.readTree(in);
        }
    }
}
