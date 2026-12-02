package com.creasevision.api.controller;

import org.springframework.web.bind.annotation.GetMapping;
import org.springframework.web.bind.annotation.PathVariable;
import org.springframework.web.bind.annotation.RequestMapping;
import org.springframework.web.bind.annotation.RequestParam;
import org.springframework.web.bind.annotation.RestController;

import com.creasevision.api.service.GameService;

@RestController
@RequestMapping("/api/games")
public class GameController {
    private final GameService games;

    public GameController(GameService games) {
        this.games = games;
    }

    @GetMapping
    public GameService.Page games(@RequestParam String season, @RequestParam(required = false) String team,
            @RequestParam(defaultValue = "0") int page, @RequestParam(defaultValue = "25") int size) {
        return games.games(season, team, page, size);
    }

    @GetMapping("/{gameId}")
    public GameService.GameDetail game(@PathVariable Long gameId) {
        return games.game(gameId);
    }
}
