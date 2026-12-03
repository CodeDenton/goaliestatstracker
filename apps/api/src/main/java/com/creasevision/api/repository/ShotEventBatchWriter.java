package com.creasevision.api.repository;

import java.sql.Timestamp;
import java.util.List;

import org.springframework.jdbc.core.JdbcTemplate;
import org.springframework.stereotype.Repository;

import com.creasevision.api.model.ShotEvent;

/**
 * Inserts a game's shots in one JDBC batch. Hibernate sends one INSERT per shot for shot_events, because
 * the database generates its ids and Hibernate waits for each one; over the network to the production
 * database that made a full-season re-import take hours. Nothing reads the new ids, so a plain batch works.
 */
@Repository
public class ShotEventBatchWriter {
    private static final String INSERT = """
            insert into shot_events (game_id, season_id, nhl_event_id, goalie_id, defending_team_id,
                x_coordinate, y_coordinate, outcome, attacked_net_x, shooter_name, shot_type, period,
                time_in_period, shooter_id, situation_code, previous_event_type, previous_event_same_team,
                previous_x_coordinate, previous_y_coordinate, seconds_since_previous, xg, xg_model,
                source_name, source_updated_at)
            values (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)""";

    private final JdbcTemplate jdbc;

    public ShotEventBatchWriter(JdbcTemplate jdbc) {
        this.jdbc = jdbc;
    }

    public void insertAll(List<ShotEvent> shots) {
        if (shots.isEmpty()) return;
        jdbc.batchUpdate(INSERT, shots, shots.size(), (statement, shot) -> {
            int i = 1;
            statement.setObject(i++, shot.getGameId());
            statement.setObject(i++, shot.getSeasonId());
            statement.setObject(i++, shot.getNhlEventId());
            statement.setObject(i++, shot.getGoalieId());
            statement.setObject(i++, shot.getDefendingTeamId());
            statement.setObject(i++, shot.getXCoordinate());
            statement.setObject(i++, shot.getYCoordinate());
            statement.setObject(i++, shot.getOutcome());
            statement.setObject(i++, shot.getAttackedNetX(), java.sql.Types.INTEGER);
            statement.setObject(i++, shot.getShooterName(), java.sql.Types.VARCHAR);
            statement.setObject(i++, shot.getShotType(), java.sql.Types.VARCHAR);
            statement.setObject(i++, shot.getPeriod(), java.sql.Types.INTEGER);
            statement.setObject(i++, shot.getTimeInPeriod(), java.sql.Types.VARCHAR);
            statement.setObject(i++, shot.getShooterId(), java.sql.Types.BIGINT);
            statement.setObject(i++, shot.getSituationCode(), java.sql.Types.VARCHAR);
            statement.setObject(i++, shot.getPreviousEventType(), java.sql.Types.VARCHAR);
            statement.setObject(i++, shot.getPreviousEventSameTeam(), java.sql.Types.BOOLEAN);
            statement.setObject(i++, shot.getPreviousXCoordinate(), java.sql.Types.INTEGER);
            statement.setObject(i++, shot.getPreviousYCoordinate(), java.sql.Types.INTEGER);
            statement.setObject(i++, shot.getSecondsSincePrevious(), java.sql.Types.INTEGER);
            statement.setObject(i++, shot.getXg(), java.sql.Types.DOUBLE);
            statement.setObject(i++, shot.getXgModel(), java.sql.Types.VARCHAR);
            statement.setObject(i++, shot.getSourceName());
            statement.setTimestamp(i, Timestamp.from(shot.getSourceUpdatedAt().toInstant()));
        });
    }
}
