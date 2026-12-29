package com.creasevision.api.night;

import java.time.LocalDate;
import java.util.ArrayList;
import java.util.List;

import com.creasevision.api.service.GameService.GameDetail;
import com.creasevision.api.service.GameService.GameSummary;
import com.creasevision.api.service.GameService.GoalieLine;
import com.creasevision.api.service.GameService.Shot;
import com.creasevision.api.service.GameService.TeamSide;

/** Builders for night tests: games, goalie lines and shots with just the fields scoring reads. */
final class NightFixtures {
    static final LocalDate NIGHT = LocalDate.of(2026, 12, 28);

    private NightFixtures() { }

    static GoalieLine goalie(long id, String decision, int shots, int goals, Double xga, Double gsax) {
        return new GoalieLine(id, "Goalie " + id, "https://example.test/" + id + ".png", true, decision, shots,
                shots - goals, goals, shots == 0 ? null : (double) (shots - goals) / shots, xga, gsax);
    }

    static TeamSide team(String abbreviation, int score, GoalieLine... goalies) {
        return new TeamSide(abbreviation, abbreviation + " name", score, List.of(goalies));
    }

    static Shot shot(long goalieId, double xg, boolean goal) {
        return new Shot(goalieId, 80, 0, 89, "SLOT", 10, goal, "Shooter", "wrist", 1, "05:00", xg, null);
    }

    static Shot shot(long goalieId, double xg, boolean goal, int eventId) {
        return new Shot(goalieId, 80, 0, 89, "SLOT", 10, goal, "Shooter " + eventId, "wrist", 2, "08:14", xg, eventId);
    }

    /** `count` routine saves of `xg` each on this goalie. */
    static List<Shot> saves(long goalieId, int count, double xg) {
        List<Shot> list = new ArrayList<>();
        for (int i = 0; i < count; i++) list.add(shot(goalieId, xg, false));
        return list;
    }

    static GameDetail game(long id, TeamSide away, TeamSide home, List<Shot> shots) {
        return new GameDetail(new GameSummary(id, NIGHT, "OFF", "REG", away, home), shots);
    }

    @SafeVarargs
    static List<Shot> concat(List<Shot>... lists) {
        List<Shot> all = new ArrayList<>();
        for (List<Shot> list : lists) all.addAll(list);
        return all;
    }
}
