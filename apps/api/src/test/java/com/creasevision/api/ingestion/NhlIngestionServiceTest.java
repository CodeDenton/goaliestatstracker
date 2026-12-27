package com.creasevision.api.ingestion;

import static org.assertj.core.api.Assertions.assertThat;
import static org.assertj.core.api.Assertions.assertThatThrownBy;
import static org.mockito.ArgumentMatchers.any;
import static org.mockito.Mockito.lenient;
import static org.mockito.Mockito.never;
import static org.mockito.Mockito.times;
import static org.mockito.Mockito.verify;
import static org.mockito.Mockito.when;

import java.util.List;
import java.util.concurrent.CompletableFuture;
import java.util.concurrent.CountDownLatch;
import java.util.concurrent.TimeUnit;

import org.junit.jupiter.api.BeforeEach;
import org.junit.jupiter.api.Test;
import org.junit.jupiter.api.extension.ExtendWith;
import org.mockito.Mock;
import org.mockito.ArgumentCaptor;
import org.mockito.junit.jupiter.MockitoExtension;
import org.springframework.cache.concurrent.ConcurrentMapCacheManager;

import com.creasevision.api.model.Goalie;
import com.creasevision.api.repository.GoalieRepository;
import com.creasevision.api.repository.ImportRunRepository;
import com.creasevision.api.repository.SeasonRepository;

@ExtendWith(MockitoExtension.class)
class NhlIngestionServiceTest {

    @Mock
    private NhlGoalieClient nhlGoalieClient;

    @Mock
    private GoalieRepository goalieRepository;
    @Mock private ImportRunRepository importRuns;
    @Mock private SeasonRepository seasons;
    @Mock private SeasonImportService seasonImport;
    @Mock private SeasonGameImportService gameImport;
    @Mock private com.creasevision.api.xg.XgScoringService xg;

    private NhlIngestionService service;
    private final ConcurrentMapCacheManager caches =
            new ConcurrentMapCacheManager(NhlIngestionService.RESPONSE_CACHES.toArray(String[]::new));

    @BeforeEach
    void setUp() {
        NhlImportProperties properties = new NhlImportProperties();
        properties.setSeason("20262027");
        properties.setSituation("2");
        lenient().when(importRuns.save(any())).thenAnswer(invocation -> invocation.getArgument(0));
        service = new NhlIngestionService(nhlGoalieClient, goalieRepository, properties, importRuns, seasons, seasonImport, gameImport, xg, caches);
    }

    @Test
    void savesGoaliesReturnedByTheNhlClient() {
        List<Goalie> goalies = List.of(goalie(1L), goalie(2L));
        when(nhlGoalieClient.fetchGoalies("20262027", "2")).thenReturn(goalies);
        stubSuccessfulDetailImports();

        NhlIngestionService.ImportResult result = service.refreshCurrentSeason();

        assertThat(result.status()).isEqualTo(NhlIngestionService.Status.SUCCESS);
        assertThat(result.recordsWritten()).isEqualTo(6);
        verify(goalieRepository).saveAll(goalies);
        verify(seasonImport).importSeason("20262027");
        verify(gameImport).importSeason("20262027");
    }

    @Test
    void preservesExistingDatabaseDataWhenNhlReturnsNoGoalies() {
        when(nhlGoalieClient.fetchGoalies("20262027", "2")).thenReturn(List.of());

        NhlIngestionService.ImportResult result = service.refreshCurrentSeason();

        assertThat(result.status()).isEqualTo(NhlIngestionService.Status.NO_DATA);
        verify(goalieRepository, never()).saveAll(org.mockito.ArgumentMatchers.anyIterable());
        ArgumentCaptor<com.creasevision.api.model.ImportRun> run =
                ArgumentCaptor.forClass(com.creasevision.api.model.ImportRun.class);
        verify(importRuns, times(2)).save(run.capture());
        assertThat(run.getAllValues().getLast().getStatus()).isEqualTo("PARTIAL");
    }

    @Test
    void reportsFailureWithoutWritingWhenTheClientFails() {
        when(nhlGoalieClient.fetchGoalies("20262027", "2"))
                .thenThrow(new IllegalStateException("NHL is unavailable"));

        NhlIngestionService.ImportResult result = service.refreshCurrentSeason();

        assertThat(result.status()).isEqualTo(NhlIngestionService.Status.FAILED);
        assertThat(result.detail()).isEqualTo("NHL is unavailable");
        verify(goalieRepository, never()).saveAll(org.mockito.ArgumentMatchers.anyIterable());
        ArgumentCaptor<com.creasevision.api.model.ImportRun> run =
                ArgumentCaptor.forClass(com.creasevision.api.model.ImportRun.class);
        verify(importRuns, times(2)).save(run.capture());
        assertThat(run.getAllValues().getLast().getStatus()).isEqualTo("FAILED");
    }

