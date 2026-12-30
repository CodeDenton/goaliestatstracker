package com.creasevision.api.night;

import java.time.LocalDate;
import java.util.ArrayList;
import java.util.Comparator;
import java.util.List;

import com.creasevision.api.service.GameService.GameDetail;
import com.creasevision.api.service.GameService.GameSummary;
import com.creasevision.api.service.GameService.GoalieLine;
import com.creasevision.api.service.GameService.Shot;
import com.creasevision.api.service.GameService.TeamSide;

/**
 * Picks a night's Goalie of the Night, its rough night and its save of the night from that night's games.
 *
 * The score is in goals and led by GSAx. On top of it: high-danger saves beyond the expected number, a little
 * for a heavy workload, the night's biggest saves, and the result. Each input is kept with its points so the
 * site can show what decided it. New inputs (rebound control and the like) are new entries in {@link #inputs}.
 */
public final class NightScorer {
    // These numbers are explained on the About page (apps/web/components/Methodology.tsx): change them there too.

    /**
     * Fewer shots than this and a goalie can't win while anyone else reached it: a short relief stint shouldn't top a
     * full game. On a night when nobody reaches it, everyone who played is ranked, so every night has a winner.
     */
    static final int MIN_SHOTS_TO_WIN = 20;
    /** The rough night needs fewer, so a goalie pulled early still counts. */
    static final int MIN_SHOTS_FOR_ROUGH_NIGHT = 10;

    static final double HIGH_DANGER_XG = 0.15;
    static final double BIG_SAVE_XG = 0.30;
    static final double POINTS_PER_EXTRA_HIGH_DANGER_SAVE = 0.5;
    static final int WORKLOAD_FROM = 25;
    static final double POINTS_PER_SHOT_OVER = 0.05;
    static final double POINTS_PER_BIG_SAVE = 0.25;
    static final double WIN_POINTS = 0.5;
    static final double SHUTOUT_POINTS = 1.0;

    private NightScorer() { }

    public static Night score(LocalDate date, String source, List<GameDetail> games) {
        List<Pick> scored = new ArrayList<>();
        for (GameDetail detail : games) {
            GameSummary game = detail.game();
            addSide(scored, game, game.away(), game.home(), detail.shots());
            addSide(scored, game, game.home(), game.away(), detail.shots());
        }
        Comparator<Pick> best = Comparator.comparingDouble(Pick::score).reversed()
                .thenComparing(Comparator.comparingDouble(Pick::gsax).reversed());
        List<Pick> ranking = scored.stream()
                .filter(p -> p.shotsAgainst() != null && p.shotsAgainst() >= MIN_SHOTS_TO_WIN)
                .sorted(best)
                .toList();
        if (ranking.isEmpty()) ranking = scored.stream().sorted(best).toList();
        Pick winner = ranking.isEmpty() ? null : ranking.getFirst();
        Pick rough = scored.stream()
                .filter(p -> p.shotsAgainst() != null && p.shotsAgainst() >= MIN_SHOTS_FOR_ROUGH_NIGHT)
                .filter(p -> winner == null || p.goalieId() != winner.goalieId())
                // Only someone who actually let in more than expected: a night where everyone played well has none.
                .filter(p -> p.gsax() < 0)
                .min(Comparator.comparingDouble(Pick::gsax))
                .orElse(null);
        return new Night(date, source, winner, rough, saveOfTheNight(games), ranking,
                games.stream().map(GameDetail::game).toList());
    }

    // Goalies without a GSAx (none of their shots scored) can't be ranked on it, so they're left out.
    private static void addSide(List<Pick> into, GameSummary game, TeamSide team, TeamSide opponent, List<Shot> shots) {
        for (GoalieLine goalie : team.goalies()) {
            if (goalie.gsax() == null) continue;
            List<Shot> faced = shots.stream().filter(s -> goalie.goalieId().equals(s.goalieId())).toList();
            List<RubricItem> rubric = inputs(goalie, team, opponent, faced);
            double score = round(rubric.stream().mapToDouble(RubricItem::points).sum());
            into.add(new Pick(goalie.goalieId(), goalie.name(), goalie.headshot(), team.abbreviation(), game.gameId(),
                    opponent.abbreviation(), goalie.shotsAgainst(), goalie.saves(), goalie.goalsAgainst(), goalie.gsax(),
                    score, rubric));
        }
    }

