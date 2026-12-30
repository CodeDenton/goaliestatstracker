package com.creasevision.api.service;

import static org.assertj.core.api.Assertions.assertThat;

import java.util.List;

import org.junit.jupiter.api.Test;

import com.creasevision.api.repository.SaveRow;
import com.creasevision.api.service.SaveOutcomeRates.Counts;
import com.creasevision.api.service.SaveOutcomeRates.Rates;

class SaveOutcomeRatesTest {
    @Test
    void bucketsByShotTypeDistanceAndStrength() {
        assertThat(SaveOutcomeRates.bucket("wrist", 80, 0, 89, "1551")).isEqualTo("wrist|0-15|EV");
        assertThat(SaveOutcomeRates.bucket("slap", 30, 10, 89, "1451")).isEqualTo("slap|45+|OTHER");
        // A shot at the other net is measured to that net.
        assertThat(SaveOutcomeRates.bucket("snap", -70, 0, -89, "1551")).isEqualTo("snap|15-30|EV");
        assertThat(SaveOutcomeRates.bucket(null, null, null, null, null)).isEqualTo("?|?|OTHER");
    }

    @Test
    void theBucketsAddUpToTheLeague() {
        Rates rates = Rates.of(List.of(
                new SaveRow("wrist", 80, 0, 89, "1551", "REBOUND"),
                new SaveRow("wrist", 82, 3, 89, "1551", "FROZEN"),
                new SaveRow("wrist", 81, -2, 89, "1551", "PLAY_ON"),
                new SaveRow("slap", 30, 10, 89, "1551", "FROZEN"),
                new SaveRow("slap", 32, -8, 89, "1551", "FROZEN")));

        assertThat(rates.league()).isEqualTo(new Counts(5, 1, 3));
        assertThat(rates.buckets().values().stream().mapToLong(Counts::saves).sum()).isEqualTo(5);
        assertThat(rates.forBucket("wrist|0-15|EV").reboundRate()).isEqualTo(1.0 / 3);
        assertThat(rates.forBucket("slap|45+|EV").freezeRate()).isEqualTo(1.0);
        // A kind of shot nobody has saved yet falls back to the league rate.
        assertThat(rates.forBucket("bat|0-15|EV")).isEqualTo(rates.league());
    }
}
