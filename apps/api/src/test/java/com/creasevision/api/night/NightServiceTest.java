package com.creasevision.api.night;

import static com.creasevision.api.night.NightFixtures.NIGHT;
import static com.creasevision.api.night.NightFixtures.game;
import static com.creasevision.api.night.NightFixtures.goalie;
import static com.creasevision.api.night.NightFixtures.saves;
import static com.creasevision.api.night.NightFixtures.team;
import static org.assertj.core.api.Assertions.assertThat;
import static org.assertj.core.api.Assertions.assertThatThrownBy;
import static org.mockito.ArgumentMatchers.any;
import static org.mockito.Mockito.mock;
import static org.mockito.Mockito.never;
import static org.mockito.Mockito.times;
import static org.mockito.Mockito.verify;
import static org.mockito.Mockito.when;

import java.time.LocalDate;
import java.util.List;

import org.junit.jupiter.api.Test;
import org.springframework.cache.concurrent.ConcurrentMapCacheManager;

import com.creasevision.api.live.LiveGameService;
import com.creasevision.api.live.NhlLiveClient;
import com.creasevision.api.live.NhlUnavailableException;
import com.creasevision.api.night.NightScorer.Night;
import com.creasevision.api.repository.GameRepository;
import com.creasevision.api.service.GameService;
import com.creasevision.api.service.GameService.GameDetail;
import com.creasevision.api.service.NotFoundException;
import com.fasterxml.jackson.databind.JsonNode;
import com.fasterxml.jackson.databind.ObjectMapper;
import com.fasterxml.jackson.databind.node.ArrayNode;
import com.fasterxml.jackson.databind.node.ObjectNode;

class NightServiceTest {
    private static final ObjectMapper JSON = new ObjectMapper();

    private final NhlLiveClient nhl = mock(NhlLiveClient.class);
    private final GameService games = mock(GameService.class);
    private final GameRepository gameRows = mock(GameRepository.class);
    private final LiveGameService live = mock(LiveGameService.class);
    private final NightService service = new NightService(nhl, games, gameRows, live, new ConcurrentMapCacheManager());

    private final GameDetail first = game(10, team("LAK", 3, goalie(1, "W", 30, 1, 2.5, 1.5)), team("VAN", 1, goalie(2, "L", 25, 3, 1.5, -1.5)),
            NightFixtures.concat(saves(1, 29, 0.08), saves(2, 22, 0.06)));
    private final GameDetail second = game(11, team("EDM", 2, goalie(3, "W", 28, 0, 3.0, 3.0)), team("CGY", 0, goalie(4, "L", 21, 2, 1.0, -1.0)),
            NightFixtures.concat(saves(3, 28, 0.1), saves(4, 19, 0.05)));

    @Test
    void scoresAStoredNightAndKeepsItUntilTheNextImport() {
        when(nhl.score(NIGHT)).thenReturn(board(NIGHT, scheduled("OFF", 10), scheduled("OFF", 11)));
        when(games.gamesOn(NIGHT)).thenReturn(List.of(first, second));
        when(gameRows.existsByIdAndSourceUpdatedAtIsNotNull(any())).thenReturn(true);

        Night night = service.night(NIGHT);
        service.night(NIGHT);

        assertThat(night.source()).isEqualTo("stored");
        assertThat(night.winner().goalieId()).isEqualTo(3L);
        verify(nhl, times(1)).score(NIGHT);
        verify(live, never()).game(any(Long.class));
    }

    @Test
    void readsGamesTheImportDoesntHaveYetFromTheLiveFeedAndDoesntKeepThatNight() {
        when(nhl.score(NIGHT)).thenReturn(board(NIGHT, scheduled("OFF", 10), scheduled("FINAL", 11)));
        when(games.gamesOn(NIGHT)).thenReturn(List.of(first));
        when(gameRows.existsByIdAndSourceUpdatedAtIsNotNull(10L)).thenReturn(true);
        when(live.game(11L)).thenReturn(new LiveGameService.LiveGame(second.game(), second.shots(), null));

        Night night = service.night(NIGHT);
        service.night(NIGHT);

        assertThat(night.source()).isEqualTo("live");
        assertThat(night.games()).extracting(g -> g.gameId()).containsExactly(10L, 11L);
        assertThat(night.winner().goalieId()).isEqualTo(3L);
        verify(nhl, times(2)).score(NIGHT);
    }

