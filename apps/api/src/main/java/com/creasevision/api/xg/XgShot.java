package com.creasevision.api.xg;

import com.creasevision.api.ingestion.NhlShotEventRow;
import com.creasevision.api.model.ShotEvent;

/** The shot_events fields the expected-goals features read, plus which team shot. */
public record XgShot(
        int xCoordinate,
        int yCoordinate,
        Integer attackedNetX,
        String shotType,
        Integer period,
        String situationCode,
        boolean shooterIsAway,
        String previousEventType,
        Boolean previousEventSameTeam,
        Integer previousXCoordinate,
        Integer previousYCoordinate,
        Integer secondsSincePrevious) {

    public static XgShot of(ShotEvent shot, boolean shooterIsAway) {
        return new XgShot(shot.getXCoordinate(), shot.getYCoordinate(), shot.getAttackedNetX(), shot.getShotType(),
                shot.getPeriod(), shot.getSituationCode(), shooterIsAway, shot.getPreviousEventType(),
                shot.getPreviousEventSameTeam(), shot.getPreviousXCoordinate(), shot.getPreviousYCoordinate(),
                shot.getSecondsSincePrevious());
    }

    /** A shot straight from the play-by-play, for games not stored yet (live ones). */
    public static XgShot of(NhlShotEventRow shot, boolean shooterIsAway) {
        NhlShotEventRow.PreviousPlay previous = shot.previousPlay();
        return new XgShot(shot.xCoordinate(), shot.yCoordinate(), shot.attackedNetX(), shot.shotType(), shot.period(),
                shot.situationCode(), shooterIsAway, previous == null ? null : previous.type(),
                previous == null ? null : previous.sameTeam(), previous == null ? null : previous.xCoordinate(),
                previous == null ? null : previous.yCoordinate(), previous == null ? null : previous.secondsBefore());
    }
}
