package com.creasevision.api.service;

import static org.assertj.core.api.Assertions.assertThat;
import static org.mockito.Mockito.when;

import java.util.List;

import org.hibernate.SessionFactory;
import org.hibernate.stat.Statistics;
import org.junit.jupiter.api.AfterEach;
import org.junit.jupiter.api.BeforeEach;
import org.junit.jupiter.api.Test;
import org.springframework.beans.factory.annotation.Autowired;
import org.springframework.boot.test.context.SpringBootTest;
import org.springframework.cache.CacheManager;
import org.springframework.test.context.bean.override.mockito.MockitoBean;

import jakarta.persistence.EntityManagerFactory;

import com.creasevision.api.ingestion.NhlGoalieClient;
import com.creasevision.api.ingestion.SeasonGameImportService;
import com.creasevision.api.model.Goalie;
import com.creasevision.api.model.ShotLocationDetail;
import com.creasevision.api.model.ShotLocationSummary;
import com.creasevision.api.repository.GoalieRepository;

@SpringBootTest(properties = "spring.jpa.properties.hibernate.generate_statistics=true")
class GoalieServiceIntegrationTest {
    @Autowired GoalieService service;
    @Autowired GoalieRepository goalies;
    @Autowired CacheManager caches;
    @Autowired EntityManagerFactory entityManagerFactory;
    @Autowired SeasonGameImportService gameImport;
    @MockitoBean NhlGoalieClient nhl;

    // The goalie list is cached across the whole test context; start every test from the database.
    @BeforeEach void clearCache() { caches.getCache("goalies").clear(); }
    @AfterEach void cleanUp() { goalies.deleteAll(); }

    @Test
    void mapsLazyShotCollectionsWhileOpenInViewIsDisabled() {
        Goalie goalie = new Goalie(); goalie.setId(9001L); goalie.setFirstName("Test"); goalie.setLastName("Goalie"); goalie.setGamesPlayed(12); // listed only once they've played
        ShotLocationSummary summary = new ShotLocationSummary(); summary.setGoalie(goalie); summary.setLocationCode("ALL"); summary.setSaves(20); summary.setGoalsAgainst(2);
        ShotLocationDetail detail = new ShotLocationDetail(); detail.setGoalie(goalie); detail.setArea("SLOT"); detail.setSaves(5);
        goalie.setShotLocationSummary(List.of(summary)); goalie.setShotLocationDetails(List.of(detail));
        goalies.saveAndFlush(goalie);

        assertThat(service.getAllGoalies()).singleElement().satisfies(dto -> {
            assertThat(dto.getShotLocationSummary()).hasSize(1);
            assertThat(dto.getShotLocationDetails()).hasSize(1);
        });
    }

    @Test
    void listsEveryGoalieInAHandfulOfQueriesNotOnePerGoalie() {
        for (long id = 1; id <= 30; id++) goalies.save(goalieWithShots(id));
        goalies.flush();
        Statistics stats = entityManagerFactory.unwrap(SessionFactory.class).getStatistics();
        stats.clear();

        assertThat(service.getAllGoalies()).hasSize(30);

        // One query for the goalies, one batch per collection, plus GSAx: not 1 + 2 per goalie.
        assertThat(stats.getPrepareStatementCount()).isLessThanOrEqualTo(6);
    }

    @Test
    void servesTheGoalieListFromCacheUntilTheNextRefresh() {
        goalies.saveAndFlush(goalieWithShots(1));
        service.getAllGoalies();
        Statistics stats = entityManagerFactory.unwrap(SessionFactory.class).getStatistics();
        stats.clear();

        assertThat(service.getAllGoalies()).hasSize(1);

        assertThat(stats.getPrepareStatementCount()).isZero();
    }

    @Test
    void aStandaloneImportClearsTheCachedGoalieList() {
        goalies.saveAndFlush(goalieWithShots(1));
        assertThat(service.getAllGoalies()).hasSize(1);
        goalies.saveAndFlush(goalieWithShots(2));
        when(nhl.fetchRegularSeasonGameIds("20262027")).thenReturn(List.of());

        gameImport.importSeason("20262027");

        assertThat(service.getAllGoalies()).hasSize(2);
    }

    private static Goalie goalieWithShots(long id) {
        Goalie goalie = new Goalie(); goalie.setId(id); goalie.setFirstName("G"); goalie.setLastName(String.valueOf(id)); goalie.setGamesPlayed(5);
        ShotLocationSummary summary = new ShotLocationSummary(); summary.setGoalie(goalie); summary.setLocationCode("all"); summary.setSaves(20); summary.setGoalsAgainst(2);
        ShotLocationDetail detail = new ShotLocationDetail(); detail.setGoalie(goalie); detail.setArea("Crease"); detail.setSaves(5);
        goalie.setShotLocationSummary(List.of(summary)); goalie.setShotLocationDetails(List.of(detail));
        return goalie;
    }
}
