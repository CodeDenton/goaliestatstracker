package com.creasevision.api.controller;

import org.springframework.web.bind.annotation.GetMapping;
import org.springframework.web.bind.annotation.PathVariable;
import org.springframework.web.bind.annotation.RequestMapping;
import org.springframework.web.bind.annotation.RequestParam;
import org.springframework.web.bind.annotation.RestController;

import com.creasevision.api.ingestion.NhlImportProperties;
import com.creasevision.api.service.GameService;

@RestController
@RequestMapping("/api/games")
public class GameController {
    private final GameService games;
    private final NhlImportProperties properties;

    public GameController(GameService games, NhlImportProperties properties) {
        this.games = games;
        this.properties = properties;
    }

    /** Defaults to the season the nightly refresh imports, so the site never has to know it. */
    @GetMapping
    public GameService.Page games(@RequestParam(required = false) String season,
            @RequestParam(required = false) String team,
            @RequestParam(defaultValue = "0") int page, @RequestParam(defaultValue = "25") int size) {
        return games.games(season == null ? properties.getSeason() : season, team, page, size);
    }

    @GetMapping("/{gameId}")
    public GameService.GameDetail game(@PathVariable Long gameId) {
        return games.game(gameId);
    }
}
