package com.creasevision.api.model;

import java.util.List;

/** Distance bands for a shot, measured to the net the shooting team was attacking. */
public final class ShotZone {
    public static final List<String> CODES = List.of("INNER_SLOT", "SLOT", "PERIMETER");
    private static final int NET_X = 89;

    private ShotZone() { }

    /**
     * Returns the x-coordinate of the net the shooter attacked, or null when the NHL did not say
     * which side the home team defended. Teams switch ends each period, so coordinates alone cannot
     * tell a shot from a team's own end apart from one taken right in front of the other net.
     */
    public static Integer attackedNetX(String homeTeamDefendingSide, boolean shooterIsHome) {
        boolean homeDefendsLeft = "left".equals(homeTeamDefendingSide);
        if (!homeDefendsLeft && !"right".equals(homeTeamDefendingSide)) return null;
        boolean attacksLeftNet = shooterIsHome != homeDefendsLeft;
        return attacksLeftNet ? -NET_X : NET_X;
    }

    /**
     * An unknown attacked net falls back to the nearer net, which is right for any shot taken in the
     * offensive zone. Shots stored with a null attacked net can be counted to see how often that happens.
     */
    public static String classify(int x, int y, Integer attackedNetX) {
        double distance = distance(x, y, attackedNetX);
        return distance <= 20 ? CODES.get(0) : distance <= 40 ? CODES.get(1) : CODES.get(2);
    }

    /** Feet from the shot to the net it was aimed at (the nearer net when that is unknown). */
    public static double distance(int x, int y, Integer attackedNetX) {
        int netX = attackedNetX != null ? attackedNetX : (x >= 0 ? NET_X : -NET_X);
        return Math.hypot(netX - x, y);
    }
}
