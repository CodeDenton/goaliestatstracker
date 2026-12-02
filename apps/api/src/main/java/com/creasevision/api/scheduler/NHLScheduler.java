package com.creasevision.api.scheduler;

import org.springframework.boot.context.event.ApplicationReadyEvent;
import org.springframework.context.event.EventListener;
import org.springframework.stereotype.Component;

import com.creasevision.api.ingestion.NhlImportProperties;
import com.creasevision.api.ingestion.NhlIngestionService;

// The nightly refresh is triggered by the GitHub Actions workflow, not a timer in here: on Render's
// free tier the server is asleep at night unless something calls it.
@Component
public class NHLScheduler {

    private final NhlIngestionService ingestionService;
    private final NhlImportProperties properties;

    public NHLScheduler(NhlIngestionService ingestionService, NhlImportProperties properties) {
        this.ingestionService = ingestionService;
        this.properties = properties;
    }

    @EventListener(ApplicationReadyEvent.class)
    public void refreshOnStartup() {
        if (properties.isRefreshOnStartup()) {
            ingestionService.refreshCurrentSeason();
        }
    }
}