    @Test
    void refusesAnOverlappingRefreshWhileTheFirstRefreshIsRunning() throws Exception {
        CountDownLatch clientStarted = new CountDownLatch(1);
        CountDownLatch releaseClient = new CountDownLatch(1);
        when(nhlGoalieClient.fetchGoalies("20262027", "2")).thenAnswer(invocation -> {
            clientStarted.countDown();
            assertThat(releaseClient.await(5, TimeUnit.SECONDS)).isTrue();
            return List.of(goalie(1L));
        });
        stubSuccessfulDetailImports();

        CompletableFuture<NhlIngestionService.ImportResult> first =
                CompletableFuture.supplyAsync(service::refreshCurrentSeason);
        assertThat(clientStarted.await(5, TimeUnit.SECONDS)).isTrue();

        NhlIngestionService.ImportResult second = service.refreshCurrentSeason();

        assertThat(second.status()).isEqualTo(NhlIngestionService.Status.IN_PROGRESS);
        verify(goalieRepository, never()).saveAll(org.mockito.ArgumentMatchers.anyIterable());

        releaseClient.countDown();
        assertThat(first.get(5, TimeUnit.SECONDS).status()).isEqualTo(NhlIngestionService.Status.SUCCESS);
    }

    @Test
    void aRefreshThatFailsCheckingTheSeasonDoesNotBlockTheNextOne() {
        when(seasons.existsById("20262027"))
                .thenThrow(new IllegalStateException("database unavailable"))
                .thenReturn(true);
        when(nhlGoalieClient.fetchGoalies("20262027", "2")).thenReturn(List.of(goalie(1L)));
        stubSuccessfulDetailImports();

        assertThatThrownBy(service::refreshCurrentSeason).hasMessage("database unavailable");

        assertThat(service.refreshCurrentSeason().status()).isEqualTo(NhlIngestionService.Status.SUCCESS);
    }

    @Test
    void aRefreshThatFailsRecordingItsStartDoesNotBlockTheNextOne() {
        when(seasons.existsById("20262027")).thenReturn(true);
        when(importRuns.save(any()))
                .thenThrow(new IllegalStateException("database unavailable"))
                .thenAnswer(invocation -> invocation.getArgument(0));
        when(nhlGoalieClient.fetchGoalies("20262027", "2")).thenReturn(List.of(goalie(1L)));
        stubSuccessfulDetailImports();

        assertThatThrownBy(service::refreshCurrentSeason).hasMessage("database unavailable");

        assertThat(service.refreshCurrentSeason().status()).isEqualTo(NhlIngestionService.Status.SUCCESS);
    }

    @Test
    void clearsCachedResponsesEvenWhenTheRefreshThrows() {
        // A page cached while the refresh is running, from half-written data.
        when(seasons.existsById("20262027")).thenAnswer(invocation -> {
            caches.getCache("goalies").put("all", "half-refreshed");
            throw new IllegalStateException("database unavailable");
        });

        assertThatThrownBy(service::refreshCurrentSeason).hasMessage("database unavailable");

        assertThat(caches.getCache("goalies").get("all")).isNull();
    }

    @Test
    void aRefreshTurnedAwayAsAlreadyRunningLeavesTheCachesAlone() throws Exception {
        CountDownLatch clientStarted = new CountDownLatch(1);
        CountDownLatch releaseClient = new CountDownLatch(1);
        when(nhlGoalieClient.fetchGoalies("20262027", "2")).thenAnswer(invocation -> {
            clientStarted.countDown();
            assertThat(releaseClient.await(5, TimeUnit.SECONDS)).isTrue();
            return List.of(goalie(1L));
        });
        stubSuccessfulDetailImports();

        CompletableFuture<NhlIngestionService.ImportResult> first =
                CompletableFuture.supplyAsync(service::refreshCurrentSeason);
        assertThat(clientStarted.await(5, TimeUnit.SECONDS)).isTrue();
        caches.getCache("game-index").put("page-0", "cached");

        assertThat(service.refreshCurrentSeason().status()).isEqualTo(NhlIngestionService.Status.IN_PROGRESS);
        assertThat(caches.getCache("game-index").get("page-0")).isNotNull();

        releaseClient.countDown();
        assertThat(first.get(5, TimeUnit.SECONDS).status()).isEqualTo(NhlIngestionService.Status.SUCCESS);
        assertThat(caches.getCache("game-index").get("page-0")).isNull();
    }

    private Goalie goalie(long id) {
        Goalie goalie = new Goalie();
        goalie.setId(id);
        return goalie;
    }

    private void stubSuccessfulDetailImports() {
        when(seasonImport.importSeason("20262027"))
                .thenReturn(new SeasonImportService.SeasonImportResult("20262027", "SUCCEEDED", 2, 2, null));
        when(gameImport.importSeason("20262027"))
                .thenReturn(new SeasonGameImportService.Result("20262027", 1, 2, 0));
    }
}
