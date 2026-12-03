package com.creasevision.api.repository;

import java.util.List;

import org.springframework.jdbc.core.JdbcTemplate;
import org.springframework.jdbc.core.namedparam.SqlParameterSourceUtils;
import org.springframework.jdbc.core.simple.SimpleJdbcInsert;
import org.springframework.stereotype.Repository;

import com.creasevision.api.model.ShotEvent;

/**
 * Inserts a game's shots in one JDBC batch. Hibernate sends one INSERT per shot for shot_events, because
 * the database generates its ids and Hibernate waits for each one; over the network to the production
 * database that made a full-season re-import take hours. Nothing reads the new ids, so a plain batch works.
 * The columns come from the table and are filled from the ShotEvent property of the same name.
 */
@Repository
public class ShotEventBatchWriter {
    private final SimpleJdbcInsert insert;

    public ShotEventBatchWriter(JdbcTemplate jdbc) {
        this.insert = new SimpleJdbcInsert(jdbc).withTableName("shot_events").usingGeneratedKeyColumns("id");
    }

    public void insertAll(List<ShotEvent> shots) {
        if (!shots.isEmpty()) insert.executeBatch(SqlParameterSourceUtils.createBatch(shots));
    }
}
