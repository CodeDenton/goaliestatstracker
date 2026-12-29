package com.creasevision.api.night;

import static com.creasevision.api.night.NightFixtures.NIGHT;
import static org.mockito.Mockito.mock;
import static org.mockito.Mockito.when;
import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.get;
import static org.springframework.test.web.servlet.result.MockMvcResultMatchers.header;
import static org.springframework.test.web.servlet.result.MockMvcResultMatchers.jsonPath;
import static org.springframework.test.web.servlet.result.MockMvcResultMatchers.status;

import java.util.List;

import org.junit.jupiter.api.Test;
import org.springframework.test.web.servlet.MockMvc;
import org.springframework.test.web.servlet.setup.MockMvcBuilders;

import com.creasevision.api.controller.ApiExceptionHandler;
import com.creasevision.api.ingestion.NhlImportProperties;

class NightControllerTest {
    private final NightService nights = mock(NightService.class);
    private final NhlImportProperties properties = new NhlImportProperties();
    private final MockMvc mvc = MockMvcBuilders.standaloneSetup(new NightController(nights, properties))
            .setControllerAdvice(new ApiExceptionHandler()).build();

    @Test
    void servesTheLatestNightBriefly() throws Exception {
        when(nights.latest()).thenReturn(new NightScorer.Night(NIGHT, "live", null, null, null, List.of(), List.of()));

        mvc.perform(get("/api/nights/latest"))
                .andExpect(status().isOk())
                .andExpect(header().string("Cache-Control", "max-age=15"))
                .andExpect(jsonPath("$.source").value("live"));
    }

    @Test
    void saysWhenANightIsStillBeingPlayed() throws Exception {
        when(nights.night(NIGHT)).thenThrow(new NightInProgressException("not yet"));

        mvc.perform(get("/api/nights/2026-12-28"))
                .andExpect(status().isConflict())
                .andExpect(jsonPath("$.code").value("night_in_progress"));
    }

    @Test
    void rejectsABadDateOrSeason() throws Exception {
        mvc.perform(get("/api/nights/yesterday")).andExpect(status().isBadRequest());
        mvc.perform(get("/api/nights").param("season", "2026")).andExpect(status().isBadRequest());
        // Eight digits that aren't a season: each would otherwise be cached until the next refresh.
        mvc.perform(get("/api/nights").param("season", "20262028")).andExpect(status().isBadRequest());
        mvc.perform(get("/api/nights").param("season", "00000001")).andExpect(status().isBadRequest());
        mvc.perform(get("/api/nights").param("season", "30003001")).andExpect(status().isBadRequest());
    }

    @Test
    void theArchiveDefaultsToTheApisSeason() throws Exception {
        when(nights.season(properties.getSeason())).thenReturn(new NightService.Archive(properties.getSeason(), List.of()));

        mvc.perform(get("/api/nights"))
                .andExpect(status().isOk())
                .andExpect(jsonPath("$.season").value(properties.getSeason()));
    }
}
