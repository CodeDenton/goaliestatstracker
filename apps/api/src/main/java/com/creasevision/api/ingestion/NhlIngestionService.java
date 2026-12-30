package com.creasevision.api.ingestion;

import java.time.OffsetDateTime;
import java.time.LocalDate;
import java.util.List;
import java.util.concurrent.atomic.AtomicBoolean;

import org.slf4j.Logger;
import org.slf4j.LoggerFactory;
import org.springframework.cache.Cache;
import org.springframework.cache.CacheManager;
import org.springframework.stereotype.Service;

import com.creasevision.api.model.Goalie;
import com.creasevision.api.repository.GoalieRepository;
import com.creasevision.api.model.ImportRun;
import com.creasevision.api.model.Season;
import com.creasevision.api.repository.ImportRunRepository;
import com.creasevision.api.repository.SeasonRepository;
import com.creasevision.api.xg.XgScoringService;

@Service
public class NhlIngestionService {

    private static final Logger log = LoggerFactory.getLogger(NhlIngestionService.class);

    private final NhlGoalieClient nhlGoalieClient;
    private final GoalieRepository goalieRepository;
    private final NhlImportProperties properties;
    private final ImportRunRepository importRuns;
    private final SeasonRepository seasons;
    private final SeasonImportService seasonImport;
    private final SeasonGameImportService gameImport;
    private final XgScoringService xg;
    private final CacheManager cacheManager;
    private final AtomicBoolean refreshRunning = new AtomicBoolean(false);

    public NhlIngestionService(
            NhlGoalieClient nhlGoalieClient,
            GoalieRepository goalieRepository,
            NhlImportProperties properties,
            ImportRunRepository importRuns,
            SeasonRepository seasons,
            SeasonImportService seasonImport,
            SeasonGameImportService gameImport,
            XgScoringService xg,
            CacheManager cacheManager) {
        this.nhlGoalieClient = nhlGoalieClient;
        this.goalieRepository = goalieRepository;
        this.properties = properties;
        this.importRuns = importRuns;
        this.seasons = seasons;
        this.seasonImport = seasonImport;
        this.gameImport = gameImport;
        this.xg = xg;
        this.cacheManager = cacheManager;
    }

    // Every cached API response is built from the data a refresh rewrites.
    static final List<String> RESPONSE_CACHES = List.of("game-index", "goalie-compare", "goalie-gsax", "gsax-scale", "goalies", "nights", "save-outcome-rates", "season-nights");

    public ImportResult refreshCurrentSeason() {
        if (!refreshRunning.compareAndSet(false, true)) {
            // Turned away without touching the caches: wiping them here would let pages re-cache the running
            // refresh's half-written data every time a caller retries.
            return ImportResult.inProgress(properties.getSeason());
        }
        // Everything after taking the flag, setup included, sits inside this try: a setup failure (a bad season
        // setting, the database down) used to skip the finally and leave every later refresh "already running".
        // The caches are cleared on the way in, so nothing cached before the refresh outlives it, and on the way
        // out however it ended, so nothing cached from half-refreshed data while it ran survives either.
        clearResponseCaches();
        try {
            return refresh();
        } finally {
            refreshRunning.set(false);
            clearResponseCaches();
        }
    }

    private void clearResponseCaches() {
        for (String name : RESPONSE_CACHES) {
            Cache cache = cacheManager.getCache(name);
            if (cache != null) cache.clear();
        }
    }

