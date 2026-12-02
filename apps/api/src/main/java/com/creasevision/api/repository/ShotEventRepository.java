package com.creasevision.api.repository;

import java.util.List;

import org.springframework.data.jpa.repository.JpaRepository;
import org.springframework.data.jpa.repository.Modifying;
import org.springframework.data.jpa.repository.Query;

import com.creasevision.api.model.ShotEvent;

public interface ShotEventRepository extends JpaRepository<ShotEvent, Long> {
    // A JPQL bulk delete runs immediately, so a re-import's inserts never collide with the old rows.
    @Modifying
    @Query("delete from ShotEvent s where s.gameId = :gameId")
    void deleteByGameId(Long gameId);

    List<ShotEvent> findByGameIdOrderByNhlEventIdAsc(Long gameId);

    List<ShotEvent> findByGoalieIdAndSeasonIdOrderByGameIdAscNhlEventIdAsc(Long goalieId, String seasonId);

    List<ShotEvent> findByGoalieIdAndGameIdOrderByNhlEventIdAsc(Long goalieId, Long gameId);
}