    @Test
    void waitsUntilEveryGameHasFinished() {
        // OVER: play has ended but the result isn't official yet.
        when(nhl.score(NIGHT)).thenReturn(board(NIGHT, scheduled("OFF", 10), scheduled("OVER", 11)));

        assertThatThrownBy(() -> service.night(NIGHT)).isInstanceOf(NightInProgressException.class);
    }

    @Test
    void anOffDayOrAPlayoffOnlyDayHasNoNight() {
        ObjectNode playoff = scheduled("OFF", 12);
        playoff.put("gameType", 3);
        when(nhl.score(NIGHT)).thenReturn(board(NIGHT, playoff));

        assertThatThrownBy(() -> service.night(NIGHT)).isInstanceOf(NotFoundException.class);
    }

    @Test
    void fallsBackToStoredGamesWhenTheNhlCantBeReached() {
        when(nhl.score(NIGHT)).thenThrow(new NhlUnavailableException("down", null));
        when(games.gamesOn(NIGHT)).thenReturn(List.of(first, second));

        Night night = service.night(NIGHT);
        assertThat(night.winner().goalieId()).isEqualTo(3L);
        // Nothing says the stored games are all of them, so the night isn't called stored or kept.
        assertThat(night.source()).isEqualTo("unverified");
        service.night(NIGHT);
        verify(nhl, times(2)).score(NIGHT);

        LocalDate nothingStored = NIGHT.plusDays(1);
        when(nhl.score(nothingStored)).thenThrow(new NhlUnavailableException("down", null));
        assertThatThrownBy(() -> service.night(nothingStored)).isInstanceOf(NhlUnavailableException.class);
    }

    @Test
    void ignoresAPostponedGameSoTheNightCanStillFinish() {
        ObjectNode postponed = scheduled("FUT", 12);
        postponed.put("gameScheduleState", "PPD");
        when(nhl.score(NIGHT)).thenReturn(board(NIGHT, scheduled("OFF", 10), scheduled("OFF", 11), postponed));
        when(games.gamesOn(NIGHT)).thenReturn(List.of(first, second));
        when(gameRows.existsByIdAndSourceUpdatedAtIsNotNull(any())).thenReturn(true);

        Night night = service.night(NIGHT);

        assertThat(night.source()).isEqualTo("stored");
        assertThat(night.games()).extracting(g -> g.gameId()).containsExactly(10L, 11L);
    }

    @Test
    void aNightNotPlayedYetIsNotFoundRatherThanInProgress() {
        when(nhl.score(NIGHT)).thenReturn(board(NIGHT, scheduled("FUT", 10), scheduled("PRE", 11)));

        assertThatThrownBy(() -> service.night(NIGHT)).isInstanceOf(NotFoundException.class).hasMessageContaining("haven't been played");
    }

    @Test
    void checksEachScheduledGameIsStoredNotJustTheCount() {
        // A stored game the scoreboard doesn't list, and a scheduled game the import doesn't have yet.
        GameDetail stray = game(99, first.game().away(), first.game().home(), first.shots());
        when(nhl.score(NIGHT)).thenReturn(board(NIGHT, scheduled("OFF", 10), scheduled("OFF", 11)));
        when(games.gamesOn(NIGHT)).thenReturn(List.of(first, stray));
        when(gameRows.existsByIdAndSourceUpdatedAtIsNotNull(any())).thenReturn(true);
        when(live.game(11L)).thenReturn(new LiveGameService.LiveGame(second.game(), second.shots(), null));

        Night night = service.night(NIGHT);

        assertThat(night.source()).isEqualTo("live");
        assertThat(night.games()).extracting(g -> g.gameId()).containsExactly(10L, 11L);
    }

    @Test
    void aFinishedGameTheNhlCantReturnIsTheNhlBeingUnavailable() {
        when(nhl.score(NIGHT)).thenReturn(board(NIGHT, scheduled("OFF", 10)));
        when(live.game(10L)).thenThrow(new NotFoundException("no play-by-play yet"));

        assertThatThrownBy(() -> service.night(NIGHT)).isInstanceOf(NhlUnavailableException.class);
    }

