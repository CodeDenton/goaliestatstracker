package com.creasevision.api.ingestion;

public record NhlShotEventRow(
        long gameId,
        String seasonId,
        int eventId,
        long goalieId,
        String defendingTeam,
        int xCoordinate,
        int yCoordinate,
        boolean goal,
        Integer attackedNetX,
        Long shooterId,
        String shooterName,
        String shotType,
        Integer period,
        String timeInPeriod,
        String situationCode,
        PreviousPlay previousPlay,
        AfterSave afterSave) {

    /**
     * What happened right after a save; null for a goal. REBOUND: the shooting team tried again within
     * {@link PlayByPlayParser#REBOUND_SECONDS} seconds (onNet and goal say how far it got). FROZEN: the goalie
     * held on and play stopped. PLAY_ON: anything else.
     */
    public record AfterSave(String result, boolean reboundOnNet, boolean reboundGoal) {
        public static final String REBOUND = "REBOUND";
        public static final String FROZEN = "FROZEN";
        public static final String PLAY_ON = "PLAY_ON";
    }

    /** The play just before a shot in the same period; null for a period's first play. */
    public record PreviousPlay(String type, Boolean sameTeam, Integer xCoordinate, Integer yCoordinate, int secondsBefore) {
    }
}