    static List<RubricItem> inputs(GoalieLine goalie, TeamSide team, TeamSide opponent, List<Shot> faced) {
        // Shots carry the model's raw chance; the goalie's xGA is season-scaled. Scale each shot the same way.
        double raw = faced.stream().filter(s -> s.xg() != null).mapToDouble(Shot::xg).sum();
        double scale = raw > 0 && goalie.expectedGoalsAgainst() != null ? goalie.expectedGoalsAgainst() / raw : 1;

        double expectedHighDangerSaves = 0;
        int highDangerSaves = 0, bigSaves = 0;
        for (Shot shot : faced) {
            if (shot.xg() == null) continue;
            if (shot.xg() >= HIGH_DANGER_XG) {
                expectedHighDangerSaves += 1 - Math.min(1, shot.xg() * scale);
                if (!shot.goal()) highDangerSaves++;
            }
            if (!shot.goal() && shot.xg() >= BIG_SAVE_XG) bigSaves++;
        }
        double extraHighDanger = highDangerSaves - expectedHighDangerSaves;
        int shots = goalie.shotsAgainst() == null ? 0 : goalie.shotsAgainst();

        List<RubricItem> items = new ArrayList<>();
        items.add(new RubricItem("gsax", goalie.gsax(), goalie.gsax()));
        items.add(new RubricItem("highDangerSaves", round(extraHighDanger), round(extraHighDanger * POINTS_PER_EXTRA_HIGH_DANGER_SAVE)));
        items.add(new RubricItem("workload", shots, round(Math.max(0, shots - WORKLOAD_FROM) * POINTS_PER_SHOT_OVER)));
        items.add(new RubricItem("bigSaves", bigSaves, round(bigSaves * POINTS_PER_BIG_SAVE)));
        if (won(goalie, team, opponent)) {
            boolean shutout = team.goalies().size() == 1 && goalie.goalsAgainst() != null && goalie.goalsAgainst() == 0;
            items.add(shutout ? new RubricItem("shutout", 1, SHUTOUT_POINTS) : new RubricItem("win", 1, WIN_POINTS));
        }
        return items;
    }

    // Stored and finished games carry the NHL's decision. Without one, a team's only goalie gets its win.
    private static boolean won(GoalieLine goalie, TeamSide team, TeamSide opponent) {
        if (goalie.decision() != null) return "W".equals(goalie.decision());
        return team.goalies().size() == 1 && team.score() != null && opponent.score() != null && team.score() > opponent.score();
    }

    /** The hardest shot anyone stopped all night: the save with the highest xG. */
    static SaveOfTheNight saveOfTheNight(List<GameDetail> games) {
        SaveOfTheNight best = null;
        for (GameDetail detail : games) {
            for (Shot shot : detail.shots()) {
                if (shot.goal() || shot.xg() == null || best != null && shot.xg() <= best.xg()) continue;
                GameSummary game = detail.game();
                TeamSide team = defending(game, shot.goalieId());
                GoalieLine goalie = team == null ? null
                        : team.goalies().stream().filter(g -> g.goalieId().equals(shot.goalieId())).findFirst().orElse(null);
                best = new SaveOfTheNight(shot.goalieId(), goalie == null ? null : goalie.name(),
                        goalie == null ? null : goalie.headshot(), team == null ? null : team.abbreviation(),
                        shot.shooter(), game.gameId(), shot.eventId(), shot.xg(), shot.period(), shot.timeInPeriod());
            }
        }
        return best;
    }

    private static TeamSide defending(GameSummary game, Long goalieId) {
        for (TeamSide side : List.of(game.away(), game.home())) {
            if (side.goalies().stream().anyMatch(g -> g.goalieId().equals(goalieId))) return side;
        }
        return null;
    }

    private static double round(double value) {
        return Math.round(value * 100) / 100.0;
    }

    /**
     * One input to a goalie's night score: its value (GSAx, extra high-danger saves, shots faced, big saves, or
     * 1 for a win or shutout) and the points it added.
     */
    public record RubricItem(String input, double value, double points) { }

    /** A goalie's night: the official line, GSAx, the night score and what it was made of. */
    public record Pick(long goalieId, String name, String headshot, String team, long gameId, String opponent,
            Integer shotsAgainst, Integer saves, Integer goalsAgainst, double gsax, double score, List<RubricItem> rubric) { }

    public record SaveOfTheNight(Long goalieId, String goalieName, String headshot, String team, String shooter,
            long gameId, Integer eventId, double xg, Integer period, String timeInPeriod) { }

    /**
     * A finished night. source is "stored" once every game is imported, "live" when some were read from the NHL's
     * feed before that, and "unverified" when the NHL couldn't be reached and only the stored games were scored. ranking lists every goalie who could win, best first; winner is its first entry, and is null only
     * when no goalie's shots were scored.
     */
    public record Night(LocalDate date, String source, Pick winner, Pick roughNight, SaveOfTheNight saveOfTheNight,
            List<Pick> ranking, List<GameSummary> games) { }
}
