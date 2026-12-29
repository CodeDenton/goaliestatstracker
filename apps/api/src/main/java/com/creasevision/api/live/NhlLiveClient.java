package com.creasevision.api.live;

import java.io.IOException;
import java.net.URI;
import java.net.http.HttpClient;
import java.net.http.HttpRequest;
import java.net.http.HttpResponse;
import java.time.Duration;

import org.springframework.stereotype.Component;

import com.creasevision.api.service.NotFoundException;
import com.fasterxml.jackson.databind.JsonNode;
import com.fasterxml.jackson.databind.ObjectMapper;

/**
 * Reads the NHL's live game data. Unlike the nightly import's client it tries once with short timeouts: a
 * visitor is waiting, and the site's cache asks again within seconds anyway.
 */
@Component
public class NhlLiveClient {
    private static final String BASE = "https://api-web.nhle.com/v1/";

    private final HttpClient http;
    private final ObjectMapper objectMapper;

    public NhlLiveClient() {
        this(HttpClient.newBuilder().connectTimeout(Duration.ofSeconds(5))
                .followRedirects(HttpClient.Redirect.NORMAL).build(), new ObjectMapper());
    }

    NhlLiveClient(HttpClient http, ObjectMapper objectMapper) {
        this.http = http;
        this.objectMapper = objectMapper;
    }

    public JsonNode playByPlay(long gameId) {
        return get("gamecenter/" + gameId + "/play-by-play");
    }

    public JsonNode boxscore(long gameId) {
        return get("gamecenter/" + gameId + "/boxscore");
    }

    public JsonNode landing(long gameId) {
        return get("gamecenter/" + gameId + "/landing");
    }

    /** Today's scoreboard; the NHL decides when "today" rolls over. */
    public JsonNode scoreNow() {
        return get("score/now");
    }

    private JsonNode get(String path) {
        HttpRequest request = HttpRequest.newBuilder().uri(URI.create(BASE + path)).timeout(Duration.ofSeconds(10))
                .header("Accept", "application/json").header("User-Agent", "CreaseVision/1.0").GET().build();
        HttpResponse<String> response;
        try {
            response = http.send(request, HttpResponse.BodyHandlers.ofString());
        } catch (IOException exception) {
            throw new NhlUnavailableException("Could not reach the NHL for " + path, exception);
        } catch (InterruptedException exception) {
            Thread.currentThread().interrupt();
            throw new NhlUnavailableException("Interrupted reading " + path + " from the NHL", exception);
        }
        if (response.statusCode() == 404) throw new NotFoundException("The NHL has no " + path + ".");
        if (response.statusCode() < 200 || response.statusCode() >= 300) {
            throw new NhlUnavailableException("The NHL returned HTTP " + response.statusCode() + " for " + path, null);
        }
        String contentType = response.headers().firstValue("content-type").orElse("");
        if (!contentType.toLowerCase().contains("application/json")) {
            throw new NhlUnavailableException("The NHL returned " + contentType + " for " + path, null);
        }
        try {
            return objectMapper.readTree(response.body());
        } catch (IOException exception) {
            throw new NhlUnavailableException("The NHL returned invalid JSON for " + path, exception);
        }
    }
}
