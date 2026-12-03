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
        PreviousPlay previousPlay) {

    /** The play just before a shot in the same period; null for a period's first play. */
    public record PreviousPlay(String type, Boolean sameTeam, Integer xCoordinate, Integer yCoordinate, int secondsBefore) {
    }
}
