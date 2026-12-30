package com.creasevision.api.model;

import java.time.OffsetDateTime;

import jakarta.persistence.Column;
import jakarta.persistence.Entity;
import jakarta.persistence.GeneratedValue;
import jakarta.persistence.GenerationType;
import jakarta.persistence.Id;
import jakarta.persistence.Table;
import lombok.Data;

@Data
@Entity
@Table(name = "shot_events")
public class ShotEvent {
    @Id
    @GeneratedValue(strategy = GenerationType.IDENTITY)
    private Long id;

    private Long gameId;
    private String seasonId;
    private Integer nhlEventId;
    private Long goalieId;
    private Integer defendingTeamId;
    private Integer xCoordinate;
    private Integer yCoordinate;
    private String outcome;
    // +89 or -89: the net the shooter attacked. Null when the NHL did not report which end each team defended.
    @Column(name = "attacked_net_x")
    private Integer attackedNetX;
    private String shooterName;
    private String shotType;
    // 1-3 are regulation, 4 and up overtime. Shootout attempts are never stored.
    private Integer period;
    private String timeInPeriod;
    // Expected-goals inputs. situationCode: away goalie in net, away skaters, home skaters, home goalie in net.
    private Long shooterId;
    private String situationCode;
    // The play just before the shot in the same period; all null for a period's first play.
    private String previousEventType;
    private Boolean previousEventSameTeam;
    @Column(name = "previous_x_coordinate")
    private Integer previousXCoordinate;
    @Column(name = "previous_y_coordinate")
    private Integer previousYCoordinate;
    private Integer secondsSincePrevious;
    // What a save led to: REBOUND, FROZEN or PLAY_ON (NhlShotEventRow.AfterSave); null for goals.
    private String afterSave;
    private Boolean reboundOnNet;
    private Boolean reboundGoal;
    // The chance this shot went in; null when the model leaves it out (penalty shots, unknown net).
    private Double xg;
    // The model that scored it; null until scored.
    private String xgModel;
    private String sourceName;
    private OffsetDateTime sourceUpdatedAt;
}
