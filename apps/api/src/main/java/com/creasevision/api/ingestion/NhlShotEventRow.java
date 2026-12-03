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
        String shooterName,
        String shotType,
        Integer period,
        String timeInPeriod,
        ShotContext context) {

    /** Expected-goals inputs. The previous-event fields are null for the first play of a period. */
    public record ShotContext(
            Long shooterId,
            String situationCode,
            String previousEventType,
            Boolean previousEventSameTeam,
            Integer previousXCoordinate,
            Integer previousYCoordinate,
            Integer secondsSincePrevious) {
        public static final ShotContext NONE = new ShotContext(null, null, null, null, null, null, null);
    }
}
