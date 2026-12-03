package com.creasevision.api.service;

import static org.assertj.core.api.Assertions.assertThat;
import static org.mockito.Mockito.mock;
import static org.mockito.Mockito.when;

import java.util.List;
import java.util.Map;

import org.junit.jupiter.api.Test;

import com.creasevision.api.dto.GoalieDTO;
import com.creasevision.api.ingestion.NhlImportProperties;
import com.creasevision.api.model.Goalie;
import com.creasevision.api.repository.GoalieRepository;

class GoalieServiceTest {
    private final GoalieRepository goalies = mock(GoalieRepository.class);
    private final GsaxService gsax = mock(GsaxService.class);
    private final GoalieService service = new GoalieService(goalies, gsax, new NhlImportProperties());

    @Test
    void listsOnlyGoaliesWhoHavePlayed() {
        Goalie starter = goalie(1L, 20);
        Goalie notInSeasonStatsYet = goalie(2L, null);
        Goalie dressedBackup = goalie(3L, null);
        Goalie zeroGames = goalie(4L, 0);
        when(goalies.findAll()).thenReturn(List.of(starter, notInSeasonStatsYet, dressedBackup, zeroGames));
        when(gsax.season(new NhlImportProperties().getSeason())).thenReturn(
                Map.of(2L, new GsaxService.GoalieGsax(20, 1.2, 1, 0.2, 0.2, List.of())));

        assertThat(service.getAllGoalies()).extracting(dto -> dto.getPlayer().getId()).containsExactly(1L, 2L);
    }

    private static Goalie goalie(long id, Integer gamesPlayed) {
        Goalie goalie = new Goalie();
        goalie.setId(id);
        goalie.setGamesPlayed(gamesPlayed);
        goalie.setShotLocationSummary(List.of());
        goalie.setShotLocationDetails(List.of());
        return goalie;
    }
}
