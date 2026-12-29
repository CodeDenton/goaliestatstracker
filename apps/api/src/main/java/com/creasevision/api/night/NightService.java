package com.creasevision.api.night;

import java.time.LocalDate;
import java.time.ZoneId;
import java.util.ArrayList;
import java.util.Comparator;
import java.util.List;
import java.util.Map;
import java.util.Set;
import java.util.TreeMap;
import java.util.function.Function;
import java.util.stream.Collectors;

import org.slf4j.Logger;
import org.slf4j.LoggerFactory;
import org.springframework.cache.Cache;
import org.springframework.cache.CacheManager;
import org.springframework.cache.annotation.Cacheable;
import org.springframework.stereotype.Service;

import com.creasevision.api.live.LiveGameService;
import com.creasevision.api.live.NhlLiveClient;
import com.creasevision.api.live.NhlUnavailableException;
import com.creasevision.api.night.NightScorer.Night;
import com.creasevision.api.night.NightScorer.Pick;
import com.creasevision.api.repository.GameRepository;
import com.creasevision.api.service.GameService;
import com.creasevision.api.service.GameService.GameDetail;
import com.creasevision.api.service.NotFoundException;
import com.fasterxml.jackson.databind.JsonNode;

/**
 * Goalie of the Night for a date: from the stored games once the nightly import has them all, and from the
 * NHL's live feed as soon as the night's last game ends, before that. A night is the NHL's game date (ET).
 */
@Service
public class NightService {
    private static final Logger log = LoggerFactory.getLogger(NightService.class);
    private static final Set<String> FINISHED = Set.of("FINAL", "OFF");
    private static final Set<String> NOT_STARTED = Set.of("FUT", "PRE");
    private static final int REGULAR_SEASON = 2;
    // How far back "latest" looks for a finished night: covers the All-Star and holiday breaks.
    private static final int LOOK_BACK_DAYS = 14;
    static final String NIGHTS_CACHE = "nights";

    private final NhlLiveClient nhl;
    private final GameService games;
    private final GameRepository gameRows;
    private final LiveGameService live;
    private final CacheManager caches;

    public NightService(NhlLiveClient nhl, GameService games, GameRepository gameRows, LiveGameService live, CacheManager caches) {
        this.nhl = nhl;
        this.games = games;
        this.gameRows = gameRows;
        this.live = live;
        this.caches = caches;
    }

    public Night night(LocalDate date) {
        return night(date, true);
    }

    // askNhl false scores only what's stored: "latest" stops asking once the NHL has failed, so a visitor isn't kept
    // waiting through a timeout for every day it looks back.
    private Night night(LocalDate date, boolean askNhl) {
        Cache cache = caches.getCache(NIGHTS_CACHE);
        Night kept = cache == null ? null : cache.get(date, Night.class);
        if (kept != null) return kept;
        if (!askNhl) return unverified(date, new NotFoundException("No stored games on " + date + "."));

        List<JsonNode> scheduled;
        try {
            scheduled = scheduled(date);
        } catch (NhlUnavailableException exception) {
            return unverified(date, exception);
        }
        if (scheduled.isEmpty()) throw new NotFoundException("There were no regular-season games on " + date + ".");
        if (scheduled.stream().allMatch(game -> NOT_STARTED.contains(game.path("gameState").asText()))) {
            throw new NotFoundException("The games on " + date + " haven't been played yet.");
        }
        if (!scheduled.stream().allMatch(game -> FINISHED.contains(game.path("gameState").asText()))) {
            throw new NightInProgressException("Not every game on " + date + " has finished yet.");
        }

        List<GameDetail> onDate = games.gamesOn(date);
        Map<Long, GameDetail> stored = onDate.stream()
                .filter(detail -> gameRows.existsByIdAndSourceUpdatedAtIsNotNull(detail.game().gameId()))
                .collect(Collectors.toMap(detail -> detail.game().gameId(), Function.identity()));
        List<GameDetail> night = new ArrayList<>();
        try {
            for (JsonNode game : scheduled) {
                long id = game.path("id").asLong();
                GameDetail detail = stored.get(id);
                night.add(detail != null ? detail : fromFeed(id));
            }
        } catch (NhlUnavailableException exception) {
            // One finished game the NHL can't return: the same fallback as a missing schedule.
            return unverified(date, onDate, exception);
        }
        boolean allStored = scheduled.stream().allMatch(game -> stored.containsKey(game.path("id").asLong()));
        Night result = NightScorer.score(date, allStored ? "stored" : "live", night);
        // A stored night won't change until the next import, which clears this cache.
        if (allStored && cache != null) cache.put(date, result);
        return result;
    }

