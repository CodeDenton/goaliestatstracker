package com.creasevision.api.config;

import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.options;
import static org.springframework.test.web.servlet.result.MockMvcResultMatchers.header;
import static org.springframework.test.web.servlet.result.MockMvcResultMatchers.status;

import org.junit.jupiter.api.BeforeEach;
import org.junit.jupiter.api.Test;
import org.springframework.beans.factory.annotation.Autowired;
import org.springframework.boot.test.context.SpringBootTest;
import org.springframework.test.web.servlet.MockMvc;
import org.springframework.test.web.servlet.setup.MockMvcBuilders;
import org.springframework.web.context.WebApplicationContext;

@SpringBootTest
class CorsConfigTest {
    private static final String PRODUCTION = "https://goaliestatstracker.vercel.app";

    @Autowired WebApplicationContext context;
    private MockMvc mvc;

    @BeforeEach
    void setUp() {
        mvc = MockMvcBuilders.webAppContextSetup(context).build();
    }

    @Test
    void allowsTheProductionSiteToReadGoalieDetailEndpoints() throws Exception {
        for (String path : new String[] {"/api/goalies/31/shot-map", "/api/goalies/31/games", "/api/leaderboard"}) {
            mvc.perform(options(path)
                    .header("Origin", PRODUCTION)
                    .header("Access-Control-Request-Method", "GET"))
                .andExpect(status().isOk())
                .andExpect(header().string("Access-Control-Allow-Origin", PRODUCTION));
        }
    }

    @Test
    void rejectsUnknownOrigins() throws Exception {
        mvc.perform(options("/api/goalies/31/shot-map")
                .header("Origin", "https://example.com")
                .header("Access-Control-Request-Method", "GET"))
            .andExpect(status().isForbidden());
    }

    @Test
    void neverLetsABrowserTriggerTheInternalRefresh() throws Exception {
        mvc.perform(options("/api/internal/refresh")
                .header("Origin", PRODUCTION)
                .header("Access-Control-Request-Method", "POST"))
            .andExpect(status().isForbidden());
    }
}
