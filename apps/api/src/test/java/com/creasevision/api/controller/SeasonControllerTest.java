package com.creasevision.api.controller;

import static org.assertj.core.api.Assertions.assertThat;

import org.junit.jupiter.api.Test;

import com.creasevision.api.ingestion.NhlImportProperties;

class SeasonControllerTest {

    @Test
    void reportsTheSeasonTheApiIsConfiguredFor() {
        NhlImportProperties properties = new NhlImportProperties();
        properties.setSeason("20272028");

        assertThat(new SeasonController(properties).season().season()).isEqualTo("20272028");
    }
}
