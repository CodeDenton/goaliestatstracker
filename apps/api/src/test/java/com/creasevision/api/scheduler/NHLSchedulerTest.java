package com.creasevision.api.scheduler;

import static org.assertj.core.api.Assertions.assertThatCode;
import static org.mockito.Mockito.mock;
import static org.mockito.Mockito.verify;
import static org.mockito.Mockito.when;

import org.junit.jupiter.api.Test;

import com.creasevision.api.ingestion.NhlImportProperties;
import com.creasevision.api.ingestion.NhlIngestionService;

class NHLSchedulerTest {

    @Test
    void aFailedStartupRefreshDoesNotStopTheApiStarting() {
        NhlIngestionService ingestion = mock(NhlIngestionService.class);
        when(ingestion.refreshCurrentSeason()).thenThrow(new IllegalStateException("database unavailable"));
        NhlImportProperties properties = new NhlImportProperties();
        properties.setRefreshOnStartup(true);

        assertThatCode(new NHLScheduler(ingestion, properties)::refreshOnStartup).doesNotThrowAnyException();
        verify(ingestion).refreshCurrentSeason();
    }
}
