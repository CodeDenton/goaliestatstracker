package com.creasevision.api.night;

import java.time.Duration;
import java.time.LocalDate;
import java.time.Year;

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
        if (!isSeason(chosen)) throw new IllegalArgumentException("season must be a real season, like 20262027.");
        return nights.season(chosen);
    }

    // Each season asked for is cached until the next refresh, so only real ones are accepted: the first NHL season
    // through next season, with the second year following the first. That keeps the cache to about a hundred entries.
    static boolean isSeason(String season) {
        if (!season.matches("\\d{8}")) return false;
        int start = Integer.parseInt(season.substring(0, 4));
        int end = Integer.parseInt(season.substring(4));
        return end == start + 1 && start >= 1917 && start <= Year.now().getValue();
    }
}
