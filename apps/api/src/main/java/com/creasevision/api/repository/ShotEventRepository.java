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

    List<ShotEvent> findByGameIdInOrderByGameIdAscNhlEventIdAsc(List<Long> gameIds);

    // Shots without xG (penalty shots, unknown net) are left out of both the expected and the actual goals, and so
    // are shots an older model scored, which the next refresh rescores.
    @Query("""
            select new com.creasevision.api.repository.GoalieGameXg(
                s.goalieId, s.gameId, count(s), sum(s.xg), sum(case when s.outcome = 'GOAL' then 1L else 0L end))
            from ShotEvent s
            where s.seasonId = :season and s.xg is not null and s.xgModel = :model
            group by s.goalieId, s.gameId""")
    List<GoalieGameXg> expectedGoalsByGoalieAndGame(String season, String model);

    // Saves imported before after_save existed are left out until the re-import fills it.
    @Query("""
            select new com.creasevision.api.repository.SaveRow(
                s.shotType, s.xCoordinate, s.yCoordinate, s.attackedNetX, s.situationCode, s.afterSave)
            from ShotEvent s
            where s.seasonId = :season and s.outcome = 'SAVE' and s.afterSave is not null""")
    List<SaveRow> savesWithOutcome(String season);

    @Query("select s from ShotEvent s where s.xgModel is null or s.xgModel <> :model order by s.id")
    List<ShotEvent> findUnscored(String model, Pageable page);

    List<ShotEvent> findByGoalieIdAndSeasonIdOrderByGameIdAscNhlEventIdAsc(Long goalieId, String seasonId);

    List<ShotEvent> findByGoalieIdAndGameIdOrderByNhlEventIdAsc(Long goalieId, Long gameId);
}