    /** The most recent night whose games have all finished. */
    public Night latest() {
        LocalDate nhlToday = nhlToday();
        boolean askNhl = nhlToday != null;
        LocalDate day = askNhl ? nhlToday : LocalDate.now(ZoneId.of("America/New_York"));
        for (int i = 0; i < LOOK_BACK_DAYS; i++, day = day.minusDays(1)) {
            try {
                return night(day, askNhl);
            } catch (NhlUnavailableException down) {
                // night() already tried this night's stored games; nothing was there.
                askNhl = false;
            } catch (NotFoundException | NightInProgressException skipped) {
                // An off day, or a night still being played: try the one before.
            }
        }
        throw new NotFoundException("No finished night in the last " + LOOK_BACK_DAYS + " days.");
    }

    /** Every stored night of the season with its Goalie of the Night, newest first. Cleared on refresh. */
    // sync: right after a refresh clears it, one request loads the season and the rest wait for it.
    @Cacheable(cacheNames = "season-nights", sync = true)
    public Archive season(String season) {
        Map<LocalDate, List<GameDetail>> byDate = new TreeMap<>(Comparator.reverseOrder());
        for (GameDetail detail : games.seasonGames(season)) {
            if (detail.game().gameDate() == null) continue;
            byDate.computeIfAbsent(detail.game().gameDate(), d -> new ArrayList<>()).add(detail);
        }
        List<ArchivedNight> nights = new ArrayList<>();
        byDate.forEach((date, list) -> {
            Pick winner = NightScorer.score(date, "stored", list).winner();
            if (winner != null) nights.add(new ArchivedNight(date, winner));
        });
        return new Archive(season, nights);
    }

    // Without the NHL's schedule, the games already stored for the night are still worth showing, but nothing says
    // they're all of them, so the night is labelled "unverified" and not kept.
    private Night unverified(LocalDate date, RuntimeException ifNothingStored) {
        return unverified(date, games.gamesOn(date), ifNothingStored);
    }

    private static Night unverified(LocalDate date, List<GameDetail> stored, RuntimeException ifNothingStored) {
        if (stored.isEmpty()) throw ifNothingStored;
        return NightScorer.score(date, "unverified", stored);
    }

    // A finished game the NHL can't return is the NHL being unavailable, not a night without games.
    private GameDetail fromFeed(long gameId) {
        try {
            LiveGameService.LiveGame game = live.game(gameId);
            return new GameDetail(game.game(), game.shots());
        } catch (NotFoundException missing) {
            throw new NhlUnavailableException("The NHL has no data for finished game " + gameId + " yet.", missing);
        }
    }

    // Postponed, cancelled and suspended games stay on their original date's scoreboard and never finish.
    private List<JsonNode> scheduled(LocalDate date) {
        List<JsonNode> list = new ArrayList<>();
        for (JsonNode game : nhl.score(date).path("games")) {
            if (game.path("gameType").asInt() == REGULAR_SEASON && date.toString().equals(game.path("gameDate").asText())
                    && "OK".equals(game.path("gameScheduleState").asText("OK"))) {
                list.add(game);
            }
        }
        return list;
    }

    // The NHL's "today", which rolls over at its own time; null if the NHL can't be reached.
    private LocalDate nhlToday() {
        try {
            return LocalDate.parse(nhl.scoreNow().path("currentDate").asText());
        } catch (RuntimeException exception) {
            log.warn("Couldn't read the NHL's current date; looking back from Eastern time", exception);
            return null;
        }
    }

    public record ArchivedNight(LocalDate date, Pick winner) { }

    public record Archive(String season, List<ArchivedNight> nights) { }
}
