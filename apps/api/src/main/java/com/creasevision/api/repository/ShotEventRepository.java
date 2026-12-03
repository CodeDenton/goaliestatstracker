package com.creasevision.api.repository;

import java.util.List;

import org.springframework.data.domain.Pageable;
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

    @Query("select s from ShotEvent s where s.xgModel is null or s.xgModel <> :model order by s.id")
    List<ShotEvent> findUnscored(String model, Pageable page);

    List<ShotEvent> findByGoalieIdAndSeasonIdOrderByGameIdAscNhlEventIdAsc(Long goalieId, String seasonId);

    List<ShotEvent> findByGoalieIdAndGameIdOrderByNhlEventIdAsc(Long goalieId, Long gameId);
}
