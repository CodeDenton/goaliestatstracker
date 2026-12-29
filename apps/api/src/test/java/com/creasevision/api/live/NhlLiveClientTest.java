package com.creasevision.api.live;

import static org.assertj.core.api.Assertions.assertThat;
import static org.assertj.core.api.Assertions.assertThatThrownBy;
import static org.mockito.ArgumentMatchers.any;
import static org.mockito.Mockito.mock;
import static org.mockito.Mockito.times;
import static org.mockito.Mockito.verify;
import static org.mockito.Mockito.when;

import java.io.IOException;
import java.net.http.HttpClient;
import java.net.http.HttpHeaders;
import java.net.http.HttpResponse;
import java.time.Clock;
import java.time.Duration;
import java.time.Instant;
import java.time.ZoneOffset;
import java.util.List;
import java.util.Map;

import org.junit.jupiter.api.Test;

import com.creasevision.api.service.NotFoundException;
import com.fasterxml.jackson.databind.ObjectMapper;

class NhlLiveClientTest {
    private final HttpClient http = mock(HttpClient.class);
    private final MovableClock clock = new MovableClock();
    private final NhlLiveClient client = new NhlLiveClient(http, new ObjectMapper(), clock);

    @Test
    void asksTheNhlAboutEachGameAtMostOnceEvery15Seconds() throws Exception {
        answer(200, "{\"gameState\":\"LIVE\"}");

        client.playByPlay(1L);
        clock.advance(Duration.ofSeconds(14));
        assertThat(client.playByPlay(1L).path("gameState").asText()).isEqualTo("LIVE");
        verify(http, times(1)).send(any(), any());

        clock.advance(Duration.ofSeconds(1));
        client.playByPlay(1L);
        verify(http, times(2)).send(any(), any());
    }

    @Test
    void keepsEachGameSeparately() throws Exception {
        answer(200, "{}");

        client.playByPlay(1L);
        client.playByPlay(2L);
        client.boxscore(1L);

        verify(http, times(3)).send(any(), any());
    }

    @Test
    void triesAgainRightAwayAfterAFailure() throws Exception {
        answer(503, "{}");
        assertThatThrownBy(() -> client.scoreNow()).isInstanceOf(NhlUnavailableException.class);

        answer(200, "{\"games\":[]}");
        assertThat(client.scoreNow().has("games")).isTrue();
    }

    @Test
    void turnsTheNhlsNotFoundIntoOurs() throws Exception {
        answer(404, "{}");

        assertThatThrownBy(() -> client.playByPlay(9L)).isInstanceOf(NotFoundException.class);
    }

    @Test
    void refusesAnErrorPageThatIsNotJson() throws Exception {
        answer(200, "<html>maintenance</html>", "text/html");

        assertThatThrownBy(() -> client.landing(1L)).isInstanceOf(NhlUnavailableException.class);
    }

    @Test
    void reportsAnUnreachableNhlAsUnavailable() throws Exception {
        when(http.send(any(), any())).thenThrow(new IOException("connection refused"));

        assertThatThrownBy(() -> client.playByPlay(1L)).isInstanceOf(NhlUnavailableException.class);
    }

    private void answer(int status, String body) throws Exception {
        answer(status, body, "application/json");
    }

    @SuppressWarnings("unchecked")
    private void answer(int status, String body, String contentType) throws Exception {
        HttpResponse<String> response = mock(HttpResponse.class);
        when(response.statusCode()).thenReturn(status);
        when(response.body()).thenReturn(body);
        when(response.headers()).thenReturn(HttpHeaders.of(Map.of("content-type", List.of(contentType)), (a, b) -> true));
        when(http.send(any(), any())).thenReturn((HttpResponse<Object>) (HttpResponse<?>) response);
    }

    private static final class MovableClock extends Clock {
        private Instant now = Instant.parse("2026-12-29T03:00:00Z");

        void advance(Duration by) {
            now = now.plus(by);
        }

        @Override
        public Instant instant() {
            return now;
        }

        @Override
        public ZoneOffset getZone() {
            return ZoneOffset.UTC;
        }

        @Override
        public Clock withZone(java.time.ZoneId zone) {
            return this;
        }
    }
}
