package com.creasevision.api.night;

import java.time.Duration;
import java.time.LocalDate;

import org.springframework.format.annotation.DateTimeFormat;
import org.springframework.http.CacheControl;
import org.springframework.http.ResponseEntity;
import org.springframework.web.bind.annotation.GetMapping;
import org.springframework.web.bind.annotation.PathVariable;
import org.springframework.web.bind.annotation.RequestMapping;
import org.springframework.web.bind.annotation.RequestParam;
import org.springframework.web.bind.annotation.RestController;

import com.creasevision.api.ingestion.NhlImportProperties;

/** Goalie of the Night: one night, the latest finished night, and the season's archive. */
@RestController
@RequestMapping("/api/nights")
public class NightController {
    // A night read from the live feed can still switch to stored numbers; a short lifetime keeps that quick.
    private static final CacheControl BRIEFLY = CacheControl.maxAge(Duration.ofSeconds(15));

    private final NightService nights;
    private final NhlImportProperties properties;

    public NightController(NightService nights, NhlImportProperties properties) {
        this.nights = nights;
        this.properties = properties;
    }

    @GetMapping("/latest")
    public ResponseEntity<NightScorer.Night> latest() {
        return ResponseEntity.ok().cacheControl(BRIEFLY).body(nights.latest());
    }

    @GetMapping("/{date}")
    public ResponseEntity<NightScorer.Night> night(@PathVariable @DateTimeFormat(iso = DateTimeFormat.ISO.DATE) LocalDate date) {
        return ResponseEntity.ok().cacheControl(BRIEFLY).body(nights.night(date));
    }

    /** The season's nights and their winners, newest first; the API's season unless one is given. */
    @GetMapping
    public NightService.Archive season(@RequestParam(required = false) String season) {
        String chosen = season == null ? properties.getSeason() : season;
        if (!chosen.matches("\\d{8}")) throw new IllegalArgumentException("season must look like 20262027.");
        return nights.season(chosen);
    }
}
