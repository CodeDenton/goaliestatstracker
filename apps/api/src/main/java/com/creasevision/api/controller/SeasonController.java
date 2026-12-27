package com.creasevision.api.controller;

import org.springframework.web.bind.annotation.GetMapping;
import org.springframework.web.bind.annotation.RequestMapping;
import org.springframework.web.bind.annotation.RestController;

import com.creasevision.api.ingestion.NhlImportProperties;

/** The season the API serves (NHL_SEASON), so the web app labels its pages from the same setting. */
@RestController
@RequestMapping("/api/season")
public class SeasonController {
    private final NhlImportProperties properties;

    public SeasonController(NhlImportProperties properties) {
        this.properties = properties;
    }

    @GetMapping
    public CurrentSeason season() {
        return new CurrentSeason(properties.getSeason());
    }

    public record CurrentSeason(String season) {}
}