    private ImportResult refresh() {
        ImportRun run;
        try {
            ensureCurrentSeason();
            run = new ImportRun();
            run.setImportType("CURRENT_SEASON_REFRESH");
            run.setSeasonId(properties.getSeason());
            run.setStartedAt(OffsetDateTime.now());
            run.setStatus("RUNNING");
            run = importRuns.save(run);
        } catch (RuntimeException exception) {
            // No import run exists yet to record this on, so /refresh/latest still shows the previous run.
            log.error("NHL refresh for season {} failed before it started.", properties.getSeason(), exception);
            throw exception;
        }
        try {
            List<Goalie> goalies = nhlGoalieClient.fetchGoalies(
                    properties.getSeason(), properties.getSituation());

            if (goalies.isEmpty()) {
                log.warn("NHL import returned no goalies for season {}; leaving existing data untouched.",
                        properties.getSeason());
                return complete(run, ImportResult.noData(properties.getSeason()));
            }

            goalieRepository.saveAll(goalies);

            SeasonImportService.SeasonImportResult seasonResult = seasonImport.importSeason(properties.getSeason());
            if (!"SUCCEEDED".equals(seasonResult.status())) {
                throw new IllegalStateException("Season-stat refresh failed: " + seasonResult.errorDetail());
            }

            SeasonGameImportService.Result gameResult = gameImport.importSeason(properties.getSeason());
            // New shots are scored as they are imported; this catches stored shots the current model has not
            // scored. It runs before the failed-games check so one bad game never leaves the rest unscored.
            int rescored = xg.scoreUnscoredShots();
            if (rescored > 0) log.info("Scored expected goals for {} stored shots.", rescored);
            if (gameResult.failedGames() > 0) {
                throw new IllegalStateException("Game-detail refresh failed for " + gameResult.failedGames() + " game(s).");
            }

            int recordsWritten = goalies.size() + seasonResult.recordsWritten() + gameResult.goalieLinesWritten();
            log.info("Saved {} goalie profiles, {} season-stat lines, and {} game-stat lines for season {}.",
                    goalies.size(), seasonResult.recordsWritten(), gameResult.goalieLinesWritten(), properties.getSeason());
            return complete(run, ImportResult.success(properties.getSeason(), recordsWritten));
        } catch (RuntimeException exception) {
            log.error("NHL import failed for season {}.", properties.getSeason(), exception);
            return complete(run, ImportResult.failure(properties.getSeason(), exception.getMessage()));
        }
    }

    private ImportResult complete(ImportRun run, ImportResult result) {
        run.setCompletedAt(OffsetDateTime.now());
        run.setRecordsRead(result.recordsWritten());
        run.setRecordsWritten(result.recordsWritten());
        run.setStatus(switch (result.status()) {
            case SUCCESS -> "SUCCEEDED";
            case NO_DATA -> "PARTIAL";
            case FAILED -> "FAILED";
            case IN_PROGRESS -> throw new IllegalArgumentException("An in-progress refresh cannot be completed.");
        });
        run.setErrorDetail(result.detail());
        importRuns.save(run);
        return result;
    }

    private void ensureCurrentSeason() {
        String seasonId = properties.getSeason();
        if (!seasonId.matches("\\d{8}")) {
            throw new IllegalArgumentException("Season must use the NHL format YYYYYYYY.");
        }

        int startYear = Integer.parseInt(seasonId.substring(0, 4));
        int endYear = Integer.parseInt(seasonId.substring(4));
        if (endYear != startYear + 1) {
            throw new IllegalArgumentException("Season years must be consecutive.");
        }
        if (seasons.existsById(seasonId)) {
            return;
        }

        Season season = new Season();
        season.setId(seasonId);
        season.setDisplayName(startYear + "-" + String.format("%02d", endYear % 100));
        season.setStartsOn(LocalDate.of(startYear, 10, 1));
        season.setEndsOn(LocalDate.of(endYear, 6, 30));
        season.setCurrent(true);
        seasons.save(season);
    }

    public record ImportResult(String season, int recordsWritten, Status status, String detail) {

        public static ImportResult success(String season, int recordsWritten) {
            return new ImportResult(season, recordsWritten, Status.SUCCESS, null);
        }

        public static ImportResult noData(String season) {
            return new ImportResult(season, 0, Status.NO_DATA, "The NHL API returned no goalies.");
        }

        public static ImportResult failure(String season, String detail) {
            return new ImportResult(season, 0, Status.FAILED, detail);
        }

        public static ImportResult inProgress(String season) {
            return new ImportResult(season, 0, Status.IN_PROGRESS, "A refresh is already running.");
        }
    }

    public enum Status {
        SUCCESS,
        NO_DATA,
        FAILED,
        IN_PROGRESS
    }
}
