package com.creasevision.api.live;

import java.time.Duration;

import org.springframework.http.CacheControl;
import org.springframework.http.ResponseEntity;
import org.springframework.web.bind.annotation.GetMapping;
import org.springframework.web.bind.annotation.PathVariable;
import org.springframework.web.bind.annotation.RequestMapping;
import org.springframework.web.bind.annotation.RestController;

/** Upcoming, live and just-finished games, straight from the NHL. Responses may be reused for 15 seconds. */
@RestController
@RequestMapping("/api/live")
public class LiveController {
    // The NHL's own feed updates about every 20 seconds, so anything fresher would show nothing new.
    private static final CacheControl FRESH_FOR_A_MOMENT = CacheControl.maxAge(Duration.ofSeconds(15));

    private final LiveGameService live;

    public LiveController(LiveGameService live) {
        this.live = live;
    }

    @GetMapping("/games/{gameId}")
    public ResponseEntity<LiveGameService.LiveGame> game(@PathVariable long gameId) {
        return ResponseEntity.ok().cacheControl(FRESH_FOR_A_MOMENT).body(live.game(gameId));
    }

    @GetMapping("/today")
    public ResponseEntity<LiveGameService.Today> today() {
        return ResponseEntity.ok().cacheControl(FRESH_FOR_A_MOMENT).body(live.today());
    }
}
