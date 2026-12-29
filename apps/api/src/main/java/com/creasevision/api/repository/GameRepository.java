package com.creasevision.api.repository;
import org.springframework.data.jpa.repository.JpaRepository;
import java.time.LocalDate;
import java.util.List;
import com.creasevision.api.model.Game;
public interface GameRepository extends JpaRepository<Game, Long> {
    List<Game> findBySeasonIdAndGameTypeOrderByGameDateDescIdDesc(String seasonId, short gameType);
    boolean existsByIdAndSourceUpdatedAtIsNotNull(Long id);
    List<Game> findByGameDateAndGameTypeOrderByIdAsc(LocalDate gameDate, short gameType);
}
