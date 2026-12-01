package com.creasevision.api.repository;
import org.springframework.data.jpa.repository.JpaRepository; import org.springframework.data.jpa.repository.Modifying; import org.springframework.data.jpa.repository.Query; import org.springframework.data.repository.query.Param; import com.creasevision.api.model.ShotZoneAggregate;
public interface ShotZoneAggregateRepository extends JpaRepository<ShotZoneAggregate,Long> {
 // A bulk delete runs immediately; a derived delete would let Hibernate flush the replacement inserts first.
 @Modifying @Query("delete from ShotZoneAggregate z where z.gameId = :gameId and z.scope = :scope") void deleteByGameIdAndScope(@Param("gameId") Long gameId, @Param("scope") String scope); }
