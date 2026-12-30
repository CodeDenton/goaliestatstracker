package com.creasevision.api.repository;

/** One stored shot on goal, with what's needed to bucket it, order it within its game and say what a save led to. */
public record SeasonShot(Long goalieId, Long gameId, Integer period, String timeInPeriod, Integer nhlEventId, String outcome,
        String shotType, Integer xCoordinate, Integer yCoordinate, Integer attackedNetX, String situationCode,
        String afterSave, Boolean reboundGoal) {

    public boolean goal() {
        return "GOAL".equals(outcome);
    }
}