    @Test
    void latestStopsAskingTheNhlOnceItFailsAndUsesStoredNights() {
        LocalDate today = NIGHT.plusDays(2);
        when(nhl.scoreNow()).thenReturn(JSON.createObjectNode().put("currentDate", today.toString()));
        when(nhl.score(any())).thenThrow(new NhlUnavailableException("down", null));
        when(games.gamesOn(NIGHT)).thenReturn(List.of(first, second));

        Night night = service.latest();

        assertThat(night.date()).isEqualTo(NIGHT);
        assertThat(night.source()).isEqualTo("unverified");
        verify(nhl, times(1)).score(any());
    }

    @Test
    void latestTriesTheSameNightFromStoredGamesWhenOneGameCantBeRead() {
        when(nhl.scoreNow()).thenReturn(JSON.createObjectNode().put("currentDate", NIGHT.toString()));
        when(nhl.score(NIGHT)).thenReturn(board(NIGHT, scheduled("OFF", 10), scheduled("OFF", 11)));
        when(games.gamesOn(NIGHT)).thenReturn(List.of(first, second));
        when(gameRows.existsByIdAndSourceUpdatedAtIsNotNull(10L)).thenReturn(true);
        when(live.game(11L)).thenThrow(new NhlUnavailableException("502 from the boxscore", null));

        Night night = service.latest();

        assertThat(night.date()).isEqualTo(NIGHT);
        assertThat(night.source()).isEqualTo("unverified");
    }

    @Test
    void aNightFallsBackToItsStoredGamesWhenOneGameCantBeRead() {
        when(nhl.score(NIGHT)).thenReturn(board(NIGHT, scheduled("OFF", 10), scheduled("OFF", 11)));
        when(games.gamesOn(NIGHT)).thenReturn(List.of(first));
        when(gameRows.existsByIdAndSourceUpdatedAtIsNotNull(10L)).thenReturn(true);
        when(live.game(11L)).thenThrow(new NhlUnavailableException("502 from the boxscore", null));

        Night night = service.night(NIGHT);

        assertThat(night.source()).isEqualTo("unverified");
        assertThat(night.games()).extracting(g -> g.gameId()).containsExactly(10L);
        verify(games, times(1)).gamesOn(NIGHT);
    }

    @Test
    void latestSkipsANightStillBeingPlayedAndAnOffDay() {
        LocalDate today = NIGHT.plusDays(2);
        ObjectNode now = JSON.createObjectNode().put("currentDate", today.toString());
        when(nhl.scoreNow()).thenReturn(now);
        when(nhl.score(today)).thenReturn(board(today, gameOn(today, "LIVE", 20)));
        when(nhl.score(NIGHT.plusDays(1))).thenReturn(board(NIGHT.plusDays(1)));
        when(nhl.score(NIGHT)).thenReturn(board(NIGHT, scheduled("OFF", 10), scheduled("OFF", 11)));
        when(games.gamesOn(NIGHT)).thenReturn(List.of(first, second));
        when(gameRows.existsByIdAndSourceUpdatedAtIsNotNull(any())).thenReturn(true);

        assertThat(service.latest().date()).isEqualTo(NIGHT);
    }

    @Test
    void theArchiveListsEachStoredNightsWinnerNewestFirst() {
        GameDetail earlier = new GameDetail(new GameService.GameSummary(9L, NIGHT.minusDays(1), "OFF", "REG",
                first.game().away(), first.game().home()), first.shots());
        GameDetail undated = new GameDetail(new GameService.GameSummary(8L, null, "OFF", "REG",
                first.game().away(), first.game().home()), first.shots());
        when(games.seasonGames("20262027")).thenReturn(List.of(second, earlier, undated, first));

        NightService.Archive archive = service.season("20262027");

        assertThat(archive.nights()).extracting(NightService.ArchivedNight::date).containsExactly(NIGHT, NIGHT.minusDays(1));
        assertThat(archive.nights()).extracting(n -> n.winner().goalieId()).containsExactly(3L, 1L);
    }

    private static JsonNode board(LocalDate date, ObjectNode... games) {
        ObjectNode board = JSON.createObjectNode().put("currentDate", date.toString());
        ArrayNode list = board.putArray("games");
        for (ObjectNode game : games) list.add(game);
        return board;
    }

    private static ObjectNode scheduled(String state, long id) {
        return gameOn(NIGHT, state, id);
    }

    private static ObjectNode gameOn(LocalDate date, String state, long id) {
        return JSON.createObjectNode().put("id", id).put("gameType", 2).put("gameState", state).put("gameDate", date.toString());
    }
}
