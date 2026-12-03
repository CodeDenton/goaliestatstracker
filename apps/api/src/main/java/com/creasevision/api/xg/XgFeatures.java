package com.creasevision.api.xg;

import java.util.List;
import java.util.Map;
import java.util.Set;

/**
 * The expected-goals features, ported line for line from model/features.py. The trees in
 * xg-model.json were trained on Python's values, so a change here must be made there too;
 * XgModelTest replays shots scored in Python to catch any difference.
 */
public final class XgFeatures {
    /** Bump whenever a feature's formula changes, so every stored shot is rescored. */
    public static final int VERSION = 1;

    public static final List<String> NAMES = List.of(
            "distance", "angle",
            "shot_snap", "shot_slap", "shot_backhand", "shot_tip_in", "shot_deflected", "shot_wrap_around", "shot_other",
            "power_play", "short_handed", "extra_attacker", "overtime",
            "rebound", "rebound_angle_change", "rush",
            "prev_faceoff", "prev_hit", "prev_giveaway", "prev_takeaway",
            "prev_blocked_shot", "prev_missed_shot", "prev_shot_on_goal",
            "prev_same_team", "seconds_since_previous", "movement_speed");

    private static final Map<String, String> SHOT_TYPES = Map.of(
            "snap", "shot_snap", "slap", "shot_slap", "backhand", "shot_backhand", "tip-in", "shot_tip_in",
            "deflected", "shot_deflected", "wrap-around", "shot_wrap_around");
    private static final Map<String, String> PREVIOUS_TYPES = Map.of(
            "faceoff", "prev_faceoff", "hit", "prev_hit", "giveaway", "prev_giveaway", "takeaway", "prev_takeaway",
            "blocked-shot", "prev_blocked_shot", "missed-shot", "prev_missed_shot", "shot-on-goal", "prev_shot_on_goal");
    private static final Set<String> SHOT_EVENTS = Set.of("shot-on-goal", "missed-shot", "blocked-shot");
    private static final int BLUE_LINE_X = 25;
    private static final int NO_PREVIOUS_SECONDS = 120;

    private XgFeatures() {
    }

    /** Feature values in NAMES order, or null for shots the model leaves out (penalty shots, empty nets, unknown net). */
    public static double[] of(XgShot shot) {
        if (!isModelled(shot)) return null;
        double[] f = new double[NAMES.size()];
        int netX = shot.attackedNetX();
        double[] location = location(shot.xCoordinate(), shot.yCoordinate(), netX);
        double signedAngle = location[1];
        double angle = Math.abs(signedAngle);
        Strength strength = strength(shot.situationCode(), shot.shooterIsAway());
        set(f, "distance", location[0]);
        set(f, "angle", angle);
        if (!"wrist".equals(shot.shotType())) {
            set(f, SHOT_TYPES.getOrDefault(shot.shotType() == null ? "" : shot.shotType(), "shot_other"), 1);
        }
        // A pulled goalie's extra attacker is not a power play: compare skaters without it.
        int skaters = strength.shooterSkaters() - (strength.shooterGoalieIn() ? 0 : 1);
        set(f, "power_play", skaters > strength.defenderSkaters() ? 1 : 0);
        set(f, "short_handed", skaters < strength.defenderSkaters() ? 1 : 0);
        set(f, "extra_attacker", strength.shooterGoalieIn() ? 0 : 1);
        set(f, "overtime", shot.period() != null && shot.period() >= 4 ? 1 : 0);

        String previous = shot.previousEventType();
        if (previous == null || shot.secondsSincePrevious() == null) {
            set(f, "seconds_since_previous", NO_PREVIOUS_SECONDS);
            return f;
        }
        int seconds = Math.min(shot.secondsSincePrevious(), NO_PREVIOUS_SECONDS);
        boolean sameTeam = Boolean.TRUE.equals(shot.previousEventSameTeam());
        if (PREVIOUS_TYPES.containsKey(previous)) set(f, PREVIOUS_TYPES.get(previous), 1);
        set(f, "prev_same_team", sameTeam ? 1 : 0);
        set(f, "seconds_since_previous", seconds);

        Integer px = shot.previousXCoordinate();
        Integer py = shot.previousYCoordinate();
        if (px == null || py == null) return f;
        int perSecond = Math.max(seconds, 1);
        set(f, "movement_speed", Math.min(Math.hypot(shot.xCoordinate() - px, shot.yCoordinate() - py) / perSecond, 100.0));
        if (SHOT_EVENTS.contains(previous) && sameTeam && seconds <= 3) {
            set(f, "rebound", 1);
            // Signed, so a rebound across the crease counts the full swing.
            set(f, "rebound_angle_change", Math.abs(signedAngle - location(px, py, netX)[1]) / perSecond);
        }
        if (seconds <= 4 && px * (netX > 0 ? 1 : -1) < BLUE_LINE_X) set(f, "rush", 1);
        return f;
    }

    static boolean isModelled(XgShot shot) {
        if (shot.attackedNetX() == null) return false;
        Strength strength = strength(shot.situationCode(), shot.shooterIsAway());
        if (strength == null) return false;
        boolean defendingGoalieIn = shot.situationCode().charAt(shot.shooterIsAway() ? 3 : 0) == '1';
        return defendingGoalieIn && Math.min(strength.shooterSkaters(), strength.defenderSkaters()) >= 3;
    }

    /** Distance in feet and signed angle in degrees from the net at netX (+89 or -89). */
    private static double[] location(int x, int y, int netX) {
        double inFront = (netX - x) * (netX > 0 ? 1 : -1); // negative behind the goal line
        return new double[] { Math.hypot(inFront, y), Math.toDegrees(Math.atan2(y, inFront)) };
    }

    private record Strength(int shooterSkaters, int defenderSkaters, boolean shooterGoalieIn) {
    }

    // The NHL's four digits: away goalie in net, away skaters, home skaters, home goalie in net.
    private static Strength strength(String code, boolean shooterIsAway) {
        if (code == null || !code.matches("\\d{4}")) return null;
        int awayGoalie = code.charAt(0) - '0', awaySkaters = code.charAt(1) - '0';
        int homeSkaters = code.charAt(2) - '0', homeGoalie = code.charAt(3) - '0';
        return shooterIsAway
                ? new Strength(awaySkaters, homeSkaters, awayGoalie == 1)
                : new Strength(homeSkaters, awaySkaters, homeGoalie == 1);
    }

    private static void set(double[] features, String name, double value) {
        features[NAMES.indexOf(name)] = value;
    }
}
