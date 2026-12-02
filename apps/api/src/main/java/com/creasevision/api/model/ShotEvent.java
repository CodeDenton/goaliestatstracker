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
    private Long shooterId;
    private String shooterName;
    private String shotType;
    private Integer period;
    // REG or OT. Shootout attempts are never stored.
    private String periodType;
    private String timeInPeriod;
    private String sourceName;
    private OffsetDateTime sourceUpdatedAt;
}
