package com.creasevision.api.live;

import static org.mockito.Mockito.mock;
import static org.mockito.Mockito.when;
import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.get;
import static org.springframework.test.web.servlet.result.MockMvcResultMatchers.header;
import static org.springframework.test.web.servlet.result.MockMvcResultMatchers.jsonPath;
import static org.springframework.test.web.servlet.result.MockMvcResultMatchers.status;

import java.time.LocalDate;
import java.util.List;

import org.junit.jupiter.api.Test;
import org.springframework.test.web.servlet.MockMvc;
import org.springframework.test.web.servlet.setup.MockMvcBuilders;

import com.creasevision.api.controller.ApiExceptionHandler;
import com.creasevision.api.service.NotFoundException;

class LiveControllerTest {
    private final LiveGameService service = mock(LiveGameService.class);
    private final MockMvc mvc = MockMvcBuilders.standaloneSetup(new LiveController(service))
            .setControllerAdvice(new ApiExceptionHandler()).build();

    @Test
    void servesTodayWithAShortCacheLifetime() throws Exception {
        when(service.today()).thenReturn(new LiveGameService.Today(LocalDate.of(2026, 12, 28), List.of()));

        mvc.perform(get("/api/live/today"))
                .andExpect(status().isOk())
                .andExpect(header().string("Cache-Control", "max-age=15"))
                .andExpect(jsonPath("$.date").value("2026-12-28"));
    }

    @Test
    void answers404ForAGameTheNhlDoesNotHaveOrThatIsNotRegularSeason() throws Exception {
        when(service.game(1L)).thenThrow(new NotFoundException("Game 1 is not a regular-season game."));

        mvc.perform(get("/api/live/games/1")).andExpect(status().isNotFound());
    }

    @Test
    void answers503WhenTheNhlCannotBeReached() throws Exception {
        when(service.game(2026020625L)).thenThrow(new NhlUnavailableException("Could not reach the NHL", null));

        mvc.perform(get("/api/live/games/2026020625"))
                .andExpect(status().isServiceUnavailable())
                .andExpect(jsonPath("$.code").value("nhl_unavailable"));
    }
}
