package com.creasevision.api.ingestion;
import java.util.List;
import org.springframework.cache.annotation.CacheEvict;
import org.springframework.stereotype.Service;
import com.creasevision.api.repository.GameRepository;
@Service public class SeasonGameImportService {
 private final NhlGoalieClient nhl; private final GameImportService games; private final GameRepository importedGames;
 public SeasonGameImportService(NhlGoalieClient nhl,GameImportService games,GameRepository importedGames){this.nhl=nhl;this.games=games;this.importedGames=importedGames;}
 // Also run on its own by the game-import command, so drop the responses built from the old games and shots.
 @CacheEvict(cacheNames = { "game-index", "goalie-compare", "goalie-gsax", "gsax-scale", "goalies", "nights", "save-outcome-rates", "season-nights" }, allEntries = true)
 public Result importSeason(String season){if(season==null||!season.matches("\\d{8}"))throw new IllegalArgumentException("Season must use YYYYYYYY format.");List<Long> ids=nhl.fetchRegularSeasonGameIds(season);int lines=0,failed=0;for(Long id:ids){if(importedGames.existsByIdAndSourceUpdatedAtIsNotNull(id))continue;try{lines+=games.importGame(id);}catch(RuntimeException ignored){failed++;}}return new Result(season,ids.size(),lines,failed);}
 public record Result(String season,int gamesRead,int goalieLinesWritten,int failedGames){}
}
